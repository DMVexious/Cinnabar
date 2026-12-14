extends Node
## The Journey map: the generated ink-wash world map with a pin per location. Pick a place to walk its scene.

const MAP_POS := Vector2(262, 70)
const MAP_W := 1000.0
const MAP_SRC := Vector2(1536, 1024)

var hud: CanvasLayer
var over: CanvasLayer
var fx: DuelFX
var cam: Camera2D
var world: Node2D
var toast_lbl: Label
var toast_tw: Tween
var pins := {}


func _ready() -> void:
	Game.demo = false
	world = Node2D.new()
	add_child(world)
	cam = Camera2D.new()
	add_child(cam)
	cam.make_current()
	hud = CanvasLayer.new()
	hud.layer = 10
	add_child(hud)
	over = CanvasLayer.new()
	over.layer = 30
	add_child(over)
	fx = DuelFX.new()
	add_child(fx)
	fx.setup(world, over, cam)

	var paper := ColorRect.new()
	paper.color = Ink.PAPER
	paper.size = Vector2(1400, 800)
	paper.position = Vector2(-60, -40)
	paper.z_index = -40
	world.add_child(paper)
	var map := Sprite2D.new()
	map.texture = Game._tex("res://art/maps/world.webp")
	map.centered = false
	map.position = MAP_POS
	map.scale = Vector2.ONE * (MAP_W / MAP_SRC.x)
	map.z_index = -30
	world.add_child(map)
	var frame := Control.new()
	frame.position = MAP_POS - Vector2(4, 4)
	frame.size = Vector2(MAP_W + 8, MAP_SRC.y * MAP_W / MAP_SRC.x + 8)
	frame.z_index = -29
	frame.mouse_filter = Control.MOUSE_FILTER_IGNORE
	frame.draw.connect(func(): frame.draw_rect(Rect2(Vector2.ZERO, frame.size), Color(Ink.INK, 0.8), false, 4.0))
	world.add_child(frame)

	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = Ink.make_theme()
	hud.add_child(root)
	var bar := Panel.new()
	bar.size = Vector2(1280, 56)
	bar.add_theme_stylebox_override("panel", Ink.box(Color(Ink.INK, 0.9), Color.TRANSPARENT, 0, 0))
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(bar)
	var title := _label("旅  The Journey", 30, Ink.PAPER)
	title.position = Vector2(20, 8)
	root.add_child(title)
	Nav.tabs(root, "journey")
	_build_panel(root)
	for id in Story.LOCATIONS:
		_add_pin(root, id)
	toast_lbl = _label("", 20, Ink.INK, 9)
	toast_lbl.position = Vector2(262, 690)
	toast_lbl.size = Vector2(1000, 28)
	toast_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_lbl.modulate.a = 0.0
	root.add_child(toast_lbl)
	fx.fade_black(1.0, 0.0, 0.5)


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


func _build_panel(root: Control) -> void:
	var p := Panel.new()
	p.position = Vector2(12, 66)
	p.size = Vector2(242, 640)
	p.add_theme_stylebox_override("panel", Ink.panel(0.92))
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(p)
	var c := Story.chapter(Game)
	var head := _label("Prologue" if Story.chapter_n(Game) == 0 else (c.zh if not c.is_empty() else "终"), 30, Ink.CINNABAR)
	head.position = Vector2(26, 76)
	root.add_child(head)
	var sub := _label("Talk to A-Fu to begin" if Story.chapter_n(Game) == 0 else (c.title if not c.is_empty() else "The story is complete"), 18, Ink.INK)
	sub.position = Vector2(26, 118)
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART  # wrap first: a one-line label refuses to be narrower than its text
	sub.size = Vector2(214, 50)
	sub.clip_text = true  # a long chapter title stays in its two lines
	sub.max_lines_visible = 2
	root.add_child(sub)
	if not c.is_empty():
		var have: int = Game.hsk_owned(int(c.hsk))
		var goal := _label("HSK %d words  %d / %d" % [c.hsk, have, c.goal], 15, Ink.DIM)
		goal.position = Vector2(26, 176)
		root.add_child(goal)
		var b := InkBar.new()
		b.position = Vector2(26, 202)
		b.size = Vector2(212, 12)
		b.back = Color(Ink.INK, 0.2)
		b.set_to(float(have) / float(c.goal), false)
		root.add_child(b)
	var ot := _label("NEXT", 14, Ink.CINNABAR)
	ot.position = Vector2(26, 240)
	root.add_child(ot)
	var lines := Story.objectives(Game)
	var ol := _label("\n\n".join(lines.slice(0, 5)) if not lines.is_empty() else "Nothing pressing.\nExplore, or forge new words.", 15, Ink.INK)
	ol.position = Vector2(26, 262)
	ol.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	ol.size = Vector2(214, 420)
	ol.clip_text = true  # many quests at once: the list is cut at the panel, never drawn past it
	root.add_child(ol)
	ol.max_lines_visible = int(420.0 / ol.get_line_height())
	ol.size = Vector2(214, 420)


func _add_pin(root: Control, id: String) -> void:
	var info: Dictionary = Story.LOCATIONS[id]
	var open := Story.unlocked(Game, id)
	var hot := open and Story.hot(Game, id)
	var here: bool = Game.S.adv.get("loc", "village") == id
	var pos: Vector2 = MAP_POS + info.map * (MAP_W / MAP_SRC.x)
	var b := Button.new()
	b.text = ("%s  %s" % [info.zh, info.en]) if open else ("锁 %s" % info.zh)
	b.size = Vector2(176 if open else 100, 40)
	b.position = pos - Vector2(b.size.x / 2.0, 50)
	b.position.x = minf(b.position.x, 1280.0 - b.size.x - 50.0)  # pins near the right edge (and their ! badge) stay on screen
	b.add_theme_font_size_override("font_size", 17)
	var base := Color(Ink.PAPER, 0.96) if open else Color(Ink.PAPER, 0.7)
	for st in ["normal", "hover", "pressed", "disabled"]:
		var col := base if st != "hover" else Color.WHITE
		b.add_theme_stylebox_override(st, Ink.box(col, Ink.CINNABAR if hot else (Ink.INK if open else Color(Ink.DIM, 0.6)), 20, 6))
	b.add_theme_color_override("font_color", Ink.INK if open else Ink.DIM)
	b.pressed.connect(func(): _travel(id))
	root.add_child(b)
	pins[id] = b
	# a stem so the pin points at the place
	var dot := Control.new()
	dot.position = pos - Vector2(7, 8)
	dot.size = Vector2(14, 14)
	dot.mouse_filter = Control.MOUSE_FILTER_IGNORE
	dot.draw.connect(func(): dot.draw_circle(Vector2(7, 7), 7.0, Ink.CINNABAR if open else Ink.DIM); dot.draw_circle(Vector2(7, 7), 3.0, Ink.PAPER))
	root.add_child(dot)
	if hot:
		var mk := _label("！", 26, Ink.PAPER)
		mk.add_theme_stylebox_override("normal", Ink.box(Ink.CINNABAR, Ink.PAPER, 18, 4))
		mk.size = Vector2(38, 38)
		mk.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		mk.position = b.position + Vector2(b.size.x - 14, -26)
		mk.mouse_filter = Control.MOUSE_FILTER_IGNORE
		root.add_child(mk)
		var tw := create_tween().set_loops()
		tw.tween_property(mk, "position:y", mk.position.y - 6.0, 0.5).set_trans(Tween.TRANS_SINE)
		tw.tween_property(mk, "position:y", mk.position.y, 0.5).set_trans(Tween.TRANS_SINE)
	if here:
		var you := TextureRect.new()
		you.texture = Game._tex("res://art/fighters/hero1_idle.webp")
		you.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		you.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		you.size = Vector2(46, 84)
		you.position = pos + Vector2(-23, 4)
		you.mouse_filter = Control.MOUSE_FILTER_IGNORE
		root.add_child(you)


func _travel(id: String) -> void:
	if not Story.unlocked(Game, id):
		var why: String = {"forest": "Finish the keeper's quest to open the forest.", "volcano": "Finish the mountain guard's quest to open the volcano.",
			"academy": "Reaches chapter 4.", "temple": "Reaches chapter 5.", "market": "Reaches chapter 6.", "city": "Reaches chapter 7.",
			"shrine": "Reaches chapter 8.", "forgehall": "Reaches chapter 9."}.get(id, "Not yet.")
		toast("%s is closed.  %s" % [Story.LOCATIONS[id].zh, why], Ink.CINNABAR)
		return
	Game.S.adv.loc = id
	Game.S.adv.zone = ""  # arrive at the zone's own entrance
	Game.save()
	fx.fade_black(0.0, 1.0, 0.35)
	await get_tree().create_timer(0.4).timeout
	get_tree().change_scene_to_file("res://scenes/stage.tscn")


func toast(text: String, color := Ink.INK) -> void:
	toast_lbl.text = text
	toast_lbl.add_theme_color_override("font_color", color)
	toast_lbl.modulate.a = 1.0
	if toast_tw:
		toast_tw.kill()
	toast_tw = create_tween()
	toast_tw.tween_interval(3.0)
	toast_tw.tween_property(toast_lbl, "modulate:a", 0.0, 0.6)
