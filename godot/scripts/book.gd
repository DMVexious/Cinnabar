extends Control
## 书 HSK Book: every HSK word by level, which ones you know, which you can forge right now, and how. Port of js/book.js.
## Forgeable = reachable by fusing words you already own (a walk over the recipes). shortcut: the ways-to-get list shows
## the forge recipes you can use, not the AI's guesses or the story steps.

const LEVELS := [1, 2, 3, 4, 5, 6, 7]
const LIMIT := 240

var note_lbl: Label
var level := 1
var filter := "all"
var query := ""
var selected := ""
var grid: GridContainer
var progress_lbl: Label
var detail: VBoxContainer
var tab_btns: Dictionary = {}
var filter_btns: Dictionary = {}
var query_edit: LineEdit
var by_level: Dictionary = {}
var reach: Dictionary = {}


func _ready() -> void:
	theme = Ink.make_theme()  # the game's font (with Chinese and pinyin) for everything on this screen
	position = Vector2.ZERO
	size = get_viewport_rect().size
	var bg := ColorRect.new()
	bg.color = Ink.PAPER
	bg.set_anchors_preset(PRESET_FULL_RECT)
	add_child(bg)
	for l in LEVELS:
		by_level[l] = []
	for w in Game.hsk_level:
		var l := int(Game.hsk_level[w])
		if by_level.has(l):
			by_level[l].append(w)
	for l in LEVELS:
		by_level[l].sort_custom(func(a, b): return int(Game.freq_rank.get(a, 1000000000)) < int(Game.freq_rank.get(b, 1000000000)))

	var col := VBoxContainer.new()  # stacks the rows at their real heights: no overlap at any size
	col.set_anchors_preset(PRESET_FULL_RECT)
	col.offset_left = 28
	col.offset_top = 14
	col.offset_right = -28
	col.offset_bottom = -14
	col.add_theme_constant_override("separation", 8)
	add_child(col)
	var head := VBoxContainer.new()
	head.add_theme_constant_override("separation", 0)
	col.add_child(head)
	var title := Label.new()
	title.text = "书  HSK Book"
	title.add_theme_font_override("font", Ink.font())
	title.add_theme_font_size_override("font_size", 30)
	title.add_theme_color_override("font_color", Ink.INK)
	head.add_child(title)
	progress_lbl = _lbl("", 16, Ink.DIM)
	head.add_child(progress_lbl)

	var rows := HFlowContainer.new()
	rows.add_theme_constant_override("h_separation", 6)
	rows.add_theme_constant_override("v_separation", 6)
	col.add_child(rows)
	for l in LEVELS:
		var b := _btn("HSK %d" % l, 16)
		b.toggle_mode = true
		b.pressed.connect(_set_level.bind(l))
		rows.add_child(b)
		tab_btns[l] = b
	var gap := Control.new()
	gap.custom_minimum_size = Vector2(18, 0)
	rows.add_child(gap)
	for pair in [["all", "All"], ["own", "Known"], ["forge", "Forgeable now"], ["miss", "Not yet"]]:
		var b2 := _btn(pair[1], 15)
		b2.toggle_mode = true
		b2.pressed.connect(_set_filter.bind(pair[0]))
		rows.add_child(b2)
		filter_btns[pair[0]] = b2
	query_edit = LineEdit.new()
	query_edit.placeholder_text = "search…"
	query_edit.custom_minimum_size = Vector2(220, 40)
	query_edit.text_changed.connect(func(t): query = t; _render())
	rows.add_child(query_edit)

	var bottom := HBoxContainer.new()
	bottom.size_flags_vertical = SIZE_EXPAND_FILL
	bottom.add_theme_constant_override("separation", 22)
	col.add_child(bottom)
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_horizontal = SIZE_EXPAND_FILL
	bottom.add_child(scroll)
	grid = GridContainer.new()
	grid.columns = 7
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	var gbox := VBoxContainer.new()  # the grid, then a note under it (a note inside the grid widened one column)
	gbox.size_flags_horizontal = SIZE_EXPAND_FILL
	scroll.add_child(gbox)
	gbox.add_child(grid)
	note_lbl = _lbl("", 15, Ink.DIM)
	note_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	note_lbl.custom_minimum_size = Vector2(300, 0)
	gbox.add_child(note_lbl)

	var dpanel := PanelContainer.new()
	dpanel.add_theme_stylebox_override("panel", Ink.panel(0.9))
	dpanel.custom_minimum_size = Vector2(440, 0)
	bottom.add_child(dpanel)
	detail = VBoxContainer.new()
	detail.add_theme_constant_override("separation", 8)
	dpanel.add_child(detail)

	Nav.tabs(self, "book")
	call_deferred("_start")


func _start() -> void:
	_compute_reach()  # the save does not change while the Book is open, so this is done once
	var cap := Game.level_cap()
	_set_level(clampi(cap, 1, 6), false)
	_set_filter("all", false)
	_render()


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
	b.custom_minimum_size = Vector2(0, 36)
	return b


func _set_level(l: int, rerender := true) -> void:
	level = l
	selected = ""
	for k in tab_btns:
		tab_btns[k].button_pressed = k == l
	if rerender:
		_render()


func _set_filter(f: String, rerender := true) -> void:
	filter = f
	for k in filter_btns:
		filter_btns[k].button_pressed = k == f
	if rerender:
		_render()


## The words you could make from what you own now: close the recipe table over the owned words.
func _compute_reach() -> void:
	var have: Dictionary = {}
	for w in Game.S.discovered:
		have[w] = true
	var grew := true
	var passes := 0
	while grew and passes < 4:
		grew = false
		passes += 1
		for k in Game.recipes:
			var parts: PackedStringArray = k.split("|")
			if parts.size() != 2 or not (have.has(parts[0]) and have.has(parts[1])):
				continue
			for pr in Game.recipes[k]:
				var r: String = pr[0]
				if not have.has(r) and Game.forge_allowed(r):
					have[r] = true
					reach[r] = true
					grew = true
	reach = {}
	for w in have:
		if not Game.S.discovered.has(w):
			reach[w] = true


func _status(w: String) -> String:
	if Game.S.discovered.has(w):
		return "own"
	return "forge" if reach.has(w) else "miss"


const STATUS_COL := {"own": Color("4f7a2a"), "forge": Color("9a7b16"), "miss": Color("8a7f6a")}


func _render() -> void:
	var words: Array = by_level[level]
	var own := 0
	var forge := 0
	for w in words:
		if Game.S.discovered.has(w):
			own += 1
		elif reach.has(w):
			forge += 1
	progress_lbl.text = "%d / %d known · %d forgeable right now" % [own, words.size(), forge]
	for k in tab_btns:
		var ws: Array = by_level[k]
		var o := 0
		for w in ws:
			if Game.S.discovered.has(w):
				o += 1
		var locked: bool = k > Game.level_cap()
		tab_btns[k].text = ("HSK %d 🔒" % k) if locked else ("HSK %d  %d%%" % [k, roundi(100.0 * o / maxf(1.0, ws.size()))])
	for c in grid.get_children():
		grid.remove_child(c)
		c.queue_free()
	var shown := 0
	var total := 0
	for w in words:
		var st := _status(w)
		if filter != "all" and st != filter:
			continue
		if query != "" and not (w.contains(query) or Game.pinyin(w).contains(query) or Game.gloss(w).contains(query)):
			continue
		total += 1
		if shown >= LIMIT:
			continue
		shown += 1
		var b := Button.new()
		b.text = "%s\n%s" % [w, Game.pinyin(w)]
		b.custom_minimum_size = Vector2(96, 58)
		b.clip_text = true  # a long word must not widen the whole grid past the screen
		b.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		b.tooltip_text = "%s  %s  ·  %s" % [w, Game.pinyin(w), Game.gloss(w)]
		b.add_theme_font_size_override("font_size", 19)
		b.add_theme_color_override("font_color", Ink.PAPER)
		var sb := StyleBoxFlat.new()
		sb.bg_color = STATUS_COL[st]
		sb.set_corner_radius_all(8)
		b.add_theme_stylebox_override("normal", sb)
		b.add_theme_stylebox_override("hover", sb)
		b.add_theme_stylebox_override("pressed", sb)
		b.pressed.connect(_detail.bind(w))
		b.gui_input.connect(func(e: InputEvent):
			if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_RIGHT:
				Codex.open(self, w))
		grid.add_child(b)
	note_lbl.text = "Nothing here." if total == 0 else ("…%d more: narrow with the filters or search" % (total - LIMIT) if total > LIMIT else "")
	if selected == "":
		_clear_detail()
		detail.add_child(_lbl("Click a word to see what it means and how to make it.", 17, Ink.DIM))
		detail.add_child(_lbl("green: known   ·   gold: forgeable now   ·   grey: not yet", 14, Ink.DIM))


func _clear_detail() -> void:
	for c in detail.get_children():
		detail.remove_child(c)
		c.queue_free()


func _detail(w: String) -> void:
	selected = w
	_clear_detail()
	var st := _status(w)
	var zh := Label.new()
	zh.text = w
	zh.add_theme_font_override("font", Ink.font())
	zh.add_theme_font_size_override("font_size", 64)
	zh.add_theme_color_override("font_color", Ink.INK)
	detail.add_child(zh)
	detail.add_child(_lbl(Game.pinyin(w), 20, Ink.BLUE))
	var gl := _lbl(Game.gloss(w), 17)
	gl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	gl.custom_minimum_size = Vector2(400, 0)
	detail.add_child(gl)
	detail.add_child(_lbl("HSK %d" % int(Game.hsk_level.get(w, 9)), 14, Ink.DIM))
	var sb := Button.new()
	sb.text = "笔顺  Strokes & meaning"
	sb.add_theme_font_size_override("font_size", 15)
	sb.size_flags_horizontal = SIZE_SHRINK_BEGIN
	sb.pressed.connect(func(): Codex.open(self, w))
	detail.add_child(sb)
	if st == "own":
		detail.add_child(_lbl("✓ You know this word", 18, Color("4f7a2a")))
		var d: Dictionary = Game.S.discovered[w]
		var how := "A starting character."
		if d.get("from") is Array:
			how = "Forged from %s" % " + ".join(PackedStringArray(d.from))
		elif d.get("type", "") == "START":
			how = "A starting character."
		var h := _lbl(how, 15, Ink.DIM)
		h.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		h.custom_minimum_size = Vector2(400, 0)
		detail.add_child(h)
		return
	if st == "forge":
		detail.add_child(_lbl("⚒ You can forge this now", 18, Color("9a7b16")))
		var n := 0
		for k in Game.recipes:
			var parts: PackedStringArray = k.split("|")
			if parts.size() != 2 or not (Game.has(parts[0]) and Game.has(parts[1])):
				continue
			for pr in Game.recipes[k]:
				if pr[0] == w and n < 6:
					detail.add_child(_lbl("%s + %s  →  %s" % [parts[0], parts[1], w], 16))
					n += 1
		if n == 0:
			detail.add_child(_lbl("Fuse the parts you own, in 合 Forge.", 15, Ink.DIM))
		return
	detail.add_child(_lbl("Not forgeable from your words yet", 18, Color("8a7f6a")))
	detail.add_child(_lbl("Ways to get it: reach the next chapter, ask the teacher for a lesson (1 课), or ask the Buddha for a word (1 香).", 15, Ink.DIM))
	var tip := _lbl("Fuse related words in 合 Forge: the parts of a character often make it.", 15, Ink.DIM)
	tip.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	tip.custom_minimum_size = Vector2(400, 0)
	detail.add_child(tip)
