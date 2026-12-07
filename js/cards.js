// 卡 Flashcards: spaced repetition (Leitner boxes) over everything you've discovered.
// Seven ways to review the same deck:
//   read / recall / listen  - flip the card and grade yourself 1-4
//   quiz  - pick the right word from four          (graded for you)
//   type  - type the pinyin, tones optional/for Easy (graded for you)
//   tone  - pick the right tones from four readings (graded for you)
//   write - trace the character stroke by stroke    (graded by how clean it was)
const Cards = (() => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const { esc } = UI;
  const card = $("#card"), front = $("#card-front"), back = $("#card-back");
  const BOX_NAMES = ["new", "1 min", "10 min", "1 day", "3 days", "7 days+"];
  const SELF = ["read", "recall", "listen"];          // flip + self-grade
  const exCache = new Map();                          // AI examples for cards not reviewed yet
  const HINTS = {
    read: "Space / click the card to flip", recall: "Space / click the card to flip", listen: "Space / click the card to flip",
    quiz: "Click an answer · or press 1-4", type: "Type the pinyin · Enter to check", tone: "Click a reading · or press 1-4",
    write: "Draw each stroke in order, with your finger or mouse",
  };
  let mode = "read", lenF = 0, cur = null, view = "read", flipped = false, cram = false, streak = 0, session = 0, busy = false;
  let answered = false, pending = null;               // answered: an auto-graded card has been resolved; pending: its grade timer
  try { const m = localStorage.getItem("hf.cardmode"); if (m && HINTS[m]) mode = m; } catch {}

  // ---------- eligibility ----------
  const lenOk = (w) => !lenF || (lenF >= 3 ? [...w].length >= 3 : [...w].length === lenF);
  const modeOk = (w) => mode === "tone" ? !!toneSyllables(w) : mode === "write" ? [...w].length === 1 : true;
  const ok = (w) => lenOk(w) && modeOk(w);
  const queue = () => Engine.cardQueue(ok);
  const dueCount = () => { const q = Engine.cardQueue(); return q.due.length + Math.min(q.fresh.length, 99); };
  const isAuto = () => !SELF.includes(view);

  function pick() {
    const q = queue();
    if (cram) { const all = Engine.all().filter(ok); return all[Math.floor(Math.random() * all.length)] || null; }
    return q.due[0] || q.fresh[0] || null;
  }

  // ---------- pinyin / tone helpers ----------
  const MARK_OF = [null, "\u0304", "\u0301", "\u030C", "\u0300"];
  const TONE_OF = { "\u0304": 1, "\u0301": 2, "\u030C": 3, "\u0300": 4 };
  const TONE_RE = /[\u0300\u0301\u0304\u030C]/g;
  const toneOfSyl = (s) => { for (const ch of s.normalize("NFD")) if (TONE_OF[ch]) return TONE_OF[ch]; return 5; };
  /** Re-mark one syllable with tone t (1-4): the mark goes on a/e, else the o of "ou", else the last vowel. */
  function withTone(s, t) {
    const chars = [...s.normalize("NFD").replace(TONE_RE, "")];
    const vowels = []; chars.forEach((c, i) => { if ("aeiouAEIOU".includes(c)) vowels.push(i); });
    if (!vowels.length) return s;
    let at = vowels.find(i => /[aeAE]/.test(chars[i]));
    if (at === undefined) at = vowels.find(i => /[oO]/.test(chars[i]) && /[uU]/.test(chars[i + 1] || "")) ?? vowels[vowels.length - 1];
    chars.splice(at + 1 + (chars[at + 1] === "\u0308" ? 1 : 0), 0, MARK_OF[t]);
    return chars.join("").normalize("NFC");
  }
  /** Syllables of a 1-2 character word when every syllable carries a tone (no neutral tones); otherwise null. */
  function toneSyllables(w) {
    const n = [...w].length, e = Lexicon.get(w);
    if (!e || n > 2) return null;
    const syl = e.py.trim().split(/\s+/);
    if (syl.length !== n) return null;
    return syl.every(s => /^[a-zü\u0300-\u036f]+$/i.test(s.normalize("NFD")) && toneOfSyl(s) !== 5) ? syl : null;
  }
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function toneOptions(syl) {
    const right = syl.join(" "), set = new Set([right]);
    if (syl.length === 1) for (let t = 1; t <= 4; t++) set.add(withTone(syl[0], t));
    else for (let tries = 0; set.size < 4 && tries < 60; tries++) {
      const alt = syl.map(s => Math.random() < 0.6 ? withTone(s, 1 + Math.floor(Math.random() * 4)) : s);
      set.add(alt.join(" "));
    }
    return { right, opts: shuffle([...set].slice(0, 4)) };   // `right` went in first, so it always survives the slice
  }
  /** 0 = wrong, 1 = letters right but the tones are wrong, 2 = right, tones not given, 3 = right with the tones */
  function checkPinyin(input, py) {
    const strip = (s) => s.normalize("NFD").replace(TONE_RE, "").normalize("NFC").toLowerCase().replace(/ü|u:/g, "v").replace(/[\s'’·\d]/g, "");
    if (!strip(input) || strip(input) !== strip(py)) return 0;
    const want = py.trim().split(/\s+/).map(toneOfSyl).filter(t => t !== 5);
    let got = (input.match(/[1-4]/g) || []).map(Number);
    if (!got.length) got = [...input.normalize("NFD")].filter(c => TONE_OF[c]).map(c => TONE_OF[c]);
    if (!got.length) return want.length ? 2 : 3;
    return got.length === want.length && got.every((t, i) => t === want[i]) ? 3 : 1;
  }

  // ---------- example sentences ----------
  const hashOf = (s) => [...s].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7);
  function staticExample(w) {
    const list = (window.EXAMPLES || []).filter(x => x[0].includes(w)).sort((a, b) => a[0].length - b[0].length);
    return list.length ? list[hashOf(w) % Math.min(3, list.length)] : null;
  }
  function staticHtml([zh, en], w) {
    const py = window.Talk?.pinyinOf ? window.Talk.pinyinOf(zh) : "";
    const hl = esc(zh).replace(esc(w), `<mark>${esc(w)}</mark>`);
    return `<div class="cx-sent hz" lang="zh-CN" data-say="${esc(zh)}">${hl}</div>${py ? `<div class="cx-py">${esc(py)}</div>` : ""}<div class="cx-tr">${esc(en)} <span class="tag">example</span></div>`;
  }
  const exHtml = (x) => `<div class="cx-sent hz" lang="zh-CN" data-say="${esc(x.s)}">${esc(x.s)}</div><div class="cx-tr">${esc(x.tr)} <span class="tag AI">AI</span></div>`;
  function exampleBlock(w, c) {
    const ai = c?.ex || exCache.get(w);
    if (ai) return exHtml(ai);
    const st = staticExample(w);
    return (st ? staticHtml(st, w) : "") + (Ollama.online ? `<button class="btn-ghost small" id="card-ai-ex">✨ ${st ? "another" : "AI"} example sentence</button>` : "");
  }

  function fromLine(w) {
    const d = Engine.info(w); if (!d?.from) return d?.type === "START" ? "源 starting element" : "";
    const L = UI.LINK[d.type] || UI.LINK.START;
    return `${d.from.map(esc).join(d.type === "SPLIT" ? "" : " + ")} <span class="tag ${d.type}">${L.zh} ${L.en}</span>`;
  }
  const shortGloss = (g) => g.split("/").slice(0, 3).join(" · ");
  const rcol = (rar) => UI.RCOL[rar] === "#d9d2c0" ? "#efe6d2" : UI.RCOL[rar];

  // ---------- render ----------
  function render() {
    clearTimeout(pending); pending = null; answered = false;
    cur = pick(); flipped = false; card.classList.remove("flipped", "out-l", "out-r");
    $("#card-grades").classList.remove("show");
    renderStats();
    if (!cur) {
      const all = Engine.cardQueue(lenOk).total, here = Engine.cardQueue(ok).total;
      const next = Engine.all().filter(ok).map(w => Engine.cardOf(w)?.due).filter(Boolean).sort((a, b) => a - b)[0];
      front.innerHTML = all && !here
        ? `<div class="card-done"><div class="cd-big">…</div><div>None of your words fit this mode yet</div><small>${mode === "write" ? "Writing practice uses single characters." : "Tone practice uses one- or two-character words with tones."} Try another mode, or forge more words.</small></div>`
        : `<div class="card-done"><div class="cd-big">✓</div><div>All caught up!</div>
        <small>${next ? `next card due ${when(next)}` : "Forge more words to grow your deck."}</small>
        ${here ? `<button class="btn-ghost small" id="card-cram">Practice anyway (no XP)</button>` : ""}</div>`;
      back.innerHTML = ""; $("#card-hint").textContent = "";
      return;
    }
    const e = Lexicon.get(cur) || { py: "", g: "" }, c = Engine.cardOf(cur);
    const rar = Lexicon.rarity(cur);
    card.dataset.r = rar;
    const badge = `<div class="card-badge">${c ? `box ${c.box} · ${BOX_NAMES[c.box]}` : "NEW"}${cram ? " · practice" : ""}</div>`;
    back.innerHTML = `${badge}<div class="card-glyph small" id="cb-glyph"></div>
      <div class="card-py">${esc(e.py)} <button class="icon-btn small" data-say="${esc(cur)}" aria-label="Pronounce">🔊</button></div>
      <div class="card-gloss">${esc(e.g)}</div>
      <div class="card-from">${fromLine(cur)}</div>
      <div class="card-ex" id="card-ex">${exampleBlock(cur, c)}</div>`;
    view = mode;
    // a mode that can't be built for this card falls back to the plain flip card
    if (mode === "quiz" && !quizOptions(cur)) view = "recall";
    if (mode === "write") {
      front.innerHTML = `${badge}<div class="card-q">Loading strokes…</div>`;
      const w = cur;
      Strokes.load(w).then(data => { if (w !== cur) return; if (data) buildFront(badge, e, rar, data); else { view = "read"; buildFront(badge, e, rar); } });
    } else buildFront(badge, e, rar);
    card.animate([{ transform: "translateY(30px) scale(.94)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2,1.4,.4,1)" });
  }

  function buildFront(badge, e, rar, strokeData) {
    const one = [...cur].length > 1 ? `${[...cur].length}-character word` : "character";
    if (view === "read") {
      front.innerHTML = `${badge}<div class="card-glyph" id="cf-glyph"></div><div class="card-q">What does it mean? How is it read?</div>`;
      Strokes.drawWord($("#cf-glyph"), cur, { speed: 2.2, color: rcol(rar) });
    } else if (view === "recall") {
      front.innerHTML = `${badge}<div class="card-meaning">${esc(shortGloss(e.g))}</div><div class="card-q">Recall the ${one}</div>`;
    } else if (view === "listen") {
      front.innerHTML = `${badge}<button class="card-listen" id="cf-say" aria-label="Play the word">🔊</button><div class="card-q">Listen. Which ${[...cur].length > 1 ? "word" : "character"} is it?</div>`;
      setTimeout(() => UI.say(cur), 250);
    } else if (view === "quiz") {
      const opts = quizOptions(cur);
      front.innerHTML = `${badge}<div class="card-meaning">${esc(shortGloss(e.g))}</div><div class="card-q">Which ${one} is it?</div>
        <div class="quiz-opts">${opts.map((o, i) => `<button class="quiz-opt" data-pick="${esc(o)}"${o === cur ? ' data-correct="1"' : ""}><kbd>${i + 1}</kbd><span class="hz" lang="zh-CN">${esc(o)}</span></button>`).join("")}</div>`;
    } else if (view === "tone") {
      const { right, opts } = toneOptions(toneSyllables(cur));
      front.dataset.right = right;
      front.innerHTML = `${badge}<div class="card-bigzh hz" lang="zh-CN">${esc(cur)}</div><div class="card-meaning small">${esc(shortGloss(e.g))}</div><div class="card-q">Which reading has the right tones?</div>
        <div class="quiz-opts tone">${opts.map((o, i) => `<button class="quiz-opt" data-pick="${esc(o)}"${o === right ? ' data-correct="1"' : ""}><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`).join("")}</div>`;
    } else if (view === "type") {
      front.innerHTML = `${badge}<div class="card-bigzh hz" lang="zh-CN">${esc(cur)}</div><div class="card-q">Type the pinyin. Tones (míng or ming2) earn an Easy.</div>
        <div class="type-row"><input id="type-in" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="pinyin…" aria-label="Pinyin">
        <button class="btn-primary small" id="type-go">Check</button></div><button class="btn-ghost small" id="type-skip">I don't know</button>`;
      setTimeout(() => $("#type-in")?.focus({ preventScroll: true }), 350);
    } else if (view === "write") {
      front.innerHTML = `${badge}<div class="card-meaning small">${esc(shortGloss(e.g))} <span class="card-pyline">${esc(e.py)}</span></div>
        <div class="trace-box"><svg id="trace" viewBox="0 0 1024 1024" aria-label="Writing area for ${esc(cur)}"></svg></div>
        <div class="trace-bar"><span id="trace-msg"></span><button class="btn-ghost small" id="trace-hint">Hint</button><button class="btn-ghost small" id="trace-show">Show me</button></div>`;
      startTrace(strokeData);
    }
    $("#card-hint").textContent = HINTS[view] || HINTS.read;
  }

  // ---------- quiz ----------
  function quizOptions(w) {
    const n = [...w].length, pool = Engine.all().filter(x => x !== w && Lexicon.has(x));
    const score = (x) => ([...x].length === n ? 0 : 2) + ([...x].some(ch => w.includes(ch)) ? 0 : 1) + Math.random();
    const picks = pool.sort((a, b) => score(a) - score(b)).slice(0, 3);
    if (picks.length < 3) return null;
    return shuffle([w, ...picks]);
  }
  function pickOption(btn) {
    if (answered || !btn) return;
    const right = view === "quiz" ? cur : front.dataset.right, got = btn.dataset.pick;
    $$("#card-front .quiz-opt").forEach(b => { b.disabled = true; if (b.dataset.pick === right) b.classList.add("right"); });
    if (got !== right) btn.classList.add("wrong");
    resolve(got === right ? 2 : 0, got === right ? "✓ Correct" : `✗ It was <b>${esc(right)}</b>`);
  }

  // ---------- type ----------
  function submitType(skip) {
    if (answered) return;
    const inp = $("#type-in"), py = Lexicon.get(cur)?.py || "";
    const r = skip ? 0 : checkPinyin(inp.value, py);
    inp.disabled = true; $("#type-go").disabled = true; $("#type-skip").disabled = true;
    inp.classList.add(r ? "right" : "wrong");
    if (r === 3) resolve(3, "✓ Perfect, tones and all");
    else if (r === 2) resolve(2, "✓ Right letters. Add tones next time for an Easy");
    else if (r === 1) resolve(1, `~ Right letters, tones off: <b>${esc(py)}</b>`);
    else resolve(0, `✗ It's <b>${esc(py)}</b>`);
  }

  // ---------- write: trace the character ----------
  const NS = "http://www.w3.org/2000/svg";
  const sv = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const plen = (p) => p.reduce((s, q, i) => i ? s + dist(p[i - 1], q) : 0, 0);
  function resample(p, n) {
    const total = plen(p); if (!total) return Array(n).fill(p[0]);
    const out = [p[0]]; let acc = 0, i = 1, prev = p[0];
    for (let k = 1; k < n - 1; k++) {
      const target = total * k / (n - 1);
      while (i < p.length - 1 && acc + dist(prev, p[i]) < target) { acc += dist(prev, p[i]); prev = p[i]; i++; }
      const seg = dist(prev, p[i]) || 1, t = Math.min(1, (target - acc) / seg);
      out.push([prev[0] + (p[i][0] - prev[0]) * t, prev[1] + (p[i][1] - prev[1]) * t]);
    }
    out.push(p[p.length - 1]); return out;
  }
  const meanDist = (a, b) => a.reduce((s, q, i) => s + dist(q, b[i]), 0) / a.length;
  /** Does the drawn path (data coordinates) match this stroke's median? "ok", "reversed" or "no". */
  function judge(drawn, med) {
    const lenM = plen(med);
    if (lenM < 160) { // dots and tiny ticks: just be near it
      const c = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
      return dist(c(drawn), c(med)) < 230 && plen(drawn) < lenM + 420 ? "ok" : "no";
    }
    if (plen(drawn) < lenM * 0.4) return "no";
    const P = resample(drawn, 12), M = resample(med, 12);
    if (meanDist(P, M) < 135 && dist(P[0], M[0]) < 280 && dist(P[11], M[11]) < 300) return "ok";
    if (meanDist(P, [...M].reverse()) < 135) return "reversed";
    return "no";
  }

  function startTrace(data) {
    const svg = $("#trace"), N = data.s.length, msg = $("#trace-msg");
    let idx = 0, mistakes = 0, fails = 0, pts = null, ink = null, ended = false;
    for (const [x1, y1, x2, y2] of [[512, 0, 512, 1024], [0, 512, 1024, 512], [0, 0, 1024, 1024], [1024, 0, 0, 1024]])
      svg.appendChild(sv("line", { x1, y1, x2, y2, class: "trace-grid" }));
    const g = sv("g", { transform: "scale(1,-1) translate(0,-900)" }); svg.appendChild(g);
    data.s.forEach(d => g.appendChild(sv("path", { d, class: "trace-bg" })));
    const hintLayer = sv("g", { transform: "scale(1,-1) translate(0,-900)" }); svg.appendChild(hintLayer);
    const say = () => { msg.textContent = idx >= N ? "Done!" : `Stroke ${idx + 1} of ${N}`; };
    say();
    const toData = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1024, 900 - (e.clientY - r.top) / r.height * 1024]; };
    const toScreen = ([x, y]) => `${x},${900 - y}`;
    function fill(i, col) {
      const p = sv("path", { d: data.s[i], class: "trace-done" }); p.style.fill = col; g.appendChild(p);
      p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    }
    function showHint() {
      hintLayer.innerHTML = "";
      const med = data.m[idx]; if (!med) return;
      const path = sv("path", { d: "M" + med.map(q => q.join(" ")).join(" L"), class: "trace-hint" });
      const dot = sv("circle", { cx: med[0][0], cy: med[0][1], r: 38, class: "trace-start" });
      hintLayer.append(path, dot);
      setTimeout(() => { if (hintLayer.contains(path)) hintLayer.innerHTML = ""; }, 1800);
    }
    function finish(g) {
      ended = true; hintLayer.innerHTML = "";
      const clean = g === 3 ? "✓ Clean strokes" : g === 2 ? "✓ Nicely done" : g === 1 ? "~ You got there" : "Here it is";
      resolve(g, `${clean}${mistakes ? ` · ${mistakes} slip${mistakes > 1 ? "s" : ""}` : ""}`);
    }
    function doneStroke() {
      fill(idx, rcol(Lexicon.rarity(cur))); Sfx.note(Math.min(idx + 3, 12), 0, 0.2);
      idx++; fails = 0; say();
      if (idx >= N) finish(mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);
    }
    svg.addEventListener("pointerdown", (e) => {
      if (ended || answered || !e.isPrimary) return;
      e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch {}
      pts = [toData(e)];
      ink = sv("polyline", { class: "trace-ink", points: toScreen(pts[0]) }); svg.appendChild(ink);
    });
    svg.addEventListener("pointermove", (e) => {
      if (!pts) return;
      const p = toData(e); if (dist(p, pts[pts.length - 1]) < 8) return;
      pts.push(p); ink.setAttribute("points", pts.map(toScreen).join(" "));
    });
    const up = (e, cancelled) => {
      if (!pts) return;
      const drawn = pts, line = ink; pts = null; ink = null;
      if (cancelled || ended) { line.remove(); return; }
      const r = judge(drawn, data.m[idx]);
      if (r === "ok") { line.remove(); doneStroke(); return; }
      line.classList.add("bad"); setTimeout(() => line.remove(), 350);
      mistakes++; fails++; Sfx.error?.();
      msg.textContent = r === "reversed" ? "Right shape, but draw it the other way" : "Not quite. Follow the stroke order";
      if (fails >= 2) showHint();
    };
    svg.addEventListener("pointerup", (e) => up(e, false));
    svg.addEventListener("pointercancel", (e) => up(e, true));
    $("#trace-hint").onclick = (e) => { e.stopPropagation(); if (ended) return; mistakes++; showHint(); };
    $("#trace-show").onclick = (e) => {
      e.stopPropagation(); if (ended) return; ended = true;
      const col = rcol(Lexicon.rarity(cur)); for (let i = idx; i < N; i++) fill(i, col);
      resolve(0, "Here it is. Try tracing it next time");
    };
  }

  // ---------- grading ----------
  /** An auto-graded card was answered: show the answer side with the verdict, then grade after a beat. */
  function resolve(g, verdict) {
    if (answered || !cur) return;
    answered = true; flipped = true;
    back.querySelector(".card-fb")?.remove();
    back.insertAdjacentHTML("afterbegin", `<div class="card-fb ${g >= 2 ? "ok" : g === 1 ? "meh" : "bad"}" role="status">${verdict}</div>`);
    setTimeout(() => {
      if (!answered) return;
      card.classList.add("flipped");
      Strokes.drawWord($("#cb-glyph"), cur, { speed: 2.6, color: rcol(Lexicon.rarity(cur)) });
      if (UI.opts.tts) UI.say(cur);
    }, 450);
    $("#card-hint").textContent = "Space / click to continue";
    pending = setTimeout(() => grade(g), g >= 2 ? 1900 : 2800);
    resolve.g = g;
  }

  function flip() {
    if (!cur || busy) return;
    if (isAuto()) { if (answered) grade(resolve.g); return; }   // auto-graded cards only "flip" once answered
    flipped = !flipped; card.classList.toggle("flipped", flipped);
    Sfx.split();
    if (flipped) {
      $("#card-grades").classList.add("show");
      Strokes.drawWord($("#cb-glyph"), cur, { speed: 2.6, color: rcol(Lexicon.rarity(cur)) });
      if (view !== "listen" && UI.opts.tts) UI.say(cur);
    }
  }

  function grade(g) {
    if (!cur || !flipped || busy) return;
    clearTimeout(pending); pending = null;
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

  function when(t) {
    const d = t - Date.now();
    if (d < 60e3) return "in under a minute";
    if (d < 3600e3) return `in ${Math.round(d / 60e3)} min`;
    if (d < 864e5) return `in ${Math.round(d / 3600e3)} h`;
    return `in ${Math.round(d / 864e5)} days`;
  }
  function renderStats() {
    const q = queue();
    $("#cards-stats").innerHTML = `<b>${q.due.length}</b> due · <b>${q.fresh.length}</b> new · <b>${q.learned}</b>/${q.total} learned · streak <b>${streak}</b>`;
    const boxes = [0, 0, 0, 0, 0, 0]; let fresh = 0;
    for (const w of Engine.all().filter(ok)) { const c = Engine.cardOf(w); c ? boxes[c.box]++ : fresh++; }
    $("#card-boxes").innerHTML = `<div class="cb"><b>${fresh}</b><small>unseen</small></div>` +
      boxes.map((n, i) => `<div class="cb b${i}"><b>${n}</b><small>box ${i}</small><i style="height:${Math.min(100, n * 4)}%"></i></div>`).join("");
  }
  function updateBadge() { const n = dueCount(); const b = $("#cards-due"); b.textContent = n ? (n > 99 ? "99+" : n) : ""; }

  // ---------- events ----------
  card.addEventListener("click", (e) => {
    const say = e.target.closest("[data-say]"); if (say) return UI.say(say.dataset.say);
    if (e.target.id === "cf-say") return UI.say(cur);
    if (e.target.id === "card-ai-ex") { e.stopPropagation(); return aiExample(); }
    if (e.target.id === "card-cram") { cram = true; Sfx.ui(); return render(); }
    const opt = e.target.closest(".quiz-opt"); if (opt) return pickOption(opt);
    if (e.target.id === "type-go") return submitType(false);
    if (e.target.id === "type-skip") return submitType(true);
    if (e.target.closest(".trace-box, .trace-bar, .type-row")) return;
    flip();
  });
  card.addEventListener("keydown", (e) => { if (e.target.id === "type-in" && e.key === "Enter") { e.preventDefault(); submitType(false); } });
  $$("#card-grades button").forEach(b => b.onclick = () => grade(+b.dataset.g));
  $$(".cards-modes button").forEach(b => {
    b.classList.toggle("active", b.dataset.mode === mode);
    b.onclick = () => {
      $$(".cards-modes button").forEach(x => x.classList.toggle("active", x === b)); mode = b.dataset.mode; cram = false; Sfx.ui();
      try { localStorage.setItem("hf.cardmode", mode); } catch {}
      render();
    };
  });
  $$(".cards-len button").forEach(b => b.onclick = () => { $$(".cards-len button").forEach(x => x.classList.toggle("active", x === b)); lenF = +b.dataset.len; Sfx.ui(); render(); });
  addEventListener("keydown", (e) => {
    if (!$("#cards-view").classList.contains("active") || e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || $(".overlay.show")) return;
    if (isAuto()) {
      if (answered) { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } return; }
      if ((view === "quiz" || view === "tone") && ["1", "2", "3", "4"].includes(e.key)) pickOption($$("#card-front .quiz-opt")[+e.key - 1]);
      return;
    }
    if (e.key === " ") { e.preventDefault(); flip(); }
    if (["1", "2", "3", "4"].includes(e.key)) grade(+e.key - 1);
  });
  setInterval(updateBadge, 30000);
  setTimeout(updateBadge, 500);

  return {
    show() { cram = false; render(); },
    refresh() { updateBadge(); if ($("#cards-view").classList.contains("active")) render(); },
    // exposed for tests
    _t: { withTone, checkPinyin, toneSyllables, judge, resample },
  };
})();
window.Cards = Cards;
