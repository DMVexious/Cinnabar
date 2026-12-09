// Daily challenge: one short boss quiz a day. Winning it pays XP and incense once per calendar day and keeps the daily streak going.
// Menu (☰) -> "Daily challenge". It reuses the boss-battle quiz at the player's own level, so it needs no new content.
window.Daily = (() => {
  const $ = (s) => document.querySelector(s);
  const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const done = () => Engine.state.adv.daily === dayKey();
  const label = () => done() ? "✓ Daily challenge done" : "⚔ Daily challenge";

  async function start() {
    if (done()) return UI.toast("✓ You already won today's challenge. Come back tomorrow!", "gold");
    $("#btn-close-menu")?.click();
    const level = Math.min(Math.max(Engine.levelCap(), 1), 3);
    const won = await Boss.fight({ npc: window.NPCS[new Date().getDate() % window.NPCS.length], title: "Daily challenge", level, rounds: 5, hearts: 3 });
    if (!won) return UI.toast("Not today's win. You can try again!", "gold");
    const day = Engine.touchStreak(), adv = Engine.state.adv;
    adv.daily = dayKey(); adv.incense += 2;
    const up = Engine.awardXp(60 + Math.min(day.count, 10) * 5);
    UI.toast(`🔥 Daily challenge won · day <b>${day.count}</b> in a row · +2 香`, "gold");
    if (up) UI.levelUp();
    try { Talk.renderHud(); UI.updateHud(); } catch {}
    sync();
  }
  // Review boss: a fight made of the words you got wrong on flashcards. Pays XP once a day.
  const missed = () => Engine.all().filter(w => { const c = Engine.cardOf(w); return c && c.wrong > 0 && c.box <= 2; })
    .sort((x, y) => Engine.cardOf(y).wrong - Engine.cardOf(x).wrong).slice(0, 12);
  async function review() {
    const words = missed();
    if (words.length < 5) return UI.toast("Miss a few flashcards first. The review boss is built from the words you got wrong.", "gold");
    $("#btn-close-menu")?.click();
    const won = await Boss.fight({ npc: window.NPCS.find(n => n.id === "teacher"), title: "Review: your tricky words", level: 6, rounds: 5, hearts: 3, words });
    if (!won) return UI.toast("Not this time. Those words are still waiting for you.", "gold");
    const adv = Engine.state.adv;
    if (adv.review === dayKey()) return UI.toast("✓ Review boss beaten (today's reward already paid)", "gold");
    adv.review = dayKey();
    if (Engine.awardXp(40)) UI.levelUp();
    UI.toast("✓ Review boss beaten · +40 XP", "gold");
    try { Talk.renderHud(); UI.updateHud(); } catch {}
  }
  function sync() {
    const bar = $(".menu-actions"); if (!bar) return;
    let b = $("#btn-daily");
    if (!b) { b = document.createElement("button"); b.id = "btn-daily"; b.className = "btn-ghost"; b.onclick = start; bar.insertBefore(b, $("#btn-hax") || $("#btn-close-menu")); }
    b.textContent = label();
    let r = $("#btn-review");
    if (!r) { r = document.createElement("button"); r.id = "btn-review"; r.className = "btn-ghost"; r.onclick = review; bar.insertBefore(r, b.nextSibling); }
    r.textContent = "🔁 Review boss";
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sync); else sync();
  return { start, review, missed, sync, get done() { return done(); } };
})();
