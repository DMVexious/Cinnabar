class_name DuelFX
extends Node
## Presentation toolkit for duels: hit-stop, slow motion, camera punch/shake, ink splats, particles, projectiles, stamps.
## All art comes from res://art/vfx (generated ink-wash sprites); nothing here draws pictures in code.
## `world` is the Node2D the camera sees (1280x720 space); `over` is a CanvasLayer above the HUD for full-screen effects.

var world: Node2D
var over: CanvasLayer
var cam: Camera2D
var vignette: ColorRect
var speed: TextureRect
var white: ColorRect
var black: ColorRect
var shake_amp := 0.0
var _vig := 0.0
var _tex := {}
var _last_ms := 0
var _cam_tw: Tween
const HOME := Vector2(640, 360)


func setup(w: Node2D, o: CanvasLayer, c: Camera2D) -> void:
	world = w
	over = o
	cam = c
	cam.position = HOME
	var vm := ShaderMaterial.new()
	vm.shader = load("res://shaders/vignette.gdshader")
	vignette = ColorRect.new()
	vignette.set_anchors_preset(Control.PRESET_FULL_RECT)
	vignette.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vignette.material = vm
	over.add_child(vignette)
	speed = TextureRect.new()
	speed.texture = tex("speed")
	speed.set_anchors_preset(Control.PRESET_FULL_RECT)
	speed.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	speed.stretch_mode = TextureRect.STRETCH_SCALE
	speed.mouse_filter = Control.MOUSE_FILTER_IGNORE
	speed.modulate.a = 0.0
	over.add_child(speed)
	white = ColorRect.new()
	white.set_anchors_preset(Control.PRESET_FULL_RECT)
	white.color = Color(1, 1, 1, 0)
	white.mouse_filter = Control.MOUSE_FILTER_IGNORE
	over.add_child(white)
	_last_ms = Time.get_ticks_msec()


func tex(n: String) -> Texture2D:
	if not _tex.has(n):
		_tex[n] = Game._tex("res://art/vfx/%s.webp" % n)
	return _tex[n]


## A wait that is not stretched by slow motion or hit-stop.
func rt(sec: float) -> Signal:
	return get_tree().create_timer(sec, true, false, true).timeout


func _process(_dt: float) -> void:
	var now := Time.get_ticks_msec()
	var dt := minf((now - _last_ms) / 1000.0, 0.1)
	_last_ms = now
	if shake_amp > 0.2:
		cam.offset = Vector2(randf_range(-1, 1), randf_range(-1, 1)) * shake_amp
		shake_amp = maxf(0.0, shake_amp - (shake_amp * 7.0 + 8.0) * dt)
	elif cam.offset != Vector2.ZERO:
		cam.offset = Vector2.ZERO


func shake(amp: float) -> void:
	shake_amp = maxf(shake_amp, amp)


## Freeze the game for a moment on impact. The longer the stop, the heavier the hit.
func hit_stop(sec: float) -> void:
	Engine.time_scale = 0.02
	await rt(sec)
	Engine.time_scale = 1.0


func slowmo(scale: float, sec: float) -> void:
	Engine.time_scale = scale
	await rt(sec)
	Engine.time_scale = 1.0


## Camera moves toward `target` (a point in world space) and zooms; call cam_home to return.
func cam_to(target: Vector2, zoom: float, secs: float) -> void:
	if _cam_tw:
		_cam_tw.kill()
	_cam_tw = create_tween().set_parallel(true).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_cam_tw.tween_property(cam, "position", HOME.lerp(target, 0.45), secs)
	_cam_tw.tween_property(cam, "zoom", Vector2.ONE * zoom, secs)


func cam_home(secs := 0.4) -> void:
	if _cam_tw:
		_cam_tw.kill()
	_cam_tw = create_tween().set_parallel(true).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN_OUT)
	_cam_tw.tween_property(cam, "position", HOME, secs)
	_cam_tw.tween_property(cam, "zoom", Vector2.ONE, secs)


func flash_sprite(ci: CanvasItem, secs := 0.18, color := Color.WHITE) -> void:
	var m := ci.material as ShaderMaterial
	if m == null:
		return
	m.set_shader_parameter("flash_color", color)
	m.set_shader_parameter("flash", 1.0)
	create_tween().tween_method(func(v): m.set_shader_parameter("flash", v), 1.0, 0.0, secs)


func screen_flash(a := 0.7, secs := 0.25) -> void:
	white.color.a = a
	create_tween().tween_property(white, "color:a", 0.0, secs)


func speedlines(secs := 0.6, a := 0.85) -> void:
	speed.modulate.a = a
	var tw := create_tween()
	tw.tween_interval(secs * 0.4)
	tw.tween_property(speed, "modulate:a", 0.0, secs * 0.6)


## tint = danger red, crit gold, defeat black. Fades back to 0 by itself unless hold is true.
func vignette_to(tint: Color, strength: float, secs := 0.25, hold := false) -> void:
	var m := vignette.material as ShaderMaterial
	m.set_shader_parameter("tint", tint)
	var set_v := func(v: float):  # remember the value: get_shader_parameter returns null until it was set once
		_vig = v
		m.set_shader_parameter("strength", v)
	var tw := create_tween()
	tw.tween_method(set_v, _vig, strength, secs)
	if not hold:
		tw.tween_method(set_v, strength, 0.0, secs * 2.5)


func burst(pos: Vector2, tex_name: String, color := Color.WHITE, amount := 14, speed_px := 420.0, life := 0.7, scl := 0.16, gravity := 800.0, spread := 180.0, dir := Vector2.UP) -> void:
	var p := CPUParticles2D.new()
	p.texture = tex(tex_name)
	p.position = pos
	p.z_index = 40
	p.amount = amount
	p.lifetime = life
	p.one_shot = true
	p.explosiveness = 0.95
	p.direction = dir
	p.spread = spread
	p.initial_velocity_min = speed_px * 0.45
	p.initial_velocity_max = speed_px
	p.gravity = Vector2(0, gravity)
	p.scale_amount_min = scl * 0.55
	p.scale_amount_max = scl
	p.angle_min = -180.0
	p.angle_max = 180.0
	p.angular_velocity_min = -280.0
	p.angular_velocity_max = 280.0
	p.color = color
	var ramp := Gradient.new()
	ramp.set_color(0, Color(1, 1, 1, 1))
	ramp.set_color(1, Color(1, 1, 1, 0))
	p.color_ramp = ramp
	world.add_child(p)
	p.emitting = true
	get_tree().create_timer(life + 0.3, true, false, true).timeout.connect(p.queue_free)


## A flying sprite along a parabola. Awaitable. trail = vfx name for a particle tail.
func fly(from: Vector2, to: Vector2, tex_name: String, size: float, secs: float, arc := 0.0, spin := 0.0, tint := Color.WHITE, trail := "", icon: Texture2D = null) -> void:
	var s := Sprite2D.new()
	s.texture = icon if icon else tex(tex_name)
	if s.texture == null:
		await get_tree().create_timer(secs).timeout
		return
	s.position = from
	s.scale = Vector2.ONE * size / float(maxi(s.texture.get_width(), 1))
	s.modulate = tint
	s.z_index = 45
	world.add_child(s)
	var tp: CPUParticles2D
	if trail != "":
		tp = CPUParticles2D.new()
		tp.texture = tex(trail)
		tp.local_coords = false
		tp.amount = 18
		tp.lifetime = 0.4
		tp.scale_amount_min = 0.05
		tp.scale_amount_max = 0.11
		tp.initial_velocity_max = 40.0
		tp.gravity = Vector2.ZERO
		tp.color = tint
		var ramp := Gradient.new()
		ramp.set_color(0, Color(1, 1, 1, 0.9))
		ramp.set_color(1, Color(1, 1, 1, 0))
		tp.color_ramp = ramp
		s.add_child(tp)
		tp.emitting = true
	var tw := create_tween()
	tw.tween_method(func(t: float):
		s.position = from.lerp(to, t) + Vector2(0, -arc * 4.0 * t * (1.0 - t))
		s.rotation = deg_to_rad(spin * t), 0.0, 1.0, secs)
	await tw.finished
	if tp:
		tp.emitting = false
		tp.reparent(world)
		get_tree().create_timer(0.5, true, false, true).timeout.connect(tp.queue_free)
	s.queue_free()


## A decal that stays a moment: ink splats on impact.
func splat(pos: Vector2, size := 220.0, tint := Color(1, 1, 1, 0.9), life := 2.4) -> void:
	var t := tex("inksplat")
	if t == null:
		return
	var s := Sprite2D.new()
	s.texture = t
	s.position = pos
	s.rotation = randf() * TAU
	s.scale = Vector2.ONE * size * 0.5 / float(t.get_width())
	s.modulate = tint
	s.z_index = 12
	world.add_child(s)
	var tw := create_tween()
	tw.tween_property(s, "scale", Vector2.ONE * size / float(t.get_width()), 0.12).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_interval(life)
	tw.tween_property(s, "modulate:a", 0.0, 0.8)
	tw.tween_callback(s.queue_free)


func ring(pos: Vector2, size := 420.0, tint := Color.WHITE) -> void:
	var t := tex("ring")
	if t == null:
		return
	var s := Sprite2D.new()
	s.texture = t
	s.position = pos
	s.scale = Vector2.ONE * size * 0.2 / float(t.get_width())
	s.modulate = tint
	s.z_index = 44
	world.add_child(s)
	var tw := create_tween().set_parallel(true)
	tw.tween_property(s, "scale", Vector2.ONE * size / float(t.get_width()), 0.32).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_OUT)
	tw.tween_property(s, "modulate:a", 0.0, 0.32)
	tw.chain().tween_callback(s.queue_free)


## Calligraphy slash that sweeps across `pos` at `angle` degrees.
func slash(pos: Vector2, angle := -35.0, size := 460.0, tint := Color.WHITE) -> void:
	var t := tex("slash")
	if t == null:
		return
	var s := Sprite2D.new()
	s.texture = t
	s.position = pos
	s.rotation = deg_to_rad(angle)
	var k := size / float(t.get_width())
	s.scale = Vector2(k * 0.3, k)
	s.modulate = Color(tint, 0.0)
	s.z_index = 46
	world.add_child(s)
	var tw := create_tween().set_parallel(true)
	tw.tween_property(s, "scale:x", k * 1.15, 0.14).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_OUT)
	tw.tween_property(s, "modulate:a", 1.0, 0.05)
	tw.chain().tween_property(s, "modulate:a", 0.0, 0.2)
	tw.chain().tween_callback(s.queue_free)


## Floating number / word that rises from `pos`. big = crit scale.
func pop_text(pos: Vector2, text: String, color := Color.WHITE, size := 54, big := false) -> void:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", Ink.font())
	l.add_theme_font_size_override("font_size", size * (1.5 if big else 1.0))
	l.add_theme_color_override("font_color", color)
	l.add_theme_color_override("font_outline_color", Color(Ink.INK, 0.95))
	l.add_theme_constant_override("outline_size", 10)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.custom_minimum_size = Vector2(520, 0)
	l.size = Vector2(520, 100)
	l.position = pos - Vector2(260, 40)
	l.z_index = 60
	l.pivot_offset = Vector2(260, 40)
	l.scale = Vector2(0.3, 0.3)
	world.add_child(l)
	var tw := create_tween().set_parallel(true)
	tw.tween_property(l, "scale", Vector2.ONE * (1.25 if big else 1.0), 0.18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(l, "position:y", l.position.y - 90, 0.9).set_ease(Tween.EASE_OUT)
	tw.chain().tween_property(l, "modulate:a", 0.0, 0.35)
	tw.chain().tween_callback(l.queue_free)


func fade_black(from_a: float, to_a: float, secs: float) -> void:
	if black == null:
		black = ColorRect.new()
		black.set_anchors_preset(Control.PRESET_FULL_RECT)
		black.color = Color(0, 0, 0, 0)
		black.mouse_filter = Control.MOUSE_FILTER_IGNORE
		over.add_child(black)
		over.move_child(black, 0)
	black.color.a = from_a
	create_tween().tween_property(black, "color:a", to_a, secs)


## Persona-style cut-in for heavy moves: a diagonal cinnabar band sweeps in with the hero and the move's glyph.
func cut_in(portrait: Texture2D, glyph: String, move_name: String) -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	over.add_child(root)
	var band := ColorRect.new()
	band.color = Color(Ink.CINNABAR, 0.94)
	band.size = Vector2(1900, 250)
	band.pivot_offset = band.size / 2.0
	band.rotation = deg_to_rad(-7)
	band.position = Vector2(-2200, 235)
	root.add_child(band)
	var edge := ColorRect.new()
	edge.color = Color(Ink.INK, 0.9)
	edge.size = Vector2(1900, 12)
	edge.position = Vector2(0, 250)
	band.add_child(edge)
	var edge2 := ColorRect.new()
	edge2.color = Color(Ink.INK, 0.9)
	edge2.size = Vector2(1900, 12)
	edge2.position = Vector2(0, -12)
	band.add_child(edge2)
	if portrait:
		var face := TextureRect.new()
		face.texture = portrait
		face.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		face.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		face.size = Vector2(430, 430)
		face.position = Vector2(330, -120)
		band.add_child(face)
	var g := Label.new()
	g.text = glyph
	g.add_theme_font_override("font", Ink.font())
	g.add_theme_font_size_override("font_size", 210)
	g.add_theme_color_override("font_color", Color(Ink.PAPER))
	g.add_theme_color_override("font_outline_color", Color(Ink.INK, 0.9))
	g.add_theme_constant_override("outline_size", 12)
	g.position = Vector2(820, -6)
	band.add_child(g)
	var n := Label.new()
	n.text = move_name
	n.add_theme_font_override("font", Ink.font())
	n.add_theme_font_size_override("font_size", 46)
	n.add_theme_color_override("font_color", Color(Ink.PAPER))
	n.add_theme_color_override("font_outline_color", Color(Ink.INK, 0.9))
	n.add_theme_constant_override("outline_size", 8)
	n.position = Vector2(1080, 90)
	band.add_child(n)
	speedlines(0.6, 0.7)
	var tw := create_tween()
	tw.tween_property(band, "position:x", -150.0, 0.14).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_OUT)
	await rt(0.5)
	var out := create_tween()
	out.tween_property(band, "position:x", 1500.0, 0.14).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_IN)
	await out.finished
	root.queue_free()


## Big stamped word across the screen (title card, phase change, VICTORY...).
func stamp(zh: String, en := "", color := Ink.CINNABAR, hold := 0.9, size := 190) -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	over.add_child(root)
	var splat_t := tex("inksplat")
	if splat_t:  # behind the lettering
		var sp := TextureRect.new()
		sp.texture = splat_t
		sp.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		sp.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		sp.size = Vector2(760, 520)
		sp.position = Vector2(640, 360) - sp.size / 2.0
		sp.modulate = Color(1, 1, 1, 0.55)
		root.add_child(sp)
	var box := VBoxContainer.new()
	box.set_anchors_preset(Control.PRESET_CENTER)
	box.grow_horizontal = Control.GROW_DIRECTION_BOTH
	box.grow_vertical = Control.GROW_DIRECTION_BOTH
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	root.add_child(box)
	var l := Label.new()
	l.text = zh
	l.add_theme_font_override("font", Ink.font())
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.add_theme_color_override("font_outline_color", Color(1, 0.97, 0.9))
	l.add_theme_constant_override("outline_size", 14)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(l)
	if en != "":
		var e := Label.new()
		e.text = en
		e.add_theme_font_override("font", Ink.font())
		e.add_theme_font_size_override("font_size", 34)
		e.add_theme_color_override("font_color", Ink.INK)
		e.add_theme_color_override("font_outline_color", Color(1, 0.97, 0.9))
		e.add_theme_constant_override("outline_size", 8)
		e.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		box.add_child(e)
	box.pivot_offset = Vector2(640, 360)
	box.scale = Vector2(2.6, 2.6)
	box.modulate.a = 0.0
	var tw := create_tween()
	tw.tween_property(box, "scale", Vector2.ONE, 0.16).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_IN)
	tw.parallel().tween_property(box, "modulate:a", 1.0, 0.1)
	tw.tween_callback(func():
		shake(14.0)
		screen_flash(0.35, 0.18))
	tw.tween_interval(hold)
	tw.tween_property(root, "modulate:a", 0.0, 0.35)
	tw.tween_callback(root.queue_free)
