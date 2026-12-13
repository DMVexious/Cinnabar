extends Control
## 设置 Settings: sound and music levels, speaking words aloud, the AI status with a connection test, your progress,
## reset and the tutorial. Port of the web menu (index.html #menu), without the provider picker: the Godot AI takes its
## settings from user://ai.json (see ai.gd). Reset asks first.

signal closed

var status_lbl: Label
var ai_lbl: Label
var stats_lbl: Label
var reset_dialog: ConfirmationDialog


func _ready() -> void:
	position = Vector2.ZERO
	size = get_viewport_rect().size
	mouse_filter = MOUSE_FILTER_STOP
	var dim := ColorRect.new()
	dim.color = Color(0.1, 0.08, 0.06, 0.6)
	dim.set_anchors_preset(PRESET_FULL_RECT)
	dim.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_preset(PRESET_FULL_RECT)
	center.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(center)
	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", Ink.panel(0.97))
	card.custom_minimum_size = Vector2(560, 0)
	center.add_child(card)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	card.add_child(vb)

	var head := HBoxContainer.new()
	vb.add_child(head)
	var title := _lbl("设置  Settings", 26, Ink.CINNABAR)
	title.add_theme_font_override("font", Ink.font())
	title.size_flags_horizontal = SIZE_EXPAND_FILL
	head.add_child(title)
	var x := Button.new()
	x.text = "✕"
	x.pressed.connect(_close)
	head.add_child(x)

	vb.add_child(_slider_row("Sound effects", Sfx.sfx_volume, func(v: float): Sfx.sfx_volume = v))
	vb.add_child(_slider_row("Ambient music", Sfx.music_volume, func(v: float):
		Sfx.music_volume = v))
	vb.add_child(_check_row("Speak new words aloud", Voice.enabled, func(on: bool): Voice.enabled = on))

	vb.add_child(_lbl("AI", 18, Ink.INK))
	ai_lbl = _lbl(Ai.label, 15, Ink.DIM)
	ai_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	ai_lbl.custom_minimum_size = Vector2(520, 0)
	vb.add_child(ai_lbl)
	var test := Button.new()
	test.text = "Test connection"
	test.pressed.connect(_test_ai)
	vb.add_child(test)
	status_lbl = _lbl("", 14, Ink.DIM)
	vb.add_child(status_lbl)

	stats_lbl = _lbl("", 15, Ink.DIM)
	stats_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	stats_lbl.custom_minimum_size = Vector2(520, 0)
	vb.add_child(stats_lbl)
	_refresh_stats()

	vb.add_child(_lbl("Progress saves automatically on this PC after every move.", 14, Ink.DIM))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	vb.add_child(row)
	var tut := Button.new()
	tut.text = "Replay the tutorial"
	tut.pressed.connect(_replay_tutorial)
	row.add_child(tut)
	var reset := Button.new()
	reset.text = "Reset progress…"
	reset.pressed.connect(func(): reset_dialog.popup_centered())
	row.add_child(reset)

	reset_dialog = ConfirmationDialog.new()
	reset_dialog.dialog_text = "Start the game again from the beginning? Your words, quests and story progress will be lost."
	reset_dialog.ok_button_text = "Reset"
	reset_dialog.confirmed.connect(_reset)
	add_child(reset_dialog)


func _lbl(t: String, sz := 18, col := Ink.INK) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", sz)
	l.add_theme_color_override("font_color", col)
	return l


func _slider_row(text: String, value: float, on_change: Callable) -> HBoxContainer:
	var h := HBoxContainer.new()
	var l := _lbl(text, 17)
	l.custom_minimum_size = Vector2(200, 0)
	h.add_child(l)
	var s := HSlider.new()
	s.min_value = 0.0
	s.max_value = 1.0
	s.step = 0.05
	s.value = value
	s.custom_minimum_size = Vector2(300, 24)
	s.size_flags_horizontal = SIZE_EXPAND_FILL
	s.value_changed.connect(on_change)
	h.add_child(s)
	return h


func _check_row(text: String, value: bool, on_change: Callable) -> HBoxContainer:
	var h := HBoxContainer.new()
	var l := _lbl(text, 17)
	l.size_flags_horizontal = SIZE_EXPAND_FILL
	h.add_child(l)
	var c := CheckBox.new()
	c.button_pressed = value
	c.toggled.connect(on_change)
	h.add_child(c)
	return h


func _refresh_stats() -> void:
	var s: Dictionary = Game.S
	var words: int = s.discovered.size()
	stats_lbl.text = "Level %d · %d words forged · %d fusions · %d sentences woven · %d cards reviewed" % [
		int(s.level), words, int(s.stats.get("fusions", 0)), int(s.stats.get("sentences", 0)), int(s.stats.get("reviews", 0))]


func _test_ai() -> void:
	status_lbl.text = "Testing…"
	await Ai.probe()
	ai_lbl.text = Ai.label
	status_lbl.text = "Connected." if Ai.online else "Not connected (%s). The game is fully playable without it." % Ai.last_error


func _replay_tutorial() -> void:
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://tutorial.json"))
	get_tree().reload_current_scene()


func _reset() -> void:
	Game.new_game()
	Game.save()
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://tutorial.json"))
	get_tree().change_scene_to_file("res://scenes/main.tscn")


func _close() -> void:
	closed.emit()
	queue_free()
