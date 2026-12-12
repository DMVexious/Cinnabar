extends SceneTree
## World data: godot --headless --path godot --script res://tests/worldcheck.gd
## Like the web game's reach(): from each zone's spawn, every villager and every portal must be reachable on foot.

const SOLID := [3, 5, 6, 7, 10, 13, 16]
var fails := 0


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func _init() -> void:
	var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/world_zones.json"))
	var npcs: Array = JSON.parse_string(FileAccess.get_file_as_string("res://data/npcs.json"))
	var gates: Dictionary = data.gates
	for id in data.zones:
		var z: Dictionary = data.zones[id]
		var w := int(z.W)
		var h := int(z.H)
		var tiles: Array = z.tiles
		var gate_tiles := {}
		for gid in gates:
			for t in gates[gid].tiles:
				gate_tiles[int(t[1]) * w + int(t[0])] = true
		var spawn := Vector2i(int(float(z.spawn.x) / 32.0), int(float(z.spawn.y) / 32.0)) if z.spawn != null else Vector2i(w / 2, h / 2)
		var seen := PackedByteArray()
		seen.resize(w * h)
		var q: Array = [spawn]
		seen[spawn.y * w + spawn.x] = 1
		while not q.is_empty():
			var c: Vector2i = q.pop_back()
			for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
				var n: Vector2i = c + d
				if n.x < 0 or n.y < 0 or n.x >= w or n.y >= h or seen[n.y * w + n.x] == 1:
					continue
				var t: int = int(tiles[n.y * w + n.x])
				if t in SOLID and not (gate_tiles.has(n.y * w + n.x)):  # gates count as open
					continue
				seen[n.y * w + n.x] = 1
				q.append(n)
		var bad_npcs: Array = []
		for n in npcs:
			if n.get("zone", "village") != id or n.id == "buddha":
				continue
			var ok := false
			for dy in range(-2, 3):
				for dx in range(-2, 3):
					var tx := int(float(n.x)) + dx
					var ty := int(float(n.y)) + dy
					if tx >= 0 and ty >= 0 and tx < w and ty < h and seen[ty * w + tx] == 1 and Vector2(dx, dy).length() <= 2.0:
						ok = true
			if not ok:
				bad_npcs.append(n.id)
		var bad_portals: Array = []
		for p in z.portals:
			var hit := false
			for y in range(int(p.y0) - 1, int(p.y1) + 2):
				for x in range(int(p.x0) - 1, int(p.x1) + 2):
					if x >= 0 and y >= 0 and x < w and y < h and seen[y * w + x] == 1:
						hit = true
			if not hit:
				bad_portals.append(p.to)
		check(bad_npcs.is_empty() and bad_portals.is_empty(), "%s: every villager and portal can be reached (unreachable: %s %s)" % [id, bad_npcs, bad_portals])
		check(int(z.tiles.size()) == w * h, "%s: tile grid is %dx%d" % [id, w, h])
	print("DONE: %d failure(s)" % fails)
	quit(1 if fails else 0)
