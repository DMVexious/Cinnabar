// Quest mini-games, one per chapter mechanic. Steps.run(step) -> Promise<boolean> (true = passed). A quest step names its type:
//   cloze    fill the missing character in a sentence          { items: [{ zh: "你__！", en, ans, opts }] }
//   exam     put the words in order to build the sentence       { items: [{ en, words }] }   (words are in the right order)
//   listen   hear a word, pick the character                    { items: [{ say, opts }], allow }
//   haggle   pick the right thing to say while bargaining       { rounds: [{ npc: [zh, en], opts: [{ zh, en, ok }] }], allow }
//   navigate follow Chinese directions on a grid                { routes: [[["right", 2], ["up", 1]], ...] }
//   track    follow the footprints (前后左右)                    { routes: [...] }
//   ritual   put the events in order                            { items: [{ title: [zh, en], cards: [{ zh, en }] }] }   (cards are in order)
// Closing the window (✕) counts as not passed; the quest stays where it was.
window.Steps = (() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const TYPES = ["cloze", "exam", "listen", "haggle", "navigate", "track", "ritual"];
  const LABEL = { cloze: "✏️ Fill the blanks", exam: "📝 Take the exam", listen: "👂 Listen", haggle: "🪙 Bargain", navigate: "🧭 Find the way", track: "🐾 Follow the tracks", ritual: "🍵 Do the ritual" };
  const TITLE = { cloze: ["填空", "Fill the blank"], exam: ["考试", "Exam: word order"], listen: ["听一听", "Listen and pick"], haggle: ["讲价", "Haggle"], navigate: ["问路", "Find the way"], track: ["脚印", "Follow the tracks"], ritual: ["仪式", "Put it in order"] };

  let ov = null;
  function shell(type, finish) {
    if (!ov) { ov = document.createElement("div"); ov.id = "mini"; ov.className = "overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Challenge"); document.body.appendChild(ov); }
    const [zh, en] = TITLE[type];
    ov.innerHTML = `<div class="mg-card"><button class="codex-close" id="mg-x" aria-label="Close">✕</button><div class="mg-head"><b class="hz">${esc(zh)}</b><small>${esc(en)}</small></div><div class="mg-body" id="mg-body"></div><div class="mg-foot" id="mg-foot"></div></div>`;
    ov.classList.add("show");
    $("#mg-x").onclick = () => finish(false);
    return { body: $("#mg-body"), foot: $("#mg-foot") };
  }
  const prog = (i, n, mistakes) => `<span class="mg-prog">${i + 1} / ${n}${mistakes ? ` · ${mistakes} slip${mistakes > 1 ? "s" : ""}` : ""}</span>`;

  function run(step) {
    const type = step.type;
    return new Promise(async (resolve) => {
      let done = false;
      const finish = (ok) => { if (done) return; done = true; ov?.classList.remove("show"); resolve(!!ok); };
      const ui = shell(type, finish);
      try { await GAMES[type](step, ui, finish, () => done); } catch (e) { console.error(e); finish(false); }
    });
  }

  const GAMES = {
    async cloze(step, { body, foot }, finish, isDone) {
      let mistakes = 0;
      for (let i = 0; i < step.items.length && !isDone(); i++) {
        const it = step.items[i];
        body.innerHTML = `<p class="mg-en">${esc(it.en)}</p><p class="mg-zh hz" lang="zh-CN">${esc(it.zh).replace("__", `<span class="sc-hole"></span>`)}</p><div class="mg-opts">${shuffle(it.opts).map(o => `<button class="mg-opt btn-ghost hz" data-v="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
        foot.innerHTML = prog(i, step.items.length, mistakes);
        await new Promise(next => { body.querySelector(".mg-opts").onclick = async (e) => {
          const b = e.target.closest(".mg-opt"); if (!b || b.disabled) return;
          if (b.dataset.v === it.ans) { b.classList.add("ok"); body.querySelector(".sc-hole")?.replaceWith(Object.assign(document.createElement("span"), { className: "sc-fill", textContent: it.ans })); try { Sfx.quest(); } catch {} await sleep(800); next(); }
          else { b.classList.add("bad"); b.disabled = true; mistakes++; try { Sfx.fizzle(); } catch {} foot.innerHTML = prog(i, step.items.length, mistakes); }
        }; });
      }
      finish(true);
    },

    async exam(step, { body, foot }, finish, isDone) {
      let mistakes = 0;
      for (let i = 0; i < step.items.length && !isDone(); i++) {
        const it = step.items[i], want = it.words.join(""); let got = [];
        const draw = () => {
          const rest = shuffle0.filter(w => !got.includes(w.k));
          body.innerHTML = `<p class="mg-en">${esc(it.en)}</p><div class="mg-strip hz" lang="zh-CN">${got.length ? got.map(k => esc(pool.find(w => w.k === k).w)).join(" ") : `<span class="tt-empty">Tap the words in order</span>`}</div><div class="mg-opts">${rest.map(w => `<button class="mg-opt btn-ghost hz" data-k="${w.k}">${esc(w.w)}</button>`).join("")}</div><button class="btn-ghost small" id="mg-reset" type="button">Reset</button>`;
        };
        const pool = it.words.map((w, k) => ({ w, k })), shuffle0 = shuffle(pool);
        draw(); foot.innerHTML = prog(i, step.items.length, mistakes);
        await new Promise(next => { body.onclick = async (e) => {
          if (e.target.closest("#mg-reset")) { got = []; return draw(); }
          const b = e.target.closest(".mg-opt"); if (!b) return;
          got.push(+b.dataset.k); draw();
          if (got.length === pool.length) {
            const s = got.map(k => pool.find(w => w.k === k).w).join("");
            if (s === want) { body.querySelector(".mg-strip").classList.add("ok"); try { Sfx.quest(); } catch {} await sleep(900); next(); }
            else { body.querySelector(".mg-strip").classList.add("bad"); mistakes++; try { Sfx.fizzle(); } catch {} foot.innerHTML = prog(i, step.items.length, mistakes); await sleep(700); got = []; draw(); }
          }
        }; });
      }
      body.onclick = null; finish(true);
    },

    async listen(step, { body, foot }, finish, isDone) {
      let mistakes = 0; const allow = step.allow ?? 2;
      for (let i = 0; i < step.items.length && !isDone(); i++) {
        const it = step.items[i]; let hint = false;
        const draw = () => {
          body.innerHTML = `<p class="mg-en">Listen. Which word is it?</p><div class="mg-say"><button class="btn-primary" id="mg-play" type="button" aria-label="Play">🔊</button><button class="btn-ghost small" id="mg-hint" type="button">No sound? Show pinyin</button>${hint ? `<span class="mg-py">${esc(Lexicon.get(it.say)?.py || "")}</span>` : ""}</div><div class="mg-opts">${shuffle(it.opts).map(o => `<button class="mg-opt btn-ghost hz" data-v="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
        };
        draw(); foot.innerHTML = prog(i, step.items.length, mistakes); setTimeout(() => { try { UI.say(it.say); } catch {} }, 300);
        await new Promise(next => { body.onclick = async (e) => {
          if (e.target.closest("#mg-play")) { try { UI.say(it.say); } catch {} return; }
          if (e.target.closest("#mg-hint")) { hint = true; return draw(); }
          const b = e.target.closest(".mg-opt"); if (!b || b.disabled) return;
          if (b.dataset.v === it.say) { b.classList.add("ok"); try { Sfx.quest(); } catch {} await sleep(800); next(); }
          else { b.classList.add("bad"); b.disabled = true; mistakes++; try { Sfx.fizzle(); } catch {} foot.innerHTML = prog(i, step.items.length, mistakes); if (mistakes > allow) { body.innerHTML = `<p class="mg-en">Too many slips. Listen again and come back.</p>`; await sleep(1400); finish(false); } }
        }; });
      }
      body.onclick = null; if (!isDone()) finish(true);
    },

    async haggle(step, { body, foot }, finish, isDone) {
      let mistakes = 0; const allow = step.allow ?? 2;
      for (let i = 0; i < step.rounds.length && !isDone(); i++) {
        const r = step.rounds[i];
        body.innerHTML = `<div class="mg-bubble"><b class="hz" lang="zh-CN">${esc(r.npc[0])}</b><small>${esc(r.npc[1])}</small></div><div class="mg-opts col">${shuffle(r.opts).map((o, k) => `<button class="mg-opt btn-ghost" data-ok="${o.ok ? 1 : 0}"><b class="hz" lang="zh-CN">${esc(o.zh)}</b><small>${esc(o.en)}</small></button>`).join("")}</div>`;
        foot.innerHTML = prog(i, step.rounds.length, mistakes);
        await new Promise(next => { body.querySelector(".mg-opts").onclick = async (e) => {
          const b = e.target.closest(".mg-opt"); if (!b || b.disabled) return;
          if (b.dataset.ok === "1") { b.classList.add("ok"); try { Sfx.coin(); } catch {} await sleep(900); next(); }
          else { b.classList.add("bad"); b.disabled = true; mistakes++; try { Sfx.fizzle(); } catch {} foot.innerHTML = prog(i, step.rounds.length, mistakes); if (mistakes > allow) { body.innerHTML = `<p class="mg-en">He shakes his head. Think about the numbers and measure words, then try again.</p>`; await sleep(1600); finish(false); } }
        }; });
      }
      if (!isDone()) finish(true);
    },

    async grid(step, { body, foot }, finish, isDone, mode) {
      const N = 5, NUM = ["", "一", "两", "三", "四", "五"], EN = ["", "1", "2", "3", "4", "5"];
      const DZ = mode === "track" ? { up: "前", down: "后", left: "左", right: "右" } : { up: "上", down: "下", left: "左", right: "右" };
      const DE = { up: "up", down: "down", left: "left", right: "right" };
      const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      let slips = 0;
      for (let i = 0; i < step.routes.length && !isDone(); i++) {
        const route = step.routes[i]; let x = 0, y = 4; const path = [[x, y]];
        for (const [d, n] of route) for (let k = 0; k < n; k++) { x += D[d][0]; y += D[d][1]; path.push([x, y]); }
        const goal = [x, y]; let px = 0, py = 4;
        const zh = route.map(([d, n], k) => `${k ? "再" : "先"}往${DZ[d]}走${NUM[n]}步`).join("，") + "。", en = route.map(([d, n], k) => `${k ? "then" : "First"} go ${DE[d]} ${EN[n]} step${n > 1 ? "s" : ""}`).join(", ") + ".";
        const draw = () => {
          let cells = ""; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
            const here = c === px && r === py, isGoal = c === goal[0] && r === goal[1], onPath = mode === "track" && path.some(([a, b]) => a === c && b === r);
            cells += `<div class="mg-cell${here ? " me" : ""}${isGoal ? " goal" : ""}">${here ? "🧍" : isGoal ? (mode === "track" ? "🐾" : "🏮") : onPath ? "·" : ""}</div>`;
          }
          body.innerHTML = `<p class="mg-zh hz" lang="zh-CN">${esc(zh)}</p><p class="mg-en">${esc(en)}</p><div class="mg-grid">${cells}</div><div class="mg-pad"><button class="btn-ghost" data-d="up" aria-label="up">↑</button><button class="btn-ghost" data-d="left" aria-label="left">←</button><button class="btn-ghost" data-d="down" aria-label="down">↓</button><button class="btn-ghost" data-d="right" aria-label="right">→</button><button class="btn-ghost small" data-d="reset">Reset</button></div>`;
        };
        draw(); foot.innerHTML = prog(i, step.routes.length, slips);
        await new Promise(next => { body.onclick = async (e) => {
          const b = e.target.closest("[data-d]"); if (!b) return;
          if (b.dataset.d === "reset") { px = 0; py = 4; slips++; foot.innerHTML = prog(i, step.routes.length, slips); return draw(); }
          const [dx, dy] = D[b.dataset.d]; const nx = px + dx, ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) { try { Sfx.error(); } catch {} return; }
          px = nx; py = ny; try { Sfx.step?.(px); } catch {} draw();
          if (px === goal[0] && py === goal[1]) { body.querySelector(".mg-grid").classList.add("ok"); try { Sfx.quest(); } catch {} await sleep(900); next(); }
        }; });
      }
      body.onclick = null; finish(true);
    },
    navigate(step, ui, finish, isDone) { return GAMES.grid(step, ui, finish, isDone, "navigate"); },
    track(step, ui, finish, isDone) { return GAMES.grid(step, ui, finish, isDone, "track"); },

    async ritual(step, { body, foot }, finish, isDone) {
      let slips = 0;
      for (let i = 0; i < step.items.length && !isDone(); i++) {
        const it = step.items[i]; let next0 = 0; const cards = it.cards.map((c, k) => ({ ...c, k }));
        const order = shuffle(cards);
        const draw = () => {
          body.innerHTML = `<p class="mg-zh hz" lang="zh-CN">${esc(it.title[0])}</p><p class="mg-en">${esc(it.title[1])}</p><div class="mg-opts col">${order.map(c => `<button class="mg-opt btn-ghost${c.k < next0 ? " ok" : ""}" data-k="${c.k}" ${c.k < next0 ? "disabled" : ""}><b class="hz" lang="zh-CN">${esc(c.zh)}</b><small>${esc(c.en)}</small>${c.k < next0 ? `<i class="mg-n">${c.k + 1}</i>` : ""}</button>`).join("")}</div>`;
        };
        draw(); foot.innerHTML = prog(i, step.items.length, slips);
        await new Promise(next => { body.onclick = async (e) => {
          const b = e.target.closest(".mg-opt"); if (!b || b.disabled) return;
          if (+b.dataset.k === next0) { next0++; try { Sfx.note?.(next0 + 2); } catch {} draw(); if (next0 === cards.length) { await sleep(800); next(); } }
          else { b.classList.add("bad"); slips++; try { Sfx.fizzle(); } catch {} foot.innerHTML = prog(i, step.items.length, slips); setTimeout(() => b.classList.remove("bad"), 500); }
        }; });
      }
      body.onclick = null; finish(true);
    },
  };

  return { run, has: (t) => TYPES.includes(t), label: (t) => LABEL[t] || "▶ Play", TYPES };
})();
