extends Control
## 设置 Settings: sound and music levels, speaking words aloud, the AI status with a connection test, your progress,
## reset and the tutorial. Port of the web menu (index.html #menu). The AI provider is saved to user://ai.json (see ai.gd).
## Reset asks first.

signal closed

var status_lbl: Label
var ai_lbl: Label
var stats_lbl: Label
var reset_dialog: ConfirmationDialog
var provider_opt: OptionButton
var url_edit: LineEdit
var key_edit: LineEdit
var proxy_edit: LineEdit

## [config name, label]: shared is the free Groq-backed AI on the game website (the default); custom is any
## OpenAI-compatible server you run or pay for (advanced). See ai.gd.
const PROVIDERS := [["shared", "Free shared AI (default)"], ["custom", "Advanced: my own OpenAI-compatible server"]]


func _ready() -> void:
	theme = Ink.make_theme()  # the game's font (with Chinese and pinyin) for everything on this screen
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
	var scroll := ScrollContainer.new()  # a small window still reaches every row
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	card.add_child(scroll)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	vb.size_flags_horizontal = SIZE_EXPAND_FILL
	scroll.add_child(vb)
	_fit.call_deferred(scroll, vb)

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

	vb.add_child(_slider_row("Sound effects", Sfx.sfx_volume, func(v: float):
		Sfx.sfx_volume = v
		Sfx.save_settings()))
	vb.add_child(_slider_row("Ambient music", Sfx.music_volume, func(v: float):
		Sfx.music_volume = v
		Sfx.save_settings()))
	vb.add_child(_slider_row("Voice", Sfx.voice_volume, func(v: float):
		Sfx.voice_volume = v
		Sfx.save_settings()))
	vb.add_child(_check_row("Voice acting in cutscenes", Sfx.voice_on, func(on: bool):
		Sfx.voice_on = on
		if not on:
			Sfx.voice_stop()
		Sfx.save_settings()))
	vb.add_child(_check_row("Speak new words aloud", Voice.enabled, func(on: bool): Voice.enabled = on))

	vb.add_child(_lbl("AI", 18, Ink.INK))
	ai_lbl = _lbl(Ai.status, 15, Ink.DIM)
	Ai.status_changed.connect(_show_ai_status)
	_show_ai_status.call_deferred()
	ai_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	ai_lbl.custom_minimum_size = Vector2(520, 0)
	vb.add_child(ai_lbl)
	var prow := HBoxContainer.new()
	vb.add_child(prow)
	prow.add_child(_lbl("Provider", 16))
	provider_opt = OptionButton.new()
	for p in PROVIDERS:
		provider_opt.add_item(p[1])
	provider_opt.select(maxi(0, PROVIDERS.map(func(p): return p[0]).find(str(Ai.cfg.get("provider", "shared")))))
	provider_opt.size_flags_horizontal = SIZE_EXPAND_FILL
	prow.add_child(provider_opt)
	url_edit = LineEdit.new()
	url_edit.placeholder_text = "server address, e.g. https://api.example.com/v1"
	url_edit.text = str(Ai.cfg.get("url", ""))
	vb.add_child(url_edit)
	key_edit = LineEdit.new()
	key_edit.placeholder_text = "API key (only for a custom server)"
	key_edit.secret = true
	key_edit.text = str(Ai.cfg.get("key", ""))
	vb.add_child(key_edit)
	proxy_edit = LineEdit.new()
	proxy_edit.placeholder_text = "proxy, e.g. 127.0.0.1:10808 (empty = find one automatically)"
	proxy_edit.text = str(Ai.cfg.get("proxy", ""))
	proxy_edit.tooltip_text = "Only needed where the shared AI website is blocked. An HTTP proxy host:port."
	vb.add_child(proxy_edit)
	var show_custom := func(i: int):
		url_edit.visible = PROVIDERS[i][0] == "custom"
		key_edit.visible = url_edit.visible
	provider_opt.item_selected.connect(show_custom)
	show_custom.call(provider_opt.selected)
	var arow := HBoxContainer.new()
	arow.add_theme_constant_override("separation", 10)
	vb.add_child(arow)
	var apply := Button.new()
	apply.text = "Use this AI"
	apply.size_flags_horizontal = SIZE_EXPAND_FILL
	apply.pressed.connect(_apply_ai)
	arow.add_child(apply)
	var test := Button.new()
	test.text = "Retry connection"
	test.size_flags_horizontal = SIZE_EXPAND_FILL
	test.pressed.connect(_test_ai)
	arow.add_child(test)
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

	var drow := HBoxContainer.new()
	drow.add_theme_constant_override("separation", 10)
	vb.add_child(drow)
	var dly := Button.new()
	dly.text = "⚔ Daily challenge" + ("  ✓ done" if Game.daily_done() else "")
	dly.disabled = Game.daily_done()
	dly.pressed.connect(_start_duel.bind("daily"))
	drow.add_child(dly)
	var rev := Button.new()
	rev.text = "🔁 Review boss"
	rev.pressed.connect(_start_duel.bind("review"))
	drow.add_child(rev)
	var av := Button.new()
	av.text = "🎭 Avatar"
	av.pressed.connect(func(): get_parent().add_child(preload("res://scripts/avatar.gd").new()))
	drow.add_child(av)

	reset_dialog = ConfirmationDialog.new()
	reset_dialog.dialog_text = "Start the game again from the beginning? Your words, quests and story progress will be lost."
	reset_dialog.title = "Reset progress"
	reset_dialog.ok_button_text = "Reset"
	reset_dialog.confirmed.connect(_reset)
	add_child(reset_dialog)


## The card is as tall as its rows, but never taller than the window (less a margin): the rest scrolls.
func _fit(scroll: ScrollContainer, vb: Control) -> void:
	var room := get_viewport_rect().size.y - 40.0 - 28.0  # the card's own padding
	scroll.custom_minimum_size = Vector2(vb.get_combined_minimum_size().x, minf(vb.get_combined_minimum_size().y, room))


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


## Saves the chosen provider to the AI config and checks it at once.
func _apply_ai() -> void:
	var idx: int = provider_opt.selected
	Ai.cfg["provider"] = PROVIDERS[idx][0]
	Ai.cfg["url"] = url_edit.text.strip_edges()
	Ai.cfg["key"] = key_edit.text.strip_edges()
	Ai.cfg["proxy"] = proxy_edit.text.strip_edges()
	Ai._find_proxy()
	Ai.save_cfg()
	status_lbl.text = "Checking…"
	await Ai.probe()
	_show_ai_status()
	status_lbl.text = "" if Ai.online else "The game is fully playable without the AI (%s)." % Ai.last_error


## Settings shows the full sentence (connected via which proxy, or why not).
func _show_ai_status() -> void:
	if is_instance_valid(ai_lbl):
		ai_lbl.text = Ai.status
		ai_lbl.add_theme_color_override("font_color", Color("4f7a2a") if Ai.online else (Ink.CINNABAR if Ai.status.begins_with("AI unreachable") else Ink.DIM))


func _test_ai() -> void:
	status_lbl.text = "Testing…"
	await Ai.probe()
	_show_ai_status()
	status_lbl.text = "" if Ai.online else "The game is fully playable without the AI (%s)." % Ai.last_error


## Starts the daily challenge (a rotating boss, once a day) or the review boss (the words you keep missing on flashcards).
func _start_duel(mode: String) -> void:
	if mode == "review" and Game.missed_words().size() < 5:
		status_lbl.text = "Miss a few flashcards first. The review boss is built from the words you got wrong."
		return
	var cur := get_tree().current_scene
	Game.back_scene = cur.scene_file_path if cur and cur.scene_file_path != "" else "res://scenes/main.tscn"
	Game.demo = false
	Game.duel_mode = mode
	if mode == "daily":
		Game.duel_words = []
		Game.duel_id = DuelData.ORDER[Time.get_datetime_dict_from_system().day % DuelData.ORDER.size()]
	else:
		Game.duel_id = "teacher"
		Game.duel_words = Game.missed_words()
	get_tree().change_scene_to_file("res://scenes/duel.tscn")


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
