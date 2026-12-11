extends Node
## Visual check: godot --path godot res://tests/shot.tscn  (needs a window; writes PNGs next to the project in shots/)

func _ready() -> void:
	Game.save_path = "user://shot.json"
	Game.new_game()
	var m: Control = load("res://scenes/main.tscn").instantiate()
	add_child(m)
	await _frames(5)
	_snap("1_start")
	m._pick("日")
	m._pick("月")
	await _frames(2)
	m._on_fuse()
	await _frames(30)
	_snap("2_fused")
	m._pick("明")
	m._on_split()
	await _frames(5)
	_snap("3_split")
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://shot.json"))
	get_tree().quit()


func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame


func _snap(name: String) -> void:
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [dir, name])
