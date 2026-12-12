extends Node
## A cutscene with a generated clip: godot --path godot res://tests/videoshot.tscn -- <scene id>   (needs a window)
var fails := 0


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	Game.cutscene_id = a[0] if a.size() > 0 else "prologue_world"
	var c: Control = load("res://scenes/cutscene.tscn").instantiate()
	c.embedded = true
	add_child(c)
	await get_tree().create_timer(3.4).timeout
	check(c.vid != null, "the scene found its clip (video/%s.ogv)" % Game.cutscene_id)
	if c.vid:
		check(c.vid.is_playing(), "the clip is playing")
		var p1: float = c.vid.stream_position
		var img1 := get_viewport().get_texture().get_image()
		await get_tree().create_timer(1.2).timeout
		var img2 := get_viewport().get_texture().get_image()
		check(c.vid.stream_position > p1, "the clip advances (%.1fs -> %.1fs)" % [p1, c.vid.stream_position])
		check(img1.get_data() != img2.get_data(), "the picture changes between frames")
		var dir := ProjectSettings.globalize_path("res://shots")
		DirAccess.make_dir_recursive_absolute(dir)
		img2.save_png("%s/video_%s.png" % [dir, Game.cutscene_id])
	print("DONE: %d failure(s)" % fails)
	get_tree().quit(1 if fails else 0)
