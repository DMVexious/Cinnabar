extends Node
## Drives the forge with REAL synthetic mouse input (press, drag, release, double-click) and screenshots the moments.
## godot --path godot res://tests/forgeshot.tscn   (needs a window)

var m: Node
var fails := 0


func rt(s: float) -> Signal:
	return get_tree().create_timer(s, true, false, true).timeout


func snap(name: String) -> void:
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/forge_%s.png" % [dir, name])


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func tile(item: String) -> Tile:
	for t in m.tiles:
		if t.item == item and not t.busy:
			return t
	return null


func mouse(pos: Vector2, pressed: bool, double := false) -> void:
	var ev := InputEventMouseButton.new()
	ev.button_index = MOUSE_BUTTON_LEFT
	ev.pressed = pressed
	ev.double_click = double
	ev.position = pos
	ev.global_position = pos
	ev.button_mask = MOUSE_BUTTON_MASK_LEFT if pressed else 0
	Input.parse_input_event(ev)


func move(pos: Vector2) -> void:
	var ev := InputEventMouseMotion.new()
	ev.position = pos
	ev.global_position = pos
	ev.button_mask = MOUSE_BUTTON_MASK_LEFT
	Input.parse_input_event(ev)


func drag(from: Vector2, to: Vector2, steps := 14, hold := 0.0) -> void:
	move(from)
	await rt(0.05)
	mouse(from, true)
	await rt(0.05)
	print("  [dbg] after press: drag=", m.drag, " at ", from, " tile pos ", (m.drag.position if m.drag else null))
	for i in steps:
		move(from.lerp(to, float(i + 1) / steps))
		await rt(0.02)
	if hold > 0.0:
		await rt(hold)
		await snap("2_dragging")
	print("  [dbg] before release: drag=", m.drag, " pos=", (m.drag.position if m.drag else null))
	mouse(to, false)
	await rt(0.05)
	print("  [dbg] after release: drag=", m.drag, " busy=", m.busy)


func _ready() -> void:
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://tutorial.json"))  # start the guide from step one, as a new player would
	Game.save_path = "user://forgeshot.json"
	Game.new_game()
	m = load("res://scenes/main.tscn").instantiate()
	add_child(m)
	await rt(1.6)
	Ai.online = false  # deterministic: the live AI is covered by tests/aicheck.tscn
	Game.ai_online = false
	await snap("1_start")
	check(m.tiles.size() == Game.starters.size(), "board starts with the %d starters" % Game.starters.size())

	# real drag: 日 onto 月 -> 明 (a new find, so the reveal card opens)
	var a := tile("日")
	var b := tile("月")
	var pa: Vector2 = m.center(a)
	var pb: Vector2 = m.center(b)
	await drag(pa, pb + Vector2(10, 0), 14, 0.15)
	await rt(0.5)
	await snap("3_fusing")
	check(Game.has("明"), "dragging 日 onto 月 forged 明 through the real input path")
	await rt(0.7)
	await snap("4_reveal")
	check(m.reveal_root != null and is_instance_valid(m.reveal_root), "the reveal card opened for the new find")
	mouse(Vector2(640, 360), true)
	mouse(Vector2(640, 360), false)
	await rt(0.6)
	check(tile("明") != null and tile("日") == null and tile("月") == null, "parents were consumed, 明 is on the board")
	await snap("5_after")

	# double-click splits it again
	var ming := tile("明")
	var pm: Vector2 = m.center(ming)
	move(pm)
	await rt(0.05)
	print("  [dbg] before dblclick: busy=", m.busy, " drag=", m.drag, " reveal=", m.reveal_root, " tiles=", m.tiles.size(), " ming busy=", ming.busy, " at ", pm)
	mouse(pm, true, true)
	mouse(pm, false)
	await rt(0.9)
	print("  [dbg] after dblclick: busy=", m.busy, " tiles=", m.tiles.map(func(t): return t.item), " toast=", m.toast_lbl.text)
	await snap("6_split")
	check(tile("日") != null and tile("月") != null and tile("明") == null, "double-click split 明 back into 日 and 月")

	# a pair with no recipe fizzles and the tiles stay
	var dead := ""
	for x in Game.starters:
		for y in Game.starters:
			if dead == "" and x != y and not Game.recipes.has(Game.key(x, y)):
				dead = x + "|" + y
	var ab: PackedStringArray = dead.split("|")
	await rt(0.4)
	var ta := tile(ab[0])
	var tb := tile(ab[1])
	await drag(m.center(ta), m.center(tb) + Vector2(8, 0), 12)
	await rt(0.9)
	await snap("7_fizzle")
	check(tile(ab[0]) != null and tile(ab[1]) != null, "a pair with no recipe (%s) fizzles and both tiles survive" % dead)

	# the word list is a drawer: open it, then dragging from it spawns a board tile
	check(not m.drawer_open, "the board starts open: the word list drawer is closed")
	m._toggle_drawer()
	await rt(0.5)
	check(m.drawer_open, "the drawer opens")
	await snap("8a_drawer")
	var before: int = m.tiles.size()
	var first: Tile = m.inv_flow.get_child(0)
	var ip: Vector2 = first.global_position + first.size / 2.0
	await drag(ip, Vector2(500, 260), 10)
	await rt(0.4)
	check(m.tiles.size() == before + 1, "dragging from the list adds a tile to the board")
	await snap("8_from_list")

	# combo + quest bar visible
	check(m.q_text.text.begins_with("Forge"), "the quest bar shows a quest: %s" % m.q_text.text)
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://forgeshot.json"))
	get_tree().quit(1 if fails else 0)
