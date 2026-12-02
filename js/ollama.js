// Local AI layer: Ollama bridge (structured JSON output) + Guardrail sanitizer.
// The AI only *proposes* a fusion; the Guardrail decides whether it is real.

const Guardrail = (() => {
  const LINKS = ["FORM", "WORD", "MEANING", "SOUND"];
  const toneless = (py) => Lexicon.stripTones(py || "").replace(/[0-9]/g, "");

  // Classify the relationship ourselves instead of trusting the model's label.
  function verifyLink(a, b, r, claimed) {
    const sp = window.SPLITS[r];
    if (sp && ((sp[0] === a && sp[1] === b) || (sp[0] === b && sp[1] === a))) return "FORM";
    if (r === a + b || r === b + a) return "WORD";
    if (r.length > 1 && (r.includes(a) || r.includes(b))) return "WORD";
    if (r.length === 1 && sp && (sp.includes(a) || sp.includes(b))) return "FORM";
    const pr = toneless(Lexicon.get(r)?.py);
    if (pr && [a, b].some(x => toneless(Lexicon.get(x)?.py) === pr)) return "SOUND";
    return claimed === "SOUND" ? "MEANING" : "MEANING";
  }

  /**
   * @param raw  string | object returned by the model
   * @param a,b  the two inputs
   * @param exclude  results already known for this pair
   * @returns {ok:true, result, pinyin, meaning, link, why, corrected} | {ok:false, reason, detail}
   */
  function validate(raw, a, b, exclude = []) {
    let obj = raw;
    if (typeof raw === "string") {
      try { obj = JSON.parse(raw); }
      catch {
        const m = raw.match(/\{[\s\S]*\}/);           // salvage JSON wrapped in prose
        try { obj = m ? JSON.parse(m[0]) : null; } catch { obj = null; }
      }
    }
    if (!obj || typeof obj !== "object") return { ok: false, reason: "malformed", detail: "response was not JSON" };
    let r = typeof obj.result === "string" ? obj.result : "";
    r = r.normalize("NFKC").replace(/[\s"'“”‘’「」『』《》()（）。，、！？!?.,:;：；\-·]/g, "");
    if (!r) return { ok: false, reason: "empty", detail: "no result given" };
    if (!Lexicon.isHan(r)) return { ok: false, reason: "non_cjk", detail: `"${r}" is not Chinese characters` };
    if (r.length > 4) return { ok: false, reason: "too_long", detail: `"${r}" is longer than 4 characters` };
    if (r === a || r === b) return { ok: false, reason: "echo", detail: `"${r}" just repeats an input` };
    if (exclude.includes(r)) return { ok: false, reason: "duplicate", detail: `"${r}" was already found from this pair` };
    const entry = Lexicon.get(r);
    if (!entry) return { ok: false, reason: "not_a_word", detail: `"${r}" is not in the dictionary (hallucination)` };
    const claimed = LINKS.includes(obj.link_type) ? obj.link_type : "MEANING";
    const link = verifyLink(a, b, r, claimed);
    let why = typeof obj.explanation === "string" ? obj.explanation.replace(/\s+/g, " ").trim() : "";
    if (why.length > 240) why = why.slice(0, 237).replace(/\s\S*$/, "") + "…";
    if (!why) why = `${a} and ${b} come together as ${r}.`;
    return { ok: true, result: r, pinyin: entry.py, meaning: entry.g, link, why, corrected: link !== claimed, claimed };
  }

  // Greedy longest-match segmentation against CC-CEDICT. null = contains something that isn't a real word.
  const PUNCT = /[\s，。！？、,.!?;；:："'“”]/g;
  function segment(s) {
    s = (s || "").replace(PUNCT, "");
    if (!s || !Lexicon.isHan(s)) return null;
    const out = [];
    for (let i = 0; i < s.length;) {
      let w = null;
      for (let n = Math.min(6, s.length - i); n >= 1; n--) if (Lexicon.has(s.substr(i, n))) { w = s.substr(i, n); break; }
      if (!w) return null;
      out.push(w); i += w.length;
    }
    return out;
  }

  // Sentence grading: the AI only *advises*; the game clamps, cross-checks and decides.
  function judge(raw, sentence, hasTarget) {
    let obj = raw;
    if (typeof raw === "string") {
      try { obj = JSON.parse(raw); }
      catch { const m = raw.match(/\{[\s\S]*\}/); try { obj = m ? JSON.parse(m[0]) : null; } catch { obj = null; } }
    }
    if (!obj || typeof obj !== "object") return { ok: false, reason: "malformed", detail: "response was not JSON" };
    const plain = sentence.replace(PUNCT, "");
    let score = Math.round(Number(obj.score));
    if (!Number.isFinite(score)) return { ok: false, reason: "malformed", detail: "no numeric score" };
    score = Math.max(1, Math.min(5, score));
    let grammatical = obj.grammatical === true || obj.grammatical === "true";
    const notes = [];
    // correction must be real Chinese made of dictionary words, otherwise it is dropped
    // small models like to append pinyin "(Nǐ ài wǒ)": strip brackets and Latin letters first
    let correction = typeof obj.correction === "string" ? obj.correction.normalize("NFKC").replace(/[（(][^)）]*[)）]/g, "").replace(/[A-Za-zÀ-ɏ]/g, "").trim() : "";
    const overlap = (c) => { const ch = [...c.replace(PUNCT, "")]; return ch.length ? ch.filter(x => plain.includes(x)).length / ch.length : 0; };
    if (correction && (correction.replace(PUNCT, "").length > 40 || !segment(correction))) { notes.push("dropped an invalid correction"); correction = ""; }
    // a correction is a *fix* of the learner's sentence, not a brand-new one
    if (correction && overlap(correction) < 0.4) { notes.push("dropped an unrelated correction"); correction = ""; }
    if (correction.replace(PUNCT, "") === plain) correction = "";
    // self-consistency: "ungrammatical" but nothing to fix → trust the missing fix; "perfect" but rewritten → not perfect
    if (!grammatical && !correction) { grammatical = true; notes.push("AI said ungrammatical but offered no fix"); }
    if (!grammatical) score = Math.min(score, 2);
    if (grammatical && correction && score === 5) score = 4;
    let translation = typeof obj.translation === "string" ? obj.translation.replace(/[㐀-鿿]/g, "").replace(/\s+/g, " ").trim() : "";
    if (translation.length > 160) translation = translation.slice(0, 157) + "…";
    let feedback = typeof obj.feedback === "string" ? obj.feedback.replace(/\s+/g, " ").trim() : "";
    if (feedback.length > 160) feedback = feedback.slice(0, 157) + "…";
    const matches = hasTarget ? (obj.matches_prompt === true || obj.matches_prompt === "true") : true;
    return { ok: true, grammatical, score, correction, translation: translation || "(no translation)", feedback, matches, notes };
  }

  // Example sentence for a flashcard: must contain the word and be made only of dictionary words.
  function example(raw, word) {
    let obj = raw;
    if (typeof raw === "string") {
      try { obj = JSON.parse(raw); }
      catch { const m = raw.match(/\{[\s\S]*\}/); try { obj = m ? JSON.parse(m[0]) : null; } catch { obj = null; } }
    }
    if (!obj || typeof obj !== "object") return { ok: false, reason: "malformed", detail: "response was not JSON" };
    const sentence = typeof obj.sentence === "string" ? obj.sentence.normalize("NFKC").replace(/\s+/g, "").replace(/[.]/g, "。").replace(/[?]/g, "？").replace(/[!]/g, "！").replace(/,/g, "，") : "";
    const bare = sentence.replace(PUNCT, "");
    if (!bare) return { ok: false, reason: "empty", detail: "no sentence" };
    if (!Lexicon.isHan(bare)) return { ok: false, reason: "non_cjk", detail: "sentence is not all Chinese characters" };
    if (bare.length > 24) return { ok: false, reason: "too_long", detail: "sentence longer than 24 characters" };
    if (!bare.includes(word)) return { ok: false, reason: "missing_word", detail: `sentence doesn't use ${word}` };
    const seg = segment(bare);
    if (!seg) return { ok: false, reason: "not_words", detail: "contains something that isn't a dictionary word" };
    let translation = typeof obj.translation === "string" ? obj.translation.replace(/[\u3400-\u9fff]/g, "").replace(/\s+/g, " ").trim() : "";
    if (!translation) return { ok: false, reason: "empty", detail: "no translation" };
    if (translation.length > 160) translation = translation.slice(0, 157) + "…";
    return { ok: true, sentence: /[。！？]$/.test(sentence) ? sentence : sentence + "。", translation, words: seg };
  }

  // A character's spoken line: simple Chinese made only of dictionary words, plus an English gloss.
  function cleanZh(x) {
    return (typeof x === "string" ? x : "").normalize("NFKC")
      .replace(/[（(][^)）]*[)）]/g, "").replace(/[A-Za-zÀ-ɏ0-9"“”'‘’\s]/g, "")
      .replace(/,/g, "，").replace(/\?/g, "？").replace(/!/g, "！").replace(/\./g, "。");
  }
  function line(rawZh, rawEn) {
    let zh = cleanZh(rawZh);
    const bare = zh.replace(PUNCT, "").replace(/[…—～~·]/g, "");
    if (!bare) return { ok: false, reason: "empty", detail: "no Chinese reply" };
    if (!Lexicon.isHan(bare)) return { ok: false, reason: "non_cjk", detail: "reply has non-Chinese characters" };
    if (bare.length > 40) return { ok: false, reason: "too_long", detail: "reply longer than 40 characters" };
    if (!segment(bare)) return { ok: false, reason: "not_words", detail: "reply contains something that isn't a dictionary word" };
    let en = typeof rawEn === "string" ? rawEn.replace(/[㐀-鿿]/g, "").replace(/\s+/g, " ").trim() : "";
    if (en.length > 200) en = en.slice(0, 197) + "…";
    return { ok: true, zh, en };
  }
  function parse(raw) {
    if (raw && typeof raw === "object") return raw;
    try { return JSON.parse(raw); }
    catch { const m = String(raw || "").match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : null; } catch { return null; } }
  }
  function npcReply(raw) {
    const o = parse(raw);
    if (!o || typeof o !== "object") return { ok: false, reason: "malformed", detail: "response was not JSON" };
    const l = line(o.reply_zh, o.reply_en);
    if (!l.ok) return l;
    let mood = Math.round(Number(o.mood)); if (!Number.isFinite(mood)) mood = 0;
    return { ...l, understood: o.understood === true || o.understood === "true", mood: Math.max(-2, Math.min(2, mood)) };
  }
  function persuasion(raw) {
    const o = parse(raw);
    if (!o || typeof o !== "object") return { ok: false, reason: "malformed", detail: "response was not JSON" };
    const l = line(o.reply_zh, o.reply_en);
    let sincerity = Math.round(Number(o.sincerity));
    if (!Number.isFinite(sincerity)) return { ok: false, reason: "malformed", detail: "no sincerity score" };
    sincerity = Math.max(0, Math.min(10, sincerity));
    return { ok: true, sincerity, polite: o.polite === true || o.polite === "true", grammatical: o.grammatical === true || o.grammatical === "true",
             zh: l.ok ? l.zh : "", en: l.ok ? l.en : "" };
  }
  // The AI may only pick from the list the game gave it.
  function choice(raw, n) {
    const o = parse(raw);
    const i = Math.round(Number(o?.index));
    return Number.isInteger(i) && i >= 0 && i < n ? i : 0;
  }

  return { validate, verifyLink, LINKS, segment, judge, example, line, npcReply, persuasion, choice };
})();

const Ollama = (() => {
  const BASE = "http://localhost:11434";
  let online = false, models = [], model = null;
  const PREFERRED = ["gemma4:mini", "qwen3.5:2b", "qwen3:4b", "qwen2.5:3b", "gemma3:4b", "llama3.2:3b", "llama3.2:1b"];

  // Pinyin/meaning are not requested: the dictionary supplies them (fewer tokens, nothing to hallucinate).
  const SCHEMA = {
    type: "object",
    properties: {
      result: { type: "string", description: "1-4 Simplified Chinese characters" },
      link_type: { type: "string", enum: ["FORM", "WORD", "MEANING", "SOUND"] },
      explanation: { type: "string", description: "one short English sentence" },
    },
    required: ["result", "link_type", "explanation"],
  };

  const SYSTEM = `You are the spirit of a Chinese character forge in a word-crafting game. The player combines two Chinese items. Reply with ONE real, common Simplified Chinese character or word (1-4 hanzi) that is the most satisfying, logical result of combining them, like a crafting game: 水+冷=冰, 云+水=雨, 日+月=明, 火+山=火山.
Link types: FORM (components of a real character), WORD (they form a real compound word), MEANING (the ideas combine into a related concept), SOUND (pun/homophone).
Rules:
- The result MUST be a real word found in a standard Chinese dictionary. Never invent words.
- Do NOT just glue A and B together unless that exact compound is a common word.
- Prefer a candidate from the provided dictionary shortlist when one fits; otherwise choose another real common word linked by meaning.
- explanation: one short English sentence (max 20 words).
Reply with the JSON object only. Do not explain or reason step by step.`;

  async function timed(url, opts = {}, ms = 3000) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), ms);
    try { return await fetch(url, { ...opts, signal: ac.signal }); } finally { clearTimeout(t); }
  }

  async function probe() {
    try {
      const r = await timed(`${BASE}/api/tags`, {}, 2500);
      const j = await r.json();
      models = (j.models || []).map(m => m.name);
      if (!model || !models.includes(model)) {
        const saved = localStorage.getItem("hf.model");
        model = (saved && models.includes(saved)) ? saved : (PREFERRED.find(p => models.includes(p)) || models.find(m => !/embed/i.test(m)) || null);
      }
      online = !!model;
    } catch { online = false; }
    return { online, models, model };
  }

  function warm() {
    if (!online) return;
    fetch(`${BASE}/api/generate`, { method: "POST", body: JSON.stringify({ model, prompt: "", keep_alive: "30m" }) }).catch(() => {});
  }

  function describe(x) {
    const e = Lexicon.get(x);
    return e ? `${x} (${e.py}: ${e.g})` : x;
  }

  async function chat(messages, temperature, ms) {
    const r = await timed(`${BASE}/api/chat`, {
      method: "POST",
      body: JSON.stringify({
        model, messages, stream: false, think: false, keep_alive: "30m", format: SCHEMA,
        options: { temperature, num_predict: 300, seed: 7 },
      }),
    }, ms);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    return j.message?.content ?? "";
  }

  const JUDGE_SCHEMA = {
    type: "object",
    properties: {
      grammatical: { type: "boolean" },
      score: { type: "integer", minimum: 1, maximum: 5 },
      translation: { type: "string" },
      correction: { type: "string" },
      matches_prompt: { type: "boolean" },
      feedback: { type: "string" },
    },
    required: ["grammatical", "score", "translation", "correction", "matches_prompt", "feedback"],
  };
  const JUDGE_SYSTEM = `You are a warm but honest Mandarin teacher. A learner built a sentence from word tiles. Grade it.
- grammatical: true if a native speaker would accept it as a correct sentence (casual speech is fine).
- score: 1 = broken, 2 = understandable but wrong, 3 = correct but awkward, 4 = good, 5 = perfectly natural.
- translation: literal English translation of the learner's sentence AS WRITTEN (not what they meant).
- correction: the most natural Simplified Chinese version of what they meant; repeat the sentence unchanged if it is already natural.
- matches_prompt: true if the sentence expresses the target meaning (true when there is no target).
- feedback: ONE short encouraging English tip (max 20 words).
Reply with the JSON object only. Do not explain or reason step by step.`;

  /** Grade a learner sentence. Returns Guardrail.judge() verdict. */
  async function judge(sentence, target = null) {
    if (!online) return { ok: false, reason: "offline" };
    const messages = [
      { role: "system", content: JUDGE_SYSTEM },
      { role: "user", content: `Sentence: ${sentence}\nTarget meaning: ${target ? `"${target}"` : "(free sentence, none)"}` },
    ];
    for (let attempt = 0; attempt < 2; attempt++) {
      let raw;
      try {
        const r = await timed(`${BASE}/api/chat`, { method: "POST", body: JSON.stringify({
          model, messages, stream: false, think: false, keep_alive: "30m", format: JUDGE_SCHEMA,
          options: { temperature: attempt ? 0.4 : 0, num_predict: 300, seed: 7 } }) }, 30000);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        raw = (await r.json()).message?.content ?? "";
      } catch (e) { return { ok: false, reason: e.name === "AbortError" ? "timeout" : "network", detail: String(e.message || e) }; }
      const v = Guardrail.judge(raw, sentence, !!target);
      if (v.ok) return { ...v, raw };
    }
    return { ok: false, reason: "malformed", detail: "AI gave no usable grade" };
  }

  const EX_SCHEMA = { type: "object", properties: { sentence: { type: "string" }, translation: { type: "string" } }, required: ["sentence", "translation"] };
  /** One short, everyday example sentence using `word` (validated by Guardrail.example). */
  async function example(word) {
    if (!online) return { ok: false, reason: "offline" };
    const e = Lexicon.get(word);
    const messages = [
      { role: "system", content: "You write example sentences for Chinese flashcards. Give ONE short, everyday Simplified Chinese sentence (6-16 characters) that uses the exact word given, suitable for a beginner, plus its English translation. Use only common words. Reply with the JSON object only. Do not explain or reason step by step." },
      { role: "user", content: `Word: ${word}${e ? ` (${e.py}: ${e.g})` : ""}` },
    ];
    let last = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      let raw;
      try {
        const r = await timed(`${BASE}/api/chat`, { method: "POST", body: JSON.stringify({
          model, messages, stream: false, think: false, keep_alive: "30m", format: EX_SCHEMA,
          options: { temperature: attempt ? 0.7 : 0.3, num_predict: 200, seed: 7 + attempt } }) }, 30000);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        raw = (await r.json()).message?.content ?? "";
      } catch (err) { return { ok: false, reason: err.name === "AbortError" ? "timeout" : "network" }; }
      const v = Guardrail.example(raw, word);
      if (v.ok) return { ...v, attempts: attempt + 1 };
      last = v;
      messages.push({ role: "assistant", content: String(raw).slice(0, 300) }, { role: "user", content: `Rejected: ${v.detail}. Try again with a simple sentence that contains ${word}.` });
    }
    return last;
  }

  // ---------- Journey: village characters ----------
  const NOTHINK = "Reply with the JSON object only. Do not explain or reason step by step.";
  async function ask(system, user, schema, temperature = 0.4, num = 300) {
    const r = await timed(`${BASE}/api/chat`, { method: "POST", body: JSON.stringify({
      model, stream: false, think: false, keep_alive: "30m", format: schema,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      options: { temperature, num_predict: num } }) }, 30000);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()).message?.content ?? "";
  }
  const errReason = (e) => ({ ok: false, reason: e.name === "AbortError" ? "timeout" : "network" });

  const TALK_SCHEMA = { type: "object", properties: {
    reply_zh: { type: "string" }, reply_en: { type: "string" }, understood: { type: "boolean" }, mood: { type: "integer" } },
    required: ["reply_zh", "reply_en", "understood", "mood"] };
  /** In-character reply to the player's sentence. history: [{who:"player"|"npc", zh}] */
  async function npcTalk(npc, history, sentence, context = "") {
    if (!online) return { ok: false, reason: "offline" };
    const system = `You are ${npc.name} (${npc.en}), ${npc.persona}. You live in a small Chinese village in a language-learning game. The player is a beginner who can only speak using a few word tiles, so be patient, warm and in character.
Reply in VERY simple Simplified Chinese (HSK 1-3 words), at most 20 characters, no pinyin, plus an English translation.
understood: whether the player's sentence made sense. mood: -2 (annoyed) to 2 (delighted) about what the player said.
${context}
${NOTHINK}`;
    const past = history.slice(-6).map(h => `${h.who === "player" ? "Player" : "You"}: ${h.zh}`).join("\n");
    const user = `${past ? `Conversation so far:\n${past}\n` : ""}Player now says: ${sentence}`;
    let last;
    for (let attempt = 0; attempt < 2; attempt++) {
      try { last = Guardrail.npcReply(await ask(system, user, TALK_SCHEMA, attempt ? 0.7 : 0.5)); }
      catch (e) { return errReason(e); }
      if (last.ok) return last;
    }
    return last;
  }

  const PERSUADE_SCHEMA = { type: "object", properties: {
    grammatical: { type: "boolean" }, polite: { type: "boolean" }, sincerity: { type: "integer", minimum: 0, maximum: 10 },
    reply_zh: { type: "string" }, reply_en: { type: "string" } },
    required: ["grammatical", "polite", "sincerity", "reply_zh", "reply_en"] };
  /** The Buddha judges how sincerely the player begs for a word. */
  async function persuade(npc, sentence, wish) {
    if (!online) return { ok: false, reason: "offline" };
    const system = `You are ${npc.name} (${npc.en}), ${npc.persona}. A beginner Chinese learner kneels before you, offers incense and asks, in Chinese, to be granted the word for "${wish}". They can only use a few word tiles.
Judge their request: grammatical (is it acceptable Chinese?), polite (do they ask respectfully, e.g. with 请 or 谢谢?), sincerity 0-10 (how earnest and fitting the plea is; a bare command is 2, a polite heartfelt request is 8+).
Then reply in character in VERY simple Simplified Chinese (at most 16 characters), plus an English translation.
${NOTHINK}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      let v;
      try { v = Guardrail.persuasion(await ask(system, `The learner says: ${sentence}`, PERSUADE_SCHEMA, attempt ? 0.5 : 0.2)); }
      catch (e) { return errReason(e); }
      if (v.ok) return v;
    }
    return { ok: false, reason: "malformed" };
  }

  const SUGGEST_SCHEMA = { type: "object", properties: { words: { type: "array", items: { type: "string" } } }, required: ["words"] };
  /** When the dictionary lookup finds nothing: the AI proposes words, the game keeps only real, clean ones. */
  async function suggestWords(wish) {
    if (!online) return [];
    try {
      const raw = await ask(`List up to 6 common Simplified Chinese words (1-4 characters each, no pinyin) that mean or best express "${wish}". ${NOTHINK}`, wish, SUGGEST_SCHEMA, 0.2, 120);
      const o = JSON.parse(raw);
      return [...new Set((o.words || []).map(w => String(w).normalize("NFKC").replace(/[^\u3400-\u9fff]/g, "")))]
        .filter(w => w && w.length <= 4 && Lexicon.clean(w));
    } catch { return []; }
  }

  const CHOICE_SCHEMA = { type: "object", properties: { index: { type: "integer" } }, required: ["index"] };
  /** Pick the best of the game's dictionary candidates for an English meaning. */
  async function chooseWord(wish, candidates) {
    if (!online || candidates.length < 2) return 0;
    const list = candidates.map((w, i) => `${i}: ${w} (${Lexicon.get(w)?.g.slice(0, 60) || ""})`).join("\n");
    try { return Guardrail.choice(await ask(`Pick the Chinese word that best and most commonly means "${wish}" for a beginner. ${NOTHINK}`, list, CHOICE_SCHEMA, 0, 40), candidates.length); }
    catch { return 0; }
  }

  const TEACH_SCHEMA = { type: "object", properties: {
    index: { type: "integer" }, explanation: { type: "string" }, example_zh: { type: "string" }, example_en: { type: "string" } },
    required: ["index", "explanation", "example_zh", "example_en"] };
  /** The teacher picks a related word to teach (from the game's list) and explains it. */
  async function teach(npc, known, candidates) {
    const fallback = { ok: true, index: 0, explanation: "", example: null };
    if (!online) return fallback;
    const list = candidates.map((w, i) => `${i}: ${w} (${Lexicon.get(w)?.py}: ${Lexicon.get(w)?.g.slice(0, 50)})`).join("\n");
    const system = `You are ${npc.name}, ${npc.persona}. The student knows the word "${known}". Choose the ONE most useful new word for a beginner from the numbered list, explain it in one short English sentence (how it relates to "${known}"), and give one short, simple example sentence in Simplified Chinese (6-14 characters) that uses it, with an English translation. ${NOTHINK}`;
    try {
      const raw = await ask(system, list, TEACH_SCHEMA, 0.3, 300);
      const o = (() => { try { return JSON.parse(raw); } catch { return null; } })();
      const index = Guardrail.choice(raw, candidates.length);
      let explanation = typeof o?.explanation === "string" ? o.explanation.replace(/\s+/g, " ").trim().slice(0, 200) : "";
      const ex = Guardrail.example({ sentence: o?.example_zh, translation: o?.example_en }, candidates[index]);
      return { ok: true, index, explanation, example: ex.ok ? ex : null };
    } catch { return fallback; }
  }

  /** Ask the model to fuse a + b. Returns validated result or {ok:false}. */
  async function fuse(a, b, exclude = [], log = () => {}) {
    if (!online) return { ok: false, reason: "offline", detail: "Ollama is not running" };
    const messages = [
      { role: "system", content: SYSTEM },
      { role: "user", content: `A: ${describe(a)}\nB: ${describe(b)}\nDictionary shortlist: ${[...Lexicon.containing(a), ...Lexicon.containing(b)].filter(w => !exclude.includes(w)).join(" ")}${exclude.length ? `\nAlready discovered from this pair (give something different): ${exclude.join(", ")}` : ""}` },
    ];
    let last = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      let raw;
      try { raw = await chat(messages, attempt === 0 ? 0 : 0.6, 30000); }
      catch (e) { return { ok: false, reason: e.name === "AbortError" ? "timeout" : "network", detail: String(e.message || e) }; }
      const v = Guardrail.validate(raw, a, b, exclude);
      log({ attempt, raw, verdict: v });
      if (v.ok) return { ...v, attempts: attempt + 1 };
      last = v;
      messages.push({ role: "assistant", content: typeof raw === "string" ? raw.slice(0, 400) : "" });
      messages.push({ role: "user", content: `Rejected: ${v.detail}. Answer again with a different REAL, common Simplified Chinese word that exists in a standard dictionary.` });
    }
    return { ...last, attempts: 3 };
  }

  return {
    probe, warm, fuse, judge, example, npcTalk, persuade, chooseWord, teach, suggestWords,
    get online() { return online; }, get models() { return models; },
    get model() { return model; },
    setModel(m) { model = m; localStorage.setItem("hf.model", m); },
  };
})();
