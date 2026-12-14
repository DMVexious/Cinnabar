class_name Guardrail
extends RefCounted
## The AI only *proposes* a fusion; the guardrail decides whether it is real. Port of Guardrail in js/ollama.js.
## `g` is the Game autoload (or a test stand-in): it provides lex (word -> {py, g}), splits and hsk_level.

const LINKS := ["FORM", "WORD", "MEANING", "SOUND"]
const PUNCT := " \t\n\"'“”‘’「」『』《》()（）。，、！？!?.,:;：；-·"

static var _digits: RegEx


static func toneless(py: String) -> String:
	if _digits == null:
		_digits = RegEx.create_from_string("[0-9]")
	return _digits.sub(Quiz.strip_tones(py), "", true)


static func is_han(s: String) -> bool:
	if s == "":
		return false
	for c in s:
		var u := c.unicode_at(0)
		if not ((u >= 0x3400 and u <= 0x9FFF) or (u >= 0x20000 and u <= 0x2FFFF)):
			return false
	return true


## Classify the relationship ourselves instead of trusting the model's label.
static func verify_link(g, a: String, b: String, r: String, _claimed: String) -> String:
	var sp: Variant = g.splits.get(r)
	if sp is Array and sp.size() >= 2 and ((sp[0] == a and sp[1] == b) or (sp[0] == b and sp[1] == a)):
		return "FORM"
	if r == a + b or r == b + a:
		return "WORD"
	if r.length() > 1 and (r.contains(a) or r.contains(b)):
		return "WORD"
	if r.length() == 1 and sp is Array and (sp.has(a) or sp.has(b)):
		return "FORM"
	var pr := toneless(g.pinyin(r))
	if pr != "":
		for x in [a, b]:
			if toneless(g.pinyin(x)) == pr:
				return "SOUND"
	return "MEANING"


## raw = the model's text. Returns {ok:true, result, link, why, corrected, claimed} or {ok:false, reason, detail}.
static func validate(g, raw: String, a: String, b: String, exclude: Array = []) -> Dictionary:
	var obj: Variant = JSON.parse_string(raw)
	if not (obj is Dictionary):
		var m := RegEx.create_from_string("\\{[\\s\\S]*\\}").search(raw)  # salvage JSON wrapped in prose
		obj = JSON.parse_string(m.get_string()) if m else null
	if not (obj is Dictionary):
		return {"ok": false, "reason": "malformed", "detail": "response was not JSON"}
	var r := ""
	if obj.get("result") is String:
		r = obj.result
	var rl := r.strip_edges().to_lower()
	if obj.get("result") == null or rl in ["none", "null", "no", "无", "没有"]:
		return {"ok": false, "reason": "none", "detail": "the AI found no word that fits this pair"}
	for p in PUNCT:
		r = r.replace(p, "")
	if r == "":
		return {"ok": false, "reason": "empty", "detail": "no result given"}
	if not is_han(r):
		return {"ok": false, "reason": "non_cjk", "detail": "\"%s\" is not Chinese characters" % r}
	if r.length() > 4:
		return {"ok": false, "reason": "too_long", "detail": "\"%s\" is longer than 4 characters" % r}
	if r == a or r == b:
		return {"ok": false, "reason": "echo", "detail": "\"%s\" just repeats an input" % r}
	if exclude.has(r):
		return {"ok": false, "reason": "duplicate", "detail": "\"%s\" was already found from this pair" % r}
	if not g.lex.has(r):
		return {"ok": false, "reason": "not_a_word", "detail": "\"%s\" is not in the dictionary (hallucination)" % r}
	var claimed: String = obj.get("link_type", "MEANING") if LINKS.has(obj.get("link_type", "")) else "MEANING"
	var link := verify_link(g, a, b, r, claimed)
	var why := ""
	if obj.get("explanation") is String:
		why = " ".join(obj.explanation.split(" ", false)).strip_edges()
	if why.length() > 240:
		why = why.substr(0, 237) + "…"
	if why == "":
		why = "%s and %s come together as %s." % [a, b, r]
	return {"ok": true, "result": r, "link": link, "why": why, "corrected": link != claimed, "claimed": claimed}


const STOP := ["the", "and", "for", "with", "from", "that", "this", "one", "used", "also", "sth", "someone", "something",
	"variant", "surname", "see", "kind", "make", "made", "have", "has", "not", "are", "was", "its", "into", "out", "abbr",
	"classifier", "old", "etc", "very", "all", "who", "which", "such", "being", "thing", "things", "may"]


## Is the result plausibly made from a and b? FORM, WORD and SOUND links were already proven by verify_link.
## A MEANING link is only an idea, so it must be a common word whose English gloss shares a content word with
## the gloss of a, b or one of their characters. An unrelated guess shares nothing and is refused.
static func plausible(g, a: String, b: String, r: String, link: String) -> bool:
	if link != "MEANING":
		return true
	if r.length() > 1 and not g.freq_rank.has(r):
		return false
	var mine := _gloss_words(g, r)
	for x in [a, b]:
		var theirs := _gloss_words(g, x)
		if x.length() > 1:
			for c in x:
				theirs.merge(_gloss_words(g, c))
		for w in mine:
			if theirs.has(w):
				return true
	return false


static func _gloss_words(g, x: String) -> Dictionary:
	var out := {}
	var gl: String = str(g.lex.get(x, {}).get("g", "")).to_lower()
	var word := ""
	for ch in gl + " ":
		if ch >= "a" and ch <= "z":
			word += ch
			continue
		if word.length() >= 3 and not STOP.has(word):
			out[_stem(word)] = true
		word = ""
	return out


static func _stem(w: String) -> String:
	for suf in ["ing", "ed", "es", "s"]:
		if w.length() > suf.length() + 3 and w.ends_with(suf):
			return w.substr(0, w.length() - suf.length())
	return w
