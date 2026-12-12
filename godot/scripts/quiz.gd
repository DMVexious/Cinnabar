class_name Quiz
extends RefCounted
## Duel questions: meaning -> hanzi, hanzi -> meaning, pinyin -> hanzi, hanzi -> tones. Port of js/boss.js (pool, makeQuestion).
## shortcut: the "listen" kinds are left out until something in Godot can speak the word (TTS).

const NEED := 6  # usable words a duel needs before it opens
const BAD_WORD := "\\(vulgar\\)|\\bpenis\\b|\\bvagina\\b|\\bfuck|porn|erotic|intercourse|prostitut|\\bnaked\\b"
const MARKS := {"a": "āáǎà", "e": "ēéěè", "i": "īíǐì", "o": "ōóǒò", "u": "ūúǔù", "ü": "ǖǘǚǜ"}
const SKIP_GLOSS := "^(surname|variant|abbr|used |particle|classifier|modal|interjection|onomatopoeia)"

static var _unmark := {}
static var _bad: RegEx
static var _skip: RegEx
static var _plain: RegEx
static var last_kind := ""


static func _init_re() -> void:
	if _bad:
		return
	_bad = RegEx.create_from_string("(?i)" + BAD_WORD)
	_skip = RegEx.create_from_string("(?i)" + SKIP_GLOSS)
	_plain = RegEx.create_from_string("[^a-zA-ZüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜÜ\\s]")
	for b in MARKS:
		for i in MARKS[b].length():
			_unmark[MARKS[b][i]] = [b, i + 1]


## Lower-case pinyin with tone marks and spaces removed (for search).
static func strip_tones(s: String) -> String:
	_init_re()
	var o := ""
	for c in s.to_lower():
		o += _unmark[c][0] if _unmark.has(c) else c
	return o.replace(" ", "").replace("ü", "v")


## First sense of the CC-CEDICT gloss with (parentheses) removed.
static func gloss(g, w: String) -> String:
	var raw: String = g.gloss(w)
	var out := ""
	var depth := 0
	for ch in raw:
		if ch == "(":
			depth += 1
		elif ch == ")":
			depth = maxi(0, depth - 1)
		elif depth == 0:
			out += ch
	for part in out.replace(",", ";").split(";"):
		if part.strip_edges() != "":
			return part.strip_edges()
	return raw.replace("(", "").replace(")", "")


static func usable(g, w: String) -> bool:
	_init_re()
	if not g.hsk_level.has(w) or w.length() > 3 or not g.lex.has(w):
		return false
	if _bad.search(g.gloss(w)):
		return false
	var gl := gloss(g, w)
	return gl.length() > 1 and gl.length() <= 38 and not _skip.search(gl)


static func _weight(level: int, hsk: int) -> float:
	var d := level - hsk
	return 5.0 if d <= 0 else (2.0 if d == 1 else 0.6)


## Words for a fight: learned words up to the creature's HSK level (practice mode tops up from the HSK list).
## Returns {level, own, ready, all, picks}. Weighted shuffle (Efraimidis-Spirakis) so words at the creature's own level come up most.
static func pool(g, level: int) -> Dictionary:
	var all: Array = []
	for w in g.hsk_level:
		if g.hsk_level[w] <= level and usable(g, w):
			all.append(w)
	var own: Array = all.filter(func(w): return g.has(w))
	var lo := maxi(1, level - 1)
	var ready: Array = own.filter(func(w): return g.hsk_level[w] >= lo)
	var top: Array = []
	if g.demo and ready.size() < NEED:
		var cand: Array = all.filter(func(w): return not g.has(w) and g.hsk_level[w] >= lo)
		cand.shuffle()
		top = cand.slice(0, 12)
	var scored: Array = []
	for w in own + top:
		scored.append([pow(randf(), 1.0 / _weight(level, int(g.hsk_level[w]))), w])
	scored.sort_custom(func(a, b): return a[0] > b[0])
	return {"level": level, "own": own, "ready": ready, "all": all, "picks": scored.map(func(x): return x[1])}


# ---------- tones ----------
static func _split_tone(syl: String) -> Dictionary:
	var base := ""
	var tone := 5
	for c in syl:
		if _unmark.has(c):
			base += _unmark[c][0]
			tone = _unmark[c][1]
		else:
			base += c
	return {"base": base, "tone": tone}


static func _with_tone(base: String, tone: int) -> String:
	if tone == 5:
		return base
	var lo := base.to_lower()
	var i := -1
	for k in lo.length():
		if lo[k] == "a" or lo[k] == "e":
			i = k
			break
	if i < 0:
		i = lo.find("ou")
	if i < 0:
		for k in range(lo.length() - 1, -1, -1):
			if "aeiouü".contains(lo[k]):
				i = k
				break
	if i < 0:
		return base
	return base.substr(0, i) + MARKS[lo[i]][tone - 1] + base.substr(i + 1)


## Four spellings of one word that differ only in tone, or {} when the pinyin is not plain.
static func tone_options(py: String) -> Dictionary:
	_init_re()
	if _plain.search(py):
		return {}
	var parts: Array = []
	for s in py.strip_edges().split(" ", false):
		parts.append(_split_tone(s))
	var spell := func(tones: Array) -> String:
		var o: Array = []
		for i in parts.size():
			o.append(_with_tone(parts[i].base.to_lower(), tones[i]))
		return " ".join(o)
	var right: Array = parts.map(func(p): return p.tone)
	var correct: String = spell.call(right)
	var seen := {correct: true}
	for n in 60:
		if seen.size() >= 4:
			break
		var t: Array = right.map(func(x): return (1 + randi() % 5) if randf() < (1.0 if parts.size() == 1 else 0.6) else x)
		seen[spell.call(t)] = true
	if seen.size() < 3:
		return {}
	return {"answer": correct, "options": seen.keys()}


## One question: {kind, big, big_is_hanzi, sub, ask, options:[{key,label,hanzi}], answer}. `p` is the pool.
static func make(g, target: String, p: Dictionary) -> Dictionary:
	var e: Dictionary = g.lex[target]
	var tones := tone_options(e.py)
	var kinds: Array = ["meaning", "hanzi", "reading"]
	if not tones.is_empty():
		kinds.append("tones")
	var L: int = p.level
	var wt := {"meaning": maxf(0.5, 3.0 - (L - 1) * 0.6), "hanzi": maxf(0.5, 3.0 - (L - 1) * 0.6), "reading": 2.0, "tones": 1.0 + (L - 1) * 1.3}
	var avail: Array = kinds.filter(func(k): return k != last_kind)
	var total := 0.0
	for k in avail:
		total += wt[k]
	var r := randf() * total
	var kind: String = avail[avail.size() - 1]
	for k in avail:
		r -= wt[k]
		if r <= 0:
			kind = k
			break
	last_kind = kind

	var tg := gloss(g, target)
	var same: Array = p.all.filter(func(w): return w != target and gloss(g, w) != tg)
	var close: Array = []
	if L >= 2:
		close = same.filter(func(w): return w.length() == target.length() and absi(int(g.hsk_level[w]) - int(g.hsk_level[target])) <= 1)
	var near: Array = close if close.size() >= 3 else same.filter(func(w): return w.length() == target.length())
	near = near.duplicate()
	near.shuffle()
	same = same.duplicate()
	same.shuffle()
	var mixed: Array = near.slice(0, 6) + same.slice(0, 6)
	mixed.shuffle()
	var others: Array = []
	for w in mixed:
		if not others.has(w):
			others.append(w)
	others = others.slice(0, 3)
	var words: Array = [target] + others
	words.shuffle()

	var q := {"kind": kind, "answer": target}
	if kind == "hanzi":
		q.merge({"big": target, "big_is_hanzi": true, "sub": e.py, "ask": "What does it mean?", "options": words.map(func(w): return {"key": w, "label": gloss(g, w), "hanzi": false})})
	elif kind == "reading":
		q.merge({"big": e.py, "big_is_hanzi": false, "sub": "", "ask": "Which word is read like this?", "options": words.map(func(w): return {"key": w, "label": w, "hanzi": true})})
	elif kind == "tones":
		var opts: Array = tones.options.map(func(o): return {"key": o, "label": o, "hanzi": false})
		opts.shuffle()
		q.merge({"big": target, "big_is_hanzi": true, "sub": "", "ask": "Which reading has the right tones?", "options": opts, "answer": tones.answer}, true)  # overwrite the default answer
	else:
		q.merge({"big": tg, "big_is_hanzi": false, "sub": "", "ask": "Which word means this?", "options": words.map(func(w): return {"key": w, "label": w, "hanzi": true})})
	return q
