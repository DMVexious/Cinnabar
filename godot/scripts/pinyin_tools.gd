class_name PinyinTools
extends RefCounted
## Pinyin and tone helpers for the flashcard modes. Port of the helpers in js/cards.js. Pure functions, see tests/cardcheck.gd.
## Works on precomposed vowels (ā á ǎ à …) because Godot 4.8 has no Unicode normalisation.

const TONED := {
	"a": ["ā", "á", "ǎ", "à"], "e": ["ē", "é", "ě", "è"], "i": ["ī", "í", "ǐ", "ì"],
	"o": ["ō", "ó", "ǒ", "ò"], "u": ["ū", "ú", "ǔ", "ù"], "ü": ["ǖ", "ǘ", "ǚ", "ǜ"],
}
static var _rev_map: Dictionary = {}  # toned vowel -> [plain letter, tone]


static func _rev() -> Dictionary:
	if _rev_map.is_empty():
		for base in TONED:
			for t in 4:
				_rev_map[TONED[base][t]] = [base, t + 1]
	return _rev_map


## Plain letters of a syllable and its tone (1-4), or 5 when it has no tone mark (neutral).
static func _split(s: String) -> Array:
	var rev := _rev()
	var plain := ""
	var tone := 5
	for i in s.length():
		var c := s.substr(i, 1)
		if rev.has(c):
			plain += rev[c][0]
			tone = rev[c][1]
		else:
			plain += c
	return [plain, tone]


## Tone 1-4 of one syllable written with marks, 5 when it has none.
static func tone_of_syl(s: String) -> int:
	return _split(s)[1]


## Syllable without its tone marks.
static func strip_marks(s: String) -> String:
	return _split(s)[0]


## Re-marks one syllable with tone t: the mark goes on a or e, else on the o of "ou", else on the last vowel.
static func with_tone(s: String, t: int) -> String:
	var plain: String = _split(s)[0]
	var chars: Array = []
	for i in plain.length():
		chars.append(plain.substr(i, 1))
	var vowels: Array = []
	for i in chars.size():
		if "aeiouü".contains(chars[i]):
			vowels.append(i)
	if vowels.is_empty():
		return s
	var at := -1
	for i in vowels:
		if chars[i] == "a" or chars[i] == "e":
			at = i
			break
	if at < 0:
		for i in vowels:
			if chars[i] == "o" and i + 1 < chars.size() and chars[i + 1] == "u":
				at = i
				break
	if at < 0:
		at = vowels.back()
	if t >= 1 and t <= 4:
		chars[at] = TONED[chars[at]][t - 1]
	var out := ""
	for c in chars:
		out += c
	return out


static func syllables(py: String) -> PackedStringArray:
	return py.strip_edges().split(" ", false)


static func _is_syllable(s: String) -> bool:
	var plain := strip_marks(s).to_lower()
	if plain == "":
		return false
	for i in plain.length():
		var c := plain.substr(i, 1)
		if not (c >= "a" and c <= "z") and c != "ü":
			return false
	return true


## The syllables of a one- or two-character word when every syllable carries a tone; otherwise an empty array.
static func tone_syllables(w: String, py: String) -> PackedStringArray:
	var n := w.length()
	if py == "" or n > 2:
		return PackedStringArray()
	var syl := syllables(py)
	if syl.size() != n:
		return PackedStringArray()
	for s in syl:
		if not _is_syllable(s) or tone_of_syl(s) == 5:
			return PackedStringArray()
	return syl


## The right reading plus three wrong ones with other tones. Returns {right, opts} with the options shuffled.
static func tone_options(syl: PackedStringArray) -> Dictionary:
	var right := " ".join(syl)
	var set_: Array = [right]
	if syl.size() == 1:
		for t in range(1, 5):
			var alt := with_tone(strip_marks(syl[0]), t)
			if not set_.has(alt):
				set_.append(alt)
	else:
		var tries := 0
		while set_.size() < 4 and tries < 60:
			tries += 1
			var alt: Array = []
			for s in syl:
				var plain := strip_marks(s)
				alt.append(with_tone(plain, randi_range(1, 4)) if randf() < 0.6 else s)
			var joined := " ".join(alt)
			if not set_.has(joined):
				set_.append(joined)
	var opts: Array = set_.slice(0, 4)
	opts.shuffle()
	return {"right": right, "opts": opts}


## 0 = wrong, 1 = right letters but wrong tones, 2 = right letters with no tones given, 3 = right with the tones.
static func check_pinyin(input: String, py: String) -> int:
	var a := _key(input)
	if a == "" or a != _key(py):
		return 0
	var want: Array = []
	for s in syllables(py):
		var t := tone_of_syl(s)
		if t != 5:
			want.append(t)
	var got: Array = []
	for i in input.length():
		var c := input.substr(i, 1)
		if c in ["1", "2", "3", "4"]:
			got.append(int(c))
	if got.is_empty():
		for i in input.length():
			var t := tone_of_syl(input.substr(i, 1))
			if t != 5:
				got.append(t)
	if got.is_empty():
		return 2 if not want.is_empty() else 3
	if got == want:
		return 3
	return 1


## Letters only, lower case, with tones, spaces and apostrophes removed; ü written as v.
static func _key(s: String) -> String:
	var plain := strip_marks(s).to_lower().replace("u:", "v").replace("ü", "v")
	var out := ""
	for i in plain.length():
		var c := plain.substr(i, 1)
		if c >= "a" and c <= "z" or c == "v":
			out += c
	return out
