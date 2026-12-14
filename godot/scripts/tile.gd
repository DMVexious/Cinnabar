class_name Tile
extends Control
## A character card. On the board it floats, tilts with the drag, lifts off its shadow when held and pops in when made.
## mini = the small version in the inventory list (no floating, no dragging).

signal pressed(tile: Tile, ev: InputEventMouseButton)
signal double_clicked(tile: Tile)
signal right_clicked(tile: Tile)

const SIZE := Vector2(78, 92)
const MINI := Vector2(62, 72)
const RARITY_COLOR := [Color("8a7d6a"), Color("5b7f2c"), Color("2f6f8f"), Color("7a4aa8"), Color("c9a227")]

var item := ""
var mini := false
var fresh := false
var busy := false
var dragging := false
var forging := false
var hl := false  # another tile is about to be dropped on this one
var vel := Vector2.ZERO
var body: Control
var glyph: Label
var pinyin: Label
var _t := randf() * 10.0
var _hover := false
var _lift := 0.0
var _flash := 0.0
var _tw: Tween


func setup(it: String, is_mini := false, is_fresh := false) -> Tile:
	item = it
	mini = is_mini
	fresh = is_fresh
	custom_minimum_size = MINI if mini else SIZE
	size = custom_minimum_size
	mouse_filter = Control.MOUSE_FILTER_STOP
	body = Control.new()
	body.size = size
	body.pivot_offset = size / 2.0
	body.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.draw.connect(_draw_body)
	add_child(body)
	glyph = Label.new()
	glyph.text = item
	glyph.add_theme_font_override("font", Ink.font())
	glyph.add_theme_font_size_override("font_size", _glyph_size())
	glyph.add_theme_color_override("font_color", Ink.INK)
	glyph.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	glyph.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	glyph.size = Vector2(size.x, size.y - 22)
	glyph.position = Vector2(0, 4)
	glyph.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.add_child(glyph)
	pinyin = Label.new()
	pinyin.text = Game.pinyin(item)
	pinyin.add_theme_font_override("font", Ink.font())
	pinyin.add_theme_font_size_override("font_size", 11 if mini else 13)
	pinyin.add_theme_color_override("font_color", Ink.DIM)
	pinyin.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pinyin.size = Vector2(size.x, 18)
	pinyin.position = Vector2(0, size.y - 22)
	pinyin.clip_text = true
	pinyin.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.add_child(pinyin)
	mouse_entered.connect(func(): _hover = true)
	mouse_exited.connect(func(): _hover = false)
	return self


func _glyph_size() -> int:
	var n := item.length()
	var base := 30 if mini else 40
	return base if n <= 1 else (int(base * 0.74) if n == 2 else int(base * 0.56))


func rarity() -> int:
	return Game.rarity_index(item)


func edge_color() -> Color:
	var d: Dictionary = Game.S.discovered.get(item, {})
	return Ink.TYPE_COLOR.get(d.get("type", "START"), Ink.DIM)


func _draw_body() -> void:
	var r := Rect2(Vector2.ZERO, size)
	var rc: Color = RARITY_COLOR[rarity()]
	# soft drop shadow, further away the higher the card is lifted
	var so := Vector2(3, 4) + Vector2(5, 9) * _lift
	body.draw_style_box(Ink.box(Color(Ink.INK, 0.22 - 0.06 * _lift), Color.TRANSPARENT, 10, 0), Rect2(r.position + so, r.size))
	var fill := Color(1, 0.975, 0.91).lerp(Color.WHITE, _flash)
	var border: Color = rc if rarity() > 0 else Color(Ink.INK, 0.5)
	body.draw_style_box(Ink.box(fill, border, 10, 0), r)
	if rarity() >= 2:  # a glow band for the rarer items
		body.draw_rect(Rect2(6, 5, size.x - 12, 3), Color(rc, 0.55))
	# link type marker, top right
	body.draw_colored_polygon(PackedVector2Array([Vector2(size.x - 6, 7), Vector2(size.x - 12, 13), Vector2(size.x - 6, 19), Vector2(size.x, 13)]), Color(edge_color(), 0.9))
	if fresh:
		body.draw_circle(Vector2(9, 11), 5.0, Ink.CINNABAR)
	if not mini and Game.S.discovered.get(item, {}).get("ai", false):  # made by the AI
		body.draw_string(Ink.font(), Vector2(size.x / 2.0 - 8.0, 15.0), "AI", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Ink.BLUE)


func set_fresh(v: bool) -> void:
	fresh = v
	body.queue_redraw()


func pop_in(delay := 0.0) -> void:
	body.scale = Vector2.ZERO
	body.modulate.a = 0.0
	if _tw:
		_tw.kill()
	_tw = create_tween().set_parallel(true)
	_tw.tween_property(body, "scale", Vector2(1.18, 1.18), 0.16).set_delay(delay).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tw.tween_property(body, "modulate:a", 1.0, 0.1).set_delay(delay)
	_tw.chain().tween_property(body, "scale", Vector2.ONE, 0.14)


func flash(secs := 0.25) -> void:
	_flash = 1.0
	create_tween().tween_property(self, "_flash", 0.0, secs)


func shake_it() -> void:
	var tw := create_tween()
	for i in 6:
		tw.tween_property(body, "position:x", (8.0 if i % 2 == 0 else -8.0) * (1.0 - i / 6.0), 0.045)
	tw.tween_property(body, "position:x", 0.0, 0.05)


func vanish(secs := 0.14) -> void:
	busy = true
	var tw := create_tween().set_parallel(true)
	tw.tween_property(body, "scale", Vector2(0.2, 0.2), secs).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	tw.tween_property(body, "modulate:a", 0.0, secs)
	tw.chain().tween_callback(queue_free)


func _process(dt: float) -> void:
	_t += dt
	var want_lift := 1.0 if dragging else (0.8 if hl else (0.35 if _hover and not mini else 0.0))
	_lift = lerpf(_lift, want_lift, 1.0 - exp(-14.0 * dt))
	if not mini:
		var bob := 0.0 if (dragging or forging) else sin(_t * 1.7) * 2.2
		body.position.y = bob - _lift * 7.0
		var tilt := clampf(vel.x * 0.00085, -0.32, 0.32) if dragging else (sin(_t * 1.1) * 0.012)
		body.rotation = lerpf(body.rotation, tilt, 1.0 - exp(-12.0 * dt))
		var sc := 1.0 + _lift * 0.09 + (sin(_t * 18.0) * 0.03 if forging else 0.0)
		if _tw == null or not _tw.is_running():
			body.scale = body.scale.lerp(Vector2.ONE * sc, 1.0 - exp(-16.0 * dt))
	elif _hover:
		body.scale = body.scale.lerp(Vector2(1.06, 1.06), 1.0 - exp(-16.0 * dt))
	else:
		body.scale = body.scale.lerp(Vector2.ONE, 1.0 - exp(-16.0 * dt))
	body.queue_redraw()


func _gui_input(ev: InputEvent) -> void:
	if ev is InputEventMouseButton and ev.pressed:
		if ev.button_index == MOUSE_BUTTON_LEFT:
			if ev.double_click:
				double_clicked.emit(self)
			else:
				_hold(ev.global_position)
				pressed.emit(self, ev)
		elif ev.button_index == MOUSE_BUTTON_RIGHT:
			right_clicked.emit(self)
			accept_event()
	elif ev is InputEventMouseButton and ev.button_index == MOUSE_BUTTON_LEFT:
		_hold_id += 1  # released: no long-press
	elif ev is InputEventMouseMotion and _hold_at.distance_to(ev.global_position) > 12.0:
		_hold_id += 1  # moved: it is a drag, not a long-press


## Long-press (touchpads, touch screens): holding still for HOLD_SEC counts as a right-click.
const HOLD_SEC := 0.6
var _hold_id := 0
var _hold_at := Vector2.ZERO


func _hold(at: Vector2) -> void:
	_hold_id += 1
	_hold_at = at
	var id := _hold_id
	await get_tree().create_timer(HOLD_SEC).timeout
	if id == _hold_id and is_inside_tree():
		_hold_id += 1
		right_clicked.emit(self)
