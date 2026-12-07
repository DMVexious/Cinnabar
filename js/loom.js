// 句坊 Sentence Loom: weave forged words into sentences. Graded by reference answers offline,
// by the local AI (through Guardrail.judge) when Ollama is running.
const Loom = (() => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const { esc } = UI;
  const GLUE = new Set(window.GLUE);
  const PUNCT = /[，。！？、,.!?]/g, IS_PUNCT = (w) => /^[，。！？、,.!?]$/.test(w);
  const strip = $("#loom-strip");
  let mode = "challenge", ci = 0, tokens = [], query = "", lenF = 0, busy = false, hintUsed = false, shown = false;

  const L = () => Engine.state.loom;
  const plain = (toks) => toks.join("").replace(PUNCT, "");
  const usable = (w) => GLUE.has(w) || Engine.has(w);
  const ready = (ch) => ch.need.every(w => Engine.has(w));

  // ---------- challenge selection ----------
  function firstOpen() {
    const S = window.SENTENCES, done = L().done;
    let i = S.findIndex(ch => !done[S.indexOf(ch)] && ready(ch));
    if (i < 0) i = S.findIndex((ch, k) => !done[k]);
    return Math.max(0, i);
  }

  function renderPrompt() {
    const box = $("#loom-prompt");
    const S = window.SENTENCES, done = L().done;
    const doneN = Object.keys(done).length, starN = Object.values(done).reduce((a, b) => a + b, 0);
    $("#loom-progress").textContent = `${doneN}/${S.length} challenges · ${starN}★ · ${Engine.state.stats.sentences} woven`;
    if (mode === "free") {
      box.className = "loom-prompt free";
      box.innerHTML = `<div class="lp-label">FREE WEAVE</div><div class="lp-en">Build any sentence you like.</div>
        <div class="lp-sub">${Ollama.online ? `The AI (${esc(Ollama.model)}) grades grammar and naturalness, then the guardrail checks its answer.` : "Connect an AI (☰ Menu) to have free sentences graded. Offline they're saved unverified, with no XP, unless they match a hand-checked example sentence."}</div>`;
      return;
    }
    const ch = S[ci], st = done[ci] || 0, ok = ready(ch);
    box.className = "loom-prompt" + (ok ? "" : " locked") + (st ? " cleared" : "");
    const need = ch.need.map(w => Engine.has(w)
      ? `<span class="chip" data-codex="${esc(w)}">${esc(w)}<small>${esc(Lexicon.get(w)?.py || "")}</small></span>`
      : `<span class="chip locked" data-forge="${esc(w)}" title="Forge this word first">？<small>forge it</small></span>`).join("");
    box.innerHTML = `<button class="lp-nav" data-d="-1">‹</button>
      <div class="lp-body">
        <div class="lp-label">CHALLENGE ${ci + 1} / ${S.length} <span class="lp-stars">${"★".repeat(st)}${"☆".repeat(3 - st)}</span></div>
        <div class="lp-en">“${esc(ch.en)}”</div>${window.Hax?.answers ? `<div class="lp-ans">answer: ${esc(ch.refs[0] || "")}</div>` : ""}
        <div class="lp-need"><span>needs</span>${need}${ok ? "" : `<em>Forge the missing words in 合 Forge to unlock.</em>`}</div>
      </div>
      <div class="lp-side"><button class="btn-ghost small" id="loom-hint">💡 Hint</button></div>
      <button class="lp-nav" data-d="1">›</button>`;
  }

  // ---------- palette ----------
  function tileHtml(w, glue) {
    const e = Lexicon.get(w), r = glue ? "glue" : Lexicon.rarity(w);
    const needed = mode === "challenge" && window.SENTENCES[ci].need.includes(w);
    return `<div class="lw${needed ? " needed" : ""}" data-w="${esc(w)}" data-r="${r}" title="${esc(e ? `${w} ${e.py} — ${e.g}` : w)}"><span class="hz" lang="zh-CN">${esc(w)}</span>${e ? `<span class="py">${esc(e.py)}</span>` : ""}</div>`;
  }
  function renderPalette() {
    $("#loom-glue").innerHTML = window.GLUE.filter(w => !query || IS_PUNCT(w) || Lexicon.matches(w, query)).map(w => tileHtml(w, true)).join("");
    let list = Engine.all().filter(w => !GLUE.has(w) && Lexicon.matches(w, query) && UI.lenOk(w, lenF));
    const need = mode === "challenge" ? window.SENTENCES[ci].need : [];
    list.sort((a, b) => need.includes(b) - need.includes(a) || Engine.info(b).t - Engine.info(a).t);
    $("#loom-words").innerHTML = list.length ? list.map(w => tileHtml(w, false)).join("") : `<div class="inv-empty">No words match.</div>`;
  }

  // ---------- the strip ----------
  function renderStrip(popIndex = -1) {
    strip.innerHTML = tokens.length ? tokens.map((w, i) => {
      const r = GLUE.has(w) ? "glue" : Lexicon.rarity(w), e = IS_PUNCT(w) ? null : Lexicon.get(w);
      return `<div class="lt${i === popIndex ? " pop" : ""}" data-i="${i}" data-w="${esc(w)}" data-r="${r}"><span class="hz" lang="zh-CN">${esc(w)}</span><span class="py">${esc(e?.py || "")}</span></div>`;
    }).join("") : `<div class="loom-empty">Click words on the right to weave them here · drag to reorder · click a word to remove it</div>`;
    $(".loom-thread").style.width = "0";
  }
  function add(w) {
    if (busy || !usable(w)) return;
    if (tokens.length >= 14) { Sfx.error(); return UI.toast("The loom holds 14 words at most."); }
    tokens.push(w); renderStrip(tokens.length - 1); clearResult();
    Sfx.note(tokens.length - 1 + 2);
    const el = strip.lastElementChild.getBoundingClientRect();
    Vfx.burst(el.left + el.width / 2, el.top + el.height / 2, GLUE.has(w) ? "#b9b09c" : UI.RCOL[Lexicon.rarity(w)], 10, 3, 2);
  }
  function undo() { if (busy || !tokens.length) return; tokens.pop(); renderStrip(); Sfx.drop(); clearResult(); }
  function clear() { if (busy) return; tokens = []; renderStrip(); clearResult(); }
  const clearResult = () => { $("#loom-result").className = "loom-result"; $("#loom-result").innerHTML = ""; };

  // drag-to-reorder (click without moving = remove)
  strip.addEventListener("pointerdown", (e) => {
    const first = e.target.closest(".lt"); if (!first || busy) return;
    e.preventDefault();
    let i = +first.dataset.i, moved = false;
    const sx = e.clientX, grab = sx - first.getBoundingClientRect().left;
    let el = first, natural = el.getBoundingClientRect().left;
    el.classList.add("dragging");
    const move = (ev) => {
      if (!moved && Math.abs(ev.clientX - sx) < 6) return;
      moved = true;
      // where would the dragged token's centre land among the others?
      const centre = ev.clientX - grab + el.offsetWidth / 2;
      const others = [...strip.children].filter((k, n) => n !== i).map(k => { const r = k.getBoundingClientRect(); return r.left + r.width / 2; });
      let j = others.findIndex(m => centre < m); if (j < 0) j = others.length;
      if (j !== i) {
        const [w] = tokens.splice(i, 1); tokens.splice(j, 0, w); i = j;
        renderStrip(); Sfx.note(j + 2, 0, 0.12);
        el = strip.children[i]; el.classList.add("dragging");
        natural = el.getBoundingClientRect().left;
      }
      el.style.transform = `translateX(${ev.clientX - grab - natural}px)`;
    };
    const up = () => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", up);
      if (!moved) tokens.splice(i, 1), clearResult();
      renderStrip(); Sfx.drop();
    };
    addEventListener("pointermove", move); addEventListener("pointerup", up);
  });

  // ---------- grading ----------
  function lint(toks) {
    const t = toks.filter(w => !IS_PUNCT(w));
    if (t.length < 2 && !(mode === "challenge" && window.SENTENCES[ci].refs.includes(plain(toks)))) return "A sentence needs at least two words.";
    if (["吗", "呢", "吧", "了", "的"].includes(t[0])) return `“${t[0]}” is a particle, so it can't start a sentence.`;
    if (t[t.length - 1] === "的" && t.length < 3) return "“的” needs something to describe.";
    for (let i = 1; i < t.length; i++) if (t[i] === t[i - 1] && !["好", "看", "说", "听", "想"].includes(t[i]) && [...t[i]].length > 1) return `“${t[i]}” is repeated twice in a row.`;
    return null;
  }
  const endMark = (toks) => /[？！。]$/.test(toks.join("")) ? "" : /[吗呢]$/.test(plain(toks)) ? "？" : "。";

  const exampleHit = (p) => (window.EXAMPLES || []).find(x => x[0].replace(/[，。！？、,.!?]/g, "") === p);
  async function weave() {
    if (busy || !tokens.length) { Sfx.error(); return; }
    if (mode === "challenge" && !ready(window.SENTENCES[ci])) { Sfx.error(); return UI.toast("Forge the missing words for this challenge first.", "red"); }
    const bad = lint(tokens);
    if (bad) return fail({ reason: bad });
    busy = true; $("#loom-weave").disabled = true;
    const sentence = tokens.join("") + endMark(tokens), p = plain(tokens);
    const ch = mode === "challenge" ? window.SENTENCES[ci] : null;
    const refHit = ch && ch.refs.includes(p);
    // thread animation runs while the grade is computed
    const anim = playThread();
    let verdict;
    if (refHit) verdict = { ok: true, pass: true, score: 5, stars: hintUsed ? 2 : 3, translation: ch.en, feedback: "Exactly right!", ref: true };
    else if (Ollama.online) {
      $("#ai-pill").classList.add("busy"); Sfx.chargeStart();
      const j = await Ollama.judge(sentence, ch?.en);
      Sfx.chargeStop(); $("#ai-pill").classList.remove("busy");
      if (!j.ok) verdict = { ok: false, reason: j.reason === "timeout" ? "The AI took too long. Try again." : j.reason === "network" ? "Lost contact with the AI." : "The AI's grade was unusable, and the guardrail threw it out." };
      else {
        // a 3/5 that still needed fixing is "almost", not a pass
        const pass = j.grammatical && (j.score >= 4 || (j.score === 3 && !j.correction)) && (!ch || j.matches);
        verdict = { ok: true, ai: true, pass, score: j.score, stars: Math.min(hintUsed ? 2 : 3, Math.max(1, j.score - 2)), ...j };
      }
    } else if (!ch && exampleHit(p)) {
      // no AI, but this exact sentence is one of the hand-checked examples, so it can be verified offline
      const hit = exampleHit(p);
      verdict = { ok: true, pass: true, score: 5, stars: hintUsed ? 2 : 3, translation: hit[1], feedback: "This matches a hand-checked example sentence.", ref: true };
    } else if (ch) {
      const best = ch.refs.filter(r => [...r].length).sort((a, b) => a.length - b.length)[0];
      verdict = { ok: false, reason: `That doesn't match the answer key (${[...best].length} characters long). Connect an AI (☰ Menu) to grade other phrasings.` };
    } else verdict = { ok: true, pass: false, unverified: true, score: 0, translation: "", feedback: "Saved unverified. Connect an AI to have it grade free sentences." };
    await anim;
    busy = false; $("#loom-weave").disabled = false;
    if (!verdict.ok) return fail(verdict);
    if (!verdict.pass && !verdict.unverified) return fail(verdict, sentence);
    succeed(sentence, p, ch, verdict);
  }

  function playThread() {
    const kids = [...strip.querySelectorAll(".lt")];
    $(".loom-thread").style.width = "0";
    return new Promise(res => {
      kids.forEach((k, i) => setTimeout(() => {
        k.classList.add("lit"); Sfx.note(i + 3, 0, 0.22);
        const r = k.getBoundingClientRect(); Vfx.burst(r.left + r.width / 2, r.bottom, "#f2c14e", 6, 2, 1.5);
        $(".loom-thread").style.width = `${((i + 1) / kids.length) * 100}%`;
      }, i * 110));
      setTimeout(res, kids.length * 110 + 250);
    });
  }

  function fail(v, sentence) {
    busy = false; $("#loom-weave").disabled = false;
    Sfx.snap(); UI.shake("s");
    strip.classList.remove("snap"); void strip.offsetWidth; strip.classList.add("snap");
    $$(".lt").forEach(k => k.classList.remove("lit"));
    const r = strip.getBoundingClientRect(); Vfx.smoke(r.left + r.width / 2, r.top + r.height / 2);
    const res = $("#loom-result"); res.className = "loom-result show bad";
    let html = `<div class="lr-head">${v.ai && v.score === 3 ? "🪡 Almost! The thread frayed" : "✂ The thread snapped"}</div>`;
    if (v.reason) html += `<div class="lr-fb">${esc(v.reason)}</div>`;
    if (v.ai) {
      html += `<div class="lr-tr">AI reads it as: “${esc(v.translation)}”</div>`;
      if (v.feedback) html += `<div class="lr-fb">💬 ${esc(v.feedback)}</div>`;
      if (v.score) html += `<div class="lr-meta">score ${v.score}/5${v.grammatical ? "" : " · ungrammatical"}${v.matches === false ? " · doesn't match the target" : ""} <span class="tag AI">AI · ${esc(Ollama.model)}</span></div>`;
      html += correctionHtml(v.correction);
    }
    res.innerHTML = html;
  }

  function correctionHtml(c) {
    if (!c) return "";
    const seg = Guardrail.segment(c) || [];
    const missing = seg.filter(w => !usable(w));
    // fall back to single characters when a multi-char dictionary word isn't owned but its parts are
    return `<div class="lr-fix">Try: <b class="hz" lang="zh-CN">${esc(c)}</b> ${missing.length
      ? `<span class="lr-miss">needs ${missing.map(w => `<span class="chip locked" data-forge="${esc(w)}">${esc(w)}</span>`).join("")} (forge ${missing.length > 1 ? "them" : "it"} first)</span>`
      : `<button class="btn-ghost small" data-use="${esc(seg.join("|"))}">Use this</button>`}</div>`;
  }

  function succeed(sentence, p, ch, v) {
    const lo = L(), first = !lo.seen[p];
    let xp = 0, bonus = 0, levelUp = false;
    if (!v.unverified && first) {
      const forged = [...new Set(tokens.filter(w => !GLUE.has(w)))];
      xp = Math.round((6 + forged.reduce((a, w) => a + (Lexicon.rarityIndex(w) + 2) * 2, 0)) * (0.6 + v.score * 0.1));
    }
    if (ch) {
      const idx = window.SENTENCES.indexOf(ch), prev = lo.done[idx] || 0;
      if (v.stars > prev) { bonus = prev ? (v.stars - prev) * 10 : 30 + v.stars * 10; lo.done[idx] = v.stars; }
    }
    if (xp + bonus) levelUp = Engine.awardXp(xp + bonus);
    if (!v.unverified) lo.seen[p] = 1;
    Engine.state.stats.sentences++;
    lo.log.unshift({ s: sentence, tr: v.translation, score: v.score, ch: ch ? ch.en : null, ai: !!v.ai, t: Date.now(), un: !!v.unverified });
    lo.log.length = Math.min(lo.log.length, 60);
    Engine.save();

    // ---- juice ----
    const r = strip.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const col = v.unverified ? "#b9b09c" : v.score >= 5 ? "#ffc94d" : "#3fe0a8";
    Sfx.weave(tokens.length, v.score || 1);
    if (!v.unverified) {
      Vfx.flash(col, 0.12 + v.score * 0.03); Vfx.ring(cx, cy, col, 160 + v.score * 30, 6);
      Vfx.burst(cx, cy, col, 30 + v.score * 10, 6, 3); Vfx.pulse(0.5 + v.score * 0.2);
      if (v.score >= 5 || bonus) Vfx.rays(cx, cy, col, 1300);
      UI.shake(v.score >= 5 ? "m" : "s");
      if (xp + bonus) Vfx.text(cx, cy - 60, `+${xp + bonus} XP`, "#f2c14e", 24);
    }
    if (UI.opts.tts) setTimeout(() => UI.say(p), 350);
    strip.classList.add("woven"); setTimeout(() => strip.classList.remove("woven"), 1200);

    const res = $("#loom-result"); res.className = "loom-result show good";
    const stars = ch ? `<span class="lr-stars">${"★".repeat(v.stars)}${"☆".repeat(3 - v.stars)}</span>` : "";
    res.innerHTML = `<div class="lr-head">${v.unverified ? "📜 Saved (unverified)" : v.score >= 5 ? "✨ Perfectly woven" : "🧵 Woven"} ${stars}</div>
      <div class="lr-sent hz">${esc(sentence)}</div>
      ${v.translation ? `<div class="lr-tr" id="lr-tr"></div>` : ""}
      ${v.feedback ? `<div class="lr-fb">💬 ${esc(v.feedback)}</div>` : ""}
      ${v.ai ? `<div class="lr-meta">score ${v.score}/5 <span class="tag AI">AI · ${esc(Ollama.model)}</span>${v.notes?.length ? ` <span class="tag SPLIT" title="${esc(v.notes.join("; "))}">🛡 guardrail adjusted</span>` : ""}</div>${correctionHtml(v.correction)}` : v.ref ? `<div class="lr-meta">matched the answer key</div>` : ""}
      ${!first && !v.unverified ? `<div class="lr-meta">You've woven this one before, so there's no XP.</div>` : ""}
      ${ch ? `<button class="btn-primary small" id="loom-next">Next challenge ›</button>` : ""}`;
    if (v.translation) typewrite($("#lr-tr"), `“${v.translation}”`);
    if (bonus) UI.toast(`🧵 Challenge cleared ${"★".repeat(v.stars)} +${bonus} XP`, "gold");
    hintUsed = false;
    UI.updateHud(); renderPrompt(); renderLog();
    if (levelUp) UI.levelUp();
  }
  function typewrite(el, text) { let i = 0; const t = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(t); }, 18); }

  function renderLog() {
    const log = L().log;
    $("#loom-log").innerHTML = log.length ? log.slice(0, 25).map(x => `<div class="ll" data-say="${esc(x.s)}">
      <span class="hz" lang="zh-CN">${esc(x.s)}</span><span class="ll-tr">${esc(x.tr || "")}</span>
      <span class="ll-score">${x.un ? "unverified" : "★".repeat(Math.max(1, x.score - 2))}${x.ai ? ' <span class="tag AI">AI</span>' : ""}</span></div>`).join("")
      : `<div class="inv-empty">Sentences you weave are collected here. Click one to hear it.</div>`;
  }

  // ---------- hint ----------
  function hint() {
    const ch = window.SENTENCES[ci];
    if (!ready(ch)) { const w = ch.need.find(x => !Engine.has(x)); return forgeHint(w); }
    const p = plain(tokens);
    const ref = ch.refs.find(r => r.startsWith(p)) || ch.refs[0];
    const nextPart = ref.startsWith(p) ? ref.slice(p.length) : ref;
    if (!ref.startsWith(p)) { UI.toast("💡 Your start doesn't match the answer key. Try clearing and starting with the subject.", "gold"); return; }
    // longest usable word at the front of what's left
    for (let n = Math.min(4, nextPart.length); n >= 1; n--) {
      const w = nextPart.slice(0, n);
      if (usable(w)) {
        hintUsed = true; Sfx.ui();
        const el = [...$$(".lw")].find(e => e.dataset.w === w);
        if (el) { el.classList.remove("hint"); void el.offsetWidth; el.classList.add("hint"); el.scrollIntoView({ block: "nearest" }); }
        return UI.toast(`💡 Next word: <b>${esc(w)}</b> (hint used: max ★★)`, "gold");
      }
    }
    UI.toast("💡 You're done. Press Weave!", "gold");
  }
  function forgeHint(w) {
    const steps = Engine.plan(w);
    if (!steps) return UI.toast(`Forge <b>${esc(w)}</b> first. There's no recorded path from what you own yet.`);
    const s = steps[0];
    UI.toast(s.op === "split" ? `💡 To get <b>${esc(w)}</b>: split <b>${esc(s.c)}</b> in 合 Forge` : `💡 To get <b>${esc(w)}</b>: fuse <b>${esc(s.a)}</b> + <b>${esc(s.b)}</b> in 合 Forge (${steps.length} step${steps.length > 1 ? "s" : ""})`, "gold");
  }

  // ---------- events ----------
  $("#loom-view").addEventListener("click", (e) => {
    const t = e.target;
    const lw = t.closest(".lw"); if (lw) return add(lw.dataset.w);
    const nav = t.closest(".lp-nav");
    if (nav) { ci = (ci + +nav.dataset.d + window.SENTENCES.length) % window.SENTENCES.length; tokens = []; hintUsed = false; Sfx.ui(); return refresh(); }
    if (t.id === "loom-hint") return hint();
    if (t.id === "loom-next") { ci = firstOpen(); tokens = []; Sfx.ui(); return refresh(); }
    const forge = t.closest("[data-forge]"); if (forge) return forgeHint(forge.dataset.forge);
    const cx = t.closest("[data-codex]"); if (cx) return UI.openCodex(cx.dataset.codex);
    const use = t.closest("[data-use]"); if (use) { tokens = use.dataset.use.split("|"); renderStrip(); clearResult(); Sfx.note(5); return; }
    const ll = t.closest(".ll"); if (ll) return UI.say(ll.dataset.say);
  });
  $("#loom-view").addEventListener("contextmenu", (e) => { const lw = e.target.closest(".lw, .lt"); if (lw && Lexicon.has(lw.dataset.w)) { e.preventDefault(); UI.openCodex(lw.dataset.w); } });
  $$(".loom-modes button").forEach(b => b.onclick = () => {
    $$(".loom-modes button").forEach(x => x.classList.toggle("active", x === b));
    mode = b.dataset.mode; tokens = []; Sfx.ui(); refresh();
  });
  $$(".loom-len button").forEach(b => b.onclick = () => { $$(".loom-len button").forEach(x => x.classList.toggle("active", x === b)); lenF = +b.dataset.len; Sfx.ui(); renderPalette(); });
  $("#loom-search").addEventListener("input", (e) => { query = e.target.value; renderPalette(); });
  $("#loom-weave").onclick = weave;
  $("#loom-undo").onclick = undo;
  $("#loom-clear").onclick = clear;
  $("#loom-say").onclick = () => tokens.length && UI.say(plain(tokens));
  addEventListener("keydown", (e) => {
    if (!$("#loom-view").classList.contains("active") || e.target.tagName === "INPUT" || $(".overlay.show")) return;
    if (e.key === "Enter") { e.preventDefault(); weave(); }
    if (e.key === "Backspace") { e.preventDefault(); undo(); }
  });

  function refresh() { renderPrompt(); renderPalette(); renderStrip(); clearResult(); renderLog(); }
  return {
    show() { if (!shown) { ci = firstOpen(); shown = true; } refresh(); },
    refresh() { if (shown) refresh(); },
  };
})();
window.Loom = Loom;
