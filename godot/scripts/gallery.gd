extends Control
## Bestiary: every creature (animated, click to attack), the cast, and a button per cutscene to play it.

func _ready() -> void:
	Game.demo = false
	theme = Ink.make_theme()
	var bg := ColorRect.new()
	bg.color = Ink.PAPER
	bg.set_anchors_preset(PRESET_FULL_RECT)
	add_child(bg)
	var scroll := ScrollContainer.new()
	scroll.set_anchors_preset(PRESET_FULL_RECT)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	add_child(scroll)
	var m := MarginContainer.new()
	m.size_flags_horizontal = SIZE_EXPAND_FILL
	for k in ["left", "right", "top", "bottom"]:
		m.add_theme_constant_override("margin_" + k, 24)
	scroll.add_child(m)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 14)
	m.add_child(col)

	var top := HBoxContainer.new()
	col.add_child(top)
	var back := Button.new()
	back.text = "← Forge"
	back.pressed.connect(func(): get_tree().change_scene_to_file("res://scenes/main.tscn"))
	top.add_child(back)
	var h := Label.new()
	h.text = "  Bestiary & cast"
	h.add_theme_font_size_override("font_size", 30)
	top.add_child(h)

	col.add_child(_heading("Creatures  (click one)"))
	var cr := HFlowContainer.new()
	cr.add_theme_constant_override("h_separation", 16)
	col.add_child(cr)
	for c in Game.CREATURES:
		var cell := VBoxContainer.new()
		var spr := CreatureSprite.new().setup(c)
		spr.custom_minimum_size = Vector2(260, 260)
		spr.mouse_filter = Control.MOUSE_FILTER_STOP
		spr.gui_input.connect(func(e: InputEvent):
			if e is InputEventMouseButton and e.pressed:
				spr.attack())
		cell.add_child(spr)
		var l := Label.new()
		l.text = Game.display_name(c)
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		cell.add_child(l)
		if DuelData.BOSSES.has(c):
			var db := Button.new()
			db.text = "Duel ⚔  practice"
			db.pressed.connect(func():
				Game.duel_id = c
				Game.demo = true  # practice: every move unlocked, word list topped up, nothing is saved
				Game.back_scene = "res://scenes/gallery.tscn"
				get_tree().change_scene_to_file("res://scenes/duel.tscn"))
			cell.add_child(db)
		cr.add_child(cell)

	col.add_child(_heading("Cast"))
	var pe := HFlowContainer.new()
	pe.add_theme_constant_override("h_separation", 12)
	pe.add_theme_constant_override("v_separation", 12)
	col.add_child(pe)
	for p in Game.PEOPLE:
		var cell := VBoxContainer.new()
		var t := TextureRect.new()
		t.texture = Game._tex("res://art/people/%s.webp" % p)
		t.custom_minimum_size = Vector2(150, 150)
		t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		cell.add_child(t)
		var l := Label.new()
		l.text = Game.display_name(p) if Game.cast.has(p) else p
		l.add_theme_font_size_override("font_size", 14)
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		cell.add_child(l)
		pe.add_child(cell)

	col.add_child(_heading("Cutscenes  (placeholders)"))
	var cs := HFlowContainer.new()
	cs.add_theme_constant_override("h_separation", 8)
	cs.add_theme_constant_override("v_separation", 8)
	col.add_child(cs)
	for id in Game.scenes_data:
		var b := Button.new()
		var title: Array = Game.scenes_data[id].get("title", [id, id])
		b.text = "%s  %s" % [title[0], title[1]]
		b.pressed.connect(func():
			Game.cutscene_id = id
			Game.back_scene = "res://scenes/gallery.tscn"
			get_tree().change_scene_to_file("res://scenes/cutscene.tscn"))
		cs.add_child(b)


func _heading(t: String) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", 24)
	l.add_theme_color_override("font_color", Ink.CINNABAR)
	return l
