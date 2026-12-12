class_name Ink
## Shared look: ink on paper. Palette, panel styles and the project theme (bundled CJK font).

const PAPER := Color("efe4cf")
const INK := Color("1b1612")
const CINNABAR := Color("c0392b")
const GOLD := Color("9a7b16")
const DIM := Color("6b5d4a")
const BLUE := Color("2f6f8f")
const TYPE_COLOR := {"FORM": CINNABAR, "WORD": BLUE, "MEANING": Color("5b7f2c"), "SPLIT": Color("8a6d3b"), "START": DIM}


static var _font: Font


static func font() -> Font:
	if _font == null:
		var path := "res://fonts/NotoSerifSC-Regular.otf"
		_font = load(path) if ResourceLoader.exists(path) else SystemFont.new()
	return _font


static func box(bg: Color, border := Color.TRANSPARENT, radius := 10, margin := 10) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.set_corner_radius_all(radius)
	s.set_content_margin_all(margin)
	if border.a > 0:
		s.set_border_width_all(2)
		s.border_color = border
	return s


static func panel(alpha := 0.86) -> StyleBoxFlat:
	return box(Color(PAPER, alpha), Color(INK, 0.55))


static func make_theme() -> Theme:
	var t := Theme.new()
	var path := "res://fonts/NotoSerifSC-Regular.otf"
	var f: Font = load(path) if ResourceLoader.exists(path) else SystemFont.new()
	if f is SystemFont:
		f.font_names = PackedStringArray(["Noto Serif SC", "Microsoft YaHei", "PingFang SC", "SimSun"])
	t.default_font = f
	t.default_font_size = 20
	for cls in ["Label", "RichTextLabel"]:
		t.set_color("font_color" if cls == "Label" else "default_color", cls, INK)
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		t.set_color(c, "Button", INK)
	t.set_color("font_disabled_color", "Button", Color(DIM, 0.6))
	t.set_stylebox("normal", "Button", box(Color(1, 0.97, 0.9, 0.9), Color(INK, 0.5)))
	t.set_stylebox("hover", "Button", box(Color(1, 1, 0.95, 1), GOLD))
	t.set_stylebox("pressed", "Button", box(Color("e4d6b8"), CINNABAR))
	t.set_stylebox("disabled", "Button", box(Color(PAPER, 0.5), Color(INK, 0.2)))
	t.set_stylebox("focus", "Button", StyleBoxEmpty.new())
	return t
