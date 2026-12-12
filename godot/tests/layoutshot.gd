extends Node
## Forge layout in different window shapes: godot --path godot res://tests/layoutshot.tscn -- <w> <h>   (needs a window)
func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	Game.save_path = "user://layoutshot.json"
	Game.new_game()
	var m: Node = load("res://scenes/main.tscn").instantiate()
	add_child(m)
	await get_tree().create_timer(2.0).timeout
	m._toggle_drawer()
	await get_tree().create_timer(0.6).timeout
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/layout_%sx%s.png" % [dir, a[0], a[1]])
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://layoutshot.json"))
	get_tree().quit()
