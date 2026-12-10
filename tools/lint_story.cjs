// Story lint: node tools/lint_story.cjs
// Errors (exit code 1): a scene id used by a quest or chapter that does not exist, a scene beat with an unknown speaker/cast member,
// a quest step type nothing handles, a boss id that Fighters does not define, a scene with no beats.
// Warnings (printed, exit 0): Chinese characters above the scene's reading level that the scene's `gloss` does not list, so you can
// decide whether to simplify the line or accept it as a stretch word (the English line is always shown next to it).
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const win = {}; const ctx = vm.createContext({ window: win });
for (const f of ["data/world.js", "data/quests2.js", "data/story.js", "data/scenes.js", "data/scenes2.js"]) vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
// HSK levels come from the lexicon file: only the HSK_LEVEL line is needed
const lex = fs.readFileSync(path.join(root, "data/lexicon.js"), "utf8").split("\n").find(l => l.startsWith("window.HSK_LEVEL"));
vm.runInContext(lex, ctx);
const { QUESTS, CHAPTERS, NPCS, SCENES, CAST, HSK_LEVEL } = win;
const fighters = fs.readFileSync(path.join(root, "js/fighters.js"), "utf8");
// names and words that are part of the world itself (title, places, characters, creatures) are not reading-level problems
const CORE = new Set([..."阿福村炉殿墨无龙石兽森林周铁匠人口木日月水火土女子心山狐狮霜河云冰"]);
const KNOWN_STEPS = new Set(["read", "own", "give", "say", "deliver", "boss", "scene", "cloze", "exam", "listen", "haggle", "navigate", "track", "ritual"]);
const errors = [], warns = [];
const err = (m) => errors.push(m);

const SHAPE = { cloze: "items", exam: "items", listen: "items", ritual: "items", haggle: "rounds", navigate: "routes", track: "routes" };
for (const [qid, q] of Object.entries(QUESTS)) q.steps.forEach((st, i) => { const k = SHAPE[st.type]; if (k && !(st[k] || []).length) err(`quest ${qid} step ${i}: ${st.type} needs ${k}`); });
// grid routes start bottom-left (0,4) on a 5x5 board and must stay on it
const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
for (const [qid, q] of Object.entries(QUESTS)) q.steps.forEach((st, i) => (st.routes || []).forEach((r, ri) => { let x = 0, y = 4; for (const [d, n] of r) for (let k = 0; k < n; k++) { x += DIR[d][0]; y += DIR[d][1]; if (x < 0 || y < 0 || x > 4 || y > 4) { err(`quest ${qid} step ${i} route ${ri}: leaves the 5x5 grid at ${d}`); return; } } }));
// scene ids referenced by quests and chapters (a {ending} placeholder expands to both endings)
const refs = [];
for (const [qid, q] of Object.entries(QUESTS)) q.steps.forEach((s, i) => {
  if (!KNOWN_STEPS.has(s.type)) err(`quest ${qid} step ${i}: unknown step type "${s.type}"`);
  if (s.type === "scene") refs.push([`quest ${qid} step ${i}`, s.scene]);
  if (s.type === "boss") {
    for (const sc of [].concat(s.scene || [])) refs.push([`quest ${qid} boss scene`, sc]);
    if (s.winScene) for (const sc of s.winScene.includes("{ending}") ? ["erase", "restore"].map(e => s.winScene.replace("{ending}", e)) : [s.winScene]) refs.push([`quest ${qid} win scene`, sc]);
    if (!s.boss) err(`quest ${qid}: boss step has no "boss" id (it would fall back to a default fighter)`);
    else if (!new RegExp(`\\b${s.boss}: \\{ id: "${s.boss}"`).test(fighters)) err(`quest ${qid}: boss "${s.boss}" is not defined in js/fighters.js`);
  }
});
for (const c of CHAPTERS) { if (c.introScene) refs.push([`chapter ${c.n} intro`, c.introScene]); if (c.outroScene) refs.push([`chapter ${c.n} outro`, c.outroScene]); }
for (const [where, id] of refs) if (!SCENES[id]) err(`${where}: scene "${id}" does not exist`);
for (const n of NPCS) if (n.spar && !new RegExp(`\\b${n.spar}: \\{ id: "${n.spar}"`).test(fighters)) err(`npc ${n.id}: spar "${n.spar}" is not a fighter`);

// which reading level does each scene belong to? (chapter 1-3 = HSK 1, 4-6 = HSK 2, 7-9 = HSK 3)
const levelOf = (id) => { const m = /^(?:ch(\d)|prologue)/.exec(id); const ch = m ? (m[1] ? +m[1] : 0) : (/^ending/.test(id) ? 9 : 1); return ch <= 3 ? 1 : ch <= 6 ? 2 : 3; };
const charLevel = {};
for (const [w, l] of Object.entries(HSK_LEVEL)) for (const ch of w) if (/[㐀-鿿]/.test(ch)) charLevel[ch] = Math.min(charLevel[ch] || 9, l);

for (const [id, S] of Object.entries(SCENES)) {
  if (!S.beats?.length) err(`scene ${id}: no beats`);
  if (S.video && !fs.existsSync(path.join(root, "img/video", S.video + ".mp4"))) err(`scene ${id}: video "${S.video}" is missing in img/video`);
  if (!fs.existsSync(path.join(root, "img/scenes", (S.bg || "village") + ".webp"))) warns.push(`scene ${id}: no painted background img/scenes/${S.bg}.webp (the drawn one is used)`);
  const L = levelOf(id), gloss = new Set([...(S.gloss || "")]), stretch = new Set();
  const cast = new Set();
  S.beats.forEach((b, i) => {
    for (const k of Object.keys(b.show || {})) { cast.add(k); if (k !== "you" && !CAST[k]) err(`scene ${id} beat ${i}: unknown cast "${k}"`); }
    if (b.who && b.who !== "you" && !CAST[b.who]) err(`scene ${id} beat ${i}: unknown speaker "${b.who}"`);
    if (b.who && b.who !== "you" && !cast.has(b.who) && !(b.show || {})[b.who]) warns.push(`scene ${id} beat ${i}: ${b.who} speaks but was never shown`);
    for (const t of [b.zh, b.choice?.zh, ...(b.choice?.options || []).map(o => o.zh)].filter(Boolean)) for (const ch of t.replace(/[{}]/g, "")) {
      if (!/[㐀-鿿]/.test(ch)) continue;
      const lv = charLevel[ch]; if ((lv === undefined || lv > L) && !gloss.has(ch) && !CORE.has(ch)) stretch.add(ch);
    }
    if (b.zh && !b.en) err(`scene ${id} beat ${i}: Chinese line has no English`);
  });
  if (stretch.size) warns.push(`scene ${id} (HSK ${L}): stretch characters not in its gloss: ${[...stretch].join(" ")}`);
}

console.log(`${Object.keys(SCENES).length} scenes, ${Object.keys(QUESTS).length} quests, ${refs.length} scene references checked`);
warns.forEach(w => console.log("  warn  " + w));
errors.forEach(e => console.log("  ERROR " + e));
if (errors.length) { console.log(`${errors.length} error(s)`); process.exit(1); }
console.log("story lint: ok");
