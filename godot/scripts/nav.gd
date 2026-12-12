class_name Nav
extends RefCounted
## The three top-level screens and the tab buttons that switch between them.

const SCREENS := [["合 Forge", "res://scenes/main.tscn", "forge"], ["旅 Journey", "res://scenes/journey.tscn", "journey"], ["兽 Bestiary", "res://scenes/gallery.tscn", "bestiary"]]


static func tabs(parent: Control, current: String, origin := Vector2(660, 8), size := Vector2(190, 40)) -> void:
	for i in SCREENS.size():
		var b := Button.new()
		b.text = SCREENS[i][0]
		b.position = origin + Vector2(i * (size.x + 10.0), 0)
		b.size = size
		b.add_theme_font_size_override("font_size", 20)
		b.disabled = SCREENS[i][2] == current
		var path: String = SCREENS[i][1]
		b.pressed.connect(func(): parent.get_tree().change_scene_to_file(path))
		parent.add_child(b)
