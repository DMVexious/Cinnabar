extends Node
## The Forge: a free-form board. Drag a tile onto another to fuse them, double-click to split, drag from the list to add.
## Rules live in Game (fuse / split / quests); this scene is the board, the feel and the feedback.

const BOARD_POS := Vector2(0, 68)
const BOARD_SIZE := Vector2(1280, 524)
const SIDE_POS := Vector2(996, 80)
const DRAWER_SHIFT := 300.0
const SIDE_W := 268.0
const REVEAL_SEC := 3.4
const LINK_ZH := {"FORM": "形", "WORD": "词", "MEANING": "义", "SPLIT": "拆", "START": "始", "GIFT": "赐", "ROOT": "根"}
const RARITY_NAME := ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"]

var world: Node2D
var cam: Camera2D
var hud: CanvasLayer
var over: CanvasLayer
var fx: DuelFX
var board: Control
var watermark: Label
var hint_lbl: Label
var tiles: Array[Tile] = []
var drag: Tile
var grab := Vector2.ZERO
var busy := false
var _drag_prev := Vector2.ZERO
var mouse_pos := Vector2.ZERO  # tracked from input events (not the OS cursor), so tests can drive the board

# hud
var lv_lbl: Label
var xp_bar: InkBar
var found_lbl: Label
var combo_lbl: Label
var combo_bar: InkBar
var toast_lbl: Label
var toast_tw: Tween
# inventory
var drawer: Control
var drawer_open := false
var words_btn: Button
var ai_lbl: Label
var inv_flow: HFlowContainer
var search: LineEdit
var sort_mode := "new"
var len_filter := 0
var sort_btns := {}
var len_btns := {}
var fresh_items := {}
var inv_dirty := true
# quest bar
var q_glyph: Label
var q_text: Label
var q_sub: Label
var q_stars: Label
# reveal
var reveal_root: Control
var codex: Codex  # the open codex card, if any
var reveal_closed := false
signal reveal_done

var tut  # the opening guide card (tutorial.gd)


func _ready() -> void:
	Game.demo = false
	_build_world()
	_build_hud()
	tut = preload("res://scripts/tutorial.gd").new()
	var tut_layer := CanvasLayer.new()
	tut_layer.layer = 30
	add_child(tut_layer)
	tut_layer.add_child(tut)
	tut.start_if_new()
	if Game.last_reward != "":  # a won daily or review fight pays out on the way back
		toast(Game.last_reward, Ink.GOLD)
		Game.last_reward = ""
	Sfx.music("forge")
	_spawn_starters()
	render_inventory()
	update_hud()
	render_quest()


# ================= building =================
func _build_world() -> void:
	world = Node2D.new()
	add_child(world)
	cam = Camera2D.new()
	add_child(cam)
	cam.make_current()
	hud = CanvasLayer.new()
	hud.layer = 10
	add_child(hud)
	over = CanvasLayer.new()
	over.layer = 20
	add_child(over)
	fx = DuelFX.new()
	add_child(fx)
	fx.setup(world, over, cam)

	var bg := Sprite2D.new()
	bg.texture = Game.scene_bg("forge")
	bg.position = DuelFX.HOME
	bg.scale = Vector2.ONE * 1.1
	bg.z_index = -30
	world.add_child(bg)
	var veil := ColorRect.new()
	veil.color = Color(Ink.PAPER, 0.6)
	veil.size = Vector2(1400, 800)
	veil.position = Vector2(-60, -40)
	veil.z_index = -29
	world.add_child(veil)
	if fx.tex("flame"):  # embers drifting up through the forge
		var p := CPUParticles2D.new()
		p.texture = fx.tex("flame")
		p.position = Vector2(500, 740)
		p.z_index = -20
		p.amount = 22
		p.lifetime = 8.0
		p.preprocess = 8.0
		p.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
		p.emission_rect_extents = Vector2(560, 6)
		p.direction = Vector2.UP
		p.spread = 16.0
		p.initial_velocity_min = 20.0
		p.initial_velocity_max = 60.0
		p.gravity = Vector2.ZERO
		p.scale_amount_min = 0.02
		p.scale_amount_max = 0.05
		p.color = Color(1, 0.55, 0.3, 0.55)
		var ramp := Gradient.new()
		ramp.set_color(0, Color(1, 1, 1, 0.0))
		ramp.add_point(0.2, Color(1, 1, 1, 1))
		ramp.set_color(ramp.get_point_count() - 1, Color(1, 1, 1, 0))
		p.color_ramp = ramp
		world.add_child(p)

	board = Control.new()
	board.position = BOARD_POS
	board.size = BOARD_SIZE
	board.mouse_filter = Control.MOUSE_FILTER_PASS
	world.add_child(board)
	var gg := GradientTexture2D.new()  # the forge's own light, warm at the centre
	gg.fill = GradientTexture2D.FILL_RADIAL
	gg.fill_from = Vector2(0.5, 0.5)
	gg.fill_to = Vector2(1.0, 0.5)
	gg.width = 256
	gg.height = 256
	gg.gradient = Gradient.new()
	gg.gradient.set_color(0, Color(1.0, 0.62, 0.3, 0.42))
	gg.gradient.set_color(1, Color(1.0, 0.62, 0.3, 0.0))
	var glow := Sprite2D.new()
	glow.texture = gg
	glow.position = BOARD_POS + BOARD_SIZE / 2.0
	glow.scale = Vector2(5.5, 2.8)
	glow.z_index = -25
	world.add_child(glow)
	watermark = Label.new()
	watermark.add_theme_font_override("font", Ink.font())
	watermark.add_theme_font_size_override("font_size", 420)
	watermark.add_theme_color_override("font_color", Color(Ink.CINNABAR, 0.08))
	watermark.text = "炉"
	watermark.size = BOARD_SIZE
	watermark.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	watermark.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	watermark.mouse_filter = Control.MOUSE_FILTER_IGNORE
	board.add_child(watermark)
	hint_lbl = _label("Drag one tile onto another to fuse   ·   double-click to split   ·   right-click or hold for strokes", 16, Ink.DIM)
	hint_lbl.position = Vector2(0, BOARD_SIZE.y - 34)
	hint_lbl.size = Vector2(BOARD_SIZE.x, 24)
	hint_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	board.add_child(hint_lbl)


func _label(text: String, size: int, color := Ink.INK, outline := 0) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", Ink.font())
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	if outline > 0:
		l.add_theme_color_override("font_outline_color", Color(1, 0.97, 0.9, 0.95))
		l.add_theme_constant_override("outline_size", outline)
	return l


func _btn(text: String, pos: Vector2, sz: Vector2, cb: Callable, size := 18) -> Button:
	var b := Button.new()
	if sz.y < 36.0:  # small chips: tighter padding so they fit their row
		for st in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
			var base: StyleBoxFlat = Ink.make_theme().get_stylebox(st, "Button").duplicate()
			base.set_content_margin_all(3)
			b.add_theme_stylebox_override(st, base)
	b.text = text
	b.position = pos
	b.size = sz
	b.add_theme_font_size_override("font_size", size)
	b.pressed.connect(cb)
	return b


func _build_hud() -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = Ink.make_theme()
	hud.add_child(root)

	# header
	var bar := Panel.new()
	bar.size = Vector2(1280, 68)
	bar.add_theme_stylebox_override("panel", Ink.box(Color(Ink.INK, 0.9), Color.TRANSPARENT, 0, 0))
	root.add_child(bar)
	var title := _label("字炉", 42, Ink.PAPER)
	title.position = Vector2(20, 6)
	root.add_child(title)
	lv_lbl = _label("Lv 1", 22, Color("e8c45a"))
	lv_lbl.position = Vector2(132, 8)
	root.add_child(lv_lbl)
	xp_bar = InkBar.new()
	xp_bar.position = Vector2(132, 44)
	xp_bar.size = Vector2(150, 10)
	xp_bar.back = Color(Ink.PAPER, 0.22)
	root.add_child(xp_bar)
	found_lbl = _label("12 discovered", 20, Ink.PAPER)
	found_lbl.position = Vector2(312, 20)
	root.add_child(found_lbl)
	combo_lbl = _label("", 28, Color("e8c45a"))
	combo_lbl.position = Vector2(480, 8)
	combo_lbl.pivot_offset = Vector2(30, 18)
	root.add_child(combo_lbl)
	combo_bar = InkBar.new()
	combo_bar.fill = Color("e8c45a")
	combo_bar.back = Color(Ink.PAPER, 0.22)
	combo_bar.position = Vector2(480, 48)
	combo_bar.size = Vector2(110, 8)
	root.add_child(combo_bar)
	Nav.tabs(root, "forge")

	# the word list is a drawer: closed by default so the board is open; Tab or the button slides it in
	drawer = Control.new()
	drawer.set_anchors_preset(Control.PRESET_FULL_RECT)
	drawer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	drawer.position.x = DRAWER_SHIFT
	root.add_child(drawer)
	var dback := Panel.new()
	dback.position = SIDE_POS + Vector2(-10, -12)
	dback.size = Vector2(SIDE_W + 20, 520)
	dback.add_theme_stylebox_override("panel", Ink.box(Color(Ink.PAPER, 0.9), Color(Ink.INK, 0.45), 14, 0))
	drawer.add_child(dback)
	search = LineEdit.new()
	search.placeholder_text = "Search 字 / pinyin / meaning"
	search.add_theme_font_size_override("font_size", 15)
	search.position = SIDE_POS
	search.size = Vector2(SIDE_W, 34)
	search.add_theme_font_override("font", Ink.font())
	search.text_changed.connect(func(_t): render_inventory())
	drawer.add_child(search)
	var si := 0
	for m in [["new", "New"], ["rarity", "Rarity"], ["az", "A-Z"]]:
		var b := _btn(m[1], SIDE_POS + Vector2(si * 90, 40), Vector2(86, 28), func(): _set_sort(m[0]), 15)
		b.toggle_mode = true
		sort_btns[m[0]] = b
		drawer.add_child(b)
		si += 1
	var li := 0
	for m in [[0, "All"], [1, "1字"], [2, "2字"], [3, "3字"], [4, "4+"]]:
		var b := _btn(m[1], SIDE_POS + Vector2(li * 54, 74), Vector2(50, 26), func(): _set_len(m[0]), 14)
		b.toggle_mode = true
		len_btns[m[0]] = b
		drawer.add_child(b)
		li += 1
	var panel := PanelContainer.new()
	panel.position = SIDE_POS + Vector2(0, 106)
	panel.size = Vector2(SIDE_W, 330)
	panel.add_theme_stylebox_override("panel", Ink.panel(0.7))
	drawer.add_child(panel)
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	panel.add_child(scroll)
	inv_flow = HFlowContainer.new()
	inv_flow.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	inv_flow.add_theme_constant_override("h_separation", 5)
	inv_flow.add_theme_constant_override("v_separation", 5)
	scroll.add_child(inv_flow)
	drawer.add_child(_btn("Clear board", SIDE_POS + Vector2(0, 444), Vector2(130, 30), _clear_board, 15))
	drawer.add_child(_btn("Starters", SIDE_POS + Vector2(138, 444), Vector2(130, 30), _spawn_starters, 15))
	_set_sort("new", false)
	_set_len(0, false)

	words_btn = _btn("字 Words", Vector2(1160, 76), Vector2(112, 36), func(): _toggle_drawer(), 17)
	root.add_child(words_btn)
	ai_lbl = _label("AI: checking...", 15, Color(Ink.PAPER, 0.9))
	ai_lbl.position = Vector2(312, 44)
	ai_lbl.size = Vector2(340, 22)
	ai_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	ai_lbl.mouse_filter = Control.MOUSE_FILTER_STOP
	ai_lbl.tooltip_text = "Click to re-check the AI backend"
	ai_lbl.gui_input.connect(func(e: InputEvent):
		if e is InputEventMouseButton and e.pressed:
			Ai.probe())
	root.add_child(ai_lbl)
	Ai.status_changed.connect(_update_ai)
	_update_ai()

	# toast line
	toast_lbl = _label("", 19, Ink.INK, 8)
	toast_lbl.position = Vector2(16, 562)
	toast_lbl.size = Vector2(1248, 28)
	toast_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	root.add_child(toast_lbl)

	# quest bar
	var qp := PanelContainer.new()
	qp.position = Vector2(16, 596)
	qp.size = Vector2(1248, 112)
	qp.add_theme_stylebox_override("panel", Ink.box(Color(Ink.INK, 0.9), Color(Ink.CINNABAR, 0.8), 12, 10))
	root.add_child(qp)
	qp.resized.connect(func(): qp.position.y = 712.0 - qp.size.y)  # sits on the bottom edge whatever its height
	var qh := HBoxContainer.new()
	qh.add_theme_constant_override("separation", 18)
	qp.add_child(qh)
	var qt := PanelContainer.new()
	qt.custom_minimum_size = Vector2(84, 88)
	qt.add_theme_stylebox_override("panel", Ink.box(Color(Ink.PAPER, 0.95), Ink.CINNABAR, 10, 4))
	qh.add_child(qt)
	q_glyph = _label("?", 48, Ink.INK)
	q_glyph.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	q_glyph.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	qt.add_child(q_glyph)
	var qv := VBoxContainer.new()
	qv.alignment = BoxContainer.ALIGNMENT_CENTER
	qv.add_theme_constant_override("separation", 0)
	qv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	qh.add_child(qv)
	var tag := _label("QUEST", 14, Ink.CINNABAR)
	qv.add_child(tag)
	q_text = _label("", 24, Ink.PAPER)  # one line that ends in "…" when a meaning is long; the tooltip has it all
	q_text.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	q_text.clip_text = true
	q_text.mouse_filter = Control.MOUSE_FILTER_PASS
	q_text.custom_minimum_size = Vector2(200, 0)
	qv.add_child(q_text)
	q_sub = _label("", 16, Color(Ink.PAPER, 0.65))
	q_sub.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	q_sub.clip_text = true
	q_sub.custom_minimum_size = Vector2(200, 0)
	qv.add_child(q_sub)
	q_stars = _label("★★★", 30, Ink.GOLD)
	qh.add_child(q_stars)
	var skip := Button.new()
	skip.text = "Skip"
	skip.custom_minimum_size = Vector2(90, 40)
	skip.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	skip.pressed.connect(func():
		Game.skip_quest()
		render_quest())
	qh.add_child(skip)


func _toggle_drawer() -> void:
	drawer_open = not drawer_open
	create_tween().tween_property(drawer, "position:x", 0.0 if drawer_open else DRAWER_SHIFT, 0.22).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	words_btn.visible = not drawer_open
	if drawer_open:
		render_inventory()


func _update_ai() -> void:
	if ai_lbl == null:
		return
	ai_lbl.text = ("●  " if Ai.online else "○  ") + Ai.label
	ai_lbl.tooltip_text = Ai.status + "\nClick to check again."
	ai_lbl.add_theme_color_override("font_color", Color("8fd18a") if Ai.online else Color("e0a07a"))


func _set_sort(m: String, refresh := true) -> void:
	sort_mode = m
	for k in sort_btns:
		sort_btns[k].set_pressed_no_signal(k == m)
	if refresh:
		render_inventory()


func _set_len(n: int, refresh := true) -> void:
	len_filter = n
	for k in len_btns:
		len_btns[k].set_pressed_no_signal(k == n)
	if refresh:
		render_inventory()


func _open_journey() -> void:
	tut.notify("journey")
	if ResourceLoader.exists("res://scenes/journey.tscn"):
		get_tree().change_scene_to_file("res://scenes/stage.tscn")
	else:
		toast("The Journey is being rebuilt in ink. Soon.", Ink.DIM)


# ================= HUD =================
func toast(text: String, color := Ink.INK) -> void:
	toast_lbl.text = text
	toast_lbl.add_theme_color_override("font_color", color)
	toast_lbl.modulate.a = 1.0
	if toast_tw:
		toast_tw.kill()
	toast_tw = create_tween()
	toast_tw.tween_interval(3.0)
	toast_tw.tween_property(toast_lbl, "modulate:a", 0.0, 0.6)


func update_hud() -> void:
	var lv := int(Game.S.level)
	lv_lbl.text = "Lv %d" % lv
	xp_bar.set_to(float(Game.S.xp) / float(Game.xp_need(lv)))
	found_lbl.text = "%d discovered" % Game.S.discovered.size()
	var cs := Game.combo_state()
	combo_lbl.text = "×%d" % cs.combo if cs.combo > 1 else ""


func render_quest() -> void:
	var q: Variant = Game.current_quest()
	if q == null:
		q_glyph.text = "…"
		q_stars.text = ""
		if Game.S.quest.wait:
			q_text.text = "Every quest of this chapter is done."
			q_sub.text = "Go on the Journey to reach the next chapter and unlock more words."
		else:
			q_text.text = "All quests complete. You are a master of the forge."
			q_sub.text = ""
		return
	q_glyph.text = q.target
	q_glyph.add_theme_font_size_override("font_size", 48 if q.target.length() <= 1 else 34)
	q_text.text = "Forge %s  %s: %s" % [q.target, Game.pinyin(q.target), Quiz.gloss(Game, q.target)]
	q_text.tooltip_text = q_text.text
	q_sub.text = "HSK %d  ·  par %d  ·  moves %d" % [q.hsk, q.par, q.moves]
	var live := 3 if q.moves <= q.par else (2 if q.moves <= ceili(q.par * 1.6) + 1 else 1)
	q_stars.text = "★".repeat(live) + "☆".repeat(3 - live)


# ================= inventory =================
func _matches(w: String, q: String) -> bool:
	if q == "":
		return true
	q = q.strip_edges().to_lower()
	if w.contains(q):
		return true
	if Quiz.strip_tones(Game.pinyin(w)).begins_with(Quiz.strip_tones(q)):
		return true
	return Game.gloss(w).to_lower().contains(q)


func render_inventory() -> void:
	for c in inv_flow.get_children():
		c.queue_free()
	var items: Array = Game.item_order()
	items = items.filter(func(w): return _matches(w, search.text) and (len_filter == 0 or (w.length() >= 4 if len_filter == 4 else w.length() == len_filter)))
	match sort_mode:
		"new": items.reverse()
		"rarity": items.sort_custom(func(a, b): return Game.rarity_index(a) > Game.rarity_index(b) or (Game.rarity_index(a) == Game.rarity_index(b) and Game.S.discovered[a].t > Game.S.discovered[b].t))
		"az": items.sort_custom(func(a, b): return Quiz.strip_tones(Game.pinyin(a)) < Quiz.strip_tones(Game.pinyin(b)))
	for w in items.slice(0, 300):
		var t := Tile.new().setup(w, true, fresh_items.has(w))
		t.pressed.connect(_on_inv_pressed)
		t.right_clicked.connect(_show_card)
		t.tooltip_text = "%s  %s\n%s" % [Game.pinyin(w), "★".repeat(Game.rarity_index(w) + 1), Game.gloss(w)]
		inv_flow.add_child(t)


func _on_inv_pressed(t: Tile, _ev) -> void:
	if busy or drag:
		return
	fresh_items.erase(t.item)
	var mouse := mouse_pos
	var nt := make_tile(t.item, mouse - BOARD_POS - Tile.SIZE / 2.0, false)
	grab = -Tile.SIZE / 2.0
	_begin_drag(nt)


## Right-click or long-press on a tile: the codex card with the stroke order.
func _show_card(t: Tile) -> void:
	if drag and is_instance_valid(drag):  # a long-press also started a drag: put that tile back
		drag.dragging = false
		if drag != t:
			remove_tile(drag)  # the copy pulled out of the word list
		drag = null
	if tut:
		tut.notify("codex")
	codex = Codex.open(self, t.item)


# ================= board =================
## Lights the tiles the tutorial's current step is about; the rest go back to normal.
func _tut_glow() -> void:
	var want: Array = tut.highlight_words() if tut else []
	var pulse := 0.92 + 0.08 * sin(Time.get_ticks_msec() / 220.0)
	for t in tiles:
		var c := Color(1.0, pulse, 0.6) if want.has(t.item) else Color.WHITE
		if t.modulate != c:
			t.modulate = c


func make_tile(item: String, pos: Vector2, pop := true, is_fresh := false) -> Tile:
	var t := Tile.new().setup(item, false, is_fresh)
	t.position = _clamp_pos(pos)
	t.pressed.connect(_on_tile_pressed)
	t.double_clicked.connect(do_split)
	t.right_clicked.connect(_show_card)
	board.add_child(t)
	tiles.append(t)
	if pop:
		t.pop_in()
	hint_lbl.modulate.a = 1.0 if tiles.size() <= 14 else 0.0
	return t


func remove_tile(t: Tile) -> void:
	tiles.erase(t)
	t.vanish()


func _clamp_pos(p: Vector2) -> Vector2:
	return Vector2(clampf(p.x, 6.0, BOARD_SIZE.x - Tile.SIZE.x - 6.0), clampf(p.y, 6.0, BOARD_SIZE.y - Tile.SIZE.y - 40.0))


func center(t: Tile) -> Vector2:
	return BOARD_POS + t.position + Tile.SIZE / 2.0


func _spawn_starters() -> void:
	if busy:
		return
	for t in tiles.duplicate():
		remove_tile(t)
	var c := BOARD_SIZE / 2.0 - Tile.SIZE / 2.0 - Vector2(0, 14)
	var n: int = Game.starters.size()
	for i in n:
		var a := -PI / 2.0 + float(i) / n * TAU
		var t := make_tile(Game.starters[i], c + Vector2(cos(a) * 470.0, sin(a) * 175.0), false)
		t.pop_in(i * 0.05)
		get_tree().create_timer(i * 0.05 + 0.1).timeout.connect(func():
			if is_instance_valid(t):
				fx.burst(center(t), "inksplat", Color(Ink.CINNABAR, 0.9), 6, 140.0, 0.4, 0.04, 100.0)
				Sfx.cue("pickup"))


func _clear_board() -> void:
	if busy:
		return
	for t in tiles.duplicate():
		remove_tile(t)
	Sfx.cue("drop")


func _on_tile_pressed(t: Tile, _ev) -> void:
	if busy or t.busy or drag:
		return
	grab = t.position - (mouse_pos - BOARD_POS)
	_begin_drag(t)


func _begin_drag(t: Tile) -> void:
	drag = t
	t.dragging = true
	_drag_prev = t.position
	board.move_child(t, board.get_child_count() - 1)
	Sfx.cue("pickup")


func _input(ev: InputEvent) -> void:
	if ev is InputEventMouseMotion or ev is InputEventMouseButton:
		mouse_pos = ev.position
	if ev is InputEventKey and ev.pressed and not ev.echo and ev.keycode == KEY_TAB and not search.has_focus():
		_toggle_drawer()
		get_viewport().set_input_as_handled()
	if drag and ev is InputEventMouseButton and ev.button_index == MOUSE_BUTTON_LEFT and not ev.pressed:
		_drop()


func _process(dt: float) -> void:
	_tut_glow()
	var cs := Game.combo_state()
	combo_bar.set_to(cs.frac, false)
	combo_bar.visible = cs.combo > 1
	if cs.combo <= 1 and combo_lbl.text != "":
		combo_lbl.text = ""
	if drag and is_instance_valid(drag):
		var want := _clamp_pos(mouse_pos - BOARD_POS + grab)
		var np := drag.position.lerp(want, 1.0 - exp(-32.0 * dt))
		drag.vel = drag.vel.lerp((np - _drag_prev) / maxf(dt, 0.001), 1.0 - exp(-14.0 * dt))
		drag.position = np
		_drag_prev = np
		var tg := _find_target(drag)
		for o in tiles:
			o.hl = o == tg


func _find_target(t: Tile) -> Tile:
	var best: Tile
	var bd := 64.0
	for o in tiles:
		if o == t or o.busy:
			continue
		var d := (o.position - t.position).length()
		if d < bd:
			bd = d
			best = o
	return best


func _drop() -> void:
	var t := drag
	drag = null
	for o in tiles:
		o.hl = false
	if not is_instance_valid(t):
		return
	t.dragging = false
	t.vel = Vector2.ZERO
	var mouse := mouse_pos
	if drawer_open and mouse.x > SIDE_POS.x - 4.0 and mouse.y > SIDE_POS.y:  # dropped back on the list: put it away
		remove_tile(t)
		Sfx.cue("drop")
		return
	var target := _find_target(t)
	if target != null and not busy:
		await do_fuse(t, target)
	else:
		Sfx.cue("drop")
		var tw := create_tween()
		tw.tween_property(t.body, "scale", Vector2(1.12, 0.88), 0.07)
		tw.tween_property(t.body, "scale", Vector2.ONE, 0.16).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


# ================= fusion =================
func do_fuse(a: Tile, b: Tile) -> void:
	busy = true
	a.busy = true
	b.busy = true
	a.forging = true
	b.forging = true
	var mid := b.position
	var ctr := center(b)
	create_tween().tween_property(a, "position", mid + Vector2(16, 0), 0.2).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	fx.burst(ctr, "flame", Color(1, 0.75, 0.4, 0.85), 14, 160.0, 0.5, 0.05, -140.0, 360.0)
	fx.ring(ctr, 150.0, Color(Ink.GOLD, 0.8))
	Sfx.cue("charge")
	var asking := Game.needs_ai(a.item, b.item) and Ai.online
	if asking:
		toast("No recipe on record. Asking the AI to forge %s + %s..." % [a.item, b.item], Ink.BLUE)
	var t0 := Time.get_ticks_msec()
	var done := [false]
	var charge := func():  # keep the forge glowing while the model thinks
		while not done[0] and is_inside_tree():
			fx.burst(ctr, "flame", Color(1, 0.8, 0.5, 0.8), 8, 140.0, 0.5, 0.045, -120.0, 360.0)
			fx.ring(ctr, 110.0, Color(Ink.BLUE, 0.7))
			await get_tree().create_timer(0.55).timeout
	if asking:
		charge.call()
	var res: Dictionary = await Game.fuse_ai(a.item, b.item)
	done[0] = true
	var left := 0.42 - (Time.get_ticks_msec() - t0) / 1000.0
	if left > 0.0:
		await get_tree().create_timer(left).timeout
	a.forging = false
	b.forging = false
	if res.kind == "fizzle":
		a.busy = false
		b.busy = false
		busy = false
		fx.burst(ctr, "inksplat", Color(0.55, 0.55, 0.55, 0.7), 8, 170.0, 0.55, 0.06, 220.0)
		fx.shake(5.0)
		Sfx.cue("fizzle")
		a.shake_it()
		b.shake_it()
		create_tween().tween_property(a, "position", _clamp_pos(mid + Vector2(-56, 0)), 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		create_tween().tween_property(b, "position", _clamp_pos(mid + Vector2(56, 0)), 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		var why := "%s + %s make nothing that fits. Try another pair." % [a.item, b.item]
		match res.reason:
			"highhsk":
				why = "That word is HSK %d, and the forge reaches HSK %d at your level." % [res.level, res.cap]
			"offline":
				why = "No recipe for this pair, and no AI is connected."
			"not_a_word":
				why = "The AI invented a fake word, and the guardrail rejected it."
			"implausible":
				why = "The AI's word had no clear link to %s or %s, so the forge held back." % [a.item, b.item]
			"timeout", "network":
				why = "The AI didn't answer in time. Try again."
		toast(why, Ink.CINNABAR)
		update_hud()
		return
	remove_tile(a)
	remove_tile(b)
	var tier := Game.rarity_index(res.item)
	var color: Color = Ink.TYPE_COLOR.get(res.type, Ink.CINNABAR)
	if res.kind == "known":
		make_tile(res.item, mid)
		fx.burst(ctr, "inksplat", color, 12, 260.0, 0.6, 0.07, 400.0)
		fx.ring(ctr, 180.0, color)
		Sfx.cue("known")
		toast("Already known: %s%s" % [res.item, ("   ·   pair secrets %d/%d" % [res.found, res.secrets]) if res.secrets > 1 else ""], Ink.DIM)
		busy = false
		update_hud()
		return
	if res.kind == "route":
		var rt := make_tile(res.item, mid)
		rt.flash(0.6)
		fx.ring(ctr, 240.0, color)
		fx.burst(ctr, "inksplat", color, 18, 320.0, 0.7, 0.08, 500.0)
		fx.pop_text(ctr + Vector2(0, -60), "+%d XP" % res.xp, Ink.GOLD, 34)
		fx.pop_text(ctr + Vector2(0, -100), "NEW PATH", color, 26)
		Sfx.cue("route")
		toast("New path to %s: %s + %s  ·  %d ways to make it" % [res.item, res.a, res.b, res.paths], Ink.BLUE)
		busy = false
		update_hud()
		render_inventory()
		_after(res)
		return
	# new discovery
	fx.screen_flash(0.2 + tier * 0.08, 0.3)
	fx.ring(ctr, 300.0 + tier * 70.0, color)
	get_tree().create_timer(0.08).timeout.connect(func(): fx.ring(ctr, 200.0, Color.WHITE))
	fx.burst(ctr, "inksplat", color, 26 + tier * 10, 520.0 + tier * 60.0, 0.9, 0.09, 520.0)
	fx.burst(ctr, "flame", Color(1, 0.8, 0.5, 0.9), 12 + tier * 4, 300.0, 0.7, 0.05, -60.0, 360.0)
	if tier >= 3:
		fx.speedlines(0.6, 0.6)
	fx.shake(9.0 + tier * 4.0)
	Sfx.cue("fuse")
	var nt := make_tile(res.item, mid, true, true)
	nt.flash(0.5)
	fx.pop_text(ctr + Vector2(0, -60), "+%d XP" % res.xp, Ink.GOLD, 40)
	if res.combo > 1:
		get_tree().create_timer(0.12).timeout.connect(func(): fx.pop_text(ctr + Vector2(0, -105), "COMBO ×%d" % res.combo, Ink.CINNABAR, 28 + res.combo * 2))
		combo_lbl.scale = Vector2(1.7, 1.7)
		create_tween().tween_property(combo_lbl, "scale", Vector2.ONE, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	fresh_items[res.item] = true
	watermark.text = res.item.substr(0, 1)
	render_inventory()
	update_hud()
	if res.secrets > 1 and res.found < res.secrets:
		toast("This pair hides %d more secret%s. Fuse it again!" % [res.secrets - res.found, "s" if res.secrets - res.found > 1 else ""], Ink.GOLD)
	var big: bool = tier >= 1 or res.quest != null or Game.S.discovered.size() <= Game.starters.size() + 5
	if big:
		await show_reveal(res)
	busy = false
	_after(res)


func _after(res: Dictionary) -> void:
	if res.has("combo") and res.get("item", "") == "明":
		tut.notify("fuse")
	if res.get("levelUp", false):
		fx.stamp("升级", "LEVEL UP  ·  Lv %d" % int(Game.S.level), Ink.GOLD, 0.8, 190)
		Sfx.cue("levelup")
	if res.get("quest") != null:
		var q: Dictionary = res.quest
		fx.stamp("完成", "QUEST COMPLETE  %s  %s   +%d XP" % [q.target, "★".repeat(q.stars), q.bonus + q.daily], Ink.CINNABAR, 1.0, 170)
		Sfx.cue("quest")
		render_quest()
	update_hud()


# ================= split =================
func do_split(t: Tile) -> void:
	if busy or t.busy:
		return
	var res := Game.split(t.item)
	if t.item == "明" and res.kind != "unsplittable":
		tut.notify("split")
	var ctr := center(t)
	if res.kind == "unsplittable":
		t.shake_it()
		Sfx.cue("fizzle")
		toast("%s is a root form (独体字). It can't be split further." % t.item, Ink.DIM)
		return
	Sfx.cue("split")
	fx.shake(5.0)
	fx.ring(ctr, 240.0, Ink.BLUE)
	fx.burst(ctr, "iceshard", Color(0.85, 0.92, 1, 0.9), 14, 420.0, 0.6, 0.06, 500.0)
	var pos := t.position
	remove_tile(t)
	var n: int = res.parts.size()
	var news := 0
	for i in n:
		var p: Dictionary = res.parts[i]
		var off := (i - (n - 1) / 2.0) * 96.0
		var nt := make_tile(p.item, pos, true, p.isNew)
		create_tween().tween_property(nt, "position", _clamp_pos(pos + Vector2(off, (i % 2) * 30.0 if n > 2 else 0.0)), 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		if p.isNew:
			news += 1
			fresh_items[p.item] = true
			fx.pop_text(ctr + Vector2(off, -50), "+%d XP" % p.xp, Ink.BLUE, 28)
			_after(p)
	if news > 0:
		toast("拆 Split %s → %s  ·  %d new!" % [res.item, " + ".join(res.parts.map(func(p): return p.item)), news], Ink.GOLD)
	render_inventory()
	update_hud()


# ================= reveal =================
func show_reveal(res: Dictionary) -> void:
	var rar := Game.rarity_index(res.item)
	var rc: Color = Tile.RARITY_COLOR[rar]
	reveal_closed = false
	tut.get_parent().visible = false  # the guide card sits on a higher layer and would cover the reveal
	reveal_root = Control.new()
	reveal_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	reveal_root.theme = Ink.make_theme()
	reveal_root.mouse_filter = Control.MOUSE_FILTER_STOP
	over.add_child(reveal_root)
	var dim := ColorRect.new()
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.color = Color(0.05, 0.03, 0.02, 0.0)
	dim.mouse_filter = Control.MOUSE_FILTER_IGNORE  # clicks must reach reveal_root to dismiss the card
	reveal_root.add_child(dim)
	var card := PanelContainer.new()
	card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	card.custom_minimum_size = Vector2(560, 0)
	card.add_theme_stylebox_override("panel", Ink.box(Color(Ink.PAPER, 0.98), rc, 18, 24))
	reveal_root.add_child(card)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 4)
	card.add_child(v)
	var rl := _label("%s%s" % ["AI  ·  " if res.get("ai", false) else "", RARITY_NAME[rar]], 18, rc)
	rl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(rl)
	var g := _label(res.item, 150 if res.item.length() <= 1 else (96 if res.item.length() == 2 else 70), Ink.INK)
	g.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	g.pivot_offset = Vector2(280, 90)
	v.add_child(g)
	var py := _label(Game.pinyin(res.item), 30, Ink.CINNABAR)
	py.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(py)
	var mean := _label(Game.gloss(res.item), 22, Ink.INK)
	mean.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	mean.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	mean.custom_minimum_size = Vector2(500, 0)
	v.add_child(mean)
	var ex := ""
	for e in Game.examples:
		if e[0].contains(res.item):
			ex = "%s   %s" % [e[0], e[1]]
			break
	if ex != "":
		var el := _label(ex, 17, Ink.DIM)
		el.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		el.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		el.custom_minimum_size = Vector2(500, 0)
		v.add_child(el)
	var link := _label("%s %s  ·  %s + %s" % [LINK_ZH.get(res.type, ""), res.type, res.a, res.b], 19, Ink.TYPE_COLOR.get(res.type, Ink.CINNABAR))
	link.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(link)
	var why := _label(res.why, 16, Ink.DIM)
	why.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	why.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	why.custom_minimum_size = Vector2(500, 0)
	v.add_child(why)
	var sb := Button.new()
	sb.text = "笔顺  Strokes & meaning"
	sb.add_theme_font_size_override("font_size", 17)
	sb.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	sb.pressed.connect(func():
		reveal_closed = true
		codex = Codex.open(self, res.item))
	v.add_child(sb)
	card.reset_size()
	card.position = Vector2(640, 360) - card.size / 2.0
	card.pivot_offset = card.size / 2.0
	card.scale = Vector2(0.6, 0.6)
	card.modulate.a = 0.0
	# the red "new" seal
	var seal := PanelContainer.new()
	seal.mouse_filter = Control.MOUSE_FILTER_IGNORE
	seal.add_theme_stylebox_override("panel", Ink.box(Ink.CINNABAR, Color.TRANSPARENT, 6, 8))
	seal.add_child(_label("新", 40, Ink.PAPER))
	reveal_root.add_child(seal)
	seal.position = card.position + Vector2(card.size.x - 80, 14)
	seal.pivot_offset = Vector2(36, 36)
	seal.scale = Vector2(3.0, 3.0)
	seal.modulate.a = 0.0
	var tw := create_tween().set_parallel(true)
	tw.tween_property(dim, "color:a", 0.55, 0.2)
	tw.tween_property(card, "scale", Vector2.ONE, 0.28).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(card, "modulate:a", 1.0, 0.18)
	Sfx.cue("reveal")
	g.scale = Vector2(1.7, 1.7)
	create_tween().tween_property(g, "scale", Vector2.ONE, 0.45).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT).set_delay(0.12)
	fx.burst(Vector2(640, 280), "inksplat", rc, 18, 420.0, 0.8, 0.08, 300.0)
	var st := create_tween()
	st.tween_interval(0.7)
	st.tween_callback(func():
		seal.modulate.a = 1.0
		fx.shake(8.0)
		Sfx.cue("stamp"))
	st.tween_property(seal, "scale", Vector2.ONE, 0.16).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_IN)
	reveal_root.gui_input.connect(func(e: InputEvent):
		if e is InputEventMouseButton and e.pressed:
			reveal_closed = true)
	var t0 := Time.get_ticks_msec()
	while not reveal_closed and Time.get_ticks_msec() - t0 < int(REVEAL_SEC * 1000):
		await get_tree().process_frame
	var out := create_tween().set_parallel(true)
	out.tween_property(reveal_root, "modulate:a", 0.0, 0.22)
	await out.finished
	reveal_root.queue_free()
	tut.get_parent().visible = true
