extends Node
## Visual check: godot --path godot res://tests/shot.tscn  (needs a window; writes PNGs into godot/shots/)

func _ready() -> void:
	Game.save_path = "user://shot.json"
	Game.new_game()
	var m: Control = load("res://scenes/main.tscn").instantiate()
	add_child(m)
	await _frames(5)
	m._pick("日")
	m._pick("月")
	await _frames(2)
	m._on_fuse()
	await _frames(30)
	_snap("1_forge")
	m.queue_free()

	var g: Control = load("res://scenes/gallery.tscn").instantiate()
	add_child(g)
	await _frames(40)
	_snap("2_gallery")
	g.queue_free()

	Game.cutscene_id = "ch3_dragon"
	var c: Control = load("res://scenes/cutscene.tscn").instantiate()
	add_child(c)
	await _wait(1.0)
	_snap("3_cut_title")
	await _wait(3.4)
	_snap("4_cut_beat1")
	c._next()  # finish typing
	c._next()
	await _wait(2.2)
	_snap("5_cut_beat2")
	c.queue_free()

	Game.cutscene_id = "prologue_world"
	c = load("res://scenes/cutscene.tscn").instantiate()
	add_child(c)
	await _wait(4.2)
	for i in 3:
		c._next()
		c._next()
	await _wait(0.6)
	_snap("6_cut_blank")
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://shot.json"))
	get_tree().quit()


func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame


func _wait(s: float) -> void:
	await get_tree().create_timer(s).timeout


func _snap(name: String) -> void:
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [dir, name])
