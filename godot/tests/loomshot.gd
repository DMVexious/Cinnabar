extends Node
## Sentence Loom: weaves a real challenge, a wrong one and a free sentence, then screenshots the screen.
## godot --path godot res://tests/loomshot.tscn --resolution 1280x720
var fails := 0


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func _ready() -> void:
	call_deferred("_go")


func _go() -> void:
	Ai.online = false  # the offline rules: answer keys and the checked examples
	Game.save_path = "user://loomshot.json"
	Game.new_game()
	for w in ["你", "好", "我", "爱", "明", "日", "月", "人", "山"]:
		if not Game.S.discovered.has(w):
			Game.S.discovered[w] = {"from": null, "type": "START", "t": 99}
	var lm: Control = preload("res://scenes/loom.tscn").instantiate()
	add_child(lm)
	await get_tree().create_timer(0.8).timeout
	var xp0 := int(Game.S.xp)
	lm._add("你")
	lm._add("好")
	await lm._weave()
	check(lm._loom().done.get("0", 0) == 3, "challenge 1 (Hello!) is cleared with 3 stars for 你好")
	check(int(Game.S.xp) > xp0, "clearing it pays XP")
	check(lm._loom().log.size() == 1, "the weave is logged")
	await get_tree().create_timer(0.1).timeout
	lm._clear_thread()
	lm._add("好")
	lm._add("你")
	await lm._weave()
	check(lm._loom().done.get("0", 0) == 3, "a wrong order does not change the stars")
	check(lm.result_lbl.text.begins_with("✂"), "a wrong order shows the snapped thread")
	Ai.online = false
	lm._set_mode("free")
	await get_tree().create_timer(0.1).timeout
	lm._clear_thread()
	lm._add("我")
	lm._add("爱")
	lm._add("山")  # not one of the checked examples
	await lm._weave()
	check(lm._loom().log[0].un == true, "a free sentence with no example is saved unverified")
	await get_tree().create_timer(0.4).timeout
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/loom.png" % dir)
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://loomshot.json"))
	get_tree().quit(1 if fails else 0)
