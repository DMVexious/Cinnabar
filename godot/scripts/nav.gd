class_name Nav
extends RefCounted
## The top-level screens and the tab buttons that switch between them. "书 Book" opens the word screens from a menu.

const SCREENS := [["合 Forge", "res://scenes/main.tscn", "forge"], ["旅 Journey", "res://scenes/stage.tscn", "journey"], ["兽 Bestiary", "res://scenes/gallery.tscn", "bestiary"]]
const BOOK := [["卡 Cards", "res://scenes/cards.tscn", "cards"], ["句 Sentences", "res://scenes/loom.tscn", "loom"], ["星 Constellation", "res://scenes/constellation.tscn", "constellation"], ["书 HSK Book", "res://scenes/book.tscn", "book"]]


static func tabs(parent: Control, current: String, origin := Vector2(660, 8), size := Vector2(140, 40)) -> void:
	var n := SCREENS.size() + 1
	for i in n:
		var b := Button.new()
		var is_book := i == SCREENS.size()
		b.text = "书 Book" if is_book else SCREENS[i][0]
		b.position = origin + Vector2(i * (size.x + 8.0), 0)
		b.size = size
		b.add_theme_font_size_override("font_size", 18)
		b.disabled = (not is_book and SCREENS[i][2] == current)
		parent.add_child(b)
		if is_book:
			b.pressed.connect(func(): _book_menu(parent, b))
		else:
			var path: String = SCREENS[i][1]
			b.pressed.connect(func(): parent.get_tree().change_scene_to_file(path))


static func _book_menu(parent: Control, anchor: Control) -> void:
	var menu := PopupMenu.new()
	menu.add_theme_font_size_override("font_size", 18)
	var paths: Array = []
	for item in BOOK:
		if ResourceLoader.exists(item[1]):
			menu.add_item(item[0], paths.size())
			paths.append(item[1])
	if paths.is_empty():
		menu.add_item("Coming soon", 0)
		menu.set_item_disabled(0, true)
	menu.add_item("☰ Settings", paths.size())
	paths.append("__settings__")
	menu.id_pressed.connect(func(id: int):
		if paths[id] == "__settings__":
			parent.add_child(preload("res://scripts/settings.gd").new())
		else:
			parent.get_tree().change_scene_to_file(paths[id]))
	parent.add_child(menu)
	menu.popup(Rect2i(Vector2i(anchor.get_global_rect().position) + Vector2i(0, int(anchor.size.y)), Vector2i(220, 0)))
	menu.popup_hide.connect(func(): menu.queue_free())
