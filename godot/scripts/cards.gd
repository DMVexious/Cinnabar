extends Control
## 卡 Flashcards: spaced repetition (Leitner boxes) over everything you have discovered. Port of js/cards.js.
## Seven ways to review one deck:
##   read / recall / listen  flip the card and grade yourself 1-4
##   quiz   pick the right word from four (graded for you)
##   type   type the pinyin, tones optional, tones given earn an Easy
##   tone   pick the right tones from four readings
##   write  trace the character stroke by stroke (graded by how clean it was)
## Chinese is read aloud with the system voice (voice.gd) where one is installed.

const MODES := [["read", "Read"], ["recall", "Recall"], ["listen", "Listen"], ["quiz", "Quiz"], ["type", "Type"], ["tone", "Tones"], ["write", "Write"]]
const SELF := ["read", "recall", "listen"]
const BOX_NAMES := ["new", "1 min", "10 min", "1 day", "3 days", "7 days+"]
const HINTS := {
	"read": "Space or click the card to flip", "recall": "Space or click the card to flip", "listen": "Space or click the card to flip",
	"quiz": "Click an answer, or press 1-4", "type": "Type the pinyin, Enter to check", "tone": "Click a reading, or press 1-4",
	"write": "Draw each stroke in order, with the mouse or a finger",
}
const RARITY_COL := [Color("8a7f6a"), Color("4f7a2a"), Color("2f6f8f"), Color("9a7b16"), Color("c0392b")]

var mode := "read"
var lenf := 0
var cur := ""
var view := "read"
var flipped := false
var cram := false
var streak := 0
var answered := false
var verdict_g := 0
var busy := false
var token := 0  # bumps on every new card, so timers from an old card do nothing

var stats_lbl: Label
var hint_lbl: Label
var card: PanelContainer
var front: VBoxContainer
var back: VBoxContainer
var grades: HBoxContainer
var mode_btns: Dictionary = {}
var len_btns: Dictionary = {}
var trace = null  # the Trace surface while writing
var trace_msg: Label = null
var type_in: LineEdit = null
var quiz_pick_right := ""  # the right answer for the current tone or quiz question


# ---------- layout ----------

func _ready() -> void:
	theme = Ink.make_theme()  # the game's font (with Chinese and pinyin) for everything on this screen
	position = Vector2.ZERO
	size = get_viewport_rect().size
	var bg := ColorRect.new()
	bg.color = Ink.PAPER
	bg.set_anchors_preset(PRESET_FULL_RECT)
	add_child(bg)
	# one column that stacks every row at its real height, so nothing overlaps at any window size
	var col := VBoxContainer.new()
	col.set_anchors_preset(PRESET_FULL_RECT)
	col.offset_left = 28
	col.offset_top = 14
	col.offset_right = -28
	col.offset_bottom = -10
	col.add_theme_constant_override("separation", 8)
	add_child(col)
	var head := VBoxContainer.new()
	head.add_theme_constant_override("separation", 0)
	col.add_child(head)
	var title := _label("卡  Flashcards", 30, Ink.INK)
	title.add_theme_font_override("font", Ink.font())
	head.add_child(title)
	stats_lbl = _label("", 16, Ink.DIM)
	head.add_child(stats_lbl)

	var rows := HFlowContainer.new()  # modes, then the length filters; wraps instead of overlapping
	rows.add_theme_constant_override("h_separation", 6)
	rows.add_theme_constant_override("v_separation", 6)
	col.add_child(rows)
	for m in MODES:
		var b := _btn(m[1], 17)
		b.toggle_mode = true
		b.pressed.connect(func(): _set_mode(m[0]))
		rows.add_child(b)
		mode_btns[m[0]] = b
	var gap := Control.new()
	gap.custom_minimum_size = Vector2(18, 0)
	rows.add_child(gap)
	for pair in [["All", 0], ["1", 1], ["2", 2], ["3+", 3]]:
		var b := _btn("All words" if pair[1] == 0 else pair[0] + "-char", 15)
		b.toggle_mode = true
		b.pressed.connect(func(): _set_len(pair[1]))
		rows.add_child(b)
		len_btns[pair[1]] = b
	var cram_b := _btn("Practice anyway (no XP)", 15)
	cram_b.pressed.connect(func():
		cram = true
		_render())
	rows.add_child(cram_b)

	var center := CenterContainer.new()
	center.size_flags_vertical = SIZE_EXPAND_FILL
	col.add_child(center)
	card = PanelContainer.new()
	card.add_theme_stylebox_override("panel", Ink.panel(0.97))
	card.custom_minimum_size = Vector2(760, 380)
	card.mouse_filter = MOUSE_FILTER_STOP
	card.gui_input.connect(_on_card_input)
	center.add_child(card)
	var inner := VBoxContainer.new()
	inner.add_theme_constant_override("separation", 10)
	card.add_child(inner)
	front = VBoxContainer.new()
	front.add_theme_constant_override("separation", 10)
	front.size_flags_vertical = SIZE_EXPAND_FILL
	inner.add_child(front)
	back = VBoxContainer.new()
	back.add_theme_constant_override("separation", 6)
	back.visible = false
	inner.add_child(back)

	var foot := HBoxContainer.new()
	foot.custom_minimum_size = Vector2(0, 46)
	foot.add_theme_constant_override("separation", 12)
	col.add_child(foot)
	hint_lbl = _label("", 15, Ink.DIM)
	hint_lbl.size_flags_horizontal = SIZE_EXPAND_FILL
	hint_lbl.size_flags_vertical = SIZE_SHRINK_END
	foot.add_child(hint_lbl)
	grades = HBoxContainer.new()
	grades.add_theme_constant_override("separation", 12)
	grades.visible = false
	foot.add_child(grades)
	for g in [["Again", 0], ["Hard", 1], ["Good", 2], ["Easy", 3]]:
		var b := _btn("%s" % g[0], 18)
		b.custom_minimum_size = Vector2(96, 44)
		b.pressed.connect(func(): _grade(g[1]))
		grades.add_child(b)
	var right := Control.new()  # keeps the grades under the card, right of centre
	right.custom_minimum_size = Vector2(200, 0)
	foot.add_child(right)
	Nav.tabs(self, "cards")
	call_deferred("_after_ready")


func _after_ready() -> void:
	_set_mode(mode)
	_set_len(0, false)


func _label(t: String, sz := 18, col := Ink.INK) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", sz)
	l.add_theme_color_override("font_color", col)
	return l


## Text inside the card: wraps at a fixed width.
func _cl(t: String, sz := 18, col := Ink.INK) -> Label:
	var l := _label(t, sz, col)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size = Vector2(620, 0)
	return l


func _btn(t: String, sz := 18) -> Button:
	var b := Button.new()
	b.text = t
	b.add_theme_font_size_override("font_size", sz)
	b.custom_minimum_size = Vector2(0, 38)
	return b


func _clear(box: Control) -> void:
	for c in box.get_children():
		box.remove_child(c)
		c.queue_free()


func _set_mode(m: String) -> void:
	mode = m
	cram = false
	for k in mode_btns:
		mode_btns[k].button_pressed = k == m
	_render()


func _set_len(n: int, rerender := true) -> void:
	lenf = n
	for k in len_btns:
		len_btns[k].button_pressed = k == n
	if rerender:
		_render()


# ---------- eligibility ----------

func _len_ok(w: String) -> bool:
	if lenf == 0:
		return true
	return w.length() >= 3 if lenf >= 3 else w.length() == lenf


func _mode_ok(w: String) -> bool:
	if mode == "tone":
		return not PinyinTools.tone_syllables(w, Game.pinyin(w)).is_empty()
	if mode == "write":
		return w.length() == 1
	return true


func _ok(w: String) -> bool:
	return _len_ok(w) and _mode_ok(w)


func _pick() -> String:
	if cram:
		var all: Array = Game.S.discovered.keys().filter(func(w): return _ok(w))
		return all.pick_random() if not all.is_empty() else ""
	var q := Game.card_queue(Callable(self, "_ok"))
	if not q.due.is_empty():
		return q.due[0]
	if not q.fresh.is_empty():
		return q.fresh[0]
	return ""


# ---------- helpers for the modes ----------

func _gloss(w: String) -> String:
	var g := Game.gloss(w)
	return " · ".join(PackedStringArray(g.split("/").slice(0, 3)))


func _rcol(w: String) -> Color:
	return RARITY_COL[clampi(Game.rarity_index(w), 0, 4)]


## Static example sentence: the shortest one that uses the word, chosen by a stable hash.
func _example(w: String) -> Variant:
	var list: Array = Game.examples.filter(func(x): return String(x[0]).contains(w))
	if list.is_empty():
		return null
	list.sort_custom(func(a, b): return String(a[0]).length() < String(b[0]).length())
	return list[absi(w.hash()) % mini(3, list.size())]


func _quiz_options(w: String) -> Array:
	var n := w.length()
	var pool: Array = []
	for x in Game.S.discovered.keys():
		if x != w and Game.lex.has(x):
			pool.append(x)
	var score := {}  # one random score per word: randf() inside the comparator breaks sort_custom
	for x in pool:
		score[x] = (0.0 if x.length() == n else 2.0) + (0.0 if _shares_char(x, w) else 1.0) + randf()
	pool.sort_custom(func(a, b): return score[a] < score[b])
	if pool.size() < 3:
		return []
	var opts: Array = [w, pool[0], pool[1], pool[2]]
	opts.shuffle()
	return opts


func _shares_char(a: String, b: String) -> bool:
	for i in a.length():
		if b.contains(a.substr(i, 1)):
			return true
	return false


func _when(t: float) -> String:
	var d := t - Game.now_ms()
	if d < 60000.0:
		return "in under a minute"
	if d < 3600000.0:
		return "in %d min" % roundi(d / 60000.0)
	if d < 86400000.0:
		return "in %d h" % roundi(d / 3600000.0)
	return "in %d days" % roundi(d / 86400000.0)


# ---------- render ----------

func _render() -> void:
	token += 1
	answered = false
	flipped = false
	busy = false
	grades.visible = false
	back.visible = false
	trace = null
	type_in = null
	cur = _pick()
	_stats()
	_clear(front)
	_clear(back)
	if cur == "":
		_done_card()
		return
	view = mode
	front.visible = true
	back.visible = false
	if mode == "quiz" and _quiz_options(cur).is_empty():
		view = "recall"
	var written: Variant = null
	if mode == "write":
		written = Strokes.load_char(cur)
		if written == null:
			view = "read"
	var c: Variant = Game.card_of(cur)
	var badge := _cl(("box %d · %s" % [c.box, BOX_NAMES[c.box]]) if c else "NEW", 14, Ink.DIM)
	front.add_child(badge)
	var py := Game.pinyin(cur)
	var gl := _gloss(cur)
	match view:
		"read":
			front.add_child(_big(cur, 150))
			front.add_child(_cl("What does it mean? How is it read?", 18, Ink.DIM))
		"recall":
			front.add_child(_cl(gl, 30))
			front.add_child(_cl("Recall the %s" % ("word" if cur.length() > 1 else "character"), 18, Ink.DIM))
		"listen":
			var lb := _btn("🔊  play", 36)
			lb.custom_minimum_size = Vector2(260, 88)
			lb.pressed.connect(Voice.say.bind(cur))
			front.add_child(lb)
			front.add_child(_cl("Listen, then flip the card to see the word." if Voice.available() else "No Chinese voice on this PC. Flip the card to see the word.", 18, Ink.DIM))
			Voice.say(cur)
		"quiz":
			front.add_child(_cl(gl, 26))
			front.add_child(_cl("Which %s is it?" % ("word" if cur.length() > 1 else "character"), 18, Ink.DIM))
			var row := GridContainer.new()
			row.columns = 2
			row.add_theme_constant_override("h_separation", 10)
			row.add_theme_constant_override("v_separation", 10)
			front.add_child(row)
			var opts := _quiz_options(cur)
			for i in opts.size():
				var b := _btn("%d  %s" % [i + 1, opts[i]], 26)
				b.custom_minimum_size = Vector2(320, 56)
				b.pressed.connect(_pick_option.bind(opts[i], cur))
				row.add_child(b)
		"tone":
			var t := PinyinTools.tone_options(PinyinTools.tone_syllables(cur, py))
			quiz_pick_right = t.right
			front.add_child(_big(cur, 120))
			front.add_child(_cl(gl, 18, Ink.DIM))
			front.add_child(_cl("Which reading has the right tones?", 18, Ink.DIM))
			var row2 := GridContainer.new()
			row2.columns = 2
			row2.add_theme_constant_override("h_separation", 10)
			row2.add_theme_constant_override("v_separation", 10)
			front.add_child(row2)
			for i in t.opts.size():
				var b2 := _btn("%d  %s" % [i + 1, t.opts[i]], 24)
				b2.custom_minimum_size = Vector2(320, 52)
				b2.pressed.connect(_pick_option.bind(t.opts[i], cur))
				row2.add_child(b2)
		"type":
			front.add_child(_big(cur, 120))
			front.add_child(_cl("Type the pinyin. Tones (míng or ming2) earn an Easy.", 18, Ink.DIM))
			var row3 := HBoxContainer.new()
			front.add_child(row3)
			type_in = LineEdit.new()
			type_in.placeholder_text = "pinyin…"
			type_in.custom_minimum_size = Vector2(360, 44)
			type_in.add_theme_font_size_override("font_size", 22)
			type_in.text_submitted.connect(func(_t): _submit_type(false))
			row3.add_child(type_in)
			var go := _btn("Check", 18)
			go.pressed.connect(func(): _submit_type(false))
			row3.add_child(go)
			var skip := _btn("I don't know", 16)
			skip.pressed.connect(func(): _submit_type(true))
			front.add_child(skip)
			type_in.call_deferred("grab_focus")
		"write":
			front.add_child(_cl("%s   %s" % [gl, py], 18, Ink.DIM))
			trace = Trace.new()
			trace.custom_minimum_size = Vector2(280, 280)
			trace.size_flags_horizontal = SIZE_SHRINK_CENTER
			trace.setup(written, _rcol(cur), self)
			front.add_child(trace)
			trace_msg = _cl("Stroke 1 of %d" % written.s.size(), 16, Ink.DIM)
			front.add_child(trace_msg)
			var tb := HBoxContainer.new()
			front.add_child(tb)
			var hb := _btn("Hint", 15)
			hb.pressed.connect(func(): trace.show_hint())
			tb.add_child(hb)
			var sb := _btn("Show me", 15)
			sb.pressed.connect(func(): trace.show_all())
			tb.add_child(sb)
	hint_lbl.text = HINTS.get(view, HINTS.read)
	_fill_back(py, gl)
	card.modulate.a = 0.0
	create_tween().tween_property(card, "modulate:a", 1.0, 0.25)


func _big(t: String, sz: int) -> Label:
	var l := _cl(t, sz)
	l.add_theme_font_override("font", Ink.font())
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	return l


func _fill_back(py: String, gl: String) -> void:
	back.add_child(_big(cur, 96))
	back.add_child(_cl("%s" % py, 22, Ink.BLUE))
	back.add_child(_cl(gl, 18))
	back.add_child(_cl("from: %s" % _from_line(cur), 14, Ink.DIM))
	var ex: Variant = _example(cur)
	if ex:
		var l := _cl(String(ex[0]), 20)
		l.add_theme_font_override("font", Ink.font())
		back.add_child(l)
		back.add_child(_cl(String(ex[1]), 14, Ink.DIM))
	var sb := _btn("笔顺  Strokes & meaning", 15)
	sb.size_flags_horizontal = SIZE_SHRINK_BEGIN
	sb.pressed.connect(func(): Codex.open(self, cur))
	back.add_child(sb)
	if Ai.online:  # the web's "✨ AI example sentence", checked like its guardrail
		var ab := _btn("✨ %s example sentence" % ("another" if ex else "AI"), 15)
		ab.pressed.connect(_ai_example.bind(cur, ab))
		back.add_child(ab)


## Asks the AI for one short sentence that uses the word. Only Chinese characters, the word in it, up to 24 characters.
func _ai_example(w: String, btn: Button) -> void:
	btn.disabled = true
	btn.text = "✨ %s is writing…" % Ai.model
	var msgs := [
		{"role": "system", "content": "You write one short, natural Simplified Chinese example sentence for a beginner. Use only common words. Reply with JSON: {\"sentence\": \"...\", \"translation\": \"...\"}."},
		{"role": "user", "content": "Word: %s (%s: %s)" % [w, Game.pinyin(w), _gloss(w)]},
	]
	var raw := await Ai.complete(msgs, 0.2, 200, 6.0, randi() % 1000)  # a new seed: "another example" should differ
	var obj: Variant = JSON.parse_string(raw)
	var s := ""
	var tr := ""
	if obj is Dictionary:
		s = str(obj.get("sentence", ""))
		tr = str(obj.get("translation", ""))
	var ok := s.contains(w) and s.length() <= 24 and s.length() > w.length()
	for i in s.length():
		if not (s.unicode_at(i) >= 0x3400 and s.unicode_at(i) <= 0x9fff) and not "，。！？".contains(s.substr(i, 1)):
			ok = false
	if w != cur:
		return
	if not ok:
		btn.text = "No usable example this time"
		return
	btn.queue_free()
	var l := _cl(s, 20)
	l.add_theme_font_override("font", Ink.font())
	back.add_child(l)
	back.add_child(_cl("%s  AI" % tr, 14, Ink.DIM))


func _from_line(w: String) -> String:
	var d: Dictionary = Game.S.discovered.get(w, {})
	if d.get("from") == null:
		return "starting element" if d.get("type", "") == "START" else "—"
	var parts: Array = d.from
	return " + ".join(PackedStringArray(parts))


func _done_card() -> void:
	var any: int = Game.card_queue(Callable(self, "_len_ok")).total
	var here: int = Game.card_queue(Callable(self, "_ok")).total
	var msg := ""
	if any > 0 and here == 0:
		msg = "None of your words fit this mode yet.\n%s" % ("Writing practice uses single characters." if mode == "write" else "Tone practice uses words with tones.")
	else:
		var next_due := 1e18
		for w in Game.S.discovered:
			var c: Variant = Game.card_of(w)
			if c and float(c.due) < next_due:
				next_due = float(c.due)
		msg = "All caught up!" if next_due == 1e18 else "All caught up. Next card due %s." % _when(next_due)
	front.add_child(_big("✓", 80) if here == 0 and any > 0 else _big("…", 80))
	front.add_child(_cl(msg, 20, Ink.DIM))
	hint_lbl.text = ""


func _stats() -> void:
	var q := Game.card_queue(Callable(self, "_ok"))
	var boxes := [0, 0, 0, 0, 0, 0]
	var fresh := 0
	for w in Game.S.discovered:
		if not _ok(w):
			continue
		var c: Variant = Game.card_of(w)
		if c:
			boxes[clampi(int(c.box), 0, 5)] += 1
		else:
			fresh += 1
	stats_lbl.text = "%d due · %d new · %d learned of %d · streak %d · unseen %d · boxes %s" % [
		q.due.size(), q.fresh.size(), q.learned, q.total, streak, fresh, str(boxes)]


# ---------- answering ----------

func _show_back() -> void:
	back.visible = true
	front.visible = false


func _flip() -> void:
	if cur == "" or busy:
		return
	if not SELF.has(view):
		if answered:
			_grade(verdict_g)
		return
	flipped = not flipped
	back.visible = flipped
	front.visible = not flipped
	grades.visible = flipped
	if flipped and view != "listen":
		Voice.say(cur)


func _pick_option(choice: String, w: String) -> void:
	if answered or w != cur:
		return
	var right := cur if view == "quiz" else quiz_pick_right
	var ok := choice == right
	var msg := "✓ Correct" if ok else "✗ It was %s" % right
	_resolve(2 if ok else 0, msg)


func _submit_type(skip: bool) -> void:
	if answered or type_in == null:
		return
	var py := Game.pinyin(cur)
	var r := 0 if skip else PinyinTools.check_pinyin(type_in.text, py)
	type_in.editable = false
	if r == 3:
		_resolve(3, "✓ Perfect, tones and all")
	elif r == 2:
		_resolve(2, "✓ Right letters. Add tones next time for an Easy")
	elif r == 1:
		_resolve(1, "~ Right letters, tones off: %s" % py)
	else:
		_resolve(0, "✗ It's %s" % py)


## An auto-graded card was answered: show the answer side with the verdict, then grade it after a beat.
func _resolve(g: int, msg: String) -> void:
	if answered or cur == "":
		return
	answered = true
	flipped = true
	verdict_g = g
	var t := token
	var ok_col := Color("4f7a2a") if g >= 2 else (Color("9a7b16") if g == 1 else Color("c0392b"))
	var v := _cl(msg, 20, ok_col)
	back.add_child(v)
	back.move_child(v, 0)
	hint_lbl.text = "Space or click to continue"
	await get_tree().create_timer(0.45).timeout
	if t != token or not answered:
		return
	_show_back()
	await get_tree().create_timer(1.9 if g >= 2 else 2.8).timeout
	if t == token and answered:
		_grade(g)


func _grade(g: int) -> void:
	if cur == "" or not flipped or busy:
		return
	busy = true
	var word := cur
	var xp := 0
	if not cram:
		var res := Game.review(word, g)
		xp = int(res.xp)
	if g >= 2:
		streak += 1
		Sfx.cue("known")
	else:
		streak = 0
		Sfx.cue("fizzle" if g == 0 else "known")
	if xp > 0:
		hint_lbl.text = "+%d XP" % xp
	card.modulate = Color(1, 1, 1, 1)
	await get_tree().create_timer(0.38).timeout
	busy = false
	_render()


# ---------- input ----------

## Click the card to flip it; right-click (or hold) for the codex with the stroke order.
var _hold_id := 0


func _on_card_input(e: InputEvent) -> void:
	if not (e is InputEventMouseButton) or cur == "":
		return
	if e.pressed and e.button_index == MOUSE_BUTTON_RIGHT:
		Codex.open(self, cur)
		card.accept_event()
	elif e.button_index == MOUSE_BUTTON_LEFT:
		_hold_id += 1
		if e.pressed:
			var id := _hold_id
			await get_tree().create_timer(0.6).timeout
			if id == _hold_id and is_inside_tree():
				_hold_id = -1  # the release that follows must not flip the card
				Codex.open(self, cur)
		elif _hold_id == 0:  # the long-press opened the codex
			_hold_id = 1
		elif SELF.has(view) or flipped:
			_flip()

func _unhandled_key_input(e: InputEvent) -> void:
	if not visible or not (e is InputEventKey) or not e.pressed or e.echo:
		return
	if type_in != null and type_in.has_focus():
		return
	if e.keycode == KEY_SPACE:
		_flip()
	elif e.keycode >= KEY_1 and e.keycode <= KEY_4:
		var i: int = e.keycode - KEY_1
		if answered or SELF.has(view):
			if SELF.has(view) and flipped:
				_grade(i)
			return
		var row: Node = front.get_child(front.get_child_count() - 1)
		if row is GridContainer and i < row.get_child_count():
			row.get_child(i).pressed.emit()


## The tracing surface: draws the outline, the strokes done so far, the ink, and the hint.
class Trace extends Control:
	var data: Dictionary
	var col: Color
	var owner_  # the Cards screen
	var idx := 0
	var mistakes := 0
	var fails := 0
	var ended := false
	var pts: Array = []  # the stroke being drawn, data coordinates
	var hint_on := false
	var done_all := false
	var show_all_on := false

	func setup(d: Dictionary, c: Color, o: Node) -> void:
		data = d
		col = c
		owner_ = o
		mouse_filter = MOUSE_FILTER_STOP

	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO, size), Color("f5efdf"))
		draw_rect(Rect2(Vector2.ZERO, size), Color("9a8f7a"), false, 2.0)
		draw_line(Vector2(size.x / 2, 0), Vector2(size.x / 2, size.y), Color(0.55, 0.5, 0.42, 0.25), 1.0)
		draw_line(Vector2(0, size.y / 2), Vector2(size.x, size.y / 2), Color(0.55, 0.5, 0.42, 0.25), 1.0)
		for i in data.s.size():
			var poly := _poly(String(data.s[i]))
			if poly.size() < 3:
				continue
			var done: bool = i < idx or show_all_on
			draw_colored_polygon(poly, col if done else Color(0.2, 0.17, 0.14, 0.12))
		if hint_on and idx < data.m.size():
			var med: Array = data.m[idx]
			for k in range(1, med.size()):
				draw_line(Strokes.to_screen(_v(med[k - 1]), size), Strokes.to_screen(_v(med[k]), size), Color("c0392b"), 6.0)
			draw_circle(Strokes.to_screen(_v(med[0]), size), 14.0, Color("c0392b"))
		if pts.size() > 1:
			for k in range(1, pts.size()):
				draw_line(Strokes.to_screen(pts[k - 1], size), Strokes.to_screen(pts[k], size), Color("1b1612"), 10.0)

	func _v(a) -> Vector2:
		return Vector2(float(a[0]), float(a[1]))

	func _poly(d: String) -> PackedVector2Array:
		var raw := Strokes.outline(d)
		var out := PackedVector2Array()
		for p in raw:
			out.append(Strokes.to_screen(p, size))
		return out

	func _gui_input(e: InputEvent) -> void:
		if ended or owner_.answered:
			return
		if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
			if e.pressed:
				pts = [Strokes.to_data(e.position, size)]
			elif pts.size() > 0:
				_finish_stroke()
		elif e is InputEventMouseMotion and pts.size() > 0:
			var p := Strokes.to_data(e.position, size)
			if p.distance_to(pts[pts.size() - 1]) >= 8.0:
				pts.append(p)
				queue_redraw()

	func _finish_stroke() -> void:
		var drawn := pts
		pts = []
		if idx >= data.s.size():
			return
		var r := Strokes.judge(drawn, data.m[idx])
		if r == "ok":
			idx += 1
			fails = 0
			owner_.trace_msg.text = "Done!" if idx >= data.s.size() else "Stroke %d of %d" % [idx + 1, data.s.size()]
			Sfx.cue("quest")
			if idx >= data.s.size():
				_end(3 if mistakes == 0 else (2 if mistakes <= 2 else 1))
		else:
			mistakes += 1
			fails += 1
			owner_.trace_msg.text = "Right shape, but draw it the other way" if r == "reversed" else "Not quite. Follow the stroke order"
			Sfx.cue("fizzle")
			if fails >= 2:
				show_hint()
		queue_redraw()

	func show_hint() -> void:
		if ended:
			return
		mistakes += 1 if not hint_on else 0
		hint_on = true
		queue_redraw()
		get_tree().create_timer(1.8).timeout.connect(func(): hint_on = false; queue_redraw())

	func show_all() -> void:
		if ended:
			return
		show_all_on = true
		_end(0)

	func _end(g: int) -> void:
		ended = true
		hint_on = false
		queue_redraw()
		var clean := "✓ Clean strokes" if g == 3 else ("✓ Nicely done" if g == 2 else ("~ You got there" if g == 1 else "Here it is"))
		owner_.trace_msg.text = "%s%s" % [clean, (" · %d slip%s" % [mistakes, "" if mistakes == 1 else "s"]) if mistakes > 0 else ""]
		owner_._resolve(g, owner_.trace_msg.text)
