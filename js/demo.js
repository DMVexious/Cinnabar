// Demo mode: open the game with  ?demo=1  to play on a separate, pre-filled save.
// Your real progress is never touched (the demo save lives under its own storage key).
// Add  &fresh=1  to wipe the demo save and rebuild it, or  &fresh=1&blank=1  for an empty one.
(() => {
  if (!window.HF_DEMO) return;
  if (/[?&]fresh=1/.test(location.search)) { try { localStorage.removeItem(window.HF_SAVE_KEY); } catch {} Engine.load(); }
  const S = Engine.state;
  // a demo save starts fresh (tutorial included); add &prefill=1 for a save with the first quests already done
  if (/[?&]prefill=1/.test(location.search) && Engine.all().length <= window.STARTERS.length + 1) {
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
  const scene = (id) => { $("#demo-panel").classList.remove("open"); return Scene.play(id, { replay: true }); };
  // Presenter order: the list below is the running order of the 4-minute demo.
  const ACTIONS = [
    ["1. Opening cutscene: the village is fading", () => scene("prologue_world")],
    ["2. Forge: make 明 new again (日 + 月)", () => { Engine.grantRoots(["日", "月"], "DEMO", 0); delete S.discovered["明"]; Engine.save(); UI.renderInventory(); UI.updateHud(); tab("forge"); UI.toast("明 reset. Drag 日 onto 月.", "gold"); }],
    ["3. Map: village", () => go("village")],
    ["4. Map: forest", () => go("forest")],
    ["5. Map: volcano", () => go("volcano")],
    ["6. Map: night market", () => go("market")],
    ["7. Cutscene: the shadow appears", () => scene("ch1_shadow")],
    ["8. Duel: Stone Beast", () => boss({ boss: "stonebeast", level: 1, rounds: 5, hearts: 3 })],
    ["9. Duel: The Blank Scribe (finale)", () => boss({ boss: "scribe", level: 3, rounds: 9, hearts: 4 })],
    ["10. Ending cutscene: give him 有", () => scene("ending_restore")],
    ["Admin: GOD MODE on/off (every word, any gate, bright map)", () => { const on = !window.HF_GOD; window.HF_GOD = window.HF_BRIGHT = on; if (on) Hax.actions.words(); World.refresh?.(); UI.toast(on ? "God mode ON: every word, every gate, full brightness" : "God mode off", "gold"); }],
    ["Admin: map, academy", () => go("academy")],
    ["Admin: map, cloud steps", () => go("temple")],
    ["Admin: map, river city", () => go("city")],
    ["Admin: map, mountain temple", () => go("shrine")],
    ["Admin: map, great forge", () => go("forgehall")],
    ["Admin: open all gates (forest, mountain)", () => { S.adv.gates.forest = S.adv.gates.mountain = true; Engine.save(); World.refresh?.(); UI.toast("Gates open. Switch to Journey (reload if a wall is still there).", "gold"); }],
    ["Admin: next chapter (+ its roots)", () => { const n = Math.min((S.adv.chapter || 0) + 1, window.CHAPTERS.length), c = window.CHAPTERS[n - 1]; Engine.grantRoots([...c.roots], "DEMO", n); S.adv.chapter = n; Engine.refreshQuest?.(); Engine.save(); UI.renderInventory(); UI.updateHud(); UI.toast(`Chapter ${n} opened`, "gold"); }],
    ["Admin: +20 words of this level", () => { const cap = Math.max(1, S.adv.chapter || 1); const lv = window.CHAPTERS[Math.min(cap, window.CHAPTERS.length) - 1]?.hsk || 1; const have = new Set(Engine.all()); const list = Object.keys(window.HSK_LEVEL).filter(w => window.HSK_LEVEL[w] <= lv && Lexicon.has(w) && !have.has(w)).slice(0, 20); Engine.grantRoots(list, "DEMO", 0); for (const w of list) if (S.discovered[w]) S.discovered[w].type = "GIFT"; Engine.save(); UI.renderInventory(); UI.updateHud(); UI.toast(`+${list.length} words`, "gold"); }],
    ["Backup: guardrail tests (AI can't invent words)", () => window.open("tests/guardrail.html", "_blank")],
    ["Backup: all cutscenes", () => { $("#demo-panel").classList.remove("open"); Scene.gallery(); }],
    ["Reset the demo save", () => { location.search = "?demo=1&fresh=1"; }],
  ];
  const panel = document.createElement("div"); panel.id = "demo-panel";
  panel.innerHTML = '<button id="demo-toggle" aria-label="Presenter panel">🎬</button><div id="demo-list" role="menu"></div>';
  document.body.appendChild(panel);
  $("#demo-list").innerHTML = '<div class="demo-head"><span>Presenter panel</span><button id="demo-close" aria-label="Close the presenter panel">Close (Esc)</button></div>';
  ACTIONS.forEach(([label, fn]) => {
    const b = document.createElement("button"); b.textContent = label; if (/^(Admin|Backup|Reset)/.test(label)) b.className = "demo-admin";
    b.onclick = async () => { panel.classList.remove("open"); try { await fn(); } catch (e) { UI.toast("Demo action failed: " + e.message, "red"); } };
    $("#demo-list").appendChild(b);
  });
  const toggle = () => panel.classList.toggle("open");
  $("#demo-toggle").onclick = toggle; $("#demo-close").onclick = () => panel.classList.remove("open");
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && panel.classList.contains("open")) { e.stopPropagation(); panel.classList.remove("open"); } }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "`" && !/input|textarea/i.test(e.target.tagName)) toggle(); });
})();
