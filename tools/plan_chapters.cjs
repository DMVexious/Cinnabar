// Chapter planner: picks new root components per HSK level (greedy set cover over decompositions).
// Usage: node tools/plan_chapters.cjs <project_dir> <out.json>   (then paste roots into data/story.js)
global.window = global; const R = process.argv[2];
require(R + "/data/recipes.js"); require(R + "/data/lexicon.js");
const keys = Object.keys(RECIPES).map(k => [k.split("|"), RECIPES[k].map(x => x[0])]);
function reach(start) {
  const have = new Set(start);
  for (let w = 0; w < 40; w++) { const n = have.size;
    for (const x of [...have]) { const p = SPLITS[x] || (x.length > 1 ? [...x] : null); if (p) p.forEach(c => have.add(c)); }
    for (const [[a, b], rs] of keys) if (have.has(a) && have.has(b)) rs.forEach(r => have.add(r));
    if (have.size === n) break; }
  return have;
}
const memo = new Map();
function leaves(w) {
  if (memo.has(w)) return memo.get(w);
  memo.set(w, new Set([w]));
  let out;
  if ([...w].length > 1) { out = new Set(); for (const c of w) leaves(c).forEach(x => out.add(x)); }
  else if (SPLITS[w]) { out = new Set(); for (const p of SPLITS[w]) leaves(p).forEach(x => out.add(x)); }
  else out = new Set([w]);
  memo.set(w, out); return out;
}
let start = [...STARTERS], have = reach(start);
const plan = [];
const CAP = [40, 40, 45, 45, 50, 50];
for (let ch = 1; ch <= 6; ch++) {
  const words = Object.keys(HSK_LEVEL).filter(w => HSK_LEVEL[w] === ch);
  const pick = [];
  for (let i = 0; i < CAP[ch - 1]; i++) {
    const need = words.filter(w => !have.has(w)).map(w => [...leaves(w)].filter(l => !have.has(l) && !pick.includes(l)));
    const score = new Map();
    for (const n of need) { if (!n.length) continue; const wgt = 1 / n.length; for (const l of n) score.set(l, (score.get(l) || 0) + wgt); }
    let best = null, bs = 0; for (const [l, s] of score) if (s > bs) { bs = s; best = l; }
    if (!best || bs < 1.5) break;
    pick.push(best);
    if (i % 5 === 4) have = reach([...start, ...pick]);
  }
  start = [...start, ...pick]; have = reach(start);
  const per = {}; for (let l = 1; l <= 6; l++) { const ws = Object.keys(HSK_LEVEL).filter(w => HSK_LEVEL[w] === l); per[l] = Math.round(100 * ws.filter(w => have.has(w)).length / ws.length) + "%"; }
  plan.push(pick);
  console.log("ch", ch, pick.length, "roots:", pick.join(""), "| coverage", JSON.stringify(per));
}
require("fs").writeFileSync(process.argv[3], JSON.stringify(plan));
