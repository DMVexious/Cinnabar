extends Control
## 星 Constellation: a force-directed graph of everything you have discovered (port of js/graph.js).
## Words are stars, lines are how they were made. Hover a star to light up its family tree, drag to move it, wheel to zoom,
## click a legend chip to hide a kind of link. shortcut: click shows the word in the status line, not the full codex card.

const COLORS := {"FORM": Color("3fe0a8"), "WORD": Color("f2c14e"), "MEANING": Color("8f9bff"), "SOUND": Color("ff7ebd"),
	"SPLIT": Color("57c7ff"), "START": Color("e8412f"), "GIFT": Color("ffc94d"), "ROOT": Color("e8412f")}
const RCOL := [Color("d9d2c0"), Color("3fe0a8"), Color("57a8ff"), Color("b98bff"), Color("ffc94d")]
const CELL := 120.0

var nodes: Dictionary = {}  # word -> {id, pos, vel, born, type, r, rarity, deg}
var edges: Array = []  # [a_word, b_word, type]
var cam := Vector2.ZERO
var zoom := 1.0
var alpha := 1.0
var hover := ""
var lineage_up: Dictionary = {}
var lineage_down: Dictionary = {}
var drag_node := ""
var drag_pan := false
var drag_moved := false
var drag_start := Vector2.ZERO
var drag_cam := Vector2.ZERO
var hidden_types: Dictionary = {}
var status := ""
var legend_btns: Dictionary = {}
var t0 := 0.0


func _ready() -> void:
	theme = Ink.make_theme()  # the game's font (with Chinese and pinyin) for everything on this screen
	position = Vector2.ZERO
	size = get_viewport_rect().size
	t0 = Time.get_ticks_msec() / 1000.0
	mouse_filter = MOUSE_FILTER_STOP
	var title := Label.new()
	title.text = "星  Constellation"
	title.add_theme_font_override("font", Ink.font())
	title.add_theme_font_size_override("font_size", 30)
	title.add_theme_color_override("font_color", Ink.PAPER)
	title.position = Vector2(28, 14)
	title.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(title)
	var legend := VBoxContainer.new()
	legend.position = Vector2(1060, 96)
	legend.add_theme_constant_override("separation", 6)
	add_child(legend)
	for t in ["FORM", "WORD", "MEANING", "SPLIT", "SOUND", "START", "ROOT"]:
		var b := Button.new()
		b.text = t.capitalize()
		b.toggle_mode = true
		b.button_pressed = true
		b.add_theme_font_size_override("font_size", 15)
		b.add_theme_color_override("font_color", COLORS[t])
		b.custom_minimum_size = Vector2(180, 32)
		b.toggled.connect(func(on: bool): _set_hidden(t, not on))
		legend.add_child(b)
		legend_btns[t] = b
	var hint := Label.new()
	hint.text = "drag to move · wheel to zoom · hover a star to see its family tree"
	hint.add_theme_font_size_override("font_size", 14)
	hint.add_theme_color_override("font_color", Color("7d8194"))
	hint.position = Vector2(28, 58)
	hint.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(hint)
	Nav.tabs(self, "book")
	_sync()


func _set_hidden(t: String, h: bool) -> void:
	if h:
		hidden_types[t] = true
	else:
		hidden_types.erase(t)
	Sfx.cue("blip")


func _process(_dt: float) -> void:
	_step()
	queue_redraw()


# ---------- graph data ----------

func _sync() -> void:
	var i := 0
	var starters := Game.starters.size()
	for w in Game.S.discovered:
		if nodes.has(w):
			i += 1
			continue
		var d: Dictionary = Game.S.discovered[w]
		var pos := Vector2.ZERO
		var parent := ""
		if d.get("from") is Array and not d.from.is_empty() and nodes.has(d.from[0]):
			parent = d.from[0]
		if parent != "":
			pos = nodes[parent].pos + Vector2(randf() - 0.5, randf() - 0.5) * 60.0
		else:
			var a := float(i) / maxf(1.0, starters) * TAU
			pos = Vector2(cos(a), sin(a)) * 120.0
		nodes[w] = {"id": w, "pos": pos, "vel": Vector2.ZERO, "born": Time.get_ticks_msec() / 1000.0,
			"type": d.get("type", ""), "r": 12.0, "rarity": Game.rarity_index(w), "deg": 0}
		i += 1
	edges = []
	for w in Game.S.discovered:
		var d: Dictionary = Game.S.discovered[w]
		if d.get("from") is Array:
			for f in d.from:
				edges.append([f, w, d.get("type", "")])
	for r in Game.S.routes:
		for p in Game.S.routes[r]:
			edges.append([p[0], r, p[2]])
			if p[1] != p[0]:
				edges.append([p[1], r, p[2]])
	# keep only edges between known stars, then size the stars by how connected they are
	var kept: Array = []
	for e in edges:
		if nodes.has(e[0]) and nodes.has(e[1]):
			kept.append(e)
	edges = kept
	for n in nodes.values():
		n.deg = 0
	for e in edges:
		nodes[e[0]].deg += 1
		nodes[e[1]].deg += 1
	for n in nodes.values():
		n.r = 12.0 + minf(14.0, sqrt(float(n.deg)) * 3.0) + (4.0 if String(n.id).length() > 1 else 0.0)
	alpha = maxf(alpha, 0.6)


func _step() -> void:
	if nodes.is_empty():
		return
	var grid: Dictionary = {}
	for w in nodes:
		var n: Dictionary = nodes[w]
		var k := Vector2i(floori(n.pos.x / CELL), floori(n.pos.y / CELL))
		if not grid.has(k):
			grid[k] = []
		grid[k].append(w)
	for w in nodes:
		var n: Dictionary = nodes[w]
		var gk := Vector2i(floori(n.pos.x / CELL), floori(n.pos.y / CELL))
		for dx in range(-1, 2):
			for dy in range(-1, 2):
				var bucket: Array = grid.get(gk + Vector2i(dx, dy), [])
				for o in bucket:
					if o == w:
						continue
					var m: Dictionary = nodes[o]
					var dd: Vector2 = n.pos - m.pos
					var d2 := dd.x * dd.x + dd.y * dd.y + 0.01
					if d2 > CELL * CELL:
						continue
					n.vel += dd * (1500.0 / d2) * alpha * 0.05
		n.vel -= n.pos * 0.0009 * alpha
		if n.type == "START":
			n.vel -= n.pos * 0.004
	for e in edges:
		var a: Dictionary = nodes[e[0]]
		var b: Dictionary = nodes[e[1]]
		var dv: Vector2 = b.pos - a.pos
		var d := maxf(dv.length(), 0.001)
		var f := (d - 90.0) * 0.004 * alpha
		a.vel += dv / d * f
		b.vel -= dv / d * f
	for w in nodes:
		var n: Dictionary = nodes[w]
		if w == drag_node:
			continue
		n.vel *= 0.82
		n.pos += Vector2(clampf(n.vel.x, -20.0, 20.0), clampf(n.vel.y, -20.0, 20.0))
	alpha = maxf(0.04, alpha * 0.995)


func _lineage(w: String) -> void:
	lineage_up = {}
	lineage_down = {}
	if w == "":
		return
	lineage_up[w] = true
	var stack: Array = [w]
	while not stack.is_empty():
		var x: String = stack.pop_back()
		var d: Dictionary = Game.S.discovered.get(x, {})
		if d.get("from") is Array:
			for f in d.from:
				if nodes.has(f) and not lineage_up.has(f):
					lineage_up[f] = true
					stack.append(f)
	lineage_down[w] = true
	for e in edges:
		if e[0] == w:
			lineage_down[e[1]] = true


func _to_screen(p: Vector2) -> Vector2:
	return (p - cam) * zoom + size / 2.0


func _to_world(s: Vector2) -> Vector2:
	return (s - size / 2.0) / zoom + cam


func _pick(s: Vector2) -> String:
	var wp := _to_world(s)
	var best := ""
	var bd := INF
	for w in nodes:
		var n: Dictionary = nodes[w]
		var d: float = n.pos.distance_to(wp)
		if d < n.r + 6.0 and d < bd:
			bd = d
			best = w
	return best


# ---------- drawing ----------

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("0d0f15"))
	var now := Time.get_ticks_msec() / 1000.0
	var flow := (now - t0) * 0.05
	var font := Ink.font()
	for e in edges:
		if hidden_types.has(e[2]):
			continue
		var a: Dictionary = nodes[e[0]]
		var b: Dictionary = nodes[e[1]]
		var p1 := _to_screen(a.pos)
		var p2 := _to_screen(b.pos)
		var lit: bool = (lineage_up.has(e[0]) and lineage_up.has(e[1])) or (lineage_down.has(e[1]) and e[0] == hover)
		var col: Color = COLORS.get(e[2], Color("888888"))
		var lineage_on := not lineage_up.is_empty()
		col.a = (0.95 if lit else 0.06) if lineage_on else 0.28
		var mid := (p1 + p2) / 2.0 + Vector2(p2.y - p1.y, p1.x - p2.x) * 0.12
		var pts := PackedVector2Array()
		for k in 9:
			var u := k / 8.0
			pts.append((1 - u) * (1 - u) * p1 + 2 * (1 - u) * u * mid + u * u * p2)
		draw_polyline(pts, col, 2.4 if lit else 1.2, true)
	for w in nodes:
		var n: Dictionary = nodes[w]
		var sp := _to_screen(n.pos)
		if sp.x < -60 or sp.y < -60 or sp.x > size.x + 60 or sp.y > size.y + 60:
			continue
		var age := minf(1.0, (now - n.born) / 0.7)
		var sc := 1.0 + sin(age * PI) * 0.8 if age < 1.0 else 1.0
		var r: float = n.r * zoom * sc
		var dim := not lineage_up.is_empty() and not lineage_up.has(w) and not lineage_down.has(w)
		var col: Color = RCOL[clampi(n.rarity, 0, 4)]
		var fade := 0.15 if dim else 1.0
		draw_circle(sp, r * 2.4, Color(col, 0.33 * fade))
		draw_circle(sp, r, Color(Color("0d0f15"), fade))
		draw_arc(sp, r, 0, TAU, 32, Color(Color("ffffff") if w == hover else col, fade), 2.5 if w == hover else 1.3, true)
		if n.type == "START":
			draw_arc(sp, r + 4.0 * zoom, 0, TAU, 32, Color("e8412f", fade), 1.5, true)
		var fs := maxi(8, roundi(r * (0.55 if String(w).length() > 2 else (0.75 if String(w).length() > 1 else 1.15))))
		draw_string(font, sp + Vector2(-fs * 0.5 * String(w).length(), fs * 0.35), w, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color(Color("efe6d2"), fade))
		if w == hover or (zoom > 1.4 and not dim):
			var py := Game.pinyin(w)
			if py != "":
				draw_string(ThemeDB.fallback_font, sp + Vector2(-30, r + 14), py, HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color("b9b09c"))
	var info := "%d words · %d links" % [nodes.size(), edges.size()]
	if hover != "":
		info = "%s  %s  ·  %s" % [hover, Game.pinyin(hover), Game.gloss(hover)]
	if status != "":
		info = status
	draw_string(ThemeDB.fallback_font, Vector2(28, size.y - 24), info, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("b9b09c"))


# ---------- input ----------

func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton:
		if e.button_index == MOUSE_BUTTON_WHEEL_UP or e.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			if e.pressed:
				var before := _to_world(e.position)
				zoom = clampf(zoom * exp(0.12 if e.button_index == MOUSE_BUTTON_WHEEL_UP else -0.12), 0.25, 3.5)
				cam += before - _to_world(e.position)
			return
		if e.button_index == MOUSE_BUTTON_LEFT:
			if e.pressed:
				drag_node = _pick(e.position)
				drag_pan = drag_node == ""
				drag_moved = false
				drag_start = e.position
				drag_cam = cam
				if drag_node != "":
					alpha = maxf(alpha, 0.3)
			else:
				if not drag_moved and drag_node != "":
					status = "%s  %s  ·  %s" % [drag_node, Game.pinyin(drag_node), Game.gloss(drag_node)]
					Sfx.cue("blip")
				drag_node = ""
				drag_pan = false
	elif e is InputEventMouseMotion:
		if e.position.distance_to(drag_start) > 4.0:
			drag_moved = true
		if drag_node != "":
			nodes[drag_node].pos = _to_world(e.position)
			nodes[drag_node].vel = Vector2.ZERO
			alpha = maxf(alpha, 0.3)
		elif drag_pan:
			cam = drag_cam - (e.position - drag_start) / zoom
		else:
			var h := _pick(e.position)
			if h != hover:
				hover = h
				_lineage(h)
