class_name Codex
extends Control
## 字典 Codex card for one word: big glyph, pinyin, meaning, HSK level, how it was made, and the stroke order of
## each character (an animated brush plus a numbered step strip) from data/strokes. Opened by right-click or
## long-press on any tile, the info buttons on cards / Book, and the Strokes button on the forge reveal.
## Esc, the close button or a click outside closes it.

signal closed

const STEP := 46.0  # size of one box in the step strip
const MAX_STEPS := 24

var word := ""
var views: Array = []  # one StrokeView per character that has stroke data (tests read this)
var card: PanelContainer


## Opens the codex on top of everything in the current screen. Returns the codex node.
static func open(host: Node, w: String) -> Codex:
	for n in host.get_tree().get_nodes_in_group("codex"):
		n.queue_free()
	var layer := CanvasLayer.new()
	layer.layer = 60
	layer.add_to_group("codex")
	host.add_child(layer)
	var c := Codex.new()
	c.word = w
	layer.add_child(c)
	c.tree_exited.connect(layer.queue_free)
	return c


func _ready() -> void:
	theme = Ink.make_theme()
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_STOP
	var dim := ColorRect.new()
	dim.color = Color(0.08, 0.06, 0.04, 0.55)
	dim.set_anchors_preset(PRESET_FULL_RECT)
	dim.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_preset(PRESET_FULL_RECT)
	center.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(center)
	card = PanelContainer.new()
	card.add_theme_stylebox_override("panel", Ink.box(Color("fbf5e6"), Color(Ink.CINNABAR, 0.6), 16, 22))
	card.custom_minimum_size = Vector2(700, 0)
	card.mouse_filter = MOUSE_FILTER_STOP
	center.add_child(card)
	var scroll := ScrollContainer.new()  # long words (3-4 characters) scroll instead of running off the window
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	card.add_child(scroll)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	vb.size_flags_horizontal = SIZE_EXPAND_FILL
	scroll.add_child(vb)

	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 20)
	vb.add_child(top)
	var glyph := _lbl(word, 96 if word.length() <= 2 else 64, Ink.INK)
	glyph.add_theme_font_override("font", Ink.font())
	top.add_child(glyph)
	var info := VBoxContainer.new()
	info.size_flags_horizontal = SIZE_EXPAND_FILL
	info.alignment = BoxContainer.ALIGNMENT_CENTER
	top.add_child(info)
	info.add_child(_lbl(Game.pinyin(word), 28, Ink.CINNABAR))
	var gl := _lbl(Game.gloss(word), 19, Ink.INK)
	gl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	gl.custom_minimum_size = Vector2(380, 0)
	info.add_child(gl)
	var lv: Variant = Game.hsk_level.get(word)
	info.add_child(_lbl(("HSK %d" % int(lv)) if lv != null else "beyond HSK", 15, Ink.DIM))
	var how := _how()
	if how != "":
		var hl := _lbl(how, 15, Ink.DIM)
		hl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		hl.custom_minimum_size = Vector2(380, 0)
		info.add_child(hl)
	var side := VBoxContainer.new()
	top.add_child(side)
	var x := Button.new()
	x.text = "✕"
	x.tooltip_text = "Close (Esc)"
	x.pressed.connect(close)
	side.add_child(x)

	var sh := _lbl("笔顺  Stroke order", 20, Ink.INK)
	sh.add_theme_font_override("font", Ink.font())
	vb.add_child(sh)
	for ch in word:
		if views.size() >= 4:
			break
		_add_char(vb, ch)
	if views.is_empty():
		vb.add_child(_lbl("No stroke data for this word.", 16, Ink.DIM))

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	row.alignment = BoxContainer.ALIGNMENT_END
	vb.add_child(row)
	if not views.is_empty():
		var rp := Button.new()
		rp.text = "↻ Replay strokes"
		rp.pressed.connect(func():
			for v in views:
				v.restart())
		row.add_child(rp)
	var say := Button.new()
	say.text = "🔊 Say it"
	say.pressed.connect(func(): Voice.say(word))
	row.add_child(say)
	var ok := Button.new()
	ok.text = "Close"
	ok.pressed.connect(close)
	row.add_child(ok)
	Sfx.cue("pickup")
	_fit.call_deferred(scroll, vb)


## As tall as its content, never taller than the window less a margin.
func _fit(scroll: ScrollContainer, vb: Control) -> void:
	var room := get_viewport_rect().size.y - 40.0 - 44.0  # the card padding
	scroll.custom_minimum_size = Vector2(vb.get_combined_minimum_size().x, minf(vb.get_combined_minimum_size().y, room))


## One character: the animated brush on the left, every stroke step on the right.
func _add_char(parent: Control, ch: String) -> void:
	var d: Variant = Strokes.load_char(ch)
	if not (d is Dictionary) or not (d.get("s") is Array) or d.s.is_empty():
		return
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 14)
	parent.add_child(row)
	var big := StrokeView.new()
	big.setup(d, -1)
	big.custom_minimum_size = Vector2(150, 150) if word.length() == 1 else Vector2(110, 110)
	row.add_child(big)
	views.append(big)
	var right := VBoxContainer.new()
	right.size_flags_horizontal = SIZE_EXPAND_FILL
	row.add_child(right)
	var n: int = d.s.size()
	right.add_child(_lbl("%s  ·  %d stroke%s" % [ch, n, "" if n == 1 else "s"], 16, Ink.DIM))
	var flow := HFlowContainer.new()
	flow.add_theme_constant_override("h_separation", 4)
	flow.add_theme_constant_override("v_separation", 4)
	right.add_child(flow)
	for k in mini(n, MAX_STEPS):
		var s := StrokeView.new()
		s.setup(d, k + 1)
		s.custom_minimum_size = Vector2(STEP, STEP)
		s.tooltip_text = "stroke %d" % (k + 1)
		flow.add_child(s)


## How the player got this word, or its origin note.
func _how() -> String:
	var d: Dictionary = Game.S.discovered.get(word, {})
	var why: String = str(d.get("why", ""))
	if why == "" and d.get("from") is Array:
		why = "Forged from %s" % " + ".join(PackedStringArray(d.from))
	if why == "":
		why = str(Game.etymology.get(word, ""))
	return why


func _lbl(t: String, sz := 18, col := Ink.INK) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", sz)
	l.add_theme_color_override("font_color", col)
	return l


func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed and not card.get_global_rect().has_point(e.global_position):
		close()
		accept_event()


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed and e.keycode == KEY_ESCAPE:
		close()
		get_viewport().set_input_as_handled()


func close() -> void:
	if is_queued_for_deletion():
		return
	closed.emit()
	queue_free()


## A character drawn from its stroke outlines on a 田 grid. upto = -1 animates the strokes one by one (current
## stroke in cinnabar, then a pause, then again); upto = k draws strokes 1..k with stroke k in cinnabar.
class StrokeView extends Control:
	var data: Dictionary
	var upto := -1
	var shown := 0
	var _t := 0.0
	var _polys: Array = []
	var _solid: Array = []  # false = the outline does not triangulate: drawn as a line instead of failing
	var _for_size := Vector2.ZERO

	func setup(d: Dictionary, k: int) -> void:
		data = d
		upto = k
		mouse_filter = MOUSE_FILTER_PASS
		set_process(k < 0)

	func restart() -> void:
		shown = 0
		_t = 0.0
		queue_redraw()

	func _process(dt: float) -> void:
		_t += dt
		var n: int = data.s.size()
		var want := mini(n, int(_t / 0.5) + 1)
		if _t > n * 0.5 + 1.4:
			_t = 0.0
			want = 1
		if want != shown:
			shown = want
			queue_redraw()

	func _draw() -> void:
		var r := Rect2(Vector2.ZERO, size)
		draw_rect(r, Color("fffdf6"))
		draw_rect(r, Color(Ink.CINNABAR, 0.45), false, 1.5)
		var guide := Color(Ink.CINNABAR, 0.16)
		draw_dashed_line(Vector2(size.x / 2, 0), Vector2(size.x / 2, size.y), guide, 1.0, 4.0)
		draw_dashed_line(Vector2(0, size.y / 2), Vector2(size.x, size.y / 2), guide, 1.0, 4.0)
		if size != _for_size:
			_polys = []
			_solid = []
			for d in data.s:
				var pts := PackedVector2Array()
				for p in Strokes.outline(String(d)):
					pts.append(Strokes.to_screen(p, size))
				_polys.append(pts)
				_solid.append(pts.size() >= 3 and Geometry2D.triangulate_polygon(pts).size() > 0)
			_for_size = size
		var last := upto if upto > 0 else shown
		for i in _polys.size():
			var poly: PackedVector2Array = _polys[i]
			if poly.size() < 3:
				continue
			var col := Color(Ink.INK, 0.1)
			if i < last - 1:
				col = Ink.INK
			elif i == last - 1:
				col = Ink.CINNABAR
			if _solid[i]:
				draw_colored_polygon(poly, col)
			else:
				var closed_line := poly.duplicate()
				closed_line.append(poly[0])
				draw_polyline(closed_line, col, 2.0, true)
