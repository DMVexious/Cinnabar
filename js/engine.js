// Game engine: pure logic + persistence. No DOM here.
const Engine = (() => {
  const SAVE_KEY = window.HF_SAVE_KEY || "hf.save.v1";
  const TYPE_FROM_CODE = { F: "FORM", W: "WORD", M: "MEANING" };
  const RARITY_XP = [10, 18, 30, 50, 80];
  const COMBO_WINDOW = 25000;

  let S; // state
  let reachCache = null;
  const listeners = {};
  const emit = (ev, d) => (listeners[ev] || []).forEach(f => f(d));
  const on = (ev, f) => ((listeners[ev] = listeners[ev] || []).push(f));

  function fresh() {
    const discovered = {};
    window.STARTERS.forEach((c, i) => (discovered[c] = { from: null, type: "START", t: i }));
    return {
      v: 2, discovered, order: window.STARTERS.length, pairFound: {}, aiCache: {}, routes: {},
      loom: { done: {}, seen: {}, log: [] }, cards: {}, adv: freshAdv(),
      xp: 0, level: 1, combo: 0, lastNew: 0,
      quest: { i: -1, moves: 0, stars: {}, wait: false },
      streak: { last: null, count: 0, best: 0 }, badges: {},
      stats: { fusions: 0, splits: 0, aiCalls: 0, aiRejected: 0, aiAccepted: 0, fizzles: 0, routes: 0, sentences: 0, reviews: 0 },
    };
  }
  function freshAdv() {
    return { x: null, y: null, dir: "down", incense: 0, credits: 1, quests: {}, gates: {}, sold: {}, met: {}, wishes: 0, chapter: 0 };
  }
  function load() {
    try { S = JSON.parse(localStorage.getItem(SAVE_KEY)) || fresh(); } catch { S = fresh(); }
    if (!S.discovered) S = fresh();
    // migrate older saves
    S.routes = S.routes || {};
    S.loom = S.loom || { done: {}, seen: {}, log: [] };
    S.cards = S.cards || {}; S.stats.reviews = S.stats.reviews || 0;
    S.adv = Object.assign(freshAdv(), S.adv || {});
    S.stats.routes = S.stats.routes || 0; S.stats.sentences = S.stats.sentences || 0;
    S.streak = Object.assign({ last: null, count: 0, best: 0 }, S.streak || {});
    S.badges = S.badges || {};
    S.quest.wait = !!S.quest.wait;
    // Quest indices changed with the HSK-sorted track: older saves (no v) and any saved quest that is
    // already owned or above the current level get re-picked from the start of the track.
    if (S.quest.i < 0) nextQuest(false);
    else if (!S.v || S.v < 2 || has(curriculum()[S.quest.i].t) || curriculum()[S.quest.i].h > levelCap()) nextQuest(false, 0);
  }
  function save() {
    S.v = 2;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); }
    catch (err) { emit("savefail", err); }
  }
  function reset() { S = fresh(); nextQuest(false); save(); }

  const key = (a, b) => [a, b].sort().join("|");
  const has = (w) => !!S.discovered[w];
  const info = (w) => S.discovered[w];
  const all = () => Object.keys(S.discovered);
  const xpNeed = (lv) => 60 + lv * 40;

  // Has this exact pair already been recorded as a way to make r?
  function routeKnown(r, k) {
    const d = S.discovered[r];
    if (d?.from?.length === 2 && key(d.from[0], d.from[1]) === k) return true;
    return (S.routes[r] || []).some(p => key(p[0], p[1]) === k);
  }
  const routesOf = (w) => S.routes[w] || [];

  // A known item reached through a new pair: smaller reward, but it adds an edge to the graph.
  function newRoute(a, b, o, extra = {}) {
    (S.routes[o.r] = S.routes[o.r] || []).push([a, b, o.type]);
    S.stats.routes++;
    const tier = Lexicon.rarityIndex(o.r);
    const xp = 4 + tier * 3 + (o.ai ? 4 : 0);
    const levelUp = addXp(xp);
    const quest = checkQuest(o.r);
    save();
    return { kind: "route", a, b, item: o.r, type: o.type, ai: !!o.ai, xp, tier, levelUp, quest,
             paths: 1 + S.routes[o.r].length, why: o.why || describeWhy(a, b, o.r, o.type), ...extra };
  }

  function describeWhy(a, b, r, type) {
    const k = key(a, b);
    if (window.CURATED_NOTES[`${k}>${r}`]) return window.CURATED_NOTES[`${k}>${r}`];
    if (type === "FORM") return window.ETYMOLOGY[r] || `${r} is written by joining ${a} and ${b}.`;
    if (type === "WORD") return `${a} + ${b} spell the word ${r}: “${Lexicon.get(r)?.g || ""}”.`;
    return `${a} and ${b} combine into ${r}.`;
  }

  function addXp(n) {
    S.xp += n;
    let up = false;
    while (S.xp >= xpNeed(S.level)) { S.xp -= xpNeed(S.level); S.level++; up = true; }
    return up;
  }

  function record(item, from, type, extra = {}) {
    S.discovered[item] = { from, type, t: S.order++, ...extra };
  }

  function bumpCombo() {
    const now = Date.now();
    S.combo = now - S.lastNew < COMBO_WINDOW ? Math.min(S.combo + 1, 9) : 1;
    S.lastNew = now;
    return S.combo;
  }
  function comboState() {
    const left = COMBO_WINDOW - (Date.now() - S.lastNew);
    return { combo: left > 0 ? S.combo : 0, frac: Math.max(0, left / COMBO_WINDOW) };
  }

  // award + quest bookkeeping for a brand-new item
  function rewardNew(item, type, ai, half = false) {
    const combo = bumpCombo();
    const tier = Lexicon.rarityIndex(item);
    let xp = RARITY_XP[tier] + (type === "MEANING" || type === "SOUND" ? 6 : 0) + (ai ? 8 : 0);
    if (half) xp = Math.ceil(xp / 2);
    xp = Math.round(xp * (1 + (combo - 1) * 0.25));
    const levelUp = addXp(xp);
    const quest = checkQuest(item);
    return { combo, tier, xp, levelUp, quest };
  }

  // ---------- quests: an HSK curriculum ----------
  // The quest track is sorted by HSK level, then by word frequency, so you climb 1 → 6 in order.
  // A level only opens when the story reaches its chapter (levelCap), so higher words never come early.
  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  let curric = null;
  function curriculum() {
    if (!curric) curric = window.PUZZLES
      .map(p => ({ t: p.t, par: p.par, h: window.HSK_LEVEL[p.t] || 9, f: window.FREQ_RANK[p.t] ?? 1e9 }))
      .sort((a, b) => a.h - b.h || a.f - b.f);
    return curric;
  }
  // The HSK level of the current chapter (1, 2 or 3). Once the story is finished nothing is hidden any more.
  const levelCap = () => (S.adv.chapter > window.CHAPTERS.length ? 9 : (window.CHAPTERS[Math.max(1, S.adv.chapter) - 1]?.hsk || 1));
  /** May the player see this word yet? Single characters are building blocks and always show; words need an HSK level at or under the cap. */
  // words a quest or a sentence challenge asks for stay visible whatever the level (the forest gate needs 森林 at chapter 2)
  let storyWords = null;
  const mustShow = (w) => (storyWords ||= new Set([...Object.values(window.QUESTS || {}).flatMap(q => q.steps.map(s => s.word).filter(Boolean)), ...(window.SENTENCES || []).flatMap(c => c.need || [])])).has(w);
  const allowed = (w) => levelCap() >= 9 || [...w].length === 1 || (!!window.HSK_LEVEL[w] && window.HSK_LEVEL[w] <= levelCap()) || mustShow(w);
  /** A new chapter raises your level: pairs the AI once gave up on may work now, so let it try them again. */
  function forgeInertReset() { for (const k of Object.keys(S.aiCache)) S.aiCache[k] = S.aiCache[k].filter(x => !x.inert); save(); }
  /** The forge reaches one HSK level beyond your own: an HSK 1 player can forge HSK 1 and 2, HSK 2 gets 1-3, and so on. */
  const forgeCap = () => (levelCap() >= 9 ? 9 : levelCap() + 1);
  const forgeAllowed = (w) => forgeCap() >= 9 || [...w].length === 1 || (!!window.HSK_LEVEL[w] && window.HSK_LEVEL[w] <= forgeCap()) || mustShow(w);
  /** Pick the next quest at or after `from` (wrapping). Locked levels are waited for, not skipped. */
  function nextQuest(announce = true, from = S.quest.i + 1) {
    const C = curriculum(), cap = levelCap(), n = C.length;
    let anyLeft = false;
    for (let k = 0; k < n; k++) {
      const j = (Math.max(0, from) + k) % n;
      if (has(C[j].t)) continue;
      anyLeft = true;
      if (C[j].h <= cap) { S.quest.i = j; S.quest.moves = 0; S.quest.wait = false; if (announce) emit("quest", currentQuest()); return; }
    }
    S.quest.i = anyLeft ? -1 : -2;   // -1: waiting for the next chapter, -2: every quest done
    S.quest.wait = anyLeft; S.quest.moves = 0;
    if (announce) emit("quest", currentQuest());
  }
  /** Call after the story moves on: re-reads the level cap from the start of the track. */
  function refreshQuest() { nextQuest(true, 0); }
  function questState() { return S.quest.i >= 0 ? "active" : S.quest.wait ? "wait" : "done"; }
  function currentQuest() {
    if (S.quest.i < 0) return null;
    const p = curriculum()[S.quest.i];
    return { target: p.t, par: p.par, moves: S.quest.moves, entry: Lexicon.get(p.t), hsk: p.h > 6 ? 7 : p.h };
  }
  function countMove() { if (S.quest.i >= 0) S.quest.moves++; }
  /** Daily streak: the first quest you finish on a new calendar day extends it and pays a bonus. */
  function touchStreak() {
    const today = dayKey(new Date()), yest = dayKey(new Date(Date.now() - 864e5)), st = S.streak;
    if (st.last === today) return { count: st.count, first: false };
    st.count = st.last === yest ? st.count + 1 : 1;
    st.last = today; st.best = Math.max(st.best || 0, st.count);
    return { count: st.count, first: true };
  }
  function checkQuest(item) {
    const q = currentQuest();
    if (!q || q.target !== item) return null;
    const stars = q.moves <= q.par ? 3 : q.moves <= Math.ceil(q.par * 1.6) + 1 ? 2 : 1;
    S.quest.stars[item] = Math.max(S.quest.stars[item] || 0, stars);
    const bonus = 30 + q.par * 15 + stars * 10;
    const day = touchStreak();
    const daily = day.first ? 20 + Math.min(day.count, 10) * 5 : 0;
    const levelUp = addXp(bonus + daily);
    const done = { target: item, stars, bonus, daily, streak: day.count, levelUp, moves: q.moves, par: q.par };
    nextQuest(false);
    return done;
  }
  function skipQuest() { nextQuest(true); save(); }

  // ---------- badges (achievements) ----------
  const hskCount = (S_, level) => Object.keys(S_.discovered).filter(w => window.HSK_LEVEL[w] === level && !["START", "ROOT"].includes(S_.discovered[w].type)).length;
  const BADGES = [
    { id: "fuse1",   en: "First fusion",           t: s => s.stats.fusions >= 1 },
    { id: "split10", en: "Ten splits: an analyst", t: s => s.stats.splits >= 10 },
    { id: "route1",  en: "A second road (new path)", t: s => s.stats.routes >= 1 },
    { id: "ai1",     en: "Forged by the machine",  t: s => s.stats.aiAccepted >= 1 },
    { id: "roots20", en: "Root collector (20 字根)", t: s => Object.values(s.discovered).filter(d => d.type === "ROOT").length >= 20 },
    { id: "lv5",     en: "Level 5: the forge burns", t: s => s.level >= 5 },
    { id: "lv10",    en: "Level 10: crucible",     t: s => s.level >= 10 },
    { id: "star3",   en: "Five 3-star quests",     t: s => Object.values(s.quest.stars).filter(v => v === 3).length >= 5 },
    { id: "streak3", en: "3-day streak",           t: s => s.streak.best >= 3 },
    { id: "streak7", en: "7-day streak",           t: s => s.streak.best >= 7 },
    ...[1, 2, 3].map(n => ({ id: `hsk${n}`, en: `HSK ${n} cleared`, t: s => hskCount(s, n) >= Math.max(...window.CHAPTERS.filter(c => c.hsk === n).map(c => c.goal)) })),
    { id: "master",  en: "Master of the forge (story done)", t: s => s.adv.chapter > window.CHAPTERS.length },
  ];
  /** Unlock every badge whose condition now holds; returns the newly unlocked ones. */
  function newBadges() {
    const out = [];
    for (const b of BADGES) if (!S.badges[b.id] && b.t(S)) { S.badges[b.id] = Date.now(); out.push(b); }
    if (out.length) save();
    return out;
  }

  // ---------- flashcards: Leitner boxes over everything you've discovered ----------
  const BOX_MS = [60e3, 10 * 60e3, 864e5, 3 * 864e5, 7 * 864e5, 21 * 864e5];
  function cardQueue(filter = () => true) {
    // given root components that aren't real HSK words (囗, 亠…) stay out of the deck
    const now = Date.now(), list = all().filter(filter).filter(w => S.discovered[w].type !== "ROOT" || window.HSK_LEVEL[w]);
    const due = list.filter(w => S.cards[w] && S.cards[w].due <= now).sort((a, b) => S.cards[a].due - S.cards[b].due);
    const fresh = list.filter(w => !S.cards[w]).sort((a, b) => info(a).t - info(b).t);
    return { due, fresh, total: list.length, learned: list.filter(w => (S.cards[w]?.box || 0) >= 3).length };
  }
  /** grade: 0 again, 1 hard, 2 good, 3 easy */
  function review(w, grade) {
    const c = S.cards[w] || { box: 0, due: 0, right: 0, wrong: 0 };
    const wasDue = !S.cards[w] || c.due <= Date.now();
    c.box = grade === 0 ? 0 : grade === 1 ? Math.max(1, c.box) : Math.min(5, c.box + grade - 1);
    c.due = Date.now() + BOX_MS[c.box] * (grade === 1 ? 0.5 : 1);
    grade ? c.right++ : c.wrong++;
    S.cards[w] = c; S.stats.reviews++;
    const xp = wasDue ? [1, 2, 4, 5][grade] : 0;
    const levelUp = xp ? addXp(xp) : false;
    save();
    return { ...c, xp, levelUp };
  }
  const cardOf = (w) => S.cards[w] || null;

  // ---------- planner (hint): shortest-ish build tree from what you own ----------
  function plan(target) {
    if (has(target)) return [];
    const avail = new Map(all().map(w => [w, null]));
    const keys = Object.keys(window.RECIPES);
    for (let wave = 0; wave < 30 && !avail.has(target); wave++) {
      const add = [];
      for (const [w] of avail) {
        const parts = window.SPLITS[w] || (w.length > 1 ? [...w] : null);
        if (parts) for (const p of parts) if (!avail.has(p)) add.push([p, { op: "split", c: w }]);
      }
      for (const k of keys) {
        const [a, b] = k.split("|");
        if (!avail.has(a) || !avail.has(b)) continue;
        for (const [r] of window.RECIPES[k]) if (!avail.has(r) && forgeAllowed(r)) add.push([r, { op: "fuse", a, b }]);
      }
      if (!add.length) break;
      for (const [r, how] of add) if (!avail.has(r)) avail.set(r, how);
    }
    if (!avail.has(target)) return null;
    const steps = [], seen = new Set();
    (function walk(w) {
      const how = avail.get(w);
      if (!how || seen.has(w)) return;
      seen.add(w);
      if (how.op === "split") walk(how.c); else { walk(how.a); walk(how.b); }
      steps.push({ ...how, result: w });
    })(target);
    return steps;
  }

  // ---------- core actions ----------
  /** Fuse a + b. Async because the AI may be consulted. */
  async function fuse(a, b) {
    S.stats.fusions++; countMove();
    const k = key(a, b);
    const recipe = (window.RECIPES[k] || []).filter(([r]) => forgeAllowed(r)).map(([r, c]) => ({ r, type: TYPE_FROM_CODE[c] }));
    const cached = (S.aiCache[k] || []).filter(x => x.r && forgeAllowed(x.r));
    let options = [...recipe, ...cached.map(x => ({ r: x.r, type: x.type, why: x.why, ai: true }))];
    let pick = options.find(o => !has(o.r));
    // Locked pairs: if anyone already settled this pair on the website, use that exact answer instead of asking the AI again.
    if (!pick && !options.length && !(S.aiCache[k] || []).length) {
      const g = await Ollama.lockGet(k);
      if (g && Lexicon.has(g.r) && forgeAllowed(g.r)) {
        (S.aiCache[k] = S.aiCache[k] || []).push({ r: g.r, type: g.type, why: g.why });
        options = [{ r: g.r, type: g.type, why: g.why, ai: true }]; pick = options.find(o => !has(o.r));
      }
    }
    const total = options.length;
    // Every result of this pair is owned, but maybe not via THIS pair: that's a new path.
    if (!pick) { const alt = options.find(o => !routeKnown(o.r, k)); if (alt) return newRoute(a, b, alt, { secrets: total, found: total }); }

    // The AI is only for a true unknown pair. A pair with any recipe or cached answer is settled: no AI call, so it can never hang.
    if (!pick && !options.length && Ollama.online && !(S.aiCache[k] || []).some(x => x.inert)) {
      emit("thinking", { a, b });
      S.stats.aiCalls++;
      const exclude = options.map(o => o.r);
      // belt and braces: whatever the network does, the board is released after 9 s
      let res = await Promise.race([Ollama.fuse(a, b, exclude, (l) => { if (!l.verdict.ok) S.stats.aiRejected++; emit("ailog", { a, b, ...l }); }, forgeCap()),
        new Promise(r => setTimeout(() => r({ ok: false, reason: "timeout", detail: "the AI took too long" }), 9000))]);
      if (res.ok && !forgeAllowed(res.result)) res = { ok: false, reason: "highhsk", level: window.HSK_LEVEL[res.result] || 9 };   // too hard for now: warn, and do NOT remember the pair as dead
      if (res.ok) {
        S.stats.aiAccepted++;
        const entry = { r: res.result, type: res.link, why: res.why };
        (S.aiCache[k] = S.aiCache[k] || []).push(entry);
        Ollama.lockPut(k, entry);
        pick = { ...entry, ai: true, corrected: res.corrected, claimed: res.claimed };
      } else {
        if (!["timeout", "network", "offline", "highhsk"].includes(res.reason)) (S.aiCache[k] = S.aiCache[k] || []).push({ inert: true, reason: res.reason });
        if (!options.length) { S.stats.fizzles++; save(); return { kind: "fizzle", a, b, reason: res.reason, detail: res.detail, level: res.level, cap: forgeCap() }; }
      }
    }

    if (!pick) {
      if (!options.length) {
        const tooHigh = (window.RECIPES[k] || []).map(([r]) => window.HSK_LEVEL[r]).filter(h => h && h > forgeCap());
        if (tooHigh.length) { S.stats.fizzles++; save(); return { kind: "fizzle", a, b, reason: "highhsk", level: Math.min(...tooHigh), cap: forgeCap() }; }
        S.stats.fizzles++; save();
        return { kind: "fizzle", a, b, reason: Ollama.online ? "inert" : "offline" };
      }
      const o = options[0];
      save();
      return { kind: "known", a, b, item: o.r, type: o.type, secrets: total, found: options.filter(x => has(x.r)).length };
    }

    if (has(pick.r) && !routeKnown(pick.r, k)) return newRoute(a, b, pick, { secrets: total, found: total, corrected: pick.corrected, claimed: pick.claimed });
    if (has(pick.r)) { save(); return { kind: "known", a, b, item: pick.r, type: pick.type, secrets: total, found: total }; }

    const why = pick.why || describeWhy(a, b, pick.r, pick.type);
    record(pick.r, [a, b], pick.type, { ai: !!pick.ai, why });
    const reward = rewardNew(pick.r, pick.type, pick.ai);
    save();
    const uniq = [...new Set([...options.map(o => o.r), pick.r])];
    return { kind: "new", a, b, item: pick.r, type: pick.type, ai: !!pick.ai, why, corrected: pick.corrected, claimed: pick.claimed,
             secrets: uniq.length, found: uniq.filter(has).length, ...reward };
  }

  /** Split an item into its components. */
  function split(item) {
    const parts = window.SPLITS[item] || (item.length > 1 ? [...item] : null);
    if (!parts) return { kind: "unsplittable", item };
    S.stats.splits++; countMove();
    const results = parts.map(p => {
      if (has(p)) return { item: p, isNew: false };
      record(p, [item], "SPLIT", { why: `${p} is a building block of ${item}.` });
      return { item: p, isNew: true, ...rewardNew(p, "SPLIT", false, true) };
    });
    save();
    return { kind: "split", item, parts: results };
  }

  function edges() {
    const out = [];
    for (const [w, d] of Object.entries(S.discovered)) if (d.from) for (const f of d.from) out.push({ from: f, to: w, type: d.type });
    for (const [w, list] of Object.entries(S.routes)) for (const [a, b, t] of list) { out.push({ from: a, to: w, type: t, alt: true }); if (b !== a) out.push({ from: b, to: w, type: t, alt: true }); }
    return out;
  }
  function leadsTo(w) {
    const out = new Set(Object.entries(S.discovered).filter(([, d]) => d.from && d.from.includes(w)).map(([k]) => k));
    for (const [r, list] of Object.entries(S.routes)) if (list.some(p => p[0] === w || p[1] === w)) out.add(r);
    return [...out];
  }

  return {
    /** A word given by a character (Buddha, teacher, …) rather than forged. */
    grant(word, giver, why) {
      if (!Lexicon.has(word)) return { kind: "invalid", item: word };
      if (has(word)) return { kind: "known", item: word };
      record(word, null, "GIFT", { giver, why });
      const reward = rewardNew(word, "GIFT", true);
      save();
      return { kind: "new", item: word, type: "GIFT", a: giver, b: "赐", why, ai: false, ...reward };
    },
    /** Root components handed out by the story (no XP: they're building blocks, not discoveries). */
    grantRoots(list, giver, chapter) {
      const added = [];
      for (const c of list) if (Lexicon.has(c) && !has(c)) { record(c, null, "ROOT", { giver, chapter, why: `A root (字根) from ${giver}, chapter ${chapter}.` }); added.push(c); }
      save(); reachCache = null;
      return added;
    },
    /** Everything forgeable from what you own right now (cached until your collection changes). */
    reachable() {
      const n = Object.keys(S.discovered).length + ":" + forgeCap();      // the level gate changes what is reachable
      if (reachCache && reachCache.n === n) return reachCache.set;
      const have = new Set(all()), keys = Object.keys(window.RECIPES).map(k => [k.split("|"), window.RECIPES[k]]);
      for (let wave = 0; wave < 30; wave++) {
        const before = have.size;
        for (const x of [...have]) { const p = window.SPLITS[x] || (x.length > 1 ? [...x] : null); if (p) p.forEach(c => have.add(c)); }
        for (const [[a, b], rs] of keys) if (have.has(a) && have.has(b)) for (const [r] of rs) if (forgeAllowed(r)) have.add(r);
        if (have.size === before) break;
      }
      reachCache = { n, set: have };
      return have;
    },
    /** HSK words you LEARNED (forged, split, taught, granted). Starters and given roots don't count. */
    hskOwned(level) { return all().filter(w => window.HSK_LEVEL[w] === level && !["START", "ROOT"].includes(S.discovered[w].type)).length; },
    cardQueue, review, cardOf, routesOf, awardXp(n) { const up = addXp(n); save(); return up; },
    exportSave() { return JSON.stringify({ game: "hanzi-forge", v: 1, saved: new Date().toISOString(), state: S }); },
    importSave(txt) {
      const j = JSON.parse(txt), st = j.state || j;
      if (!st || typeof st.discovered !== "object" || !Object.keys(st.discovered).every(w => Lexicon.has(w))) throw new Error("not a Hanzi Forge save");
      localStorage.setItem(SAVE_KEY, JSON.stringify(st)); load();
    },
    on, load, save, reset, fuse, split, has, info, all, edges, leadsTo, plan, forgeInertReset, levelCap, forgeCap, allowed, forgeAllowed, touchStreak,
    currentQuest, skipQuest, nextQuest, refreshQuest, questState, comboState, xpNeed,
    newBadges, badgeList: () => BADGES.map(b => ({ id: b.id, en: b.en, got: !!S.badges[b.id] })),
    get state() { return S; },
  };
})();
