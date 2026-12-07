// Touch support: long-press opens the codex, an on-screen joystick walks the Journey.
// Everything here is additive: mouse and keyboard behave exactly as before.
(() => {
  const $ = (s) => document.querySelector(s);
  const native = !!window.Capacitor?.isNativePlatform?.();
  const coarse = native || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    !!(window.matchMedia && matchMedia("(pointer: coarse)").matches) || navigator.maxTouchPoints > 0 && !matchMedia("(pointer: fine)").matches;
  if (coarse) document.body.classList.add("touch");
  // a real touch (even on a laptop with a touchscreen) switches the hints to touch wording
  addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") document.body.classList.add("touch"); }, { once: true, capture: true });

  // ---------- long-press => codex ----------
  const LONG = 520, SLOP = 10;
  const wordOf = (el) => {
    if (el.classList.contains("tile")) return el.querySelector(".hz")?.textContent;
    return el.dataset.w;
  };
  let lp = null;
  addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !e.isPrimary) return;
    const el = e.target.closest?.(".tile, .inv-tile, .lw, .lt");
    if (!el) return;
    const w = wordOf(el);
    if (!w || typeof Lexicon === "undefined" || !Lexicon.has(w)) return;
    clearLp();
    lp = { x: e.clientX, y: e.clientY, id: e.pointerId, timer: setTimeout(() => fire(w), LONG) };
  }, true);
  addEventListener("pointermove", (e) => {
    if (lp && e.pointerId === lp.id && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > SLOP) clearLp();
  }, true);
  for (const t of ["pointerup", "pointercancel"]) addEventListener(t, (e) => { if (lp && e.pointerId === lp.id) clearLp(); }, true);
  function clearLp() { if (lp) { clearTimeout(lp.timer); lp = null; } }
  function fire(w) {
    lp = null;
    // abort whatever the press started (a drag from the board or the inventory)
    window.dispatchEvent(new Event("pointercancel"));
    // swallow the click that follows lifting the finger, so the word isn't also added/removed
    const stop = (ev) => { ev.stopImmediatePropagation(); ev.preventDefault(); };
    addEventListener("click", stop, true);
    setTimeout(() => removeEventListener("click", stop, true), 700);
    navigator.vibrate?.(15);
    window.UI.openCodex(w);
  }
  // iOS long-press selects text / shows a callout; the game never needs either
  addEventListener("contextmenu", (e) => { if (document.body.classList.contains("touch") && e.target.closest?.(".tile, .inv-tile, .lw, .lt, #world, #graph")) e.preventDefault(); });

  // ---------- compact quest box (phones): tap to open the full list ----------
  document.addEventListener("click", (e) => { const log = e.target.closest?.("#adv-log"); if (log && matchMedia("(max-width: 760px)").matches) log.classList.toggle("open"); });

  // ---------- Android Back button (app only) ----------
  // Back should close the open panel, then leave a side screen for the Forge, and only then put the app away.
  const appPlugin = window.Capacitor?.Plugins?.App;
  if (native && appPlugin?.addListener) {
    appPlugin.addListener("backButton", () => {
      const open = document.querySelector(".overlay.show");
      if (open) { open.classList.remove("show"); return; }
      if (window.Talk?.isOpen) { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); return; }
      const cur = document.body.dataset.view;
      if (cur && cur !== "forge") { document.querySelector('.view-btn[data-view="forge"]')?.click(); return; }
      appPlugin.minimizeApp?.();
    });
  }

  // ---------- Journey: joystick + buttons ----------
  const joy = $("#joy"), knob = $("#joy-knob"), talkBtn = $("#joy-talk"), runBtn = $("#joy-run");
  if (!joy) return;
  const send = (type, key) => document.body.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true }));
  const DIRS = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false };
  function setDir(k, on) { if (DIRS[k] !== on) { DIRS[k] = on; send(on ? "keydown" : "keyup", k); } }
  function release() { for (const k in DIRS) setDir(k, false); knob.style.transform = ""; }
  let joyId = null;
  const R = () => joy.getBoundingClientRect().width / 2;
  function track(e) {
    const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const len = Math.hypot(dx, dy), max = R() * 0.8;
    if (len > max) { dx *= max / len; dy *= max / len; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const dead = R() * 0.25;
    setDir("ArrowLeft", dx < -dead); setDir("ArrowRight", dx > dead);
    setDir("ArrowUp", dy < -dead); setDir("ArrowDown", dy > dead);
  }
  joy.addEventListener("pointerdown", (e) => { e.preventDefault(); joyId = e.pointerId; try { joy.setPointerCapture(joyId); } catch {} track(e); });
  joy.addEventListener("pointermove", (e) => { if (e.pointerId === joyId) track(e); });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) joy.addEventListener(t, (e) => { if (e.pointerId === joyId) { joyId = null; release(); } });

  talkBtn.addEventListener("click", () => {
    if (!window.World?.near) return window.UI.toast("Walk up to someone first. Use the stick to move.");
    send("keydown", "e");
  });
  let running = false;
  runBtn.addEventListener("click", () => {
    running = !running; runBtn.classList.toggle("on", running); runBtn.setAttribute("aria-pressed", String(running));
    send(running ? "keydown" : "keyup", "Shift");
  });
  // glow the talk button when someone is in reach; drop the joystick if the view changes mid-drag
  setInterval(() => {
    const on = document.body.dataset.view === "adv";
    talkBtn.classList.toggle("ready", on && !!window.World?.near);
    if (!on && (joyId !== null || running)) { joyId = null; release(); if (running) runBtn.click(); }
  }, 250);
  // hide the controls while a conversation is open (it has its own buttons)
  const talk = $("#talk");
  if (talk) new MutationObserver(() => document.body.classList.toggle("talking", talk.classList.contains("show"))).observe(talk, { attributes: true, attributeFilter: ["class"] });
})();
