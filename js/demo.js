// Demo mode: open the game with  ?demo=1  to play on a separate, pre-filled save.
// Your real progress is never touched (the demo save lives under its own storage key).
// Add  &fresh=1  to wipe the demo save and rebuild it, or  &fresh=1&blank=1  for an empty one.
(() => {
  if (!window.HF_DEMO) return;
  if (/[?&]fresh=1/.test(location.search)) { try { localStorage.removeItem(window.HF_SAVE_KEY); } catch {} Engine.load(); }
  const S = Engine.state;
  // &blank=1 keeps the demo save empty (for recording a fresh start)
  if (!/[?&]blank=1/.test(location.search) && Engine.all().length <= window.STARTERS.length + 1) {
    (async () => {
      // forge the first quests of the HSK track by following the game's own hint plans
      for (let n = 0; n < 40; n++) {
        const q = Engine.currentQuest(); if (!q) break;
        const steps = Engine.plan(q.target); if (!steps) { Engine.skipQuest(); continue; }
        for (const s of steps) {
          if (s.op === "split") Engine.split(s.c); else await Engine.fuse(s.a, s.b);
        }
      }
      S.adv.chapter = Math.max(S.adv.chapter, 2);   // open the HSK 2 quests and a second chapter
      S.adv.incense = Math.max(S.adv.incense || 0, 3); S.adv.credits = Math.max(S.adv.credits || 0, 2);
      Engine.refreshQuest?.(); Engine.save();
      UI.renderInventory(); UI.updateHud(); window.Graph?.sync(); window.Cards?.refresh(); window.World?.refresh();
    })();
  }
  const pill = document.createElement("div");
  pill.id = "demo-pill"; pill.textContent = "DEMO SAVE";
  pill.title = "You're playing on a separate demo save. Your real progress is untouched.";
  document.body.appendChild(pill);
})();
