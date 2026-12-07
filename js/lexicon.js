// Lexicon: CC-CEDICT lookup, rarity tiers, search helpers.
const Lexicon = (() => {
  const map = new Map();
  for (const line of window.LEXICON_RAW.split("\n")) {
    const [w, py, g] = line.split("\t");
    if (w) map.set(w, { py, g });
  }
  window.LEXICON_RAW = null; // free the big string
  // common characters with several readings: the most common reading first, the others kept as `alts`
  for (const [ch, fx] of Object.entries(window.PINYIN_FIX || {})) {
    const old = map.get(ch);
    map.set(ch, { py: fx.py, g: fx.g, alts: fx.alts || [], was: old });
  }
  /** Reading of the single character at `i` in `text`, judged from the characters around it (falls back to the main reading). */
  function pyAt(text, i) {
    const ch = text[i], e = map.get(ch);
    if (!e) return "";
    const p = text[i - 1] || "", n = text[i + 1] || "", p2 = text[i - 2] || "";
    for (const [c, test, py] of window.PINYIN_RULES || []) if (c === ch) { try { if (test(p, n, p2)) return py; } catch {} }
    return e.py;
  }

  const HAN = /^[㐀-鿿\u{20000}-\u{2ffff}]+$/u;
  const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
  const RARITY_LABEL = { common: "COMMON", uncommon: "UNCOMMON", rare: "RARE", epic: "EPIC", legendary: "LEGENDARY" };

  function get(w) { return map.get(w) || null; }
  function has(w) { return map.has(w); }
  function isHan(s) { return typeof s === "string" && HAN.test(s); }

  function rarity(w) {
    if (window.STARTERS.includes(w) || window.ROOT_SET?.has(w)) return "common"; // given building blocks
    // Tier = the more generous of HSK level and real-world frequency (SUBTLEX-CH rank).
    const h = window.HSK_LEVEL[w], f = window.FREQ_RANK[w];
    const byHsk = h ? (h <= 2 ? 0 : h <= 4 ? 1 : h <= 6 ? 2 : 3) : 4;
    const byFreq = f === undefined ? 4 : f < 2000 ? 0 : f < 6000 ? 1 : f < 15000 ? 2 : 3;
    return RARITIES[Math.min(byHsk, byFreq)];
  }
  const rarityIndex = (w) => RARITIES.indexOf(rarity(w));

  const stripTones = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ü/g, "v").replace(/\s+/g, "").toLowerCase();

  function matches(w, q) {
    if (!q) return true;
    q = q.trim().toLowerCase();
    if (w.includes(q)) return true;
    const e = get(w);
    if (!e) return false;
    if (stripTones(e.py).startsWith(stripTones(q))) return true;
    return e.g.toLowerCase().includes(q);
  }

  function hsk(w) { return window.HSK_LEVEL[w] || null; }

  // Retrieval for the AI: common real words that contain any character of x.
  let byChar = null;
  function containing(x, n = 12) {
    if (!byChar) {
      byChar = new Map();
      for (const w of map.keys()) {
        if (w.length < 2 || window.FREQ_RANK[w] === undefined) continue;
        for (const c of new Set(w)) (byChar.get(c) || byChar.set(c, []).get(c)).push(w);
      }
      for (const l of byChar.values()) l.sort((a, b) => window.FREQ_RANK[a] - window.FREQ_RANK[b]);
    }
    const out = new Set();
    for (const c of new Set(x)) for (const w of (byChar.get(c) || []).slice(0, n)) if (w !== x) out.add(w);
    return [...out].slice(0, n);
  }

  // Reverse dictionary: real, common words whose English meaning matches `en`.
  const BAD_WORD = /\(vulgar\)|\bpenis\b|\bvagina\b|\bfuck|porn|erotic|intercourse|prostitut|\bnaked\b/i; // never granted
  const BAD_SENSE = /variant of|surname|used in |abbr\.|\(Tw\)|\(Cantonese\)|\(dialect\)|\(archaic\)|\(slang\)|\(coll\.\)/i; // sense ignored
  function byMeaning(en, n = 10) {
    const q = String(en || "").toLowerCase().replace(/^(to|a|an|the)\s+/, "").replace(/[^a-z' -]/g, "").trim();
    if (q.length < 2) return [];
    const word = new RegExp("\\b" + q.replace(/[-']/g, "\\$&") + "s?\\b");
    const hits = [];
    for (const [w, e] of map) {
      if (w.length > 4 || BAD_WORD.test(e.g)) continue;
      const senses = e.g.split(/[\/;]/).filter(x => !BAD_SENSE.test(x))
        .map(s => s.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, "").replace(/^\s*(to|a|an|the)\s+/, "").trim());
      let best = 9;
      for (const s of senses) {
        if (s === q || s === q + "s") best = Math.min(best, 0);
        else if (word.test(s) && s.split(" ").length <= 4) best = Math.min(best, 1);
      }
      if (best === 9) continue;
      const rank = window.FREQ_RANK[w] ?? 60000, hsk = window.HSK_LEVEL[w] || 10;
      if (rank > 40000 && hsk > 6) continue; // obscure
      hits.push({ w, score: best * 50000 + Math.min(rank, hsk * 4000) });
    }
    return hits.sort((a, b) => a.score - b.score).slice(0, n).map(h => h.w);
  }

  const clean = (w) => !!map.get(w) && !BAD_WORD.test(map.get(w).g);
  return { byMeaning, clean, pyAt, get, has, isHan, rarity, rarityIndex, RARITIES, RARITY_LABEL, matches, stripTones, hsk, containing, size: () => map.size };
})();
