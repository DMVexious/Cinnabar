extends Node
## The settings overlay in a window, then a screenshot.
## godot --path godot res://tests/settingsshot.tscn --resolution 1280x720
func _ready() -> void:
	call_deferred("_go")


func _go() -> void:
	Game.save_path = "user://settingsshot.json"
	Game.new_game()
	add_child(preload("res://scripts/settings.gd").new())
	await get_tree().create_timer(0.8).timeout
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/settings.png" % dir)
	print("DONE: 0 failure(s)")
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://settingsshot.json"))
	get_tree().quit(0)
