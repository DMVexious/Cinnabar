// UI: board interactions, inventory, reveal, codex, HUD, quests, menu.
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const board = $("#board"), invGrid = $("#inv-grid");
  const LINK = {
    FORM: { zh: "形", en: "FORM", c: "#3fe0a8" }, WORD: { zh: "词", en: "WORD", c: "#f2c14e" },
    MEANING: { zh: "义", en: "MEANING", c: "#8f9bff" }, SOUND: { zh: "音", en: "SOUND", c: "#ff7ebd" },
    SPLIT: { zh: "拆", en: "SPLIT", c: "#57c7ff" }, START: { zh: "源", en: "ORIGIN", c: "#e8412f" },
    GIFT: { zh: "赐", en: "GIFT", c: "#ffc94d" }, ROOT: { zh: "根", en: "ROOT", c: "#e8412f" },
  };
  const RCOL = { common: "#d9d2c0", uncommon: "#3fe0a8", rare: "#57a8ff", epic: "#b98bff", legendary: "#ffc94d" };
  // Effects: "full" or "reduced" (fewer particles, no shake, no looping animation). Defaults to the OS setting.
  const reduceByOs = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const opts = { tts: true, shake: true, pinyin: true, fs: "normal", relaxed: false, fx: reduceByOs ? "reduced" : "full" };
  try { Object.assign(opts, JSON.parse(localStorage.getItem("hf.opts") || "{}")); } catch {}
  const saveOpts = () => { try { localStorage.setItem("hf.opts", JSON.stringify(opts)); } catch {} };
  window.HF_OPTS = opts;   // boss.js reads opts.relaxed
  const applyView = () => { document.body.classList.toggle("no-py", !opts.pinyin); document.documentElement.dataset.fs = opts.fs; dispatchEvent(new Event("resize")); };   // the board lays its tiles out again
  applyView();
  function applyFx() {
    const reduced = opts.fx === "reduced";
    Vfx.setReduced(reduced);
    document.body.classList.toggle("fx-reduced", reduced);
  }
  applyFx();

  let sortMode = "new", query = "", busy = false, lenFilter = 0;
  const freshItems = new Set();

  // ---------------- helpers ----------------
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  function toast(msg, cls = "") {
    const t = document.createElement("div"); t.className = `toast ${cls}`; t.innerHTML = msg;
    const hb = $("#hud")?.getBoundingClientRect().bottom || 0;   // sit below the HUD, which gets taller when it wraps on a phone
    $("#toasts").style.top = Math.max(70, Math.round(hb) + 8) + "px";
    $("#toasts").appendChild(t); setTimeout(() => t.remove(), 3100);
    while ($("#toasts").children.length > 4) $("#toasts").firstChild.remove();
  }
  function shake(size) {
    if (!opts.shake || opts.fx === "reduced") return;
    document.body.classList.remove("shake-s", "shake-m", "shake-l"); void document.body.offsetWidth;
    document.body.classList.add(`shake-${size}`);
    setTimeout(() => document.body.classList.remove(`shake-${size}`), 600);
  }
  let zhVoice = null;
  function loadVoice() { zhVoice = speechSynthesis.getVoices().find(v => /zh[-_]CN/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /^zh/i.test(v.lang)) || null; }
  if ("speechSynthesis" in window) { loadVoice(); speechSynthesis.onvoiceschanged = loadVoice; }
  // Chrome drops an utterance that is spoken right after cancel(), and ignores a paused engine: wait a beat, resume, keep a reference
  function say(w) {
    if (!("speechSynthesis" in window)) return false;
    loadVoice(); speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(w); u.lang = "zh-CN"; if (zhVoice) u.voice = zhVoice; u.rate = 0.8; u.volume = 1; u.pitch = 1;
    window.__utt = u;
    setTimeout(() => { try { speechSynthesis.resume(); speechSynthesis.speak(u); } catch {} }, 90);
    return true;
  }
  const canSpeak = () => { if (!("speechSynthesis" in window)) return false; loadVoice(); return !!zhVoice; };
  const boardRect = () => board.getBoundingClientRect();
  const toViewport = (x, y) => { const r = boardRect(); return [r.left + x, r.top + y]; };
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------------- board tiles ----------------
  const tiles = new Set();
  function makeTile(item, x, y, { pop = true, fresh = false } = {}) {
    const el = document.createElement("div");
    const e = Lexicon.get(item), d = Engine.info(item);
    el.className = "tile" + (pop ? " pop" : "") + (fresh ? " new-badge" : "") + (d?.ai ? " ai-made" : "");
    el.dataset.r = Lexicon.rarity(item);
    el.innerHTML = `<span class="hz" lang="zh-CN">${esc(item)}</span><span class="py">${esc(e?.py || "")}</span>`;
    el.title = e ? `${item} ${e.py} — ${e.g}` : item;
    el.tabIndex = 0; el.setAttribute("role", "button");
    el.setAttribute("aria-label", e ? `${item}, ${e.py}, ${e.g}` : item);
    const r = boardRect();
    const t = { el, item, x: Math.max(40, Math.min(r.width - 40, x)), y: Math.max(45, Math.min(r.height - 45, y)) };
    place(t);
    board.appendChild(el);
    tiles.add(t);
    if (fresh) setTimeout(() => el.classList.remove("new-badge"), 5000);
    setTimeout(() => el.classList.remove("pop"), 600);
    bindTile(t);
    $("#board-hint").style.opacity = tiles.size > 14 ? 0 : 1;
    return t;
  }
  function place(t) { t.el.style.left = t.x + "px"; t.el.style.top = t.y + "px"; t.el.style.zIndex = Math.round(t.y); }
  function removeTile(t, animate = true) {
    tiles.delete(t);
    if (!animate) return t.el.remove();
    t.el.style.transition = "opacity .2s, transform .2s"; t.el.style.opacity = 0; t.el.style.transform = "scale(.3)";
    setTimeout(() => t.el.remove(), 220);
  }
  function findTarget(t) {
    let best = null, bd = 64;
    for (const o of tiles) {
      if (o === t || o.busy) continue;
      const d = Math.hypot(o.x - t.x, o.y - t.y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  function bindTile(t) {
    const el = t.el;
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || t.busy) return;
      e.preventDefault();
      lastTile = t;
      startDrag(t, e);
    });
    el.addEventListener("dblclick", () => { if (!t.busy) doSplit(t); });
    el.addEventListener("contextmenu", (e) => { e.preventDefault(); openCodex(t.item); });
    el.addEventListener("pointerenter", () => Sfx.hover());
    // keyboard: Enter/Space picks a tile up, then Enter on another tile fuses them. S splits, C opens the codex, Delete removes.
    el.addEventListener("keydown", (e) => {
      if (t.busy) return;
      const k = e.key;
      if (k === "Enter" || k === " ") {
        e.preventDefault();
        if (kbSel && kbSel !== t && tiles.has(kbSel)) { const a = kbSel; setKbSel(null); doFuse(a, t); }
        else setKbSel(kbSel === t ? null : t);
      } else if (k.toLowerCase() === "s") { e.preventDefault(); setKbSel(null); doSplit(t); }
      else if (k.toLowerCase() === "d") { e.preventDefault(); lastTile = t; dupTile(); }
      else if (k.toLowerCase() === "c") { e.preventDefault(); openCodex(t.item); }
      else if (k === "Delete" || k === "Backspace") { e.preventDefault(); setKbSel(null); removeTile(t); Sfx.drop(); }
      else if (k === "Escape") setKbSel(null);
    });
  }
  // Duplicate: tiles on the board are free copies (the inventory never runs out), so a clone is just another tile.
  let lastTile = null;
  function dupTile() {
    const t = lastTile;
    if (!t || !tiles.has(t) || t.busy) { Sfx.error(); return; }
    makeTile(t.item, t.x + 58, t.y + 6); Sfx.drop();
  }
  let kbSel = null;
  function setKbSel(t) {
    kbSel?.el.classList.remove("kb-selected"); kbSel?.el.setAttribute("aria-pressed", "false");
    kbSel = t;
    if (t) { t.el.classList.add("kb-selected"); t.el.setAttribute("aria-pressed", "true"); toast(`<b>${esc(t.item)}</b> picked up. Press Enter on another tile to fuse, or Esc to cancel.`); }
  }

  let dragState = null;
  function startDrag(t, e, fromInv = false) {
    const r = boardRect();
    dragState = { t, ox: e.clientX - r.left - t.x, oy: e.clientY - r.top - t.y, sx: e.clientX, sy: e.clientY, moved: fromInv, target: null, fromInv };
    if (fromInv) { dragState.ox = 0; dragState.oy = 0; }
    t.el.classList.add("dragging");
    Sfx.pickup(t.item.codePointAt(0));
  }
  addEventListener("pointermove", (e) => {
    if (!dragState) return;
    const { t } = dragState, r = boardRect();
    if (Math.hypot(e.clientX - dragState.sx, e.clientY - dragState.sy) > 4) dragState.moved = true;
    t.x = e.clientX - r.left - dragState.ox; t.y = e.clientY - r.top - dragState.oy;
    place(t); t.el.style.zIndex = 999;
    if (Math.random() < 0.6) Vfx.trail(e.clientX, e.clientY, RCOL[Lexicon.rarity(t.item)]);
    const target = findTarget(t);
    if (target !== dragState.target) {
      dragState.target?.el.classList.remove("target");
      dragState.target = target;
      if (target) { target.el.classList.add("target"); Sfx.hoverTarget(); }
    }
  });
  /** Abort a drag (long-press opened the codex, or the browser took the touch). */
  function cancelDrag() {
    if (!dragState) return;
    const { t, target, fromInv } = dragState;
    dragState = null;
    t.el.classList.remove("dragging"); target?.el.classList.remove("target");
    if (fromInv) removeTile(t, false); else place(t);
  }
  addEventListener("pointercancel", cancelDrag);
  addEventListener("pointerup", (e) => {
    if (!dragState) return;
    const { t, target, moved, fromInv } = dragState;
    dragState = null;
    t.el.classList.remove("dragging");
    target?.el.classList.remove("target");
    const r = boardRect();
    const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (outside) { removeTile(t); Sfx.drop(); return; }
    if (fromInv && !moved) return;
    // touch has no double-click: two quick taps on a tile split it
    if (!fromInv && !moved && e.pointerType !== "mouse") {
      const now = performance.now();
      if (t.lastTap && now - t.lastTap < 350) { t.lastTap = 0; place(t); if (!t.busy) doSplit(t); return; }
      t.lastTap = now;
    }
    if (target && moved) doFuse(t, target);
    else { place(t); Sfx.drop(); }
  });

  function freeSpot() {
    const r = boardRect();
    for (let i = 0; i < 40; i++) {
      const x = r.width / 2 + (Math.random() - 0.5) * r.width * 0.7, y = r.height / 2 + (Math.random() - 0.5) * r.height * 0.7;
      if ([...tiles].every(o => Math.hypot(o.x - x, o.y - y) > 90)) return [x, y];
    }
    return [r.width / 2 + (Math.random() - 0.5) * 200, r.height / 2 + (Math.random() - 0.5) * 200];
  }
  function spawnStarters() {
    const r = boardRect(), cx = r.width / 2, cy = r.height / 2, R = Math.min(r.width, r.height) * 0.32;
    // a narrow board (a phone) gets a wide, flat ring so the tiles don't pile on top of each other
    const narrow = r.width < 600, Rx = narrow ? r.width * 0.37 : R, Ry = narrow ? r.height * 0.38 : R;
    window.STARTERS.forEach((s, i) => {
      setTimeout(() => {
        const a = -Math.PI / 2 + (i / window.STARTERS.length) * Math.PI * 2;
        const t = makeTile(s, cx + Math.cos(a) * Rx, cy + Math.sin(a) * Ry);
        const [vx, vy] = toViewport(t.x, t.y);
        Vfx.burst(vx, vy, "#e8412f", 10, 3, 2.5);
        Sfx.pickup(i);
      }, i * 55);
    });
  }

  // ---------------- fusion ----------------
  async function doFuse(A, B) {
    if (busy) { Sfx.error(); place(A); return; }
    busy = true; A.busy = B.busy = true;
    const mx = B.x, my = B.y;
    A.x = mx + 18; A.y = my; place(A);
    A.el.style.transition = "left .18s, top .18s"; B.el.style.transition = "none";
    A.el.classList.add("forging"); B.el.classList.add("forging");
    const [vx, vy] = toViewport(mx, my);
    const vort = Vfx.vortex(vx, vy, "#f2c14e");
    let charging = false;
    thinkingHook = () => {
      charging = true; Sfx.chargeStart();
      $("#ai-pill").classList.add("busy"); $("#ai-pill span").textContent = "AI forging…";
      toast(`<span class="tag AI">AI</span> No recipe on record. Asking ${esc(Ollama.model)} to forge <b>${esc(A.item)}</b> + <b>${esc(B.item)}</b>…`, "ai");
    };
    Sfx.chargeStart(); charging = true;
    const [res] = await Promise.all([Engine.fuse(A.item, B.item), sleep(420)]);
    thinkingHook = () => {};
    if (charging) Sfx.chargeStop();
    vort.stop();
    updateAiPill();
    A.el.classList.remove("forging"); B.el.classList.remove("forging");
    A.el.style.transition = ""; B.el.style.transition = "";

    if (res.kind === "fizzle") {
      A.busy = B.busy = false; busy = false;
      Vfx.smoke(vx, vy); Sfx.fizzle(); shake("s");
      A.el.classList.add("shake"); B.el.classList.add("shake");
      setTimeout(() => { A.el.classList.remove("shake"); B.el.classList.remove("shake"); }, 450);
      A.x = mx - 50; B.x = mx + 50; place(A); place(B);
      const lv = (n) => (n > 6 ? "7+" : n);
      const why = {
        highhsk: `<b>High HSK warning:</b> that word is HSK ${lv(res.level)}, and the forge reaches HSK ${lv(res.cap)} at your level. Study more, then try again.`,
        offline: "No recipe for this pair. Connect an AI (☰ Menu → AI) to let it forge freely.",
        inert: `<b>${esc(A.item)}</b> + <b>${esc(B.item)}</b> is inert. Nothing real comes of it.`,
        none: `<b>${esc(A.item)}</b> + <b>${esc(B.item)}</b> make nothing that fits. Try another pair.`,
        not_a_word: "The AI invented a fake word, and the guardrail rejected it.",
        timeout: "The AI took too long. Try again.",
        network: "Lost contact with the AI.",
      }[res.reason] || `The forge fizzles (${esc(res.detail || res.reason)}).`;
      toast(`💨 ${why}`, "red");
      updateHud(); return;
    }

    removeTile(A, false); removeTile(B, false);
    const tier = Lexicon.rarityIndex(res.item);
    const color = LINK[res.type]?.c || "#fff";

    if (res.kind === "known") {
      makeTile(res.item, mx, my);
      Vfx.burst(vx, vy, color, 18, 4, 2.5); Vfx.ring(vx, vy, color, 70, 3);
      Sfx.known();
      const more = res.secrets > 1 ? ` · pair secrets ${res.found}/${res.secrets}` : "";
      toast(`Already known: <b>${esc(res.item)}</b>${more}`);
      busy = false; updateHud(); return;
    }

    if (res.kind === "route") {
      const t = makeTile(res.item, mx, my);
      t.el.classList.add("route-glow"); setTimeout(() => t.el.classList.toggle("route-glow", false), 1600);
      Vfx.ring(vx, vy, color, 110, 5); Vfx.burst(vx, vy, color, 28, 5, 3); Vfx.ink(vx, vy, color, 6);
      Vfx.text(vx, vy - 50, `+${res.xp} XP`, "#f2c14e", 20);
      setTimeout(() => Vfx.text(vx, vy - 78, "NEW PATH", color, 16), 100);
      Sfx.route(); shake("s");
      toast(`🔀 New path to <b>${esc(res.item)}</b>: ${esc(res.a)} + ${esc(res.b)} <span class="tag ${res.type}">${LINK[res.type]?.zh || ""} ${res.type}</span> · ${res.paths} ways to make it`, "gold");
      busy = false; updateHud(); Graph.sync();
      if (res.levelUp) levelUp();
      if (res.quest) questDone(res.quest);
      return;
    }

    // ---- NEW DISCOVERY ----
    Vfx.flash(color, 0.18 + tier * 0.06);
    Vfx.ring(vx, vy, color, 140 + tier * 40, 7);
    setTimeout(() => Vfx.ring(vx, vy, "#ffffff", 90, 3, 450), 80);
    Vfx.burst(vx, vy, color, 45 + tier * 20, 7 + tier, 3.5);
    Vfx.ink(vx, vy, color, 10 + tier * 3);
    if (tier >= 3) Vfx.rays(vx, vy, RCOL[Lexicon.rarity(res.item)]);
    Vfx.pulse(0.4 + tier * 0.3);
    shake(tier >= 3 ? "l" : tier >= 1 ? "m" : "s");
    Sfx.fuse(res.combo, tier);
    const t = makeTile(res.item, mx, my, { fresh: true });
    Vfx.text(vx, vy - 50, `+${res.xp} XP`, "#f2c14e", 22);
    if (res.combo > 1) setTimeout(() => Vfx.text(vx, vy - 80, `COMBO ×${res.combo}`, "#ff6a4d", 18 + res.combo * 2), 120);
    freshItems.add(res.item);
    renderInventory(); updateHud();
    if (res.secrets > 1 && res.found < res.secrets) setTimeout(() => toast(`🔮 This pair hides ${res.secrets - res.found} more secret${res.secrets - res.found > 1 ? "s" : ""}. Fuse it again!`, "gold"), 600);
    if (res.ai && res.corrected) setTimeout(() => toast(`🛡 Guardrail relabelled the link: AI said ${res.claimed || "?"}, verified as <b>${res.type}</b>`, "ai"), 900);

    const big = tier >= 1 || res.ai || res.quest || Engine.all().length <= window.STARTERS.length + 5;
    if (big) await showReveal(res);
    else { Sfx.discover(res.combo, tier); if (opts.tts) say(res.item); }
    busy = false;
    if (res.levelUp) levelUp();
    if (res.quest) questDone(res.quest);
  }
  let thinkingHook = () => {};
  Engine.on("thinking", (d) => thinkingHook(d));
  // AI attempt log: only printed when you opt in with  localStorage.setItem("hf.debug", "1")
  Engine.on("ailog", (l) => { try { if (localStorage.getItem("hf.debug")) console.log("[AI]", l.a, "+", l.b, "attempt", l.attempt + 1, l.verdict.ok ? "ACCEPT" : "REJECT", l.verdict, l.raw); } catch {} });

  // ---------------- split ----------------
  function doSplit(t) {
    if (busy) return;
    const res = Engine.split(t.item);
    const [vx, vy] = toViewport(t.x, t.y);
    if (res.kind === "unsplittable") {
      t.el.classList.add("shake"); setTimeout(() => t.el.classList.remove("shake"), 450);
      Sfx.error();
      toast(`<b>${esc(t.item)}</b> is a root form (独体字). It can't be split further.`);
      return;
    }
    Sfx.split(); shake("s");
    Vfx.ring(vx, vy, "#57c7ff", 110, 5); Vfx.burst(vx, vy, "#57c7ff", 30, 6, 3);
    const { x, y } = t;
    removeTile(t, false);
    const n = res.parts.length;
    res.parts.forEach((p, i) => {
      const off = (i - (n - 1) / 2) * 90;
      const nt = makeTile(p.item, x + off, y + (n > 2 ? (i % 2) * 30 : 0), { fresh: p.isNew });
      if (p.isNew) {
        const [px, py] = toViewport(nt.x, nt.y);
        Vfx.text(px, py - 46, `+${p.xp} XP`, "#57c7ff", 18);
        freshItems.add(p.item);
        if (p.levelUp) levelUp();
        if (p.quest) questDone(p.quest);
      }
    });
    const newOnes = res.parts.filter(p => p.isNew);
    if (newOnes.length) {
      Sfx.discover(newOnes[0].combo, 0);
      toast(`拆 Split <b>${esc(res.item)}</b> → ${res.parts.map(p => `<b>${esc(p.item)}</b>`).join(" + ")} · ${newOnes.length} new!`, "gold");
    }
    renderInventory(); updateHud();
  }

  // ---------------- reveal ----------------
  let revealResolve = null;
  async function showReveal(res) {
    const ov = $("#reveal"), card = ov.querySelector(".reveal-card");
    const rar = Lexicon.rarity(res.item), e = Lexicon.get(res.item);
    card.className = `reveal-card r-${rar}`;
    $("#rv-rarity").textContent = (res.ai ? "AI · " : "") + Lexicon.RARITY_LABEL[rar];
    $("#rv-py").textContent = e?.py || "";
    $("#rv-mean").textContent = e?.g || "";
    const exs = (window.EXAMPLES || []).filter(x => x[0].includes(res.item)).sort((a, b) => a[0].length - b[0].length)[0];
    $("#rv-ex").innerHTML = exs ? `<span class="hz">${esc(exs[0])}</span> ${esc(exs[1])}` : "";
    const L = LINK[res.type];
    $("#rv-link").innerHTML = `${L.zh} ${L.en} · ${esc(res.a)} + ${esc(res.b)}`;
    $("#rv-link").style.color = L.c;
    const seal = $("#rv-seal"); seal.classList.remove("stamp");
    ov.classList.add("show");
    Sfx.discover(res.combo, Lexicon.rarityIndex(res.item));
    if (opts.tts) setTimeout(() => say(res.item), 250);
    const glyph = $("#rv-glyph");
    const drawing = Strokes.drawWord(glyph, res.item, { speed: 2.6, color: RCOL[rar] === "#d9d2c0" ? "#efe6d2" : RCOL[rar] });
    setTimeout(() => { seal.classList.add("stamp"); Sfx.stamp(); const r = seal.getBoundingClientRect(); Vfx.burst(r.left + 36, r.top + 36, "#e8412f", 16, 4, 2.5); }, 700);
    await Promise.race([Promise.all([drawing, sleep(exs ? 2600 : 1500)]), new Promise(r => (revealResolve = r))]);
    await Promise.race([sleep(900), new Promise(r => (revealResolve = r))]);
    revealResolve = null;
    ov.classList.remove("show");
  }
  $("#reveal").addEventListener("pointerdown", () => revealResolve && revealResolve());

  function levelUp() {
    const lv = Engine.state.level;
    Sfx.levelUp(); Vfx.flash("#f2c14e", 0.35); Vfx.pulse(2);
    Vfx.glyphRain(Engine.all().slice(-20), 50);
    shake("m");
    toast(`⬆ LEVEL ${lv}! The forge burns hotter.`, "gold");
    $(".lv-badge").animate([{ transform: "scale(1.8)" }, { transform: "scale(1)" }], { duration: 600, easing: "cubic-bezier(.2,1.6,.4,1)" });
  }

  // ---------------- quest ----------------
  function renderQuest() {
    const q = Engine.currentQuest();
    $("#quest").classList.remove("done");
    const streak = Engine.state.streak.count;
    const flame = streak > 0 ? ` · 🔥 ${streak}-day streak` : "";
    if (!q) {
      const locked = Engine.questState() === "wait";
      $("#q-target").textContent = locked ? "🔒" : "✓";
      $("#q-title").textContent = locked ? "The next HSK level unlocks with the next chapter" : "All quests complete!";
      let sub = "Keep exploring with the AI forge";
      if (locked) {
        const adv = Engine.state.adv, c = window.CHAPTERS?.[adv.chapter - 1];
        if (!adv.chapter) sub = "Start the story: talk to 阿福 in 旅 Journey";
        else if (c) {
          const have = Math.min(Engine.hskOwned(c.hsk), c.goal);
          sub = have >= c.goal ? "Chapter goal reached! Go see 阿福 in 旅 Journey" : `Chapter goal ${have}/${c.goal} new HSK ${c.hsk} words · fuse, split, or press B for the Book`;
        } else sub = "Finish the chapter goal in 旅 Journey, then see 阿福";
      }
      $("#q-sub").textContent = sub + flame;
      $("#q-stars").textContent = "";
      return;
    }
    $("#q-target").textContent = q.target;
    $("#q-title").innerHTML = `Forge <b>${esc(q.target)}</b> <span style="color:var(--muted)">${esc(q.entry?.py || "")}</span>: ${esc((q.entry?.g || "").slice(0, 46))}`;
    $("#q-sub").textContent = `HSK ${q.hsk > 6 ? "7-9" : q.hsk} · par ${q.par} · moves ${q.moves}${flame}`;
    const stars = q.moves <= q.par ? 3 : q.moves <= Math.ceil(q.par * 1.6) + 1 ? 2 : 1;
    $("#q-stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
  }
  function questDone(d) {
    setTimeout(() => {
      $("#quest").classList.add("done");
      $("#q-target").textContent = d.target;
      $("#q-title").innerHTML = `Quest complete! <b>${esc(d.target)}</b> in ${d.moves} moves (par ${d.par})`;
      $("#q-stars").textContent = "★".repeat(d.stars) + "☆".repeat(3 - d.stars);
      $("#q-sub").textContent = `+${d.bonus + d.daily} XP${d.daily ? ` · 🔥 day ${d.streak} of your streak` : ""}`;
      Sfx.quest();
      const r = $("#q-target").getBoundingClientRect();
      Vfx.rays(r.left + r.width / 2, r.top + r.height / 2, "#f2c14e", 1600);
      Vfx.burst(r.left + r.width / 2, r.top + r.height / 2, "#f2c14e", 60, 8, 3.5);
      toast(`🏆 Quest complete ${"★".repeat(d.stars)} +${d.bonus} XP`, "gold");
      if (d.daily) setTimeout(() => toast(`🔥 Daily streak: day <b>${d.streak}</b> · +${d.daily} bonus XP`, "gold"), 700);
      if (d.levelUp) levelUp();
      updateHud();
      setTimeout(renderQuest, 2600);
    }, 400);
  }
  $("#q-skip").onclick = () => { Sfx.ui(); Engine.skipQuest(); renderQuest(); };
  $("#q-hint").onclick = () => {
    const q = Engine.currentQuest(); if (!q) return;
    Sfx.ui();
    const steps = Engine.plan(q.target);
    if (!steps) return toast("No recorded path from what you own. Explore, or let the AI surprise you.");
    const s = steps[0];
    Engine.state.quest.moves++; renderQuest();
    if (s.op === "split") { toast(`💡 Try <b>splitting</b> <b>${esc(s.c)}</b> (double-click or double-tap it) · hint cost 1 move`, "gold"); highlightInv([s.c]); }
    else { toast(`💡 Try fusing <b>${esc(s.a)}</b> + <b>${esc(s.b)}</b> (${steps.length} step${steps.length > 1 ? "s" : ""} to go) · hint cost 1 move`, "gold"); highlightInv([s.a, s.b]); }
  };
  function highlightInv(items) {
    query = ""; $("#inv-search").value = ""; renderInventory();
    items.forEach(w => { const el = invGrid.querySelector(`[data-w="${CSS.escape(w)}"]`); if (el) { el.classList.remove("fresh"); void el.offsetWidth; el.classList.add("fresh"); el.scrollIntoView({ block: "nearest" }); } });
  }

  // ---------------- inventory ----------------
  // 0 = all, 1..3 = exactly that many hanzi, 4 = four or more
  const lenOk = (w, n) => !n || (n >= 4 ? [...w].length >= 4 : [...w].length === n);
  function renderInventory() {
    let list = Engine.all().filter(w => Lexicon.matches(w, query) && lenOk(w, lenFilter));
    $$("#inventory .inv-len button").forEach(b => { const n = +b.dataset.len; b.querySelector("i").textContent = Engine.all().filter(w => lenOk(w, n)).length; });
    const info = (w) => Engine.info(w);
    if (sortMode === "new") list.sort((a, b) => info(b).t - info(a).t);
    else if (sortMode === "rarity") list.sort((a, b) => Lexicon.rarityIndex(b) - Lexicon.rarityIndex(a) || info(b).t - info(a).t);
    else list.sort((a, b) => Lexicon.stripTones(Lexicon.get(a)?.py).localeCompare(Lexicon.stripTones(Lexicon.get(b)?.py)));
    invGrid.innerHTML = list.length ? "" : `<div class="inv-empty">Nothing matches “${esc(query)}”</div>`;
    const frag = document.createDocumentFragment();
    for (const w of list) {
      const el = document.createElement("div");
      el.className = "inv-tile" + (freshItems.has(w) ? " fresh" : "");
      el.dataset.r = Lexicon.rarity(w); el.dataset.w = w;
      const e = Lexicon.get(w);
      el.innerHTML = `<span class="hz" lang="zh-CN">${esc(w)}</span><span class="py">${esc(e?.py || "")}</span>`;
      el.title = e ? `${w} ${e.py} — ${e.g}` : w;
      el.tabIndex = 0; el.setAttribute("role", "button");
      el.setAttribute("aria-label", e ? `${w}, ${e.py}, ${e.g}. Enter to put it on the board, C for details` : w);
      frag.appendChild(el);
    }
    invGrid.appendChild(frag);
    freshItems.clear();
  }
  invGrid.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".inv-tile"); if (!el || e.button !== 0) return;
    e.preventDefault();
    const w = el.dataset.w, sx = e.clientX, sy = e.clientY;
    let started = false;
    const move = (ev) => {
      if (started || Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
      started = true;
      const r = boardRect();
      const t = makeTile(w, ev.clientX - r.left, ev.clientY - r.top, { pop: false });
      startDrag(t, ev, true);
      cleanup();
    };
    const up = () => {
      cleanup();
      if (!started) { const [x, y] = freeSpot(); makeTile(w, x, y); Sfx.spawn(); const [vx, vy] = toViewport(x, y); Vfx.burst(vx, vy, RCOL[Lexicon.rarity(w)], 12, 3, 2); }
    };
    const cleanup = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", cleanup); };
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", cleanup);
  });
  invGrid.addEventListener("keydown", (e) => {
    const el = e.target.closest(".inv-tile"); if (!el) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const [x, y] = freeSpot(); makeTile(el.dataset.w, x, y); Sfx.spawn(); toast(`<b>${esc(el.dataset.w)}</b> added to the board`); }
    else if (e.key.toLowerCase() === "c") { e.preventDefault(); openCodex(el.dataset.w); }
  });
  invGrid.addEventListener("contextmenu", (e) => { const el = e.target.closest(".inv-tile"); if (el) { e.preventDefault(); openCodex(el.dataset.w); } });
  $$("#inventory .inv-len button").forEach(b => b.onclick = () => { $$("#inventory .inv-len button").forEach(x => x.classList.toggle("active", x === b)); lenFilter = +b.dataset.len; Sfx.ui(); renderInventory(); });
  $("#inv-search").addEventListener("input", (e) => { query = e.target.value; renderInventory(); });
  $$(".inv-sort button").forEach(b => b.onclick = () => { $$(".inv-sort button").forEach(x => x.classList.remove("active")); b.classList.add("active"); sortMode = b.dataset.sort; Sfx.ui(); renderInventory(); });
  $("#btn-clear").onclick = () => { Sfx.split(); [...tiles].forEach((t, i) => setTimeout(() => { const [x, y] = toViewport(t.x, t.y); Vfx.ink(x, y, "#e8412f", 4); removeTile(t); }, i * 20)); };
  $("#btn-dup").onclick = dupTile;
  $("#btn-tidy").onclick = () => { Sfx.ui(); spawnStarters(); };

  // ---------------- codex ----------------
  function chip(w, sub = true) {
    const e = Lexicon.get(w), known = Engine.has(w);
    return `<span class="chip${known ? "" : " locked"}" data-open="${known ? esc(w) : ""}">${known ? esc(w) : "？"}${sub && known && e ? `<small>${esc(e.py)}</small>` : ""}</span>`;
  }

  // Longest-match split for the gloss row, skipping jocular/slang dictionary entries (e.g. the pun entry for 明天见).
  const ODD_GLOSS = /jocular|vulgar|slang|digestive/i;
  function glossSegments(zh) {
    const s = zh.replace(/[^㐀-鿿]/g, ""), out = [];
    for (let i = 0; i < s.length;) {
      let hit = "";
      for (let n = Math.min(6, s.length - i); n >= 1; n--) { const c = s.substr(i, n), e = Lexicon.get(c); if (e && (n === 1 || !ODD_GLOSS.test(e.g))) { hit = c; break; } }
      if (!hit) hit = s[i];
      out.push(hit); i += hit.length;
    }
    return out;
  }
  // first meaning of a CC-CEDICT gloss, without bracketed notes like "(coll.)" or "(completed action mark)"
  function shortGloss(g) {
    let out = "", depth = 0;
    for (const ch of String(g || "")) { if (ch === "(") depth++; else if (ch === ")") depth = Math.max(0, depth - 1); else if (!depth) out += ch; }
    const first = out.split(/[;,]/).map(x => x.trim()).find(Boolean);
    return (first || String(g || "").replace(/[()]/g, "")).slice(0, 30);
  }
  // "How to use it": an example sentence with a word-by-word gloss, plus a grammar tip when there is one.
  function useIt(w) {
    const ex = (window.EXAMPLES || []).filter(x => x[0].includes(w)).sort((a, b) => a[0].length - b[0].length)[0];
    const tip = window.GRAMMAR?.[w] || (w.length > 1 ? window.GRAMMAR?.[w[0]] : "");
    let html = "";
    if (ex) {
      const seg = glossSegments(ex[0]);
      const han = ex[0].replace(/[^㐀-鿿]/g, ""); let pos = 0;
      const gloss = seg.map(s => { const e = Lexicon.get(s), at = pos; pos += s.length; const py = s.length === 1 ? (Lexicon.pyAt(han, at) || e?.py) : e?.py; return e ? `<span class="gl${s === w ? " me" : ""}"><b class="hz">${esc(s)}</b><i>${esc(py)}</i><small>${esc(shortGloss(e.g))}</small></span>` : ""; }).join("");
      html += `<div class="cx-sent hz" lang="zh-CN" data-say="${esc(ex[0])}">${esc(ex[0])}</div><div class="cx-tr">${esc(ex[1])}</div><div class="cx-gloss">${gloss}</div>`;
    }
    if (tip) html += `<p class="cx-tip">💡 ${esc(tip)}</p>`;
    return html || `<span style="color:var(--muted);font-size:13px">No example yet. Add this word to a sentence in the Sentences tab.</span>`;
  }
  function openCodex(w) {
    const e = Lexicon.get(w), d = Engine.info(w) || {}, rar = Lexicon.rarity(w);
    Sfx.ui();
    $("#cx-word").textContent = w;
    $("#cx-py").textContent = e?.py || "";
    $("#cx-mean").textContent = e?.g || "(not in dictionary)";
    $("#cx-alt").innerHTML = (e?.alts || []).map(([py, m]) => `<span class="alt-py"><b>${esc(py)}</b> ${esc(m)}</span>`).join("");
    const rr = $("#cx-rarity"); rr.textContent = Lexicon.RARITY_LABEL[rar]; rr.style.color = RCOL[rar];
    const h = Lexicon.hsk(w); $("#cx-hsk").textContent = h ? `HSK ${h > 6 ? "7-9" : h}` : "beyond HSK";
    const L = LINK[d.type] || LINK.START;
    if (d.from) {
      $("#cx-from").innerHTML = d.from.map(f => chip(f)).join(`<span class="plus">${d.type === "SPLIT" ? "" : "+"}</span>`) +
        `<span class="tag ${d.type}">${L.zh} ${L.en}</span>${d.ai ? `<span class="tag AI">AI · ${esc(Ollama.model || "local")}</span>` : ""}`;
    } else if (d.giver) $("#cx-from").innerHTML = d.type === "ROOT" ? `<span class="tag START" style="color:#e8412f">根 Root from ${esc(d.giver)} · chapter ${d.chapter}</span>` : `<span class="tag GIFT">赐 Gift from ${esc(d.giver)}</span>`;
    else $("#cx-from").innerHTML = `<span class="tag START" style="color:#e8412f">源 Starting element</span>`;
    const alts = Engine.routesOf(w);
    if (alts.length) $("#cx-from").innerHTML += `<div class="cx-alts"><small>also made from</small>` + alts.map(([a, b, t]) => `<span class="alt">${chip(a, false)}<span class="plus">+</span>${chip(b, false)}<span class="tag ${t}">${(LINK[t] || LINK.START).zh}</span></span>`).join("") + `</div>`;
    $("#cx-use").innerHTML = useIt(w);
    $("#cx-why").textContent = d.why || window.ETYMOLOGY[w] || (d.type === "START" ? "One of the primal characters of the forge." : "—");
    const parts = window.SPLITS[w] || (w.length > 1 ? [...w] : null);
    $("#cx-parts").innerHTML = parts ? parts.map(p => chip(p)).join(`<span class="plus">+</span>`) + `<span class="tag SPLIT">拆 double-click to split</span>` : `<span style="color:var(--muted);font-size:13px">Root form (独体字). Cannot be split.</span>`;
    const leads = Engine.leadsTo(w);
    $("#cx-leads").innerHTML = leads.length ? leads.map(x => chip(x)).join("") : `<span style="color:var(--muted);font-size:13px">Nothing yet. Experiment!</span>`;
    $("#codex").classList.add("show");
    Strokes.drawWord($("#cx-glyph"), w, { speed: 1.2, color: "#efe6d2" });
  }
  $("#codex").addEventListener("click", (e) => {
    const c = e.target.closest("[data-open]");
    if (c && c.dataset.open) return openCodex(c.dataset.open);
    if (e.target.id === "codex" || e.target.id === "cx-close") $("#codex").classList.remove("show");
  });
  $("#cx-replay").onclick = () => Strokes.drawWord($("#cx-glyph"), $("#cx-word").textContent, { speed: 1.2 });
  $("#cx-say").onclick = () => say($("#cx-word").textContent);
  // A picture of the character you are looking at: the hanzi, how it was built, what it means. Meant to be posted.
  $("#cx-share").onclick = async () => {
    const w = $("#cx-word").textContent, e = Lexicon.get(w), d = Engine.info(w) || {};
    try { await document.fonts.load('200px "Ma Shan Zheng"', w); } catch {}
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const g = c.getContext("2d");
    const bg = g.createLinearGradient(0, 0, 0, 1350); bg.addColorStop(0, "#1a1210"); bg.addColorStop(1, "#0b0a10"); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1350);
    const glow = g.createRadialGradient(540, 520, 40, 540, 520, 560); glow.addColorStop(0, "rgba(232,65,47,.28)"); glow.addColorStop(1, "rgba(232,65,47,0)"); g.fillStyle = glow; g.fillRect(0, 0, 1080, 1350);
    g.strokeStyle = "rgba(242,193,78,.6)"; g.lineWidth = 4; g.strokeRect(36, 36, 1008, 1278);
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    const size = w.length <= 1 ? 520 : w.length === 2 ? 400 : 280;
    g.fillStyle = "#f6e7c8"; g.font = `${size}px "Ma Shan Zheng", KaiTi, serif`; g.fillText(w, 540, 160 + size);
    g.fillStyle = "#f2c14e"; g.font = '64px "Space Grotesk", sans-serif'; g.fillText(e?.py || "", 540, 250 + size);
    const gloss = (e?.g || "").replace(/\([^)]*\)/g, "").split(/[\/;,]/).map(x => x.trim()).filter(Boolean).slice(0, 2).join(" · ").slice(0, 46);
    g.fillStyle = "#efe6d2"; g.font = '54px "Space Grotesk", sans-serif'; g.fillText(gloss, 540, 340 + size);
    const parts = d.from && d.from.length ? d.from : null;
    if (parts && d.type !== "SPLIT") { g.fillStyle = "rgba(246,231,200,.75)"; g.font = '90px "Ma Shan Zheng", KaiTi, serif'; g.fillText(parts.join("  +  ") + "  =  " + w, 540, 1130); }
    g.fillStyle = "#e8412f"; g.font = '44px "Ma Shan Zheng", KaiTi, serif'; g.fillText("字炉  Cinnabar", 540, 1240);
    g.fillStyle = "rgba(246,231,200,.6)"; g.font = '30px "Space Grotesk", sans-serif'; g.fillText("Learn Chinese by building characters", 540, 1286);
    const blob = await new Promise(r => c.toBlob(r, "image/png"));
    const file = new File([blob], `cinnabar-${w}.png`, { type: "image/png" });
    try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: `${w} ${e?.py || ""}: forged in Cinnabar` }); return; } } catch (err) { if (err?.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("📤 Saved the card. Post it with #Cinnabar", "gold");
  };
  Graph.onOpen(openCodex);

  // ---------------- HUD ----------------
  function updateHud() {
    const S = Engine.state;
    $("#lv-num").textContent = S.level;
    const need = Engine.xpNeed(S.level);
    $("#xp-fill").style.width = `${(S.xp / need) * 100}%`;
    $("#xp-text").textContent = `${S.xp} / ${need}`;
    const n = Engine.all().length;
    const dc = $("#disc-count");
    if (dc.textContent !== String(n)) { dc.textContent = n; dc.animate([{ transform: "scale(1.5)", color: "#f2c14e" }, { transform: "scale(1)" }], { duration: 500 }); }
    renderQuest();
    Vfx.setWatermarks(Engine.all());
    announceBadges();
  }
  function announceBadges() {
    const got = Engine.newBadges();
    if (!got.length) return;
    Sfx.quest();
    if (got.length > 2) return toast(`🏅 ${got.length} new badges! Open ☰ Menu to see them.`, "gold");
    got.forEach((b, i) => setTimeout(() => toast(`🏅 Badge unlocked: <b>${esc(b.en)}</b>`, "gold"), i * 900));
  }
  let saveWarned = false;
  Engine.on("savefail", () => {
    if (saveWarned) return; saveWarned = true;
    toast("⚠ Progress can't be saved in this browser (storage full or blocked). Export a save file from ☰ Menu to keep it.", "red");
  });
  setInterval(() => {
    const c = Engine.comboState();
    $("#combo").classList.toggle("live", c.combo > 1);
    $("#combo-num").textContent = Math.max(1, c.combo);
    $("#combo-fill").style.width = `${c.combo > 1 ? c.frac * 100 : 0}%`;
  }, 200);

  async function updateAiPill() {
    const pill = $("#ai-pill");
    pill.classList.remove("busy");
    pill.classList.toggle("on", Ollama.online); pill.classList.toggle("off", !Ollama.online);
    pill.querySelector("span").textContent = Ollama.online ? `AI · ${Ollama.model}` : "AI offline";
    pill.title = Ollama.online
      ? `${Ollama.label} is connected${Ollama.hosted ? " (hosted: your words are sent to that server)" : ""}. Unknown pairs are forged by AI and checked against CC-CEDICT.`
      : `No AI connected (${Ollama.lastError || "see ☰ Menu → AI"}). Only recorded recipes work.`;
  }
  setInterval(async () => { if (!busy) { await Ollama.probe(); updateAiPill(); } }, 15000);

  // ---------------- views ----------------
  $$(".view-btn").forEach(b => b.onclick = () => {
    $$(".view-btn").forEach(x => x.classList.remove("active")); b.classList.add("active");
    $$(".view").forEach(v => v.classList.remove("active"));
    $(`#${b.dataset.view}-view`).classList.add("active");
    Sfx.ui();
    if (b.dataset.view === "graph") Graph.show(); else Graph.hide();
    if (b.dataset.view === "loom") window.Loom?.show();
    if (b.dataset.view === "cards") window.Cards?.show();
    document.body.dataset.view = b.dataset.view;
    if (b.dataset.view === "adv") window.World?.show(); else window.World?.hide();
  });

  // ---------------- menu ----------------
  $("#btn-menu").onclick = () => {
    Sfx.ui();
    const S = Engine.state, st = S.stats;
    renderAiBox();
    // the web note talks about a browser and localhost, which is wrong inside the Android app
    if (window.Capacitor?.isNativePlatform?.()) $("#save-note").textContent = "Progress saves automatically on this device after every move. Export a save file (it opens the share sheet) to back it up or move it to another device.";
    $("#menu-stats").innerHTML = `discovered ${Engine.all().length} · fusions ${st.fusions} · splits ${st.splits} · fizzles ${st.fizzles}<br>new paths ${st.routes} · sentences woven ${st.sentences} · cards reviewed ${st.reviews || 0}<br>AI calls ${st.aiCalls} · accepted ${st.aiAccepted} · guardrail rejections ${st.aiRejected}<br>dictionary ${Lexicon.size().toLocaleString()} words · ${Object.keys(window.RECIPES).length.toLocaleString()} recorded recipe pairs`;
    $("#opt-theme").value = document.documentElement.dataset.theme || "dark"; $("#opt-fs").value = opts.fs; $("#opt-pinyin").checked = opts.pinyin; $("#opt-relaxed").checked = opts.relaxed;
    $("#opt-tts").checked = opts.tts; $("#opt-shake").checked = opts.shake; $("#opt-fx").value = opts.fx;
    $("#menu-badges").innerHTML = `<h4>🏅 Badges <small>${Engine.badgeList().filter(b => b.got).length}/${Engine.badgeList().length}</small></h4><div class="badge-grid">` +
      Engine.badgeList().map(b => `<span class="badge${b.got ? " got" : ""}" title="${esc(b.en)}">${b.got ? "✓" : "·"} ${esc(b.en)}</span>`).join("") + `</div>`;
    $("#menu").classList.add("show");
  };
  $("#btn-close-menu").onclick = () => $("#menu").classList.remove("show");
  $("#menu").addEventListener("click", (e) => { if (e.target.id === "menu") $("#menu").classList.remove("show"); });
  $("#vol-sfx").oninput = (e) => Sfx.setSfx(+e.target.value);
  $("#vol-music").oninput = (e) => Sfx.setMusic(+e.target.value);
  $("#opt-tts").onchange = (e) => { opts.tts = e.target.checked; saveOpts(); };
  $("#opt-shake").onchange = (e) => { opts.shake = e.target.checked; saveOpts(); };
  $("#opt-fs").onchange = (e) => { opts.fs = e.target.value; saveOpts(); applyView(); };
  $("#opt-pinyin").onchange = (e) => { opts.pinyin = e.target.checked; saveOpts(); applyView(); };
  $("#opt-relaxed").onchange = (e) => { opts.relaxed = e.target.checked; saveOpts(); };
  $("#opt-theme").onchange = (e) => {
    const t = e.target.value; try { localStorage.setItem("hf.theme", t); } catch {}
    if (t === "dark") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === "dark" ? "#07080c" : t === "paper" ? "#f1e9d6" : "#fff7e8";
  };
  $("#opt-fx").onchange = (e) => { opts.fx = e.target.value; saveOpts(); applyFx(); };
  $("#opt-model").onchange = (e) => { Ollama.setModel(e.target.value); updateAiPill(); Ollama.warm(); };

  // ---------------- AI provider settings ----------------
  function renderAiBox() {
    const prov = Ollama.provider, sel = $("#opt-model"), pv = $("#ai-provider");
    // the built-in engine exists only inside the Android app, so its option is added only there
    if (Ollama.deviceAvailable && !pv.querySelector('option[value="device"]')) pv.insertAdjacentHTML("afterbegin", `<option value="device">${esc(Ollama.PRESETS.device.label)}</option>`);
    pv.value = prov;
    $("#ai-url-row").style.display = prov === "groq" || prov === "device" || prov === "shared" ? "none" : "";
    $("#ai-key-row").style.display = Ollama.hosted && !Ollama.keyless ? "" : "none";
    $("#ai-url").value = prov === "groq" || prov === "shared" ? "" : Ollama.url;
    $("#ai-url").placeholder = prov === "custom" ? "https://your-server/v1" : prov === "local" ? "http://127.0.0.1:8080/v1" : "http://localhost:11434";
    $("#ai-key").value = ""; $("#ai-key").placeholder = Ollama.hasKey ? "key saved on this device (type to replace)" : "paste your key";
    sel.innerHTML = Ollama.models.length ? Ollama.models.map(m => `<option ${m === Ollama.model ? "selected" : ""}>${esc(m)}</option>`).join("") : `<option>(${Ollama.online ? "no models" : "not connected"})</option>`;
    $("#ai-note").textContent = Ollama.device
      ? "Runs a small model inside this app, with no server and no key. Nothing leaves the phone. Download a model with ‘Find a model for this phone’ (1-2 GB is normal; use Wi-Fi). The first answer takes a moment while the model loads, and small models on a phone are slow and warm."
      : Ollama.provider === "shared"
      ? "Free shared AI: no key and no setup. The site pays for it, so each connection gets a limited number of answers per hour. Words and sentences the AI sees are sent to the shared server and then to Groq. For unlimited use, choose Groq and paste your own key."
      : Ollama.keyless
      ? "A model server running on this phone (no key). Nothing leaves the phone. Use ‘Find a model for this phone’ to pick and download one, then start it and press Test connection."
      : Ollama.hosted
      ? "Your key is kept only on this device and is sent only to the server above. It is never put in a save file. In hosted mode the words and sentences the AI sees are sent to that server."
      : "Runs on your own machine. On a phone, point this at an Ollama running on your PC (use its network address and start Ollama with OLLAMA_HOST=0.0.0.0).";
    setAiStatus();
  }
  function setAiStatus(text, cls) {
    const el = $("#ai-status");
    if (text === undefined) { text = Ollama.online ? `✓ ${Ollama.label} · ${Ollama.model}` : Ollama.lastError ? `✗ ${Ollama.lastError}` : ""; cls = Ollama.online ? "ok" : Ollama.lastError ? "bad" : ""; }
    el.textContent = text; el.className = cls || "";
  }
  async function reconnect() {
    setAiStatus("connecting…", "");
    await Ollama.probe(true); renderAiBox(); updateAiPill(); Ollama.warm();
  }
  document.addEventListener("hf-ai-changed", () => { renderAiBox(); reconnect(); });
  Ollama.onLoading((on) => { if (on) toast("Loading the on-device model…", "ai"); });
  $("#ai-provider").onchange = async (e) => { Ollama.configure({ provider: e.target.value }); renderAiBox(); await reconnect(); };
  $("#ai-url").onchange = async (e) => { Ollama.configure({ url: e.target.value }); await reconnect(); };
  $("#ai-key").onchange = async (e) => { if (e.target.value.trim()) { Ollama.configure({ key: e.target.value }); await reconnect(); } };
  $("#ai-test").onclick = async () => { const k = $("#ai-key").value.trim(); if (k) Ollama.configure({ key: k }); await reconnect(); };
  let resetArmed = false;
  $("#btn-reset").onclick = (e) => {
    if (!resetArmed) { resetArmed = true; e.target.textContent = "Click again to confirm"; setTimeout(() => { resetArmed = false; e.target.textContent = "Reset progress"; }, 3000); return; }
    Engine.reset(); [...tiles].forEach(t => removeTile(t, false)); spawnStarters(); renderInventory(); updateHud(); Graph.sync(); window.Loom?.refresh(); window.Cards?.refresh(); window.World?.refresh();
    $("#menu").classList.remove("show"); toast("Progress reset. The forge is cold again.", "red");
  };
  $("#btn-export").onclick = async () => {
    const json = Engine.exportSave(), name = `cinnabar-save-${new Date().toISOString().slice(0, 10)}.json`;
    // In the Android app a download link does nothing, so write the file and open the share sheet instead
    const cap = window.Capacitor, P = cap?.Plugins;
    if (cap?.isNativePlatform?.() && P?.Filesystem && P?.Share) {
      try {
        const f = await P.Filesystem.writeFile({ path: name, data: json, directory: "CACHE", encoding: "utf8" });
        await P.Share.share({ title: "Cinnabar save", url: f.uri, dialogTitle: "Save or send your progress" });
        return toast("💾 Save ready to share", "gold");
      } catch (err) { if (/cancel/i.test(String(err?.message || err))) return; }
    }
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("💾 Save exported", "gold");
  };
  $("#btn-import").onclick = () => $("#file-import").click();
  $("#file-import").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try {
      Engine.importSave(await f.text());
      [...tiles].forEach(t => removeTile(t, false)); spawnStarters(); renderInventory(); updateHud(); Graph.sync(); window.Loom?.refresh(); window.Cards?.refresh(); window.World?.refresh();
      $("#menu").classList.toggle("show", false); toast(`📂 Save loaded: ${Engine.all().length} items`, "gold");
    } catch (err) { Sfx.error(); toast(`Couldn't load that file (${esc(err.message)})`, "red"); }
  };
  $("#btn-music").onclick = () => { const m = Sfx.toggleMusic(); $("#btn-music").classList.toggle("muted", m); };
  $("#btn-sound").onclick = () => { const m = Sfx.toggleMute(); $("#btn-sound").classList.toggle("muted", m); };

  addEventListener("keydown", (e) => {
    if (e.key === "Escape") { $$(".overlay.show").forEach(o => o.classList.remove("show")); revealResolve && revealResolve(); }
    if (e.target.tagName === "INPUT") return;
    if (e.key === "/") { e.preventDefault(); $("#inv-search").focus(); }
    if (e.key.toLowerCase() === "g" && $("#game").classList.contains("active")) { const vb = $$(".view-btn"), i = vb.findIndex(b => b.classList.contains("active")); vb[(i + 1) % vb.length].click(); }
  });

  // shared helpers for other screens (sentence loom, flashcards)
  window.UI = { cancelDrag, reveal: showReveal, toast, say, canSpeak, shake, levelUp, updateHud, openCodex, renderInventory, lenOk, esc, RCOL, LINK, get opts() { return opts; } };

  // ---------------- boot ----------------
  Engine.load();
  Engine.on("quest", renderQuest);
  (async () => {
    const st = await Ollama.probe();
    const el = $("#title-ai");
    if (st.online) { el.textContent = `● AI ready (${Ollama.label}): ${st.model}. Unknown pairs are forged by AI`; el.classList.add("on"); }
    else el.innerHTML = `○ No AI connected. Playing with ${Object.keys(window.RECIPES).length.toLocaleString()} recorded recipes only (☰ Menu → AI to connect one)`;
    updateAiPill();
  })();

  $("#btn-start").onclick = () => {
    Sfx.init(); Ollama.warm();
    const [vx, vy] = [innerWidth / 2, innerHeight / 2];
    Vfx.flash("#e8412f", 0.5); Vfx.burst(vx, vy, "#e8412f", 120, 12, 4); Vfx.ring(vx, vy, "#f2c14e", 500, 10, 900);
    Sfx.levelUp();
    $("#title").classList.remove("active"); $("#game").classList.add("active");
    renderInventory(); updateHud();
    setTimeout(spawnStarters, 150);
  };
})();
