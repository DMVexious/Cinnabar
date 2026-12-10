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
  // ---------- presenter panel (demo save only): jump to the parts of the game worth showing, one click each ----------
  // Toggle it with the 🎬 button (bottom left) or the ` key. It never fakes AI output: the AI step still needs Ollama.
  const $ = (s) => document.querySelector(s);
  const tab = (v) => document.querySelector(`.view-btn[data-view="${v}"]`)?.click();
  const go = (zone) => {   // leave Journey first (it saves its own position on the way out), then set the zone and come back
    tab("forge");
    setTimeout(() => { const a = S.adv; a.zone = zone; a.x = null; a.y = null; a.gates.forest = a.gates.mountain = true; Engine.save(); tab("adv"); }, 120);
  };
  const boss = (cfg) => { $("#demo-panel").classList.remove("open"); return Boss.fight(cfg); };
  const ACTIONS = [
    ["Duel: Iron Bull (fragile ego)", () => boss({ boss: "bull", title: "Demo duel", level: 3, rounds: 4, hearts: 3 })],
    ["Duel: Madam Liu (seduce her)", () => boss({ boss: "madam", level: 3, rounds: 4, hearts: 3 })],
    ["Duel: Boss Qian (bribe him)", () => boss({ boss: "merchant", level: 3, rounds: 4, hearts: 3 })],
    ["Duel: Teacher Wang (timed)", () => boss({ boss: "teacher", level: 3, rounds: 4, hearts: 3 })],
    ["Duel: Stone Beast (armour, weak point)", () => boss({ boss: "stonebeast", level: 1, rounds: 5, hearts: 3 })],
    ["Duel: Fire Dragon (heat, breath)", () => boss({ boss: "firedragon", level: 1, rounds: 7, hearts: 3 })],
    ["Duel: The Blank Scribe (2 phases)", () => boss({ boss: "scribe", level: 3, rounds: 9, hearts: 4 })],
    ["Duel: Cloud Lion (calm it)", () => boss({ boss: "cloudlion", level: 3, rounds: 5, hearts: 3 })],
    ["Duel: Night Fox (lure, strike)", () => boss({ boss: "fox", level: 3, rounds: 6, hearts: 3 })],
    ["Duel: River Dragon (tide)", () => boss({ boss: "riverdragon", level: 3, rounds: 6, hearts: 3 })],
    ["Duel: Frost Beast (fire melts)", () => boss({ boss: "frostbeast", level: 3, rounds: 7, hearts: 3 })],
    ["Scenes: replay list", () => { $("#demo-panel").classList.remove("open"); Scene.gallery(); }],
    ["Review boss (your missed words)", () => {
      for (const w of Engine.all().filter(w => window.HSK_LEVEL[w]).slice(0, 8)) if (!(Engine.cardOf(w)?.wrong > 0)) Engine.review(w, 0);
      S.adv.review = null; $("#demo-panel").classList.remove("open"); return Daily.review();
    }],
    ["Daily challenge (again)", () => { S.adv.daily = null; return Daily.start(); }],
    ["Forge: make 明 new again (日 + 月)", () => { delete S.discovered["明"]; Engine.save(); UI.renderInventory(); UI.updateHud(); tab("forge"); UI.toast("明 reset. Drag 日 onto 月.", "gold"); }],
    ["Journey: village", () => go("village")],
    ["Journey: forest", () => go("forest")],
    ["Journey: night market", () => go("market")],
    ["Open the guardrail tests", () => window.open("tests/guardrail.html", "_blank")],
    ["Reset the demo save", () => { location.search = "?demo=1&fresh=1"; }],
  ];
  const panel = document.createElement("div"); panel.id = "demo-panel";
  panel.innerHTML = '<button id="demo-toggle" aria-label="Presenter panel">🎬</button><div id="demo-list" role="menu"></div>';
  document.body.appendChild(panel);
  ACTIONS.forEach(([label, fn]) => {
    const b = document.createElement("button"); b.textContent = label; b.onclick = async () => { try { await fn(); } catch (e) { UI.toast("Demo action failed: " + e.message, "red"); } };
    $("#demo-list").appendChild(b);
  });
  const toggle = () => panel.classList.toggle("open");
  $("#demo-toggle").onclick = toggle;
  document.addEventListener("keydown", (e) => { if (e.key === "`" && !/input|textarea/i.test(e.target.tagName)) toggle(); });
})();
