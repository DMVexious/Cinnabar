// Free shared AI: a small proxy so anyone can try the AI without their own key.
// The Groq key lives only in the Vercel environment variable GROQ_API_KEY. It is never sent to the browser,
// never written to a file, and never logged.
//
// Limits (keep the free quota alive):
//   - one model only, and the number of tokens per answer is capped
//   - requests are small and limited to a few messages
//   - each connection (IP address) gets MAX_PER_WINDOW requests per WINDOW_MS.
//     The counter lives in this function instance, so it is a best-effort limit, not an exact one.
const MODEL = "qwen/qwen3.8-27b";
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 30;
const MAX_TOKENS = 600;
const MAX_BODY_CHARS = 16000;
const MAX_MESSAGES = 6;
const ROLES = new Set(["system", "user", "assistant"]);
const hits = new Map();

function overLimit(ip) {
  const now = Date.now();
  let h = hits.get(ip);
  if (!h || now > h.reset) h = { count: 0, reset: now + WINDOW_MS };
  h.count++;
  hits.set(ip, h);
  if (hits.size > 5000) hits.clear();
  return h.count > MAX_PER_WINDOW;
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });

  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(503).json({ error: "The shared AI is not set up yet. Use your own key or a local model." });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";
  if (overLimit(ip)) return res.status(429).json({ error: "Too many requests from this connection. Try again later, or use your own key." });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== "object") return res.status(400).json({ error: "Send a JSON body." });
  if (JSON.stringify(body).length > MAX_BODY_CHARS) return res.status(413).json({ error: "Request too large." });
  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > MAX_MESSAGES) {
    return res.status(400).json({ error: "Send between 1 and 6 messages." });
  }
  let safe;
  try {
    safe = body.messages.map((m) => {
      if (!m || !ROLES.has(m.role)) throw new Error("bad role");
      return { role: m.role, content: String(m.content ?? "").slice(0, 6000) };
    });
  } catch { return res.status(400).json({ error: "Each message needs a valid role." }); }

  const payload = {
    model: MODEL,
    messages: safe,
    temperature: Math.min(Math.max(Number(body.temperature) || 0, 0), 1),
    max_tokens: Math.min(Number(body.max_tokens) || 300, MAX_TOKENS),
    response_format: { type: "json_object" },
    reasoning_effort: "none",
  };
  if (Number.isInteger(body.seed)) payload.seed = body.seed;

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 25000);
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(payload),
      signal: ac.signal,
    });
    // a rejected key is our problem, not the visitor's
    if (r.status === 401 || r.status === 403) return res.status(503).json({ error: "The shared AI is unavailable right now." });
    const text = await r.text();
    res.setHeader("Content-Type", "application/json");
    return res.status(r.status).send(text);
  } catch {
    return res.status(504).json({ error: "The shared AI didn't answer in time." });
  } finally {
    clearTimeout(timer);
  }
};
