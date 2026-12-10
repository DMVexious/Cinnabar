// Pro: the paid tier, built but switched OFF (CONFIG.enabled = false), so the competition build behaves exactly as before.
// When it is on, the first CONFIG.freeChapters chapters stay free; the road to chapter 4 and the guide's "next chapter" ask for Pro.
// There is no payment provider wired yet: the Buy button is a placeholder (see notes/COMMERCIAL.md step 4). Until then Pro can be
// unlocked with a test code or by HAX mode, so the whole flow can be tried. The code check is a client-side hash, a deterrent only.
window.Pro = (() => {
  const CONFIG = { enabled: false, freeChapters: 3, buyReady: false, price: "$29 once (test price)" };
  const CODE_HASH = "pp4o1r7wkm", K = "cinnabar.pro";
  const get = () => { try { return localStorage.getItem(K) === "1"; } catch { return false; } };
  const put = (v) => { try { v ? localStorage.setItem(K, "1") : localStorage.removeItem(K); } catch {} };
  let unlocked = get();
  const $ = (s) => document.querySelector(s);
  const isPro = () => unlocked || !!window.Hax?.unlocked;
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
    const nextCh = CONFIG.freeChapters + 1;
    p.innerHTML = `<div class="hax-card pro-card">
      <button class="codex-close" id="pro-close" aria-label="Close">✕</button>
      <h3>字炉 CINNABAR <small>Pro</small></h3>
      ${why ? `<p class="hax-note">${why}</p>` : ""}
      <div class="pro-cols">
        <div><h4>Free</h4><ul><li>The forge: fuse and split</li><li>Chapters 1 to ${CONFIG.freeChapters} (HSK 1)</li><li>Flashcards, sentences, grammar tips</li><li>Works offline</li></ul></div>
        <div><h4>Pro</h4><ul><li>Chapters ${nextCh} to 9 (HSK 2 and 3)</li><li>Six more worlds, errands and bosses</li><li>The Great Forge finale</li><li>Every future world and update</li></ul></div>
      </div>
      <div class="hax-grid">
        <button class="btn-primary" id="pro-buy" ${CONFIG.buyReady ? "" : "disabled"}>${CONFIG.buyReady ? `Get Pro · ${CONFIG.price}` : "Buying is not open yet"}</button>
        <button class="btn-ghost" id="pro-later">Not now</button>
      </div>
      <div class="hax-ask pro-ask"><input type="password" id="pro-code" placeholder="have a Pro code?" autocomplete="off" aria-label="Pro code"><button class="btn-ghost" id="pro-go">Unlock</button></div>
      <p class="hax-log" id="pro-log"></p></div>`;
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
