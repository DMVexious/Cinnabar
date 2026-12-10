// Shared recipe lock: the first accepted AI answer for a pair (a|b) is stored in Supabase and returned to every player afterwards,
// so the same pair always gives the same word and the AI is not asked again. Table: see supabase/schema.sql.
// Env (set in Vercel, never in the browser): SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
// With either missing it answers 503 and the game falls back to each player's own saved cache.
const BASE = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PAIR = /^[㐀-鿿]{1,4}\|[㐀-鿿]{1,4}$/;
const WORD = /^[㐀-鿿]{1,4}$/;
const TYPES = new Set(["FORM", "WORD", "MEANING", "SOUND"]);
// every 1-4 hanzi CC-CEDICT word (tools/build_words.py): the same dictionary the game checks AI answers against
const WORDS = new Set(require("fs").readFileSync(require("path").join(__dirname, "words.txt"), "utf8").split(/\r?\n/));
// Both key styles work: the legacy service_role JWT (sent as apikey and Bearer) and the newer sb_secret_ key (apikey only, it is not a JWT).
const AUTH = KEY && !String(KEY).startsWith("sb_secret_") ? { Authorization: `Bearer ${KEY}` } : {};
const rest = (path, init = {}) => fetch(`${BASE}/rest/v1/recipes${path}`, { ...init, headers: { apikey: KEY, ...AUTH, "Content-Type": "application/json", ...init.headers } });

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (!BASE || !KEY) return res.status(503).json({ error: "No recipe store configured." });
  try {
    if (req.method === "GET") {
      const k = String(req.query?.k || "");
      if (!PAIR.test(k)) return res.status(400).json({ error: "Bad pair." });
      const r = await rest(`?pair=eq.${encodeURIComponent(k)}&select=result,type,why&limit=1`);
      if (!r.ok) throw new Error("store " + r.status);
      const [row] = await r.json();
      if (!row) return res.status(404).json({ error: "Not locked." });
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.status(200).json({ r: row.result, type: row.type, why: row.why });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Use GET or POST." });
    let b = req.body;
    if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = null; } }
    if (!b || !PAIR.test(String(b.k)) || !WORD.test(String(b.r)) || !TYPES.has(b.type) || !WORDS.has(b.r)) return res.status(400).json({ error: "Bad recipe." });
    // ignore-duplicates: the first answer wins and is never overwritten, which is what makes the pair deterministic
    const r = await rest("", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify({ pair: b.k, result: b.r, type: b.type, why: String(b.why || "").slice(0, 160) }) });
    if (!r.ok) throw new Error("store " + r.status);
    return res.status(200).json({ locked: (await r.json()).length === 1 });
  } catch { return res.status(502).json({ error: "Recipe store unavailable." }); }
};
