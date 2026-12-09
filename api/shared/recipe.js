// Shared recipe lock: the first accepted AI answer for a pair (a|b) is stored here and returned to every player afterwards,
// so the same pair always gives the same word and the AI is not asked again.
// Storage is an Upstash/Vercel KV Redis reached over REST (env UPSTASH_REDIS_REST_URL/_TOKEN or KV_REST_API_URL/_TOKEN).
// With no store configured it answers 503 and the game falls back to each player's own saved cache.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const PAIR = /^[㐀-鿿]{1,4}\|[㐀-鿿]{1,4}$/;
const WORD = /^[㐀-鿿]{1,4}$/;
const TYPES = new Set(["FORM", "WORD", "MEANING", "SOUND"]);

const redis = async (cmd) => {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(cmd) });
  if (!r.ok) throw new Error("store " + r.status);
  return (await r.json()).result;
};

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (!URL_ || !TOKEN) return res.status(503).json({ error: "No recipe store configured." });
  try {
    if (req.method === "GET") {
      const k = String(req.query?.k || "");
      if (!PAIR.test(k)) return res.status(400).json({ error: "Bad pair." });
      const v = await redis(["GET", "hf:r:" + k]);
      if (!v) return res.status(404).json({ error: "Not locked." });
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.status(200).json(typeof v === "string" ? JSON.parse(v) : v);
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Use GET or POST." });
    let b = req.body;
    if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = null; } }
    if (!b || !PAIR.test(String(b.k)) || !WORD.test(String(b.r)) || !TYPES.has(b.type)) return res.status(400).json({ error: "Bad recipe." });
    const why = String(b.why || "").slice(0, 160);
    // NX: the first answer wins and is never overwritten, which is what makes the pair deterministic
    const ok = await redis(["SET", "hf:r:" + b.k, JSON.stringify({ r: b.r, type: b.type, why }), "NX"]);
    return res.status(200).json({ locked: ok === "OK" });
  } catch { return res.status(502).json({ error: "Recipe store unavailable." }); }
};
