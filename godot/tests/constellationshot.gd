extends Node
## Constellation in a window: a small family tree of made words, settles, then a screenshot.
## godot --path godot res://tests/constellationshot.tscn --resolution 1280x720
var fails := 0


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func _ready() -> void:
	call_deferred("_go")


func _go() -> void:
	Game.save_path = "user://constellationshot.json"
	Game.new_game()
	var extra := {"明": ["日", "月"], "林": ["木", "木"], "森": ["木", "林"], "好": ["女", "子"], "人们": ["人", "们"], "的": null}
	var t := 10
	for w in extra:
		var from = extra[w]
		Game.S.discovered[w] = {"from": from, "type": "WORD" if from else "START", "t": t}
		t += 1
	Game.S.discovered["们"] = {"from": null, "type": "START", "t": 99}
	var c = preload("res://scenes/constellation.tscn").instantiate()
	add_child(c)
	await get_tree().create_timer(3.0).timeout
	check(c.nodes.has("明") and c.nodes.has("森"), "the constellation has a star for each discovered word")
	check(c.edges.size() >= 8, "links are drawn from each word to the parts it was made from")
	c._lineage("森")
	check(c.lineage_up.has("林") and c.lineage_up.has("木"), "hovering 森 lights up its family tree (林 and 木)")
	check(not c.lineage_up.has("明"), "an unrelated word is left out of the family tree")
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/constellation.png" % dir)
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://constellationshot.json"))
	get_tree().quit(1 if fails else 0)
