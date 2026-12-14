extends Node
## Walking: for every zone, (1) a zoomed-out screenshot with each blocked tile outlined red, so invisible walls show up,
## and (2) a flood fill from the spawn: every exit and every villager must be reachable on foot.
## godot --path godot res://tests/walkcheck.tscn --resolution 1280x720
var fails := 0
var st: Node


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func _ready() -> void:
	call_deferred("_go")


func _walk_tile(x: int, y: int) -> bool:
	return st._walkable(Vector2((x + 0.5) * st.TP, (y + 0.5) * st.TP))


func _go() -> void:
	Game.save_path = "user://walkcheck.json"
	Game.new_game()
	Game.S.adv.chapter = 99  # every chapter open, so story locks do not count as walls
	st = preload("res://scenes/stage.tscn").instantiate()
	add_child(st)
	await get_tree().create_timer(1.0).timeout
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	for id in st.data.zones:
		var Z: Dictionary = st.data.zones[id]
		var sp: Variant = Z.get("spawn")
		var at := Vector2(float(Z.W) / 2.0, float(Z.H) / 2.0)
		if sp is Array:
			at = Vector2(float(sp[0]), float(sp[1]))
		elif sp is Dictionary:
			at = Vector2(float(sp.x), float(sp.y)) / 32.0  # the spawn is in web pixels (32 per tile)
		st.enter_zone(id, at)
		await get_tree().create_timer(0.6).timeout
		var W: int = st.W
		var H: int = st.H
		var start := Vector2i(int(st.hpos.x / st.TP), int(st.hpos.y / st.TP))
		var seen := {start: true}
		var q: Array = [start]
		while not q.is_empty():
			var p: Vector2i = q.pop_back()
			for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
				var n: Vector2i = p + d
				if n.x < 0 or n.y < 0 or n.x >= W or n.y >= H or seen.has(n):
					continue
				if _walk_tile(n.x, n.y):
					seen[n] = true
					q.append(n)
		var open := 0
		for y in H:
			for x in W:
				if _walk_tile(x, y):
					open += 1
		var bad_exits: Array = []
		for pt in Z.portals:
			var ok := false
			for y in range(int(pt.y0) - 1, int(pt.y1) + 2):
				for x in range(int(pt.x0) - 1, int(pt.x1) + 2):
					if seen.has(Vector2i(x, y)):
						ok = true
			if not ok:
				bad_exits.append(str(pt.to))
		var bad_npcs: Array = []
		for a in st.actors:
			var t := Vector2i(int(a.x / st.TP), int(a.y / st.TP))
			var ok2 := false
			for dy in range(-2, 3):
				for dx in range(-2, 3):
					if seen.has(t + Vector2i(dx, dy)):
						ok2 = true
			if not ok2:
				bad_npcs.append(str(a.data.id))
		check(bad_exits.is_empty(), "%s: every exit reachable from the spawn %s" % [id, "" if bad_exits.is_empty() else str(bad_exits)])
		check(bad_npcs.is_empty(), "%s: every villager reachable %s" % [id, "" if bad_npcs.is_empty() else str(bad_npcs)])
		print("     %s: %d of %d open tiles reachable from spawn %s" % [id, seen.size(), open, str(start)])
		var over := Node2D.new()
		over.z_index = 400
		st.world.add_child(over)
		for y in H:
			for x in W:
				if st._solid_at(Vector2((x + 0.5) * st.TP, (y + 0.5) * st.TP)):
					var r := ReferenceRect.new()
					r.border_color = Color(1, 0.1, 0.1, 0.85)
					r.border_width = 4.0
					r.editor_only = false
					r.position = Vector2(x, y) * st.TP
					r.size = Vector2.ONE * st.TP
					over.add_child(r)
		st.cam.limit_right = 100000
		st.cam.limit_bottom = 100000
		st.cam.limit_left = -100000
		st.cam.limit_top = -100000
		var z := minf(1280.0 / (W * st.TP), 720.0 / (H * st.TP))
		st.cam.zoom = Vector2(z, z)
		st.cam.position = Vector2(W, H) * st.TP / 2.0
		st.cam.reset_smoothing()
		st.hud.visible = false
		await get_tree().create_timer(0.6).timeout
		get_viewport().get_texture().get_image().save_png("%s/walk_%s.png" % [dir, id])
		over.queue_free()
		st.cam.zoom = Vector2.ONE
		st.hud.visible = true
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://walkcheck.json"))
	get_tree().quit(1 if fails else 0)
