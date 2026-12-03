// Constellation view: force-directed discovery graph on canvas.
const Graph = (() => {
  const cv = document.getElementById("graph"), cx = cv.getContext("2d");
  const COLORS = { FORM: "#3fe0a8", WORD: "#f2c14e", MEANING: "#8f9bff", SOUND: "#ff7ebd", SPLIT: "#57c7ff", START: "#e8412f", GIFT: "#ffc94d", ROOT: "#e8412f" };
  const RCOL = { common: "#d9d2c0", uncommon: "#3fe0a8", rare: "#57a8ff", epic: "#b98bff", legendary: "#ffc94d" };
  const nodes = new Map();
  let edges = [];
  let W = 0, H = 0, DPR = 1, active = false;
  let cam = { x: 0, y: 0, z: 1 }, alpha = 1;
  let hover = null, lineage = null, onOpen = () => {};
  let drag = null, t0 = performance.now();
  const hiddenTypes = new Set(); // link types switched off in the legend

  // Legend chips toggle link types on and off
  document.querySelectorAll(".graph-legend .lg[data-t]").forEach(el => el.addEventListener("click", () => {
    const t = el.dataset.t;
    hiddenTypes.has(t) ? hiddenTypes.delete(t) : hiddenTypes.add(t);
    el.classList.toggle("off", hiddenTypes.has(t));
    window.Sfx?.ui();
  }));

  function resize() {
    const r = cv.getBoundingClientRect();
    DPR = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
    cv.width = W * DPR; cv.height = H * DPR;
  }

  function sync() {
    const list = Engine.all();
    const ed = Engine.edges();
    list.forEach((w, i) => {
      if (nodes.has(w)) return;
      const d = Engine.info(w);
      let x, y;
      const parent = d.from && nodes.get(d.from[0]);
      if (parent) { x = parent.x + (Math.random() - 0.5) * 60; y = parent.y + (Math.random() - 0.5) * 60; }
      else { const a = i / window.STARTERS.length * Math.PI * 2; x = Math.cos(a) * 120; y = Math.sin(a) * 120; }
      nodes.set(w, { id: w, x, y, vx: 0, vy: 0, born: performance.now(), type: d.type, r: 0, rarity: Lexicon.rarity(w) });
    });
    edges = ed.filter(e => nodes.has(e.from) && nodes.has(e.to)).map(e => ({ a: nodes.get(e.from), b: nodes.get(e.to), type: e.type }));
    const deg = new Map();
    edges.forEach(e => { deg.set(e.a, (deg.get(e.a) || 0) + 1); deg.set(e.b, (deg.get(e.b) || 0) + 1); });
    for (const n of nodes.values()) n.r = 12 + Math.min(14, Math.sqrt(deg.get(n) || 0) * 3) + (n.id.length > 1 ? 4 : 0);
    alpha = Math.max(alpha, 0.6);
  }

  function step() {
    const arr = [...nodes.values()];
    const cell = 120, grid = new Map();
    for (const n of arr) { const k = `${Math.floor(n.x / cell)},${Math.floor(n.y / cell)}`; (grid.get(k) || grid.set(k, []).get(k)).push(n); }
    for (const n of arr) {
      const gx = Math.floor(n.x / cell), gy = Math.floor(n.y / cell);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const bucket = grid.get(`${gx + dx},${gy + dy}`); if (!bucket) continue;
        for (const m of bucket) {
          if (m === n) continue;
          let ddx = n.x - m.x, ddy = n.y - m.y, d2 = ddx * ddx + ddy * ddy + 0.01;
          if (d2 > cell * cell) continue;
          const f = 1500 / d2;
          n.vx += ddx * f * alpha * 0.05; n.vy += ddy * f * alpha * 0.05;
        }
      }
      n.vx -= n.x * 0.0009 * alpha; n.vy -= n.y * 0.0009 * alpha;
      if (n.type === "START") { n.vx -= n.x * 0.004; n.vy -= n.y * 0.004; }
    }
    for (const e of edges) {
      const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, d = Math.hypot(dx, dy) || 1;
      const f = (d - 90) * 0.004 * alpha;
      e.a.vx += dx / d * f; e.a.vy += dy / d * f; e.b.vx -= dx / d * f; e.b.vy -= dy / d * f;
    }
    for (const n of arr) {
      if (drag && drag.node === n) continue;
      n.vx *= 0.82; n.vy *= 0.82;
      n.x += Math.max(-20, Math.min(20, n.vx)); n.y += Math.max(-20, Math.min(20, n.vy));
    }
    alpha = Math.max(0.04, alpha * 0.995);
  }

  const toScreen = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2];
  const toWorld = (sx, sy) => [(sx - W / 2) / cam.z + cam.x, (sy - H / 2) / cam.z + cam.y];

  function computeLineage(n) {
    if (!n) return null;
    const up = new Set([n]), down = new Set([n]);
    const stack = [n.id];
    while (stack.length) { const w = stack.pop(); const d = Engine.info(w); if (d?.from) d.from.forEach(f => { const fn = nodes.get(f); if (fn && !up.has(fn)) { up.add(fn); stack.push(f); } }); }
    edges.forEach(e => { if (e.a === n) down.add(e.b); });
    return { up, down };
  }

  function draw(t) {
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.clearRect(0, 0, W, H);
    const flow = (t - t0) * 0.05;
    // edges
    cx.lineCap = "round";
    for (const e of edges) {
      if (hiddenTypes.has(e.type)) continue;
      const [x1, y1] = toScreen(e.a.x, e.a.y), [x2, y2] = toScreen(e.b.x, e.b.y);
      const lit = lineage && ((lineage.up.has(e.a) && lineage.up.has(e.b)) || (lineage.down.has(e.b) && e.a === hover));
      cx.strokeStyle = COLORS[e.type] || "#888";
      cx.globalAlpha = lineage ? (lit ? 0.95 : 0.06) : 0.28;
      cx.lineWidth = lit ? 2.4 : 1.2;
      const mx = (x1 + x2) / 2 + (y2 - y1) * 0.12, my = (y1 + y2) / 2 - (x2 - x1) * 0.12;
      if (lit) { cx.setLineDash([6, 8]); cx.lineDashOffset = -flow; }
      cx.beginPath(); cx.moveTo(x1, y1); cx.quadraticCurveTo(mx, my, x2, y2); cx.stroke();
      cx.setLineDash([]);
    }
    cx.globalAlpha = 1;
    // nodes
    for (const n of nodes.values()) {
      const [x, y] = toScreen(n.x, n.y);
      if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
      const age = Math.min(1, (t - n.born) / 700);
      const sc = age < 1 ? 1 + Math.sin(age * Math.PI) * 0.8 : 1;
      const r = n.r * cam.z * sc;
      const dim = lineage && !lineage.up.has(n) && !lineage.down.has(n);
      const col = RCOL[n.rarity];
      cx.globalAlpha = dim ? 0.15 : 1;
      const g = cx.createRadialGradient(x, y, 0, x, y, r * 2.4);
      g.addColorStop(0, col + "55"); g.addColorStop(1, col + "00");
      cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r * 2.4, 0, 7); cx.fill();
      cx.fillStyle = "#0d0f15"; cx.strokeStyle = n === hover ? "#fff" : col; cx.lineWidth = n === hover ? 2.5 : 1.3;
      cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.stroke();
      if (n.type === "START") { cx.strokeStyle = "#e8412f"; cx.beginPath(); cx.arc(x, y, r + 4 * cam.z, 0, 7); cx.stroke(); }
      const fs = Math.max(8, r * (n.id.length > 2 ? 0.55 : n.id.length > 1 ? 0.75 : 1.15));
      cx.font = `${fs}px "Ma Shan Zheng", KaiTi, serif`; cx.textAlign = "center"; cx.textBaseline = "middle";
      cx.fillStyle = "#efe6d2"; cx.fillText(n.id, x, y + fs * 0.05);
      if (n === hover || (cam.z > 1.4 && !dim)) {
        const e = Lexicon.get(n.id);
        cx.font = `11px "JetBrains Mono", monospace`; cx.fillStyle = "#b9b09c";
        if (e) cx.fillText(e.py, x, y + r + 12);
        if (n === hover && e) { cx.fillStyle = "#7d8194"; cx.fillText(e.g.slice(0, 40), x, y + r + 26); }
      }
    }
    cx.globalAlpha = 1;
  }

  function loop(t) {
    if (active) { step(); draw(t); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function pick(sx, sy) {
    const [wx, wy] = toWorld(sx, sy);
    let best = null, bd = Infinity;
    for (const n of nodes.values()) { const d = Math.hypot(n.x - wx, n.y - wy); if (d < n.r + 6 && d < bd) { bd = d; best = n; } }
    return best;
  }

  cv.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    const [wx, wy] = toWorld(sx, sy);
    cam.z = Math.max(0.25, Math.min(3.5, cam.z * Math.exp(-e.deltaY * 0.0012)));
    const [nx, ny] = toWorld(sx, sy); cam.x += wx - nx; cam.y += wy - ny;
  }, { passive: false });
  // two-finger pinch zoom on touch screens
  const pts = new Map(); let pinch = null;
  const pinchDist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  cv.addEventListener("pointerdown", (e) => {
    const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    pts.set(e.pointerId, { x: sx, y: sy });
    if (pts.size === 2) { pinch = { d: pinchDist(), z: cam.z }; drag = null; return; }
    const n = pick(sx, sy);
    drag = { sx, sy, cx: cam.x, cy: cam.y, node: n, moved: false };
    cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing";
  });
  cv.addEventListener("pointermove", (e) => {
    const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: sx, y: sy });
    if (pinch && pts.size >= 2) { cam.z = Math.max(0.25, Math.min(3.5, pinch.z * pinchDist() / pinch.d)); return; }
    if (drag) {
      if (Math.hypot(sx - drag.sx, sy - drag.sy) > 4) drag.moved = true;
      if (drag.node) { const [wx, wy] = toWorld(sx, sy); drag.node.x = wx; drag.node.y = wy; alpha = Math.max(alpha, 0.3); }
      else { cam.x = drag.cx - (sx - drag.sx) / cam.z; cam.y = drag.cy - (sy - drag.sy) / cam.z; }
      return;
    }
    const n = pick(sx, sy);
    if (n !== hover) { hover = n; lineage = computeLineage(n); cv.style.cursor = n ? "pointer" : "grab"; if (n) Sfx.hover(); }
  });
  const endPointer = (e, open) => {
    pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
    if (open && drag && !drag.moved && drag.node) onOpen(drag.node.id);
    drag = null; cv.style.cursor = "grab";
  };
  cv.addEventListener("pointerup", (e) => endPointer(e, true));
  cv.addEventListener("pointercancel", (e) => endPointer(e, false));
  cv.addEventListener("pointerleave", () => { hover = null; lineage = null; });

  return {
    show() { active = true; resize(); sync(); },
    hide() { active = false; },
    sync, onOpen(f) { onOpen = f; },
    focus(w) { const n = nodes.get(w); if (n) { cam.x = n.x; cam.y = n.y; } },
    resize,
  };
})();
addEventListener("resize", () => Graph.resize());
