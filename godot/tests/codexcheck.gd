extends Node
## Right-click (and long-press) opens the codex card with the stroke order: forge board tiles, word-list tiles,
## the flashcard, the Book and the Loom. Uses real input events where the screen reads them.
## godot --path godot res://tests/codexcheck.tscn --resolution 1280x720   (needs a window)

var fails := 0


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func rt(s: float) -> Signal:
	return get_tree().create_timer(s, true, false, true).timeout


func snap(name: String) -> void:
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/codex_%s.png" % [dir, name])


func click(pos: Vector2, button: MouseButton, pressed: bool) -> void:
	var ev := InputEventMouseButton.new()
	ev.button_index = button
	ev.pressed = pressed
	ev.position = pos
	ev.global_position = pos
	ev.button_mask = (MOUSE_BUTTON_MASK_LEFT if button == MOUSE_BUTTON_LEFT else MOUSE_BUTTON_MASK_RIGHT) if pressed else 0
	Input.parse_input_event(ev)


func codex() -> Codex:
	for layer in get_tree().get_nodes_in_group("codex"):
		if is_instance_valid(layer) and not layer.is_queued_for_deletion():
			for c in layer.get_children():
				if c is Codex and not c.is_queued_for_deletion():
					return c
	return null


func strokes_ok(c: Codex) -> bool:
	return c != null and c.views.size() > 0 and c.views[0].data.s.size() > 0


func close_codex() -> void:
	var c := codex()
	if c:
		c.close()
	await rt(0.2)


func right_click(pos: Vector2) -> void:
	click(pos, MOUSE_BUTTON_RIGHT, true)
	click(pos, MOUSE_BUTTON_RIGHT, false)
	await rt(0.6)


func _ready() -> void:
	Game.save_path = "user://codexcheck.json"
	Game.new_game()
	var tf := FileAccess.open("user://tutorial.json", FileAccess.WRITE)  # skip the guide card
	tf.store_string(JSON.stringify({"seen": true}))
	tf = null
	var m: Node = load("res://scenes/main.tscn").instantiate()
	add_child(m)
	await rt(1.4)
	Ai.online = false

	# every stroke outline must be drawable (cubic "C" segments used to be skipped and garbled half of them)
	var bad := 0
	for ch in "人口木日月水火山土心子女明好我你他的是了在有不这":
		for s in Strokes.load_char(ch).s:
			if Geometry2D.triangulate_polygon(Strokes.outline(String(s))).is_empty():
				bad += 1
	check(bad == 0, "every stroke outline of 30 common characters is a valid shape (%d broken)" % bad)

	# 1. right-click a board tile
	var t: Tile = m.tiles[0]
	await right_click(m.center(t))
	var c := codex()
	check(c != null and c.word == t.item, "right-click on the board tile %s opens its codex" % t.item)
	check(strokes_ok(c), "the codex shows the stroke order (%d strokes)" % (c.views[0].data.s.size() if strokes_ok(c) else 0))
	await rt(1.2)
	await snap("forge")
	await close_codex()
	check(codex() == null, "the codex closes")

	# 2. long-press (touchpad / touch screen) on a board tile, without moving
	t = m.tiles[1]
	var p: Vector2 = m.center(t)
	var before: Vector2 = t.position
	click(p, MOUSE_BUTTON_LEFT, true)
	await rt(0.9)
	click(p, MOUSE_BUTTON_LEFT, false)
	await rt(0.3)
	c = codex()
	check(c != null and c.word == t.item, "a long-press on %s opens its codex" % t.item)
	check(m.drag == null and t.position.distance_to(before) < 20.0, "the long-press did not leave the tile dragging")
	await close_codex()

	# 3. right-click a tile in the word list drawer
	m._toggle_drawer()
	await rt(0.6)
	var inv: Tile = m.inv_flow.get_child(0)
	await right_click(inv.global_position + inv.size / 2.0)
	c = codex()
	check(c != null and c.word == inv.item and strokes_ok(c), "right-click on the word-list tile %s opens its codex with strokes" % inv.item)
	await close_codex()
	m.queue_free()
	await rt(0.3)

	# 4. flashcards: right-click the card
	var cards: Control = preload("res://scenes/cards.tscn").instantiate()
	add_child(cards)
	await rt(0.8)
	await right_click(cards.card.get_global_rect().get_center())
	c = codex()
	check(c != null and c.word == cards.cur and strokes_ok(c), "right-click on the flashcard (%s) opens its codex" % cards.cur)
	await close_codex()
	cards.queue_free()
	await rt(0.3)

	# 5. the HSK Book: right-click a word in the grid
	var book: Control = preload("res://scenes/book.tscn").instantiate()
	add_child(book)
	await rt(0.8)
	var cell: Button = null
	for ch in book.grid.get_children():
		if ch is Button and cell == null:
			cell = ch
	await right_click(cell.get_global_rect().get_center())
	c = codex()
	check(c != null and cell.text.begins_with(c.word), "right-click on a Book word (%s) opens its codex" % (c.word if c else "?"))
	await close_codex()
	book.queue_free()
	await rt(0.3)

	# 6. the Loom: right-click a forged word in the palette
	var lm: Control = preload("res://scenes/loom.tscn").instantiate()
	add_child(lm)
	await rt(0.8)
	lm.query = "山"  # the function words come first; filter so a forged word is on screen
	lm._render_palette()
	await rt(0.2)
	var pick: Button = null
	for ch in lm.palette.get_children():
		if pick == null and ch is Button and ch.gui_input.get_connections().size() > 0:
			pick = ch
	await right_click(pick.get_global_rect().get_center())
	c = codex()
	check(c != null and pick.text.begins_with(c.word), "right-click on a Loom word (%s) opens its codex" % (c.word if c else "?"))
	await close_codex()

	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://codexcheck.json"))
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://tutorial.json"))
	get_tree().quit(1 if fails else 0)
