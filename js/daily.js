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
    const won = await Boss.fight({ zh: "日", name: "每日挑战", en: "Daily challenge", level, rounds: 5, hearts: 3 });
    if (!won) return UI.toast("Not today's win. You can try again!", "gold");
    const day = Engine.touchStreak(), adv = Engine.state.adv;
    adv.daily = dayKey(); adv.incense += 2;
    const up = Engine.awardXp(60 + Math.min(day.count, 10) * 5);
    UI.toast(`🔥 Daily challenge won · day <b>${day.count}</b> in a row · +2 香`, "gold");
    if (up) UI.levelUp();
    try { Talk.renderHud(); UI.updateHud(); } catch {}
    sync();
  }
  function sync() {
    const bar = $(".menu-actions"); if (!bar) return;
    let b = $("#btn-daily");
    if (!b) { b = document.createElement("button"); b.id = "btn-daily"; b.className = "btn-ghost"; b.onclick = start; bar.insertBefore(b, $("#btn-hax") || $("#btn-close-menu")); }
    b.textContent = label();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sync); else sync();
  return { start, sync, get done() { return done(); } };
})();
