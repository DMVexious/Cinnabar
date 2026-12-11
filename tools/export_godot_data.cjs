// Dumps the window.* data of data/*.js into godot/data/*.json (lexicon as TSV) for the Godot port.
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, ".."), out = path.join(root, "godot", "data");
fs.mkdirSync(out, { recursive: true });
// load order = the <script> order in index.html (later files extend earlier ones)
const files = [...fs.readFileSync(path.join(root, "index.html"), "utf8").matchAll(/src="data\/([^"?]+)/g)].map(m => m[1]);
const win = {}; const ctx = vm.createContext({ window: win, console });
for (const f of files) {
  const before = new Set(Object.keys(win));
  try { vm.runInContext(fs.readFileSync(path.join(root, "data", f), "utf8"), ctx, { filename: f }); }
  catch (e) { console.error("FAIL", f, e.message); continue; }
  console.log(f.padEnd(22), Object.keys(win).filter(k => !before.has(k)).join(" "));
}
for (const [k, v] of Object.entries(win)) {
  if (k === "LEXICON_RAW") { fs.writeFileSync(path.join(out, "lexicon.tsv"), v); continue; }
  if (typeof v === "function") continue;
  fs.writeFileSync(path.join(out, k.toLowerCase() + ".json"), JSON.stringify(v));
}
