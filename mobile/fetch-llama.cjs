// Download ONE pinned llama.cpp release (MIT licence) into the plugin's cpp folder. The source is not committed.
// Usage: node fetch-llama.cjs        (skips if the pinned tag is already there)
const fs = require("fs"), path = require("path"), https = require("https"), cp = require("child_process");
const TAG = "b12800";   // llama.cpp release tag, 2026-11-26. Change it here and in docs/ENGINE.md together.
const dest = path.join(__dirname, "plugins", "capacitor-local-llm", "android", "src", "main", "cpp", "llama.cpp");
const stamp = path.join(dest, ".pinned-tag");
if (fs.existsSync(stamp) && fs.readFileSync(stamp, "utf8").trim() === TAG) { console.log(`llama.cpp ${TAG} already present`); process.exit(0); }

function get(url, file, hops = 0) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { "User-Agent": "hanzi-forge-fetch" } }, (r) => {
      if ([301, 302, 303, 307, 308].includes(r.statusCode) && hops < 6) { r.resume(); return resolve(get(new URL(r.headers.location, url).href, file, hops + 1)); }
      if (r.statusCode !== 200) { r.resume(); return reject(new Error("HTTP " + r.statusCode + " for " + url)); }
      const out = fs.createWriteStream(file);
      r.pipe(out); out.on("finish", () => out.close(resolve)); out.on("error", reject);
    }).on("error", reject);
  });
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "llama-"));
  const tgz = path.join(tmp, "llama.tar.gz");
  console.log(`downloading llama.cpp ${TAG} ...`);
  await get(`https://github.com/ggml-org/llama.cpp/archive/refs/tags/${TAG}.tar.gz`, tgz);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  // strip the single top folder; skip things the Android build never needs (keeps the tree small and paths short)
  const r = cp.spawnSync("tar", ["-xzf", path.relative(dest, tgz).split(path.sep).join("/"), "--strip-components=1",
    "--exclude=*/tests", "--exclude=*/docs", "--exclude=*/media", "--exclude=*/models", "--exclude=*/tools", "--exclude=*/examples", "--exclude=*/benches", "--exclude=*/.github", "--exclude=*/ci", "--exclude=*/scripts"], { stdio: "inherit", cwd: dest });
  if (r.status !== 0) throw new Error("tar failed");
  fs.writeFileSync(stamp, TAG + "\n");
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("done:", dest);
})().catch(e => { console.error(e.message); process.exit(1); });
