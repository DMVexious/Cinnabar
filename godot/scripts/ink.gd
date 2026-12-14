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
		_add_latin(_font)
	return _font


## Pinyin tone marks and Latin letters: the CJK subset has none, so they fall back to a Latin subset of Noto Sans.
static func _add_latin(f: Font) -> void:
	var p := "res://fonts/NotoSans-Latin-Sub.ttf"
	if f is FontFile and ResourceLoader.exists(p):
		var fb := [load(p)]
		if ResourceLoader.exists("res://fonts/NotoSerifSC-Punct.otf"):
			fb.append(load("res://fonts/NotoSerifSC-Punct.otf"))
		if ResourceLoader.exists("res://fonts/NotoSansSymbols2-Sub.ttf"):
			fb.append(load("res://fonts/NotoSansSymbols2-Sub.ttf"))
		if ResourceLoader.exists("res://fonts/NotoEmoji-Sub.ttf"):
			fb.append(load("res://fonts/NotoEmoji-Sub.ttf"))
		f.fallbacks = fb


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


static var _theme: Theme


## A button-like face: cream paper, hairline ink border, a deeper bottom edge so it reads as a pressable seal.
static func face(bg: Color, border: Color, bottom := 3, radius := 10, shadow := 0.18) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(1)
	s.border_width_bottom = bottom
	s.set_corner_radius_all(radius)
	s.content_margin_left = 16
	s.content_margin_right = 16
	s.content_margin_top = 8
	s.content_margin_bottom = 8
	s.anti_aliasing = true
	if shadow > 0.0:
		s.shadow_color = Color(0.24, 0.16, 0.08, shadow)
		s.shadow_size = 4
		s.shadow_offset = Vector2(0, 2)
	return s


## The project look, built once and shared: every screen (and the root window, see game.gd) uses this theme.
static func make_theme() -> Theme:
	if _theme != null:
		return _theme
	var t := Theme.new()
	var path := "res://fonts/NotoSerifSC-Regular.otf"
	var f: Font = load(path) if ResourceLoader.exists(path) else SystemFont.new()
	if f is SystemFont:
		f.font_names = PackedStringArray(["Noto Serif SC", "Microsoft YaHei", "PingFang SC", "SimSun"])
	if f is FontFile and ResourceLoader.exists("res://fonts/NotoSans-Latin-Sub.ttf"):
		f.fallbacks = [load("res://fonts/NotoSans-Latin-Sub.ttf")]
	_add_latin(f)
	t.default_font = f
	t.default_font_size = 20
	var line := Color(0.157, 0.11, 0.07, 0.32)  # the web bright theme hairline, a little stronger
	var red := Color("c8321f")
	var deep := Color("8e2114")
	var cream := Color("fbf5e6")
	var shade := Color("efe5cc")
	for cls in ["Label", "RichTextLabel"]:
		t.set_color("font_color" if cls == "Label" else "default_color", cls, INK)
	_buttons(t, line, red, deep, cream, shade)
	_fields(t, line, red)
	_popups(t, line, red, deep, cream)
	_theme = t
	return t


## Button, OptionButton, MenuButton faces and the CheckBox tick box.
static func _buttons(t: Theme, line: Color, red: Color, deep: Color, cream: Color, shade: Color) -> void:
	var normal := face(cream, line)
	var hover := face(Color("fffaf0"), red)
	var pressed := face(red, deep, 1, 10, 0.1)
	pressed.content_margin_top = 10  # the label sinks 2 px while held or toggled on
	pressed.content_margin_bottom = 6
	var hover_pressed: StyleBoxFlat = pressed.duplicate()
	hover_pressed.bg_color = Color("dc4530")
	var disabled := face(Color(shade, 0.7), Color(line, 0.15), 1, 10, 0.0)
	var focus := StyleBoxFlat.new()
	focus.draw_center = false
	focus.border_color = Color(red, 0.85)
	focus.set_border_width_all(2)
	focus.set_corner_radius_all(12)
	focus.set_expand_margin_all(3)
	for cls in ["Button", "OptionButton", "MenuButton"]:
		t.set_stylebox("normal", cls, normal)
		t.set_stylebox("hover", cls, hover)
		t.set_stylebox("pressed", cls, pressed)
		t.set_stylebox("hover_pressed", cls, hover_pressed)
		t.set_stylebox("disabled", cls, disabled)
		t.set_stylebox("focus", cls, focus)
		for c in ["font_color", "font_focus_color"]:
			t.set_color(c, cls, INK)
		t.set_color("font_hover_color", cls, deep)
		t.set_color("font_pressed_color", cls, cream)
		t.set_color("font_hover_pressed_color", cls, cream)
		t.set_color("font_disabled_color", cls, Color(DIM, 0.55))
		t.set_constant("h_separation", cls, 8)
	t.set_icon("arrow", "OptionButton", _chevron(DIM))
	var flat := StyleBoxEmpty.new()  # CheckBox: no face around the row, just the tick box
	flat.set_content_margin_all(4)
	for st in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
		t.set_stylebox(st, "CheckBox", flat)
	t.set_stylebox("focus", "CheckBox", focus)
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_hover_pressed_color", "font_focus_color"]:
		t.set_color(c, "CheckBox", INK)
	t.set_icon("checked", "CheckBox", _check_icon(true, red))
	t.set_icon("unchecked", "CheckBox", _check_icon(false, red))
	t.set_icon("checked_disabled", "CheckBox", _check_icon(true, Color(DIM, 0.5)))
	t.set_icon("unchecked_disabled", "CheckBox", _check_icon(false, Color(DIM, 0.5)))


## LineEdit and TextEdit: white paper with a cinnabar edge and caret while typing. Sliders and scrollbars.
static func _fields(t: Theme, line: Color, red: Color) -> void:
	var field := face(Color("fffdf6"), line, 1, 8, 0.0)
	field.content_margin_left = 12
	field.content_margin_right = 12
	field.content_margin_top = 6
	field.content_margin_bottom = 6
	var field_focus: StyleBoxFlat = field.duplicate()
	field_focus.bg_color = Color.WHITE
	field_focus.border_color = red
	field_focus.border_width_bottom = 2
	for cls in ["LineEdit", "TextEdit"]:
		t.set_stylebox("normal", cls, field)
		t.set_stylebox("focus", cls, field_focus)
		t.set_stylebox("read_only", cls, field)
		t.set_color("font_color", cls, INK)
		t.set_color("font_placeholder_color", cls, Color(DIM, 0.75))
		t.set_color("caret_color", cls, red)
		t.set_color("selection_color", cls, Color(red, 0.25))
		t.set_color("font_selected_color", cls, INK)
	var groove := StyleBoxFlat.new()  # slider: a thin ink groove, filled cinnabar up to the grabber
	groove.bg_color = Color(INK, 0.14)
	groove.set_corner_radius_all(4)
	groove.content_margin_top = 3
	groove.content_margin_bottom = 3
	var filled: StyleBoxFlat = groove.duplicate()
	filled.bg_color = red
	t.set_stylebox("slider", "HSlider", groove)
	t.set_stylebox("grabber_area", "HSlider", filled)
	t.set_stylebox("grabber_area_highlight", "HSlider", filled)
	t.set_icon("grabber", "HSlider", _dot(red, 11))
	t.set_icon("grabber_highlight", "HSlider", _dot(Color("dc4530"), 12))
	t.set_icon("grabber_disabled", "HSlider", _dot(Color(DIM, 0.5), 10))
	var thumb := box(Color(INK, 0.3), Color.TRANSPARENT, 4, 0)
	thumb.content_margin_left = 4
	thumb.content_margin_right = 4
	var thumb_hot: StyleBoxFlat = thumb.duplicate()
	thumb_hot.bg_color = Color(red, 0.7)
	var track := box(Color(INK, 0.06), Color.TRANSPARENT, 4, 0)
	track.content_margin_left = 4
	track.content_margin_right = 4
	for cls in ["VScrollBar", "HScrollBar"]:
		t.set_stylebox("scroll", cls, track)
		t.set_stylebox("grabber", cls, thumb)
		t.set_stylebox("grabber_highlight", cls, thumb_hot)
		t.set_stylebox("grabber_pressed", cls, thumb_hot)


## Popup menus, dialogs, embedded windows and tooltips: a cream card with a soft shadow.
static func _popups(t: Theme, line: Color, red: Color, deep: Color, cream: Color) -> void:
	var card := box(Color(cream, 0.98), line, 12, 14)
	card.set_border_width_all(1)
	card.shadow_color = Color(0.24, 0.16, 0.08, 0.25)
	card.shadow_size = 12
	card.shadow_offset = Vector2(0, 4)
	t.set_stylebox("panel", "PopupMenu", card)
	t.set_stylebox("panel", "PopupPanel", card)
	t.set_stylebox("panel", "AcceptDialog", box(Color(cream, 0.98), Color.TRANSPARENT, 0, 12))  # square: it sits inside the frame
	var frame: StyleBoxFlat = card.duplicate()  # a dialog window: the frame grows up over the title bar
	frame.set_expand_margin_all(8)
	frame.expand_margin_top = 38
	t.set_stylebox("embedded_border", "Window", frame)
	t.set_stylebox("embedded_unfocused_border", "Window", frame)
	t.set_icon("close", "Window", _cross(DIM))
	t.set_icon("close_pressed", "Window", _cross(red))
	t.set_color("title_color", "Window", INK)
	t.set_font_size("title_font_size", "Window", 18)
	t.set_stylebox("hover", "PopupMenu", box(Color(red, 0.12), Color.TRANSPARENT, 6, 4))
	t.set_color("font_color", "PopupMenu", INK)
	t.set_color("font_hover_color", "PopupMenu", deep)
	t.set_color("font_disabled_color", "PopupMenu", Color(DIM, 0.55))
	t.set_constant("v_separation", "PopupMenu", 12)
	t.set_stylebox("panel", "TooltipPanel", box(Color(INK, 0.94), Color.TRANSPARENT, 6, 8))
	t.set_color("font_color", "TooltipLabel", cream)
	t.set_font_size("font_size", "TooltipLabel", 15)
	t.set_constant("buttons_separation", "AcceptDialog", 14)


## Small drawn icons (no image files): the CheckBox tick box, the close cross, the OptionButton chevron, the slider grabber.
static func _check_icon(on: bool, col: Color) -> ImageTexture:
	var n := 26
	var img := Image.create(n, n, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	for y in range(2, n - 2):
		for x in range(2, n - 2):
			var rim := x < 4 or x >= n - 4 or y < 4 or y >= n - 4
			img.set_pixel(x, y, col if on else (Color(INK, 0.55) if rim else Color("fffdf6")))
	if on:  # a cream tick
		for i in 5:
			_px(img, 7 + i, 12 + i, Color("fbf5e6"))
		for i in 9:
			_px(img, 11 + i, 16 - i, Color("fbf5e6"))
	return ImageTexture.create_from_image(img)


static func _cross(col: Color) -> ImageTexture:
	var img := Image.create(16, 16, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	for i in 12:
		_px(img, 1 + i, 1 + i, col)
		_px(img, 13 - i, 1 + i, col)
	return ImageTexture.create_from_image(img)


static func _chevron(col: Color) -> ImageTexture:
	var img := Image.create(16, 16, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	for i in 6:
		_px(img, 2 + i, 5 + i, col)
		_px(img, 13 - i, 5 + i, col)
	return ImageTexture.create_from_image(img)


static func _px(img: Image, x: int, y: int, c: Color) -> void:
	for dy in 2:
		for dx in 2:
			if x + dx < img.get_width() and y + dy < img.get_height():
				img.set_pixel(x + dx, y + dy, c)


static func _dot(col: Color, r: int) -> ImageTexture:
	var n := r * 2 + 4
	var img := Image.create(n, n, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	var c := Vector2(n / 2.0, n / 2.0)
	for y in n:
		for x in n:
			var d := Vector2(x + 0.5, y + 0.5).distance_to(c)
			if d <= r:
				img.set_pixel(x, y, Color("fbf5e6") if d <= r - 4 else col)
			elif d <= r + 1:
				img.set_pixel(x, y, Color(col, r + 1 - d))
	return ImageTexture.create_from_image(img)
