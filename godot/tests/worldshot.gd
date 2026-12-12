extends Node
## Screenshots the walking world in several zones: godot --path godot res://tests/worldshot.tscn   (needs a window)

var stage: Node


func rt(s: float) -> Signal:
	return get_tree().create_timer(s, true, false, true).timeout


func snap(name: String) -> void:
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/world_%s.png" % [dir, name])


func _ready() -> void:
	Game.save_path = "user://worldshot.json"
	Game.new_game()
	Game.S.adv.chapter = 9  # everything open, so every zone shows its buildings
	Game.S.adv.gates = {"forest": true, "mountain": true}
	Game.S.adv.loc = "village"
	stage = load("res://scenes/stage.tscn").instantiate()
	add_child(stage)
	await rt(2.5)
	await snap("village_spawn")
	var spots := {"village_temple": ["village", Vector2(36, 11)], "village_market": ["village", Vector2(55, 24)], "forest": ["forest", Vector2(40, 52)], "volcano": ["volcano", Vector2(14, 48)],
		"academy": ["academy", Vector2(32, 38)], "temple": ["temple", Vector2(24, 62)], "market": ["market", Vector2(30, 22)], "city": ["city", Vector2(12, 48)], "shrine": ["shrine", Vector2(28, 56)], "forgehall": ["forgehall", Vector2(32, 40)]}
	for k in spots:
		var s: Array = spots[k]
		if s[0] != stage.loc:
			stage.enter_zone(s[0], s[1])
		else:
			stage.hpos = s[1] * stage.TP
		await rt(1.6)
		await snap(k)
		var fps: Array = []
		for i in 8:
			await rt(0.25)
			fps.append(Engine.get_frames_per_second())
		print("FPS %-16s %d objects  avg %.0f" % [k, stage.Z.objects.size(), fps.reduce(func(a, b): return a + b, 0.0) / fps.size()])
	print("DONE")
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://worldshot.json"))
	get_tree().quit()
