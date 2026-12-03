// Pure helpers for choosing a small model that fits a phone. No DOM and no network here, so they are unit-tested
// in tests/guardrail.html. The Model finder screen (js/models.js) does the searching and the drawing.
//
// The rule of thumb behind it: Android, the WebView and the game keep roughly half the phone's RAM, and the
// model needs some room for its working memory (context) on top of its own file. So
//   room for the model file  =  RAM x 0.5  -  0.6 GB
// A file is "good" if it uses at most 80% of that room, "tight" if it just fits, otherwise "too-big".
// These are estimates, not measurements: real phones vary with what else is running.
const ModelFit = (() => {
  const GB = 1e9;
  const HF = "https://huggingface.co";

  const budgetGB = (ramGB) => Math.max(0.3, ramGB * 0.5 - 0.6);
  const fitOf = (bytes, budget) => { const gb = bytes / GB; return gb <= budget * 0.8 ? "good" : gb <= budget ? "tight" : "too-big"; };

  const quantOf = (file) => (String(file).match(/(IQ\d_[A-Z]+|Q\d_K_[A-Z]|Q\d_K|Q\d_\d|BF16|F16|F32)/i) || [null, "?"])[1].toUpperCase();

  /** GGUF files worth offering: skip vision projectors, importance matrices and split shards. */
  function ggufFiles(siblings = []) {
    return siblings
      .filter(s => /\.gguf$/i.test(s.rfilename) && !/mmproj|imatrix/i.test(s.rfilename) && !/-\d{5}-of-\d{5}/.test(s.rfilename))
      .map(s => ({ file: s.rfilename, bytes: s.size || s.lfs?.size || 0, quant: quantOf(s.rfilename), sha256: s.lfs?.sha256 || s.lfs?.oid || "" }))
      .sort((a, b) => a.bytes - b.bytes);
  }

  // On a phone, speed matters as much as quality, so prefer the common 4-bit/5-bit builds over bigger ones.
  const PREF = ["Q4_K_M", "Q5_K_M", "Q4_K_S", "Q4_0", "IQ4_XS", "Q5_K_S", "Q6_K", "Q3_K_M", "Q4_1", "IQ4_NL", "Q3_K_S", "Q3_K_L", "Q2_K"];
  const FULL = /^(BF16|F16|F32|Q8_0)$/;   // near-full precision: too slow and big for a phone
  const rank = (q) => { const i = PREF.indexOf(q); return i < 0 ? 99 : i; };

  /** The best file for this much room: a comfortable one if there is one, else one that only just fits, else null. */
  function pickQuant(files, budget) {
    const usable = files.filter(f => f.bytes > 0 && !FULL.test(f.quant));
    for (const want of ["good", "tight"]) {
      const c = usable.filter(f => fitOf(f.bytes, budget) === want).sort((a, b) => rank(a.quant) - rank(b.quant) || b.bytes - a.bytes);
      if (c.length) return { ...c[0], fit: want };
    }
    return null;
  }

  // The game forges Chinese words, so families that are good at Chinese rank higher at the same size.
  // This is a rough editorial weight, not a benchmark.
  const FAMILY = [[/qwen/i, 1.25], [/gemma/i, 1.1], [/phi/i, 1.0], [/llama/i, 0.95], [/smollm/i, 0.9]];
  function score(id, params) { const f = FAMILY.find(([re]) => re.test(id)); return params * (f ? f[1] : 0.9); }

  /** Parameters in billions, from the GGUF header if the search gave it, else from a "3b" in the name. */
  function paramsB(model) {
    const t = model?.gguf?.total;
    if (t) return t / GB;
    const m = /(\d+(?:\.\d+)?)\s*b(?![a-z])/i.exec(model?.id || "");
    return m ? +m[1] : 0;
  }
  /** Smallest plausible file for a model of this size (about a 3-4 bit build). Used to hide the hopeless ones early. */
  const roughMinGB = (params) => params * 0.45;

  const searchUrl = (q, limit = 20) => `${HF}/api/models?search=${encodeURIComponent(q)}&filter=gguf&sort=downloads&direction=-1&limit=${limit}` +
    ["downloads", "likes", "gguf", "tags", "gated"].map(k => `&expand%5B%5D=${k}`).join("");
  const detailUrl = (id) => `${HF}/api/models/${id}?blobs=true`;
  const downloadUrl = (id, file) => `${HF}/${id}/resolve/main/${file.split("/").map(encodeURIComponent).join("/")}?download=true`;
  const pageUrl = (id) => `${HF}/${id}`;
  const serverCommand = (file) => `llama-server -m "${file.split("/").pop()}" --host 127.0.0.1 --port 8080 -c 4096`;
  const licenseOf = (tags = []) => (tags.find(t => /^license:/.test(t)) || "").replace("license:", "") || "see page";
  /** Plain text models only: vision, audio and omni builds can't help forge words. */
  const isTextModel = (id) => !/(^|[-_/. ])(vl|omni|vision|audio|asr|tts|clip|embed(ding)?s?)([-_/. ]|$)/i.test(id);
  const nameMatches = (id, q) => { const n = (s) => s.toLowerCase().replace(/[^a-z0-9.]/g, ""); return n(id).includes(n(q)); };

  /** A safe local file name for a download: just the last path part, letters/digits/._- only. */
  const localName = (file) => String(file).split("/").pop().replace(/[^A-Za-z0-9._-]/g, "_");
  return { GB, localName, budgetGB, fitOf, quantOf, ggufFiles, pickQuant, score, paramsB, roughMinGB, searchUrl, detailUrl, downloadUrl, pageUrl, serverCommand, licenseOf, nameMatches, isTextModel };
})();
