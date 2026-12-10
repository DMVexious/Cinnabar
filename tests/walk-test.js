// Keyboard walk-through of every map. Paste into the browser console on  ?demo=1&fresh=1&tut=0  after clicking "Ignite the Forge".
// For each zone it plans a route on an 8px grid with the game's own collision (World.probe.canStand), then drives the player
// with real arrow-key events from the spawn to every person (stop within 48px) and every portal (the zone must change).
// Result: window.__walk = { done, results: [{ zone, target, ok, ms }] }
window.__walk = { done: false, results: [] };
window.HF_GOD = true;   // chapter-locked roads (the Great Forge) count as open for this test
(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const S = Engine.state, tab = (v) => document.querySelector(`.view-btn[data-view="${v}"]`).click();
  const key = (type, k) => window.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
  const KEY = { "1,0": "ArrowRight", "-1,0": "ArrowLeft", "0,1": "ArrowDown", "0,-1": "ArrowUp" };
  const CELL = 8;
  const enter = async (zone) => { tab("forge"); await wait(120); S.adv.zone = zone; S.adv.x = null; S.adv.y = null; tab("adv"); await wait(500); };
  const plan = (t, goal) => {
    const cols = Math.ceil(t.W * t.T / CELL), rows = Math.ceil(t.H * t.T / CELL), idx = (cx, cy) => cy * cols + cx;
    const ok = (cx, cy) => cx >= 0 && cy >= 0 && cx < cols && cy < rows && World.probe.canStand(cx * CELL + CELL / 2, cy * CELL + CELL / 2);
    const sx = Math.floor(t.spawn.x / CELL), sy = Math.floor(t.spawn.y / CELL), prev = new Int32Array(cols * rows).fill(-2); prev[idx(sx, sy)] = -1;
    const q = [[sx, sy]]; let hit = null;
    for (let h = 0; h < q.length && !hit; h++) {
      const [x, y] = q[h]; if (goal(x * CELL + CELL / 2, y * CELL + CELL / 2)) { hit = [x, y]; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (prev[idx(nx, ny)] === -2 && ok(nx, ny)) { prev[idx(nx, ny)] = idx(x, y); q.push([nx, ny]); } }
    }
    if (!hit) return null;
    const cells = []; for (let i = idx(hit[0], hit[1]); i !== -1; i = prev[i]) cells.push([i % cols, Math.floor(i / cols)]);
    return cells.reverse().map(([cx, cy]) => [cx * CELL + CELL / 2, cy * CELL + CELL / 2]);
  };
  const drive = async (pts, stopWhen) => {
    key("keydown", "Shift");
    for (let i = 1; i < pts.length; i++) {
      const [tx, ty] = pts[i], p0 = World.probe.pos(), dx = Math.sign(Math.round(tx - pts[i - 1][0])), dy = Math.sign(Math.round(ty - pts[i - 1][1])), k = KEY[dx + "," + dy];
      if (!k) continue; key("keydown", k);
      for (let n = 0; n < 400; n++) {
        await new Promise(r => requestAnimationFrame(r));
        const p = World.probe.pos(); if (p.zone !== p0.zone || stopWhen(p)) { key("keyup", k); key("keyup", "Shift"); return; }
        if ((dx && (p.x - tx) * dx >= -2) || (dy && (p.y - ty) * dy >= -2)) break;
      }
      key("keyup", k);
    }
    key("keyup", "Shift"); await wait(150);
  };
  for (const zone of ["forest", "volcano", "academy", "temple", "market", "city", "shrine", "forgehall"]) {
    await enter(zone);
    const t = World.probe.targets();
    const goals = [...t.npcs.map(n => ({ name: "npc " + n.id, goal: (x, y) => Math.hypot(x - n.x, y - n.y) < 40, done: (p) => Math.hypot(p.x - n.x, p.y - n.y) < 48 })),
      ...t.portals.map(pt => ({ name: "portal " + pt.to, goal: (x, y) => Math.abs(x - pt.x) < 30 && Math.abs(y - pt.y) < 30, done: () => false, portal: pt.to }))];
    for (const g of goals) {
      const t0 = performance.now(); await enter(zone);
      const route = plan(t, g.goal); let ok = false;
      if (route) { await drive(route, g.done); if (g.portal) for (let n = 0; n < 40 && World.probe.pos().zone !== g.portal; n++) await wait(50); const p = World.probe.pos(); ok = g.portal ? p.zone === g.portal : g.done(p); }
      window.__walk.results.push({ zone, target: g.name, route: route ? route.length : 0, ok, ms: Math.round(performance.now() - t0) });
    }
  }
  window.__walk.done = true;
})();
