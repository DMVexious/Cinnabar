extends Control
## PLACEHOLDER cutscene player: plays Game.cutscene_id from scenes.json over the ink-wash backgrounds.
## Supports bg, show, who, zh/en, fx (blank/rumble/shake/flash). Ignored for now: video clips, `choice`, `hole`, `off`.
## Real cutscenes (generated video, animated frames) replace this last.

signal finished
var embedded := false  # played on top of another scene: emit finished and free instead of changing scene
var beats: Array = []
var idx := -1
var shown := {}  # side -> cast id
var type_tw: Tween
var live := false  # input accepted (after the title card)
var frame: Control
var bg: TextureRect
var vid: VideoStreamPlayer  # the generated clip for this scene, when there is one (video/<scene>.ogv)
var veil: ColorRect
var slot := {}  # "left"/"right" -> TextureRect
var who_l: Label
var zh_l: Label
var en_l: Label
var title_card: ColorRect


func _ready() -> void:
	theme = Ink.make_theme()
	var sc: Dictionary = Game.scenes_data.get(Game.cutscene_id, {})
	if sc.is_empty():
		_exit()
		return
	beats = sc.get("beats", [])
	_build()
	_set_bg(sc.get("bg", "night"))
	await _title(sc.get("title", ["", ""]))
	live = true
	_next()


func _build() -> void:
	frame = Control.new()
	frame.set_anchors_preset(PRESET_FULL_RECT)
	frame.clip_contents = true
	add_child(frame)
	bg = TextureRect.new()
	bg.set_anchors_preset(PRESET_FULL_RECT)
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg.resized.connect(func(): bg.pivot_offset = bg.size / 2.0)
	frame.add_child(bg)
	var vpath := "res://video/%s.ogv" % Game.cutscene_id
	if ResourceLoader.exists(vpath):  # the painted background stays underneath until the clip is running
		vid = VideoStreamPlayer.new()
		vid.stream = load(vpath)
		vid.expand = true
		vid.loop = true
		vid.set_anchors_preset(PRESET_FULL_RECT)
		vid.mouse_filter = Control.MOUSE_FILTER_IGNORE
		frame.add_child(vid)
		vid.play()
	for side in ["left", "right"]:
		var r := TextureRect.new()
		r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		r.anchor_top = 0.06
		r.anchor_bottom = 0.78  # the half-length portraits end behind the text box
		r.anchor_left = 0.03 if side == "left" else 0.64
		r.anchor_right = 0.36 if side == "left" else 0.97
		r.visible = false
		frame.add_child(r)
		slot[side] = r
	veil = ColorRect.new()
	veil.set_anchors_preset(PRESET_FULL_RECT)
	veil.color = Color(Ink.PAPER, 0.0)
	veil.mouse_filter = MOUSE_FILTER_IGNORE
	frame.add_child(veil)

	var panel := PanelContainer.new()
	panel.anchor_left = 0.06
	panel.anchor_right = 0.94
	panel.anchor_top = 0.71
	panel.anchor_bottom = 0.96
	panel.add_theme_stylebox_override("panel", Ink.panel(0.9))
	add_child(panel)
	var v := VBoxContainer.new()
	panel.add_child(v)
	who_l = Label.new()
	who_l.add_theme_color_override("font_color", Ink.CINNABAR)
	v.add_child(who_l)
	zh_l = Label.new()
	zh_l.add_theme_font_size_override("font_size", 34)
	zh_l.autowrap_mode = TextServer.AUTOWRAP_ARBITRARY
	v.add_child(zh_l)
	en_l = Label.new()
	en_l.add_theme_color_override("font_color", Ink.DIM)
	en_l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	v.add_child(en_l)
	var hint := Label.new()
	hint.text = "click · space to continue   —   esc to leave"
	hint.add_theme_font_size_override("font_size", 14)
	hint.add_theme_color_override("font_color", Ink.DIM)
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	hint.size_flags_vertical = SIZE_EXPAND_FILL
	hint.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	v.add_child(hint)

	title_card = ColorRect.new()
	title_card.set_anchors_preset(PRESET_FULL_RECT)
	title_card.color = Color(Ink.PAPER, 0.93)
	add_child(title_card)


func _title(t: Array) -> void:
	var box := VBoxContainer.new()
	box.set_anchors_preset(PRESET_CENTER)
	box.grow_horizontal = Control.GROW_DIRECTION_BOTH
	box.grow_vertical = Control.GROW_DIRECTION_BOTH
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	title_card.add_child(box)
	var zh := Label.new()
	zh.text = t[0]
	zh.add_theme_font_size_override("font_size", 96)
	zh.add_theme_color_override("font_color", Ink.CINNABAR)
	zh.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(zh)
	var en := Label.new()
	en.text = t[1]
	en.add_theme_font_size_override("font_size", 28)
	en.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(en)
	title_card.modulate.a = 0.0
	var tw := create_tween()
	tw.tween_property(title_card, "modulate:a", 1.0, 0.5)
	tw.tween_interval(1.1)
	tw.tween_property(title_card, "modulate:a", 0.0, 0.7)
	await tw.finished
	title_card.queue_free()


func _set_bg(id: String) -> void:
	var tex := Game.scene_bg(id)
	if tex == null:
		return
	bg.texture = tex
	if vid != null:  # the clip is the picture; later beats keep it
		return
	bg.scale = Vector2.ONE
	create_tween().tween_property(bg, "scale", Vector2(1.08, 1.08), 18.0)  # slow push-in


func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_cancel"):
		_exit()
	elif live and (e.is_action_pressed("ui_accept") or (e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT)):
		_next()


func _next() -> void:
	Sfx.voice_stop()
	if type_tw and type_tw.is_running():
		type_tw.kill()
		zh_l.visible_ratio = 1.0
		return
	idx += 1
	if idx >= beats.size():
		_exit()
		return
	_apply(beats[idx])


func _apply(b: Dictionary) -> void:
	if b.has("bg"):
		_set_bg(b.bg)
	if b.has("show"):
		shown = b.show
	var who: String = b.get("who", "")
	for side in slot:
		var r: TextureRect = slot[side]
		var id := ""
		for k in shown:
			if shown[k] == side:
				id = k
		r.texture = Game.portrait(id) if id != "" else null
		r.visible = r.texture != null
		r.modulate = Color.WHITE if (who == "" or id == who) else Color(0.62, 0.58, 0.52, 0.85)
	who_l.text = Game.display_name(who) if who != "" else ""
	who_l.visible = who != ""
	zh_l.text = b.get("zh", "")
	en_l.text = b.get("en", "")
	zh_l.visible_ratio = 0.0
	if b.has("zh"):  # voice file audio/voice/<scene>_<beat>.ogg, when one exists. Beats advance on click, no timer to extend.
		Sfx.voice("res://audio/voice/%s_%d.ogg" % [Game.cutscene_id, idx])
	type_tw = create_tween()
	type_tw.tween_property(zh_l, "visible_ratio", 1.0, maxf(0.3, zh_l.text.length() * 0.045))
	_fx(b.get("fx", ""))


func _fx(fx: String) -> void:
	match fx:
		"blank":  # characters vanishing: the picture washes out to blank paper and comes back faintly
			veil.color = Color(Ink.PAPER, 0.0)
			var tw := create_tween()
			tw.tween_property(veil, "color:a", 0.78, 0.7)
			tw.tween_property(veil, "color:a", 0.18, 1.6)
		"flash":
			veil.color = Color(1, 1, 1, 0.95)
			create_tween().tween_property(veil, "color:a", 0.0, 0.5)
		"rumble", "shake":
			var amp := 10.0 if fx == "rumble" else 18.0
			var tw := create_tween()
			for i in 10:
				tw.tween_property(frame, "position", Vector2(randf_range(-amp, amp), randf_range(-amp, amp)) * (1.0 - i / 10.0), 0.045)
			tw.tween_property(frame, "position", Vector2.ZERO, 0.05)


func _exit() -> void:
	Sfx.voice_stop()
	if embedded:
		finished.emit()
		queue_free()
		return
	get_tree().change_scene_to_file(Game.back_scene)
