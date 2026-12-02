// 卡 Flashcards: spaced repetition (Leitner boxes) over everything you've discovered.
const Cards = (() => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const { esc } = UI;
  const card = $("#card"), front = $("#card-front"), back = $("#card-back");
  const BOX_NAMES = ["new", "1 min", "10 min", "1 day", "3 days", "7 days+"];
  const exCache = new Map(); // AI examples for cards not reviewed yet
  let mode = "read", lenF = 0, cur = null, flipped = false, cram = false, streak = 0, session = 0, busy = false;

  const lenOk = (w) => !lenF || (lenF >= 3 ? [...w].length >= 3 : [...w].length === lenF);
  const queue = () => Engine.cardQueue(lenOk);
  const dueCount = () => { const q = Engine.cardQueue(); return q.due.length + Math.min(q.fresh.length, 99); };

  function pick() {
    const q = queue();
    if (cram) { const all = Engine.all().filter(lenOk); return all[Math.floor(Math.random() * all.length)] || null; }
    return q.due[0] || q.fresh[0] || null;
  }

  function fromLine(w) {
    const d = Engine.info(w); if (!d?.from) return d?.type === "START" ? "源 starting element" : "";
    const L = UI.LINK[d.type] || UI.LINK.START;
    return `${d.from.map(esc).join(d.type === "SPLIT" ? "" : " + ")} <span class="tag ${d.type}">${L.zh} ${L.en}</span>`;
  }

  function render() {
    cur = pick(); flipped = false; card.classList.remove("flipped", "out-l", "out-r");
    $("#card-grades").classList.remove("show");
    renderStats();
    if (!cur) {
      const q = queue(), next = Engine.all().filter(lenOk).map(w => Engine.cardOf(w)?.due).filter(Boolean).sort((a, b) => a - b)[0];
      front.innerHTML = `<div class="card-done"><div class="cd-big">✓</div><div>All caught up!</div>
        <small>${next ? `next card due ${when(next)}` : "Forge more words to grow your deck."}</small>
        ${q.total ? `<button class="btn-ghost small" id="card-cram">Practice anyway (no XP)</button>` : ""}</div>`;
      back.innerHTML = ""; $("#card-hint").textContent = "";
      return;
    }
    const e = Lexicon.get(cur) || { py: "", g: "" }, c = Engine.cardOf(cur);
    const rar = Lexicon.rarity(cur);
    card.dataset.r = rar;
    const badge = `<div class="card-badge">${c ? `box ${c.box} · ${BOX_NAMES[c.box]}` : "NEW"}${cram ? " · practice" : ""}</div>`;
    if (mode === "read") front.innerHTML = `${badge}<div class="card-glyph" id="cf-glyph"></div><div class="card-q">What does it mean? How is it read?</div>`;
    else if (mode === "recall") front.innerHTML = `${badge}<div class="card-meaning">${esc(shortGloss(e.g))}</div><div class="card-q">Recall the ${[...cur].length > 1 ? `${[...cur].length}-character word` : "character"}</div>`;
    else front.innerHTML = `${badge}<button class="card-listen" id="cf-say">🔊</button><div class="card-q">Listen. Which ${[...cur].length > 1 ? "word" : "character"} is it?</div>`;
    back.innerHTML = `${badge}<div class="card-glyph small" id="cb-glyph"></div>
      <div class="card-py">${esc(e.py)} <button class="icon-btn small" data-say="${esc(cur)}">🔊</button></div>
      <div class="card-gloss">${esc(e.g)}</div>
      <div class="card-from">${fromLine(cur)}</div>
      <div class="card-ex" id="card-ex">${c?.ex || exCache.get(cur) ? exHtml(c?.ex || exCache.get(cur)) : Ollama.online ? `<button class="btn-ghost small" id="card-ai-ex">✨ AI example sentence</button>` : ""}</div>`;
    $("#card-hint").textContent = "Space / click the card to flip";
    card.animate([{ transform: "translateY(30px) scale(.94)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2,1.4,.4,1)" });
    if (mode === "read") Strokes.drawWord($("#cf-glyph"), cur, { speed: 2.2, color: UI.RCOL[rar] === "#d9d2c0" ? "#efe6d2" : UI.RCOL[rar] });
    if (mode === "listen") setTimeout(() => UI.say(cur), 250);
  }
  const shortGloss = (g) => g.split("/").slice(0, 3).join(" · ");
  const exHtml = (x) => `<div class="cx-sent hz" data-say="${esc(x.s)}">${esc(x.s)}</div><div class="cx-tr">${esc(x.tr)} <span class="tag AI">AI</span></div>`;
  function when(t) {
    const d = t - Date.now();
    if (d < 60e3) return "in under a minute";
    if (d < 3600e3) return `in ${Math.round(d / 60e3)} min`;
    if (d < 864e5) return `in ${Math.round(d / 3600e3)} h`;
    return `in ${Math.round(d / 864e5)} days`;
  }

  function flip() {
    if (!cur || busy) return;
    flipped = !flipped; card.classList.toggle("flipped", flipped);
    Sfx.split();
    if (flipped) {
      $("#card-grades").classList.add("show");
      const rar = Lexicon.rarity(cur);
      Strokes.drawWord($("#cb-glyph"), cur, { speed: 2.6, color: UI.RCOL[rar] === "#d9d2c0" ? "#efe6d2" : UI.RCOL[rar] });
      if (mode !== "listen" && UI.opts.tts) UI.say(cur);
    }
  }

  function grade(g) {
    if (!cur || !flipped || busy) return;
    busy = true;
    const r = card.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let res = { xp: 0 };
    if (!cram) { res = Engine.review(cur, g); if (exCache.has(cur)) { Engine.cardOf(cur).ex = exCache.get(cur); Engine.save(); } }
    session++;
    if (g >= 2) {
      streak++;
      const col = g === 3 ? "#ffc94d" : "#3fe0a8";
      Sfx.note(Math.min(streak, 10) + 2, 0, 0.3); Sfx.note(Math.min(streak, 10) + 4, 0.07, 0.25);
      Vfx.burst(cx, cy, col, 18 + Math.min(streak, 10) * 3, 4, 2.5); Vfx.ring(cx, cy, col, 120, 4);
      if (streak % 10 === 0) { Sfx.quest(); Vfx.rays(cx, cy, "#f2c14e", 1200); UI.toast(`🔥 ${streak} in a row!`, "gold"); }
      card.classList.add("out-r");
    } else {
      streak = 0;
      if (g === 0) { Sfx.fizzle(); Vfx.ink(cx, cy, "#e8412f", 6); } else Sfx.known();
      card.classList.add("out-l");
    }
    if (res.xp) Vfx.text(cx, r.top + 30, `+${res.xp} XP`, "#f2c14e", 20);
    if (res.levelUp) UI.levelUp();
    UI.updateHud(); updateBadge();
    setTimeout(() => { busy = false; render(); }, 380);
  }

  async function aiExample() {
    const w = cur, box = $("#card-ex");
    box.innerHTML = `<span class="card-thinking">✨ ${esc(Ollama.model)} is writing an example…</span>`;
    const res = await Ollama.example(w);
    if (w !== cur) return;
    if (!res?.ok) { box.innerHTML = `<span class="lr-meta">🛡 No usable example (${esc(res?.detail || res?.reason || "error")})</span>`; return; }
    const ex = { s: res.sentence, tr: res.translation };
    exCache.set(w, ex);
    const c = Engine.cardOf(w);
    if (c) { c.ex = ex; Engine.save(); }
    box.innerHTML = exHtml(ex); Sfx.note(7); UI.say(res.sentence.replace(/[。！？]/g, ""));
  }

  function renderStats() {
    const q = queue();
    $("#cards-stats").innerHTML = `<b>${q.due.length}</b> due · <b>${q.fresh.length}</b> new · <b>${q.learned}</b>/${q.total} learned · streak <b>${streak}</b>`;
    const boxes = [0, 0, 0, 0, 0, 0]; let fresh = 0;
    for (const w of Engine.all().filter(lenOk)) { const c = Engine.cardOf(w); c ? boxes[c.box]++ : fresh++; }
    $("#card-boxes").innerHTML = `<div class="cb"><b>${fresh}</b><small>unseen</small></div>` +
      boxes.map((n, i) => `<div class="cb b${i}"><b>${n}</b><small>box ${i}</small><i style="height:${Math.min(100, n * 4)}%"></i></div>`).join("");
  }
  function updateBadge() { const n = dueCount(); const b = $("#cards-due"); b.textContent = n ? (n > 99 ? "99+" : n) : ""; }

  // ---------- events ----------
  card.addEventListener("click", (e) => {
    if (e.target.closest("[data-say]")) return UI.say(e.target.closest("[data-say]").dataset.say);
    if (e.target.id === "cf-say") return UI.say(cur);
    if (e.target.id === "card-ai-ex") { e.stopPropagation(); return aiExample(); }
    if (e.target.id === "card-cram") { cram = true; Sfx.ui(); return render(); }
    flip();
  });
  $$("#card-grades button").forEach(b => b.onclick = () => grade(+b.dataset.g));
  $$(".cards-modes button").forEach(b => b.onclick = () => { $$(".cards-modes button").forEach(x => x.classList.toggle("active", x === b)); mode = b.dataset.mode; Sfx.ui(); render(); });
  $$(".cards-len button").forEach(b => b.onclick = () => { $$(".cards-len button").forEach(x => x.classList.toggle("active", x === b)); lenF = +b.dataset.len; Sfx.ui(); render(); });
  addEventListener("keydown", (e) => {
    if (!$("#cards-view").classList.contains("active") || e.target.tagName === "INPUT" || $(".overlay.show")) return;
    if (e.key === " ") { e.preventDefault(); flip(); }
    if (["1", "2", "3", "4"].includes(e.key)) grade(+e.key - 1);
  });
  setInterval(updateBadge, 30000);
  setTimeout(updateBadge, 500);

  return {
    show() { cram = false; render(); },
    refresh() { updateBadge(); if ($("#cards-view").classList.contains("active")) render(); },
  };
})();
window.Cards = Cards;
