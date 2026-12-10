// 对话 Talking to villagers: quests, the Buddha's wishes, lessons, trading and free AI chat.
// The player can only speak with words they own (+ free grammar/social words).
const Talk = (() => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const { esc } = UI;
  const box = $("#talk");
  const FREE = [...new Set([...window.GLUE, ...window.TALK_EXTRA])];
  const FREE_SET = new Set(FREE);
  const PUNCT = /[，。！？、,.!?]/g;
  const QUESTS = window.QUESTS;
  let npc = null, open = false, busy = false, history = [], mode = "menu", ctx = null;
  let tokens = [], query = "", lenF = 0, typing = null;

  const adv = () => Engine.state.adv;
  const qs = (id) => adv().quests[id] || (adv().quests[id] = { started: false, step: 0, done: false });
  const plain = (t) => t.join("").replace(PUNCT, "");
  const usable = (w) => FREE_SET.has(w) || Engine.has(w);
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  // ---------- quest logic ----------
  const available = (id) => { const q = QUESTS[id]; return !qs(id).started && (q.chapter || 0) <= adv().chapter && (q.requires || []).every(r => qs(r).done); };
  // ---------- story chapters ----------
  const CH = () => window.CHAPTERS[adv().chapter - 1] || null;
  /** The HSK level taught and quizzed right now: the current chapter's level (6 once the story is over). */
  const lessonLevel = () => (CH() ? CH().hsk : adv().chapter > window.CHAPTERS.length ? 6 : 1);
  const chapterReady = () => { const c = CH(); return !!c && Engine.hskOwned(c.hsk) >= c.goal; };
  function giveOk(step, w) {
    if (step.accept?.includes(w)) return true;
    if (step.contains && w.includes(step.contains)) return true;
    const g = Lexicon.get(w)?.g.toLowerCase() || "";
    return (step.meanings || []).some(m => new RegExp(`\\b${m}s?\\b`).test(g));
  }
  function stepReady(step) {
    if (step.type === "own") return Engine.has(step.word);
    if (step.type === "give") return Engine.all().some(w => giveOk(step, w));
    if (step.type === "say") return (step.need || []).every(w => Engine.has(w));
    if (step.type === "read" || step.type === "scene") return true;
    if (window.Steps?.has(step.type)) return true;   // mini-games are always playable
    if (step.type === "boss") return true;      // always ready to fight
    return false;                                 // deliver: the other villager acts
  }
  function marker(id) {
    const n = window.NPCS.find(x => x.id === id); if (!n) return null;
    if (deliveriesFor(id).length) return { ch: "📦", ready: true };
    for (const qid of n.quests) {
      const s = qs(qid); if (s.done) continue;
      if (s.started) return { ch: "？", ready: stepReady(QUESTS[qid].steps[s.step]) };
      if (available(qid)) return { ch: "！", ready: true };
    }
    if (id === "guide" && chapterReady()) return { ch: "！", ready: true };
    if (id === "buddha" && adv().incense > 0) return { ch: "✦", ready: true };
    return null;
  }

  // ---------- pinyin for a Chinese line ----------
  function pinyinOf(zh) {
    const out = [];
    for (const run of zh.match(/[㐀-鿿]+|[^㐀-鿿]+/g) || []) {
      if (!/[㐀-鿿]/.test(run)) { out.push((/^[A-Za-z0-9]/.test(run) ? " " : "") + run.replace(/[，。！？、]/g, m => ({ "，": ",", "。": ".", "！": "!", "？": "?", "、": "," }[m]))); continue; }
      for (let i = 0; i < run.length;) {
        let w = null;
        for (let n = Math.min(6, run.length - i); n >= 1; n--) if (Lexicon.has(run.substr(i, n))) { w = run.substr(i, n); break; }
        if (!w) w = run[i];
        out.push(" " + (w.length === 1 ? (Lexicon.pyAt(run, i) || w) : (Lexicon.get(w)?.py || w))); i += w.length;
      }
    }
    return out.join("").replace(/\s+([,.!?”"])/g, "$1").replace(/([“"])\s+/g, "$1").trim();
  }

  // ---------- UI: speaking ----------
  function drawPortrait() {
    const c = $("#talk-portrait"), g = c.getContext("2d");
    g.clearRect(0, 0, c.width, c.height);
    if (npc.look === "buddha") {
      const gr = g.createRadialGradient(60, 70, 5, 60, 70, 70); gr.addColorStop(0, "rgba(255,214,120,.7)"); gr.addColorStop(1, "rgba(255,214,120,0)");
      g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      g.font = `86px "Ma Shan Zheng", KaiTi, serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffe7a0"; g.fillText("佛", 60, 78);
      return;
    }
    World.drawChar(g, 60, 146, npc.look, "down", performance.now() / 1000, false, 2.9);
  }
  function say(zh, en, { log = true } = {}) {
    if (typing) typing.skip();
    $("#talk-zh").textContent = ""; $("#talk-py").textContent = pinyinOf(zh); $("#talk-en").textContent = "";
    $("#talk-py").classList.remove("in"); $("#talk-en").classList.remove("in");
    if (log) history.push({ who: "npc", zh });
    if (UI.opts.tts) UI.say(zh.replace(/[…—]/g, ""));
    const voice = { guide: 6, monk: 7, teacher: 3, farmer: 1, child: 10, grandma: 4, merchant: 2, keeper: 0, spirit: 12, guard: 5, hermit: 0, buddha: -2 }[npc.look] ?? 5;
    return new Promise(res => {
      let i = 0, done = false;
      const chars = [...zh];
      const finish = () => { if (done) return; done = true; clearInterval(t); $("#talk-zh").textContent = zh; $("#talk-py").classList.add("in"); $("#talk-en").textContent = en; $("#talk-en").classList.add("in"); typing = null; res(); };
      const t = setInterval(() => {
        if (i >= chars.length) return finish();
        $("#talk-zh").textContent += chars[i];
        if (/[㐀-鿿]/.test(chars[i])) Sfx.blip(voice + (i % 3));
        i++;
      }, 55);
      typing = { skip: finish };
    });
  }
  const thinking = (on) => { $("#talk-zh").classList.toggle("thinking", on); if (on) { $("#talk-zh").textContent = "……"; $("#talk-py").textContent = ""; $("#talk-en").textContent = ""; $("#talk-py").classList.remove("in"); $("#talk-en").classList.remove("in"); } };

  // ---------- menu ----------
  // ---------- delivery quests ----------
  /** quest ids that are waiting to hand something to the villager `id` */
  function deliveriesFor(id) {
    return Object.keys(QUESTS).filter(qid => { const s = qs(qid); if (!s.started || s.done) return false; const st = QUESTS[qid].steps[s.step]; return st.type === "deliver" && st.to === id; });
  }
  async function deliverAsk(qid) {
    const st = QUESTS[qid].steps[qs(qid).step];
    busy = true; await say(st.ask[0], ""); busy = false;     // Chinese only: working out what they want is the exercise
    const bag = [...st.bag];
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }   // Fisher-Yates: every order is equally likely
    $("#talk-opts").innerHTML = bag.map(([w, en, e]) => opt(`dpick:${qid}:${w}`, `${e} <span class="hz" lang="zh-CN">${esc(w)}</span> ${esc(en)}`, "quest")).join("") + opt("back", "↩ Back");
  }
  async function deliverPick(qid, w) {
    const st = QUESTS[qid].steps[qs(qid).step];
    if (w !== st.item) { UI.toast("Not that one. Read what they said again.", "red"); busy = true; await say("不是这个。再听一听。", ""); busy = false; return deliverAsk(qid); }   // the English goes in a toast: deliverAsk() blanks the speech bubble's English
    const e = Lexicon.get(st.item);
    const res = Engine.grant(st.item, npc.name, `Delivered to ${npc.name}.`);       // learning it: the delivered noun joins your collection
    UI.toast(`📦 Delivered <b>${esc(st.item)}</b> ${esc(e?.py || "")}: ${esc(st.bag.find(b => b[0] === st.item)[1])}${res.kind === "new" ? " · new word!" : ""}`, "gold");
    UI.renderInventory(); UI.updateHud();
    busy = true; await say("谢谢你！" + st.ask[0], "Thank you! (" + st.ask[1] + ")"); busy = false;
    return advance(qid);
  }
  // ---------- boss battles ----------
  // fade the talk box while something else (a duel, a scene, a mini-game) is on screen; always bring it back, even on an error
  async function dimWhile(fn) { box.classList.add("dim"); try { return await fn(); } finally { box.classList.remove("dim"); } }
  // optional sparring: a friendly rematch against one of the four people. The first win pays a little; the move drops come from winning at all.
  async function spar() {
    const id = npc.spar, lvl = Math.min(Math.max(Engine.levelCap(), 1), 3);
    const won = await dimWhile(() => Boss.fight({ boss: id, title: "Sparring", level: lvl, rounds: 4, hearts: 3 }));
    if (!won) { busy = true; await say("再来！", "Come again!"); busy = false; return menu(); }
    const sp = (adv().spar = adv().spar || {});
    if (!sp[id]) { sp[id] = 1; adv().incense += 1; const up = Engine.awardXp(40); Engine.save(); UI.toast("⚔ First sparring win · +1 香 · +40 XP", "gold"); if (up) UI.levelUp(); } else { sp[id]++; Engine.save(); }
    UI.updateHud(); renderHud(); menu();
  }
  // a chapter mini-game (js/steps.js): pass it to move the quest on, close it to come back later
  async function playStep(qid) {
    const st = QUESTS[qid].steps[qs(qid).step];
    const ok = await dimWhile(() => Steps.run(st));
    if (ok) return advance(qid);
    busy = true; await say("没关系。准备好了，再来。", "No problem. Come back when you're ready."); busy = false; menu();
  }
  async function bossFight(qid) {
    const st = QUESTS[qid].steps[qs(qid).step];
    const won = await dimWhile(async () => {
      for (const sc of [].concat(st.scene || [])) await Scene.play(sc);
      const w = await Boss.fight({ npc, boss: st.boss, title: `Duel: ${st.en}`, level: st.level, rounds: st.rounds, hearts: st.hearts });
      if (w && st.winScene) await Scene.play(st.winScene.replace("{ending}", adv().story?.ending || "erase"));
      return w;
    });
    if (won) return advance(qid);
    busy = true; await say("再来！先多学一些字吧。", "Come again! Learn a few more words first."); busy = false;
    return menu();
  }

  function opt(act, label, cls = "") { return `<button class="t-opt ${cls}" data-act="${act}">${label}</button>`; }
  function menu() {
    mode = "menu"; ctx = null;
    $("#talk-compose").classList.remove("show");
    let html = "";
    for (const qid of deliveriesFor(npc.id)) html += opt(`deliver:${qid}`, "📦 交货 Hand over an item", "quest");
    for (const qid of npc.quests) {
      const q = QUESTS[qid], s = qs(qid);
      if (s.done) continue;
      if (!s.started) {
        if (available(qid)) html += opt(`start:${qid}`, `📜 ${esc(q.zh)} · ${esc(q.title)}`, "quest");
        else if ((q.chapter || 0) > adv().chapter) html += opt(`locked:${qid}`, `🔒 ${esc(q.zh)} · ${esc(q.title)}`, "quest");   // not open yet: say why instead of showing nothing
        continue;
      }
      const step = q.steps[s.step];
      if (step.type === "give") html += opt(`give:${qid}`, "🎁 给 Give a word", "quest");
      if (step.type === "say") html += opt(`say:${qid}`, "💬 说 Say it", "quest");
      if (window.Steps?.has(step.type)) html += opt(`play:${qid}`, Steps.label(step.type), "quest");
      if (step.type === "boss") html += opt(`boss:${qid}`, `⚔ 挑战 Challenge ${esc(step.name)}`, "quest");
      if (step.type === "own") html += Engine.has(step.word) ? opt(`own:${qid}`, `✅ 我认识“${esc(step.word)}”`, "quest") : "";
      if (step.type === "read" || step.type === "scene") { html += opt(`read:${qid}`, "▸ 继续 Continue", "quest"); continue; }
      html += opt(`hint:${qid}`, "💡 Hint");
    }
    if (npc.special === "story" && CH()) {
      const c = CH(), have = Engine.hskOwned(c.hsk);
      html += chapterReady() ? opt("chapter-done", `🎉 完成${esc(c.zh)} Finish chapter ${c.n}`, "quest") : opt("chapter", `📖 ${esc(c.zh)} · HSK ${c.hsk} <small>${have}/${c.goal}</small>`, "special");
    }
    if (npc.special === "wish") html += opt("wish", `🙏 求字 Ask for a word <small>1 香</small>`, "special");
    if (npc.special === "teach") html += opt("lesson", "📖 上课 Lesson", "special") + opt("teach", `🎓 教我 Teach me a word <small>1 课</small>`, "special") + opt("hsk", `📚 HSK ${lessonLevel()} word <small>1 课</small>`, "special");
    if (npc.special === "trade") html += opt("sell", "💰 卖字 Sell a word", "special");
    if (npc.spar) html += opt("spar", `⚔ 切磋 Spar${(adv().spar || {})[npc.spar] ? "" : " <small>first win: +1 香</small>"}`, "special");
    html += opt("chat", "💬 聊天 Chat") + opt("bye", "👋 再见 Bye");
    $("#talk-opts").innerHTML = html;
  }

  async function act(a) {
    if (busy) return;
    const [kind, qid, extra] = a.split(":");
    Sfx.ui();
    if (kind === "boss") return bossFight(qid);
    if (kind === "play") return playStep(qid);
    if (kind === "spar") return spar();
    if (kind === "deliver") return deliverAsk(qid);
    if (kind === "dpick") return deliverPick(qid, extra);
    if (kind === "bye") { await say(...pick(["再见！", "Goodbye!"], ["慢走！", "Take care!"])); return close(); }
    if (kind === "start") {
      qs(qid).started = true; Engine.save(); renderHud();
      const st = QUESTS[qid].steps[0];
      if (st.type === "read" || st.type === "scene") return readStep(qid);
      await say(...st.prompt); return menu();
    }
    if (kind === "locked") { const q = QUESTS[qid], c = window.CHAPTERS[q.chapter - 1]; await say("时候还没到。", `Not yet. This opens in chapter ${q.chapter}${c ? ` (${c.title})` : ""}: finish the earlier chapter with ${(window.NPCS.find(n => n.special === "story") || {}).name || "the guide"} first.`); return menu(); }
    if (kind === "read") return readStep(qid);
    if (kind === "chapter") { const c = CH(); await say(`${c.zh}：认识${c.goal}个HSK${c.hsk}级的词。`, `${c.title}: learn ${c.goal} new HSK ${c.hsk} words by forging, splitting, lessons or wishes (starters and given roots don't count). You have ${Engine.hskOwned(c.hsk)}. Press B for the 书 Book to see which ones you can forge.`); return menu(); }
    if (kind === "chapter-done") return finishChapter();
    if (kind === "hsk") {
      if (adv().credits < 1) { await say("先上课，再学新词。", "Take a lesson first, then you can learn new words."); return menu(); }
      return hskLesson();
    }
    if (kind === "hint") { const st = QUESTS[qid].steps[qs(qid).step]; return UI.toast(`💡 ${esc(st.hint || st.prompt[1])}`, "gold"); }
    if (kind === "own") return advance(qid);
    if (kind === "give") return openPalette("give", qid);
    if (kind === "say") { const st = QUESTS[qid].steps[qs(qid).step]; return openCompose({ kind: "say", qid, target: st.target, prompt: st.prompt[1] }); }
    if (kind === "chat") return openCompose({ kind: "chat", prompt: `Say anything to ${npc.name}. ${Ollama.online ? `${Ollama.model} plays the character.` : "Connect an AI (☰ Menu) for real conversations."}` });
    if (kind === "wish") return wishStart();
    if (kind === "lesson") return lessonStart();
    if (kind === "teach") {
      if (adv().credits < 1) { await say("先上课，再学新词。", "Take a lesson first, then you can learn new words."); return menu(); }
      return openPalette("teach");
    }
    if (kind === "sell") return openPalette("sell");
  }
  const pick = (...a) => a[Math.floor(Math.random() * a.length)];

  // multi-page explanations: each page waits for "Next"
  let nextResolve = null;
  const waitNext = (last) => new Promise(r => { nextResolve = r; $("#talk-opts").innerHTML = opt("next", last ? "✓ 好的 Got it" : "▸ Next", "quest"); });
  async function readStep(qid) {
    const cur = QUESTS[qid].steps[qs(qid).step];
    if (cur.type === "scene") { busy = true; await dimWhile(() => Scene.play(cur.scene)); busy = false; return advance(qid); }
    const pages = cur.pages;
    busy = true;
    for (let i = 0; i < pages.length; i++) { await say(...pages[i]); busy = false; await waitNext(i === pages.length - 1); busy = true; }
    busy = false;
    return advance(qid);
  }
  async function readPages(pages) {
    for (let i = 0; i < pages.length; i++) { await say(...pages[i]); await waitNext(i === pages.length - 1); }
  }
  async function startChapter(n) {
    const c = window.CHAPTERS[n - 1];
    adv().chapter = n; adv().incense += c.incense; Engine.forgeInertReset(); Engine.save();
    Engine.refreshQuest(); // opens this chapter's HSK level on the quest track
    const roots = Engine.grantRoots([...c.roots], (npc && npc.name) || "阿福", n);
    Sfx.levelUp(); Vfx.flash("#f2c14e", 0.3); Vfx.glyphRain(roots.slice(0, 40), 40); UI.shake("m");
    UI.toast(`📖 <b>${esc(c.zh)} · ${esc(c.title)}</b> · ${roots.length} new roots (字根) and +${c.incense} 香`, "gold");
    UI.renderInventory(); UI.updateHud(); renderHud();
    if (c.introScene && window.Scene?.has(c.introScene)) await dimWhile(() => Scene.play(c.introScene)); else await readPages(c.intro);   // the pages are read in the talk box itself: keep it solid
  }
  async function finishChapter() {
    const c = CH(); if (!c || !chapterReady()) return menu();
    if (window.Pro?.blocked(c.n + 1)) { await say("下一章要用专业版。", "The next chapter is part of Pro."); Pro.show("The next chapter is part of Cinnabar Pro."); return menu(); }
    const up = Engine.awardXp(100 * c.n);
    const p = World.npcScreen(npc.id); Sfx.quest(); Vfx.rays(p.x, p.y, "#f2c14e", 2000); Vfx.burst(p.x, p.y, "#f2c14e", 90, 9, 4);
    await say(...c.outro);
    if (c.outroScene && window.Scene?.has(c.outroScene)) await dimWhile(() => Scene.play(c.outroScene));
    if (up) UI.levelUp();
    if (c.n < window.CHAPTERS.length) await startChapter(c.n + 1);
    else { adv().chapter = window.CHAPTERS.length + 1; Engine.save(); Engine.refreshQuest(); Vfx.glyphRain(Engine.all().slice(-60), 80); UI.toast("🏆 You finished the story! Keep forging: there are thousands of words left to find.", "gold"); renderHud(); }
    menu();
  }

  async function advance(qid) {
    const q = QUESTS[qid], s = qs(qid);
    s.step++;
    if (s.step < q.steps.length) {
      Engine.save(); renderHud();
      if (q.steps[s.step].type === "read" || q.steps[s.step].type === "scene") return readStep(qid);
      if (npc.id !== q.npc) UI.toast(`📜 <b>${esc(q.zh)}</b> ${esc(q.steps[s.step].prompt[0])} <small>${esc(q.steps[s.step].prompt[1])}</small>`, "gold"); else await say(...q.steps[s.step].prompt);
      return menu();
    }
    s.done = true;
    const r = q.reward || {};
    adv().incense += r.incense || 0;
    const up = r.xp ? Engine.awardXp(r.xp) : false;
    Engine.save();
    const p = World.npcScreen(npc.id);
    Sfx.quest(); Vfx.rays(p.x, p.y, "#f2c14e", 1400); Vfx.burst(p.x, p.y, "#f2c14e", 60, 7, 3); UI.shake("m");
    UI.toast(`📜 Quest complete: <b>${esc(q.zh)}</b> ${esc(q.title)} · ${r.xp ? `+${r.xp} XP ` : ""}${r.incense ? `+${r.incense} 香` : ""}`, "gold");
    if (q.gate) setTimeout(() => World.openGate(q.gate), 600);
    if (npc.id !== q.npc) UI.toast(`🗣 ${esc(q.done[0])} <small>${esc(q.done[1])}</small>`, "gold"); else await say(...q.done);
    if (q.startsChapter && adv().chapter < q.startsChapter) await startChapter(q.startsChapter);
    if (up) UI.levelUp();
    UI.updateHud(); renderHud(); menu();
  }

  // ---------- word palette (give / sell / teach / compose) ----------
  function renderPalette() {
    const pool = mode === "compose" ? [...FREE, ...Engine.all().filter(w => !FREE_SET.has(w))] : Engine.all();
    const list = pool.filter(w => (!query || /^[，？！]$/.test(w) || Lexicon.matches(w, query)) && (FREE_SET.has(w) && mode === "compose" || UI.lenOk(w, lenF)));
    const sold = adv().sold;
    $("#talk-pal").innerHTML = list.map(w => {
      const free = mode === "compose" && FREE_SET.has(w), e = Lexicon.get(w);
      const dim = mode === "sell" && sold[w];
      return `<div class="lw${free ? " free" : ""}${dim ? " sold" : ""}" data-w="${esc(w)}" data-r="${free ? "glue" : Lexicon.rarity(w)}" title="${esc(e ? `${w} ${e.py} — ${e.g}` : w)}"><span class="hz" lang="zh-CN">${esc(w)}</span>${e ? `<span class="py">${esc(e.py)}</span>` : ""}</div>`;
    }).join("") || `<div class="inv-empty">No words match.</div>`;
  }
  function openPalette(kind, qid = null) {
    mode = kind; ctx = { kind, qid }; tokens = [];
    $("#talk-compose").classList.add("show", "pick"); $("#talk-strip").style.display = "none"; $(".talk-actions").style.display = "none";
    $("#talk-target").innerHTML = { give: "🎁 Pick a word to give", sell: "💰 Pick a word to sell. Rarer words pay more 香.", teach: "🎓 Pick a word you know. The teacher will teach you a related new one." }[kind];
    $("#talk-opts").innerHTML = opt("back", "← Back");
    renderPalette();
  }
  function openCompose(c) {
    mode = "compose"; ctx = c; tokens = [];
    $("#talk-compose").classList.add("show"); $("#talk-compose").classList.remove("pick");
    $("#talk-strip").style.display = ""; $(".talk-actions").style.display = "";
    $("#talk-target").innerHTML = c.target ? `🎯 Say: <b>“${esc(c.target)}”</b>` : esc(c.prompt || "");
    $("#talk-opts").innerHTML = opt("back", "← Back");
    renderStrip(); renderPalette();
  }
  function renderStrip() {
    $("#talk-strip").innerHTML = tokens.length ? tokens.map((w, i) => `<span class="tt" data-i="${i}">${esc(w)}</span>`).join("") : `<span class="tt-empty">Click words below to build your sentence</span>`;
  }

  async function onPick(w) {
    if (busy) return;
    if (mode === "compose") { if (tokens.length >= 14) return; tokens.push(w); Sfx.note(tokens.length + 1); return renderStrip(); }
    if (!ctx) return;
    const k = ctx.kind;
    if (k === "give") return giveWord(w, ctx.qid);
    if (k === "sell") return sellWord(w);
    if (k === "teach") return teachFrom(w);
  }

  async function giveWord(w, qid) {
    const step = QUESTS[qid].steps[qs(qid).step];
    menu();
    if (giveOk(step, w)) {
      const p = World.npcScreen(npc.id); Vfx.text(p.x, p.y - 20, w, "#f2c14e", 30); Sfx.discover(1, 1);
      return advance(qid);
    }
    Sfx.fizzle();
    await say(...pick([`“${w}”？这个不对。`, `“${w}”? That's not it.`], [`嗯……“${w}”不是我要的。`, `Hmm... “${w}” isn't what I need.`]));
    UI.toast(`💡 ${esc(step.hint)}`, "gold");
  }

  async function sellWord(w) {
    const sold = adv().sold;
    menu();
    if (sold[w]) return say("这个我已经买了。", "I already bought this one.");
    const value = [0, 1, 2, 3, 5][Lexicon.rarityIndex(w)];
    if (!value) { Sfx.error(); return say(`“${w}”？太普通了，不要。`, `“${w}”? Too common, I don't want it.`); }
    sold[w] = 1; adv().incense += value; Engine.save(); renderHud();
    const p = World.npcScreen(npc.id); Vfx.text(p.x, p.y - 20, `+${value} 香`, "#f2c14e", 24); Vfx.burst(p.x, p.y, "#f2c14e", 30, 5, 3); Sfx.coin();
    return say(value >= 3 ? `哇！“${w}”是好字！给你${value}炷香。` : `好，“${w}”我要了。给你香。`, value >= 3 ? `Wow! “${w}” is a fine word! Here are ${value} incense.` : `Fine, I'll take “${w}”. Here's incense.`);
  }

  // ---------- the Buddha ----------
  function wishStart() {
    if (adv().incense < 1) {
      say("你没有香了。", "You have no incense left.");
      UI.toast("Earn 香 incense from quests, or sell rare words to the merchant at the market.", "gold");
      return;
    }
    mode = "wish-input";
    $("#talk-opts").innerHTML = `<div class="wish-input"><span>I wish for a word that means…</span><input id="wish-en" type="text" maxlength="30" placeholder="e.g. dragon, friend, happy" autocomplete="off"><button class="t-opt special" data-act="wish-go">🙏 Offer 1 香</button>${opt("back", "← Back")}</div>`;
    setTimeout(() => $("#wish-en")?.focus(), 50);
  }
  async function wishGo() {
    const wish = ($("#wish-en")?.value || "").trim().toLowerCase();
    if (!/^[a-z][a-z' -]{1,29}$/.test(wish)) { Sfx.error(); return UI.toast("Type an English meaning, like “dragon” or “friend”."); }
    // 1) whole meaning, 2) each keyword, 3) ask the AI (its words are still checked against the dictionary)
    let all = Lexicon.byMeaning(wish, 12).filter(Engine.allowed);
    if (!all.length) {
      const STOP = new Set(["the", "a", "an", "to", "of", "and", "very", "big", "small", "little", "cute", "good", "bad", "my", "some", "for", "with", "word", "that", "means"]);
      const keys = wish.split(/\s+/).filter(k => k.length > 2 && !STOP.has(k));
      all = [...new Set(keys.flatMap(k => Lexicon.byMeaning(k, 6)))].filter(Engine.allowed);
    }
    if (!all.length && Ollama.online) {
      busy = true; thinking(true);
      // AI ideas only count if their dictionary meaning shares a keyword with the wish (no gibberish → random word)
      const stems = wish.split(/[\s-]+/).filter(k => k.length > 2).map(k => k.slice(0, 5));
      all = (await Ollama.suggestWords(wish)).filter(w => Engine.allowed(w) && stems.some(st => (Lexicon.get(w)?.g || "").toLowerCase().includes(st)));
      thinking(false); busy = false;
    }
    const fresh = all.filter(w => !Engine.has(w)).slice(0, 8);
    if (!all.length) {
      await say("此字不在经中。换一个说法吧。", `There is no word for “${wish}” in the scriptures. Try saying it more simply.`);
      UI.toast(`Try one simple English word, like “dragon”, “friend”, “happy” or “ocean”.${Ollama.online ? "" : " (With an AI connected, the Buddha can also understand phrases.)"}`, "gold");
      return menu();
    }
    if (!fresh.length) { await say("你已经有这个字了。", `You already own every word for “${wish}”.`); return menu(); }
    await say("说吧。你为什么想要这个字？", `Speak. Why do you want a word for “${wish}”?`);
    openCompose({ kind: "wish", wish, candidates: fresh, prompt: `Persuade the Buddha, in Chinese, to grant you the word for “${wish}”. Be sincere and polite (请, 谢谢 help). The incense is only spent if he agrees.` });
  }
  function offlineMerit(t) {
    const s = t.join("");
    let m = 0;
    if (s.includes("请")) m += 4;
    if (s.includes("谢谢")) m += 2;
    if (t.length >= 3) m += 2;
    if (/[想要给]/.test(s)) m += 1;
    if (/[佛你您]/.test(s)) m += 1;
    return { merit: m, pass: m >= 6, max: 10 };
  }
  async function wishSend(sentence) {
    const { wish, candidates } = ctx;
    busy = true; thinking(true); Sfx.chargeStart();
    let pass, line, meritTxt;
    if (Ollama.online) {
      const p = await Ollama.persuade(npc, sentence, wish);
      if (p.ok) {
        const merit = p.sincerity + (p.polite ? 2 : 0) + (p.grammatical ? 1 : -2) + (sentence.includes("请") ? 1 : 0);
        pass = merit >= 8;
        line = p.zh ? [p.zh, p.en] : null;
        meritTxt = `sincerity ${p.sincerity}/10${p.polite ? " · polite" : ""}${p.grammatical ? "" : " · ungrammatical"} → merit ${merit} (need 8)`;
      }
    }
    if (pass === undefined) { const o = offlineMerit(tokens); pass = o.pass; meritTxt = `merit ${o.merit}/10 (need 6, offline rules: 请 +4, 谢谢 +2, 3+ words +2)`; }
    Sfx.chargeStop(); thinking(false);
    if (!pass) {
      busy = false; Sfx.fizzle();
      await say(...(line || ["你的心还不够诚。再试一次。", "Your heart is not sincere enough. Try again."]));
      UI.toast(`🙏 ${esc(meritTxt)}`, "ai");
      return;
    }
    const idx = await Ollama.chooseWord(wish, candidates);
    const word = candidates[idx];
    adv().incense--; adv().wishes++; Engine.save();
    const res = Engine.grant(word, "佛", `Granted by the Stone Buddha when you asked for “${wish}”.`);
    const p = World.npcScreen("buddha");
    Sfx.wish(); Vfx.flash("#ffc94d", 0.35); Vfx.rays(p.x, p.y, "#ffc94d", 1800); Vfx.ring(p.x, p.y, "#ffc94d", 260, 9); Vfx.glyphRain([word], 30);
    if (line) await say(...line);
    UI.toast(`🙏 ${esc(meritTxt)}`, "ai");
    if (res.kind === "new") { await dimWhile(() => UI.reveal({ ...res, combo: 1 })); if (res.levelUp) UI.levelUp(); }
    busy = false;
    UI.renderInventory(); UI.updateHud(); renderHud();
    await say(`“${word}”赐给你。好好用。`, `“${word}” (${Lexicon.get(word)?.py}) is yours. Use it well.`);
    menu();
  }

  // ---------- the teacher ----------
  function nextLesson() {
    const S = window.SENTENCES, done = Engine.state.loom.done;
    const i = S.findIndex((ch, k) => !done[k] && ch.need.every(w => Engine.has(w)));
    return i;
  }
  async function lessonStart() {
    const i = nextLesson();
    if (i < 0) {
      const S = window.SENTENCES, done = Engine.state.loom.done, k = S.findIndex((c, j) => !done[j]);
      if (k < 0) { await say("你都学会了！真棒！", "You've learned everything! Amazing!"); return menu(); }
      const miss = S[k].need.find(w => !Engine.has(w));
      await say(`先去学“${miss}”这个字。`, `First go and forge the word “${miss}” (in 合 Forge), then come back.`);
      return menu();
    }
    await say(`请用中文说：“${window.SENTENCES[i].en}”`, `Please say in Chinese: “${window.SENTENCES[i].en}”`);
    openCompose({ kind: "lesson", idx: i, target: window.SENTENCES[i].en });
  }
  async function grade(sentence, target, refs) {
    const p = sentence.replace(PUNCT, "");
    if (refs?.includes(p)) return { pass: true, stars: 3, feedback: "" };
    if (!Ollama.online) return { pass: false, feedback: "That doesn't match the answer key. Connect an AI (☰ Menu) to grade other phrasings." };
    busy = true; thinking(true); Sfx.chargeStart();
    const j = await Ollama.judge(sentence, target);
    Sfx.chargeStop(); thinking(false); busy = false;
    if (!j.ok) return { pass: false, feedback: "The AI's grade was unusable. Try again." };
    const pass = j.grammatical && (j.score >= 4 || (j.score === 3 && !j.correction)) && j.matches;
    return { pass, stars: Math.max(1, j.score - 2), feedback: j.feedback, correction: j.correction, translation: j.translation };
  }
  async function lessonSend(sentence) {
    const { idx } = ctx, ch = window.SENTENCES[idx];
    const g = await grade(sentence, ch.en, ch.refs);
    if (!g.pass) {
      Sfx.fizzle();
      await say("不太对。再试一次。", `Not quite.${g.translation ? ` That says “${g.translation}”.` : ""} Try again.`);
      if (g.feedback || g.correction) UI.toast(`📖 ${esc(g.feedback || "")}${g.correction ? ` Try: <b>${esc(g.correction)}</b>` : ""}`, "ai");
      return;
    }
    const done = Engine.state.loom.done, first = !done[idx];
    done[idx] = Math.max(done[idx] || 0, g.stars);
    if (first) { adv().credits++; adv().incense++; }
    const up = first ? Engine.awardXp(25 + g.stars * 5) : false;
    Engine.save();
    const p = World.npcScreen(npc.id); Sfx.weave(tokens.length, 4); Vfx.burst(p.x, p.y, "#3fe0a8", 40, 6, 3);
    if (first) UI.toast(`📖 Lesson passed ${"★".repeat(g.stars)} · +1 课 credit · +1 香`, "gold");
    await say("很好！你学得很快。", "Very good! You learn fast.");
    if (up) UI.levelUp();
    UI.updateHud(); renderHud(); menu();
  }
  async function hskLesson() {
    const level = lessonLevel(), reach = Engine.reachable();
    const missing = Object.keys(window.HSK_LEVEL).filter(w => window.HSK_LEVEL[w] === level && !Engine.has(w) && Lexicon.clean(w));
    if (!missing.length) { await say(`HSK${level}级的词你都认识了！`, `You already know every HSK ${level} word!`); return menu(); }
    // prefer words you can't forge yet: lessons fill the gaps the forge can't reach
    const rank = (w) => (reach.has(w) ? 1e6 : 0) + (window.FREQ_RANK[w] ?? 5e5);
    const cands = missing.sort((a, b) => rank(a) - rank(b)).slice(0, 8);
    return teachWord(`HSK ${level} vocabulary`, cands);
  }
  async function teachFrom(w) {
    const cands = Lexicon.containing(w, 40).filter(x => !Engine.has(x) && [...x].length <= 3 && ((window.HSK_LEVEL[x] || 9) <= 5 || (window.FREQ_RANK[x] ?? 1e9) < 12000)).slice(0, 8);
    menu();
    if (!cands.length) { await say(`“${w}”……我想不到新词。换一个吧。`, `“${w}”... I can't think of a new word. Pick another one.`); return; }
    return teachWord(w, cands);
  }
  async function teachWord(w, cands) {
    menu();
    busy = true; thinking(true); Sfx.chargeStart();
    const t = await Ollama.teach(npc, w, cands);
    Sfx.chargeStop(); thinking(false);
    const word = cands[t.index] || cands[0];
    adv().credits--; Engine.save();
    const e = Lexicon.get(word);
    const shared = [...w].filter(c => word.includes(c)).join("");
    const why = t.explanation || `${word} (${e?.py}) means “${e?.g.split("/")[0]}”${shared ? `, and it shares ${shared} with ${w}` : ""}.`;
    const res = Engine.grant(word, "王老师", why);
    if (res.kind === "new") { await dimWhile(() => UI.reveal({ ...res, combo: 1 })); if (res.levelUp) UI.levelUp(); }
    busy = false;
    UI.renderInventory(); UI.updateHud(); renderHud();
    await say(`今天学“${word}”。`, why);
    if (t.example) setTimeout(() => UI.toast(`📖 Example: <b>${esc(t.example.sentence)}</b> · ${esc(t.example.translation)}`, "ai"), 400);
  }

  // ---------- free chat ----------
  function intent(t) {
    const s = t.join("");
    if (s.includes("再见")) return "bye";
    if (s.includes("谢谢")) return "thanks";
    if (s.includes("对不起")) return "sorry";
    if (s.includes("爱")) return "love";
    if (/好/.test(s) && /[你您们]/.test(s) && t.length <= 3) return "greet";
    if (/[吗呢什么谁哪为怎]/.test(s)) return "question";
    return "other";
  }
  async function chatSend(sentence) {
    history.push({ who: "player", zh: sentence });
    let res = null;
    if (Ollama.online) {
      busy = true; thinking(true);
      const qid = npc.quests.find(id => qs(id).started && !qs(id).done);
      const context = qid ? `Right now you are waiting for the player to help with "${QUESTS[qid].title}": ${QUESTS[qid].steps[qs(qid).step].prompt[1]}` : "";
      res = await Ollama.npcTalk(npc, history, sentence, context);
      thinking(false); busy = false;
    }
    const met = adv().met[npc.id] || (adv().met[npc.id] = { bond: 0, chats: 0 });
    if (res?.ok) {
      met.chats++; met.bond = Math.max(0, Math.min(10, met.bond + res.mood));
      if (res.understood && met.chats <= 3) { const up = Engine.awardXp(8); UI.toast(`💬 ${esc(npc.name)} understood you · +8 XP`, "gold"); if (up) UI.levelUp(); }
      Engine.save(); renderName();
      return say(res.zh, res.en, { log: true });
    }
    if (Ollama.online && res && !res.ok) UI.toast(`🛡 The AI's reply failed the guardrail (${esc(res.detail || res.reason)}), so a canned line is used.`, "ai");
    const line = window.OFFLINE_TALK[intent(tokens)];
    if (!Ollama.online) UI.toast("🔌 AI offline, so villagers only know a few canned replies. Connect an AI (☰ Menu → AI) for real conversations.", "red");
    return say(line[0], line[1]);
  }

  async function send() {
    if (busy || !tokens.length) { Sfx.error(); return; }
    const t = tokens.filter(w => !/^[，？！]$/.test(w));
    if (!t.length) return;
    const end = /[？！。]$/.test(tokens.join("")) ? "" : /[吗呢]$/.test(plain(tokens)) || /[什么谁哪为怎]/.test(plain(tokens)) && !/[。]$/.test(tokens.join("")) ? "？" : "。";
    const sentence = tokens.join("") + end;
    if (!ctx) return;
    const k = ctx.kind;
    $("#talk-you").textContent = `你：${sentence}`; $("#talk-you").classList.add("in");
    Sfx.weave(Math.min(tokens.length, 6), 2);
    if (k === "chat") { await chatSend(sentence); tokens = []; renderStrip(); return; }
    if (k === "wish") return wishSend(sentence);
    if (k === "lesson") return lessonSend(sentence);
    if (k === "say") {
      const step = QUESTS[ctx.qid].steps[qs(ctx.qid).step];
      const g = await grade(sentence, step.target, step.refs);
      if (g.pass) return advance(ctx.qid);
      Sfx.fizzle();
      await say("嗯？我不明白。", `Hm? I don't understand.${g.translation ? ` (“${g.translation}”)` : ""}`);
      UI.toast(`💡 ${esc(g.feedback || step.hint)}`, "gold");
    }
  }

  // ---------- open / close ----------
  function renderName() {
    const met = adv().met[npc.id];
    const hearts = met ? "♥".repeat(Math.round(met.bond / 2)) + "♡".repeat(5 - Math.round(met.bond / 2)) : "";
    $("#talk-name").innerHTML = `${esc(npc.name)} <small>${esc(pinyinOf(npc.name))} · ${esc(npc.en)}</small>${hearts ? `<span class="hearts" title="friendship">${hearts}</span>` : ""}`;
  }
  async function openTalk(n) {
    npc = n; open = true; history = []; busy = false; query = ""; box.classList.remove("dim"); $("#talk-search").value = "";
    box.classList.add("show"); $("#talk-you").textContent = ""; $("#talk-you").classList.remove("in");
    drawPortrait(); renderName(); menu();
    Sfx.ui();
    const active = n.quests.find(id => qs(id).started && !qs(id).done);
    if (active) await say(...QUESTS[active].steps[qs(active).step].prompt);
    else await say(...n.hello);
  }
  function close() {
    if (typing) typing.skip();
    open = false; npc = null; box.classList.remove("show", "dim"); Sfx.drop(); renderHud(); Engine.save();
  }
  function back() { if (mode === "menu") close(); else menu(); }

  // ---------- HUD (incense, credits, quest log) ----------
  function renderHud() {
    const a = adv();
    $("#adv-incense").textContent = a.incense; $("#adv-credits").textContent = a.credits;
    const active = Object.entries(QUESTS).filter(([id]) => qs(id).started && !qs(id).done);
    const doneN = Object.keys(QUESTS).filter(id => qs(id).done).length;
    const c = CH();
    let html = "";
    if (a.chapter === 0) html += `<div class="al-ch"><b>序章 Prologue</b><span>Talk to <b>阿福</b> the guide, right next to you (press E).</span></div>`;
    else if (c) { const have = Math.min(Engine.hskOwned(c.hsk), c.goal); html += `<div class="al-ch"><b>${esc(c.zh)} · ${esc(c.title)}</b><span>Learn ${c.goal} new HSK ${c.hsk} words: ${have}/${c.goal}${have >= c.goal ? " ✓ go see 阿福!" : ""}</span><i style="width:${100 * have / c.goal}%"></i></div>`; }
    else html += `<div class="al-ch"><b>🏆 Story complete</b><span>Keep forging. Every HSK word is waiting in the 书 Book.</span></div>`;
    html += `<div class="al-head">任务 Quests <small>${doneN}/${Object.keys(QUESTS).length}</small></div>`;
    if (!active.length) html += `<div class="al-q"><span>${a.chapter === 0 ? "Finish the guide's tutorial to unlock quests." : doneN === Object.keys(QUESTS).length ? "All quests done! Keep learning HSK words for the story." : "Talk to villagers with a gold ！"}</span></div>`;
    for (const [id, q] of active) {
      const st = q.steps[qs(id).step], who = window.NPCS.find(n => n.id === q.npc);
      html += `<div class="al-q${stepReady(st) ? " ready" : ""}"><b>${esc(q.zh)}</b> <small>${esc(who.name)}</small><span>${esc(st.prompt[1])}</span></div>`;
    }
    $("#adv-log").innerHTML = html;
  }

  // ---------- events ----------
  box.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest(".talk-line") && typing) return typing.skip();
    const o = t.closest("[data-act]");
    if (o) { const a = o.dataset.act; if (a === "next") { const r = nextResolve; nextResolve = null; $("#talk-opts").innerHTML = ""; Sfx.ui(); return r && r(); } if (a === "back") return back(); if (a === "wish-go") return wishGo(); return act(a); }
    const lw = t.closest(".lw"); if (lw) return onPick(lw.dataset.w);
    const tt = t.closest(".tt"); if (tt && !busy) { tokens.splice(+tt.dataset.i, 1); renderStrip(); Sfx.drop(); }
  });
  box.addEventListener("contextmenu", (e) => { const lw = e.target.closest(".lw"); if (lw && Lexicon.has(lw.dataset.w)) { e.preventDefault(); UI.openCodex(lw.dataset.w); } });
  $("#talk-send").onclick = send;
  $("#talk-undo").onclick = () => { if (!busy && tokens.length) { tokens.pop(); renderStrip(); Sfx.drop(); } };
  $("#talk-clear").onclick = () => { if (!busy) { tokens = []; renderStrip(); } };
  $("#talk-replay").onclick = () => { const z = $("#talk-zh").textContent; if (z) UI.say(z); };
  $("#talk-search").addEventListener("input", (e) => { query = e.target.value; renderPalette(); });
  $$(".talk-len button").forEach(b => b.onclick = () => { $$(".talk-len button").forEach(x => x.classList.toggle("active", x === b)); lenF = +b.dataset.len; renderPalette(); });
  addEventListener("keydown", (e) => {
    if (!open || !World.active || document.querySelector(".overlay.show")) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return back(); }
    if (e.target.id === "wish-en" && e.key === "Enter") { e.preventDefault(); return wishGo(); }
    if (e.target.tagName === "INPUT") return;
    if (mode === "compose" && e.key === "Enter") { e.preventDefault(); return send(); }
    if (mode === "compose" && e.key === "Backspace") { e.preventDefault(); if (!busy && tokens.length) { tokens.pop(); renderStrip(); } }
    if (mode === "menu" && (e.key === " " || e.key === "Enter")) { e.preventDefault(); if (typing) typing.skip(); else if (nextResolve) { const r = nextResolve; nextResolve = null; $("#talk-opts").innerHTML = ""; r(); } }
  }, true);

  return {
    open: openTalk, close, marker, renderHud, pinyinOf, giveOk,
    get isOpen() { return open; },
  };
})();
window.Talk = Talk;
