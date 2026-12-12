// Runs the web game's zone builders (js/world.js) in a sandbox and dumps every zone to godot/data/world_zones.json:
// tile grid, scenery objects, lights, portals, spawn. The Godot world renders these with ink-wash art.
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");

// a permissive stand-in for the browser: any property is another stand-in, calling it returns one
const stub = () => new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === "length" ? 0 : stub()),
  apply: () => stub(), construct: () => stub(), set: () => true,
});
const ctx = vm.createContext({ console, Math, Date, Uint8Array, Uint32Array, Float32Array, Set, Map, JSON, Object, Array, Number, String, Promise,
  setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, requestAnimationFrame: () => 0, performance: { now: () => 0 },
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 });
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
for (const g of ["document", "localStorage", "Engine", "UI", "Sfx", "Vfx", "Talk", "Scene", "Steps", "Strokes", "Boss", "Lexicon", "Fighters", "Avatar", "Graph", "Pro", "Ollama", "Cards", "Loom", "Creatures", "Tutorial", "Daily", "Hax", "Touch", "navigator", "location", "addEventListener", "removeEventListener", "matchMedia", "Image", "Audio", "AudioContext", "ResizeObserver"]) ctx[g] = stub();

const order = [...fs.readFileSync(path.join(root, "index.html"), "utf8").matchAll(/src="data\/([^"?]+)/g)].map(m => m[1]);
for (const f of order) vm.runInContext(fs.readFileSync(path.join(root, "data", f), "utf8"), ctx, { filename: f });

let src = fs.readFileSync(path.join(root, "js", "world.js"), "utf8");
const hook = "const zoneData = {};";
if (!src.includes(hook)) throw new Error("hook line not found in world.js");
src = src.replace(hook, hook + "\n  window.__INT = { enter, ZONES, zoneData, G, T, BUILDINGS, GATES, SOLID, get W() { return W; }, get H() { return H; }, get tiles() { return tiles; }, get objects() { return objects; }, get lights() { return lights; } };");
vm.runInContext(src, ctx, { filename: "world.js" });
const I = ctx.__INT;

const out = { T: I.T, G: I.G, solid: [...I.SOLID], gates: I.GATES, zones: {} };
for (const id of Object.keys(I.ZONES)) {
  I.enter(id);
  const def = I.ZONES[id], d = I.zoneData[id];
  out.zones[id] = {
    zh: def.zh, en: def.en, W: d.W, H: d.H, tiles: Array.from(d.tiles), dark: def.dark, lava: !!def.lava, water: def.water || null,
    spawn: def.spawn || null, portals: (def.portals || []).map(p => ({ x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1, to: p.to, at: p.at, dir: p.dir, label: p.label || "", gate: p.gate || "", chapter: p.chapter || 0 })),
    objects: d.objects.map(o => { const r = { ...o }; if (r.b) r.b = { ...r.b }; return r; }),
    lights: d.lights.map(l => ({ x: l.x, y: l.y, r: l.r, c: l.c })),
  };
  console.log(id.padEnd(10), `${d.W}x${d.H}`, "objects", d.objects.length, "kinds", [...new Set(d.objects.map(o => o.kind))].join(","), "portals", (def.portals || []).length);
}
out.spawnVillage = I.ZONES.village.spawn;
fs.writeFileSync(path.join(root, "godot", "data", "world_zones.json"), JSON.stringify(out));
console.log("written", (fs.statSync(path.join(root, "godot", "data", "world_zones.json")).size / 1024).toFixed(0), "KB");
