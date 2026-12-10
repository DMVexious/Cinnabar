// Update check for the Android app. It only runs inside the app, only when the phone is online,
// and never blocks the game: offline, the app keeps working from the copy inside the APK.
// It compares the commit this APK was built from (build.json) with the newest build published on GitHub.
(() => {
  const isApp = () => !!window.Capacitor?.isNativePlatform?.();
  const LATEST_API = "https://api.github.com/repos/DMVexious/Cinnabar/releases/tags/commercial-apk";
  const APK_URL = "https://github.com/DMVexious/Cinnabar/releases/download/commercial-apk/cinnabar-debug.apk";
  const DISMISSED_KEY = "hf.update.dismissed";

  function showBanner(latest) {
    if (document.getElementById("update-banner")) return;
    const box = document.createElement("div");
    box.id = "update-banner";
    box.setAttribute("role", "status");
    box.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:200;padding:12px 14px;border-radius:10px;background:#15171f;color:#f4efe6;border:1px solid #3a3f4d;font:14px/1.4 system-ui,sans-serif;display:flex;gap:10px;align-items:center;justify-content:space-between;";
    const text = document.createElement("span");
    text.textContent = "A newer version of Cinnabar is available.";
    const btns = document.createElement("span");
    btns.style.cssText = "display:flex;gap:8px;flex-shrink:0;";
    const later = document.createElement("button");
    later.type = "button"; later.textContent = "Later";
    later.style.cssText = "background:none;border:1px solid #3a3f4d;color:inherit;border-radius:8px;padding:6px 10px;";
    later.onclick = () => { try { localStorage.setItem(DISMISSED_KEY, latest); } catch {} box.remove(); };
    const get = document.createElement("button");
    get.type = "button"; get.textContent = "Download";
    get.style.cssText = "background:#e8412f;border:0;color:#fff;border-radius:8px;padding:6px 10px;";
    get.onclick = () => window.open(APK_URL, "_system");
    btns.append(later, get);
    box.append(text, btns);
    document.body.appendChild(box);
  }

  async function check() {
    try {
      const mine = (await (await fetch("build.json", { cache: "no-store" })).json()).commit;
      if (!mine || mine === "dev") return;
      const r = await fetch(LATEST_API, { headers: { Accept: "application/vnd.github+json" } });
      if (!r.ok) return;
      const m = /commit ([0-9a-f]{40})/.exec((await r.json()).body || "");
      if (!m || m[1] === mine) return;
      let dismissed = null;
      try { dismissed = localStorage.getItem(DISMISSED_KEY); } catch {}
      if (dismissed === m[1]) return;
      showBanner(m[1]);
    } catch { /* offline or no answer: nothing to show */ }
  }

  window.CinnabarUpdate = { check };
  if (isApp()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(check, 4000));
    else setTimeout(check, 4000);
  }
})();
