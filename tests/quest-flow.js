// Test helper (not part of the game): plays quests through the real Talk UI so the whole story path can be checked in a browser.
// On a demo save:  await (await fetch("tests/duel-solver.js")).text().then(eval); await (await fetch("tests/quest-flow.js")).text().then(eval);
//   const r = await window.__playQuest("scholar1");      // -> { quest, steps: [...], done, scenes }
// Mini-games are answered from the step data, duels use the intended tactic per fighter, scenes are skipped (choices pick option 0).
window.__TACTICS = {
  stonebeast: (c) => { const a = +(c.match(/Armour ×(\d)/) || [0, 0])[1], w = /Weak point lit/.test(c); return a > 0 ? "punch" : !w ? "ink" : "punch"; },
  firedragon: (c) => ((c.match(/■/g) || []).length >= 2 ? "poem" : "punch"),
  scribe: () => "poem", cloudlion: () => "poem",
  fox: (c) => (/Hidden/.test(c) ? "taunt" : "punch"),
  riverdragon: () => "rock",
  frostbeast: (c) => ((+(c.match(/shell ×(\d)/) || [0, 0])[1]) > 0 ? "fireball" : "punch"),
  teacher: () => "compliment", merchant: () => "gift", bull: (c) => (/Puffed/.test(c) ? "taunt" : "compliment"), madam: () => "poem",
};
window.__drive = async (step, attach = false) => {   // attach: the quest dialogue already opened the game, just play it
  const sleep = (ms) => new Promise(r => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  let finished = null; if (attach) { (async () => { while ($("#mini.show")) await sleep(120); finished = true; })(); } else Steps.run(step).then(v => finished = v);
  await sleep(400);
  const t = step.type, n = (step.items || step.rounds || step.routes).length, t0 = Date.now();
  for (let u = 0; u < n && finished === null && Date.now() - t0 < 90000; u++) {
    if (t === "cloze") $$(".mg-opt").find(b => b.dataset.v === step.items[u].ans)?.click();
    else if (t === "exam") for (const w of step.items[u].words) { await sleep(120); $$(".mg-opt").find(b => b.textContent === w)?.click(); }
    else if (t === "listen") $$(".mg-opt").find(b => b.dataset.v === step.items[u].say)?.click();
    else if (t === "haggle") $('.mg-opt[data-ok="1"]')?.click();
    else if (t === "navigate" || t === "track") for (const [d, k] of step.routes[u]) for (let i = 0; i < k; i++) { await sleep(120); $('[data-d="' + d + '"]')?.click(); }
    else if (t === "ritual") for (let k = 0; k < step.items[u].cards.length; k++) { await sleep(120); $('.mg-opt[data-k="' + k + '"]')?.click(); }
    await sleep(1300);
  }
  const t1 = Date.now(); while (finished === null && Date.now() - t1 < 4000) await sleep(100);
  return finished;
};
window.__playQuest = async (qid) => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms)), $ = (s) => document.querySelector(s);
  const until = async (fn, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(150); } return null; };
  const skipScenes = async () => { for (let i = 0; i < 80; i++) { if (!$("#scene.show")) break; if ($(".sc-opt")) { $(".sc-opt").click(); await sleep(500); continue; } $("#sc-skip").click(); await sleep(450); } };
  const q = QUESTS[qid], a = Engine.state.adv, out = { quest: qid, steps: [], done: false };
  a.chapter = Math.max(a.chapter, q.chapter || 1); for (const r of q.requires || []) a.quests[r] = { started: true, step: 9, done: true };
  a.quests[qid] = { started: false, step: 0, done: false };
  document.querySelector("#talk")?.classList.contains("show") && Talk.close(); await sleep(300);
  Talk.open(NPCS.find(n => n.id === q.npc));
  (await until(() => $(`#talk-opts [data-act="start:${qid}"]`)))?.click();
  for (let guard = 0; guard < 12 && !a.quests[qid].done; guard++) {
    await skipScenes(); await sleep(600);
    const s = a.quests[qid].step, st = q.steps[s]; if (!st) break;
    out.steps.push(st.type + (st.boss ? ":" + st.boss : ""));
    if (st.type === "scene") { (await until(() => $(`#talk-opts [data-act="read:${qid}"]`)))?.click(); await skipScenes(); continue; }
    if (Steps.has(st.type)) { const b = await until(() => $(`#talk-opts [data-act="play:${qid}"]`)); b?.click(); const ok = await until(() => $("#mini.show"), 4000) && await __drive(st, true); out.steps.push("  mini-game closed: " + ok); await sleep(1200); continue; }
    if (st.type === "boss") {
      (await until(() => $(`#talk-opts [data-act="boss:${qid}"]`)))?.click(); await skipScenes();
      await until(() => $("#boss.show"), 12000); const r = await __solve(__TACTICS[st.boss] || (() => "punch")); out.steps.push("  duel: " + r.result + " in " + r.turns);
      $("#boss-done")?.click(); await sleep(900); await skipScenes(); await sleep(1500); continue;
    }
    out.steps.push("  (step type " + st.type + " not driven)"); break;
  }
  out.done = !!a.quests[qid].done; out.scenes = Object.keys(a.scenes || {}).length;
  Talk.close(); return out;
};
