extends SceneTree
## Rule self-check: godot --headless --path godot --script res://tests/selfcheck.gd
## Mirrors the web engine on known pairs; exits 1 on the first failure.

var fails := 0


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func _init() -> void:
	var g: Node = load("res://scripts/game.gd").new()
	g.save_path = "user://selfcheck.json"
	g.load_data()
	g.new_game()
	check(g.recipes.size() > 60000, "recipes include recipes-extra (%d pairs)" % g.recipes.size())
	check(g.has("日") and g.has("月") and not g.has("明"), "fresh game owns the starters only")
	check(g.forge_cap() == 2, "chapter 0 -> HSK cap 1 -> forge cap 2")

	var r: Dictionary = g.fuse("月", "日")  # argument order must not matter
	check(r.kind == "new" and r.item == "明" and r.type == "FORM", "日+月 forges 明 (FORM)")
	check(r.xp > 0 and r.combo == 1,"new item pays xp, combo starts at 1")
	check(g.has("明") and g.S.discovered["明"].from == ["月", "日"], "明 is recorded with its parents")

	r = g.fuse("日", "月")
	check(r.kind in ["new", "known", "route"], "second 日+月 gives the next result or a known one (%s)" % r.kind)
	if r.kind == "new":
		check(r.item == "日月" and r.type == "WORD", "second result is the word 日月")
		r = g.fuse("日", "月")
	check(r.kind == "known" and r.item == "明", "once all are owned the pair is known")

	var s: Dictionary = g.split("明")
	check(s.kind == "split" and s.parts.map(func(p): return p.item) == ["日", "月"], "split 明 -> 日 月")
	check(not s.parts[0].isNew, "split parts already owned are not new")
	check(g.split("日").kind == "unsplittable" or g.splits.has("日"), "single characters without a split entry are unsplittable")
	g.S.discovered["口口"] = {"from": null, "type": "GIFT", "t": 99}
	check(g.split("口口").parts.size() == 2, "multi-character words split into characters")

	var dead := ""
	for a in g.starters:
		for b in g.starters:
			if dead == "" and not g.recipes.has(g.key(a, b)):
				dead = a + "|" + b
	var ab: PackedStringArray = dead.split("|")
	check(g.fuse(ab[0], ab[1]).kind == "fizzle", "pair with no recipe fizzles (%s)" % dead)

	g.save()
	var before: Dictionary = g.S.duplicate(true)
	g.load_game()
	check(g.has("明") and int(g.S.xp) == int(before.xp), "save round-trips")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(g.save_path))
	print("DONE: %d failure(s)" % fails)
	quit(1 if fails else 0)
