extends Node
## A story location: a painted ink scene where the hero walks (A/D, arrows, or click) and the villagers stand.
## Talk to them for quests; cutscenes and duels play on top. Rules live in Story / Game; this is presentation.

const BG_W := 1920.0  # the painted scene (1280 px) shown at 1.5x so the street is wide enough for a crowd
const VIEW_W := 1280.0
const BG_Y := -470.0
const BG_SCALE := 1.5
const GROUND_Y := 658.0
const FIG_H := 312.0
const TALK_RANGE := 125.0
const SPEED := 340.0

var loc := "village"
var world: Node2D
var bg: Sprite2D
var hero: Sprite2D
var cam: Camera2D
var hud: CanvasLayer
var over: CanvasLayer
var fx: DuelFX
var actors: Array = []  # {data, node, tag, mark, x}
var hx := 180.0
var scroll := 0.0
var walk_t := 0.0
var target_x := -1.0
var target_actor: Dictionary = {}
var near: Dictionary = {}
var talking := false
var busy := false
var edge_hold := 0.0
var tex_idle: Texture2D
var tex_walk: Array[Texture2D] = []

# hud
var loc_lbl: Label
var chap_lbl: Label
var chap_bar: InkBar
var obj_lbl: Label
var prompt_lbl: Label
var hint_lbl: Label
var obj_panel: Panel
var dim: ColorRect
var toast_lbl: Label
var toast_tw: Tween
# dialogue
var dlg: Control
var portrait: TextureRect
var name_lbl: Label
var zh_lbl: Label
var en_lbl: Label
var opts_box: VBoxContainer
var typing := false
var type_tw: Tween
signal picked(i)
signal advance_pressed


func _ready() -> void:
	Game.demo = false
	loc = Game.S.adv.get("loc", "village")
	if not Story.unlocked(Game, loc):
		loc = "village"
	Game.S.adv.loc = loc
	_build_world()
	_build_hud()
	_build_dialogue()
	render_hud()
	_arrive()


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
	over.layer = 30
	add_child(over)
	fx = DuelFX.new()
	add_child(fx)
	fx.setup(world, over, cam)

	var info: Dictionary = Story.LOCATIONS[loc]
	bg = Sprite2D.new()
	bg.texture = Game.scene_bg(info.bg)
	bg.centered = false
	bg.position = Vector2(0, BG_Y)
	bg.scale = Vector2.ONE * BG_SCALE
	bg.z_index = -20
	world.add_child(bg)
	var amb_map: Dictionary = load("res://scripts/duel.gd").AMBIENT
	var amb_key: String = {"village": "market", "forest": "forest", "volcano": "volcano", "academy": "forest", "temple": "temple", "market": "market", "city": "river", "shrine": "snow", "forgehall": "volcano"}[loc]
	var amb: Dictionary = amb_map.get(amb_key, {})
	if not amb.is_empty() and fx.tex(amb.tex):
		var p := CPUParticles2D.new()
		p.texture = fx.tex(amb.tex)
		p.position = Vector2(BG_W / 2.0, 760 if amb.up else -30)
		p.z_index = 20
		p.amount = 30
		p.lifetime = 8.0
		p.preprocess = 8.0
		p.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
		p.emission_rect_extents = Vector2(BG_W / 2.0, 8)
		p.direction = Vector2.UP if amb.up else Vector2.DOWN
		p.spread = 20.0
		p.initial_velocity_min = 22.0
		p.initial_velocity_max = 70.0
		p.gravity = Vector2.ZERO
		p.scale_amount_min = amb.scale * 0.6
		p.scale_amount_max = amb.scale
		p.angular_velocity_min = -50.0
		p.angular_velocity_max = 50.0
		p.color = amb.color
		world.add_child(p)

	var list := Story.npcs_at(Game, loc)
	var n := list.size()
	for i in n:
		var x: float = 250.0 + (BG_W - 500.0) * (float(i) / maxf(n - 1, 1)) if n > 1 else BG_W * 0.6
		_add_actor(list[i], x, i % 2 == 1)

	tex_idle = Game._tex("res://art/fighters/hero1_idle.webp")
	for w in ["walk1", "walk2"]:
		tex_walk.append(Game._tex("res://art/fighters/hero1_%s.webp" % w))
	hero = Sprite2D.new()
	hero.texture = tex_idle
	hero.centered = false
	hero.z_index = 30
	hero.material = ShaderMaterial.new()
	(hero.material as ShaderMaterial).shader = load("res://shaders/ink_fx.gdshader")
	world.add_child(hero)
	_place_sprite(hero, tex_idle, hx, GROUND_Y, 1.0)


## Feet at (x, y); height FIG_H * k. The sprite's origin is its top-left, so offset it.
func _place_sprite(s: Sprite2D, tex: Texture2D, x: float, y: float, k: float) -> void:
	var sc := FIG_H * k / float(tex.get_height())
	s.texture = tex
	s.scale = Vector2(sc, sc)
	s.position = Vector2(x - tex.get_width() * sc / 2.0, y - tex.get_height() * sc)


func _add_actor(data: Dictionary, x: float, back: bool) -> void:
	var tex := Game._tex("res://art/npcs/%s.webp" % data.id)
	if tex == null:
		return
	var k := 0.93 if back else 1.0
	var y := GROUND_Y - (16.0 if back else 0.0)
	var sp := Sprite2D.new()
	sp.centered = false
	sp.z_index = int(y)
	sp.material = ShaderMaterial.new()
	(sp.material as ShaderMaterial).shader = load("res://shaders/ink_fx.gdshader")
	world.add_child(sp)
	_place_sprite(sp, tex, x, y, k)
	var sh := _shadow(x, y)
	world.add_child(sh)
	var tag := Label.new()
	tag.text = data.name
	tag.add_theme_font_override("font", Ink.font())
	tag.add_theme_font_size_override("font_size", 20)
	tag.add_theme_color_override("font_color", Ink.PAPER)
	tag.add_theme_color_override("font_outline_color", Color(Ink.INK, 0.95))
	tag.add_theme_constant_override("outline_size", 7)
	tag.size = Vector2(160, 28)
	tag.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tag.position = Vector2(x - 80, y - FIG_H * k - 30)
	tag.z_index = 90
	world.add_child(tag)
	var mark := Label.new()
	mark.add_theme_font_override("font", Ink.font())
	mark.add_theme_font_size_override("font_size", 30)
	mark.add_theme_color_override("font_color", Ink.PAPER)
	mark.add_theme_stylebox_override("normal", Ink.box(Ink.CINNABAR, Ink.PAPER, 20, 6))
	mark.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	mark.size = Vector2(46, 46)
	mark.position = Vector2(x - 23, y - FIG_H * k - 82)
	mark.z_index = 90
	mark.visible = false
	world.add_child(mark)
	actors.append({"data": data, "node": sp, "tag": tag, "mark": mark, "x": x, "k": k, "y": y, "tex": tex})


func _shadow(x: float, y: float) -> Sprite2D:
	var g := GradientTexture2D.new()
	g.fill = GradientTexture2D.FILL_RADIAL
	g.fill_from = Vector2(0.5, 0.5)
	g.fill_to = Vector2(1.0, 0.5)
	g.width = 128
	g.height = 128
	g.gradient = Gradient.new()
	g.gradient.set_color(0, Color(Ink.INK, 0.55))
	g.gradient.set_color(1, Color(Ink.INK, 0.0))
	var sp := Sprite2D.new()
	sp.texture = g
	sp.position = Vector2(x, y - 4)
	sp.scale = Vector2(1.5, 0.3)
	sp.z_index = int(y) - 2
	return sp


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


func _build_hud() -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = Ink.make_theme()
	hud.add_child(root)
	var bar := Panel.new()
	bar.size = Vector2(1280, 56)
	bar.add_theme_stylebox_override("panel", Ink.box(Color(Ink.INK, 0.88), Color.TRANSPARENT, 0, 0))
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(bar)
	var info: Dictionary = Story.LOCATIONS[loc]
	loc_lbl = _label("%s  %s" % [info.zh, info.en], 28, Ink.PAPER)
	loc_lbl.position = Vector2(20, 8)
	root.add_child(loc_lbl)
	chap_lbl = _label("", 16, Color(Ink.PAPER, 0.8))
	chap_lbl.position = Vector2(330, 6)
	root.add_child(chap_lbl)
	chap_bar = InkBar.new()
	chap_bar.position = Vector2(330, 34)
	chap_bar.size = Vector2(240, 10)
	chap_bar.back = Color(Ink.PAPER, 0.22)
	root.add_child(chap_bar)
	Nav.tabs(root, "journey")
	var map := Button.new()
	map.text = "地图 Map  (M)"
	map.position = Vector2(1090, 66)
	map.size = Vector2(176, 36)
	map.pressed.connect(func(): get_tree().change_scene_to_file("res://scenes/journey.tscn"))
	root.add_child(map)
	var op := Panel.new()
	obj_panel = op
	op.position = Vector2(14, 66)
	op.size = Vector2(360, 118)
	op.add_theme_stylebox_override("panel", Ink.box(Color(Ink.PAPER, 0.82), Color(Ink.INK, 0.4), 10, 8))
	op.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(op)
	obj_lbl = _label("", 15, Ink.INK)
	obj_lbl.position = Vector2(24, 72)
	obj_lbl.size = Vector2(340, 106)
	obj_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	root.add_child(obj_lbl)
	prompt_lbl = _label("", 24, Ink.PAPER, 9)
	prompt_lbl.position = Vector2(340, 676)
	prompt_lbl.size = Vector2(600, 36)
	prompt_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	root.add_child(prompt_lbl)
	toast_lbl = _label("", 20, Ink.INK, 9)
	toast_lbl.size = Vector2(1080, 30)
	toast_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_lbl.modulate.a = 0.0
	toast_lbl.position = Vector2(100, 590)
	root.add_child(toast_lbl)
	hint_lbl = _label("A / D or ← → to walk  ·  Shift to run  ·  click to walk  ·  E to talk", 15, Ink.PAPER, 6)
	hint_lbl.position = Vector2(240, 692)
	hint_lbl.size = Vector2(800, 22)
	hint_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint_lbl.modulate.a = 0.9
	root.add_child(hint_lbl)


func _build_dialogue() -> void:
	dlg = Control.new()
	dlg.set_anchors_preset(Control.PRESET_FULL_RECT)
	dlg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	dlg.theme = Ink.make_theme()
	dlg.visible = false
	hud.add_child(dlg)
	dim = ColorRect.new()
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.color = Color(0.05, 0.03, 0.02, 0.38)
	dim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	dlg.add_child(dim)
	var panel := Panel.new()
	panel.position = Vector2(30, 466)
	panel.size = Vector2(1220, 240)
	panel.add_theme_stylebox_override("panel", Ink.panel(0.94))
	panel.mouse_filter = Control.MOUSE_FILTER_STOP
	panel.gui_input.connect(func(e: InputEvent):
		if e is InputEventMouseButton and e.pressed and typing:
			_finish_typing())
	dlg.add_child(panel)
	portrait = TextureRect.new()
	portrait.position = Vector2(46, 100)
	portrait.size = Vector2(320, 366)
	portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	portrait.mouse_filter = Control.MOUSE_FILTER_IGNORE
	dlg.add_child(portrait)
	dlg.move_child(portrait, 0)
	var stack := VBoxContainer.new()
	stack.position = Vector2(390, 478)
	stack.size = Vector2(590, 214)
	stack.add_theme_constant_override("separation", 6)
	dlg.add_child(stack)
	name_lbl = _label("", 22, Ink.CINNABAR)
	stack.add_child(name_lbl)
	zh_lbl = _label("", 32, Ink.INK)
	zh_lbl.autowrap_mode = TextServer.AUTOWRAP_ARBITRARY
	zh_lbl.custom_minimum_size = Vector2(580, 0)
	stack.add_child(zh_lbl)
	en_lbl = _label("", 18, Ink.DIM)
	en_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	en_lbl.custom_minimum_size = Vector2(580, 0)
	stack.add_child(en_lbl)
	var sc := ScrollContainer.new()
	sc.position = Vector2(1000, 476)
	sc.size = Vector2(236, 222)
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	dlg.add_child(sc)
	opts_box = VBoxContainer.new()
	opts_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	opts_box.add_theme_constant_override("separation", 6)
	sc.add_child(opts_box)


# ================= rendering =================
func toast(text: String, color := Ink.INK) -> void:
	toast_lbl.text = text
	toast_lbl.add_theme_color_override("font_color", color)
	toast_lbl.modulate.a = 1.0
	if toast_tw:
		toast_tw.kill()
	toast_tw = create_tween()
	toast_tw.tween_interval(3.2)
	toast_tw.tween_property(toast_lbl, "modulate:a", 0.0, 0.6)


func render_hud() -> void:
	var c := Story.chapter(Game)
	if c.is_empty():
		chap_lbl.text = "Prologue  ·  talk to A-Fu in the village" if Story.chapter_n(Game) == 0 else "The story is complete. Keep forging."
		chap_bar.set_to(0.0, false)
	else:
		var have: int = Game.hsk_owned(int(c.hsk))
		chap_lbl.text = "%s  %s   ·   HSK %d words  %d / %d" % [c.zh, c.title, c.hsk, have, c.goal]
		chap_bar.set_to(float(have) / float(c.goal), false)
	var lines := Story.objectives(Game)
	obj_lbl.text = "
".join(lines.slice(0, 4)) if not lines.is_empty() else "Nothing pressing. Explore, forge, or take on the next chapter."
	obj_panel.size.y = clampf(26.0 + obj_lbl.get_line_count() * 21.0, 52.0, 150.0)
	for a in actors:
		var m: Variant = Story.marker(Game, a.data)
		a.mark.visible = m != null
		if m != null:
			a.mark.text = m.glyph
			a.mark.add_theme_stylebox_override("normal", Ink.box(Ink.CINNABAR if m.ready else Ink.DIM, Ink.PAPER, 20, 6))


func _npc_name(id: String) -> String:
	return Story.npc_name(Game, id)


func _arrive() -> void:
	fx.fade_black(1.0, 0.0, 0.7)
	if Story.LOCATIONS[loc].has("zh"):
		fx.stamp(Story.LOCATIONS[loc].zh, Story.LOCATIONS[loc].en, Ink.CINNABAR, 0.5, 150)


# ================= movement =================
func _process(dt: float) -> void:
	var now := Time.get_ticks_msec()
	if not talking and not busy:
		var dir := 0.0
		if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
			dir -= 1.0
		if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
			dir += 1.0
		if dir != 0.0:
			target_x = -1.0
			target_actor = {}
		elif target_x >= 0.0:
			if absf(target_x - hx) < 10.0:
				target_x = -1.0
				if not target_actor.is_empty():
					var a := target_actor
					target_actor = {}
					open_talk(a)
			else:
				dir = signf(target_x - hx)
		var spd := SPEED * (1.7 if Input.is_key_pressed(KEY_SHIFT) else 1.0)
		hx = clampf(hx + dir * spd * dt, 70.0, BG_W - 70.0)
		if dir != 0.0:
			walk_t += dt * (spd / SPEED)
			hero.flip_h = dir < 0.0
		_hero_frame(dir != 0.0, now)
		# pushing against the edge leaves for the map
		if (hx <= 72.0 and dir < 0.0) or (hx >= BG_W - 72.0 and dir > 0.0):
			edge_hold += dt
			if edge_hold > 0.35:
				get_tree().change_scene_to_file("res://scenes/journey.tscn")
		else:
			edge_hold = 0.0
	var want := clampf(hx - VIEW_W / 2.0, 0.0, BG_W - VIEW_W)
	scroll = lerpf(scroll, want, 1.0 - exp(-8.0 * dt))
	world.position.x = -scroll
	bg.position.x = scroll * 0.1
	# who is in range
	near = {}
	var best := TALK_RANGE
	for a in actors:
		var d := absf(a.x - hx)
		if d < best:
			best = d
			near = a
	for a in actors:
		var on: bool = a == near and not talking
		a.tag.scale = a.tag.scale.lerp(Vector2.ONE * (1.15 if on else 1.0), 1.0 - exp(-12.0 * dt))
		a.tag.pivot_offset = Vector2(80, 14)
		(a.node.material as ShaderMaterial).set_shader_parameter("flash", 0.12 if on else 0.0)
		(a.node.material as ShaderMaterial).set_shader_parameter("flash_color", Color(1, 0.9, 0.5))
		a.mark.position.y = a.y - FIG_H * a.k - 82.0 + sin(now / 260.0 + a.x) * 4.0
	var show_prompt := not near.is_empty() and not talking and not busy
	prompt_lbl.text = "E  ·  Talk to %s   %s" % [near.data.name, near.data.en] if show_prompt else ""
	hint_lbl.visible = not show_prompt and not talking


func _hero_frame(moving: bool, now: int) -> void:
	var tex: Texture2D = tex_idle
	var bob := 0.0
	if moving:
		tex = tex_walk[int(walk_t * 6.0) % 2] if tex_walk.size() == 2 and tex_walk[0] else tex_idle
		bob = absf(sin(walk_t * 12.0)) * -6.0
	else:
		bob = sin(now / 600.0) * 1.5
	var sc := FIG_H / float(tex.get_height())
	hero.texture = tex
	hero.scale = Vector2(sc, sc)
	hero.position = Vector2(hx - tex.get_width() * sc / 2.0, GROUND_Y - tex.get_height() * sc + bob)


func _unhandled_input(e: InputEvent) -> void:
	if talking or busy:
		return
	if e is InputEventKey and e.pressed and not e.echo:
		if (e.keycode == KEY_E or e.keycode == KEY_SPACE or e.keycode == KEY_ENTER) and not near.is_empty():
			open_talk(near)
		elif e.keycode == KEY_M:
			get_tree().change_scene_to_file("res://scenes/journey.tscn")
	elif e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		var wx: float = e.position.x + scroll
		target_actor = {}
		for a in actors:
			if absf(a.x - wx) < 80.0 and e.position.y > GROUND_Y - FIG_H - 30.0 and e.position.y < GROUND_Y + 20.0:
				target_actor = a
				target_x = a.x + (-95.0 if hx < a.x else 95.0)
				return
		target_x = clampf(wx, 70.0, BG_W - 70.0)


# ================= dialogue primitives =================
func _show_dialogue(a: Dictionary) -> void:
	dlg.visible = true
	talking = true
	var tex: Texture2D = a.tex
	var at := AtlasTexture.new()
	at.atlas = tex
	var h := tex.get_height()
	at.region = Rect2(0, 0, tex.get_width(), h * 0.66)
	portrait.texture = at
	name_lbl.text = "%s   %s" % [a.data.name, a.data.en]


func _hide_dialogue() -> void:
	dlg.visible = false
	talking = false
	target_x = -1.0


func _finish_typing() -> void:
	if type_tw:
		type_tw.kill()
	zh_lbl.visible_ratio = 1.0
	typing = false


## The line appears character by character. Click to show it all at once.
func say(zh: String, en := "") -> void:
	zh_lbl.text = zh
	en_lbl.text = en
	for c in opts_box.get_children():
		c.queue_free()
	zh_lbl.visible_ratio = 0.0
	typing = true
	if type_tw:
		type_tw.kill()
	type_tw = create_tween()
	type_tw.tween_property(zh_lbl, "visible_ratio", 1.0, maxf(0.25, zh.length() * 0.04))
	type_tw.tween_callback(func(): typing = false)
	while typing:
		await get_tree().process_frame
	await get_tree().create_timer(0.12).timeout


## Show option buttons; returns the index picked. disabled = indices that are shown but cannot be picked.
func choose(labels: Array, disabled := []) -> int:
	for c in opts_box.get_children():
		c.queue_free()
	for i in labels.size():
		var b := Button.new()
		b.text = labels[i]
		b.add_theme_font_size_override("font_size", 17)
		b.custom_minimum_size = Vector2(0, 40)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.disabled = disabled.has(i)
		b.pressed.connect(func(): picked.emit(i))
		opts_box.add_child(b)
	var i: int = await picked
	return i


func wait_next(last := false) -> void:
	await choose(["✓ 好的  Got it" if last else "▸ Next"])


# ================= talking =================
func open_talk(a: Dictionary) -> void:
	if talking or busy:
		return
	_show_dialogue(a)
	var hello: Array = a.data.get("hello", ["你好！", "Hello!"])
	await say(hello[0], hello[1])
	await menu_loop(a)
	_hide_dialogue()
	render_hud()


func menu_loop(a: Dictionary) -> void:
	var npc: Dictionary = a.data
	while true:
		var items: Array = []  # [label, act]
		var disabled: Array = []
		for qid in Story.deliveries_for(Game, npc.id):
			items.append(["货  Hand over an item", ["deliver", qid]])
		for qid in npc.get("quests", []):
			var s := Story.qs(Game, qid)
			if s.done:
				continue
			var q: Dictionary = Game.quests[qid]
			if s.started:
				var st := Story.current_step(Game, qid)
				if st.type == "deliver":
					items.append(["？ %s\n   (take it to %s)" % [q.zh, _npc_name(st.to)], ["wait", qid]])
					disabled.append(items.size() - 1)
				elif Story.step_ready(Game, st):
					items.append(["？ %s  %s" % [q.zh, q.title], ["step", qid]])
				else:
					items.append(["？ %s  (not ready)" % q.zh, ["hint", qid]])
			elif Story.available(Game, qid):
				items.append(["！ %s  %s" % [q.zh, q.title], ["start", qid]])
		if npc.id == "guide" and Story.chapter_ready(Game):
			items.append(["第 Finish the chapter", ["finish"]])
		items.append(["聊 Chat", ["chat"]])
		items.append(["Leave", ["leave"]])
		var i := await choose(items.map(func(x): return x[0]), disabled)
		var act: Array = items[i][1]
		match act[0]:
			"leave":
				return
			"chat":
				var l: Array = Game.npcs.filter(func(n): return n.id == npc.id)[0].get("hello", ["你好！", "Hello!"])
				await say(l[0], l[1])
			"hint":
				var st := Story.current_step(Game, act[1])
				await say(st.prompt[0], "%s\n%s" % [st.prompt[1], st.get("hint", "")])
			"start":
				Story.start_quest(Game, act[1])
				var st := Story.current_step(Game, act[1])
				if st.type == "scene" or st.type == "read":
					await run_step(npc, act[1])
				else:
					await say(st.prompt[0], st.prompt[1])
				render_hud()
			"step":
				await run_step(npc, act[1])
			"deliver":
				await do_deliver(npc, act[1])
			"finish":
				await do_finish_chapter(npc)
			"wait":
				pass
		render_hud()


# ================= quest steps =================
func run_step(npc: Dictionary, qid: String) -> void:
	var st := Story.current_step(Game, qid)
	match st.type:
		"own":
			await advance_quest(npc, qid)
		"scene":
			busy = true
			await play_scene(st.scene)
			busy = false
			await advance_quest(npc, qid)
		"read":
			for i in st.pages.size():
				await say(st.pages[i][0], st.pages[i][1])
				await wait_next(i == st.pages.size() - 1)
			await advance_quest(npc, qid)
		"say":
			var refs: Array = st.get("refs", ["你好"])
			await say("“%s”" % refs[0], "You say: %s" % st.get("target", ""))
			var reply: Array = Game.npcs.filter(func(n): return n.id == npc.id)[0].get("hello", ["你好！", "Hello!"])
			await say(reply[0], reply[1])
			await advance_quest(npc, qid)
		"give":
			var cands := Story.give_candidates(Game, st)
			var labels: Array = cands.slice(0, 12).map(func(w): return "%s  %s  %s" % [w, Game.pinyin(w), Quiz.gloss(Game, w)])
			labels.append("↩ Back")
			await say(st.prompt[0], st.prompt[1])
			var i := await choose(labels)
			if i < cands.size() and i < 12:
				toast("You give %s to %s." % [cands[i], npc.name], Ink.GOLD)
				await advance_quest(npc, qid)
		"boss":
			await run_boss(npc, qid, st)
		"cloze":
			await run_cloze(npc, qid, st)
		_:
			await run_placeholder(npc, qid, st)


func advance_quest(npc: Dictionary, qid: String) -> void:
	var q: Dictionary = Game.quests[qid]
	var r := Story.advance(Game, qid)
	render_hud()
	if not r.finished:
		var st: Dictionary = r.step
		if st.type == "read" or st.type == "scene":
			await run_step(npc, qid)
		elif npc.id == q.npc:
			await say(st.prompt[0], st.prompt[1])
		else:
			toast("%s  %s" % [q.zh, st.prompt[1]], Ink.GOLD)
		return
	var bonus: Dictionary = r.reward
	fx.stamp("完成", "QUEST COMPLETE  ·  %s%s%s" % [q.zh, ("   +%d XP" % int(bonus.xp)) if bonus.has("xp") else "", ("   +%d 香" % int(bonus.incense)) if bonus.has("incense") else ""], Ink.CINNABAR, 1.0, 160)
	Sfx.cue("quest")
	if r.gate != "":
		toast("A new path opens.  Check the map.", Ink.GOLD)
	if npc.id == q.npc:
		await say(r.done_lines[0], r.done_lines[1])
	else:
		toast("%s  %s" % [r.done_lines[0], r.done_lines[1]], Ink.GOLD)
	if r.starts_chapter > 0 and Story.chapter_n(Game) < r.starts_chapter:
		await do_start_chapter(npc, r.starts_chapter)
	if r.level_up:
		fx.stamp("升级", "LEVEL UP", Ink.GOLD, 0.8, 170)


func do_start_chapter(npc: Dictionary, n: int) -> void:
	var res := Story.start_chapter(Game, n, npc.name)
	var c: Dictionary = Game.chapters[n - 1]
	fx.stamp(c.zh, "%s  ·  %d new roots" % [c.title, res.roots.size()], Ink.GOLD, 1.1, 170)
	fx.screen_flash(0.4, 0.4)
	Sfx.cue("levelup")
	toast("%s  %s   ·   %d new roots (字根)   ·   +%d 香" % [c.zh, c.title, res.roots.size(), res.incense], Ink.GOLD)
	render_hud()
	if res.intro_scene != "" and Game.scenes_data.has(res.intro_scene):
		busy = true
		await play_scene(res.intro_scene)
		busy = false
	else:
		for i in res.intro.size():  # a list of [zh, en] pairs
			await say(res.intro[i][0], res.intro[i][1])
			await wait_next(i == res.intro.size() - 1)


func do_finish_chapter(npc: Dictionary) -> void:
	var res := Story.finish_chapter(Game)
	if res.is_empty():
		return
	fx.screen_flash(0.5, 0.5)
	fx.stamp("章成", "CHAPTER COMPLETE  ·  +%d XP" % res.xp, Ink.GOLD, 1.0, 170)
	await say(res.outro[0], res.outro[1])
	if res.outro_scene != "" and Game.scenes_data.has(res.outro_scene):
		busy = true
		await play_scene(res.outro_scene)
		busy = false
	if res.next != null:
		await do_start_chapter(npc, Story.chapter_n(Game))
	elif res.story_done:
		fx.stamp("终", "THE STORY IS COMPLETE", Ink.CINNABAR, 1.4, 200)
		toast("You finished the story! Keep forging: there are thousands of words left.", Ink.GOLD)
	render_hud()


func do_deliver(npc: Dictionary, qid: String) -> void:
	var st := Story.current_step(Game, qid)
	await say(st.ask[0], "")  # Chinese only: working out what they want is the exercise
	while true:
		var bag: Array = st.bag.duplicate()
		bag.shuffle()
		var labels: Array = bag.map(func(b): return "%s  %s" % [b[0], b[1]])
		labels.append("↩ Back")
		var i := await choose(labels)
		if i >= bag.size():
			return
		if bag[i][0] != st.item:
			toast("Not that one. Read what they said again.", Ink.CINNABAR)
			await say("不是这个。再听一听。", "")
			await say(st.ask[0], "")
			continue
		var res := Game.grant(st.item, npc.name, "Delivered to %s." % npc.name)
		toast("Delivered %s %s%s" % [st.item, Game.pinyin(st.item), "   ·   new word!" if res.kind == "new" else ""], Ink.GOLD)
		await say("谢谢你！%s" % st.ask[0], "Thank you!")
		await advance_quest(npc, qid)
		return


func play_scene(ids: Variant) -> void:
	var list: Array = ids if ids is Array else [ids]
	for id in list:
		if not Game.scenes_data.has(id):
			continue
		Game.cutscene_id = id
		var layer := CanvasLayer.new()
		layer.layer = 40
		add_child(layer)
		var c: Control = load("res://scenes/cutscene.tscn").instantiate()
		c.embedded = true
		layer.add_child(c)
		await c.finished
		layer.queue_free()


func run_boss(npc: Dictionary, qid: String, st: Dictionary) -> void:
	if not DuelData.BOSSES.has(st.boss):
		await run_placeholder(npc, qid, st)
		return
	busy = true
	_hide_dialogue()
	if st.has("scene"):
		await play_scene(st.scene)
	var won := await fight(st.boss)
	if won and st.has("winScene"):
		await play_scene(str(st.winScene).replace("{ending}", Game.S.adv.get("ending", "erase")))
	busy = false
	_show_dialogue(_actor_of(npc))
	if won:
		await advance_quest(npc, qid)
	else:
		await say("再来！先多学一些字吧。", "Come again! Learn a few more words first.")


func _actor_of(npc: Dictionary) -> Dictionary:
	for a in actors:
		if a.data.id == npc.id:
			return a
	return actors[0]


func fight(boss: String) -> bool:
	Game.duel_id = boss
	Game.demo = false
	var d: Node = load("res://scenes/duel.tscn").instantiate()
	d.embedded = true
	var result := [false]
	d.finished.connect(func(w): result[0] = w)
	add_child(d)
	await d.leave
	cam.make_current()
	Engine.time_scale = 1.0
	render_hud()
	return result[0]


func run_cloze(npc: Dictionary, qid: String, st: Dictionary) -> void:
	for item in st.items:
		while true:
			await say(str(item.zh).replace("__", "＿＿"), item.en)
			var opts: Array = item.opts.duplicate()
			opts.shuffle()
			var i := await choose(opts)
			if opts[i] == item.ans:
				toast("Correct!", Color("4f7a2a"))
				break
			toast("Not quite. Try again.", Ink.CINNABAR)
	await advance_quest(npc, qid)


## Mini-games not ported yet (exam, listen, haggle, navigate, ritual, track, and duels with the human bosses).
func run_placeholder(npc: Dictionary, qid: String, st: Dictionary) -> void:
	await say("（%s）" % st.type, "This challenge is being rebuilt in ink and cannot be played yet.\nYou may skip it for now.")
	var i := await choose(["Skip it  ▸", "↩ Back"])
	if i == 0:
		toast("Challenge skipped (placeholder).", Ink.DIM)
		await advance_quest(npc, qid)
