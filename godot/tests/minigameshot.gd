extends Node
## Screenshot of one quest mini-game in a real window: godot --path godot res://tests/minigameshot.tscn --resolution 1280x720 -- <type>
func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	var want: String = args[0] if args.size() else "exam"
	var step := {}
	for qid in Game.quests:
		for s in Game.quests[qid].steps:
			if s.type == want and step.is_empty():
				step = s
	var layer := CanvasLayer.new()
	add_child(layer)
	var g: Control = preload("res://scripts/minigame.gd").new()
	g.step = step
	layer.add_child(g)
	await get_tree().create_timer(1.0).timeout
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/minigame_%s.png" % [dir, want])
	print("saved minigame_%s.png" % want)
	get_tree().quit()
