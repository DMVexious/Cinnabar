class_name Judge
extends RefCounted
## Grades a learner's Chinese sentence with the AI. Port of Ollama.judge (js/ollama.js) and the checks of Guardrail.judge.
## The AI only advises: scores are clamped, and a correction is dropped unless it is real Chinese close to what was written.

const SYSTEM := """You are a warm but honest Mandarin teacher. A learner built a sentence from word tiles. Grade it.
- grammatical: true if a native speaker would accept it as a correct sentence (casual speech is fine).
- score: 1 = broken, 2 = understandable but wrong, 3 = correct but awkward, 4 = good, 5 = perfectly natural.
- translation: literal English translation of the learner's sentence AS WRITTEN (not what they meant).
- correction: the most natural Simplified Chinese version of what they meant; repeat the sentence unchanged if it is already natural.
- matches_prompt: true if the sentence expresses the target meaning, even when the wording differs (a synonym or another correct sentence). false only when the meaning is different. (true when there is no target).
- A correct, natural sentence with the right meaning should get score 4 or 5.
- feedback: ONE short encouraging English tip (max 20 words).
Reply with the JSON object only. Do not explain or reason step by step."""

const PUNCT := ["，", "。", "！", "？", "、", ",", ".", "!", "?"]


## Returns {ok, grammatical, score, correction, translation, feedback, matches, notes} or {ok: false, reason}.
static func grade(sentence: String, target: String) -> Dictionary:
	if not Ai.online:
		return {"ok": false, "reason": "offline"}
	var messages := [
		{"role": "system", "content": SYSTEM},
		{"role": "user", "content": "Sentence: %s\nTarget meaning: %s" % [sentence, ("\"%s\"" % target) if target != "" else "(free sentence, none)"]},
	]
	for attempt in 2:
		var raw := await Ai.complete(messages, 0.0 if attempt == 0 else 0.4, 300, 30.0)
		if raw == "":
			return {"ok": false, "reason": "network"}
		var v := _check(raw, sentence, target != "")
		if v.ok:
			return v
	return {"ok": false, "reason": "malformed"}


static func _check(raw: String, sentence: String, has_target: bool) -> Dictionary:
	var obj: Variant = JSON.parse_string(raw)
	if not obj is Dictionary:
		var re := RegEx.create_from_string("\\{[\\s\\S]*\\}")
		var m := re.search(raw)
		obj = JSON.parse_string(m.get_string()) if m else null
	if not obj is Dictionary:
		return {"ok": false, "reason": "malformed"}
	var plain := _plain(sentence)
	var notes: Array = []
	var score := roundi(float(obj.get("score", NAN))) if obj.has("score") else -1
	if score < 1:
		return {"ok": false, "reason": "malformed"}
	score = clampi(score, 1, 5)
	var grammatical: bool = obj.get("grammatical", false) == true or str(obj.get("grammatical", "")) == "true"
	var correction := ""
	if obj.get("correction") is String:
		correction = _chinese_only(obj.correction)
	if correction != "" and (_plain(correction).length() > 40 or not _is_chinese_words(correction)):
		notes.append("dropped an invalid correction")
		correction = ""
	if correction != "" and _overlap(correction, plain) < 0.4:
		notes.append("dropped an unrelated correction")
		correction = ""
	if _plain(correction) == plain:
		correction = ""
	if not grammatical and correction == "":
		grammatical = true
		notes.append("AI said ungrammatical but offered no fix")
	if not grammatical:
		score = mini(score, 2)
	if grammatical and correction != "" and score == 5:
		score = 4
	var translation := _hanless(str(obj.get("translation", ""))).strip_edges()
	if translation.length() > 160:
		translation = translation.substr(0, 157) + "…"
	if translation == "":
		translation = "(no translation)"
	var feedback := str(obj.get("feedback", "")).strip_edges()
	if feedback.length() > 160:
		feedback = feedback.substr(0, 157) + "…"
	var matches := true
	if has_target:
		matches = obj.get("matches_prompt", false) == true or str(obj.get("matches_prompt", "")) == "true"
	return {"ok": true, "grammatical": grammatical, "score": score, "correction": correction,
		"translation": translation, "feedback": feedback, "matches": matches, "notes": notes}


static func _plain(s: String) -> String:
	for p in PUNCT:
		s = s.replace(p, "")
	return s


static func _overlap(c: String, plain: String) -> float:
	var chars := _plain(c)
	if chars.length() == 0:
		return 0.0
	var hit := 0
	for i in chars.length():
		if plain.contains(chars.substr(i, 1)):
			hit += 1
	return float(hit) / chars.length()


## Keeps the Chinese characters and punctuation; drops pinyin in brackets and Latin letters.
static func _chinese_only(s: String) -> String:
	var re := RegEx.create_from_string("[（(][^)）]*[)）]")
	var t := re.sub(s, "", true)
	var out := ""
	for i in t.length():
		var c := t.substr(i, 1)
		if _is_han(c) or PUNCT.has(c):
			out += c
	return out.strip_edges()


static func _hanless(s: String) -> String:
	var out := ""
	for i in s.length():
		var c := s.substr(i, 1)
		if not _is_han(c):
			out += c
	return out.replace("  ", " ").strip_edges()


static func _is_han(c: String) -> bool:
	var u := c.unicode_at(0)
	return u >= 0x3400 and u <= 0x9fff


## Every chunk is a dictionary word, using the longest match first (as segment() does in the web code).
static func _is_chinese_words(s: String) -> bool:
	var t := _plain(s)
	var i := 0
	while i < t.length():
		var matched := false
		for n in range(mini(6, t.length() - i), 0, -1):
			if Game.lex.has(t.substr(i, n)):
				i += n
				matched = true
				break
		if not matched:
			return false
	return true


## The Buddha weighs a plea (Ollama.persuade). Returns {ok, grammatical, polite, sincerity, zh, en} or {ok: false, reason}.
static func persuade(persona: String, npc_name: String, npc_en: String, sentence: String, wish: String) -> Dictionary:
	if not Ai.online:
		return {"ok": false, "reason": "offline"}
	var system := "You are %s (%s), %s. A beginner Chinese learner kneels before you, offers incense and asks, in Chinese, to be granted the word for \"%s\". They can only use a few word tiles.\nJudge their request: grammatical (is it acceptable Chinese?), polite (do they ask respectfully, e.g. with 请 or 谢谢?), sincerity 0-10 (how earnest and fitting the plea is; a bare command is 2, a polite heartfelt request is 8+).\nThen reply in character in VERY simple Simplified Chinese (at most 16 characters), plus an English translation.\nReply with the JSON object only." % [npc_name, npc_en, persona, wish]
	var messages := [{"role": "system", "content": system}, {"role": "user", "content": "The learner says: %s" % sentence}]
	for attempt in 2:
		var raw := await Ai.complete(messages, 0.2 if attempt == 0 else 0.5, 200, 30.0)
		if raw == "":
			return {"ok": false, "reason": "network"}
		var obj: Variant = JSON.parse_string(raw)
		if not obj is Dictionary:
			continue
		var sincerity := clampi(roundi(float(obj.get("sincerity", 0))), 0, 10)
		var zh := _chinese_only(str(obj.get("zh", obj.get("chinese", ""))))
		return {"ok": true, "grammatical": obj.get("grammatical", true) != false, "polite": obj.get("polite", false) == true,
			"sincerity": sincerity, "zh": zh.substr(0, 16), "en": str(obj.get("en", obj.get("english", ""))).strip_edges()}
	return {"ok": false, "reason": "malformed"}


## The rules without the AI (talk.js offlineMerit): 请 +4, 谢谢 +2, three or more words +2, 想/要/给 +1, 佛/你/您 +1. Pass at 6.
static func offline_merit(sentence: String, words: int) -> Dictionary:
	var m := 0
	if sentence.contains("请"):
		m += 4
	if sentence.contains("谢谢"):
		m += 2
	if words >= 3:
		m += 2
	for c in ["想", "要", "给"]:
		if sentence.contains(c):
			m += 1
			break
	for c in ["佛", "你", "您"]:
		if sentence.contains(c):
			m += 1
			break
	return {"merit": m, "pass": m >= 6, "max": 10}
