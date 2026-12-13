extends Node
## The HSK Book in a window: forgeable words are found from the recipes, then a screenshot.
## godot --path godot res://tests/bookshot.tscn --resolution 1280x720
var fails := 0


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func _ready() -> void:
	call_deferred("_go")


func _go() -> void:
	Game.save_path = "user://bookshot.json"
	Game.new_game()
	Game.S.discovered.erase("好")
	Game.S.discovered["女"] = {"from": null, "type": "START", "t": 1}
	Game.S.discovered["子"] = {"from": null, "type": "START", "t": 2}
	var bk: Control = preload("res://scenes/book.tscn").instantiate()
	add_child(bk)
	await get_tree().create_timer(0.8).timeout
	check(bk._status("好") == "forge", "好 is forgeable from 女 and 子")
	check(bk._status("女") == "own", "a word you own shows as known")
	check(bk._status("龙") == "miss" or bk._status("龙") == "forge", "a word far away is either forgeable or not yet")
	bk._set_filter("forge")
	await get_tree().create_timer(0.4).timeout
	bk._detail("好")
	await get_tree().create_timer(0.4).timeout
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/book.png" % dir)
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://bookshot.json"))
	get_tree().quit(1 if fails else 0)
