extends Control
## 🎭 Avatar: choose your painted hero and name. Each hero brings one small duel perk (DuelState applies it).
## Port of js/avatar.js. shortcut: only the hero1 fighter poses are painted, so every hero fights with hero1's poses for now.

signal closed

const PERKS := {
	"hero1": {"name": "Sturdy", "desc": "+1 HP in every duel."},
	"hero2": {"name": "Calm", "desc": "The first wrong answer of each duel costs nothing."},
	"hero3": {"name": "Scholar", "desc": "Combo bonus starts at ×2 instead of ×3."},
	"hero4": {"name": "Fierce", "desc": "Every hit does +1 damage."},
	"hero5": {"name": "Lucky", "desc": "1 in 4 wrong answers costs nothing."},
	"hero6": {"name": "Second wind", "desc": "Every 3rd right answer in a row heals 1 HP."},
}

var name_edit: LineEdit
var perk_lbl: Label
var hero_btns: Dictionary = {}
var chosen := "hero1"


func _ready() -> void:
	theme = Ink.make_theme()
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
	card.custom_minimum_size = Vector2(640, 0)
	center.add_child(card)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	card.add_child(vb)

	var title := Label.new()
	title.text = "🎭  Choose your hero"
	title.add_theme_font_override("font", Ink.font())
	title.add_theme_font_size_override("font_size", 26)
	title.add_theme_color_override("font_color", Ink.CINNABAR)
	vb.add_child(title)

	var av: Dictionary = Game.S.adv.get("avatar", {})
	chosen = str(av.get("sprite", "hero1"))
	var grid := GridContainer.new()
	grid.columns = 6
	grid.add_theme_constant_override("h_separation", 8)
	vb.add_child(grid)
	for k in range(1, 7):
		var id := "hero%d" % k
		var b := Button.new()
		b.toggle_mode = true
		b.custom_minimum_size = Vector2(92, 110)
		b.expand_icon = true
		b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
		b.vertical_icon_alignment = VERTICAL_ALIGNMENT_TOP
		var tex := load("res://art/people/%s.webp" % id) as Texture2D
		b.icon = tex
		b.text = PERKS[id].name
		b.add_theme_font_size_override("font_size", 14)
		b.pressed.connect(_choose.bind(id))
		grid.add_child(b)
		hero_btns[id] = b

	perk_lbl = Label.new()
	perk_lbl.add_theme_font_size_override("font_size", 16)
	perk_lbl.add_theme_color_override("font_color", Ink.DIM)
	perk_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	perk_lbl.custom_minimum_size = Vector2(600, 0)
	vb.add_child(perk_lbl)

	name_edit = LineEdit.new()
	name_edit.placeholder_text = "Your name (up to 12 characters)"
	name_edit.max_length = 12
	name_edit.text = "" if str(av.get("name", "You")) == "You" else str(av.get("name", ""))
	vb.add_child(name_edit)

	var done := Button.new()
	done.text = "Done"
	done.pressed.connect(_done)
	vb.add_child(done)
	_choose(chosen)


func _choose(id: String) -> void:
	chosen = id
	for k in hero_btns:
		hero_btns[k].button_pressed = k == id
	perk_lbl.text = "%s: %s" % [PERKS[id].name, PERKS[id].desc]


func _done() -> void:
	var nm := name_edit.text.strip_edges().substr(0, 12)
	Game.S.adv["avatar"] = {"sprite": chosen, "name": nm if nm != "" else "You", "chosen": true}
	Game.save()
	closed.emit()
	queue_free()
