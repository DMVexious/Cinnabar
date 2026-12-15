extends Node
## Creature duel. DuelState holds the numbers (identical to the web game); this scene is all presentation:
## cinematic intro, question phase, move cards, hit-stop / camera / slow-mo on impact, telegraphed enemy attacks,
## a finisher with an ink dissolve. Signals double as the hooks for tests/duelshot.gd.

signal waiting_go
signal waiting_answer(q)
signal waiting_move(list)
signal turn_done
signal finished(won)
signal go
signal answered(key)
signal move_chosen(id)
signal leave

const FOE_HOME := Vector2(690, 70)
const FOE_SIZE := Vector2(500, 470)
const HERO_HOME := Vector2(90, 120)
const HERO_SIZE := Vector2(350, 410)
const FAST_MS := 4000
const DARK_HALO := ["scribe", "cloudlion", "fox"]  # pale creatures get a dark halo, the rest a light one
const AMBIENT := {
	"volcano": {"tex": "flame", "color": Color(1, 0.55, 0.25, 0.8), "up": true, "scale": 0.04},
	"void": {"tex": "inksplat", "color": Color(0.1, 0.1, 0.12, 0.7), "up": true, "scale": 0.03},
	"temple": {"tex": "petals", "color": Color(1, 1, 1, 0.7), "up": false, "scale": 0.05},
	"market": {"tex": "petals", "color": Color(1, 0.9, 0.9, 0.7), "up": false, "scale": 0.04},
	"river": {"tex": "water", "color": Color(0.7, 0.8, 0.95, 0.6), "up": false, "scale": 0.04},
	"snow": {"tex": "iceshard", "color": Color(1, 1, 1, 0.85), "up": false, "scale": 0.035},
	"forest": {"tex": "petals", "color": Color(0.8, 1, 0.8, 0.5), "up": false, "scale": 0.035},
}

var cid: String
var embedded := false  # fought on top of the story stage: free ourselves instead of changing scene
var d: Dictionary
var s: DuelState
var fx: DuelFX
var world: Node2D
var cam: Camera2D
var hud: CanvasLayer
var over: CanvasLayer
var bg: Sprite2D
var foe: CreatureSprite
var hero: TextureRect
var noise_tex: NoiseTexture2D

var foe_name: Label
var foe_bar: InkBar
var chips_box: HFlowContainer
var hearts_box: HBoxContainer
var combo_lbl: Label
var bubble: PanelContainer
var bubble_zh: Label
var bubble_en: Label
var say_lbl: Label
var panel: PanelContainer
var timer_bar: InkBar
var q_box: HBoxContainer
var q_big: Label
var q_sub: Label
var q_ask: Label
var plates: GridContainer
var m_box: GridContainer
var info_box: VBoxContainer

var plate_btns: Array[Button] = []
var move_btns: Array[Button] = []
var accepting := false
var timing := false
var timer_total := 0.0
var timer_left := 0.0
var pulse := 0.0
var q_cur: Dictionary = {}
var targets: Array = []
var qi := 0
var ended := false
var owned_before: Array = []
var incense_before := 0
var _last_ms := 0


func _ready() -> void:
	cid = Game.duel_id
	d = DuelData.BOSSES[cid]
	s = DuelState.new(cid, Game, d.rounds, d.hearts)
	owned_before = Game.owned_moves()
	incense_before = int(Game.S.adv.get("incense", 0))
	if Game.demo:  # practice: give some incense to try Gift with; restored when you leave
		Game.S.adv.incense = maxi(incense_before, 3)
	_last_ms = Time.get_ticks_msec()
	_build_world()
	_build_hud()
	run()


func _exit_tree() -> void:
	Engine.time_scale = 1.0


# ================= building =================
func _ink_material(with_noise := false) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/ink_fx.gdshader")
	if with_noise:
		m.set_shader_parameter("noise", noise_tex)
	return m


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

	var n := FastNoiseLite.new()
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = 0.012
	n.fractal_octaves = 3
	noise_tex = NoiseTexture2D.new()
	noise_tex.noise = n
	noise_tex.width = 256
	noise_tex.height = 256
	noise_tex.normalize = true

	bg = Sprite2D.new()
	bg.texture = Game.scene_bg(d.bg)
	bg.position = DuelFX.HOME
	bg.scale = Vector2.ONE * 1.1
	bg.z_index = -20
	world.add_child(bg)
	var amb: Dictionary = AMBIENT.get(d.stage, {})
	if not amb.is_empty() and fx.tex(amb.tex):
		var p := CPUParticles2D.new()
		p.texture = fx.tex(amb.tex)
		p.position = Vector2(640, 760 if amb.up else -40)
		p.z_index = -5
		p.amount = 26
		p.lifetime = 7.0
		p.preprocess = 7.0
		p.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
		p.emission_rect_extents = Vector2(680, 8)
		p.direction = Vector2.UP if amb.up else Vector2.DOWN
		p.spread = 20.0
		p.initial_velocity_min = 25.0
		p.initial_velocity_max = 75.0
		p.gravity = Vector2.ZERO
		p.scale_amount_min = amb.scale * 0.6
		p.scale_amount_max = amb.scale
		p.angular_velocity_min = -60.0
		p.angular_velocity_max = 60.0
		p.color = amb.color
		world.add_child(p)

	# a soft halo behind each fighter so ink figures read against busy paintings: dark behind the pale creatures, light behind the dark ones
	for hl in [[FOE_HOME + FOE_SIZE * 0.5, Vector2(700, 620), Color(Ink.INK, 0.5) if DARK_HALO.has(cid) else Color(Ink.PAPER, 0.62)], [HERO_HOME + HERO_SIZE * 0.5, Vector2(440, 540), Color(Ink.PAPER, 0.55)]]:
		var hg := GradientTexture2D.new()
		hg.fill = GradientTexture2D.FILL_RADIAL
		hg.fill_from = Vector2(0.5, 0.5)
		hg.fill_to = Vector2(1.0, 0.5)
		hg.width = 256
		hg.height = 256
		hg.gradient = Gradient.new()
		hg.gradient.set_color(0, hl[2])
		hg.gradient.set_color(1, Color(hl[2], 0.0))
		var hs := Sprite2D.new()
		hs.texture = hg
		hs.position = hl[0]
		hs.scale = hl[1] / 256.0
		hs.z_index = -4
		world.add_child(hs)

	for sh in [[FOE_HOME + Vector2(FOE_SIZE.x * 0.5, FOE_SIZE.y - 8), 1.9], [HERO_HOME + Vector2(HERO_SIZE.x * 0.5, HERO_SIZE.y - 10), 1.2]]:
		var g := GradientTexture2D.new()
		g.fill = GradientTexture2D.FILL_RADIAL
		g.fill_from = Vector2(0.5, 0.5)
		g.fill_to = Vector2(1.0, 0.5)
		g.width = 256
		g.height = 256
		g.gradient = Gradient.new()
		g.gradient.set_color(0, Color(Ink.INK, 0.6))
		g.gradient.set_color(1, Color(Ink.INK, 0.0))
		var sp := Sprite2D.new()
		sp.texture = g
		sp.position = sh[0]
		sp.scale = Vector2(sh[1], 0.42 * sh[1] / 1.9 * 1.6)
		sp.z_index = -2
		world.add_child(sp)

	foe = CreatureSprite.new().setup(cid)
	foe.position = FOE_HOME
	foe.size = FOE_SIZE
	foe.z_index = 5
	foe.material = _ink_material(true)
	world.add_child(foe)
	hero = TextureRect.new()
	hero.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	hero.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	hero.position = HERO_HOME
	hero.size = HERO_SIZE
	hero.pivot_offset = Vector2(HERO_SIZE.x * 0.5, HERO_SIZE.y)
	hero.z_index = 6
	hero.material = _ink_material()
	world.add_child(hero)
	set_pose("idle")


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

	# creature plate (top right)
	foe_name = _label("%s  %s" % [d.zh, d.en], 40, Ink.CINNABAR, 10)
	foe_name.position = Vector2(690, 10)
	root.add_child(foe_name)
	var sub := _label(d.title, 16, Ink.DIM, 6)
	sub.position = Vector2(692, 68)
	root.add_child(sub)
	var bar_lbl := _label(d.bar, 14, Ink.INK, 5)
	bar_lbl.position = Vector2(692, 92)
	root.add_child(bar_lbl)
	foe_bar = InkBar.new()
	foe_bar.position = Vector2(692, 114)
	foe_bar.size = Vector2(540, 20)
	root.add_child(foe_bar)
	chips_box = HFlowContainer.new()
	chips_box.position = Vector2(692, 140)
	chips_box.size = Vector2(540, 60)
	chips_box.add_theme_constant_override("h_separation", 6)
	root.add_child(chips_box)

	# hero plate (top left)
	var me := _label("YOU", 14, Ink.INK, 5)
	me.position = Vector2(30, 14)
	root.add_child(me)
	hearts_box = HBoxContainer.new()
	hearts_box.position = Vector2(26, 30)
	hearts_box.add_theme_constant_override("separation", 2)
	root.add_child(hearts_box)
	for i in s.hearts:
		hearts_box.add_child(_label("心", 38, Ink.CINNABAR, 8))
	combo_lbl = _label("", 46, Ink.GOLD, 10)
	combo_lbl.position = Vector2(30, 84)
	combo_lbl.pivot_offset = Vector2(20, 24)
	root.add_child(combo_lbl)

	var flee := Button.new()
	flee.text = "Run ✕"
	flee.position = Vector2(1180, 500)
	flee.pressed.connect(func(): _leave())
	root.add_child(flee)

	# creature speech bubble
	bubble = PanelContainer.new()
	bubble.position = Vector2(520, 200)
	bubble.add_theme_stylebox_override("panel", Ink.panel(0.94))
	bubble.visible = false
	bubble.z_index = 80
	var bv := VBoxContainer.new()
	bubble.add_child(bv)
	bubble_zh = _label("", 28, Ink.INK)
	bv.add_child(bubble_zh)
	bubble_en = _label("", 16, Ink.DIM)
	bv.add_child(bubble_en)
	root.add_child(bubble)

	say_lbl = _label("", 22, Ink.INK, 9)
	say_lbl.position = Vector2(60, 502)
	say_lbl.size = Vector2(1160, 30)
	say_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	root.add_child(say_lbl)

	# bottom panel: question / moves / info share the space
	panel = PanelContainer.new()
	panel.position = Vector2(40, 538)
	panel.size = Vector2(1200, 174)
	panel.add_theme_stylebox_override("panel", Ink.panel(0.93))
	root.add_child(panel)
	var stack := Control.new()
	stack.custom_minimum_size = Vector2(1170, 150)
	panel.add_child(stack)
	timer_bar = InkBar.new()
	timer_bar.size = Vector2(1170, 10)
	timer_bar.position = Vector2(0, -2)
	timer_bar.fill = Ink.CINNABAR
	timer_bar.visible = false
	stack.add_child(timer_bar)

	q_box = HBoxContainer.new()
	q_box.set_anchors_preset(Control.PRESET_FULL_RECT)
	q_box.add_theme_constant_override("separation", 24)
	q_box.visible = false
	stack.add_child(q_box)
	var qv := VBoxContainer.new()
	qv.custom_minimum_size = Vector2(380, 0)
	qv.alignment = BoxContainer.ALIGNMENT_CENTER
	qv.add_theme_constant_override("separation", 0)
	q_box.add_child(qv)
	q_big = _label("", 52)  # a touch smaller: the fallback fonts have taller lines
	q_big.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	q_big.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	q_big.custom_minimum_size = Vector2(380, 0)
	qv.add_child(q_big)
	q_sub = _label("", 20, Ink.CINNABAR)
	q_sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	qv.add_child(q_sub)
	q_ask = _label("", 16, Ink.DIM)
	q_ask.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	qv.add_child(q_ask)
	plates = GridContainer.new()
	plates.columns = 2
	plates.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	plates.add_theme_constant_override("h_separation", 12)
	plates.add_theme_constant_override("v_separation", 10)
	q_box.add_child(plates)

	m_box = GridContainer.new()
	m_box.columns = 7
	m_box.set_anchors_preset(Control.PRESET_FULL_RECT)
	m_box.add_theme_constant_override("h_separation", 8)
	m_box.add_theme_constant_override("v_separation", 8)
	m_box.visible = false
	stack.add_child(m_box)

	info_box = VBoxContainer.new()
	info_box.set_anchors_preset(Control.PRESET_FULL_RECT)
	info_box.alignment = BoxContainer.ALIGNMENT_CENTER
	info_box.visible = false
	stack.add_child(info_box)
	refresh_chips()
	foe_bar.set_to(1.0, false)


func _show(which: String) -> void:
	q_box.visible = which == "q"
	m_box.visible = which == "m"
	info_box.visible = which == "i"
	timer_bar.visible = which == "q" and timing


# ================= small helpers =================
func foe_center() -> Vector2:
	return foe.position + FOE_SIZE * 0.5


func foe_hit() -> Vector2:
	return foe_center() + Vector2(-30, -30)


func hero_center() -> Vector2:
	return hero.position + HERO_SIZE * 0.5


func hero_hand() -> Vector2:
	return hero.position + HERO_SIZE * Vector2(0.8, 0.42)


func set_pose(p: String) -> void:
	# your chosen hero's poses (avatar.gd); hero1's poses if that hero has none yet
	var sprite := str(Game.S.adv.get("avatar", {}).get("sprite", "hero1"))
	var t := Game._tex("res://art/fighters/%s_%s.webp" % [sprite, p])
	if t == null:
		t = Game._tex("res://art/fighters/hero1_%s.webp" % p)
	hero.texture = t if t else Game.portrait("you")


func wait(sec: float) -> void:
	await get_tree().create_timer(sec).timeout


func say(t: String) -> void:
	say_lbl.text = t


func speak(line: Array, secs := 1.6) -> void:
	bubble_zh.text = line[0]
	bubble_en.text = line[1]
	bubble.visible = true
	bubble.modulate.a = 0.0
	create_tween().tween_property(bubble, "modulate:a", 1.0, 0.12)
	await wait(secs)
	if is_inside_tree():
		bubble.visible = false


func refresh_chips() -> void:
	for c in chips_box.get_children():
		c.queue_free()
	for chip in s.rules.chips():
		var col: Color = {"good": Color("4f7a2a"), "warn": Color("a8741a"), "bad": Ink.CINNABAR}.get(chip.tone, Ink.DIM)
		var pc := PanelContainer.new()
		pc.add_theme_stylebox_override("panel", Ink.box(Color(Ink.PAPER, 0.92), col, 6, 5))
		pc.add_child(_label(chip.text, 16, col))
		chips_box.add_child(pc)


func refresh_hearts(broke := -1) -> void:
	for i in hearts_box.get_child_count():
		var h: Label = hearts_box.get_child(i)
		var alive := i < s.mine
		h.add_theme_color_override("font_color", Ink.CINNABAR if alive else Color(Ink.DIM, 0.45))
		if i == broke:
			h.pivot_offset = Vector2(20, 24)
			var tw := create_tween()
			tw.tween_property(h, "scale", Vector2(1.9, 1.9), 0.08)
			tw.tween_property(h, "scale", Vector2.ONE, 0.25)


func refresh_combo(pop := false) -> void:
	combo_lbl.text = "连 ×%d" % s.streak if s.streak >= 2 else ""
	combo_lbl.add_theme_color_override("font_color", Ink.GOLD if s.streak >= DuelState.COMBO_AT else Ink.DIM)
	if pop and s.streak >= 2:
		combo_lbl.scale = Vector2(1.6, 1.6)
		create_tween().tween_property(combo_lbl, "scale", Vector2.ONE, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func _process(_dt: float) -> void:
	var now := Time.get_ticks_msec()
	var dt := minf((now - _last_ms) / 1000.0, 0.1)
	_last_ms = now
	bg.position = DuelFX.HOME + Vector2(sin(now / 4200.0) * 12.0, cos(now / 5300.0) * 6.0)
	if timing and accepting:
		timer_left -= dt
		timer_bar.set_to(maxf(0.0, timer_left / timer_total), false)
		timer_bar.fill = Ink.CINNABAR if timer_left < 3.0 else Ink.GOLD
		if cid == "firedragon" and s.rules.st.breath:
			pulse -= dt
			if pulse <= 0.0:
				pulse = 0.7
				fx.flash_sprite(foe, 0.45, Color(1.0, 0.45, 0.15))
				fx.shake(3.0)
		if timer_left <= 0.0:
			accepting = false
			answered.emit("")


func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_cancel"):
		_leave()
		return
	if e is InputEventKey and e.pressed and not e.echo:
		var k: int = e.keycode - KEY_1
		if k >= 0 and k <= 8:
			if accepting and k < plate_btns.size():
				plate_btns[k].pressed.emit()
			elif move_btns.size() > k and not move_btns[k].disabled and m_box.visible:
				move_btns[k].pressed.emit()
		elif e.keycode == KEY_ENTER or e.keycode == KEY_SPACE:
			go.emit()


func _leave() -> void:
	if Game.demo:
		Game.S.adv.incense = incense_before
	Engine.time_scale = 1.0
	leave.emit()
	if embedded:
		queue_free()
		return
	Game.duel_mode = ""
	Game.duel_words = []
	get_tree().change_scene_to_file(Game.back_scene)


# ================= the fight =================
func run() -> void:
	var p := Quiz.pool(Game, d.level)
	if Game.duel_words.is_empty() and not Game.demo and p.ready.size() < Quiz.NEED:
		_not_ready(p)
		return
	targets = Game.duel_words.duplicate() if not Game.duel_words.is_empty() else p.picks.duplicate()
	if targets.is_empty():
		_not_ready(p)
		return
	await intro()
	while not ended:
		var secs := s.begin_turn()
		refresh_chips()
		var q := next_question(p)
		var r: Dictionary = await ask(q, secs)
		if ended:
			return
		await wait(0.4)
		if r.ok:
			s.answered_right()
			refresh_combo(true)
			var mid: String = await pick_move()
			if ended:
				return
			await do_move(mid, r.fast)
			if s.won():
				await finish(true)
				return
		else:
			await do_wrong(q, r)
			if s.lost():
				await finish(false)
				return
		turn_done.emit()
		await wait(0.3)


func _not_ready(p: Dictionary) -> void:
	_show("i")
	for c in info_box.get_children():
		c.queue_free()
	info_box.add_child(_label("Not ready yet", 30, Ink.CINNABAR))
	info_box.add_child(_label("%s asks for HSK %d words you have learned: you know %d, it needs %d. Forge and study more first." % [d.en, d.level, p.ready.size(), Quiz.NEED], 20))
	var b := Button.new()
	b.text = "Back"
	b.pressed.connect(_leave)
	info_box.add_child(b)


func next_question(p: Dictionary) -> Dictionary:
	if qi >= targets.size():
		targets = Game.duel_words.duplicate() if not Game.duel_words.is_empty() else Quiz.pool(Game, d.level).picks
		qi = 0
	var t: String = targets[qi]
	qi += 1
	return Quiz.make(Game, t, p)


func intro() -> void:
	foe.freeze = true
	(foe.material as ShaderMaterial).set_shader_parameter("dissolve", 1.0)
	hero.modulate.a = 0.0
	hero.position = HERO_HOME + Vector2(-220, 0)
	panel.modulate.a = 0.0
	fx.cam_to(foe_center(), 1.3, 0.01)
	fx.fade_black(1.0, 1.0, 0.01)
	await wait(0.25)
	fx.fade_black(1.0, 0.0, 0.9)
	fx.cam_home(2.2)
	await wait(0.5)
	# the creature steps out of the ink
	var m := foe.material as ShaderMaterial
	var tw := create_tween()
	tw.tween_method(func(v): m.set_shader_parameter("dissolve", v), 1.0, 0.0, 1.2)
	fx.burst(foe_center(), "inksplat", Color(1, 1, 1, 0.9), 18, 500.0, 0.9, 0.12, 300.0, 360.0)
	fx.shake(14.0)
	Sfx.cue("roar")
	await wait(0.6)
	foe.freeze = false
	var tw2 := create_tween().set_parallel(true)
	tw2.tween_property(hero, "position", HERO_HOME, 0.5).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_OUT)
	tw2.tween_property(hero, "modulate:a", 1.0, 0.3)
	await wait(0.4)
	fx.stamp(d.zh, "%s\n%s" % [d.en, d.title], Ink.CINNABAR, 1.2, 200)
	await wait(1.9)
	await speak(d.intro, 1.7)
	_show("i")
	for c in info_box.get_children():
		c.queue_free()
	var hint := _label(d.hint, 19, Ink.INK)
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hint.custom_minimum_size = Vector2(1100, 0)
	info_box.add_child(hint)
	var fight := Button.new()
	fight.text = "Fight!  (Enter)"
	fight.custom_minimum_size = Vector2(260, 48)
	fight.add_theme_font_size_override("font_size", 24)
	fight.pressed.connect(func(): go.emit())
	info_box.add_child(fight)
	var tp := create_tween()
	tp.tween_property(panel, "modulate:a", 1.0, 0.3)
	waiting_go.emit()
	await go
	Sfx.music("battle")


func ask(q: Dictionary, secs: int) -> Dictionary:
	q_cur = q
	q_big.text = q.big
	q_big.add_theme_font_size_override("font_size", 56 if q.big_is_hanzi and q.big.length() <= 3 else (30 if q.big.length() > 14 else 40))
	q_sub.text = q.sub
	q_ask.text = q.ask
	for c in plates.get_children():
		c.queue_free()
	plate_btns.clear()
	for i in q.options.size():
		var o: Dictionary = q.options[i]
		var b := Button.new()
		b.text = "%d   %s" % [i + 1, o.label]
		b.custom_minimum_size = Vector2(380, 60)
		b.add_theme_font_size_override("font_size", 30 if o.hanzi else 21)
		b.clip_text = true
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.pressed.connect(_on_plate.bind(o.key))
		b.pivot_offset = Vector2(190, 30)
		b.modulate.a = 0.0
		b.scale = Vector2(0.9, 0.9)
		plates.add_child(b)
		plate_btns.append(b)
		var tw := create_tween().set_parallel(true)
		tw.tween_property(b, "modulate:a", 1.0, 0.16).set_delay(i * 0.05)
		tw.tween_property(b, "scale", Vector2.ONE, 0.2).set_delay(i * 0.05).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	timing = secs > 0
	timer_total = float(secs)
	timer_left = float(secs)
	_show("q")
	if timing:
		timer_bar.set_to(1.0, false)
		fx.vignette_to(Color(0.85, 0.18, 0.06), 0.5, 0.3, true)
		fx.pop_text(Vector2(640, 250), "BREATH!" if cid == "firedragon" else "FAST!", Ink.CINNABAR, 56, true)
		Sfx.cue("danger")
	var t0 := Time.get_ticks_msec()
	accepting = true
	waiting_answer.emit(q)
	var key: String = await answered
	accepting = false
	var ms := Time.get_ticks_msec() - t0
	if timing:
		fx.vignette_to(Color(0.85, 0.18, 0.06), 0.0, 0.3, true)
	timing = false
	timer_bar.visible = false
	var ok: bool = key == q.answer
	for i in plate_btns.size():
		var b := plate_btns[i]
		b.disabled = true
		var k: String = q.options[i].key
		if k == q.answer:
			b.add_theme_stylebox_override("disabled", Ink.box(Color("cfe3b4"), Color("4f7a2a")))
		elif k == key:
			b.add_theme_stylebox_override("disabled", Ink.box(Color("f0c4bb"), Ink.CINNABAR))
	if ok:
		var win_btn := plate_btns[q.options.map(func(o): return o.key).find(q.answer)]
		win_btn.pivot_offset = win_btn.size / 2.0
		create_tween().tween_property(win_btn, "scale", Vector2(1.06, 1.06), 0.1).set_trans(Tween.TRANS_BACK)
		Sfx.cue("right")
	else:
		Sfx.cue("wrong")
	return {"ok": ok, "timeout": key == "", "fast": ms < FAST_MS, "key": key}


func _on_plate(key: String) -> void:
	if accepting:
		accepting = false
		answered.emit(key)


func pick_move() -> String:
	var list := s.moves()
	for c in m_box.get_children():
		c.queue_free()
	move_btns.clear()
	var locked: int = DuelData.MOVE_ORDER.size() - Game.owned_moves().size()
	for i in list.size():
		var e: Dictionary = list[i]
		var mv: Dictionary = DuelData.MOVES[e.id]
		var b := Button.new()
		b.text = ("%s
%s" % [mv.glyph, mv.name]) if i >= 9 else ("%d  %s
%s" % [i + 1, mv.glyph, mv.name])  # two lines so no name is clipped
		b.icon = Game._tex("res://art/icons/%s.webp" % e.id)
		b.expand_icon = true
		b.add_theme_constant_override("icon_max_width", 36)
		b.add_theme_font_size_override("font_size", 16)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.custom_minimum_size = Vector2(158, 62)
		b.disabled = e.disabled
		b.tooltip_text = "needs 1 incense" if e.disabled else ""
		b.pressed.connect(_on_move.bind(e.id))
		b.pivot_offset = Vector2(82, 31)
		b.modulate.a = 0.0
		m_box.add_child(b)
		move_btns.append(b)
		create_tween().tween_property(b, "modulate:a", 1.0, 0.14).set_delay(i * 0.025)
	say("Right!  Choose your move." + ("   (erased moves return after 2 right answers in a row)" if cid == "scribe" and s.rules.st.erased.size() > 0 else "") + ("   %d more to unlock" % locked if locked > 0 and not Game.demo else ""))
	_show("m")
	accepting = false
	waiting_move.emit(list)
	var id: String = await move_chosen
	for b in move_btns:
		b.disabled = true
	return id


func _on_move(id: String) -> void:
	if m_box.visible:
		m_box.visible = false
		move_chosen.emit(id)


# ================= your move =================
func lunge_hero(to_x: float, secs := 0.16) -> void:
	var tw := create_tween()
	tw.tween_property(hero, "position:x", to_x, secs).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_IN)


func return_hero(secs := 0.32) -> void:
	var tw := create_tween()
	tw.tween_property(hero, "position", HERO_HOME, secs).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	await tw.finished
	set_pose("idle")


func do_move(mid: String, fast: bool) -> void:
	var m: Dictionary = DuelData.MOVES[mid]
	var heavy: bool = m.get("dmg", 0) >= 3
	var x := s.play(mid, fast)
	_show("i")
	for c in info_box.get_children():
		c.queue_free()
	say("You use  %s %s!" % [m.glyph, m.name])
	var landed: bool = x.d > 0 or (m.tag == "strike" and x.mood == "a")  # damage, or an armour plate / shell layer coming off
	var flashy: bool = (heavy and landed) or x.get("crit", false) or x.combo or x.won
	if flashy:
		await fx.cut_in(Game.portrait("you"), m.glyph, m.name)
	var tgt := foe_hit()
	match m.anim:
		"punch":
			set_pose("attack")
			lunge_hero(foe.position.x - 170.0)
			await wait(0.17)
		"slash":
			set_pose("attack")
			lunge_hero(foe.position.x - 230.0, 0.2)
			await wait(0.2)
			fx.slash(tgt, -32.0, 520.0)
			await wait(0.06)
		"throw":
			set_pose("cast")
			var tex_name: String = {"rock": "rock", "coin": "coins"}.get(mid, "")
			await fx.fly(hero_hand(), tgt, tex_name, 120.0, 0.5, 100.0, 720.0, Color.WHITE, "", Game._tex("res://art/icons/%s.webp" % mid) if tex_name == "" else null)
		"bolt":
			set_pose("cast")
			fx.burst(hero_hand(), "flame", Color(1, 0.8, 0.5, 0.9), 8, 160.0, 0.4, 0.05, -200.0, 60.0)
			await wait(0.18)
			await fx.fly(hero_hand(), tgt, "", 150.0, 0.42, 20.0, 360.0, Color.WHITE, "flame", Game._tex("res://art/icons/%s.webp" % mid))
		"ink":
			set_pose("cast")
			await wait(0.15)
			await fx.fly(hero_hand(), tgt, "inksplat", 110.0, 0.4, 50.0, 540.0, Color.WHITE, "inksplat")
		"sparkle":
			set_pose("cast")
			await wait(0.15)
			fx.burst(tgt + Vector2(0, -60), "petals", Color.WHITE, 16, 120.0, 1.2, 0.07, 90.0, 360.0, Vector2.DOWN)
		"petals":
			set_pose("cast")
			await fx.fly(hero_hand(), tgt, "", 100.0, 0.7, 70.0, 360.0, Color.WHITE, "petals", Game._tex("res://art/icons/poem.webp"))
			fx.burst(tgt, "petals", Color.WHITE, 22, 260.0, 1.3, 0.08, 120.0, 360.0)
		"taunt":
			lunge_hero(foe.position.x - 330.0, 0.25)
			await wait(0.25)
			fx.pop_text(tgt + Vector2(0, -110), "嘲!", Ink.CINNABAR, 64, true)
			fx.ring(tgt, 300.0)
		"dance":
			set_pose("cast")
			var tw := create_tween()
			tw.tween_property(hero, "scale:x", -1.0, 0.15)
			tw.tween_property(hero, "scale:x", 1.0, 0.15)
			tw.tween_property(hero, "scale:x", -1.0, 0.15)
			tw.tween_property(hero, "scale:x", 1.0, 0.15)
			fx.burst(hero_center(), "petals", Color.WHITE, 20, 220.0, 1.0, 0.06, 0.0, 360.0)
			await wait(0.65)
			await fx.fly(hero_hand(), tgt, "petals", 90.0, 0.5, 40.0, 360.0)
	await impact(x, m)
	await return_hero()
	say("")


func impact(x: Dictionary, m: Dictionary) -> void:
	var pos := foe_hit()
	var heavy: bool = m.get("dmg", 0) >= 3
	var crit: bool = x.get("crit", false)
	var color := Color(1, 1, 1, 0.9)
	if m.anim == "bolt":
		color = Color(1, 0.7, 0.4, 0.95)
	var strike: bool = m.tag == "strike"
	var landed: bool = x.d > 0 or (strike and x.mood == "a")
	var chip: bool = strike and x.d == 0 and landed
	if x.has("sfx"):
		Sfx.cue(x.sfx)
	if strike and not landed:  # deflected, missed or absorbed: a small spark, no hit-stop, no knockback
		fx.ring(pos, 170.0, Color(1, 1, 1, 0.8))
		fx.burst(pos, "iceshard", Color(1, 1, 1, 0.8), 5, 200.0, 0.4, 0.04)
		fx.pop_text(pos + Vector2(10, -40), "躲" if cid == "fox" else "挡", Ink.DIM, 44)
		fx.shake(3.0)
	elif strike:
		if x.won:  # the finishing blow: long freeze, then slow motion and a push-in
			fx.cam_to(foe_center(), 1.4, 0.35)
			fx.speedlines(1.2, 1.0)
			await fx.hit_stop(0.22)
			fx.slowmo(0.2, 0.9)
		else:
			await fx.hit_stop(0.05 if chip else (0.12 if heavy else 0.07))
		fx.flash_sprite(foe, 0.2)
		var big_hit: bool = heavy and not chip
		fx.burst(pos, "inksplat", color, 16 if big_hit else (6 if chip else 10), 520.0 if big_hit else 380.0, 0.7, 0.14)
		fx.ring(pos, 460.0 if big_hit else (220.0 if chip else 320.0), Color(1, 1, 1, 0.9))
		if not chip:
			fx.splat(pos + Vector2(randf_range(-40, 40), randf_range(-40, 50)), 190.0 if heavy else 130.0, Color(1, 1, 1, 0.6), 1.0)
		fx.shake(18.0 if big_hit else (6.0 if chip else 10.0))
		foe.flinch(0.25)
		var kb := create_tween()
		kb.tween_property(foe, "position:x", FOE_HOME.x + (34.0 if big_hit else (8.0 if chip else 18.0)), 0.06)
		kb.tween_property(foe, "position:x", FOE_HOME.x, 0.3).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)
		Sfx.cue("hit_heavy" if big_hit else "hit")
	elif x.d != 0 or m.tag == "charm" or m.tag == "praise":
		fx.burst(pos, "petals", Color.WHITE, 8, 160.0, 0.9, 0.06, 100.0)
	if crit and not x.won:
		fx.speedlines(0.7)
		fx.slowmo(0.3, 0.45)
		fx.vignette_to(Color(0.95, 0.75, 0.2), 0.45, 0.2)
		fx.stamp("暴击", "CRITICAL", Ink.CINNABAR, 0.35, 150)
		fx.screen_flash(0.5, 0.2)
	if x.d > 0:
		var at := foe_center() + Vector2(0, 30) if x.won else pos + Vector2(40, -80)  # the finisher zooms in: keep the number on the body
		fx.pop_text(at, "-%d%s" % [x.d, "★" if crit else ""], Color("fff2c0") if crit else Color.WHITE, 56, crit or heavy)
	elif x.d < 0:
		fx.pop_text(pos + Vector2(40, -80), "+%d" % -x.d, Color("9ad07a"), 48)
	if x.combo:
		fx.pop_text(hero_center() + Vector2(140, -190), "连击 +1", Ink.GOLD, 40, true)
	foe_bar.set_to(s.frac())
	refresh_chips()
	if x.won:
		return
	speak_async(x.line)
	await wait(0.55)
	if x.phase != null:
		await phase_change(x.phase)


func speak_async(line: Array) -> void:
	speak(line, 1.5)


func phase_change(ph: Dictionary) -> void:
	fx.shake(22.0)
	fx.stamp("擦", ph.line[1], Color("2b1f2a"), 1.0, 220)
	fx.vignette_to(Color(0.05, 0.0, 0.08), 0.6, 0.4)
	var tw := create_tween()
	tw.tween_property(bg, "modulate", Color(0.62, 0.55, 0.66), 0.8)
	Sfx.cue("roar")
	await wait(1.6)
	await speak(ph.line, 1.5)
	refresh_chips()


# ================= their attack =================
func do_wrong(q: Dictionary, r: Dictionary) -> void:
	var w: String = q.answer
	var reveal := w
	if Game.lex.has(w):
		reveal = "%s %s: %s" % [w, Game.pinyin(w), Quiz.gloss(Game, w)]
	say("%s It was  %s" % ["Too slow!" if r.timeout else "Wrong!", reveal])
	_show("i")
	for c in info_box.get_children():
		c.queue_free()
	speak_async(d.atk)
	var cost := s.answered_wrong()
	refresh_combo()
	await foe_attack(cost)
	refresh_hearts()
	refresh_chips()
	say("")


func telegraph(cost: int) -> void:
	foe.freeze = true
	foe.busy = true
	var tw := create_tween().set_parallel(true)
	tw.tween_property(foe, "position:x", FOE_HOME.x + 26.0, 0.5).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(foe, "scale", Vector2(1.07, 1.07), 0.5)
	fx.vignette_to(Color(0.75, 0.1, 0.05), 0.35, 0.3)
	fx.pop_text(hero_center() + Vector2(0, -190), "危" if cost >= 2 else "!", Ink.CINNABAR, 70, true)
	fx.flash_sprite(foe, 0.4, Color(1, 0.5, 0.3))
	Sfx.cue("telegraph")
	await wait(0.55)


func foe_attack(cost: int) -> void:
	await telegraph(cost)
	var style: String = d.attack
	if style == "breath" and cost < 2:
		style = "charge"
	match style:
		"charge", "dash":
			foe.texture = foe.attack_tex if foe.attack_tex else foe.texture
			var fast: bool = style == "dash"
			if fast:
				for k in 3:
					var ghost := TextureRect.new()
					ghost.texture = foe.texture
					ghost.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
					ghost.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
					ghost.position = foe.position
					ghost.size = FOE_SIZE
					ghost.modulate = Color(1, 1, 1, 0.4)
					ghost.z_index = 4
					world.add_child(ghost)
					var gt := create_tween()
					gt.tween_property(ghost, "position:x", HERO_HOME.x + 170.0, 0.12 + k * 0.03)
					gt.tween_property(ghost, "modulate:a", 0.0, 0.2)
					gt.tween_callback(ghost.queue_free)
			var tw := create_tween()
			tw.tween_property(foe, "position:x", HERO_HOME.x + 190.0, 0.12 if fast else 0.17).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_IN)
			await tw.finished
			if fast:
				fx.slash(hero_center(), 30.0, 400.0, Color(1, 0.9, 0.9))
			await hurt_hero(cost)
			var back := create_tween().set_parallel(true)
			back.tween_property(foe, "position:x", FOE_HOME.x, 0.4).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
			back.tween_property(foe, "scale", Vector2.ONE, 0.3)
			await back.finished
		"breath":
			foe.texture = foe.attack_tex if foe.attack_tex else foe.texture
			var mouth := foe.position + FOE_SIZE * Vector2(0.18, 0.33)
			fx.burst(mouth, "flame", Color(1, 0.7, 0.4, 0.9), 14, 260.0, 0.5, 0.07, -120.0, 50.0, Vector2.LEFT)
			await wait(0.2)
			for k in 7:
				fx.fly(mouth, hero_center() + Vector2(randf_range(-30, 40), randf_range(-70, 80)), "flame", 150.0, 0.5, 30.0, randf_range(-120, 120), Color.WHITE, "flame")
				await wait(0.06)
			await wait(0.42)
			await hurt_hero(cost)
		"ink", "water", "ice":
			foe.texture = foe.attack_tex if foe.attack_tex else foe.texture
			var tex_name: String = {"ink": "inksplat", "water": "water", "ice": "iceshard"}[style]
			var n: int = {"ink": 5, "water": 7 if cost >= 2 else 4, "ice": 4}[style]
			var src := foe.position + FOE_SIZE * Vector2(0.3, 0.3)
			for k in n:
				fx.fly(src, hero_center() + Vector2(randf_range(-30, 40), randf_range(-80, 80)), tex_name, 130.0, 0.46 if style == "ice" else 0.55, 60.0 if style != "ice" else 10.0, randf_range(-540, 540), Color.WHITE, tex_name if style == "ink" else "")
				await wait(0.07)
			await wait(0.45)
			await hurt_hero(cost)
	foe.texture = foe.idle[0] if foe.idle.size() > 0 else foe.texture
	foe.busy = false
	foe.freeze = false
	foe.scale = Vector2.ONE
	foe.position = FOE_HOME


func hurt_hero(cost: int) -> void:
	await fx.hit_stop(0.1 if cost < 2 else 0.16)
	set_pose("hurt")
	fx.flash_sprite(hero, 0.25, Color(1, 0.35, 0.3))
	fx.shake(18.0 if cost >= 2 else 12.0)
	fx.vignette_to(Color(0.8, 0.05, 0.03), 0.6, 0.15)
	fx.splat(hero_center() + Vector2(20, -20), 200.0, Color(1, 0.5, 0.45, 0.9))
	fx.burst(hero_center(), "inksplat", Color(1, 0.6, 0.55, 0.9), 12, 360.0, 0.6, 0.1)
	fx.pop_text(hero_center() + Vector2(0, -150), "-%d" % cost, Color("ff8a78"), 60, cost >= 2)
	Sfx.cue("hurt")
	var kb := create_tween()
	kb.tween_property(hero, "position:x", HERO_HOME.x - 55.0, 0.07)
	kb.tween_property(hero, "position:x", HERO_HOME.x, 0.4).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)
	for i in cost:
		refresh_hearts(s.mine + i)
	await wait(0.6)
	if not s.lost():
		set_pose("idle")


# ================= the end =================
func finish(won: bool) -> void:
	if won:
		Game.pay_duel_reward()  # the daily challenge or the review boss, if this was one
	ended = true
	foe.freeze = true
	if won:
		Sfx.cue("win")
		await wait(0.9)
		var m := foe.material as ShaderMaterial
		var tw := create_tween()
		tw.tween_method(func(v): m.set_shader_parameter("dissolve", v), 0.0, 1.0, 1.9)
		for k in 6:
			fx.burst(foe_center() + Vector2(randf_range(-120, 120), randf_range(-140, 120)), "inksplat", Color(1, 1, 1, 0.85), 8, 240.0, 1.0, 0.09, -60.0, 360.0)
			await wait(0.28)
		await tw.finished
		fx.stamp("胜", "VICTORY", Ink.CINNABAR, 1.0, 230)
		fx.cam_home(0.8)
		speak_async(d.win)
		await wait(1.6)
		if not Game.demo:
			Game.S.adv.duels[cid] = int(Game.S.adv.duels.get(cid, 0)) + 1
			Game.save()
	else:
		Sfx.cue("lose")
		set_pose("hurt")
		fx.slowmo(0.35, 0.7)
		var tw := create_tween().set_parallel(true)
		tw.tween_property(hero, "rotation", deg_to_rad(80), 0.9).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
		tw.tween_property(hero, "position:y", HERO_HOME.y + 70.0, 0.9)
		fx.vignette_to(Color(0, 0, 0), 0.8, 0.8, true)
		await wait(0.9)
		fx.stamp("败", "DEFEATED", Color("2b1f2a"), 1.0, 230)
		speak_async(d.lose)
		await wait(1.8)
	show_result(won)
	finished.emit(won)


func show_result(won: bool) -> void:
	_show("i")
	for c in info_box.get_children():
		c.queue_free()
	info_box.add_child(_label("VICTORY" if won else "DEFEATED", 34, Ink.CINNABAR if won else Ink.INK))
	var line := "You kept %d of %d hearts." % [s.mine, s.hearts] if won else "Review your words and try again."
	info_box.add_child(_label("%s   %d right · best combo ×%d" % [line, s.right, s.best], 20))
	var gained: Array = Game.owned_moves().filter(func(id): return not owned_before.has(id))
	for id in gained:
		info_box.add_child(_label("New move: %s %s" % [DuelData.MOVES[id].glyph, DuelData.MOVES[id].name], 20, Ink.GOLD))
	var b := Button.new()
	b.text = "Continue" if won else "Back"
	b.custom_minimum_size = Vector2(200, 44)
	b.pressed.connect(_leave)
	info_box.add_child(b)
	say("")
