// Duels against four drawn bosses, each with their own rules (see react()). Answer a question right and you choose a move
// (punch, fireball, thrown items, charm...) that is animated on the spot; answer wrong and the boss attacks you.
// Fighters (people, bosses, moves) live in js/fighters.js.
// Questions mix three kinds so a fight practises reading, meaning and listening:

//   meaning -> hanzi, hanzi -> meaning, and "listen, then pick the word".

// Boss.fight(cfg) resolves to true (won) or false (lost / gave up). Nothing here touches the save.

window.Boss = (() => {

  const $ = (s) => document.querySelector(s);

  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const gloss = (w) => {

    const g = Lexicon.get(w)?.g || "";

    let out = "", depth = 0;

    for (const ch of g) { if (ch === "(") depth++; else if (ch === ")") depth = Math.max(0, depth - 1); else if (!depth) out += ch; }

    return out.split(/[;,]/).map(x => x.trim()).find(Boolean) || g.replace(/[()]/g, "");

  };

  const usable = (w) => window.HSK_LEVEL[w] && w.length <= 3 && Lexicon.has(w) && Lexicon.clean(w) && gloss(w).length > 1 && gloss(w).length <= 38 && !/^(surname|variant|abbr|used |particle|classifier|modal|interjection|onomatopoeia)/i.test(gloss(w));



  // Words for the fight: only words you have learned, up to the boss's HSK level. A boss you are not ready for says so.
  // (The demo save tops up from the HSK list so every duel can be shown.)
  const NEED = 6;
  // Higher bosses ask harder words: words at the boss's own level come up most, easier ones less. Weighted shuffle (Efraimidis-Spirakis).
  const hskOf = (w) => window.HSK_LEVEL[w] || 9;
  const weight = (w, level) => { const d = level - hskOf(w); return d <= 0 ? 5 : d === 1 ? 2 : .6; };
  const weighted = (list, level) => list.map(w => [Math.random() ** (1 / weight(w, level)), w]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  function pool(level) {
    const all = Object.keys(window.HSK_LEVEL).filter(w => window.HSK_LEVEL[w] <= level && usable(w));
    const own = all.filter(w => Engine.has(w));
    const ready = own.filter(w => hskOf(w) >= Math.max(1, level - 1));   // a level-3 boss needs words from HSK 2-3, not just HSK 1
    const demoTop = window.HF_DEMO && ready.length < NEED ? shuffle(all.filter(w => !Engine.has(w) && hskOf(w) >= Math.max(1, level - 1))).slice(0, 12) : [];
    return { level, own, ready, all, picks: weighted([...own, ...demoTop], level) };
  }
  // pinyin with tone marks <-> base + tone, so wrong answers can be the same syllables with other tones
  const MARKS = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", "ü": "ǖǘǚǜ" }, UNMARK = {};
  for (const [b, str] of Object.entries(MARKS)) [...str].forEach((c, i) => { UNMARK[c] = [b, i + 1]; });
  const splitTone = (syl) => { let base = "", tone = 5; for (const c of syl) { if (UNMARK[c]) { base += UNMARK[c][0]; tone = UNMARK[c][1]; } else base += c; } return { base, tone }; };
  const withTone = (base, tone) => {
    if (tone === 5) return base;
    const lo = base.toLowerCase(); let i = lo.search(/[ae]/);
    if (i < 0) i = lo.indexOf("ou");
    if (i < 0) for (let k = lo.length - 1; k >= 0; k--) if ("aeiouü".includes(lo[k])) { i = k; break; }
    return i < 0 ? base : base.slice(0, i) + MARKS[lo[i]][tone - 1] + base.slice(i + 1);
  };
  const toneOptions = (py) => {   // 4 spellings of one word that differ only in tone, or null if the pinyin is not plain
    if (/[^a-zA-ZüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜÜ\s]/.test(py)) return null;
    const parts = py.trim().split(/\s+/).map(splitTone), spell = (t) => parts.map((p, i) => withTone(p.base.toLowerCase(), t[i])).join(" ");
    const right = parts.map(p => p.tone), seen = new Set([spell(right)]);
    for (let n = 0; n < 60 && seen.size < 4; n++) seen.add(spell(right.map(t => Math.random() < (parts.length === 1 ? 1 : .6) ? 1 + Math.floor(Math.random() * 5) : t)));
    return seen.size < 3 ? null : { answer: spell(right), options: [...seen] };
  };

  let lastKind = "";
  function makeQuestion(target, p) {
    const e = Lexicon.get(target), tones = toneOptions(e.py), voice = window.UI?.canSpeak?.();
    const kinds = ["meaning", "hanzi", "reading"];
    if (tones) kinds.push("tones");
    if (voice) { kinds.push("listen"); if (tones) kinds.push("listenTone"); }
    const L = p.level || 1, W = { meaning: Math.max(.5, 3 - (L - 1) * .6), hanzi: Math.max(.5, 3 - (L - 1) * .6), reading: 2, tones: 1 + (L - 1) * 1.3, listen: 1 + (L - 1) * .6, listenTone: .5 + (L - 1) * 1.3 };
    const pool2 = kinds.filter(k => k !== lastKind), total = pool2.reduce((t, k) => t + W[k], 0);
    let r = Math.random() * total, kind = pool2[pool2.length - 1];
    for (const k of pool2) { r -= W[k]; if (r <= 0) { kind = k; break; } }
    lastKind = kind;
    const same = p.all.filter(w => w !== target && gloss(w) !== gloss(target));
    const close = L >= 2 ? same.filter(w => w.length === target.length && Math.abs(hskOf(w) - hskOf(target)) <= 1) : [];   // higher bosses: look-alikes of the same length and level
    const near = close.length >= 3 ? close : same.filter(w => w.length === target.length);   // otherwise same length first
    const others = shuffle([...shuffle(near).slice(0, 6), ...shuffle(same).slice(0, 6)]).filter((w, i, a) => a.indexOf(w) === i).slice(0, 3);
    const hz = (w) => `<span class="hz" lang="zh-CN">${esc(w)}</span>`, opts = (f) => shuffle([target, ...others]).map(w => ({ key: w, label: f(w) }));
    const hint = `<button class="bq-hint" id="bq-hint">No sound? Show the pinyin</button><span class="bq-py" id="bq-pyhint" hidden>${esc(e.py)}</span>`;
    if (kind === "hanzi") return { kind, prompt: `<span class="bq-hz hz" lang="zh-CN">${esc(target)}</span><span class="bq-py">${esc(e.py)}</span><span class="bq-ask">What does it mean?</span>`, options: opts(w => esc(gloss(w))), answer: target };
    if (kind === "reading") return { kind, prompt: `<span class="bq-hz hz" style="font-size:34px">${esc(e.py)}</span><span class="bq-ask">Which word is read like this?</span>`, options: opts(hz), answer: target };
    if (kind === "tones") return { kind, prompt: `<span class="bq-hz hz" lang="zh-CN">${esc(target)}</span><span class="bq-ask">Which reading has the right tones?</span>`, options: tones.options.map(o => ({ key: o, label: esc(o) })).sort(() => Math.random() - .5), answer: tones.answer };
    if (kind === "listen") return { kind, say: target, prompt: `<button class="bq-say" id="bq-say" aria-label="Play the word">🔊</button><span class="bq-ask">Listen. Which word is it?</span>${hint}`, options: opts(hz), answer: target };
    if (kind === "listenTone") return { kind, say: target, prompt: `<button class="bq-say" id="bq-say" aria-label="Play the word">🔊</button><span class="bq-hz hz" lang="zh-CN">${esc(target)}</span><span class="bq-ask">Listen. Which tones did you hear?</span>${hint}`, options: tones.options.map(o => ({ key: o, label: esc(o) })).sort(() => Math.random() - .5), answer: tones.answer };
    return { kind, prompt: `<span class="bq-mean">${esc(gloss(target))}</span><span class="bq-ask">Which word means this?</span>`, options: opts(hz), answer: target };
  }

  const hpTone = (f) => f > .5 ? "hp-g" : f > .2 ? "hp-y" : "hp-r";
  // ---------- who you fight ----------
  const BOSS_FOR = { merchant: "merchant", vendor: "merchant", teacher: "teacher", pageboy: "teacher", farmer: "bull", guard: "bull", smith: "firedragon", woodcutter: "stonebeast", forgemaster: "scribe", boatman: "bull", scholar: "madam", taoist: "madam" };
  const hashOf = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  function pickBoss(cfg) {
    const B = window.Fighters.BOSSES, ids = Object.keys(B);
    const b = B[cfg.boss] || B[BOSS_FOR[cfg.npc?.id]];
    if (!b) console.warn("Boss.fight: no boss for", cfg.boss || cfg.npc?.id, "- using", ids[0]);   // never a silent hash pick: name the fighter in the quest step
    return b || B[ids[0]];
  }
  const KIND_TXT = { poem: ["📜", "poetry"], dance: ["💃", "a dance"], gift: ["🎁", "a gift"] };

  // ---------- what each boss does when you hit them with a move: { delta, line, mood, crit } ----------
  // delta is progress for you: it empties their bar, except for Madam Liu, whose bar is her heart and fills up.
  function react(b, m, st, fast) {
    const tag = m.tag, big = (m.dmg || 0) >= 3;
    if (b.id === "bull") {
      if (tag === "strike") { st.rage = 2; return { delta: big ? 2 : 1, line: ["哼！挠痒痒吗？", "Hmph! That tickles!"], mood: "a" }; }
      if (tag === "jab") { const pu = st.puffed; st.puffed = 0; st.rage = 2; return { delta: pu ? 5 : 3, crit: !!pu, line: pu ? ["我的…我的自尊！", "My... my pride!"] : ["你说什么?!", "What did you say?!"], mood: pu ? "h" : "a" }; }
      if (tag === "praise") { st.rage = 0; st.shield = 1; st.puffed = 1; return { delta: 0, line: ["哈哈！你眼光不错！", "Ha! You've got good taste!"], mood: "s" }; }
      return { delta: 0, line: ["啥？别来这套！", "Huh? Don't try that on me!"], mood: "n" };
    }
    if (b.id === "madam") {
      if (tag === "strike") return { delta: -2, line: ["粗鲁！", "How crude!"], mood: "a" };
      if (tag === "jab") return { delta: -3, line: ["你太过分了！", "How dare you!"], mood: "a" };
      if (tag === "praise") return { delta: 1, line: ["嘴真甜。", "Sweet talker."], mood: "s" };
      if (m.kind === st.taste) return { delta: 3, crit: true, line: ["哎呀…你怎么知道我喜欢这个？", "Oh... how did you know I love this?"], mood: "s" };
      return { delta: 1, line: ["嗯，还不错。", "Hm, not bad."], mood: "n" };
    }
    if (b.id === "merchant") {
      if (m.kind === "gift") return { delta: 4, crit: true, line: ["哈哈，好说好说！", "Ha! Now we're talking!"], mood: "s" };
      if (m.anim === "bolt") return { delta: 3, line: ["我的货！！", "My goods!!"], mood: "h" };
      if (m.anim === "ink") return { delta: 2, line: ["我的绸缎！", "My silk!"], mood: "h" };
      if (tag === "strike") return { delta: 1, line: ["别打脸！", "Not the face!"], mood: "a" };
      if (tag === "jab") return { delta: 1, line: ["你才穷！", "You're the poor one!"], mood: "a" };
      return { delta: 0, line: ["好话不值钱。", "Kind words are cheap."], mood: "n" };
    }
    // teacher: manners beat muscle, and speed earns a bonus
    let r;
    if (tag === "praise") r = { delta: 2, line: ["有礼貌，不错。", "Polite. Good."], mood: "s" };
    else if (tag === "strike") r = { delta: 1, line: ["课堂上不许打架！", "No fighting in my classroom!"], mood: "a" };
    else if (tag === "jab") r = { delta: 0, line: ["不许顶嘴！", "Don't talk back!"], mood: "a" };
    else r = { delta: 1, line: ["…专心点。", "...Focus."], mood: "n" };
    if (fast && r.delta) { r.delta++; r.crit = true; }
    return r;
  }

  const STAGES = {
    ring: `<div class="st-banner" style="left:6%">武</div><div class="st-banner" style="right:6%">勇</div>`,
    pavilion: `<div class="st-moon"></div><div class="st-branch">🌸🌸🌸</div>${Array.from({ length: 9 }, (_, k) => `<i class="st-petal" style="left:${8 + k * 10}%;animation-delay:${-k * .9}s">🌸</i>`).join("")}`,
    market: `<div class="st-lantern" style="left:10%"></div><div class="st-lantern" style="left:44%;top:-6px"></div><div class="st-lantern" style="right:10%"></div><div class="st-sign">钱</div>`,
    forest: `<div class="st-glyph">林</div>`,
    volcano: `<div class="st-glyph">火</div>`,
    void: `<div class="st-glyph">无</div>`,
    temple: `<div class="st-glyph">云</div>`,
    river: `<div class="st-glyph">河</div>`,
    snow: `<div class="st-glyph">霜</div>`,
    class: `<div class="st-board"><span>学</span><small>你好 · 谢谢</small></div>`,
  };
  // painted backdrop behind each arena (img/scenes); the CSS gradient of the stage shows through if a file is missing
  const STAGE_IMG = { ring: "village", pavilion: "night", market: "market", class: "academy", forest: "forest", volcano: "volcano", void: "ink", temple: "temple", river: "city", snow: "shrine" };
  const FOE_ZOOM = { bull: 1.18, madam: .98, merchant: 1.04, teacher: 1 };

  async function fight(cfg) {
    if (!Avatar.get().chosen) await Avatar.pick();
    const F = window.Fighters, B = pickBoss(cfg), me = Avatar.get();
    const { level = 1, rounds = 5 } = cfg, perk = Avatar.perk(me), hearts = (cfg.hearts ?? 3) + (perk.hp || 0);
    return new Promise((resolve) => {
      const p = pool(level);
      if (cfg.words) p.picks = [...shuffle(cfg.words.filter(usable)), ...p.picks.filter(w => !cfg.words.includes(w))];   // review fights: the words you missed come first
      let targets = [...p.picks];
      const lo = Math.max(1, level - 1), enough = window.HF_DEMO || cfg.words ? targets.length >= NEED : p.ready.length >= NEED;
      if (!enough) { UI.toast(`<b>Not ready yet.</b> ${B.en || "This fight"} asks for HSK ${lo === level ? level : lo + "-" + level} words you have learned: you know ${p.ready.length}, it needs ${NEED}. Forge and study more first.`, "red"); resolve(false); return; }
      const max = rounds * 2, dir = B.dir, adv = Engine.state.adv;
      const st = { rage: 0, shield: 0, puffed: 0, taste: "poem" };
      const R = B.rules || null;   // creatures bring their own rules (init, turn, react, wrong, chips, sync, phase, attack)
      if (R?.init) R.init(st);
      let curTimer = B.timer || 0;
      let v = dir < 0 ? max : 0, mine = hearts, qi = 0, over = false, streak = 0, best = 0, right = 0, choice = null;
      const before = Object.keys(F.MOVES).filter(F.owned);
      const timers = new Set();
      const wait = (ms) => new Promise(r => { const t = setTimeout(() => { timers.delete(t); r(); }, ms); timers.add(t); });
      let ov = $("#boss");
      if (!ov) { ov = document.createElement("div"); ov.id = "boss"; ov.className = "overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Duel"); document.body.appendChild(ov); }
      const finish = (won) => { try { Sfx.battleStop(); Sfx.duck?.(false); } catch {} over = true; timers.forEach(clearTimeout); timers.clear(); document.removeEventListener("keydown", onKey); ov.classList.remove("show"); ov.onclick = null; resolve(won); };
      const onKey = (e) => {
        if (e.key === "Escape") return finish(false);
        if (/^[1-9]$/.test(e.key)) ov.querySelectorAll(".bt-move:not(:disabled), .bt-mv:not(:disabled)")[+e.key - 1]?.click();
        if (e.key === "Enter") $("#bt-go")?.click();
      };
      const ask$ = (sel) => new Promise(r => { choice = { sel, r }; });
      const hpf = () => mine / hearts;
      const fillOf = () => Math.max(0, Math.min(1, v / max));

      // ---- tiny animation toolkit ----
      const arena = () => $(".bt-arena");
      const rel = (el) => { const a = arena().getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2, w: r.width, h: r.height }; };
      const anim = (el, kf, o = {}) => (el && !over) ? el.animate(kf, { easing: "ease-in-out", ...o }).finished.catch(() => {}) : Promise.resolve();
      const spawn = (html, cls, x, y) => { const d = document.createElement("div"); d.className = "bt-fxo " + cls; d.innerHTML = html; d.style.left = x + "px"; d.style.top = y + "px"; $(".bt-fxl").appendChild(d); return d; };
      const mood = (el, m) => el?.querySelector(".fg")?.setAttribute("data-mood", m);
      const hand = (el) => { const r = rel(el); return { x: r.x + (el.id === "bt-foe" ? -1 : 1) * r.w * .3, y: r.y - r.h * .06 }; };
      async function fly(from, to, { html, ms = 420, arc = 0, spin = 0, cls = "", front = true, delay = 0 } = {}) {
        if (delay) await wait(delay);
        if (over) return;
        const a = from, b = to, d = spawn(html, cls, a.x, a.y);
        await anim(d, [{ translate: "0 0", rotate: "0deg" }, { translate: `${(b.x - a.x) / 2}px ${(b.y - a.y) / 2 - arc}px`, rotate: `${spin / 2}deg`, offset: .5 }, { translate: `${b.x - a.x}px ${b.y - a.y}px`, rotate: `${spin}deg` }], { duration: ms, easing: arc ? "ease-in-out" : "ease-in" });
        d.remove();
      }
      function burst(x, y, color, n = 12, big = false) {
        const ring = spawn("", "bt-ring" + (big ? " big" : ""), x, y); ring.style.setProperty("--c", color); wait(500).then(() => ring.remove());
        for (let k = 0; k < n; k++) { const d = spawn("", "bt-spark", x, y), a = Math.random() * 6.283, r = 40 + Math.random() * 60; d.style.cssText += `;--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r}px;background:${color}`; wait(700).then(() => d.remove()); }
      }
      const pop = (x, y, txt, cls) => { const d = spawn(txt, "bt-pop " + cls, x, y); wait(1100).then(() => d.remove()); };
      const shake = (big) => anim($("#bt"), [{ translate: "0 0" }, { translate: big ? "-12px 5px" : "-6px 3px" }, { translate: big ? "10px -5px" : "5px -3px" }, { translate: "-4px 2px" }, { translate: "0 0" }], { duration: big ? 460 : 320 });
      const flash = (el) => anim(el, [{ filter: "none" }, { filter: "brightness(3.5) saturate(0)" }, { filter: "none" }, { filter: "brightness(2.5) saturate(0)" }, { filter: "none" }], { duration: 420 });
      const setBar = (sel, f, cls) => { const el = $(sel); if (!el) return; el.style.width = Math.max(0, Math.min(1, f)) * 100 + "%"; if (cls) el.className = cls; };
      const say = (html) => { const m = $("#bt-text"); if (m) { m.innerHTML = html; m.classList.remove("in"); void m.offsetWidth; m.classList.add("in"); } };
      const speak = async (line, ms = 1700) => { const b = $("#bt-bubble"); if (!b) return; b.innerHTML = `<b class="hz">${esc(line[0])}</b><small>${esc(line[1])}</small>`; b.classList.add("on"); await wait(ms); b.classList.remove("on"); };
      const chips = () => {
        if (R) { const el0 = $("#bt-chips"); if (el0) el0.innerHTML = R.chips(st); return; }
        let h = "";
        if (B.id === "bull") h = (st.rage ? `<span class="chip bad">😡 RAGING ×${st.rage}</span>` : "") + (st.shield ? `<span class="chip good">🛡 Flattered</span>` : "") + (st.puffed ? `<span class="chip warn">🎈 Puffed up</span>` : "");
        if (B.id === "madam") h = `<span class="chip warn">She is in the mood for ${KIND_TXT[st.taste][0]} ${KIND_TXT[st.taste][1]}</span>`;
        if (B.id === "merchant") h = `<span class="chip good">🪔 Incense ×${adv.incense || 0}</span>`;
        if (B.id === "teacher") h = `<span class="chip warn">⏱ ${B.timer}s per question</span>`;
        const el = $("#bt-chips"); if (el) el.innerHTML = h;
      };

      // ---- scene ----
      const foeLook = { ...B.look, sprite: B.sprite }, meLook = Avatar.look(me);
      ov.innerHTML = `<div class="bt" id="bt">
        <button class="bt-run" id="boss-flee" aria-label="Run away">Run ✕</button>
        <div class="bt-arena"><div class="bt-stage ${B.stage}" style="--stage-img:url(${new URL(`img/scenes/${STAGE_IMG[B.stage] || "village"}.webp`, document.baseURI).href})">${STAGES[B.stage]}</div><div class="bt-floor"></div>
          <div class="bt-plate bt-foe-plate"><div class="bt-name">${esc(B.name)} <span class="bt-en">${esc(B.en)}</span></div>
            <div class="bt-hp"><b>${B.bar}</b><div class="bt-hp-track"><i class="tone-${B.tone}" style="width:${fillOf() * 100}%"></i></div></div><div class="bt-chips" id="bt-chips"></div></div>
          <div class="bt-spot bt-foe-spot${B.wide ? " wide" : ""}"><div class="bt-shadow"></div><div class="bt-bubble" id="bt-bubble"></div><div class="bt-fig bt-foe" id="bt-foe" style="--z:${FOE_ZOOM[B.id] || 1}">${B.art ? window.Creatures.html(B.art) : F.person(foeLook)}</div></div>
          <div class="bt-spot bt-me-spot"><div class="bt-shadow"></div><div class="bt-fig bt-me" id="bt-me">${F.person(meLook)}</div></div>
          <div class="bt-plate bt-me-plate"><div class="bt-name">${esc(me.name)} <span class="bt-en">you</span></div>
            <div class="bt-hp"><b>HP</b><div class="bt-hp-track"><i class="hp-g" style="width:100%"></i></div></div><div class="bt-sub" id="bt-me-hp">${mine}/${hearts}</div></div>
          <div class="bt-fxl"></div></div>
        <div class="bt-ui"><div class="bt-text in" id="bt-text"></div><div class="bt-moves" id="bt-moves"></div></div></div>`;
      const foeEl = $("#bt-foe"), meEl = $("#bt-me"), foeBar = ".bt-foe-plate .bt-hp-track i";
      ov.onclick = (e) => {
        if (e.target.closest("#boss-flee")) return finish(false);
        const b = choice && e.target.closest(choice.sel);
        if (b) { const c = choice; choice = null; c.r(b); }
      };
      document.addEventListener("keydown", onKey);
      ov.classList.add("show");
      chips();

      // ---- your moves ----
      async function playMove(m) {
        const A = meEl.querySelector(".fg-arm.f") || document.createElement("div"), H = A.querySelector(".fg-hold") || document.createElement("div"), foeC = () => rel(foeEl), dx = Math.max(60, foeC().x - rel(meEl).x - 120);
        const tgt = () => { const r = foeC(); return { x: r.x, y: r.y - r.h * .12 }; };
        const swing = (kf, ms) => anim(A, kf, { duration: ms });
        const lunge = (d, ms) => anim(meEl, [{ translate: "0 0" }, { translate: `${d}px 0`, offset: .42 }, { translate: `${d}px 0`, offset: .66 }, { translate: "0 0" }], { duration: ms });
        const hit = (color, big) => { const t = tgt(); burst(t.x, t.y, color, 14, big); flash(foeEl); shake(big); anim(foeEl, [{ translate: "0 0" }, { translate: "16px 0" }, { translate: "0 0" }], { duration: 260 }); try { Sfx.hit ? Sfx.hit(big) : Sfx.quest(); } catch {} };
        try { Sfx.whoosh?.(); } catch {}
        H.innerHTML = m.weapon ? F.weaponSvg(m.weapon === "fan" ? "fan" : m.weapon === "ruler" ? "ruler" : "sword") : "";
        if (m.anim === "punch") { await Promise.all([lunge(dx, 620), swing([{ transform: "rotate(0)" }, { transform: "rotate(-92deg)", offset: .4 }, { transform: "rotate(-92deg)", offset: .66 }, { transform: "rotate(0)" }], 620), wait(270).then(() => hit("#fff"))]); }
        else if (m.anim === "slash") {
          await Promise.all([lunge(dx * .8, 760), swing([{ transform: "rotate(-170deg)" }, { transform: "rotate(-170deg)", offset: .2 }, { transform: "rotate(10deg)", offset: .5 }, { transform: "rotate(10deg)", offset: .7 }, { transform: "rotate(0)" }], 760),
            wait(380).then(() => { const t = tgt(); spawn("", "bt-slash", t.x, t.y); wait(400).then(() => $(".bt-slash")?.remove()); hit("#dfe6ee", true); })]);
        } else if (m.anim === "throw") {
          swing([{ transform: "rotate(0)" }, { transform: "rotate(-160deg)", offset: .35 }, { transform: "rotate(-60deg)", offset: .6 }, { transform: "rotate(0)" }], 640);
          await fly(hand(meEl), tgt(), { html: `<span class="bt-item">${m.item}</span>`, ms: 520, arc: 90, spin: 720, delay: 240 }); hit("#f2c14e");
        } else if (m.anim === "ink") {
          swing([{ transform: "rotate(0)" }, { transform: "rotate(-130deg)", offset: .4 }, { transform: "rotate(-20deg)", offset: .6 }, { transform: "rotate(0)" }], 600);
          await fly(hand(meEl), tgt(), { html: `<i class="bt-ink"></i>`, ms: 460, arc: 40, delay: 220 });
          const t = tgt(); spawn("墨", "bt-splat", t.x, t.y); wait(1300).then(() => $(".bt-splat")?.remove()); hit("#2b2b3a", true);
        } else if (m.anim === "sparkle") {
          anim(meEl, [{ translate: "0 0" }, { translate: "0 8px" }, { translate: "0 0" }], { duration: 500 });
          await Promise.all(Array.from({ length: 7 }, (_, k) => fly(hand(meEl), { x: tgt().x + (k - 3) * 10, y: tgt().y - 20 }, { html: `<span class="bt-item sm">${k % 2 ? "✨" : "🌸"}</span>`, ms: 700, arc: 40 + k * 8, delay: k * 70 })));
          try { Sfx.drop(); } catch {}
        } else if (m.anim === "taunt") {
          await Promise.all([lunge(dx * .35, 700), swing([{ transform: "rotate(0)" }, { transform: "rotate(-80deg)", offset: .35 }, { transform: "rotate(-80deg)", offset: .75 }, { transform: "rotate(0)" }], 700),
            wait(300).then(() => { const t = tgt(); pop(t.x, t.y - 70, "💢", "emo"); shake(false); })]);
        } else if (m.anim === "petals") {
          swing([{ transform: "rotate(0)" }, { transform: "rotate(-70deg)", offset: .4 }, { transform: "rotate(0)" }], 700);
          await Promise.all([fly(hand(meEl), tgt(), { html: `<span class="bt-item">📜</span>`, ms: 800, arc: 50 }), ...Array.from({ length: 6 }, (_, k) => fly(hand(meEl), { x: tgt().x, y: tgt().y + (k - 3) * 14 }, { html: `<span class="bt-item sm">🌸</span>`, ms: 800, arc: 70, delay: k * 60 }))]);
        } else if (m.anim === "dance") {
          const c = rel(meEl);
          await Promise.all([anim(meEl, [{ scale: "1 1" }, { scale: "-1 1" }, { scale: "1 1" }, { scale: "-1 1" }, { scale: "1 1" }], { duration: 1000 }), ...Array.from({ length: 8 }, (_, k) => fly({ x: c.x, y: c.y }, { x: c.x + Math.cos(k * .785) * 90, y: c.y + Math.sin(k * .785) * 70 }, { html: `<span class="bt-item sm">${k % 2 ? "💮" : "🌸"}</span>`, ms: 800, delay: k * 50 }))]);
          await Promise.all(Array.from({ length: 5 }, (_, k) => fly({ x: c.x, y: c.y }, { x: tgt().x, y: tgt().y - 20 + k * 8 }, { html: `<span class="bt-item sm">💖</span>`, ms: 600, arc: 40, delay: k * 60 })));
        }
        if (m.anim === "bolt") {
          const w = swing([{ transform: "rotate(0)" }, { transform: "rotate(-90deg)", offset: .35 }, { transform: "rotate(-90deg)", offset: .75 }, { transform: "rotate(0)" }], 560);
          await wait(200); await fly(hand(meEl), tgt(), { html: `<i class="bt-orb" style="--c:${m.color || "#ff7a2e"}"></i>`, ms: 420 }); hit(m.color || "#ff7a2e", true); await w;
        }
        H.innerHTML = "";
      }

      // ---- their attacks (when you answer wrong) ----
      async function hurtMe(cost) {
        const t = rel(meEl); mood(meEl, "h");
        flash(meEl); shake(true); burst(t.x, t.y - 20, "#e8412f", 12, true); pop(t.x, t.y - 80, "-" + cost, "dmg bad"); try { Sfx.fizzle(); } catch {}
        await anim(meEl, [{ translate: "0 0" }, { translate: "-34px 0", offset: .3 }, { translate: "0 0" }], { duration: 420 });
        mood(meEl, "n");
      }
      async function foeAttack(cost) {
        if (R?.attack) { mood(foeEl, "a"); await R.attack({ foeEl, meEl, fly, anim, wait, rel, hand, hurtMe, mood, shake, burst, pop, spawn, flash }, cost, st); mood(foeEl, "n"); return; }
        const A = foeEl.querySelector(".fg-arm.f") || document.createElement("div"), H = A.querySelector(".fg-hold") || document.createElement("div"), me$ = () => { const r = rel(meEl); return { x: r.x, y: r.y - r.h * .1 }; };
        const dxm = rel(meEl).x - rel(foeEl).x + 120;
        mood(foeEl, "a");
        if (B.id === "bull") {   // shoulder charge
          await Promise.all([anim(foeEl, [{ translate: "0 0" }, { translate: "30px 0", offset: .2 }, { translate: `${dxm}px 0`, offset: .45 }, { translate: `${dxm}px 0`, offset: .62 }, { translate: "0 0" }], { duration: 900 }),
            anim(A, [{ transform: "rotate(0)" }, { transform: "rotate(-95deg)", offset: .45 }, { transform: "rotate(-95deg)", offset: .62 }, { transform: "rotate(0)" }], { duration: 900 }),
            wait(400).then(() => hurtMe(cost))]);
        } else if (B.id === "madam") {   // fan of petal blades
          anim(A, [{ transform: "rotate(0)" }, { transform: "rotate(-100deg)", offset: .3 }, { transform: "rotate(-60deg)", offset: .6 }, { transform: "rotate(0)" }], { duration: 700 });
          await Promise.all(Array.from({ length: 3 }, (_, k) => fly(hand(foeEl), { x: me$().x, y: me$().y + (k - 1) * 28 }, { html: `<span class="bt-item">💮</span>`, ms: 480, spin: -540, delay: 200 + k * 110 })));
          await hurtMe(cost);
        } else if (B.id === "merchant") {   // coin barrage
          anim(A, [{ transform: "rotate(0)" }, { transform: "rotate(-150deg)", offset: .3 }, { transform: "rotate(-60deg)", offset: .55 }, { transform: "rotate(0)" }], { duration: 700 });
          await Promise.all(Array.from({ length: 5 }, (_, k) => fly(hand(foeEl), { x: me$().x + (k % 2 ? 10 : -10), y: me$().y + (k - 2) * 14 }, { html: `<span class="bt-item sm">🪙</span>`, ms: 520, arc: 70, spin: 540, delay: 120 + k * 90 })));
          await hurtMe(cost);
        } else {   // teacher: walks up and whacks you with the ruler
          H.innerHTML = F.weaponSvg("ruler");
          await Promise.all([anim(foeEl, [{ translate: "0 0" }, { translate: `${dxm * .8}px 0`, offset: .45 }, { translate: `${dxm * .8}px 0`, offset: .7 }, { translate: "0 0" }], { duration: 1000 }),
            anim(A, [{ transform: "rotate(0)" }, { transform: "rotate(-170deg)", offset: .35 }, { transform: "rotate(10deg)", offset: .5 }, { transform: "rotate(10deg)", offset: .7 }, { transform: "rotate(0)" }], { duration: 1000 }),
            wait(500).then(async () => { pop(me$().x, me$().y - 60, "啪!", "emo"); await hurtMe(cost); })]);
          H.innerHTML = "";
        }
        mood(foeEl, "n");
      }

      // ---- one turn ----
      function question() {
        if (qi >= targets.length) { targets = pool(level).picks; qi = 0; }
        return makeQuestion(targets[qi++], p);
      }
      async function answerPhase(q) {
        say(q.prompt);
        $("#bt-moves").className = "bt-moves";
        $("#bt-moves").innerHTML = q.options.map((o, k) => `<button class="bt-move m${k}" data-k="${esc(o.key)}"><kbd>${k + 1}</kbd><span>${o.label}</span></button>`).join("");
        if (q.say) { Sfx.duck?.(true); wait(250).then(() => UI.say(q.say)); const b = $("#bq-say"); if (b) b.onclick = () => UI.say(q.say); const h = $("#bq-hint"); if (h) h.onclick = () => { $("#bq-pyhint").hidden = false; h.hidden = true; }; }
        const t0 = Date.now(); let tick = 0;
        const pickP = ask$(".bt-move");
        const tl = curTimer ? new Promise(r => { $("#bt-text").insertAdjacentHTML("beforeend", `<div class="bt-timer"><i></i></div>`); const bar = $(".bt-timer i"); tick = setInterval(() => { const f = 1 - (Date.now() - t0) / (curTimer * 1000); if (bar) bar.style.width = Math.max(0, f * 100) + "%"; if (f <= 0) { clearInterval(tick); choice = null; r(null); } }, 80); timers.add(tick); }) : new Promise(() => {});
        const b = await Promise.race([pickP, tl]); clearInterval(tick); Sfx.duck?.(false);
        const ms = Date.now() - t0;
        $("#bt-moves").querySelectorAll(".bt-move").forEach(x => { x.disabled = true; if (x.dataset.k === q.answer) x.classList.add("right"); });
        if (b) b.classList.add(b.dataset.k === q.answer ? "right" : "wrong");
        return { ok: !!b && b.dataset.k === q.answer, timeout: !b, fast: ms < 4000 };
      }
      async function movePhase() {
        const ids = Object.keys(F.MOVES), have = ids.filter(F.owned).filter(id => !R?.locked?.(id, st)), locked = ids.length - ids.filter(F.owned).length;
        say(`<b>Right!</b> Choose your move.${R?.locked && st.erased?.length ? ` <small class="bt-lock">✒ ${st.erased.length} erased: answer 2 right in a row</small>` : ""}${locked ? ` <small class="bt-lock">🔒 ${locked} more to unlock: level up and beat bosses</small>` : ""}`);
        const box = $("#bt-moves"); box.className = "bt-moves mv";
        box.innerHTML = have.map((id, k) => { const m = F.MOVES[id], poor = m.cost === "incense" && !(adv.incense > 0); return `<button class="bt-mv t-${m.tag}" data-m="${id}" ${poor ? "disabled" : ""} title="${poor ? "needs 1 incense" : ""}"><b>${m.icon}</b><span>${m.name}</span><kbd>${k + 1}</kbd>${m.cost ? `<small>${poor ? "no incense" : "−1 🪔"}</small>` : ""}</button>`; }).join("");
        const b = await ask$(".bt-mv"); const m = F.MOVES[b.dataset.m]; b.classList.add("on");
        box.querySelectorAll(".bt-mv").forEach(x => x.disabled = true);
        return m;
      }
      async function intro() {
        mood(foeEl, "n");
        anim(foeEl, [{ translate: "320px 0", opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 800, easing: "cubic-bezier(.2,.9,.3,1)" });
        await anim(meEl, [{ translate: "-320px 0", opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 800, easing: "cubic-bezier(.2,.9,.3,1)" });
        say(`<b>${esc(B.name)}</b> ${esc(B.en)}<br><small>${esc(B.title)}</small>`);
        await speak(B.intro, 1900);
        say(`💡 <small>${esc(B.hint)}</small><button class="btn-primary bt-go" id="bt-go">Fight!</button>`);
        await ask$("#bt-go");
      }

      (async () => {
        await intro();
        try { Sfx.battleStart(); } catch {}
        while (!over) {
          if (B.id === "madam") { st.taste = ["poem", "dance", "gift"][Math.floor(Math.random() * 3)]; }
          curTimer = R?.turn ? R.turn(st) : (B.timer || 0);
          chips();
          const q = question(), r = await answerPhase(q);
          if (over) return;
          await wait(500);
          if (r.ok) {
            right++; streak++; best = Math.max(best, streak); R?.onRight?.(st, streak);
            if (perk.heal && streak % 3 === 0 && mine < hearts) { mine++; setBar(".bt-me-plate .bt-hp-track i", hpf(), hpTone(hpf())); $("#bt-me-hp").textContent = mine + "/" + hearts; say(`<b>${esc(perk.name)}</b>: +1 HP`); }
            const m = await movePhase(); if (over) return;
            if (m.cost === "incense") { adv.incense = Math.max(0, (adv.incense || 0) - 1); Engine.save(); }
            say(`${esc(me.name)} uses <b>${m.icon} ${esc(m.name)}</b>!`);
            await playMove(m); if (over) return;
            const x = R?.react ? R.react(m, st, r.fast) : react(B, m, st, r.fast), d = x.delta + (streak >= (perk.combo || 3) && x.delta > 0 ? 1 : 0) + (perk.dmg && x.delta > 0 ? 1 : 0);
            v = Math.max(0, Math.min(max, v + dir * d));
            mood(foeEl, x.mood); setBar(foeBar, fillOf()); R?.sync?.(st, foeEl);
            if (x.sfx) { try { Sfx[x.sfx]?.(); } catch {} }
            const t = rel(foeEl);
            if (d !== 0) pop(t.x, t.y - 90, `${d > 0 ? (dir > 0 ? "+" : "-") : (dir > 0 ? "-" : "+")}${Math.abs(d)}${x.crit ? " ★" : ""}`, x.crit ? "crit" : (d < 0 ? "dmg bad" : "dmg"));
            if (B.id === "bull" && x.delta === 0 && m.tag === "praise") { pop(t.x + 40, t.y - 60, "🎈", "emo"); }
            say(`${x.crit ? "<b>A big reaction!</b> " : ""}${r.fast && B.id === "teacher" ? "⚡ Quick answer bonus! " : ""}${streak >= (perk.combo || 3) && x.delta > 0 ? `<b>Combo ×${streak}!</b> ` : ""}<small>${esc(x.line[1])}</small>`);
            chips(); await speak(x.line, 1700);
            if (dir < 0 ? v <= 0 : v >= max) return end(true);
            const ph = R?.phase?.(st, fillOf());
            if (ph) { try { Sfx[ph.sfx || "roar"]?.(); } catch {} shake(true); chips(); await speak(ph.line, 1900); }
            mood(foeEl, "n");
          } else {
            streak = 0;
            let cost = 1;
            if (R) { cost = R.wrong ? R.wrong(st, r) : 1; R.sync?.(st, foeEl); }
            if (B.id === "bull") { if (st.shield) { cost = 0; st.shield = 0; } else if (st.rage > 0) { cost = 2; } st.rage = Math.max(0, st.rage - 1); }
            if (B.id === "madam") { v = Math.max(0, v - 1); setBar(foeBar, fillOf()); }
            if (cost && ((perk.free && !st.freeUsed && (st.freeUsed = 1)) || (perk.luck && Math.random() < perk.luck))) cost = 0;
            const relaxed = !!window.HF_OPTS?.relaxed; if (relaxed) cost = 0;   // Relaxed: no HP lost, the answer is shown
            const w = targets[qi - 1];
            say(`${r.timeout ? "⏱ Too slow! " : "✗ "}${relaxed ? "No worries. " : ""}It was <b class="hz">${esc(w)}</b> ${esc(Lexicon.get(w).py)}: ${esc(gloss(w))}`);
            speak(B.atk, 1200);
            if (cost) { await foeAttack(cost); mine = Math.max(0, mine - cost); setBar(".bt-me-plate .bt-hp-track i", hpf(), hpTone(hpf())); $("#bt-me-hp").textContent = mine + "/" + hearts; }
            else { mood(foeEl, "s"); await wait(900); speak(["哎呀，不打你了。", "Aw, I'll go easy on you."], 1300); }
            if (over) return;
            chips(); mood(foeEl, "n");
            if (mine <= 0) return end(false);
          }
          await wait(500);
        }
      })();

      async function end(won) {
        if (over) return;
        try { Sfx.battleStop(); } catch {}
        say(won ? `<b>${esc(B.name)}</b> ${B.id === "madam" ? "is yours!" : "is beaten!"}` : `Not quite, try again. <b>${esc(B.name)}</b> takes this round.`);
        $("#bt-moves").innerHTML = "";
        try { won ? Sfx.levelUp() : Sfx.fizzle(); } catch {}
        const t = rel(won ? foeEl : meEl);
        if (won && B.id === "madam") { mood(foeEl, "s"); for (let k = 0; k < 10; k++) fly({ x: t.x, y: t.y }, { x: t.x + (Math.random() - .5) * 200, y: t.y - 130 - Math.random() * 60 }, { html: `<span class="bt-item">💖</span>`, ms: 1100, delay: k * 90 }); await wait(1500); }
        else { mood(won ? foeEl : meEl, "h"); await anim(won ? foeEl : meEl, [{ rotate: "0deg", translate: "0 0" }, { rotate: won ? "-84deg" : "84deg", translate: `${won ? -10 : 10}px 54px` }], { duration: 900, fill: "forwards" }); await wait(500); }
        if (over) return;
        speak(won ? B.win : B.lose, 1800);
        await wait(1500); if (over) return;
        if (won) { adv.duels = adv.duels || {}; adv.duels[B.id] = (adv.duels[B.id] || 0) + 1; Engine.save(); }
        const gained = Object.keys(F.MOVES).filter(F.owned).filter(id => !before.includes(id));
        $("#bt-text").innerHTML = `<div class="bt-result ${won ? "win" : "lose"}"><h3>${won ? "You did it!" : "Not quite, try again"}</h3>
          <p>${won ? `You kept ${mine} of ${hearts} HP.` : "A little more practice and you will get it."} · ${right} right · best combo ×${best}</p>
          ${gained.map(id => `<p class="bt-new">New move: <b>${F.MOVES[id].icon} ${esc(F.MOVES[id].name)}</b></p>`).join("")}
          <button class="btn-primary" id="boss-done">${won ? "Continue" : "Back"}</button></div>`;
        choice = null; ov.onclick = (e) => { if (e.target.closest("#boss-flee")) return finish(false); if (e.target.id === "boss-done") finish(won); };
      }
    });
  }
  return { fight, pool, makeQuestion };   // pool and makeQuestion are exposed for tests
})();
