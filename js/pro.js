// Pro unlock scaffold for the commercial version. OFF by default, so the free game and the competition build are unchanged.
// To launch Pro: set Pro.enabled = true, call Pro.grant() after a verified purchase (Play Billing / RevenueCat), and gate features with Pro.allows(name).
window.Pro = (() => {
  const KEY = "cinnabar.pro";
  const FREE_HSK = 2;                       // free tier covers HSK 1-2
  const PRO_FEATURES = new Set(["hsk3plus", "journey_all", "ai_tutor", "export"]);
  const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
  const api = {
    enabled: false,                          // master switch: while false, everything is allowed
    get owned() { return read(); },
    grant() { try { localStorage.setItem(KEY, "1"); } catch {} },
    revoke() { try { localStorage.removeItem(KEY); } catch {} },
    allows(feature) { return !api.enabled || read() || !PRO_FEATURES.has(feature); },
    hskAllowed(level) { return !api.enabled || read() || !level || level <= FREE_HSK; }
  };
  return api;
})();
