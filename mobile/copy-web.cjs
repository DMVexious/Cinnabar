// Copy just the game (no tests, docs, tools or this wrapper) into mobile/www, which Capacitor packages into the APK.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), out = path.join(__dirname, "www");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const name of ["index.html", "licenses.html", "css", "js", "data", "fonts", "img"]) if (fs.existsSync(path.join(root, name))) fs.cpSync(path.join(root, name), path.join(out, name), { recursive: true });   // fonts/ appears after tools/fetch-fonts.py
// the in-app link to the self-test page points outside the APK
const idx = path.join(out, "index.html");
fs.writeFileSync(idx, fs.readFileSync(idx, "utf8").replace(/<a class="btn-ghost" href="tests\/guardrail\.html"[^>]*>[^<]*<\/a>\s*/, ""));
// which commit this build came from (the app compares it with the newest published build)
let commit = process.env.GITHUB_SHA || "";
if (!commit) { try { commit = require("child_process").execSync("git rev-parse HEAD", { cwd: root }).toString().trim(); } catch { commit = "dev"; } }
fs.writeFileSync(path.join(out, "build.json"), JSON.stringify({ commit, built: new Date().toISOString() }, null, 2));
let n = 0, bytes = 0;
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { n++; bytes += fs.statSync(p).size; } } })(out);
console.log(`mobile/www: ${n} files, ${(bytes / 1048576).toFixed(1)} MB`);
