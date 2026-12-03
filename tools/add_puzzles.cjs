// Recompute PUZZLES (quest targets) for HSK 1-6 from the shipped data files and
// rewrite the PUZZLES line in data/recipes.js. Mirrors the reachability/puzzle logic
// in build_data.py, for when the raw datasets aren't on hand.  Usage: node tools/add_puzzles.cjs
const fs = require("fs"), path = require("path"), vm = require("vm");
const dir = path.join(__dirname, "..", "data");
const win = {}; const ctx = vm.createContext({ window: win });
for (const f of ["lexicon.js", "recipes.js"]) vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), ctx);
const { STARTERS, RECIPES, SPLITS, HSK_LEVEL, FREQ_RANK } = win;
const MAX_LEVEL = 6, MAX_STEPS = 8, PER_STEP = 8;

const depth = new Map(STARTERS.map(s => [s, 0])), parent = new Map();
let frontier = [...STARTERS];
while (frontier.length) {
  const nxt = [];
  for (const c of [...frontier]) for (const p of SPLITS[c] || []) if (!depth.has(p)) {
    depth.set(p, depth.get(c) + 1); parent.set(p, ["split", c]); frontier.push(p);
  }
  const have = [...depth.keys()];
  for (const a of frontier) for (const b of have) for (const [r] of RECIPES[[a, b].sort().join("|")] || [])
    if (!depth.has(r)) { depth.set(r, Math.max(depth.get(a), depth.get(b)) + 1); parent.set(r, [a, b]); nxt.push(r); }
  frontier = nxt;
}
function pathLen(r, seen = new Set()) {
  if (STARTERS.includes(r) || seen.has(r)) return 0;
  seen.add(r);
  const [a, b] = parent.get(r);
  return a === "split" ? 1 + pathLen(b, seen) : 1 + pathLen(a, seen) + pathLen(b, seen);
}
const pool = [];
for (const r of depth.keys()) {
  if (STARTERS.includes(r) || parent.get(r)[0] === "split") continue;
  const lvl = HSK_LEVEL[r];
  if (lvl == null || lvl > MAX_LEVEL) continue;
  const n = pathLen(r);
  if (n >= 1 && n <= MAX_STEPS) pool.push([n, FREQ_RANK[r] ?? 1e6, r, lvl > 4 ? 1 : 0]);
}
pool.sort((x, y) => x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : 1));
const seen = {}, puzzles = [];
// HSK 1-4 and HSK 5-6 get separate per-step caps so adding upper levels never evicts the lower ones
for (const [n, , r, hi] of pool) if ((seen[hi + ":" + n] = (seen[hi + ":" + n] || 0) + 1) <= PER_STEP) puzzles.push({ t: r, par: n });

const file = path.join(dir, "recipes.js");
const src = fs.readFileSync(file, "utf8");
const line = "window.PUZZLES = " + JSON.stringify(puzzles) + ";";
if (!/^window\.PUZZLES = .*;$/m.test(src)) throw new Error("PUZZLES line not found");
fs.writeFileSync(file, src.replace(/^window\.PUZZLES = .*;$/m, () => line));
const byLvl = {}; for (const p of puzzles) { const l = HSK_LEVEL[p.t]; byLvl[l] = (byLvl[l] || 0) + 1; }
console.log("reachable", depth.size, "| puzzles", puzzles.length, "| by HSK level", JSON.stringify(byLvl));
