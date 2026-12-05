// Lists the one model the free shared AI uses. It does not call Groq, so checking the connection costs nothing.
const MODEL = "llama-3.1-8b-instant";

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Use GET." });
  res.setHeader("Cache-Control", "public, max-age=600");
  return res.status(200).json({ object: "list", data: [{ id: MODEL, object: "model" }] });
};
