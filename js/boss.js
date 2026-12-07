// Boss battles: a quiz duel. Each right answer hits the boss, each wrong answer costs a heart.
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

  // words for the fight: the ones the player owns first, topped up from the HSK list so a fresh save still gets a fair fight
  function pool(level) {
    const all = Object.keys(window.HSK_LEVEL).filter(w => window.HSK_LEVEL[w] <= level && usable(w));
    const own = shuffle(all.filter(w => Engine.has(w)));
    return { own, all, picks: [...own.slice(0, 12), ...shuffle(all.filter(w => !Engine.has(w))).slice(0, 12)] };
  }

  function makeQuestion(target, p) {
    const kinds = window.speechSynthesis ? ["meaning", "hanzi", "listen"] : ["meaning", "hanzi"], kind = kinds[Math.floor(Math.random() * kinds.length)];
    const others = shuffle(p.all.filter(w => w !== target && gloss(w) !== gloss(target))).slice(0, 3);
    if (kind === "hanzi") {   // show the hanzi, pick the meaning
      return { kind, prompt: `<span class="bq-hz hz" lang="zh-CN">${esc(target)}</span><span class="bq-py">${esc(Lexicon.get(target).py)}</span><span class="bq-ask">What does it mean?</span>`,
        options: shuffle([target, ...others]).map(w => ({ key: w, label: esc(gloss(w)) })), answer: target };
    }
    if (kind === "listen") {  // hear it, pick the hanzi
      return { kind, say: target, prompt: `<button class="bq-say" id="bq-say" aria-label="Play the word">🔊</button><span class="bq-ask">Listen. Which word is it?</span><button class="bq-hint" id="bq-hint">No sound? Show the pinyin</button><span class="bq-py" id="bq-pyhint" hidden>${esc(Lexicon.get(target).py)}</span>`,
        options: shuffle([target, ...others]).map(w => ({ key: w, label: `<span class="hz" lang="zh-CN">${esc(w)}</span>` })), answer: target };
    }
    return { kind, prompt: `<span class="bq-mean">${esc(gloss(target))}</span><span class="bq-ask">Which word means this?</span>`,   // meaning -> hanzi
      options: shuffle([target, ...others]).map(w => ({ key: w, label: `<span class="hz" lang="zh-CN">${esc(w)}</span>` })), answer: target };
  }

  function fight(cfg) {
    const { zh = "兽", name = "Boss", en = "", level = 1, rounds = 5, hearts = 3 } = cfg;
    return new Promise((resolve) => {
      const p = pool(level);
      if (cfg.words) p.picks = [...shuffle(cfg.words.filter(usable)), ...p.picks.filter(w => !cfg.words.includes(w))];   // review fights: the words you missed come first
      const targets = shuffle(p.picks).slice(0, rounds + hearts);   // spare questions: each miss uses one up
      if (targets.length < rounds) { resolve(false); return; }
      let hp = rounds, mine = hearts, i = 0, locked = false, timer = 0, over = false;
      let ov = $("#boss");
      if (!ov) { ov = document.createElement("div"); ov.id = "boss"; ov.className = "overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Boss battle"); document.body.appendChild(ov); }
      const hearts$ = () => "♥".repeat(mine) + `<span class="gone">${"♥".repeat(hearts - mine)}</span>`;
      const bar = () => `<div class="boss-bar"><i style="width:${Math.max(0, hp) / rounds * 100}%"></i></div>`;
      // the number keys pick an answer, Esc runs away; every exit stops the pending timer and the key listener
      const onKey = (e) => {
        if (e.key === "Escape") return finish(false);
        if (/^[1-4]$/.test(e.key) && !locked) ov.querySelectorAll(".boss-opt")[+e.key - 1]?.click();
      };
      const finish = (won) => { over = true; clearTimeout(timer); document.removeEventListener("keydown", onKey); ov.classList.remove("show"); ov.onclick = null; resolve(won); };
      function render(msg = "") {
        const q = makeQuestion(targets[i], p);
        ov.innerHTML = `<div class="boss-card">
          <button class="codex-close" id="boss-flee" aria-label="Run away">✕</button>
          <div class="boss-top"><div class="boss-glyph hz" id="boss-glyph" lang="zh-CN">${esc(zh)}</div>
            <div class="boss-info"><div class="boss-name">${esc(name)} <small>${esc(en)}</small></div>${bar()}
            <div class="boss-me">You <span class="boss-hearts">${hearts$()}</span><span class="boss-round">hits needed: ${hp}</span></div></div></div>
          <div class="boss-q">${q.prompt}</div>
          <div class="boss-opts">${q.options.map((o, k) => `<button class="boss-opt" data-k="${esc(o.key)}"><kbd>${k + 1}</kbd>${o.label}</button>`).join("")}</div>
          <div class="boss-msg" id="boss-msg">${msg}</div></div>`;
        locked = false;
        if (q.say) { setTimeout(() => !over && UI.say(q.say), 250); const b = $("#bq-say"); if (b) b.onclick = () => UI.say(q.say); const h = $("#bq-hint"); if (h) h.onclick = () => { $("#bq-pyhint").hidden = false; h.hidden = true; }; }
        ov.onclick = (e) => {
          if (e.target.closest("#boss-flee")) return finish(false);
          const b = e.target.closest(".boss-opt"); if (!b || locked) return;
          locked = true;
          const right = b.dataset.k === q.answer;
          ov.querySelectorAll(".boss-opt").forEach(x => { x.disabled = true; if (x.dataset.k === q.answer) x.classList.add("right"); });
          if (right) { hp--; b.classList.add("right"); $("#boss-glyph").classList.add("hit"); try { Sfx.quest(); } catch {} }
          else { mine--; b.classList.add("wrong"); try { Sfx.fizzle(); } catch {} }
          const w = targets[i];
          $("#boss-msg").innerHTML = right ? `✓ <b class="hz">${esc(w)}</b> ${esc(Lexicon.get(w).py)}: ${esc(gloss(w))}` : `✗ It was <b class="hz">${esc(w)}</b> ${esc(Lexicon.get(w).py)}: ${esc(gloss(w))}`;
          timer = setTimeout(() => {
            if (over) return;
            i++;
            if (hp <= 0) return end(true);
            if (mine <= 0 || i >= targets.length) return end(false);
            render();
          }, 1500);
        };
      }
      function end(won) {
        ov.innerHTML = `<div class="boss-card boss-end">
          <div class="boss-glyph hz ${won ? "dead" : ""}" lang="zh-CN">${esc(zh)}</div>
          <h3>${won ? "Victory!" : "Defeated"}</h3>
          <p>${won ? `${esc(name)} falls. You kept ${mine} of ${hearts} hearts.` : `${esc(name)} is still standing. Review your words and try again.`}</p>
          <button class="btn-primary" id="boss-done">${won ? "Continue" : "Back"}</button></div>`;
        ov.onclick = (e) => { if (e.target.id === "boss-done") finish(won); };
        try { won ? Sfx.levelUp() : Sfx.fizzle(); } catch {}
      }
      document.addEventListener("keydown", onKey);
      ov.classList.add("show");
      render();
    });
  }
  return { fight };
})();
