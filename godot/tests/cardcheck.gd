extends SceneTree
## Pinyin and tone helpers for the flashcards: godot --headless --path godot --script res://tests/cardcheck.gd
var fails := 0


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func _init() -> void:
	var P := preload("res://scripts/pinyin_tools.gd")
	check(P.with_tone("ming", 2) == "míng", "with_tone: ming 2 -> míng")
	check(P.with_tone("hao", 3) == "hǎo", "with_tone: hao 3 -> hǎo (a takes the mark)")
	check(P.with_tone("liu", 2) == "liú", "with_tone: liu 2 -> liú (the last vowel when there is no a/e/ou)")
	check(P.with_tone("dou", 1) == "dōu", "with_tone: ou marks the o")
	check(P.with_tone("ni", 3) == "nǐ", "with_tone: ni 3 -> nǐ")
	check(P.tone_of_syl("míng") == 2 and P.tone_of_syl("ma") == 5, "tone_of_syl reads the mark, neutral is 5")
	check(P.strip_marks("nǐ hǎo") == "ni hao", "strip_marks removes the tones")
	check(P.tone_syllables("明", "míng") == PackedStringArray(["míng"]), "tone_syllables: a one-syllable word with a tone")
	check(P.tone_syllables("你好", "nǐ hǎo").size() == 2, "tone_syllables: a two-syllable word")
	check(P.tone_syllables("吗", "ma").is_empty(), "tone_syllables: a neutral syllable is not tone-quizzed")
	check(P.check_pinyin("ming2", "míng") == 3, "check: tone number given and right -> 3")
	check(P.check_pinyin("míng", "míng") == 3, "check: tone mark given and right -> 3")
	check(P.check_pinyin("ming", "míng") == 2, "check: letters right, no tones -> 2")
	check(P.check_pinyin("ming1", "míng") == 1, "check: letters right, tone wrong -> 1")
	check(P.check_pinyin("mong", "míng") == 0, "check: wrong letters -> 0")
	check(P.check_pinyin("", "míng") == 0, "check: empty -> 0")
	check(P.check_pinyin("ni3 hao3", "nǐ hǎo") == 3, "check: two syllables, both tones right -> 3")
	check(P.check_pinyin("ni3 hao2", "nǐ hǎo") == 1, "check: two syllables, one tone wrong -> 1")
	var t := P.tone_options(PackedStringArray(["míng"]))
	check(t.right == "míng" and t.opts.size() == 4 and t.opts.has("míng"), "tone_options: four readings, the right one among them")
	var seen := {}
	for o in t.opts:
		seen[o] = true
	check(seen.size() == 4, "tone_options: four different readings")
	print("DONE: %d failure(s)" % fails)
	quit(1 if fails else 0)
