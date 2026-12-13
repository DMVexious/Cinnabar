extends Control
## The quest challenges that were placeholders, ported from js/steps.js: exam, listen, haggle, navigate, track, ritual.
## Set `step` before adding to the tree; `done(passed)` fires once. Closing with ✕ counts as not passed.
## shortcut: listen plays no voice (no TTS in the game yet), so the word is shown as pinyin via its hint button only.

signal done(passed: bool)
signal picked(value)

const N := 5  # grid size
const NUM := ["", "一", "两", "三", "四", "五"]
const EN_NUM := ["", "1", "2", "3", "4", "5"]
const DIRS := {"up": Vector2i(0, -1), "down": Vector2i(0, 1), "left": Vector2i(-1, 0), "right": Vector2i(1, 0)}
const DZ_NAV := {"up": "上", "down": "下", "left": "左", "right": "右"}
const DZ_TRACK := {"up": "前", "down": "后", "left": "左", "right": "右"}
const TITLES := {
	"exam": ["考试", "Exam: word order"], "listen": ["听一听", "Listen and pick"], "haggle": ["讲价", "Haggle"],
	"navigate": ["问路", "Find the way"], "track": ["脚印", "Follow the tracks"], "ritual": ["仪式", "Put it in order"],
}

var step := {}
var closed := false
var slips := 0
var body: VBoxContainer
var foot: Label


func _ready() -> void:
	theme = Ink.make_theme()  # the game's font (with Chinese and pinyin) for everything on this screen
	# under a CanvasLayer there is no parent rect to anchor to, so take the viewport size directly
	position = Vector2.ZERO
	size = get_viewport_rect().size
	set_anchors_preset(PRESET_FULL_RECT)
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
	vb.add_theme_constant_override("separation", 10)
	card.add_child(vb)
	var head := HBoxContainer.new()
	vb.add_child(head)
	var t: Array = TITLES[step.type]
	var title := Label.new()
	title.text = "%s   %s" % [t[0], t[1]]
	title.add_theme_font_override("font", Ink.font())
	title.add_theme_font_size_override("font_size", 22)
	title.add_theme_color_override("font_color", Ink.CINNABAR)
	title.size_flags_horizontal = SIZE_EXPAND_FILL
	head.add_child(title)
	var x := Button.new()
	x.text = "✕"
	x.pressed.connect(func(): _end(false))
	head.add_child(x)
	body = VBoxContainer.new()
	body.add_theme_constant_override("separation", 10)
	body.custom_minimum_size = Vector2(600, 300)
	vb.add_child(body)
	foot = Label.new()
	foot.add_theme_color_override("font_color", Ink.DIM)
	foot.add_theme_font_size_override("font_size", 14)
	vb.add_child(foot)
	call_deferred("_run")  # after the caller has connected `done`


func _run() -> void:
	var ok := false
	match step.type:
		"exam": ok = await _exam()
		"listen": ok = await _listen()
		"haggle": ok = await _haggle()
		"navigate", "track": ok = await _grid()
		"ritual": ok = await _ritual()
	if not closed:
		_end(ok)


func _end(ok: bool) -> void:
	if closed:
		return
	closed = true
	done.emit(ok)


# ---- helpers ----------------------------------------------------------------

func _clear() -> void:
	for c in body.get_children():
		body.remove_child(c)
		c.queue_free()


func _text(t: String, size := 18, color := Ink.INK) -> Label:
	var l := Label.new()
	l.text = t
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	return l


func _btn(text: String, v, parent: Node = null, disabled := false) -> Button:
	var b := Button.new()
	b.text = text
	b.add_theme_font_size_override("font_size", 18)
	b.custom_minimum_size = Vector2(0, 40)
	b.disabled = disabled
	b.pressed.connect(func(): picked.emit(v))
	(parent if parent else body).add_child(b)
	return b


func _pick() -> Variant:
	return await picked


func _prog(i: int, n: int) -> void:
	foot.text = "%d / %d%s" % [i + 1, n, ("  ·  %d slip%s" % [slips, "" if slips == 1 else "s"]) if slips else ""]


func _slip() -> void:
	slips += 1
	Sfx.cue("fizzle")


func _win() -> void:
	Sfx.cue("quest")


# ---- exam: put the words in order -------------------------------------------

func _exam() -> bool:
	for i in step.items.size():
		var it: Dictionary = step.items[i]
		var want := "".join(PackedStringArray(it.words))
		var order: Array = range(it.words.size())
		order.shuffle()
		var got: Array = []  # indexes into it.words, in the order tapped
		while true:
			_clear()
			body.add_child(_text(it.en, 18, Ink.DIM))
			var words := []
			for k in got:
				words.append(it.words[k])
			body.add_child(_text(" ".join(PackedStringArray(words)) if got.size() else "Tap the words in order", 26))
			var row := HFlowContainer.new()
			body.add_child(row)
			for k in order:
				if not got.has(k):
					_btn(it.words[k], k, row)
			_btn("Reset", "reset")
			_prog(i, step.items.size())
			var v = await _pick()
			if closed:
				return false
			if v is String:  # reset
				got.clear()
				continue
			got.append(v)
			if got.size() == it.words.size():
				if "".join(PackedStringArray(words_of(it, got))) == want:
					_win()
					_text_flash(" ".join(PackedStringArray(words_of(it, got))), Color("4f7a2a"))
					await get_tree().create_timer(0.9).timeout
					if closed:
						return false
					break
				_slip()
				_prog(i, step.items.size())
				await get_tree().create_timer(0.7).timeout
				if closed:
					return false
				got.clear()
	return true


func words_of(it: Dictionary, got: Array) -> Array:
	var out := []
	for k in got:
		out.append(it.words[k])
	return out


func _text_flash(t: String, color: Color) -> void:
	_clear()
	body.add_child(_text(t, 26, color))


# ---- listen: pick the word you hear -----------------------------------------

func _listen() -> bool:
	var allow: int = step.get("allow", 2)
	for i in step.items.size():
		var it: Dictionary = step.items[i]
		var hint := false
		var wrong: Array = []
		Voice.say(it.say)  # the word is read once, when the question appears
		while true:
			_clear()
			body.add_child(_text("Listen. Which word is it?", 18, Ink.DIM))
			var row := HBoxContainer.new()
			body.add_child(row)
			var play := Button.new()
			play.text = "🔊"
			play.disabled = not Voice.available()
			play.tooltip_text = "Play the word" if Voice.available() else "No Chinese voice on this PC"
			play.pressed.connect(Voice.say.bind(it.say))
			row.add_child(play)
			var hb := Button.new()
			hb.text = "No sound? Show pinyin"
			hb.pressed.connect(func(): picked.emit("hint"))
			row.add_child(hb)
			if hint:
				row.add_child(_text(Game.pinyin(it.say), 18, Ink.GOLD))
			var opts: Array = it.opts.duplicate()
			opts.shuffle()
			var grid := HFlowContainer.new()
			body.add_child(grid)
			for o in opts:
				_btn(o, o, grid, wrong.has(o))
			_prog(i, step.items.size())
			var v = await _pick()
			if closed:
				return false
			if v == "hint":
				hint = true
				continue
			if v == it.say:
				_win()
				await get_tree().create_timer(0.8).timeout
				if closed:
					return false
				break
			wrong.append(v)
			_slip()
			_prog(i, step.items.size())
			if slips > allow:
				_clear()
				body.add_child(_text("Too many slips. Listen again and come back.", 18))
				await get_tree().create_timer(1.4).timeout
				return false
	return true


# ---- haggle: say the right thing at the stall -------------------------------

func _haggle() -> bool:
	var allow: int = step.get("allow", 2)
	for i in step.rounds.size():
		var r: Dictionary = step.rounds[i]
		var opts: Array = r.opts.duplicate()
		opts.shuffle()
		var wrong: Array = []
		while true:
			_clear()
			body.add_child(_text(r.npc[0], 22))
			body.add_child(_text(r.npc[1], 15, Ink.DIM))
			for k in opts.size():
				var o: Dictionary = opts[k]
				_btn("%s\n%s" % [o.zh, o.en], k, null, wrong.has(k))
			_prog(i, step.rounds.size())
			var v = await _pick()
			if closed:
				return false
			if opts[v].get("ok", false):
				_win()
				await get_tree().create_timer(0.9).timeout
				if closed:
					return false
				break
			wrong.append(v)
			_slip()
			_prog(i, step.rounds.size())
			if slips > allow:
				_clear()
				body.add_child(_text("He shakes his head. Think about the numbers and measure words, then try again.", 18))
				await get_tree().create_timer(1.6).timeout
				return false
	return true


# ---- navigate / track: follow directions on a grid --------------------------

func _grid() -> bool:
	var track: bool = step.type == "track"
	var dz: Dictionary = DZ_TRACK if track else DZ_NAV
	for i in step.routes.size():
		var route: Array = step.routes[i]
		var start := Vector2i(0, N - 1)
		var path: Array = [start]
		var cur := start
		var zh_parts := []
		var en_parts := []
		for k in route.size():
			var d: String = route[k][0]
			var n: int = route[k][1]
			for s in n:
				cur += DIRS[d]
				path.append(cur)
			zh_parts.append("%s往%s走%s步" % ["再" if k else "先", dz[d], NUM[n]])
			en_parts.append("%s go %s %s step%s" % ["then" if k else "First", d, EN_NUM[n], "s" if n > 1 else ""])
		var zh: String = "，".join(PackedStringArray(zh_parts)) + "。"
		var en: String = ", ".join(PackedStringArray(en_parts)) + "."
		var goal := cur
		var pos := start
		while true:
			_clear()
			body.add_child(_text(zh, 22))
			body.add_child(_text(en, 15, Ink.DIM))
			var grid := GridContainer.new()
			grid.columns = N
			body.add_child(grid)
			for r in N:
				for c in N:
					var cell := Vector2i(c, r)
					var t := ""
					if cell == pos:
						t = "🧍"
					elif cell == goal:
						t = "🐾" if track else "🏮"
					elif track and path.has(cell):
						t = "·"
					var l := _text(t, 20)
					l.custom_minimum_size = Vector2(44, 40)
					l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
					grid.add_child(l)
			var pad := HBoxContainer.new()
			body.add_child(pad)
			_btn("↑", "up", pad)
			_btn("←", "left", pad)
			_btn("↓", "down", pad)
			_btn("→", "right", pad)
			_btn("Reset", "reset", pad)
			_prog(i, step.routes.size())
			var v = await _pick()
			if closed:
				return false
			if v == "reset":
				pos = start
				_slip()
				_prog(i, step.routes.size())
				continue
			var nxt: Vector2i = pos + DIRS[v]
			if nxt.x < 0 or nxt.y < 0 or nxt.x >= N or nxt.y >= N:
				continue
			pos = nxt
			if pos == goal:
				_win()
				await get_tree().create_timer(0.9).timeout
				if closed:
					return false
				break
	return true


# ---- ritual: put the events in order ----------------------------------------

func _ritual() -> bool:
	for i in step.items.size():
		var it: Dictionary = step.items[i]
		var n: int = it.cards.size()
		var order: Array = range(n)
		order.shuffle()
		var next0 := 0
		while true:
			_clear()
			body.add_child(_text(it.title[0], 22))
			body.add_child(_text(it.title[1], 15, Ink.DIM))
			for k in order:
				var c: Dictionary = it.cards[k]
				var label := "%s  %s" % [c.zh, c.en]
				if k < next0:
					label = "%d  %s" % [k + 1, label]
				_btn(label, k, null, k < next0)
			_prog(i, step.items.size())
			var v = await _pick()
			if closed:
				return false
			if v == next0:
				next0 += 1
				Sfx.cue("quest")
				if next0 == n:
					await get_tree().create_timer(0.8).timeout
					if closed:
						return false
					break
			else:
				_slip()
				_prog(i, step.items.size())
	return true
