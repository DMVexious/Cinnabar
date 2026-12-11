extends Control
## Vertical slice: pick two items, fuse them; split an item; the result card explains why.
## Placeholder look (flat colours): the real art comes from the CUHK image pipeline once a style is chosen.

const INK := Color("1b1612")
const PAPER := Color("efe4cf")
const CINNABAR := Color("c0392b")
const GOLD := Color("c9a227")
const TYPE_COLOR := {"FORM": Color("c0392b"), "WORD": Color("2f6f8f"), "MEANING": Color("6a8f3a"), "SPLIT": Color("8a6d3b"), "START": Color("6b6155")}

var slots: Array[String] = ["", ""]
var grid: HFlowContainer
var slot_btn: Array[Button] = []
var fuse_btn: Button
var split_btn: Button
var card: RichTextLabel
var big: Label
var head: Label
var xp_bar: ProgressBar
var combo_bar: ProgressBar


func _ready() -> void:
	var font_path := "res://fonts/NotoSerifSC-Regular.otf"
	var f: Font = load(font_path) if ResourceLoader.exists(font_path) else SystemFont.new()
	if f is SystemFont:
		f.font_names = PackedStringArray(["Noto Serif SC", "Microsoft YaHei", "PingFang SC", "SimSun"])
	theme = Theme.new()
	theme.default_font = f
	theme.default_font_size = 20
	_build()
	_refresh()


func _style(bg: Color, border := Color.TRANSPARENT, r := 10) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.set_corner_radius_all(r)
	s.set_content_margin_all(10)
	if border.a > 0:
		s.set_border_width_all(2)
		s.border_color = border
	return s


func _build() -> void:
	var bg := ColorRect.new()
	bg.color = INK
	bg.set_anchors_preset(PRESET_FULL_RECT)
	add_child(bg)
	var root := MarginContainer.new()
	root.set_anchors_preset(PRESET_FULL_RECT)
	for m in ["left", "right", "top", "bottom"]:
		root.add_theme_constant_override("margin_" + m, 20)
	add_child(root)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 12)
	root.add_child(col)

	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 16)
	col.add_child(top)
	var title := Label.new()
	title.text = "字炉  Hanzi Forge"
	title.add_theme_font_size_override("font_size", 30)
	title.add_theme_color_override("font_color", PAPER)
	top.add_child(title)
	head = Label.new()
	head.add_theme_color_override("font_color", GOLD)
	head.size_flags_horizontal = SIZE_EXPAND_FILL
	head.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	top.add_child(head)
	xp_bar = _bar(CINNABAR, 160)
	top.add_child(xp_bar)
	combo_bar = _bar(GOLD, 100)
	top.add_child(combo_bar)

	var body := HBoxContainer.new()
	body.size_flags_vertical = SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 20)
	col.add_child(body)

	var scroll := ScrollContainer.new()
	scroll.size_flags_horizontal = SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	body.add_child(scroll)
	grid = HFlowContainer.new()
	grid.size_flags_horizontal = SIZE_EXPAND_FILL
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	scroll.add_child(grid)

	var side := VBoxContainer.new()
	side.custom_minimum_size.x = 440
	side.add_theme_constant_override("separation", 12)
	body.add_child(side)
	var slots_row := HBoxContainer.new()
	slots_row.alignment = BoxContainer.ALIGNMENT_CENTER
	slots_row.add_theme_constant_override("separation", 14)
	side.add_child(slots_row)
	for i in 2:
		var b := Button.new()
		b.custom_minimum_size = Vector2(110, 110)
		b.add_theme_font_size_override("font_size", 52)
		b.pressed.connect(_clear_slot.bind(i))
		slot_btn.append(b)
		slots_row.add_child(b)
		if i == 0:
			var plus := Label.new()
			plus.text = "+"
			plus.add_theme_font_size_override("font_size", 40)
			plus.add_theme_color_override("font_color", GOLD)
			slots_row.add_child(plus)
	var acts := HBoxContainer.new()
	acts.add_theme_constant_override("separation", 12)
	side.add_child(acts)
	fuse_btn = _action("Fuse 融合", CINNABAR, _on_fuse)
	split_btn = _action("Split 拆分", Color("6b6155"), _on_split)
	acts.add_child(fuse_btn)
	acts.add_child(split_btn)

	var panel := PanelContainer.new()
	panel.size_flags_vertical = SIZE_EXPAND_FILL
	panel.add_theme_stylebox_override("panel", _style(Color("2a231c"), Color("5a4a38")))
	side.add_child(panel)
	var inner := VBoxContainer.new()
	panel.add_child(inner)
	big = Label.new()
	big.add_theme_font_size_override("font_size", 84)
	big.add_theme_color_override("font_color", PAPER)
	big.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	inner.add_child(big)
	card = RichTextLabel.new()
	card.bbcode_enabled = true
	card.fit_content = false
	card.size_flags_vertical = SIZE_EXPAND_FILL
	card.add_theme_color_override("default_color", PAPER)
	card.text = "Pick two items on the left, then press Fuse.\nOr pick one and press Split."
	inner.add_child(card)


func _bar(c: Color, w: int) -> ProgressBar:
	var b := ProgressBar.new()
	b.custom_minimum_size = Vector2(w, 18)
	b.show_percentage = false
	b.size_flags_vertical = SIZE_SHRINK_CENTER
	b.add_theme_stylebox_override("fill", _style(c, Color.TRANSPARENT, 6))
	b.add_theme_stylebox_override("background", _style(Color("3a3026"), Color.TRANSPARENT, 6))
	return b


func _action(text: String, c: Color, cb: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.size_flags_horizontal = SIZE_EXPAND_FILL
	b.custom_minimum_size.y = 52
	b.add_theme_stylebox_override("normal", _style(c))
	b.add_theme_stylebox_override("hover", _style(c.lightened(0.15)))
	b.add_theme_stylebox_override("pressed", _style(c.darkened(0.2)))
	b.add_theme_stylebox_override("disabled", _style(Color("3a3026")))
	b.pressed.connect(cb)
	return b


func _process(_dt: float) -> void:
	combo_bar.value = Game.combo_state().frac * 100.0


func _refresh() -> void:
	for c in grid.get_children():
		c.queue_free()
	var items: Array = Game.item_order()
	items.reverse()  # newest first
	for w in items:
		var t: String = Game.S.discovered[w].type
		var b := Button.new()
		b.text = w
		b.custom_minimum_size = Vector2(64, 64)
		b.add_theme_font_size_override("font_size", 28)
		b.tooltip_text = "%s  %s\n%s" % [Game.pinyin(w), "★".repeat(Game.rarity_index(w) + 1), Game.gloss(w)]
		b.add_theme_stylebox_override("normal", _style(Color("2a231c"), TYPE_COLOR.get(t, Color("6b6155"))))
		b.add_theme_stylebox_override("hover", _style(Color("3a3026"), GOLD))
		b.add_theme_stylebox_override("pressed", _style(Color("3a3026"), CINNABAR))
		b.pressed.connect(_pick.bind(w))
		grid.add_child(b)
	for i in 2:
		slot_btn[i].text = slots[i] if slots[i] != "" else "·"
	fuse_btn.disabled = slots[0] == "" or slots[1] == ""
	split_btn.disabled = slots[0] == "" and slots[1] == ""
	var lv: int = int(Game.S.level)
	head.text = "Lv %d   ·   %d items   ·   HSK cap %d" % [lv, Game.S.discovered.size(), Game.forge_cap()]
	xp_bar.max_value = Game.xp_need(lv)
	xp_bar.value = Game.S.xp


func _pick(w: String) -> void:
	var i := 0 if slots[0] == "" else (1 if slots[1] == "" else 0)
	slots[i] = w
	_refresh()
	_show_item(w)


func _clear_slot(i: int) -> void:
	slots[i] = ""
	_refresh()


func _show_item(w: String) -> void:
	big.text = w
	var d: Dictionary = Game.S.discovered[w]
	var why: String = d.get("why", "A starting building block.")
	card.text = "[center][color=#c9a227]%s[/color]  %s[/center]\n%s\n\n[color=#a89c86]%s[/color]" % [Game.pinyin(w), "★".repeat(Game.rarity_index(w) + 1), Game.gloss(w), why]


func _show_result(r: Dictionary) -> void:
	var head_txt := ""
	var body := ""
	match r.kind:
		"new":
			big.text = r.item
			head_txt = "[color=#c0392b]NEW  %s[/color]   +%d xp   combo ×%d%s" % [r.type, r.xp, r.combo, "   [color=#c9a227]LEVEL UP![/color]" if r.levelUp else ""]
			body = "%s  %s\n%s\n\n[color=#a89c86]%s[/color]\n\n%d of %d results of this pair found." % [Game.pinyin(r.item), "★".repeat(r.tier + 1), Game.gloss(r.item), r.why, r.found, r.secrets]
		"route":
			big.text = r.item
			head_txt = "[color=#2f6f8f]NEW ROUTE[/color]   +%d xp" % r.xp
			body = "You already own %s, but this is another way to make it (%d paths).\n\n[color=#a89c86]%s[/color]" % [r.item, r.paths, r.why]
		"known":
			big.text = r.item
			head_txt = "[color=#8a7d6a]ALREADY KNOWN[/color]"
			body = "%s + %s makes %s again. %d/%d results of this pair found." % [r.a, r.b, r.item, r.found, r.secrets]
		"fizzle":
			big.text = "✕"
			head_txt = "[color=#8a7d6a]NOTHING HAPPENS[/color]"
			body = "These two don't combine yet." if r.reason != "highhsk" else "They would make something of HSK %d. Your forge reaches HSK %d for now." % [r.level, r.cap]
		"split":
			big.text = r.item
			head_txt = "[color=#8a6d3b]SPLIT[/color]"
			body = "\n".join(r.parts.map(func(p): return "%s  %s%s" % [p.item, Game.gloss(p.item).get_slice(";", 0), "   [color=#c0392b]NEW +%d xp[/color]" % p.xp if p.isNew else ""]))
		"unsplittable":
			big.text = r.item
			head_txt = "[color=#8a7d6a]CAN'T SPLIT[/color]"
			body = "%s is already a basic building block." % r.item
	card.text = "[center]%s[/center]\n\n%s" % [head_txt, body]


func _on_fuse() -> void:
	var r := Game.fuse(slots[0], slots[1])
	slots = ["", ""]
	_refresh()
	_show_result(r)
	if r.kind == "new":
		_pop(big)


func _on_split() -> void:
	var w: String = slots[0] if slots[0] != "" else slots[1]
	var r := Game.split(w)
	slots = ["", ""]
	_refresh()
	_show_result(r)


## Tiny scale pop on the big character; real animation arrives with the art pass.
func _pop(n: Control) -> void:
	n.pivot_offset = n.size / 2.0
	n.scale = Vector2(1.5, 1.5)
	create_tween().tween_property(n, "scale", Vector2.ONE, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
