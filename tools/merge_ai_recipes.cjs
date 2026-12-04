// Checks the AI's proposed recipes and writes only the valid ones to data/recipes-ai.js.
// An answer is kept only if: the result is in the CC-CEDICT dictionary, 1-4 Chinese characters, not one of the
// two inputs, not already a recipe, and the link type is one the game knows. Everything else is dropped and counted.
// Usage: node tools/merge_ai_recipes.cjs <haiku-out.json>
const vm = require("vm"), fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..", "data");
const w = {}; const ctx = vm.createContext({ window: w });
for (const f of ["lexicon.js", "recipes.js", "recipes-extra.js"]) vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), ctx);
const R = w.RECIPES;
const lex = new Set(); for (const line of w.LEXICON_RAW.split("\n")) { const t = line.split("\t")[0]; if (t) lex.add(t); }
const HAN = /^[㐀-鿿]{1,4}$/, LINKS = new Map([["WORD", "W"], ["MEANING", "M"], ["FORM", "F"], ["SOUND", "S"]]);
const items = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const add = {}; const why = {}; let kept = 0;
const drop = (r) => { why[r] = (why[r] || 0) + 1; };
for (const it of items) {
  const pair = it && it.pair; const result = it && it.result; const link = String(it && it.link || "").toUpperCase();
  if (!Array.isArray(pair) || pair.length !== 2 || pair.some(x => typeof x !== "string" || !HAN.test(x))) { drop("bad pair"); continue; }
  if (result === "NONE" || result == null) { drop("NONE"); continue; }
  if (typeof result !== "string" || !HAN.test(result)) { drop("not 1-4 Chinese characters"); continue; }
  if (!lex.has(result)) { drop("not in the dictionary (invented)"); continue; }
  if (result === pair[0] || result === pair[1]) { drop("same as an input"); continue; }
  if (!LINKS.has(link)) { drop("unknown link type"); continue; }
  const k = [pair[0], pair[1]].sort().join("|");
  if ((R[k] || []).some(([r]) => r === result)) { drop("already a recipe"); continue; }
  (add[k] ||= []).push([result, LINKS.get(link)]); kept++;
}
const out = "// AI-proposed fusion recipes, checked by tools/merge_ai_recipes.cjs: every result is a dictionary word.\n" +
  "// Merged into window.RECIPES after recipes-extra.js. Safe to regenerate; do not edit by hand.\n" +
  "(() => {\n  const extra = " + JSON.stringify(add) + ";\n" +
  "  for (const k of Object.keys(extra)) {\n    const cur = window.RECIPES[k] || (window.RECIPES[k] = []);\n" +
  "    for (const [r, t] of extra[k]) if (!cur.some(([x]) => x === r)) cur.push([r, t]);\n  }\n})();\n";
fs.writeFileSync(path.join(dir, "recipes-ai.js"), out, "utf8");
console.log(`proposals: ${items.length}  kept: ${kept}  dropped: ${items.length - kept}`);
for (const [r, n] of Object.entries(why).sort((a, b) => b[1] - a[1])) console.log(`  dropped ${n} · ${r}`);
