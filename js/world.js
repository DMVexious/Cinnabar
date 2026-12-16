// 旅 Journey: a small top-down night village you walk around in.
// Everything is drawn in code (no image assets): ground is pre-rendered once,
// trees/buildings/characters are y-sorted each frame, then a lantern lighting pass.
const World = (() => {
  const $ = (s) => document.querySelector(s);
  const T = 32;
  let W = 72, H = 50;                    // the size of the zone you are in
  const zoneOf = (n) => n.zone || "village";
  let Z = null;                          // the zone you are in: { id, def, ... }
  const cv = $("#world"), cx = cv.getContext("2d");
  const G = { GRASS: 0, PATH: 1, STONE: 2, WATER: 3, BRIDGE: 4, TREE: 5, ROCK: 6, WALL: 7, FIELD: 8, FLOWER: 9, BAMBOO: 10, SAND: 11, GATE: 13, ASH: 14, TEMPLE: 15, LAVA: 16, MOSS: 17, SNOW: 18 };
  const SOLID = new Set([G.WATER, G.TREE, G.ROCK, G.WALL, G.BAMBOO, G.GATE, G.LAVA]);
  let tiles = new Uint8Array(W * H);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? G.TREE : tiles[y * W + x];
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) tiles[y * W + x] = v; };
  const fill = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); };
  let rng;
  const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  const SPAWN = { x: 33 * T, y: 26.5 * T };
  let objects = [];   // y-sorted scenery
  let lights = [];    // {x, y, r, c, f}
  const GATES = { forest: { tiles: [[19, 14], [20, 14]], word: "森林" }, mountain: { tiles: [[55, 15], [56, 15]], word: "火山" } };
  const BUILDINGS = [
    { id: "temple", x: 30, y: 2, w: 12, h: 3, roof: "#3b2622", trim: "#f2c14e", wall: "#7a2a22", sign: "庙", glow: true },
    { id: "school", x: 7, y: 16, w: 9, h: 4, roof: "#24344d", trim: "#8fb3ff", wall: "#cdbb98", sign: "学校" },
    { id: "home1", x: 24, y: 26, w: 5, h: 3, roof: "#3a3030", trim: "#e8412f", wall: "#b9a27e", sign: "家" },
    { id: "home2", x: 44, y: 27, w: 5, h: 3, roof: "#2f3a2f", trim: "#3fe0a8", wall: "#b9a27e", sign: "家" },
    { id: "grandma", x: 42, y: 40, w: 7, h: 3, roof: "#3d2f45", trim: "#b98bff", wall: "#c4ad88", sign: "家" },
  ];

  // ---------------- map generation ----------------
  function buildVillage() {
    rng = mulberry(20261201);
    tiles.fill(G.GRASS);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rng() < 0.05) set(x, y, G.FLOWER);
    // river (east-west) with a bridge
    for (let x = 0; x < W; x++) {
      const c = 37 + 1.5 * Math.sin(x / 6);
      for (let y = 30; y < 44; y++) { const d = Math.abs(y - c); if (d < 1.6) set(x, y, G.WATER); else if (d < 2.6) set(x, y, G.SAND); }
    }
    // temple courtyard + north road
    fill(27, 3, 44, 9, G.TEMPLE); fill(35, 10, 36, 19, G.PATH);
    // plaza and roads
    fill(30, 20, 41, 27, G.STONE);
    fill(12, 23, 29, 24, G.PATH); fill(11, 20, 12, 22, G.PATH);     // west road to school
    fill(42, 23, 50, 24, G.PATH);                                    // east road to market
    fill(50, 19, 63, 28, G.STONE);                                   // market
    fill(35, 28, 36, 45, G.PATH);                                    // south road
    for (let y = 30; y < 44; y++) for (const x of [34, 35, 36, 37]) if (Math.abs(y - (37 + 1.5 * Math.sin(x / 6))) < 2.6) set(x, y, G.BRIDGE);
    fill(36, 44, 46, 45, G.PATH);                                    // to grandma
    fill(18, 40, 31, 46, G.FIELD);                                   // farm
    fill(32, 40, 34, 42, G.PATH);
    // forest (north-west), walled by trees, gate at (19-20, 14)
    for (let y = 2; y < 14; y++) for (let x = 2; x < 24; x++) set(x, y, rng() < 0.42 ? G.TREE : G.GRASS);
    for (let x = 2; x <= 24; x++) set(x, 14, G.TREE);
    for (let y = 2; y <= 14; y++) set(24, y, G.TREE);
    fill(19, 9, 20, 13, G.PATH); fill(11, 9, 20, 10, G.PATH);
    for (let y = 4; y <= 11; y++) for (let x = 6; x <= 15; x++) if (Math.hypot(x - 11, y - 7.5) < 3.6) set(x, y, rng() < 0.3 ? G.FLOWER : G.GRASS);
    fill(19, 15, 20, 22, G.PATH);
    // mountain (north-east): ash ground behind a rock wall, gate at (55-56, 15)
    for (let y = 2; y < 15; y++) for (let x = 48; x < 70; x++) set(x, y, rng() < 0.13 ? G.ROCK : G.ASH);
    for (let x = 48; x < 70; x++) set(x, 15, G.ROCK);
    for (let y = 2; y <= 15; y++) set(48, y, G.ROCK);
    fill(55, 8, 56, 14, G.PATH); fill(52, 8, 56, 9, G.PATH);
    fill(55, 16, 56, 18, G.PATH);
    // bamboo grove by the school
    for (let y = 15; y < 22; y++) for (let x = 2; x < 7; x++) if (rng() < 0.55) set(x, y, G.BAMBOO);
    // border
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) set(x, y, at(x, y) === G.WATER ? G.WATER : (y < 16 && x > 47 ? G.ROCK : G.TREE));
    // gates
    for (const [id, g] of Object.entries(GATES)) for (const [x, y] of g.tiles) set(x, y, G.GATE);
    // roads out of the village to the later chapters (west, north, east, south, south-west)
    fill(0, 23, 11, 24, G.PATH); fill(43, 0, 44, 2, G.PATH); fill(64, 23, 71, 24, G.PATH); fill(35, 46, 36, 49, G.PATH); fill(0, 41, 17, 42, G.PATH);

    // reserved zones: no random trees here
    const reserved = new Uint8Array(W * H);
    const reserve = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < W && y < H) reserved[y * W + x] = 1; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ([G.PATH, G.STONE, G.BRIDGE, G.TEMPLE, G.FIELD, G.SAND].includes(at(x, y))) reserve(x - 1, y - 1, x + 1, y + 1);
    for (const b of BUILDINGS) reserve(b.x - 1, b.y - 1, b.x + b.w, b.y + b.h + 1);
    for (const n of window.NPCS) if (zoneOf(n) === "village") reserve(Math.floor(n.x) - 2, Math.floor(n.y) - 2, Math.floor(n.x) + 2, Math.floor(n.y) + 2);
    reserve(Math.floor(SPAWN.x / T) - 2, Math.floor(SPAWN.y / T) - 2, Math.floor(SPAWN.x / T) + 2, Math.floor(SPAWN.y / T) + 2);
    // scattered village trees
    for (let y = 16; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      if (reserved[y * W + x] || at(x, y) !== G.GRASS && at(x, y) !== G.FLOWER) continue;
      if (rng() < 0.07) set(x, y, G.TREE);
    }
    // buildings
    for (const b of BUILDINGS) fill(b.x, b.y, b.x + b.w - 1, b.y + b.h - 1, G.WALL);
    // scenery objects with solid footprints
    const solidRect = (x0, y0, x1, y1) => fill(x0, y0, x1, y1, G.WALL);
    solidRect(34, 5, 37, 6);   // Buddha statue
    solidRect(35, 23, 36, 24); // well
    solidRect(9, 3, 12, 5);    // ancient tree
    solidRect(59, 2, 67, 7);   // volcano
    for (const [x, y] of [[51, 20], [59, 20], [51, 26], [59, 26]]) solidRect(x, y, x + 2, y);
    // lanterns along the roads
    const lanternAt = [[34, 12], [37, 15], [34, 18], [29, 21], [42, 21], [29, 26], [42, 26], [25, 22], [16, 25], [45, 22], [49, 25],
      [33, 30], [37, 33], [33, 44], [41, 46], [28, 8], [43, 8], [50, 18], [63, 18], [50, 29], [63, 29], [18, 21], [21, 21], [54, 17], [57, 19]];
    for (const [x, y] of lanternAt) if (!SOLID.has(at(x, y)) && at(x, y) !== G.PATH) { set(x, y, G.WALL); objects.push({ kind: "lantern", x: (x + 0.5) * T, y: (y + 1) * T - 2 }); lights.push({ x: (x + 0.5) * T, y: (y + 0.2) * T, r: 150, c: "255,170,80", f: rng() * 9 }); }
    // make sure every character can be reached (gates counted as open)
    connect([Math.floor(SPAWN.x / T), Math.floor(SPAWN.y / T)], window.NPCS.filter(n => zoneOf(n) === "village"));
    // objects for solid tiles
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = at(x, y);
      if (v === G.TREE) objects.push({ kind: x < 25 && y < 15 ? "pine" : "tree", x: (x + 0.5) * T, y: (y + 1) * T, v: Math.floor(rng() * 4), s: 0.85 + rng() * 0.35 });
      else if (v === G.ROCK) objects.push({ kind: "rock", x: (x + 0.5) * T, y: (y + 1) * T, v: Math.floor(rng() * 3) });
      else if (v === G.BAMBOO) objects.push({ kind: "bamboo", x: (x + 0.5) * T, y: (y + 1) * T, v: Math.floor(rng() * 3) });
    }
    for (const b of BUILDINGS) objects.push({ kind: "building", b, x: (b.x + b.w / 2) * T, y: (b.y + b.h) * T });
    objects.push({ kind: "buddha", x: 36 * T, y: 7 * T });
    objects.push({ kind: "well", x: 36 * T, y: 25 * T });
    objects.push({ kind: "bigtree", x: 11 * T, y: 6 * T });
    objects.push({ kind: "volcano", x: 63 * T, y: 8 * T });
    for (const [x, y] of [[51, 20], [59, 20], [51, 26], [59, 26]]) objects.push({ kind: "stall", x: (x + 1.5) * T, y: (y + 1) * T, v: (x + y) % 3 });
    for (const id of Object.keys(GATES)) { const [x, y] = GATES[id].tiles[0]; objects.push({ kind: "gate", id, x: (x + 1) * T, y: (y + 1) * T }); }
    // light sources
    lights.push({ x: 36 * T, y: 5.5 * T, r: 330, c: "255,205,110", f: 0 }, { x: 36 * T, y: 3.5 * T, r: 260, c: "255,140,60", f: 2 },
      { x: 63 * T, y: 3 * T, r: 460, c: "255,80,30", f: 4 }, { x: 11 * T, y: 4.5 * T, r: 240, c: "120,255,180", f: 1 },
      { x: 36 * T, y: 24 * T, r: 170, c: "150,190,255", f: 3 });
    for (const b of BUILDINGS) lights.push({ x: (b.x + b.w / 2) * T, y: (b.y + b.h + 0.4) * T, r: b.glow ? 260 : 150, c: b.glow ? "255,190,90" : "255,200,120", f: b.x });
    renderGround();
  }

  // ---------------- the other worlds: one map for each chapter area ----------------
  // A zone is its own map. The gates in the village lead into them; each has a way back.
  function lanternsAt(list, light) {
    const sp = Z.def.spawn;   // never put a lamp where you arrive: its tile would overlap your feet and pin you in place
    for (const [x, y] of list) if (!(Math.abs(x + 0.5 - sp.x / T) < 2.6 && Math.abs(y + 0.5 - sp.y / T) < 2.6) && !SOLID.has(at(x, y)) && at(x, y) !== G.PATH) { set(x, y, G.WALL); objects.push({ kind: "lantern", x: (x + 0.5) * T, y: (y + 1) * T - 2 }); lights.push({ x: (x + 0.5) * T, y: (y + 0.2) * T, r: 150, c: light, f: rng() * 9 }); }
  }
  function addBuilding(b) {
    fill(b.x, b.y, b.x + b.w - 1, b.y + b.h - 1, G.WALL);
    objects.push({ kind: "building", b, x: (b.x + b.w / 2) * T, y: (b.y + b.h) * T });
    lights.push({ x: (b.x + b.w / 2) * T, y: (b.y + b.h + 0.4) * T, r: 150, c: "255,200,120", f: b.x });
  }
  function solidsToObjects(treeKind) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = at(x, y);
      if (v === G.TREE) objects.push({ kind: treeKind, x: (x + 0.5) * T, y: (y + 1) * T, v: Math.floor(rng() * 4), s: 0.85 + rng() * 0.35 });
      else if (v === G.ROCK) objects.push({ kind: "rock", x: (x + 0.5) * T, y: (y + 1) * T, v: Math.floor(rng() * 3) });
      else if (v === G.BAMBOO) objects.push({ kind: "bamboo", x: (x + 0.5) * T, y: (y + 1) * T, v: Math.floor(rng() * 3) });
    }
  }
  // paths keep random scenery away; a path over lava becomes a bridge
  function zoneKit(base) {
    fill(0, 0, W - 1, H - 1, base);
    const reserved = new Uint8Array(W * H);
    const keep = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < W && y < H) reserved[y * W + x] = 1; };
    const path = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, at(x, y) === G.LAVA || at(x, y) === G.WATER ? G.BRIDGE : G.PATH); keep(x0 - 1, y0 - 1, x1 + 1, y1 + 1); };
    return { reserved, keep, path };
  }
  const keepNpcs = (keep, list) => { for (const n of list) keep(Math.floor(n.x) - 2, Math.floor(n.y) - 2, Math.floor(n.x) + 2, Math.floor(n.y) + 2); };

  // Chapter 2: the forest. An 80x60 wood: a winding trail with a stream and bridge, a fork west to the woodcutter's hut and a pond,
  // a fork east to a stone circle, then up to the glade of the great tree. Thick and thin patches of trees, glowing mushrooms instead of lamp posts.
  function buildForest() {
    rng = mulberry(20262002);
    const { reserved, keep, path } = zoneKit(G.MOSS), here = window.NPCS.filter(n => zoneOf(n) === "forest");
    const trail = (pts) => { for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); path(x, y, x + 1, y + 1); } } };
    // open meadows (flowers) and a stream across the middle
    fill(30, 3, 50, 14, G.MOSS); keep(30, 3, 50, 14);
    for (let y = 3; y <= 14; y++) for (let x = 30; x <= 50; x++) if (rng() < 0.16) set(x, y, G.FLOWER);
    for (let x = 0; x < W; x++) { const y0 = 47 + Math.round(1.8 * Math.sin(x / 6.5)); fill(x, y0, x, y0 + 1, G.WATER); }
    fill(2, 30, 11, 33, G.WATER); fill(3, 29, 10, 29, G.WATER); fill(3, 34, 10, 34, G.WATER);                     // the pond by the hut
    trail([[40, 58], [40, 52], [37, 47], [33, 42], [28, 38], [26, 33], [30, 28], [38, 25], [46, 22], [47, 16], [43, 11], [40, 10]]);
    trail([[28, 38], [18, 38], [11, 38]]);                                                                      // west: the woodcutter
    trail([[46, 22], [56, 21], [64, 20]]);                                                                      // east: the stone circle
    keep(60, 15, 72, 26); keepNpcs(keep, here);
    const hut = { id: "hut", x: 4, y: 36, w: 6, h: 3, roof: "#2b3b2a", trim: "#a8c98a", wall: "#a58c66", sign: "家" };
    keep(hut.x - 1, hut.y - 1, hut.x + hut.w, hut.y + hut.h + 1);
    // trees: thin near the trail and in the meadows, thick in patches in between
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const edge = x < 3 || y < 3 || x >= W - 3 || y >= H - 3;
      const density = 0.22 + 0.4 * (0.5 + 0.5 * Math.sin(x / 5.3 + Math.cos(y / 4.1) * 2.2) * Math.cos(y / 6.7 - x / 9));
      if ((edge && at(x, y) !== G.PATH) || (!reserved[y * W + x] && at(x, y) === G.MOSS && rng() < density)) set(x, y, G.TREE);
    }
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; set(Math.round(66 + Math.cos(a) * 3), Math.round(20.5 + Math.sin(a) * 3), G.ROCK); }   // stone circle
    set(66, 21, G.WALL);
    fill(38, 7, 42, 8, G.WALL);                                    // the great tree
    lanternsAt([[41, 55], [27, 36], [47, 20]], "190,255,170");
    connect([40, 55], here);
    solidsToObjects("pine");
    addBuilding(hut);
    objects.push({ kind: "bigtree", x: 40 * T, y: 9 * T }, { kind: "lantern", x: 66.5 * T, y: 22 * T - 2 });
    // glowing mushrooms along the trail and in the glade
    const caps = ["#7dffd0", "#ff9ec8", "#b9a8ff", "#ffd36b"];
    for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
      if (at(x, y) !== G.MOSS && at(x, y) !== G.FLOWER) continue;
      const nearPath = [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)].includes(G.PATH);
      if (rng() < (nearPath ? 0.07 : 0.004)) { const c = caps[Math.floor(rng() * caps.length)]; objects.push({ kind: "mushroom", x: (x + 0.5) * T, y: (y + 1) * T, c, v: Math.floor(rng() * 3) }); lights.push({ x: (x + 0.5) * T, y: (y + 0.6) * T, r: 80, c: c === "#ff9ec8" ? "255,150,200" : c === "#b9a8ff" ? "185,168,255" : c === "#ffd36b" ? "255,211,107" : "125,255,208", f: x }); }
    }
    lights.push({ x: 40 * T, y: 6 * T, r: 320, c: "120,255,180", f: 1 }, { x: 40 * T, y: 12 * T, r: 200, c: "180,255,200", f: 3 }, { x: 66.5 * T, y: 21 * T, r: 180, c: "150,255,210", f: 2 });
    renderGround();
  }

  // A polyline of 2-wide trail; a trail over lava or water becomes a bridge
  const trailOn = (path) => (pts) => { for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); path(x, y, x + 1, y + 1); } } };
  const zoneNpcs = (id) => window.NPCS.filter(n => zoneOf(n) === id);
  // scenery over the free ground; the outer rows are a wall of it (border), except where a path leaves the map
  function wild(reserved, grounds, tile, p, border = tile) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) { if (at(x, y) !== G.PATH) set(x, y, border); }
      else if (!reserved[y * W + x] && grounds.includes(at(x, y)) && rng() < p) set(x, y, tile);
    }
  }
  const reserveB = (keep, bs) => { for (const b of bs) keep(b.x - 1, b.y - 1, b.x + b.w, b.y + b.h + 1); };
  const lavaLights = (mod = 5) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === G.LAVA && (x + y) % mod === 0) lights.push({ x: (x + 0.5) * T, y: (y + 0.5) * T, r: 95, c: "255,110,40", f: x }); };

  // Chapter 3: the volcano (72x56). Switchbacks up the flank, two lava rivers crossed by bridges, a stone ledge with the smith's forge, the crater above.
  function buildVolcano() {
    rng = mulberry(20263003);
    const { reserved, keep, path } = zoneKit(G.ASH), here = zoneNpcs("volcano"), trail = trailOn(path);
    for (let x = 0; x < W; x++) { const y1 = 40 + Math.round(2 * Math.sin(x / 5)), y2 = 24 + Math.round(2.5 * Math.sin(x / 6 + 1)); fill(x, y1, x, y1 + 1, G.LAVA); fill(x, y2, x, y2 + 1, G.LAVA); }
    fill(48, 31, 62, 38, G.STONE); keep(47, 30, 63, 39);                                                            // the forge ledge
    trail([[14, 55], [14, 46], [30, 46], [30, 36], [14, 36], [14, 30], [46, 30], [46, 20], [36, 20], [36, 10]]);
    trail([[46, 30], [60, 30], [60, 25], [70, 25]]);                                                                  // east: the Great Forge
    const forge = { id: "forge", x: 51, y: 32, w: 6, h: 3, roof: "#3a2020", trim: "#e8873a", wall: "#6e5a4c", sign: "炉" };
    keep(forge.x - 1, forge.y - 1, forge.x + forge.w, forge.y + forge.h + 1); keepNpcs(keep, here);
    wild(reserved, [G.ASH], G.ROCK, 0.1);
    fill(30, 2, 42, 6, G.WALL);                                                                                       // the mountain itself
    lanternsAt([[15, 50], [31, 44], [15, 34], [47, 28], [37, 14]], "255,130,70");
    connect([14, 51], here); solidsToObjects("tree"); addBuilding(forge);
    objects.push({ kind: "volcano", x: 36 * T, y: 7 * T });
    lights.push({ x: 36 * T, y: 3 * T, r: 460, c: "255,80,30", f: 4 }, { x: 55 * T, y: 36 * T, r: 220, c: "255,150,60", f: 1 }); lavaLights(5);
    renderGround();
  }

  // Chapter 4: the scholar's road (64x46). A lotus pond crossed by a zigzag causeway, a courtyard and hall beyond, bamboo groves on both sides, two pavilions.
  function buildAcademy() {
    rng = mulberry(20264004);
    const { reserved, keep, path } = zoneKit(G.GRASS), here = zoneNpcs("academy"), trail = trailOn(path);
    fill(20, 29, 44, 38, G.STONE); keep(19, 28, 45, 39);                                                              // south plaza
    fill(14, 19, 50, 28, G.WATER); keep(13, 18, 51, 29);
    fill(20, 7, 44, 17, G.STONE); keep(19, 6, 45, 18);                                                                // north courtyard
    trail([[32, 44], [32, 30], [32, 26], [24, 26], [24, 22], [40, 22], [40, 18], [32, 17], [32, 12]]);
    trail([[32, 37], [10, 37]]); trail([[44, 34], [54, 34]]);
    const hall = { id: "hall", x: 27, y: 3, w: 10, h: 4, roof: "#24344d", trim: "#8fb3ff", wall: "#cdbb98", sign: "学" };
    const west = { id: "pavilion", x: 4, y: 33, w: 6, h: 3, roof: "#24344d", trim: "#8fb3ff", wall: "#cdbb98", sign: "家" }, east = { id: "garden", x: 52, y: 30, w: 6, h: 3, roof: "#4a2a3a", trim: "#ff9ec8", wall: "#cdbb98", sign: "雅" };
    reserveB(keep, [hall, west, east]); keepNpcs(keep, here);
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (!reserved[y * W + x] && at(x, y) === G.GRASS) { const grove = x < 16 || x > 48; if (rng() < (grove ? 0.42 : 0.07)) set(x, y, grove ? G.BAMBOO : G.TREE); }
    wild(reserved, [], G.TREE, 0);
    lanternsAt([[31, 40], [33, 40], [21, 30], [43, 30], [20, 17], [44, 17], [31, 8], [33, 8]], "255,200,120");
    connect([32, 41], here); solidsToObjects("tree"); addBuilding(hall); addBuilding(west); addBuilding(east);
    lights.push({ x: 32 * T, y: 9 * T, r: 320, c: "255,210,140", f: 1 }, { x: 32 * T, y: 23 * T, r: 220, c: "255,150,200", f: 2 });
    renderGround();
  }

  // Chapter 5: cloud steps (48x72, a tall map). A staircase of terraces zigzagging up a misty mountain to the temple at the top.
  function buildCloudSteps() {
    rng = mulberry(20265005);
    const { reserved, keep, path } = zoneKit(G.MOSS), here = zoneNpcs("temple"), trail = trailOn(path);
    fill(12, 3, 36, 14, G.TEMPLE); keep(11, 2, 37, 15);
    for (const [x0, y0, x1, y1] of [[8, 54, 16, 58], [32, 44, 42, 50], [10, 32, 18, 38], [30, 20, 38, 26]]) { fill(x0, y0, x1, y1, G.STONE); keep(x0 - 1, y0 - 1, x1 + 1, y1 + 1); }
    trail([[24, 70], [24, 60], [12, 56], [12, 48], [36, 48], [36, 40], [14, 36], [14, 28], [34, 24], [34, 16], [24, 15], [24, 12]]);
    const hall = { id: "pagoda", x: 16, y: 4, w: 16, h: 3, roof: "#3b2622", trim: "#f2c14e", wall: "#7a2a22", sign: "庙", glow: true };
    reserveB(keep, [hall]); keepNpcs(keep, here);
    wild(reserved, [G.MOSS], G.TREE, 0.28);
    for (const [x0, x1, y] of [[2, 22, 52], [26, 45, 42], [2, 20, 30], [22, 45, 18]]) for (let x = x0; x <= x1; x++) if (at(x, y) !== G.PATH && at(x, y) !== G.STONE) set(x, y, G.ROCK);   // cliff edges between the terraces
    lanternsAt([[23, 66], [25, 66], [11, 53], [37, 44], [15, 34], [33, 22], [23, 13], [26, 13]], "255,190,90");
    connect([24, 67], here); solidsToObjects("pine"); addBuilding(hall);
    lights.push({ x: 24 * T, y: 9 * T, r: 340, c: "255,205,110", f: 0 });
    renderGround();
  }

  // Chapter 6: the night market (80x44). One long street from the west gate to an opera stage, stalls on both sides, a square with a well, side alleys, rows of shopfronts.
  function buildMarket() {
    rng = mulberry(20266006);
    const { reserved, keep, path } = zoneKit(G.STONE), here = zoneNpcs("market");
    path(0, 20, 77, 23); path(18, 4, 19, 39); path(62, 4, 63, 39);
    fill(33, 14, 47, 29, G.STONE); keep(32, 13, 48, 30); keepNpcs(keep, here);
    const shops = []; [[5, 7], [24, 7], [34, 5], [50, 7], [38, 33], [6, 32], [26, 32], [52, 32], [66, 32], [66, 7]].forEach(([x, y], i) => shops.push({ id: "shop" + i, x, y, w: 6 + (i % 2), h: 3, roof: ["#3a2630", "#2f3a4f", "#3b2f22"][i % 3], trim: ["#e8412f", "#f2c14e", "#8fd0ff"][i % 3], wall: "#c4ad88", sign: ["店", "茶", "饭", "货"][i % 4] }));
    const stage = { id: "stage", x: 69, y: 15, w: 8, h: 4, roof: "#7a2a22", trim: "#f2c14e", wall: "#3a1a14", sign: "戏", glow: true };
    reserveB(keep, [...shops, stage]);
    for (const [x, y] of [[8, 17], [24, 17], [50, 17], [56, 17], [8, 26], [24, 26], [50, 26], [56, 26], [36, 11], [42, 11], [36, 32], [42, 32], [22, 36]]) {
      if (at(x, y) === G.PATH || at(x + 1, y) === G.PATH || at(x + 2, y) === G.PATH) continue;
      fill(x, y, x + 2, y, G.WALL); objects.push({ kind: "stall", x: (x + 1.5) * T, y: (y + 1) * T, v: (x + y) % 3 });
      lights.push({ x: (x + 1.5) * T, y: (y + 0.4) * T, r: 150, c: "255,190,110", f: x });
    }
    wild(reserved, [], G.TREE, 0);
    lanternsAt([[10, 19], [22, 19], [30, 19], [52, 19], [60, 19], [66, 19], [10, 24], [30, 24], [52, 24], [66, 24], [40, 13], [40, 30]], "255,170,90");
    connect([4, 21], here); solidsToObjects("pine"); for (const b of [...shops, stage]) addBuilding(b);
    objects.push({ kind: "well", x: 40 * T, y: 22 * T });
    lights.push({ x: 73 * T, y: 19 * T, r: 300, c: "255,190,90", f: 3 }, { x: 40 * T, y: 22 * T, r: 260, c: "255,200,140", f: 1 });
    renderGround();
  }

  // Chapter 7: the river city (72x56). Two canals meet in a T; bridges, sand banks, houses on every island, a pier.
  function buildRiverCity() {
    rng = mulberry(20267007);
    const { reserved, keep, path } = zoneKit(G.GRASS), here = zoneNpcs("city"), trail = trailOn(path);
    fill(33, 3, 38, 52, G.SAND); fill(35, 3, 36, 52, G.WATER);
    fill(38, 26, 69, 31, G.SAND); fill(38, 28, 69, 29, G.WATER);
    fill(30, 22, 34, 24, G.SAND); keep(29, 21, 34, 25);                                                               // the pier
    trail([[12, 54], [12, 40], [48, 40], [48, 34], [48, 22], [58, 22]]); trail([[12, 40], [12, 18], [40, 18]]); trail([[48, 22], [48, 10]]);
    const hs = [[4, 8], [18, 8], [4, 24], [18, 24], [4, 46], [20, 46], [42, 6], [54, 6], [64, 6], [42, 46], [54, 46], [64, 46], [58, 12], [62, 34]].map(([x, y], i) => ({ id: "cityhouse" + i, x, y, w: 5, h: 3, roof: ["#2f3a4f", "#3b3a2f", "#3a2f3f"][i % 3], trim: ["#8fd0ff", "#f2c14e", "#ff9ec8"][i % 3], wall: "#cfc1a6", sign: "家" }));
    reserveB(keep, hs); keepNpcs(keep, here);
    wild(reserved, [G.GRASS], G.TREE, 0.08);
    lanternsAt([[11, 50], [13, 50], [34, 40], [37, 40], [34, 18], [37, 18], [47, 28], [50, 28], [47, 38], [31, 21]], "255,200,140");
    connect([12, 51], here); solidsToObjects("tree"); for (const b of hs) addBuilding(b);
    lights.push({ x: 36 * T, y: 28 * T, r: 280, c: "140,190,255", f: 1 });
    renderGround();
  }

  // Chapter 8: the mountain temple (56x64). A switchback pass up a snowfield: rock walls with gaps force the trail to zigzag; the shrine waits at the top.
  function buildShrine() {
    rng = mulberry(20268008);
    const { reserved, keep, path } = zoneKit(G.SNOW), here = zoneNpcs("shrine"), trail = trailOn(path);
    fill(20, 3, 36, 12, G.TEMPLE); keep(19, 2, 37, 13);
    fill(2, 50, 44, 51, G.ROCK); fill(11, 38, 53, 39, G.ROCK); fill(2, 26, 42, 27, G.ROCK);
    trail([[28, 62], [28, 55], [49, 55], [49, 44], [6, 44], [6, 32], [48, 32], [48, 22], [28, 22], [28, 13]]);
    const hall = { id: "snowshrine", x: 22, y: 4, w: 12, h: 3, roof: "#7a2a22", trim: "#f2c14e", wall: "#d9d2c0", sign: "庙", glow: true };
    reserveB(keep, [hall]); keepNpcs(keep, here);
    wild(reserved, [G.SNOW], G.TREE, 0.2);
    lanternsAt([[27, 58], [30, 58], [47, 50], [8, 42], [8, 30], [46, 24], [30, 16], [26, 16]], "255,210,150");
    connect([28, 59], here); solidsToObjects("pine"); addBuilding(hall);
    lights.push({ x: 28 * T, y: 8 * T, r: 330, c: "255,205,130", f: 0 });
    renderGround();
  }

  // Chapter 9: the great forge hall (64x48). A hall of fire pillars, a lava river down each side, bridges at three levels, the great forge at the far end.
  function buildForgeHall() {
    rng = mulberry(20269009);
    const { reserved, keep, path } = zoneKit(G.ASH), here = zoneNpcs("forgehall"), trail = trailOn(path);
    fill(10, 4, 53, 44, G.STONE); keep(9, 3, 54, 45);
    for (let y = 6; y < 43; y++) { const a = Math.round(Math.sin(y / 4)), b = Math.round(Math.sin(y / 4 + 1)); fill(15 + a, y, 16 + a, y, G.LAVA); fill(47 + b, y, 48 + b, y, G.LAVA); }
    trail([[32, 47], [32, 9]]); trail([[10, 14], [53, 14]]); trail([[10, 24], [53, 24]]); trail([[10, 36], [53, 36]]);
    const hall = { id: "grandforge", x: 24, y: 4, w: 16, h: 4, roof: "#3a2020", trim: "#f2c14e", wall: "#6e5a4c", sign: "炉", glow: true };
    reserveB(keep, [hall]); keepNpcs(keep, here);
    const pillars = []; for (let y = 11; y <= 41; y += 6) for (const x of [24, 40]) pillars.push([x, y]);
    lanternsAt(pillars, "255,130,70");
    wild(reserved, [], G.ROCK, 0);
    connect([32, 43], here); solidsToObjects("tree"); addBuilding(hall);
    lights.push({ x: 32 * T, y: 9 * T, r: 420, c: "255,150,60", f: 4 }); lavaLights(4);
    renderGround();
  }

  // Carve a path through trees/rocks/bamboo so nobody is walled in by random scenery.
  function connect(start, list) {
    const passable = (x, y) => !SOLID.has(at(x, y)) || at(x, y) === G.GATE;
    const reach = () => {
      const seen = new Uint8Array(W * H), q = [start]; seen[start[1] * W + start[0]] = 1;
      while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || !passable(nx, ny)) continue; seen[ny * W + nx] = 1; q.push([nx, ny]); } }
      return seen;
    };
    for (const n of list) {
      if (n.id === "buddha") continue;
      let seen = reach(); let x = Math.floor(n.x), y = Math.floor(n.y);
      if (SOLID.has(at(x, y))) set(x, y, G.GRASS);
      let guard = 0;
      while (!seen[y * W + x] && guard++ < 80) {
        const dx = Math.sign(start[0] - x), dy = Math.sign(start[1] - y);
        if (Math.abs(start[0] - x) > Math.abs(start[1] - y)) x += dx; else y += dy;
        if ([G.TREE, G.ROCK, G.BAMBOO].includes(at(x, y))) set(x, y, G.GRASS);
        if (guard % 4 === 0) seen = reach();
      }
    }
  }

  // ---------------- pre-rendered ground ----------------
  let ground = null;
  function renderGround() {
    ground = document.createElement("canvas"); ground.width = W * T; ground.height = H * T;
    const g = ground.getContext("2d"), r = mulberry(7);
    const base = { [G.GRASS]: "#1f3a26", [G.FLOWER]: "#1f3a26", [G.TREE]: "#1b3322", [G.BAMBOO]: "#1d3a24", [G.PATH]: "#5e4d38", [G.STONE]: "#43454f", [G.WATER]: "#0f2a44", [G.BRIDGE]: "#0f2a44",
      [G.SAND]: "#7d6d4c", [G.FIELD]: "#33502a", [G.ROCK]: "#2a2626", [G.ASH]: "#2a2626", [G.WALL]: "#1f3a26", [G.GATE]: "#5e4d38", [G.TEMPLE]: "#4f4234", [G.LAVA]: "#6a1808", [G.MOSS]: "#15301f", [G.SNOW]: "#5d6f86" };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = at(x, y), px = x * T, py = y * T;
      let col = base[v] || "#1f3a26";
      if (v === G.WALL) { const near = [at(x - 1, y), at(x + 1, y), at(x, y + 1), at(x, y - 1)].find(n => n !== G.WALL); col = base[near] || col; if (Z.id === "village") { if (y < 16 && x > 47) col = base[G.ASH]; if (x > 26 && x < 45 && y < 10) col = base[G.TEMPLE]; if (x >= 50 && x <= 63 && y >= 19 && y <= 28) col = base[G.STONE]; } }
      g.fillStyle = col; g.fillRect(px, py, T, T);
      if ([G.GRASS, G.FLOWER, G.TREE, G.BAMBOO, G.MOSS].includes(v) || col === base[G.GRASS] || col === base[G.MOSS]) {
        for (let i = 0; i < 6; i++) { g.fillStyle = r() < 0.5 ? "rgba(90,150,90,.18)" : "rgba(0,0,0,.15)"; g.fillRect(px + r() * T, py + r() * T, 2, 3 + r() * 3); }
        if (v === G.FLOWER) for (let i = 0; i < 3; i++) { g.fillStyle = ["#ff9ec8", "#fff2c0", "#b9a8ff", "#ffd36b"][Math.floor(r() * 4)]; g.beginPath(); g.arc(px + 4 + r() * 24, py + 4 + r() * 24, 1.8, 0, 7); g.fill(); }
      } else if (v === G.PATH || v === G.GATE) {
        for (let i = 0; i < 5; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,230,190,.08)" : "rgba(0,0,0,.18)"; g.beginPath(); g.ellipse(px + r() * T, py + r() * T, 2 + r() * 3, 1.5 + r() * 2, 0, 0, 7); g.fill(); }
      } else if (v === G.STONE || col === base[G.STONE]) {
        g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
        g.strokeStyle = "rgba(255,255,255,.04)"; g.beginPath(); g.moveTo(px + 1, py + T / 2 + ((x + y) % 2 ? 4 : -4)); g.lineTo(px + T - 1, py + T / 2 + ((x + y) % 2 ? 4 : -4)); g.stroke();
      } else if (v === G.TEMPLE || col === base[G.TEMPLE]) {
        g.strokeStyle = "rgba(242,193,78,.12)"; g.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
        if ((x + y) % 2) { g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(px, py, T, T); }
      } else if (v === G.SAND) {
        for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(255,240,200,.12)"; g.fillRect(px + r() * T, py + r() * T, 1.5, 1.5); }
      } else if (v === G.FIELD) {
        for (let i = 0; i < 4; i++) { g.fillStyle = "rgba(120,170,70,.35)"; g.fillRect(px, py + 3 + i * 8, T, 3); }
        for (let i = 0; i < 4; i++) { g.fillStyle = "#6f9a3f"; g.fillRect(px + 4 + i * 8, py + 2 + (i % 2) * 8, 2, 6); }
      } else if (v === G.SNOW || col === base[G.SNOW]) {
        for (let i = 0; i < 6; i++) { g.fillStyle = r() < 0.6 ? "rgba(255,255,255,.16)" : "rgba(20,30,60,.14)"; g.beginPath(); g.ellipse(px + r() * T, py + r() * T, 2 + r() * 4, 1 + r() * 2, 0, 0, 7); g.fill(); }
      } else if (v === G.LAVA) {
        for (let i = 0; i < 5; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,150,40,.35)" : "rgba(60,10,0,.4)"; g.beginPath(); g.ellipse(px + r() * T, py + r() * T, 3 + r() * 5, 1.5 + r() * 3, r() * 3, 0, 7); g.fill(); }
      } else if (v === G.ASH || col === base[G.ASH]) {
        if (r() < 0.25) { g.strokeStyle = "rgba(255,90,40,.35)"; g.lineWidth = 1; g.beginPath(); g.moveTo(px + r() * T, py + r() * T); for (let i = 0; i < 3; i++) g.lineTo(px + r() * T, py + r() * T); g.stroke(); }
        for (let i = 0; i < 4; i++) { g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(px + r() * T, py + r() * T, 3, 2); }
      }
      if (v === G.BRIDGE) {
        g.fillStyle = "#6e5034"; g.fillRect(px, py, T, T);
        g.strokeStyle = "rgba(0,0,0,.4)"; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(px, py + i * 8 + 0.5); g.lineTo(px + T, py + i * 8 + 0.5); g.stroke(); }
        g.fillStyle = "#3e2a1a"; if (at(x - 1, y) !== G.BRIDGE) g.fillRect(px, py, 5, T); if (at(x + 1, y) !== G.BRIDGE) g.fillRect(px + T - 5, py, 5, T);
      }
    }
    // painterly pass: broad soft washes of light and shade so the tile grid reads as a painted ground
    const tint = { [G.GRASS]: ["110,170,100", "10,30,16"], [G.FLOWER]: ["130,180,110", "10,30,16"], [G.TREE]: ["70,120,80", "6,20,12"], [G.BAMBOO]: ["90,150,100", "6,24,14"],
      [G.PATH]: ["210,175,120", "30,18,8"], [G.STONE]: ["150,155,175", "10,10,20"], [G.SAND]: ["235,215,160", "60,40,16"], [G.FIELD]: ["150,200,90", "20,40,10"],
      [G.TEMPLE]: ["230,180,90", "30,14,6"], [G.ASH]: ["120,60,40", "0,0,0"], [G.LAVA]: ["255,140,50", "60,8,0"], [G.MOSS]: ["90,150,110", "4,16,10"], [G.SNOW]: ["225,238,255", "20,30,52"] };
    for (let i = 0; i < W * H * 0.9; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() * H), tt = tint[at(x, y)];
      if (!tt) continue;
      const cxp = x * T + r() * T, cyp = y * T + r() * T, rad = T * (1.2 + r() * 2.2), c = r() < 0.5 ? tt[0] : tt[1];
      const gr = g.createRadialGradient(cxp, cyp, 0, cxp, cyp, rad);
      gr.addColorStop(0, `rgba(${c},${0.10 + r() * 0.09})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(cxp - rad, cyp - rad, rad * 2, rad * 2);
    }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (at(x, y) === G.WATER || at(x, y) === G.BRIDGE) continue;
      if (at(x, y + 1) === G.WATER) { const gr = g.createLinearGradient(0, (y + 1) * T - 10, 0, (y + 1) * T); gr.addColorStop(0, "rgba(8,16,24,0)"); gr.addColorStop(1, "rgba(8,16,24,.45)"); g.fillStyle = gr; g.fillRect(x * T, (y + 1) * T - 10, T, 10); }
    }
    // soft shore lines
    g.globalAlpha = 0.35; g.strokeStyle = "#cfe8ff"; g.lineWidth = 1;
    if (Z.id === "village") for (let x = 0; x < W; x++) { const c = 37 + 1.5 * Math.sin(x / 6); if (x >= 34 && x <= 37) continue; g.beginPath(); g.moveTo(x * T, (c - 1.6) * T); g.lineTo((x + 1) * T, (37 + 1.5 * Math.sin((x + 1) / 6) - 1.6) * T); g.stroke(); g.beginPath(); g.moveTo(x * T, (c + 1.6) * T); g.lineTo((x + 1) * T, (37 + 1.5 * Math.sin((x + 1) / 6) + 1.6) * T); g.stroke(); }
    g.globalAlpha = 1;
  }

  // ---------------- sprites (cached) ----------------
  const cache = new Map();
  function sprite(key, w, h, draw) {
    if (cache.has(key)) return cache.get(key);
    const raw = document.createElement("canvas"); raw.width = w; raw.height = h; draw(raw.getContext("2d"), w, h);
    {
      const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
      // dark silhouette of the sprite, nudged in 8 directions, then the sprite on top
      const ink = document.createElement("canvas"); ink.width = w; ink.height = h; const k = ink.getContext("2d");
      k.drawImage(raw, 0, 0); k.globalCompositeOperation = "source-in"; k.fillStyle = "rgba(18,10,6,.8)"; k.fillRect(0, 0, w, h);
      for (const [dx, dy] of [[-1.2, 0], [1.2, 0], [0, -1.2], [0, 1.2], [-.9, -.9], [.9, -.9], [-.9, .9], [.9, .9]]) g.drawImage(ink, dx, dy);
      g.drawImage(raw, 0, 0); cache.set(key, c); return c;
    }
  }
  function treeSprite(kind, v) {
    return sprite(`${kind}${v}`, 76, 92, (g, w, h) => {
      g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(w / 2, h - 6, 20, 6, 0, 0, 7); g.fill();
      g.fillStyle = "#3a2618"; g.fillRect(w / 2 - 4, h - 30, 8, 26);
      if (kind === "pine") {
        const cols = ["#173d2c", "#1d4a34", "#24573d"];
        for (let i = 0; i < 3; i++) { g.fillStyle = cols[i]; g.beginPath(); const y0 = h - 26 - i * 18; g.moveTo(w / 2 - 28 + i * 5, y0); g.lineTo(w / 2, y0 - 34); g.lineTo(w / 2 + 28 - i * 5, y0); g.closePath(); g.fill(); }
        g.fillStyle = "rgba(170,255,210,.08)"; g.beginPath(); g.moveTo(w / 2, h - 86); g.lineTo(w / 2 + 14, h - 52); g.lineTo(w / 2, h - 56); g.fill();
      } else {
        const hues = [["#2b5e3a", "#3a7a4a", "#4f9a5c"], ["#335a2f", "#467a3c", "#5f9a4c"], ["#5a2f4a", "#7a3f62", "#c26a96"], ["#2e5040", "#3f6a55", "#5a8f72"]][v];
        const blobs = [[0, -44, 24], [-14, -36, 17], [14, -36, 17], [0, -58, 16], [-8, -50, 14], [10, -50, 14]];
        blobs.forEach(([dx, dy, r], i) => { g.fillStyle = hues[i % 3]; g.beginPath(); g.arc(w / 2 + dx, h + dy, r, 0, 7); g.fill(); });
        g.fillStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.arc(w / 2 - 6, h - 56, 9, 0, 7); g.fill();
        if (v === 2) for (let i = 0; i < 8; i++) { g.fillStyle = "#ffc1dd"; g.beginPath(); g.arc(w / 2 - 20 + Math.random() * 40, h - 70 + Math.random() * 40, 1.8, 0, 7); g.fill(); }
      }
    });
  }
  const rockSprite = (v) => sprite(`rock${v}`, 40, 36, (g, w, h) => {
    g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(w / 2, h - 4, 16, 5, 0, 0, 7); g.fill();
    g.fillStyle = ["#4a4446", "#3e3a3c", "#575052"][v]; g.beginPath(); g.moveTo(4, h - 4); g.lineTo(9 + v * 2, 8); g.lineTo(24, 4 + v * 3); g.lineTo(w - 4, h - 12); g.lineTo(w - 6, h - 4); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.moveTo(10, 12); g.lineTo(22, 7); g.lineTo(18, 18); g.fill();
  });
  const bambooSprite = (v) => sprite(`bamboo${v}`, 40, 96, (g, w, h) => {
    for (let i = 0; i < 3; i++) {
      const x = 8 + i * 11 + v, top = 6 + ((i + v) % 3) * 10;
      g.fillStyle = ["#4f8a3c", "#5f9a46", "#3f7a33"][i]; g.fillRect(x, top, 4, h - top - 4);
      g.fillStyle = "rgba(0,0,0,.35)"; for (let y = top + 12; y < h - 6; y += 14) g.fillRect(x, y, 4, 2);
      g.fillStyle = "#6fb04f"; g.beginPath(); g.ellipse(x + 8, top + 8, 9, 3, -0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(x - 4, top + 18, 8, 2.5, 0.5, 0, 7); g.fill();
    }
  });
  function buildingSprite(b) {
    const w = b.w * T, wallH = b.h * T, roofH = b.id === "temple" ? 74 : 48;
    return sprite(`bld${b.id}`, w + 40, wallH + roofH + 20, (g, cw, ch) => {
      const x0 = 20, wy = roofH + 10;
      g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(x0 + 4, wy + wallH - 6, w, 12);
      g.fillStyle = b.wall; g.fillRect(x0, wy, w, wallH);
      g.fillStyle = "rgba(0,0,0,.18)"; for (let x = x0 + 18; x < x0 + w; x += 36) g.fillRect(x, wy, 4, wallH);
      // windows with warm light
      for (let x = x0 + 22; x < x0 + w - 30; x += 64) { if (Math.abs(x + 12 - (x0 + w / 2)) < 30) continue; g.fillStyle = "#ffcf7a"; g.fillRect(x, wy + 18, 22, 16); g.fillStyle = "#5a3a20"; g.fillRect(x + 10, wy + 18, 2, 16); g.fillRect(x, wy + 25, 22, 2); }
      // door
      g.fillStyle = "#3a2216"; g.fillRect(x0 + w / 2 - 14, wy + wallH - 40, 28, 40);
      g.fillStyle = "#e8412f"; g.fillRect(x0 + w / 2 - 14, wy + wallH - 40, 28, 4);
      g.fillStyle = "#f2c14e"; g.beginPath(); g.arc(x0 + w / 2 + 8, wy + wallH - 20, 2, 0, 7); g.fill();
      if (b.id === "temple") { g.fillStyle = "#b8322a"; for (const px of [x0 + 26, x0 + w - 36, x0 + w / 2 - 50, x0 + w / 2 + 40]) g.fillRect(px, wy, 10, wallH); }
      // curved roof (one or two tiers)
      const roof = (y, extra, hgt) => {
        g.fillStyle = b.roof; g.beginPath();
        g.moveTo(x0 - extra, y + hgt); g.quadraticCurveTo(x0 + 10, y + hgt - 6, x0 + 20, y + 8); g.lineTo(x0 + w - 20, y + 8);
        g.quadraticCurveTo(x0 + w - 10, y + hgt - 6, x0 + w + extra, y + hgt); g.closePath(); g.fill();
        g.strokeStyle = b.trim; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x0 - extra, y + hgt); g.quadraticCurveTo(x0 + 10, y + hgt - 6, x0 + 20, y + 8); g.lineTo(x0 + w - 20, y + 8); g.quadraticCurveTo(x0 + w - 10, y + hgt - 6, x0 + w + extra, y + hgt); g.stroke();
        g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; for (let x = x0 + 8; x < x0 + w - 4; x += 7) { g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x + (x - (x0 + w / 2)) * 0.06, y + hgt - 2); g.stroke(); }
      };
      if (b.id === "temple") { roof(4, 14, 36); g.fillStyle = b.wall; g.fillRect(x0 + 40, 40, w - 80, 22); roof(34, 18, 40); }
      else roof(6, 14, roofH - 2);
    });
  }
  const lanternSprite = () => sprite("lantern", 24, 64, (g) => {
    g.fillStyle = "#2a1c14"; g.fillRect(10, 14, 4, 48); g.fillRect(4, 12, 16, 3);
    g.fillStyle = "#e8412f"; g.beginPath(); g.ellipse(12, 24, 7, 9, 0, 0, 7); g.fill();
    g.fillStyle = "#ffcf7a"; g.beginPath(); g.ellipse(12, 24, 3.5, 6, 0, 0, 7); g.fill();
    g.fillStyle = "#f2c14e"; g.fillRect(10, 14, 4, 2); g.fillRect(11, 33, 2, 5);
  });

  // ---------------- characters ----------------
  const LOOKS = {
    player: { robe: "#c0392b", trim: "#f2c14e", skin: "#f1d3b3", hair: "#141414" },
    hero1: { robe: "#b3261e", trim: "#e0b03a", skin: "#f1d3b3", hair: "#141414" },
    hero2: { robe: "#2e9c8a", trim: "#e8e0c0", skin: "#f3d9c0", hair: "#101010" },
    hero3: { robe: "#2a4a96", trim: "#d9d2c0", skin: "#f1d3b3", hair: "#141414" },
    hero4: { robe: "#7c4fb8", trim: "#d9c3f0", skin: "#f3d6bd", hair: "#1a1210" },
    hero5: { robe: "#5b7a3a", trim: "#8a5a30", skin: "#e9c7a0", hair: "#6a4a2a" },
    hero6: { robe: "#e8742a", trim: "#c0392b", skin: "#f1d3b3", hair: "#141414" },
    monk: { robe: "#e8a33d", trim: "#b8322a", skin: "#f0cfaa", hair: null },
    teacher: { robe: "#2c4f8a", trim: "#d9d2c0", skin: "#efcfae", hair: "#141414" },
    farmer: { robe: "#7a5c38", trim: "#d8b56a", skin: "#d9ad85", hair: "#2a2a2a" },
    child: { robe: "#ff7ebd", trim: "#fff2c0", skin: "#f6dcc0", hair: "#1a1a1a" },
    grandma: { robe: "#6d4c8a", trim: "#d9c3f0", skin: "#eccbb0", hair: "#b8b8c0" },
    merchant: { robe: "#2f8a5f", trim: "#f2c14e", skin: "#eccaa4", hair: "#1a1a1a" },
    keeper: { robe: "#3d5a3a", trim: "#a8c98a", skin: "#d8b08a", hair: "#555" },
    spirit: { robe: "rgba(120,255,190,.55)", trim: "#c8ffe6", skin: "rgba(210,255,235,.9)", hair: "#5fdc9a" },
    guard: { robe: "#5a6270", trim: "#e8412f", skin: "#e2bf9a", hair: "#1a1a1a" },
    hermit: { robe: "#d9d6cc", trim: "#8f9bff", skin: "#ecd0b4", hair: "#f4f4f4" },
    guide: { robe: "#1f7f86", trim: "#f2c14e", skin: "#efcfae", hair: "#1a1a1a" },
    woodcutter: { robe: "#4f6b3a", trim: "#c9a45a", skin: "#d8b08a", hair: "#6a4a2a" },
    smith: { robe: "#4a3a34", trim: "#e8873a", skin: "#d9ad85", hair: "#1a1a1a" },
  };
  // painted people on the map (img/people): the village NPCs and your chosen hero. Falls back to the drawn figure when there is no sprite.
  const NPC_SPRITE = { guide: "afu", woodcutter: "zhou", smith: "smith", forgemaster: "forgemaster", scholar: "scholar", teacher: "teacher", oldmonk: "oldmonk", merchant: "merchant", vendor: "vendor", boatman: "boatman", taoist: "taoist", bull: "bull", madam: "madam", child: "child", guard: "guard", monk: "monk", farmer: "farmer", grandma: "grandma", keeper: "keeper", hermit: "hermit", pageboy: "pageboy", pilgrim: "pilgrim", tourist: "tourist", traveler: "traveler", shepherd: "shepherd", apprentice: "apprentice" };
  const spriteCache = {};
  const spriteImg = (id) => { if (!id || !window.Fighters?.hasPerson(id)) return null; return spriteCache[id] || (spriteCache[id] = Object.assign(new Image(), { src: `img/people/${id}.webp` })); };
  function drawSprite(g, x, y, im, dir, t, moving, s) {
    if (!im.complete || !im.naturalWidth) return false;
    const h = 66 * s, w = h * im.naturalWidth / im.naturalHeight, bob = moving ? Math.abs(Math.sin(t * 11)) * 2.4 : Math.sin(t * 2.2) * 0.7;
    g.save(); g.translate(x, y);
    g.fillStyle = "rgba(0,0,0,.38)"; g.beginPath(); g.ellipse(0, 0, 13 * s, 4.5 * s, 0, 0, 7); g.fill();
    g.translate(0, -bob); if (dir === "left") g.scale(-1, 1);
    g.drawImage(im, -w / 2, -h, w, h); g.restore(); return true;
  }
  function drawChar(g, x, y, look, dir, t, moving, s = 1, sid = null) {
    const sp = spriteImg(sid); if (sp && drawSprite(g, x, y, sp, dir, t, moving, s)) return;
    const L = LOOKS[look] || LOOKS.player, isMe = look === "player" || /^hero\d$/.test(look);
    const float = look === "spirit" ? Math.sin(t * 2) * 4 - 6 : 0;
    const bob = moving ? Math.abs(Math.sin(t * 11)) * 2.2 : Math.sin(t * 2.2) * 0.6;
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = look === "spirit" ? "rgba(120,255,190,.25)" : "rgba(0,0,0,.38)"; g.beginPath(); g.ellipse(0, 0, 11, 4, 0, 0, 7); g.fill();
    g.translate(0, float - bob);
    if (moving && look !== "spirit") { const sw = Math.sin(t * 11) * 3; g.fillStyle = "#1a1410"; g.fillRect(-6 + sw, -6, 4, 6); g.fillRect(2 - sw, -6, 4, 6); }
    if (look === "spirit") { g.shadowColor = "#7dffc4"; g.shadowBlur = 18; }
    // robe
    const wide = look === "merchant" ? 4 : 0;
    g.fillStyle = L.robe; g.beginPath(); g.moveTo(-8 - wide, -27); g.lineTo(8 + wide, -27); g.lineTo(11 + wide, -4); g.quadraticCurveTo(0, -1, -11 - wide, -4); g.closePath(); g.fill();
    g.strokeStyle = "rgba(18,10,6,.85)"; g.lineWidth = 1.3; g.stroke();
    g.fillStyle = "rgba(0,0,0,.2)"; g.beginPath(); g.moveTo(1, -27); g.lineTo(8 + wide, -27); g.lineTo(11 + wide, -4); g.quadraticCurveTo(5, -2, 1, -3); g.closePath(); g.fill();
    if (dir !== "up") { g.strokeStyle = L.trim; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-4, -27); g.lineTo(0, -21); g.lineTo(4, -27); g.stroke(); }
    g.fillStyle = L.trim; g.fillRect(-9 - wide, -15, 18 + wide * 2, 3);
    if (dir !== "up") { g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -26); g.lineTo(-3, -16); g.stroke(); }
    // arms
    const swing = moving ? Math.sin(t * 11) * 3 : 0;
    g.fillStyle = L.robe; g.strokeStyle = "rgba(18,10,6,.85)"; g.lineWidth = 1.1;
    g.beginPath(); g.ellipse(-10 - wide, -18 + swing, 3.5, 7, 0.2, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(10 + wide, -18 - swing, 3.5, 7, -0.2, 0, 7); g.fill(); g.stroke();
    g.fillStyle = L.skin; g.beginPath(); g.arc(-10.5 - wide, -11 + swing, 2.2, 0, 7); g.arc(10.5 + wide, -11 - swing, 2.2, 0, 7); g.fill();
    // props
    if (look === "keeper" || look === "hermit") { g.strokeStyle = "#6b4a2a"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(14, -34); g.lineTo(13, 0); g.stroke(); }
    if (look === "guard") { g.strokeStyle = "#999"; g.lineWidth = 2; g.beginPath(); g.moveTo(14, -46); g.lineTo(14, 0); g.stroke(); g.fillStyle = "#ddd"; g.beginPath(); g.moveTo(14, -52); g.lineTo(11, -44); g.lineTo(17, -44); g.fill(); g.fillStyle = "#e8412f"; g.fillRect(12, -44, 4, 4); }
    if (look === "guide") { g.strokeStyle = "#6b4a2a"; g.lineWidth = 2; g.beginPath(); g.moveTo(13, -48); g.lineTo(12, -2); g.stroke(); g.fillStyle = "#e8412f"; g.beginPath(); g.moveTo(13, -48); g.lineTo(26, -43); g.lineTo(13, -38); g.fill(); g.fillStyle = "#f2c14e"; g.font = "bold 7px serif"; g.fillText("字", 18, -41); }
    if (look === "grandma") { g.strokeStyle = "#6b4a2a"; g.lineWidth = 2; g.beginPath(); g.moveTo(-13, -16); g.lineTo(-15, 0); g.stroke(); }
    // head
    const hy = -34;
    g.fillStyle = L.skin; g.beginPath(); g.arc(0, hy, 8, 0, 7); g.fill(); g.strokeStyle = "rgba(18,10,6,.85)"; g.lineWidth = 1.3; g.stroke();
    // face
    if (dir !== "up") {
      const ox = dir === "left" ? -3 : dir === "right" ? 3 : 0;
      g.fillStyle = "#1a1a1a"; g.fillRect(-3.5 + ox, hy - 1, 2, 2.4); g.fillRect(1.5 + ox, hy - 1, 2, 2.4);
      if (look === "child" || isMe) { g.fillStyle = "rgba(255,120,140,.45)"; g.fillRect(-6 + ox, hy + 2, 3, 2); g.fillRect(3 + ox, hy + 2, 3, 2); }
      if (look === "hermit" || look === "teacher") { g.fillStyle = look === "hermit" ? "#f4f4f4" : "#222"; g.beginPath(); g.moveTo(-4 + ox, hy + 4); g.lineTo(4 + ox, hy + 4); g.lineTo(ox, hy + (look === "hermit" ? 18 : 10)); g.fill(); }
    }
    // hair & hats
    if (L.hair && look !== "spirit") { g.fillStyle = L.hair; g.beginPath(); g.arc(0, hy - 2, 8.3, Math.PI * 1.05, Math.PI * 1.95); g.fill(); if (dir === "up") { g.beginPath(); g.arc(0, hy, 8.2, 0, 7); g.fill(); } }
    if (isMe) { g.fillStyle = L.hair; g.beginPath(); g.arc(0, hy - 10, 3.5, 0, 7); g.fill(); g.fillStyle = "#e8412f"; g.fillRect(-1, hy - 13, 2, 3); }
    if (look === "monk") { g.fillStyle = "rgba(0,0,0,.25)"; for (const [a, b] of [[-3, -5], [0, -6], [3, -5]]) g.fillRect(a, hy + b, 1.4, 1.4); }
    if (look === "teacher") { g.fillStyle = "#111"; g.fillRect(-9, hy - 11, 18, 5); g.fillRect(-5, hy - 16, 10, 6); g.fillRect(-14, hy - 10, 5, 2); g.fillRect(9, hy - 10, 5, 2); }
    if (look === "farmer") { g.fillStyle = "#d8b56a"; g.beginPath(); g.moveTo(-15, hy - 3); g.lineTo(0, hy - 15); g.lineTo(15, hy - 3); g.closePath(); g.fill(); g.strokeStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.moveTo(-8, hy - 6); g.lineTo(8, hy - 6); g.stroke(); }
    if (look === "child") { g.fillStyle = L.hair; g.beginPath(); g.arc(-7, hy - 7, 3.5, 0, 7); g.arc(7, hy - 7, 3.5, 0, 7); g.fill(); g.fillStyle = "#e8412f"; g.fillRect(-8, hy - 4, 3, 2); g.fillRect(5, hy - 4, 3, 2); }
    if (look === "grandma") { g.fillStyle = L.hair; g.beginPath(); g.arc(0, hy - 9, 4.5, 0, 7); g.fill(); g.fillStyle = "#b98bff"; g.fillRect(-4, hy - 10, 8, 1.5); }
    if (look === "merchant") { g.fillStyle = "#1a1a1a"; g.beginPath(); g.arc(0, hy - 4, 8.5, Math.PI, 0); g.fill(); g.fillStyle = "#e8412f"; g.beginPath(); g.arc(0, hy - 12, 2.2, 0, 7); g.fill(); }
    if (look === "keeper") { g.fillStyle = "#2c442a"; g.beginPath(); g.arc(0, hy - 1, 10, Math.PI * 0.95, Math.PI * 2.05); g.fill(); }
    if (look === "guard") { g.fillStyle = "#7a8290"; g.beginPath(); g.arc(0, hy - 3, 9, Math.PI, 0); g.fill(); g.fillStyle = "#e8412f"; g.beginPath(); g.moveTo(-2, hy - 12); g.lineTo(2, hy - 12); g.lineTo(0, hy - 19); g.fill(); }
    if (look === "hermit") { g.fillStyle = L.hair; g.beginPath(); g.arc(0, hy - 9, 3.2, 0, 7); g.fill(); }
    if (look === "guide") { g.fillStyle = "#1a1a1a"; g.beginPath(); g.arc(0, hy - 10, 3.5, 0, 7); g.fill(); g.fillStyle = "#f2c14e"; g.fillRect(-8, hy - 6, 16, 2); }
    if (look === "spirit") { g.fillStyle = L.hair; for (let i = 0; i < 6; i++) { const a = Math.PI + i * Math.PI / 5; g.beginPath(); g.ellipse(Math.cos(a) * 9, hy + Math.sin(a) * 9, 5, 2.4, a, 0, 7); g.fill(); } }
    g.restore();
  }
  function drawBuddha(g, x, y, t) {
    const glow = 0.55 + Math.sin(t * 1.5) * 0.15;
    g.save(); g.translate(x, y);
    // halo
    const hg = g.createRadialGradient(0, -86, 10, 0, -86, 70); hg.addColorStop(0, `rgba(255,214,120,${glow})`); hg.addColorStop(1, "rgba(255,214,120,0)");
    g.fillStyle = hg; g.beginPath(); g.arc(0, -86, 70, 0, 7); g.fill();
    g.strokeStyle = `rgba(255,220,140,${glow})`; g.lineWidth = 2.5; g.beginPath(); g.arc(0, -86, 40 + Math.sin(t) * 2, 0, 7); g.stroke();
    // lotus base
    g.fillStyle = "#4a2f2f"; g.fillRect(-50, -18, 100, 18);
    for (let i = -4; i <= 4; i++) { g.fillStyle = i % 2 ? "#e87fa3" : "#ff9ec0"; g.beginPath(); g.ellipse(i * 11, -20, 7, 12, i * 0.12, 0, 7); g.fill(); }
    // body
    const gold = g.createLinearGradient(-40, -120, 40, -20); gold.addColorStop(0, "#ffe7a0"); gold.addColorStop(0.5, "#e0a83a"); gold.addColorStop(1, "#9a6a1e");
    g.fillStyle = gold;
    g.beginPath(); g.ellipse(0, -30, 44, 16, 0, 0, 7); g.fill();               // crossed legs
    g.beginPath(); g.moveTo(-26, -34); g.quadraticCurveTo(-32, -80, 0, -84); g.quadraticCurveTo(32, -80, 26, -34); g.closePath(); g.fill(); // torso
    g.beginPath(); g.ellipse(0, -36, 14, 7, 0, 0, 7); g.fillStyle = "#c9902e"; g.fill(); // hands in lap
    g.fillStyle = gold; g.beginPath(); g.arc(0, -98, 17, 0, 7); g.fill();       // head
    g.beginPath(); g.arc(0, -116, 7, 0, 7); g.fill();                           // ushnisha
    g.fillStyle = "#7a5212"; for (let i = -2; i <= 2; i++) for (let j = 0; j < 2; j++) { g.beginPath(); g.arc(i * 6, -108 - j * 5, 1.6, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(-17, -95, 3, 8, 0, 0, 7); g.ellipse(17, -95, 3, 8, 0, 0, 7); g.fill(); // ears
    g.strokeStyle = "#6a4510"; g.lineWidth = 1.5; g.beginPath(); g.arc(-6, -99, 3, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); g.arc(6, -99, 3, 0.2, Math.PI - 0.2); g.stroke();
    g.beginPath(); g.arc(0, -90, 4, 0.3, Math.PI - 0.3); g.stroke();
    g.fillStyle = "#e8412f"; g.beginPath(); g.arc(0, -105, 1.6, 0, 7); g.fill();
    g.restore();
  }

  // ---------------- scenery draw ----------------
  function drawObject(o, t) {
    const g = cx;
    switch (o.kind) {
      case "tree": case "pine": { const s = treeSprite(o.kind, o.v); const k = o.s || 1; g.drawImage(s, o.x - 38 * k, o.y - 88 * k, 76 * k, 92 * k); break; }
      case "rock": g.drawImage(rockSprite(o.v), o.x - 20, o.y - 34); break;
      case "bamboo": g.drawImage(bambooSprite(o.v), o.x - 20, o.y - 94); break;
      case "lantern": g.drawImage(lanternSprite(), o.x - 12, o.y - 62); break;
      case "mushroom": {
        const pulse = 0.6 + Math.sin(t * 2 + o.x) * 0.25, sets = [[[-7, 0, 7], [4, 2, 5], [10, -1, 4]], [[0, 0, 8], [-9, 3, 4]], [[-5, 1, 5], [5, 0, 6], [12, 3, 3]]][o.v % 3];
        g.save(); g.translate(o.x, o.y - 2);
        const hg = g.createRadialGradient(0, -8, 1, 0, -8, 26); hg.addColorStop(0, o.c + "55"); hg.addColorStop(1, o.c + "00"); g.fillStyle = hg; g.globalAlpha = pulse; g.beginPath(); g.arc(0, -8, 26, 0, 7); g.fill(); g.globalAlpha = 1;
        for (const [dx, dy, r] of sets) { g.fillStyle = "#d9d3c0"; g.fillRect(dx - 1.5, dy - r * 0.9, 3, r * 0.9); g.fillStyle = o.c; g.globalAlpha = 0.75 + pulse * 0.25; g.beginPath(); g.ellipse(dx, dy - r * 0.9, r, r * 0.62, 0, Math.PI, 0); g.fill(); g.globalAlpha = 1; g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(dx - r * 0.35, dy - r * 1.25, 2, 2); }
        g.restore(); break;
      }
      case "building": {
        const b = o.b, s = buildingSprite(b), roofH = b.id === "temple" ? 74 : 48;
        g.drawImage(s, b.x * T - 20, b.y * T - roofH - 10);
        // sign board: readable once you know the word
        const known = Engine.has(b.sign), sx = (b.x + b.w / 2) * T, sy = b.y * T - (b.id === "temple" ? 4 : 2);
        const sw = 22 + b.sign.length * 20;
        g.fillStyle = "#1a0e0a"; g.fillRect(sx - sw / 2 - 3, sy - 15, sw + 6, 30);
        g.strokeStyle = "#f2c14e"; g.lineWidth = 1.5; g.strokeRect(sx - sw / 2, sy - 12, sw, 24);
        g.font = `20px "Ma Shan Zheng", KaiTi, serif`; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillStyle = known ? "#ffe7a0" : "rgba(255,231,160,.35)"; g.fillText(known ? b.sign : "？".repeat(b.sign.length), sx, sy + 1);
        break;
      }
      case "buddha": drawBuddha(g, o.x, o.y, t); break;
      case "well": {
        g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(o.x, o.y - 6, 30, 10, 0, 0, 7); g.fill();
        g.fillStyle = "#5a5a66"; g.beginPath(); g.ellipse(o.x, o.y - 22, 28, 12, 0, 0, 7); g.fill(); g.fillRect(o.x - 28, o.y - 22, 56, 16); g.beginPath(); g.ellipse(o.x, o.y - 6, 28, 10, 0, 0, Math.PI); g.fill();
        g.fillStyle = "#0b1a2c"; g.beginPath(); g.ellipse(o.x, o.y - 22, 20, 7, 0, 0, 7); g.fill();
        g.fillStyle = `rgba(150,200,255,${0.25 + Math.sin(t * 2) * 0.1})`; g.beginPath(); g.ellipse(o.x, o.y - 22, 12, 3, 0, 0, 7); g.fill();
        g.fillStyle = "#3e2a1a"; g.fillRect(o.x - 26, o.y - 58, 5, 38); g.fillRect(o.x + 21, o.y - 58, 5, 38);
        g.fillStyle = "#6b2a22"; g.beginPath(); g.moveTo(o.x - 34, o.y - 54); g.lineTo(o.x, o.y - 72); g.lineTo(o.x + 34, o.y - 54); g.fill();
        break;
      }
      case "bigtree": {
        g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.ellipse(o.x, o.y, 60, 16, 0, 0, 7); g.fill();
        g.fillStyle = "#3a2618"; g.beginPath(); g.moveTo(o.x - 22, o.y); g.quadraticCurveTo(o.x - 10, o.y - 60, o.x - 14, o.y - 110); g.lineTo(o.x + 14, o.y - 110); g.quadraticCurveTo(o.x + 10, o.y - 60, o.x + 22, o.y); g.fill();
        const glow = 0.5 + Math.sin(t * 1.2) * 0.2;
        [[0, -150, 60, "#1f5a3c"], [-50, -125, 42, "#246a44"], [50, -125, 42, "#246a44"], [-25, -175, 40, "#2f7a50"], [28, -172, 40, "#2f7a50"], [0, -195, 32, "#3a8a5c"]]
          .forEach(([dx, dy, r, c]) => { g.fillStyle = c; g.beginPath(); g.arc(o.x + dx, o.y + dy, r, 0, 7); g.fill(); });
        for (let i = 0; i < 14; i++) { const a = i * 2.4 + t * 0.3; g.fillStyle = `rgba(160,255,200,${glow * 0.6})`; g.beginPath(); g.arc(o.x + Math.cos(a) * 55, o.y - 150 + Math.sin(a * 1.3) * 45, 2, 0, 7); g.fill(); }
        // paper charms on the trunk
        g.fillStyle = "#e8412f"; g.fillRect(o.x - 4, o.y - 70, 8, 16); g.fillStyle = "#f2c14e"; g.fillRect(o.x - 1, o.y - 54, 2, 10);
        break;
      }
      case "volcano": {
        const lava = 0.6 + Math.sin(t * 3) * 0.2;
        g.fillStyle = "#1e1a1a"; g.beginPath(); g.moveTo(o.x - 150, o.y); g.lineTo(o.x - 40, o.y - 190); g.lineTo(o.x + 40, o.y - 190); g.lineTo(o.x + 150, o.y); g.closePath(); g.fill();
        g.fillStyle = "#2c2424"; g.beginPath(); g.moveTo(o.x - 40, o.y - 190); g.lineTo(o.x - 70, o.y); g.lineTo(o.x - 150, o.y); g.closePath(); g.fill();
        g.fillStyle = `rgba(255,90,30,${lava})`; g.beginPath(); g.ellipse(o.x, o.y - 190, 40, 9, 0, 0, 7); g.fill();
        g.strokeStyle = `rgba(255,120,40,${lava})`; g.lineWidth = 5; g.beginPath(); g.moveTo(o.x + 10, o.y - 186); g.quadraticCurveTo(o.x + 30, o.y - 120, o.x + 18, o.y - 60); g.stroke();
        g.lineWidth = 3; g.beginPath(); g.moveTo(o.x - 15, o.y - 186); g.quadraticCurveTo(o.x - 32, o.y - 130, o.x - 50, o.y - 80); g.stroke();
        for (let i = 0; i < 3; i++) { const p = (t * 0.25 + i / 3) % 1; g.fillStyle = `rgba(90,80,80,${0.4 * (1 - p)})`; g.beginPath(); g.arc(o.x + Math.sin(i + t) * 20 * p, o.y - 200 - p * 120, 18 + p * 40, 0, 7); g.fill(); }
        break;
      }
      case "stall": {
        const col = ["#e8412f", "#3fe0a8", "#f2c14e"][o.v];
        g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(o.x - 46, o.y - 6, 92, 10);
        g.fillStyle = "#5a3a22"; g.fillRect(o.x - 44, o.y - 26, 88, 22);
        for (let i = 0; i < 7; i++) { g.fillStyle = ["#ffcf7a", "#ff7ebd", "#8f9bff", "#3fe0a8"][(i + o.v) % 4]; g.beginPath(); g.arc(o.x - 36 + i * 12, o.y - 28, 5, 0, 7); g.fill(); }
        g.fillStyle = "#3a2618"; g.fillRect(o.x - 44, o.y - 70, 4, 46); g.fillRect(o.x + 40, o.y - 70, 4, 46);
        for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? col : "#efe6d2"; g.beginPath(); g.moveTo(o.x - 50 + i * 16.6, o.y - 74); g.lineTo(o.x - 50 + (i + 1) * 16.6, o.y - 74); g.lineTo(o.x - 50 + (i + 1) * 16.6, o.y - 62); g.quadraticCurveTo(o.x - 50 + (i + 0.5) * 16.6, o.y - 56, o.x - 50 + i * 16.6, o.y - 62); g.fill(); }
        break;
      }
      case "arch": {
        const locked = (o.chapter || 0) > (adv().chapter || 0);
        g.fillStyle = "#6b1f18"; g.fillRect(o.x - 40, o.y - 78, 8, 78); g.fillRect(o.x + 32, o.y - 78, 8, 78);
        g.fillStyle = "#2a1410"; g.fillRect(o.x - 50, o.y - 86, 100, 10); g.fillStyle = "#e8412f"; g.fillRect(o.x - 46, o.y - 72, 92, 6);
        g.fillStyle = "#1a0e0a"; g.fillRect(o.x - 24, o.y - 70, 48, 24); g.strokeStyle = "#f2c14e"; g.lineWidth = 1.5; g.strokeRect(o.x - 22, o.y - 68, 44, 20);
        g.font = `17px "Ma Shan Zheng", KaiTi, serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffe7a0"; g.fillText(o.label, o.x, o.y - 57);
        if (locked) {
          g.fillStyle = "#4a2c1a"; g.fillRect(o.x - 32, o.y - 44, 64, 40);
          g.fillStyle = `rgba(232,65,47,${0.6 + Math.sin(t * 3) * 0.3})`; g.beginPath(); g.arc(o.x, o.y - 30, 7, 0, 7); g.fill();
          g.fillStyle = "#fff"; g.font = `9px "Ma Shan Zheng", serif`; g.fillText("封", o.x, o.y - 30);
          g.fillStyle = "#ffe7a0"; g.font = `12px "Ma Shan Zheng", KaiTi, serif`; g.fillText(window.CHAPTERS[o.chapter - 1]?.zh || "", o.x, o.y - 12);
        }
        break;
      }
      case "gate": {
        const open = isGateOpen(o.id), word = GATES[o.id].word, known = Engine.has(word);
        g.fillStyle = "#6b1f18"; g.fillRect(o.x - 40, o.y - 78, 8, 78); g.fillRect(o.x + 32, o.y - 78, 8, 78);
        g.fillStyle = "#2a1410"; g.fillRect(o.x - 50, o.y - 86, 100, 10); g.fillStyle = "#e8412f"; g.fillRect(o.x - 46, o.y - 72, 92, 6);
        g.fillStyle = "#1a0e0a"; g.fillRect(o.x - 24, o.y - 70, 48, 24); g.strokeStyle = "#f2c14e"; g.lineWidth = 1.5; g.strokeRect(o.x - 22, o.y - 68, 44, 20);
        g.font = `17px "Ma Shan Zheng", KaiTi, serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = known ? "#ffe7a0" : "rgba(255,231,160,.4)"; g.fillText(known ? word : "？？", o.x, o.y - 57);
        if (!open) {
          g.fillStyle = "#4a2c1a"; g.fillRect(o.x - 32, o.y - 44, 64, 40);
          g.strokeStyle = "rgba(0,0,0,.4)"; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(o.x - 32 + i * 16, o.y - 44); g.lineTo(o.x - 32 + i * 16, o.y - 4); g.stroke(); }
          g.fillStyle = `rgba(232,65,47,${0.6 + Math.sin(t * 3) * 0.3})`; g.beginPath(); g.arc(o.x, o.y - 24, 7, 0, 7); g.fill();
          g.fillStyle = "#fff"; g.font = `9px "Ma Shan Zheng", serif`; g.fillText("封", o.x, o.y - 24);
        }
        break;
      }
    }
  }

  // ---------------- state ----------------
  const adv = () => Engine.state.adv;
  const isGateOpen = (id) => !!window.HF_GOD || !!adv().gates[id];
  function applyGates() { if (Z?.id !== "village") return; for (const [id, g] of Object.entries(GATES)) for (const [x, y] of g.tiles) set(x, y, isGateOpen(id) ? G.PATH : G.GATE); }

  const player = { x: SPAWN.x, y: SPAWN.y, dir: "down", moving: false, stepT: 0 };
  const allNpcs = window.NPCS.map(n => ({ ...n, zone: zoneOf(n), px: n.x * T, py: n.y * T, dir: "down", baseX: n.x * T }));
  let npcs = [];                 // the villagers of the zone you are in
  let lockedAt = -9;
  let trans = null;              // a trip between zones: { p: 0..1, portal, swapped }
  const keys = new Set();
  let active = false, raf = 0, last = 0, near = null, saveT = 0;
  let cam = { x: SPAWN.x, y: SPAWN.y }, zoom = 1.4, VW = 0, VH = 0, DPR = 1;
  const particles = [];
  const lightCv = document.createElement("canvas"), lc = lightCv.getContext("2d");
  // mist and lantern glow are soft gradients: draw them at half resolution and blit once (was ~7 + one-per-light full-screen fills)
  const mistCv = document.createElement("canvas"), mc = mistCv.getContext("2d"), glowCv = document.createElement("canvas"), gc = glowCv.getContext("2d");

  function resize() {
    const r = cv.getBoundingClientRect();
    VW = r.width; VH = r.height;
    // fill-rate bound (several full-screen passes a frame): keep the backing store near 2.4 MP, never below CSS resolution
    DPR = Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(2.4e6 / Math.max(1, VW * VH))));
    cv.width = VW * DPR; cv.height = VH * DPR;
    lightCv.width = Math.max(1, Math.ceil(VW / 2)); lightCv.height = Math.max(1, Math.ceil(VH / 2));
    for (const c of [mistCv, glowCv]) { c.width = lightCv.width; c.height = lightCv.height; }
    zoom = Math.max(1.1, Math.min(2, VH / 560));
    // vignette + paper grain baked into one screen-sized layer: one blit a frame instead of two full-screen passes
    atmosphere(); veil.width = cv.width; veil.height = cv.height;
    const v = veil.getContext("2d"); v.drawImage(vignette, 0, 0, veil.width, veil.height);
    v.globalAlpha = 0.9; v.fillStyle = v.createPattern(grain, "repeat"); v.fillRect(0, 0, veil.width, veil.height);
  }

  // Walls, water, scenery: these are solid.
  // if a spot is blocked, the nearest free spot within ~3 tiles (arrival points, teleports, old saves)
  function unstick(x, y) {
    if (!blocked(x, y)) return [x, y];
    for (let r = 4; r <= 100; r += 4) for (let a = 0; a < 16; a++) { const nx = x + Math.cos(a * Math.PI / 8) * r, ny = y + Math.sin(a * Math.PI / 8) * r; if (!blocked(nx, ny)) return [nx, ny]; }
    return [x, y];
  }
  function blocked(x, y) {
    for (const [ox, oy] of [[-8, -7], [8, -7], [-8, 1], [8, 1]]) if (SOLID.has(at(Math.floor((x + ox) / T), Math.floor((y + oy) / T)))) return true;
    return false;
  }

  // Villagers are SOFT: they never freeze you. If you touch one (or one wanders onto you) you are eased out
  // of it and slide around it, so you can always walk past. dx, dy = the direction you are walking.
  const NPC_R = 14, NPC_PUSH = 4;   // contact radius, and the most we move you per frame so it never pops
  function separateFromNpcs(dx, dy) {
    for (const n of npcs) {
      if (n.id === "buddha") continue;
      let ax = player.x - n.px, ay = player.y - n.py, d = Math.hypot(ax, ay);
      if (d >= NPC_R) continue;
      if (d < 0.01) { ax = 0; ay = 1; d = 1; }                       // exactly on top of each other: step down
      const ux = ax / d, uy = ay / d, out = Math.min(NPC_R - d, NPC_PUSH);
      const tx = -uy, ty = ux;                                        // sideways around the villager
      let side = dx * tx + dy * ty;                                    // which way we are trying to go round
      side = Math.abs(side) < 0.2 ? (tx >= 0 ? 1 : -1) : Math.sign(side);
      // slide round (in the direction we're walking), else the other way, else just straight out; never into a wall
      for (const [sx, k] of [[side, 1], [-side, 1], [0, 0]]) {
        const nx = player.x + ux * out + tx * sx * out * k, ny = player.y + uy * out + ty * sx * out * k;
        if (!blocked(nx, ny)) { player.x = nx; player.y = ny; break; }
      }
    }
  }

  function update(dt, t) {
    const talking = window.Talk?.isOpen;
    let dx = 0, dy = 0;
    if (!talking && !trans) {
      if (keys.has("arrowleft") || keys.has("a")) dx--;
      if (keys.has("arrowright") || keys.has("d")) dx++;
      if (keys.has("arrowup") || keys.has("w")) dy--;
      if (keys.has("arrowdown") || keys.has("s")) dy++;
    }
    player.moving = !!(dx || dy);
    if (player.moving) {
      const len = Math.hypot(dx, dy), sp = (keys.has("shift") ? 230 : 150) * dt;
      const nx = player.x + dx / len * sp, ny = player.y + dy / len * sp;
      if (!blocked(nx, player.y)) player.x = nx;
      if (!blocked(player.x, ny)) player.y = ny;
      separateFromNpcs(dx / len, dy / len);
      player.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
      player.stepT -= dt;
      if (player.stepT <= 0) { player.stepT = keys.has("shift") ? 0.2 : 0.3; Sfx.step(at(Math.floor(player.x / T), Math.floor(player.y / T))); }
    }
    if (trans) stepTrip(dt);
    else if (player.moving) {
      const tx = Math.floor(player.x / T), ty = Math.floor(player.y / T);
      const hit = (Z.def.portals || []).find(p => tx >= p.x0 && tx <= p.x1 && ty >= p.y0 && ty <= p.y1);
      if (hit) {
        const shut = window.HF_GOD ? null : hit.gate && !isGateOpen(hit.gate) ? "" : hit.chapter && (adv().chapter || 0) < hit.chapter ? `🔒 This road opens in chapter ${hit.chapter}.` : null;
        if (shut === null && hit.chapter && !window.HF_GOD && window.Pro?.blocked(hit.chapter)) { if (t - lockedAt > 3) { lockedAt = t; Pro.show(); } }
        else if (shut === null) travel(hit); else if (shut && t - lockedAt > 3) { lockedAt = t; try { UI.toast(shut, "gold"); } catch {} }
      }
    }
    // gentle idle wander for the child; spirit floats in place
    for (const n of npcs) if (n.id === "child") { n.px = n.baseX + Math.sin(t * 0.5) * 14; n.dir = Math.cos(t * 0.5) > 0 ? "right" : "left"; }
    if (!talking && !player.moving) separateFromNpcs(0, 0);
    // NPCs turn toward a nearby player
    near = null; let nd = 1e9;
    for (const n of npcs) {
      const d = n.id === "buddha" ? Math.hypot(n.px - player.x, n.py - player.y) - 50 : Math.hypot(n.px - player.x, n.py - player.y);
      if (d < 56 && d < nd) { nd = d; near = n; }
      if (d < 120 && n.id !== "child" && n.id !== "buddha") { const ax = player.x - n.px, ay = player.y - n.py; n.dir = Math.abs(ax) > Math.abs(ay) ? (ax < 0 ? "left" : "right") : (ay < 0 ? "up" : "down"); }
    }
    // camera
    const k = 1 - Math.pow(0.001, dt);
    cam.x += (player.x - cam.x) * k; cam.y += (player.y - 20 - cam.y) * k;
    const hw = VW / zoom / 2, hh = VH / zoom / 2;
    cam.x = Math.max(hw, Math.min(W * T - hw, cam.x)); cam.y = Math.max(hh, Math.min(H * T - hh, cam.y));
    // ambient particles: fireflies in the forest & by the river, embers on the volcano
    if (particles.length < 160) {
      const vx0 = cam.x - hw, vy0 = cam.y - hh;
      const px = vx0 + Math.random() * hw * 2, py = vy0 + Math.random() * hh * 2, tx = Math.floor(px / T), ty = Math.floor(py / T);
      const amb = Z.def.ambient(tx, ty);
      if (amb === "ember") particles.push({ x: px, y: py, vx: (Math.random() - 0.5) * 10, vy: -20 - Math.random() * 30, life: 2 + Math.random() * 2, max: 4, c: "255,120,40", r: 1.6 });
      else if (amb === "firefly") particles.push({ x: px, y: py, vx: 0, vy: 0, life: 3 + Math.random() * 4, max: 7, c: "190,255,150", r: 1.4, ff: Math.random() * 9 });
      else if (amb === "snow") particles.push({ x: px, y: py, vx: (Math.random() - 0.5) * 8, vy: 18 + Math.random() * 18, life: 3 + Math.random() * 3, max: 5, c: "235,245,255", r: 1.7 });
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt;
      if (p.ff !== undefined) { p.vx += (Math.random() - 0.5) * 30 * dt; p.vy += (Math.random() - 0.5) * 30 * dt; p.vx *= 0.98; p.vy *= 0.98; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    // remember where you are
    saveT += dt;
    if (saveT > 4) { saveT = 0; Object.assign(adv(), { x: player.x, y: player.y, dir: player.dir, zone: Z.id }); Engine.save(); }
  }

  // atmosphere: an ink-black vignette and a faint paper grain, drawn over the finished scene
  let vignette = null, grain = null;
  const veil = document.createElement("canvas");
  function atmosphere() {
    if (vignette) return;
    vignette = document.createElement("canvas"); vignette.width = 256; vignette.height = 256;
    const v = vignette.getContext("2d"), gr = v.createRadialGradient(128, 128, 60, 128, 128, 182);
    gr.addColorStop(0, "rgba(4,6,10,0)"); gr.addColorStop(1, "rgba(4,6,10,.72)"); v.fillStyle = gr; v.fillRect(0, 0, 256, 256);
    grain = document.createElement("canvas"); grain.width = 128; grain.height = 128;
    const n = grain.getContext("2d"), id = n.createImageData(128, 128);
    for (let i = 0; i < id.data.length; i += 4) { const v2 = 128 + Math.random() * 127; id.data[i] = id.data[i + 1] = id.data[i + 2] = v2; id.data[i + 3] = Math.random() * 16; }
    n.putImageData(id, 0, 0);
  }
  function draw(t) {
    const g = cx;
    atmosphere();
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = "#0a0f0c"; g.fillRect(0, 0, VW, VH);
    const hw = VW / zoom / 2, hh = VH / zoom / 2, vx0 = cam.x - hw, vy0 = cam.y - hh;
    g.setTransform(DPR * zoom, 0, 0, DPR * zoom, -vx0 * DPR * zoom, -vy0 * DPR * zoom);
    g.imageSmoothingEnabled = true;
    const sx = Math.max(0, Math.floor(vx0)), sy = Math.max(0, Math.floor(vy0)), sw = Math.min(W * T - sx, Math.ceil(hw * 2) + 2), sh = Math.min(H * T - sy, Math.ceil(hh * 2) + 2);
    g.drawImage(ground, sx, sy, sw, sh, sx, sy, sw, sh);
    // water shimmer
    const tx0 = Math.floor(vx0 / T), wr = Z.def.water || [1, 0], ty0 = Math.max(wr[0], Math.floor(vy0 / T)), tx1 = Math.ceil((vx0 + hw * 2) / T), ty1 = Math.min(wr[1], Math.ceil((vy0 + hh * 2) / T));
    g.lineWidth = 1.5;
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      if (at(x, y) !== G.WATER) continue;
      const a = 0.12 + 0.12 * Math.sin(t * 1.7 + x * 0.9 + y * 1.7);
      g.strokeStyle = `rgba(170,215,255,${a})`; const ox = (t * 12 + x * 13) % T;
      g.beginPath(); g.moveTo(x * T + ox * 0.5, y * T + 10); g.lineTo(x * T + ox * 0.5 + 10, y * T + 10); g.stroke();
      g.beginPath(); g.moveTo(x * T + ((ox + 16) % T) * 0.6, y * T + 24); g.lineTo(x * T + ((ox + 16) % T) * 0.6 + 7, y * T + 24); g.stroke();
    }
    if (Z.def.lava) for (let y = Math.max(0, Math.floor(vy0 / T)); y <= Math.min(H - 1, Math.ceil((vy0 + hh * 2) / T)); y++) for (let x = Math.max(0, tx0); x <= Math.min(W - 1, tx1); x++) {
      if (at(x, y) !== G.LAVA) continue;
      g.fillStyle = `rgba(255,${130 + Math.sin(t * 2 + x) * 40 | 0},40,${0.22 + 0.2 * Math.sin(t * 2 + x * 1.3 + y * 0.9)})`; g.fillRect(x * T, y * T, T, T);
    }
    // y-sorted scenery + characters
    const margin = 220, list = [];
    for (const o of objects) if (o.x > vx0 - margin && o.x < vx0 + hw * 2 + margin && o.y > vy0 - 40 && o.y < vy0 + hh * 2 + 260) list.push(o);
    for (const n of npcs) if (n.id !== "buddha") list.push({ kind: "npc", n, y: n.py });
    list.push({ kind: "player", y: player.y });
    list.sort((a, b) => a.y - b.y);
    for (const o of list) {
      if (o.kind === "npc") drawChar(g, o.n.px, o.n.py, o.n.look, o.n.dir, t + o.n.px, false, 1, NPC_SPRITE[o.n.id]);
      else if (o.kind === "player") drawChar(g, player.x, player.y, LOOKS[window.Avatar?.get().sprite] ? Avatar.get().sprite : "player", player.dir, t, player.moving, 1, null);   // walking: always the drawn character; the painted hero is for cutscenes and duels
      else drawObject(o, t);
    }
    // particles
    for (const p of particles) {
      const a = Math.min(1, p.life, (p.max - p.life)) * (p.ff !== undefined ? 0.5 + 0.5 * Math.sin(t * 4 + p.ff) : 1);
      g.fillStyle = `rgba(${p.c},${Math.max(0, a)})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
    }
    // drifting mist: a few broad pale washes that slide slowly across the village
    const sc = zoom / 2, visLights = [];
    mc.setTransform(1, 0, 0, 1, 0, 0); mc.clearRect(0, 0, mistCv.width, mistCv.height); mc.setTransform(sc, 0, 0, sc, -vx0 * sc, -vy0 * sc);
    for (let i = 0; i < 7; i++) {
      const mx = vx0 + ((i * 331 + t * (6 + i * 1.7)) % (hw * 2 + 500)) - 250, my = vy0 + hh * (0.15 + (i * 0.37) % 1.2) + Math.sin(t * 0.2 + i) * 14, mr = 180 + (i % 3) * 70;
      const gr = mc.createRadialGradient(mx, my, 0, mx, my, mr); gr.addColorStop(0, "rgba(200,220,235,.03)"); gr.addColorStop(1, "rgba(200,220,235,0)");
      mc.fillStyle = gr; mc.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(mistCv, 0, 0, cv.width, cv.height);
    // lighting: darkness with lantern holes, then additive glow
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = "source-over"; lc.fillStyle = window.HF_BRIGHT ? "rgba(0,0,0,0)" : Z.def.dark; lc.fillRect(0, 0, lightCv.width, lightCv.height);
    lc.globalCompositeOperation = "destination-out";
    const all = [...lights, { x: player.x, y: player.y - 16, r: 200, c: "255,220,180", f: 0 }, ...npcs.filter(n => n.id === "spirit").map(n => ({ x: n.px, y: n.py - 20, r: 150, c: "120,255,190", f: 5 }))];
    for (const L of all) {
      const x = (L.x - vx0) * sc, y = (L.y - vy0) * sc, r = L.r * sc * (1 + Math.sin(t * 5 + L.f) * 0.04);
      if (x < -r || y < -r || x > lightCv.width + r || y > lightCv.height + r) continue;
      visLights.push([L, x, y, r]);
      const gr = lc.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)");
      lc.fillStyle = gr; lc.beginPath(); lc.arc(x, y, r, 0, 7); lc.fill();
    }
    g.drawImage(lightCv, 0, 0, cv.width, cv.height);
    gc.clearRect(0, 0, glowCv.width, glowCv.height); gc.globalCompositeOperation = "lighter";
    for (const [L, x, y, r] of visLights) {
      const R = r * 0.7, gr = gc.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, `rgba(${L.c},0.16)`); gr.addColorStop(1, `rgba(${L.c},0)`);
      gc.fillStyle = gr; gc.beginPath(); gc.arc(x, y, R, 0, 7); gc.fill();
    }
    g.globalCompositeOperation = "lighter";
    if (visLights.length) g.drawImage(glowCv, 0, 0, cv.width, cv.height);
    g.globalCompositeOperation = "source-over";
    if (!window.HF_BRIGHT) g.drawImage(veil, 0, 0);
    // labels on top of the lighting
    g.setTransform(DPR * zoom, 0, 0, DPR * zoom, -vx0 * DPR * zoom, -vy0 * DPR * zoom);
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const n of npcs) {
      const yTop = n.id === "buddha" ? n.py + 4 : n.py - (window.Fighters?.hasPerson(NPC_SPRITE[n.id]) ? 84 : 58);   // painted people are 66px tall: keep the name above the head
      if (Math.hypot(n.px - player.x, n.py - player.y) < 260) {
        g.font = `14px "Ma Shan Zheng", KaiTi, serif`;
        const tw = g.measureText(n.name).width + 18;
        g.fillStyle = "rgba(96,22,16,.9)"; g.beginPath(); g.roundRect(n.px - tw / 2, yTop - 10, tw, 20, 4); g.fill();
        g.strokeStyle = "rgba(242,193,78,.65)"; g.lineWidth = 1; g.stroke();
        g.fillStyle = "#f6e7c8"; g.fillText(n.name, n.px, yTop + 0.5);
      }
      const mk = window.Talk?.marker(n.id);
      if (mk) {
        const by = (n.id === "buddha" ? n.py - 150 : yTop - 22) + Math.sin(t * 4) * 3;
        g.font = `bold 20px "Space Grotesk", sans-serif`; g.fillStyle = mk.ready ? "#f2c14e" : "#9aa0b4";
        g.shadowColor = mk.ready ? "#f2c14e" : "transparent"; g.shadowBlur = 12; g.fillText(mk.ch, n.px, by); g.shadowBlur = 0;
      }
    }
    if (near && !window.Talk?.isOpen) {
      const y = (near.id === "buddha" ? near.py - 200 : near.py - 80) - (window.Talk?.marker(near.id) ? 22 : 0);
      g.font = `bold 11px "JetBrains Mono", monospace`; const label = "E · 对话 talk"; const tw = g.measureText(label).width + 16;
      g.fillStyle = "rgba(242,193,78,.92)"; g.beginPath(); g.roundRect(near.px - tw / 2, y - 10, tw, 20, 10); g.fill();
      g.fillStyle = "#111"; g.fillText(label, near.px, y + 1);
    }
    // Compass: if a quest-giver with a ready ！ is off-screen, a pulsing arrow at the screen edge points to them
    let tgt = null, td = Infinity;
    for (const n of allNpcs) {
      const mk = window.Talk?.marker(n.id);
      if (!mk?.ready) continue;
      let spot = n;
      if (n.zone !== Z.id) {          // someone in another zone: point at the way there
        const ps = Z.def.portals || [], p = ps.find(p => p.to === n.zone) || ps.find(p => p.to === "village");
        if (!p) continue;
        spot = { px: (p.x0 + p.x1 + 1) / 2 * T, py: (p.y0 + 0.5) * T, name: n.name };
      }
      const d = Math.hypot(spot.px - player.x, spot.py - player.y);
      if (d > 120 && d < td) { td = d; tgt = { n: spot, mk }; }
    }
    if (tgt && !window.Talk?.isOpen) {
      const sx = (tgt.n.px - vx0) * zoom, sy = (tgt.n.py - 30 - vy0) * zoom; // CSS px on screen
      if (sx < 0 || sx > VW || sy < 0 || sy > VH) {
        g.setTransform(DPR, 0, 0, DPR, 0, 0);
        const cx = VW / 2, cy = VH / 2, ang = Math.atan2(sy - cy, sx - cx), R = Math.min(cx, cy) - 60;
        const ex = cx + Math.cos(ang) * R, ey = cy + Math.sin(ang) * R, pulse = 0.7 + 0.3 * Math.sin(t * 5);
        g.save(); g.translate(ex, ey); g.rotate(ang);
        g.fillStyle = `rgba(242,193,78,${pulse})`; g.shadowColor = "#f2c14e"; g.shadowBlur = 14;
        g.beginPath(); g.moveTo(16, 0); g.lineTo(-9, -11); g.lineTo(-4, 0); g.lineTo(-9, 11); g.closePath(); g.fill();
        g.restore();
        g.font = `12px "Ma Shan Zheng", KaiTi, serif`; g.textAlign = "center"; g.textBaseline = "middle";
        const tw = g.measureText(tgt.n.name).width + 14;
        g.fillStyle = "rgba(7,8,12,.8)"; g.fillRect(ex - tw / 2, ey - 30, tw, 18);
        g.fillStyle = "#f2c14e"; g.fillText(tgt.n.name, ex, ey - 21);
      }
    }
  }

  // ---------------- minimap (M toggles it) ----------------
  let miniOn = true;
  try { miniOn = localStorage.getItem("cinnabar.minimap") !== "0"; } catch {}
  function minimap(t) {
    if (!miniOn || !Z || !Z.ground) return;
    const w = Math.round(Math.min(168, Math.max(96, VW * 0.26))), h = Math.round(w * H / W), x0 = VW - w - 12, y0 = 12, sc = w / (W * T), g = cx;
    if (!Z.mini || Z.mini.width !== w) {      // the thumbnail is drawn once per size
      const c = document.createElement("canvas"); c.width = w; c.height = h; const m = c.getContext("2d");
      m.drawImage(Z.ground, 0, 0, w, h); m.fillStyle = "rgba(4,6,12,.28)"; m.fillRect(0, 0, w, h);
      for (const o of Z.objects) if (o.kind === "building") { m.fillStyle = o.b.id === "temple" ? "#b8322a" : "rgba(210,190,150,.85)"; m.fillRect(o.b.x * T * sc, o.b.y * T * sc, o.b.w * T * sc, o.b.h * T * sc); }
      Z.mini = c;
    }
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = "rgba(10,8,8,.82)"; g.fillRect(x0 - 4, y0 - 4, w + 8, h + 22);
    g.strokeStyle = "rgba(242,193,78,.7)"; g.lineWidth = 1; g.strokeRect(x0 - 3.5, y0 - 3.5, w + 7, h + 21);
    g.drawImage(Z.mini, x0, y0);
    // where the screen is looking
    const hw = VW / zoom, hh = VH / zoom;
    g.strokeStyle = "rgba(255,255,255,.35)"; g.strokeRect(x0 + (cam.x - hw / 2) * sc, y0 + (cam.y - hh / 2) * sc, hw * sc, hh * sc);
    // exits (blue), villagers (red, gold when they have a quest ready)
    for (const p of Z.def.portals || []) { g.fillStyle = "#5fd0ff"; g.fillRect(x0 + p.x0 * T * sc - 1, y0 + p.y0 * T * sc - 1, Math.max(4, (p.x1 - p.x0 + 1) * T * sc) + 2, Math.max(4, (p.y1 - p.y0 + 1) * T * sc) + 2); }
    for (const n of npcs) {
      const mk = window.Talk?.marker(n.id), nx = x0 + n.px * sc, ny = y0 + n.py * sc;
      g.fillStyle = mk?.ready ? "#f2c14e" : "#e8412f"; g.beginPath(); g.arc(nx, ny, mk?.ready ? 3.2 + Math.sin(t * 5) * 0.8 : 2.2, 0, 7); g.fill();
    }
    g.fillStyle = "#fff"; g.strokeStyle = "#111"; g.lineWidth = 1.5; g.beginPath(); g.arc(x0 + player.x * sc, y0 + player.y * sc, 3, 0, 7); g.stroke(); g.fill();
    g.fillStyle = "#f6e7c8"; g.font = '11px "Ma Shan Zheng", KaiTi, serif'; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(`${Z.def.zh}  ${Z.def.en}`, x0 + w / 2, y0 + h + 8);
  }

  function loop(now) {
    if (!active) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    const t = now / 1000;
    // the view may have been shown while hidden / resized: re-measure, skip frames with no size
    if (cv.clientWidth !== Math.round(VW) || cv.clientHeight !== Math.round(VH)) resize();
    if (VW > 0 && VH > 0) { update(dt, t); draw(t); minimap(t); if (trans) fade(); }
    raf = requestAnimationFrame(loop);
  }

  addEventListener("keydown", (e) => {
    if (!active) return;
    const k = e.key.toLowerCase();
    if (e.target.tagName === "INPUT" || window.Talk?.isOpen) return;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    keys.add(k);
    if (k === "m") { miniOn = !miniOn; try { localStorage.setItem("cinnabar.minimap", miniOn ? "1" : "0"); } catch {} }
    if ((k === "e" || k === " " || k === "enter") && near) { keys.clear(); window.Talk.open(near); }
  });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());
  cv.addEventListener("pointerdown", (e) => {
    // click a character to walk up & talk (convenience): talk if close, otherwise nudge toward
    const r = cv.getBoundingClientRect(), hw = VW / zoom / 2, hh = VH / zoom / 2;
    const wx = (e.clientX - r.left) / zoom + cam.x - hw, wy = (e.clientY - r.top) / zoom + cam.y - hh;
    const n = npcs.find(n => Math.hypot(n.px - wx, n.py - 24 - wy) < (n.id === "buddha" ? 70 : 26));
    if (n && near === n) window.Talk.open(n);
    else if (n) window.UI.toast(`Walk closer to <b>${n.name}</b> to talk (WASD / arrow keys)`);
  });
  addEventListener("resize", () => { if (active) resize(); });

  const ZONES = {
    village: { zh: "字村", en: "Hanzi Village", icon: "🏮", W: 72, H: 50, build: buildVillage, spawn: SPAWN, water: [30, 44], dark: "rgba(6,8,22,0.5)",
      portals: [{ x0: 19, x1: 20, y0: 14, y1: 14, gate: "forest", to: "forest", at: [40, 55], dir: "up" }, { x0: 55, x1: 56, y0: 15, y1: 15, gate: "mountain", to: "volcano", at: [14, 51], dir: "up" },
        { x0: 0, x1: 1, y0: 23, y1: 24, chapter: 4, label: "学堂", to: "academy", at: [32, 41], dir: "up" }, { x0: 43, x1: 44, y0: 0, y1: 1, chapter: 5, label: "云台", to: "temple", at: [24, 67], dir: "up" },
        { x0: 70, x1: 71, y0: 23, y1: 24, chapter: 6, label: "夜市", to: "market", at: [4, 21.5], dir: "right" }, { x0: 35, x1: 36, y0: 48, y1: 49, chapter: 7, label: "河城", to: "city", at: [12, 51], dir: "up" },
        { x0: 0, x1: 1, y0: 41, y1: 42, chapter: 8, label: "山庙", to: "shrine", at: [28, 59], dir: "up" }],
      ambient: (tx, ty) => ((ty > 31 && ty < 43) || Math.random() < 0.15 ? "firefly" : null) },
    forest: { zh: "森林", en: "The Forest", icon: "🌲", W: 80, H: 60, build: buildForest, spawn: { x: 40 * T, y: 55 * T }, dark: "rgba(2,14,12,0.58)",
      portals: [{ x0: 39, x1: 40, y0: 58, y1: 59, to: "village", at: [20, 16.5], dir: "down", label: "字村" }], ambient: () => (Math.random() < 0.7 ? "firefly" : null) },
    volcano: { zh: "火山", en: "The Volcano", icon: "🌋", W: 72, H: 56, build: buildVolcano, spawn: { x: 14 * T, y: 51 * T }, dark: "rgba(24,6,4,0.4)", lava: true,
      portals: [{ x0: 13, x1: 14, y0: 54, y1: 55, to: "village", at: [56, 17], dir: "down", label: "字村" },
        { x0: 70, x1: 71, y0: 24, y1: 25, chapter: 9, label: "炉殿", to: "forgehall", at: [32, 43], dir: "up" }], ambient: () => (Math.random() < 0.8 ? "ember" : null) },
    academy: { zh: "学堂", en: "The Scholar's Road", icon: "📚", W: 64, H: 46, build: buildAcademy, spawn: { x: 32 * T, y: 41 * T }, dark: "rgba(8,10,24,0.42)",
      portals: [{ x0: 31, x1: 32, y0: 44, y1: 45, to: "village", at: [4, 23.5], dir: "right", label: "字村" }], ambient: () => (Math.random() < 0.25 ? "firefly" : null) },
    temple: { zh: "云台", en: "Cloud Steps", icon: "⛩", W: 48, H: 72, build: buildCloudSteps, spawn: { x: 24 * T, y: 67 * T }, dark: "rgba(8,10,30,0.52)",
      portals: [{ x0: 23, x1: 24, y0: 70, y1: 71, to: "village", at: [43.5, 4], dir: "down", label: "字村" }], ambient: () => (Math.random() < 0.3 ? "firefly" : null) },
    market: { zh: "夜市", en: "The Night Market", icon: "🏮", W: 80, H: 44, build: buildMarket, spawn: { x: 4 * T, y: 21.5 * T }, dark: "rgba(34,12,24,0.2)",
      portals: [{ x0: 0, x1: 1, y0: 20, y1: 23, to: "village", at: [68, 23.5], dir: "left", label: "字村" }], ambient: () => null },
    city: { zh: "河城", en: "The River City", icon: "🌉", W: 72, H: 56, build: buildRiverCity, spawn: { x: 12 * T, y: 51 * T }, dark: "rgba(8,12,28,0.42)", water: [0, 55],
      portals: [{ x0: 11, x1: 12, y0: 54, y1: 55, to: "village", at: [35.5, 46], dir: "up", label: "字村" }], ambient: () => (Math.random() < 0.3 ? "firefly" : null) },
    shrine: { zh: "山庙", en: "The Mountain Temple", icon: "🏔", W: 56, H: 64, build: buildShrine, spawn: { x: 28 * T, y: 59 * T }, dark: "rgba(14,18,42,0.48)",
      portals: [{ x0: 27, x1: 28, y0: 62, y1: 63, to: "village", at: [4, 41.5], dir: "right", label: "字村" }], ambient: () => (Math.random() < 0.8 ? "snow" : null) },
    forgehall: { zh: "炉殿", en: "The Great Forge", icon: "🔥", W: 64, H: 48, build: buildForgeHall, spawn: { x: 32 * T, y: 43 * T }, dark: "rgba(24,6,4,0.38)", lava: true,
      portals: [{ x0: 31, x1: 32, y0: 46, y1: 47, to: "volcano", at: [67, 24.5], dir: "left", label: "火山" }], ambient: () => (Math.random() < 0.8 ? "ember" : null) },
  };
  // switch to a zone: build it the first time, then swap the map in
  function enter(id) {
    const def = ZONES[id];
    let d = zoneData[id];
    Z = { id, def };                                    // set first: the builders ask which zone they are making
    if (!d) {
      W = def.W; H = def.H; tiles = new Uint8Array(W * H); objects = []; lights = []; ground = null;
      def.build();
      for (const p of def.portals || []) if (p.label) objects.push({ kind: "arch", x: (p.x0 + p.x1 + 1) / 2 * T, y: (p.y1 + 1 + (p.y1 < 4 ? 2 : 0)) * T, label: p.label, chapter: p.chapter || 0 });
      d = zoneData[id] = { id, def, W, H, tiles, objects, lights, ground, mini: null };
    } else ({ W, H, tiles, objects, lights, ground } = d);
    Z = d;
    npcs = allNpcs.filter(n => n.zone === id);
    particles.length = 0; trans = null;
    applyGates();
  }
  const zoneData = {};
  // a trip through a portal: fade out, swap the map, fade in
  function travel(p) { if (trans) return; keys.clear(); trans = { p: 0, portal: p, swapped: false }; }
  function stepTrip(dt) {
    trans.p += dt / 0.8;
    if (!trans.swapped && trans.p >= 0.5) {
      trans.swapped = true;
      const p = trans.portal; enter(p.to); trans = { p: 0.5, portal: p, swapped: true };
      [player.x, player.y] = unstick(p.at[0] * T, p.at[1] * T); player.dir = p.dir; player.moving = false;
      cam.x = player.x; cam.y = player.y;
      Object.assign(adv(), { x: player.x, y: player.y, dir: player.dir, zone: Z.id }); Engine.save();
      try { UI.toast(`${Z.def.icon} <b>${Z.def.zh}</b> ${Z.def.en}`, "gold"); } catch {}
    }
    if (trans.p >= 1) trans = null;
  }
  function fade() { const a = trans.p < 0.5 ? trans.p * 2 : (1 - trans.p) * 2; cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = `rgba(6,8,12,${Math.min(1, a)})`; cx.fillRect(0, 0, cv.width, cv.height); }
  enter("village");

  // Test helper: can you walk from the spawn point to every person and every portal of the zone you are in?
  function reachReport() {
    const sx = Math.floor(Z.def.spawn.x / T), sy = Math.floor(Z.def.spawn.y / T), seen = new Uint8Array(W * H), q = [[sx, sy]]; seen[sy * W + sx] = 1;
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx]) continue; if (SOLID.has(at(nx, ny)) && at(nx, ny) !== G.GATE) continue; seen[ny * W + nx] = 1; q.push([nx, ny]); } }
    const at4 = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const a = Math.floor(x) + dx, b = Math.floor(y) + dy; return a >= 0 && b >= 0 && a < W && b < H && seen[b * W + a]; });
    const inRect = (p) => { for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) if (seen[y * W + x]) return true; return false; };
    return { zone: Z.id, size: [W, H], spawnOk: !!seen[sy * W + sx], npcs: Object.fromEntries(npcs.filter(n => n.id !== "buddha").map(n => [n.id, at4(n.px / T, n.py / T)])),
      portals: (Z.def.portals || []).map(p => ({ to: p.to, ok: inRect(p) })) };
  }
  // Test helpers for the keyboard walk-through (tools/walk-test.js)
  const probe = {
    canStand: (x, y) => !blocked(x, y),
    pos: () => ({ x: player.x, y: player.y, zone: Z.id }),
    targets: () => ({ W, H, T, spawn: Z.def.spawn, npcs: npcs.filter(n => n.id !== "buddha").map(n => ({ id: n.id, x: n.px, y: n.py })), portals: (Z.def.portals || []).map(p => ({ to: p.to, x: (p.x0 + p.x1 + 1) / 2 * T, y: (p.y0 + p.y1 + 1) / 2 * T })) }),
  };
  return {
    reachReport, probe,
    show() {
      const zid = ZONES[adv().zone] ? adv().zone : "village";
      if (Z.id !== zid) enter(zid);
      if (adv().x == null || Z.id !== zid) Object.assign(adv(), { x: Z.def.spawn.x, y: Z.def.spawn.y });
      player.x = adv().x; player.y = adv().y; player.dir = adv().dir || "down";
      if (blocked(player.x, player.y)) { [player.x, player.y] = unstick(Z.def.spawn.x, Z.def.spawn.y); }
      cam.x = player.x; cam.y = player.y;
      applyGates();
      active = true; resize(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      window.Talk?.renderHud();
    },
    hide() { if (!active) return; if (window.Talk?.isOpen) window.Talk.close(); active = false; keys.clear(); Object.assign(adv(), { x: player.x, y: player.y, dir: player.dir, zone: Z.id }); Engine.save(); },
    refresh() { applyGates(); if (adv().x == null) { player.x = SPAWN.x; player.y = SPAWN.y; } window.Talk?.renderHud(); },
    openGate(id) {
      adv().gates[id] = true; applyGates(); Engine.save();
      const [x, y] = GATES[id].tiles[0], p = screenOf((x + 1) * T, (y + 0.5) * T);
      Sfx.gate(); Vfx.ring(p.x, p.y, "#f2c14e", 220, 8); Vfx.burst(p.x, p.y, "#f2c14e", 70, 8, 3.5); Vfx.rays(p.x, p.y, "#f2c14e", 1400);
    },
    npcScreen(id) { const n = npcs.find(n => n.id === id); return n ? screenOf(n.px, n.py - (id === "buddha" ? 90 : 30)) : { x: innerWidth / 2, y: innerHeight / 2 }; },
    drawChar, LOOKS,
    get active() { return active; },
    get near() { return near; },
    get player() { return player; },
    _test: { step(dt) { update(dt, performance.now() / 1000); }, keys, get npcs() { return npcs; }, get zone() { return Z.id; }, enter, reach, get trans() { return trans; } },   // for tests: step the game without waiting for frames
  };
  // for tests: walk the map from the zone's spawn; which villagers and portals can be reached?
  function reach(id) {
    enter(id);
    const seen = new Uint8Array(W * H), q = [[Math.floor(Z.def.spawn.x / T), Math.floor(Z.def.spawn.y / T)]];
    seen[q[0][1] * W + q[0][0]] = 1;
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || SOLID.has(at(nx, ny))) continue; seen[ny * W + nx] = 1; q.push([nx, ny]); } }
    const ok = (x, y) => !!seen[Math.floor(y) * W + Math.floor(x)];
    return { npcs: npcs.filter(n => n.id !== "buddha" && !ok(n.px / T, n.py / T)).map(n => n.id), portals: (Z.def.portals || []).filter(p => !ok(p.x0, p.y0)).map(p => p.to), W, H };
  }
  function screenOf(wx, wy) { const r = cv.getBoundingClientRect(), hw = VW / zoom / 2, hh = VH / zoom / 2; return { x: r.left + (wx - cam.x + hw) * zoom, y: r.top + (wy - cam.y + hh) * zoom }; }
})();
window.World = World;
