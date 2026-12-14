// Test helper (not part of the game): plays a duel by itself so every fighter's rules can be checked in a browser.
// In the page console on a demo save:  await (await fetch("tests/duel-solver.js")).text().then(eval);
//   Boss.fight({ boss: "stonebeast", level: 1, rounds: 5, hearts: 3 });
//   const r = await window.__solve((chips, moves) => "punch");   // returns the move id to use; chips = the foe's status chips text
//   -> { result: "You did it!" | "Not quite, try again", turns }       window.__log lists each turn.
window.__solve = async (pickMove) => {
  const gl = (w) => { const g = Lexicon.get(w)?.g || ""; let o = "", d = 0; for (const c of g) { if (c === "(") d++; else if (c === ")") d = Math.max(0, d - 1); else if (!d) o += c; } return o.split(/[;,]/).map(x => x.trim()).find(Boolean) || g.replace(/[()]/g, ""); };
  const $ = (s) => document.querySelector(s), sleep = (ms) => new Promise(r => setTimeout(r, ms));
  let turns = 0; const t0 = Date.now(); window.__log = [];
  while (Date.now() - t0 < 200000) {
    await sleep(160);
    if ($(".bt-result")) return { result: $(".bt-result h3").textContent, turns };
    const go = $("#bt-go"); if (go) { go.click(); continue; }
    const mv = [...document.querySelectorAll(".bt-mv:not(:disabled)")];
    if (mv.length) { const chips = $("#bt-chips").textContent, id = pickMove(chips, mv.map(b => b.dataset.m)), b = mv.find(x => x.dataset.m === id) || mv[0]; __log.push(chips + " -> " + b.dataset.m); b.click(); turns++; await sleep(300); continue; }
    const qs = [...document.querySelectorAll(".bt-move:not(:disabled)")];
    if (qs.length && !qs[0].classList.contains("right") && !qs[0].classList.contains("wrong")) {
      const prompt = $("#bt-text"), mean = prompt.querySelector(".bq-mean"), hz = prompt.querySelector(".bq-hz"); let ans = null;
      if (mean) ans = qs.find(b => gl(b.querySelector(".hz")?.textContent || "") === mean.textContent);
      else if (hz) ans = qs.find(b => b.textContent.replace(/^\d/, "").trim() === gl(hz.textContent));
      else { prompt.querySelector("#bq-hint")?.click(); await sleep(120); const py = prompt.querySelector("#bq-pyhint")?.textContent.trim(); if (py) ans = qs.find(b => (Lexicon.get(b.querySelector(".hz")?.textContent || "")?.py || "") === py); }
      (ans || qs[0]).click(); await sleep(250);
    }
  }
  return { result: "TIMEOUT", turns };
};
