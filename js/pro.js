// Free demo gate: ON. Story chapters 1 to CONFIG.freeChapters (HSK 1) are free; the road to chapter 4 and the guide's "next chapter" show
// the end-of-demo card. Only story progress is gated (Pro.blocked in talk.js and world.js): the forge, codex, cards, sentences and
// constellation stay open at every HSK level. No payment code: buyReady stays false until a provider is wired (notes/COMMERCIAL.md step 4).
// "Pro" can still be unlocked with a code (cinnabar.pro), by HAX mode, or by ?demo=1. The code check is a client-side hash, a deterrent only.
window.Pro = (() => {
  const CONFIG = { enabled: true, freeChapters: 3, buyReady: false, price: "$29 once (test price)" };
  const CODE_HASH = "pp4o1r7wkm", K = "cinnabar.pro";
  const get = () => { try { return localStorage.getItem(K) === "1"; } catch { return false; } };
  const put = (v) => { try { v ? localStorage.setItem(K, "1") : localStorage.removeItem(K); } catch {} };
  let unlocked = get();
  const $ = (s) => document.querySelector(s);
  const isPro = () => unlocked || !!window.Hax?.unlocked || !!window.HF_DEMO;   // ?demo=1 unlocks everything
  /** Is chapter n behind the paywall for this player? */
  const blocked = (n) => CONFIG.enabled && !isPro() && n > CONFIG.freeChapters;

  function show(why = "") {
    let p = $("#pro");
    if (!p) {
      p = document.createElement("div");
      p.id = "pro"; p.className = "overlay"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Cinnabar Pro");
      document.body.appendChild(p);
      p.addEventListener("click", (e) => {
        if (e.target === p || e.target.id === "pro-close" || e.target.id === "pro-later") return p.classList.remove("show");
        if (e.target.id === "pro-buy") return window.Pro.onBuy?.();
        if (e.target.id === "pro-go") return tryCode();
      });
      p.addEventListener("keydown", (e) => { if (e.target.id === "pro-code" && e.key === "Enter") { e.preventDefault(); tryCode(); } e.stopPropagation(); });
    }
    p.innerHTML = `<div class="hax-card pro-card">
      <button class="codex-close" id="pro-close" aria-label="Close">✕</button>
      <h3>That's the end of the free demo</h3>
      <p class="hax-note">${why ? why + " " : ""}You have finished chapters 1 to ${CONFIG.freeChapters}. Nice work!</p>
      <div class="pro-cols">
        <div><h4>Still open for you</h4><ul><li>The forge: fuse and split any character</li><li>Codex, flashcards, sentences</li><li>Every HSK level, works offline</li></ul></div>
        <div><h4>In the full game</h4><ul><li>Chapters ${CONFIG.freeChapters + 1} to 9 (HSK 2 and 3)</li><li>Six more worlds, errands and boss duels</li><li>The Great Forge finale</li></ul></div>
      </div>
      <p class="pro-soon">Full version coming soon</p>
      ${CONFIG.buyReady ? `<button class="btn-primary" id="pro-buy">Get the full game · ${CONFIG.price}</button>` : ""}
      <button class="btn-primary" id="pro-later">Keep playing</button>
      <details><summary>Have an unlock code?</summary>
        <div class="hax-ask pro-ask"><input type="password" id="pro-code" placeholder="code" autocomplete="off" aria-label="Unlock code"><button class="btn-ghost" id="pro-go">Unlock</button></div>
        <p class="hax-log" id="pro-log"></p></details></div>`;
    p.classList.add("show");
  }
  function tryCode() {
    const v = $("#pro-code").value.trim();
    if (window.Hax && window.Hax.hash(v) === CODE_HASH) {
      unlocked = true; put(true); $("#pro").classList.remove("show");
      try { UI.toast("⭐ <b>Pro unlocked.</b> Thank you!", "gold"); } catch {}
    } else { $("#pro-log").textContent = "That code does not work."; $("#pro-code").value = ""; }
  }
  return { CONFIG, blocked, show, get isPro() { return isPro(); }, onBuy: null,
    /** test helper: turn Pro off again */ _reset() { unlocked = false; put(false); } };
})();
