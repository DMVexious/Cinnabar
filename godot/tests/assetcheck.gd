extends SceneTree
## Asset check: godot --headless --path godot --script res://tests/assetcheck.gd
## Every cutscene background, every character shown in a cutscene and every creature must have art.

func _init() -> void:
	var g: Node = load("res://scripts/game.gd").new()
	g.load_data()
	var missing: Array = []
	var bgs := {}
	var shown := {}
	for id in g.scenes_data:
		var sc: Dictionary = g.scenes_data[id]
		bgs[sc.get("bg", "")] = true
		for b in sc.get("beats", []):
			if b.has("bg"):
				bgs[b.bg] = true
			for k in b.get("show", {}):
				shown[k] = true
			if b.has("who"):
				shown[b.who] = true
	for bg in bgs:
		if g.scene_bg(bg) == null:
			missing.append("scene bg: " + bg)
	for who in shown:
		if g.portrait(who) == null:
			missing.append("portrait: " + who)
	for c in g.CREATURES:
		if g._tex("res://art/creatures/%s.webp" % c) == null:
			missing.append("creature: " + c)
	for p in g.PEOPLE:
		if g._tex("res://art/people/%s.webp" % p) == null:
			missing.append("person: " + p)
	print("backgrounds %d, speakers/shown %d" % [bgs.size(), shown.size()])
	for m in missing:
		print("MISSING ", m)
	print("DONE: %d missing" % missing.size())
	quit(1 if missing.size() else 0)
