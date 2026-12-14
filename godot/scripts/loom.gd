extends Control
## 句 Sentence Loom: weave forged words into sentences. Port of js/loom.js.
## Challenges are graded against their answer keys, and free sentences that match a hand-checked example. Anything else is
## saved unverified. shortcut: no AI judge yet (the web version asks the local AI about other phrasings), no drag to reorder
## (click a word in the thread to take it out). Woven sentences are read aloud with the system voice.

const PUNCT := ["，", "。", "！", "？", "、", ",", ".", "!", "?"]
const MAX_WORDS := 14

var mode := "challenge"
var ci := 0
var tokens: Array = []
var query := ""
var lenf := 0
var hint_used := false
var busy := false
var sentences: Array = []
var glue: Array = []

var prog_lbl: Label
var prompt_box: PanelContainer
var prompt_vb: VBoxContainer
var thread: HFlowContainer
var result_lbl: Label
var palette: GridContainer
var log_box: VBoxContainer
var weave_b: Button
var search: LineEdit
var mode_btns: Dictionary = {}
var len_btns: Dictionary = {}


func _ready() -> void:
	theme = Ink.make_theme()  # the game's font (with Chinese and pinyin) for everything on this screen
	position = Vector2.ZERO
	size = get_viewport_rect().size
	var bg := ColorRect.new()
	bg.color = Ink.PAPER
	bg.set_anchors_preset(PRESET_FULL_RECT)
	add_child(bg)
	sentences = _load_json("res://data/sentences.json")
	glue = _load_json("res://data/glue.json")
	# one column that stacks every row at its real height: the thread can grow without covering the buttons
	var col := VBoxContainer.new()
	col.set_anchors_preset(PRESET_FULL_RECT)
	col.offset_left = 28
	col.offset_top = 14
	col.offset_right = -28
	col.offset_bottom = -12
	col.add_theme_constant_override("separation", 8)
	add_child(col)
	var head := VBoxContainer.new()
	head.add_theme_constant_override("separation", 0)
	col.add_child(head)
	var title := _lbl("句  Sentence Loom", 30)
	title.add_theme_font_override("font", Ink.font())
	head.add_child(title)
	prog_lbl = _lbl("", 16, Ink.DIM)
	head.add_child(prog_lbl)

	var mrow := HFlowContainer.new()
	mrow.add_theme_constant_override("h_separation", 6)
	mrow.add_theme_constant_override("v_separation", 6)
	col.add_child(mrow)
	for m in [["challenge", "Challenges"], ["free", "Free weave"]]:
		var b := _btn(m[1], 17)
		b.toggle_mode = true
		b.pressed.connect(_set_mode.bind(m[0]))
		mrow.add_child(b)
		mode_btns[m[0]] = b
	var gap := Control.new()
	gap.custom_minimum_size = Vector2(18, 0)
	mrow.add_child(gap)
	for pair in [["All", 0], ["1-char", 1], ["2-char", 2], ["3+", 3]]:
		var b2 := _btn(pair[0], 15)
		b2.toggle_mode = true
		b2.pressed.connect(_set_len.bind(pair[1]))
		mrow.add_child(b2)
		len_btns[pair[1]] = b2
	search = LineEdit.new()
	search.placeholder_text = "search words…"
	search.custom_minimum_size = Vector2(240, 42)
	search.text_changed.connect(func(t): query = t; _render_palette())
	mrow.add_child(search)

	prompt_box = PanelContainer.new()
	prompt_box.add_theme_stylebox_override("panel", Ink.panel(0.9))
	prompt_box.custom_minimum_size = Vector2(0, 96)
	col.add_child(prompt_box)
	prompt_vb = VBoxContainer.new()
	prompt_vb.add_theme_constant_override("separation", 6)
	prompt_box.add_child(prompt_vb)

	var tpanel := PanelContainer.new()
	tpanel.add_theme_stylebox_override("panel", Ink.panel(0.7))
	tpanel.custom_minimum_size = Vector2(0, 96)
	col.add_child(tpanel)
	thread = HFlowContainer.new()
	thread.add_theme_constant_override("h_separation", 6)
	thread.add_theme_constant_override("v_separation", 4)
	tpanel.add_child(thread)

	var brow := HBoxContainer.new()
	brow.add_theme_constant_override("separation", 8)
	col.add_child(brow)
	weave_b = _btn("Weave", 20)
	weave_b.custom_minimum_size = Vector2(160, 44)
	weave_b.pressed.connect(_weave)
	brow.add_child(weave_b)
	var undo := _btn("Undo", 16)
	undo.pressed.connect(_undo)
	brow.add_child(undo)
	var clear := _btn("Clear", 16)
	clear.pressed.connect(_clear_thread)
	brow.add_child(clear)
	result_lbl = _lbl("", 17)
	result_lbl.size_flags_horizontal = SIZE_EXPAND_FILL
	result_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	result_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	brow.add_child(result_lbl)

	var bottom := HBoxContainer.new()
	bottom.size_flags_vertical = SIZE_EXPAND_FILL
	bottom.add_theme_constant_override("separation", 20)
	col.add_child(bottom)
	var pscroll := ScrollContainer.new()
	pscroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	pscroll.size_flags_horizontal = SIZE_EXPAND_FILL
	pscroll.size_flags_stretch_ratio = 1.4
	bottom.add_child(pscroll)
	palette = GridContainer.new()
	palette.columns = 6
	palette.add_theme_constant_override("h_separation", 6)
	palette.add_theme_constant_override("v_separation", 6)
	palette.size_flags_horizontal = SIZE_EXPAND_FILL
	pscroll.add_child(palette)

	var lscroll := ScrollContainer.new()
	lscroll.size_flags_horizontal = SIZE_EXPAND_FILL
	bottom.add_child(lscroll)
	log_box = VBoxContainer.new()
	log_box.add_theme_constant_override("separation", 4)
	log_box.size_flags_horizontal = SIZE_EXPAND_FILL
	lscroll.add_child(log_box)

	Nav.tabs(self, "book")
	call_deferred("_start")


func _start() -> void:
	ci = _first_open()
	_set_mode("challenge", false)
	_set_len(0, false)
	_refresh()


func _load_json(path: String) -> Array:
	var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	return d if d is Array else []


func _lbl(t: String, sz := 18, col := Ink.INK) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", sz)
	l.add_theme_color_override("font_color", col)
	return l


func _btn(t: String, sz := 18) -> Button:
	var b := Button.new()
	b.text = t
	b.add_theme_font_size_override("font_size", sz)
	b.custom_minimum_size = Vector2(0, 38)
	return b


func _clear_box(box: Node) -> void:
	for c in box.get_children():
		box.remove_child(c)
		c.queue_free()


# ---------- state ----------

func _loom() -> Dictionary:
	if not Game.S.has("loom"):
		Game.S.loom = {"done": {}, "seen": {}, "log": []}
	return Game.S.loom


func _usable(w: String) -> bool:
	return glue.has(w) or Game.has(w)


func _ready_ch(ch: Dictionary) -> bool:
	for w in ch.need:
		if not Game.has(w):
			return false
	return true


func _first_open() -> int:
	var done: Dictionary = _loom().done
	for i in sentences.size():
		if not done.has(str(i)) and _ready_ch(sentences[i]):
			return i
	for i in sentences.size():
		if not done.has(str(i)):
			return i
	return 0


func _plain(toks: Array) -> String:
	var s := "".join(PackedStringArray(toks))
	for p in PUNCT:
		s = s.replace(p, "")
	return s


func _is_punct(w: String) -> bool:
	return PUNCT.has(w)


func _end_mark(toks: Array) -> String:
	var s := "".join(PackedStringArray(toks))
	if s.ends_with("？") or s.ends_with("！") or s.ends_with("。"):
		return ""
	return "？" if _plain(toks).ends_with("吗") or _plain(toks).ends_with("呢") else "。"


func _lint(toks: Array) -> String:
	var t: Array = toks.filter(func(w): return not _is_punct(w))
	var ch: Dictionary = sentences[ci] if mode == "challenge" else {}
	if t.size() < 2 and not (mode == "challenge" and ch.refs.has(_plain(toks))):
		return "A sentence needs at least two words."
	if t.size() > 0 and ["吗", "呢", "吧", "了", "的"].has(t[0]):
		return "“%s” is a particle, so it can't start a sentence." % t[0]
	if t.size() > 0 and t[t.size() - 1] == "的" and t.size() < 3:
		return "“的” needs something to describe."
	for i in range(1, t.size()):
		if t[i] == t[i - 1] and not ["好", "看", "说", "听", "想"].has(t[i]) and t[i].length() > 1:
			return "“%s” is repeated twice in a row." % t[i]
	return ""


func _example_hit(p: String) -> Variant:
	for x in Game.examples:
		if String(x[0]).replace("，", "").replace("。", "").replace("！", "").replace("？", "") == p:
			return x
	return null


# ---------- rendering ----------

func _set_mode(m: String, rerender := true) -> void:
	mode = m
	tokens = []
	for k in mode_btns:
		mode_btns[k].button_pressed = k == m
	if rerender:
		_refresh()


func _set_len(n: int, rerender := true) -> void:
	lenf = n
	for k in len_btns:
		len_btns[k].button_pressed = k == n
	if rerender:
		_render_palette()


func _refresh() -> void:
	_render_prompt()
	_render_palette()
	_render_thread()
	_render_log()
	result_lbl.text = ""


func _render_prompt() -> void:
	_clear_box(prompt_vb)
	var done: Dictionary = _loom().done
	var stars_total := 0
	for k in done:
		stars_total += int(done[k])
	prog_lbl.text = "%d/%d challenges · %d★ · %d woven" % [done.size(), sentences.size(), stars_total, int(Game.S.stats.get("sentences", 0))]
	if mode == "free":
		prompt_vb.add_child(_lbl("FREE WEAVE", 14, Ink.DIM))
		prompt_vb.add_child(_lbl("Build any sentence you like. Offline, a sentence is saved unverified unless it matches a checked example.", 18))
		return
	var ch: Dictionary = sentences[ci]
	var st := int(done.get(str(ci), 0))
	var ok := _ready_ch(ch)
	var head := HBoxContainer.new()
	prompt_vb.add_child(head)
	var nav_l := _btn("‹", 22)
	nav_l.pressed.connect(_step.bind(-1))
	head.add_child(nav_l)
	var info := _lbl("CHALLENGE %d / %d   %s%s" % [ci + 1, sentences.size(), "★".repeat(st), "☆".repeat(3 - st)], 14, Ink.DIM)
	info.size_flags_horizontal = SIZE_EXPAND_FILL
	head.add_child(info)
	var hb := _btn("💡 Hint", 15)
	hb.pressed.connect(_hint)
	head.add_child(hb)
	var nav_r := _btn("›", 22)
	nav_r.pressed.connect(_step.bind(1))
	head.add_child(nav_r)
	var en := _lbl("“%s”" % ch.en, 24)
	prompt_vb.add_child(en)
	var needrow := HBoxContainer.new()
	needrow.add_theme_constant_override("separation", 6)
	prompt_vb.add_child(needrow)
	needrow.add_child(_lbl("needs", 15, Ink.DIM))
	for w in ch.need:
		var chip := _btn("%s %s" % [w, Game.pinyin(w)] if Game.has(w) else "？ forge it", 16)
		if Game.has(w):
			chip.pressed.connect(func(): _codex(w))
		else:
			chip.pressed.connect(_forge_hint.bind(w))
		needrow.add_child(chip)
	if not ok:
		prompt_vb.add_child(_lbl("Forge the missing words in 合 Forge to unlock.", 14, Ink.CINNABAR))


func _render_palette() -> void:
	_clear_box(palette)
	for w in glue:
		if query == "" or w.contains(query):
			palette.add_child(_tile(w, true))
	var list: Array = []
	for w in Game.S.discovered:
		if glue.has(w) or not _len_ok(w):
			continue
		if query != "" and not (w.contains(query) or Game.pinyin(w).contains(query)):
			continue
		list.append(w)
	var need: Array = sentences[ci].need if mode == "challenge" else []
	list.sort_custom(func(a, b):
		var na := need.has(a)
		var nb := need.has(b)
		if na != nb:
			return na
		return int(Game.S.discovered[a].get("t", 0)) > int(Game.S.discovered[b].get("t", 0)))
	for w in list:
		palette.add_child(_tile(w, false))


func _len_ok(w: String) -> bool:
	if lenf == 0:
		return true
	return w.length() >= 3 if lenf >= 3 else w.length() == lenf


func _tile(w: String, glue_tile: bool) -> Button:
	var b := Button.new()
	var py := Game.pinyin(w)
	b.text = w if py == "" else "%s\n%s" % [w, py]
	b.custom_minimum_size = Vector2(108, 56)
	b.add_theme_font_size_override("font_size", 20)
	b.tooltip_text = "%s %s — %s" % [w, py, Game.gloss(w)] if not glue_tile else w
	if glue_tile:  # function words stay a little quieter; forged words use the theme ink (cream text was unreadable)
		b.add_theme_color_override("font_color", Ink.DIM)
	b.pressed.connect(_add.bind(w))
	if not glue_tile:
		b.gui_input.connect(_codex_on_right.bind(w))
	return b


func _render_thread() -> void:
	_clear_box(thread)
	if tokens.is_empty():
		var hint := _lbl("Click words below to weave them here · click a word in the thread to take it out", 15, Ink.DIM)
		thread.add_child(hint)
		return
	for i in tokens.size():
		var w: String = tokens[i]
		var b := Button.new()
		var py := "" if _is_punct(w) else Game.pinyin(w)
		b.text = w if py == "" else "%s\n%s" % [w, py]
		b.add_theme_font_size_override("font_size", 22)
		b.custom_minimum_size = Vector2(70, 52)
		b.pressed.connect(_remove_at.bind(i))
		thread.add_child(b)


func _render_log() -> void:
	_clear_box(log_box)
	var log: Array = _loom().log
	if log.is_empty():
		log_box.add_child(_lbl("Sentences you weave are collected here.", 15, Ink.DIM))
		return
	for x in log.slice(0, 25):
		var row := _lbl("%s   %s   %s" % [x.s, x.tr if x.tr != "" else "", "unverified" if x.un else "★".repeat(maxi(1, int(x.score) - 2))], 16)
		row.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		row.custom_minimum_size = Vector2(480, 0)
		log_box.add_child(row)


# ---------- actions ----------

func _step(d: int) -> void:
	ci = (ci + d + sentences.size()) % sentences.size()
	tokens = []
	hint_used = false
	_refresh()


func _add(w: String) -> void:
	if busy or not _usable(w):
		return
	if tokens.size() >= MAX_WORDS:
		result_lbl.text = "The loom holds %d words at most." % MAX_WORDS
		return
	tokens.append(w)
	result_lbl.text = ""
	_render_thread()


func _remove_at(i: int) -> void:
	if busy:
		return
	tokens.remove_at(i)
	result_lbl.text = ""
	_render_thread()


func _undo() -> void:
	if busy or tokens.is_empty():
		return
	tokens.pop_back()
	result_lbl.text = ""
	_render_thread()


func _clear_thread() -> void:
	if busy:
		return
	tokens = []
	result_lbl.text = ""
	_render_thread()


func _hint() -> void:
	var ch: Dictionary = sentences[ci]
	if mode != "challenge":
		result_lbl.text = "Hints are for the challenges."
		return
	if not _ready_ch(ch):
		for w in ch.need:
			if not Game.has(w):
				_forge_hint(w)
				return
	var p := _plain(tokens)
	var ref := ""
	for r in ch.refs:
		if String(r).begins_with(p):
			ref = r
			break
	if ref == "":
		ref = ch.refs[0]
	if not ref.begins_with(p):
		result_lbl.text = "💡 Your start doesn't match the answer key. Try clearing and starting with the subject."
		return
	var rest: String = ref.substr(p.length())
	for n in range(mini(4, rest.length()), 0, -1):
		var w := rest.substr(0, n)
		if _usable(w):
			hint_used = true
			result_lbl.text = "💡 Next word: %s (hint used: max ★★)" % w
			return
	result_lbl.text = "💡 You're done. Press Weave!"


func _forge_hint(w: String) -> void:
	result_lbl.text = "💡 Forge %s in 合 Forge first: fuse its parts there." % w


func _codex(w: String) -> void:
	Codex.open(self, w)


## Right-click a word button for its codex card (stroke order).
func _codex_on_right(e: InputEvent, w: String) -> void:
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_RIGHT:
		_codex(w)


func _weave() -> void:
	if busy or tokens.is_empty():
		Sfx.cue("fizzle")
		return
	if mode == "challenge" and not _ready_ch(sentences[ci]):
		result_lbl.text = "Forge the missing words for this challenge first."
		return
	var bad := _lint(tokens)
	if bad != "":
		_fail(bad)
		return
	var sentence := "".join(PackedStringArray(tokens)) + _end_mark(tokens)
	var p := _plain(tokens)
	var ch: Dictionary = sentences[ci] if mode == "challenge" else {}
	var verdict := {}
	if not ch.is_empty() and ch.refs.has(p):
		verdict = {"ok": true, "pass": true, "score": 5, "stars": 2 if hint_used else 3, "translation": ch.en, "feedback": "Exactly right!"}
	elif ch.is_empty() and _example_hit(p) != null:
		var hit: Array = _example_hit(p)
		verdict = {"ok": true, "pass": true, "score": 5, "stars": 2 if hint_used else 3, "translation": hit[1], "feedback": "This matches a hand-checked example sentence."}
	elif Ai.online:
		busy = true
		result_lbl.text = "The AI is reading your sentence…"
		var j: Dictionary = await Judge.grade(sentence, str(ch.get("en", "")))
		busy = false
		if not j.ok:
			_fail("The AI could not grade this (%s). Try again." % j.reason)
			return
		var passed: bool = j.grammatical and (j.score >= 4 or (j.score == 3 and j.correction == "")) and (ch.is_empty() or j.matches)
		verdict = {"ok": true, "ai": true, "pass": passed, "score": j.score, "stars": mini(2 if hint_used else 3, maxi(1, int(j.score) - 2)),
			"translation": j.translation, "feedback": j.feedback, "correction": j.correction}
	elif not ch.is_empty():
		var best := ""
		for r in ch.refs:
			if best == "" or String(r).length() < best.length():
				best = r
		verdict = {"ok": false, "reason": "That doesn't match the answer key (%d characters long). Connect an AI in the settings to grade other phrasings." % best.length()}
	else:
		verdict = {"ok": true, "pass": false, "unverified": true, "score": 0, "translation": "", "feedback": "Saved unverified. Connect an AI in the settings to have free sentences graded."}
	if not verdict.ok:
		_fail(verdict.reason)
		return
	if not verdict.get("pass", false) and not verdict.get("unverified", false):
		var fb := "The AI reads it as “%s”. %s" % [verdict.translation, verdict.feedback]
		if verdict.get("correction", "") != "":
			fb += "  Try: %s" % verdict.correction
		_fail(fb)
		return
	_succeed(sentence, p, ch, verdict)


func _fail(msg: String) -> void:
	Sfx.cue("fizzle")
	result_lbl.add_theme_color_override("font_color", Ink.CINNABAR)
	result_lbl.text = "✂ The thread snapped. %s" % msg


func _succeed(sentence: String, p: String, ch: Dictionary, v: Dictionary) -> void:
	var lo := _loom()
	var first: bool = not lo.seen.has(p)
	var xp := 0
	var bonus := 0
	if not v.get("unverified", false) and first:
		var forged := {}
		for w in tokens:
			if not glue.has(w) and not _is_punct(w):
				forged[w] = true
		var sum := 0.0
		for w in forged:
			sum += (Game.rarity_index(w) + 2) * 2.0
		xp = roundi((6.0 + sum) * (0.6 + float(v.score) * 0.1))
	if not ch.is_empty():
		var idx := str(ci)
		var prev := int(lo.done.get(idx, 0))
		var stars := int(v.get("stars", 0))
		if stars > prev:
			bonus = (stars - prev) * 10 if prev > 0 else 30 + stars * 10
			lo.done[idx] = stars
	var levelup := false
	if xp + bonus > 0:
		levelup = Game.award_xp(xp + bonus)
	if not v.get("unverified", false):
		lo.seen[p] = 1
	Game.S.stats["sentences"] = int(Game.S.stats.get("sentences", 0)) + 1
	lo.log.push_front({"s": sentence, "tr": v.get("translation", ""), "score": v.get("score", 0), "un": v.get("unverified", false)})
	while lo.log.size() > 60:
		lo.log.pop_back()
	Game.save()
	Sfx.cue("quest")
	result_lbl.add_theme_color_override("font_color", Ink.GOLD)
	var stars_txt := ""
	if not ch.is_empty():
		var s := int(v.get("stars", 0))
		stars_txt = "  " + "★".repeat(s) + "☆".repeat(3 - s)
	var title := "📜 Saved (unverified)" if v.get("unverified", false) else ("✨ Perfectly woven" if v.score >= 5 else "🧵 Woven")
	hint_used = false
	_refresh()
	result_lbl.add_theme_color_override("font_color", Ink.GOLD)
	var line := "%s%s   %s" % [title, stars_txt, sentence]
	if v.get("translation", "") != "":
		line += "
" + str(v.translation)
	if xp + bonus > 0:
		line += "   +%d XP" % (xp + bonus)
	if bonus > 0:
		line += "   (challenge cleared)"
	if not first and not v.get("unverified", false):
		line += "   (woven before: no XP)"
	if levelup:
		line += "   LEVEL UP"
	result_lbl.text = line
	Voice.say(p)
