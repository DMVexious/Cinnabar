class_name Strokes
extends RefCounted
## Character stroke data from godot/data/strokes/<codepoint>.json: "s" = outline paths (SVG M/L/Q/Z in a 1024 box, y up),
## "m" = median points per stroke, used to judge a traced stroke. Port of js/strokes.js and the judge in js/cards.js.

const BOX := 1024.0
const BASE_Y := 900.0  # the web draws with scale(1,-1) translate(0,-900): screen y = 900 - y
static var _cache: Dictionary = {}


static func load_char(ch: String) -> Variant:
	if ch == "":
		return null
	var key := "%04x" % ch.unicode_at(0)
	if _cache.has(key):
		return _cache[key]
	var path := "res://data/strokes/%s.json" % key
	var d: Variant = null
	if FileAccess.file_exists(path):
		d = JSON.parse_string(FileAccess.get_file_as_string(path))
	_cache[key] = d
	return d


## Flattens an outline (M, L, Q, C, Z) into one polygon per subpath; curves are cut into 8 pieces.
static func outline(d: String) -> PackedVector2Array:
	var pts := PackedVector2Array()
	var toks: PackedStringArray = d.replace(",", " ").split(" ", false)
	var i := 0
	var cmd := ""
	var cur := Vector2.ZERO
	while i < toks.size():
		var t := toks[i]
		if t == "M" or t == "L" or t == "Q" or t == "C" or t == "Z":
			cmd = t
			i += 1
			continue
		match cmd:
			"M":
				cur = Vector2(float(toks[i]), float(toks[i + 1]))
				pts.append(cur)
				i += 2
				cmd = "L"
			"L":
				cur = Vector2(float(toks[i]), float(toks[i + 1]))
				pts.append(cur)
				i += 2
			"Q":
				var c := Vector2(float(toks[i]), float(toks[i + 1]))
				var e := Vector2(float(toks[i + 2]), float(toks[i + 3]))
				for k in range(1, 9):
					var u := k / 8.0
					pts.append((1 - u) * (1 - u) * cur + 2 * (1 - u) * u * c + u * u * e)
				cur = e
				i += 4
			"C":  # cubic curves (many joined strokes use them; skipping them garbled about half the outlines)
				var c1 := Vector2(float(toks[i]), float(toks[i + 1]))
				var c2 := Vector2(float(toks[i + 2]), float(toks[i + 3]))
				var e := Vector2(float(toks[i + 4]), float(toks[i + 5]))
				for k in range(1, 9):
					var u := k / 8.0
					var v := 1.0 - u
					pts.append(v * v * v * cur + 3.0 * v * v * u * c1 + 3.0 * v * u * u * c2 + u * u * u * e)
				cur = e
				i += 6
			_:
				i += 1
	return pts


## Maps a data point to a screen point inside a box of the given size (top-left at the origin).
static func to_screen(p: Vector2, size: Vector2) -> Vector2:
	return Vector2(p.x / BOX * size.x, (BASE_Y - p.y) / BOX * size.y)


static func to_data(p: Vector2, size: Vector2) -> Vector2:
	return Vector2(p.x / size.x * BOX, BASE_Y - p.y / size.y * BOX)


static func _length(p: Array) -> float:
	var s := 0.0
	for i in range(1, p.size()):
		s += p[i - 1].distance_to(p[i])
	return s


## n points spaced evenly along the path.
static func _resample(p: Array, n: int) -> Array:
	var total := _length(p)
	if total == 0.0:
		var same := []
		for k in n:
			same.append(p[0])
		return same
	var out := [p[0]]
	var acc := 0.0
	var i := 1
	var prev: Vector2 = p[0]
	for k in range(1, n - 1):
		var target := total * k / (n - 1)
		while i < p.size() - 1 and acc + prev.distance_to(p[i]) < target:
			acc += prev.distance_to(p[i])
			prev = p[i]
			i += 1
		var seg := maxf(prev.distance_to(p[i]), 0.0001)
		var t := clampf((target - acc) / seg, 0.0, 1.0)
		out.append(prev.lerp(p[i], t))
	out.append(p[p.size() - 1])
	return out


static func _mean_dist(a: Array, b: Array) -> float:
	var s := 0.0
	for i in a.size():
		s += a[i].distance_to(b[i])
	return s / a.size()


static func _reversed(a: Array) -> Array:
	var r := a.duplicate()
	r.reverse()
	return r


## Does a drawn stroke (data coordinates) match the stroke's median? Returns "ok", "reversed" or "no".
static func judge(drawn: Array, med: Array) -> String:
	var len_m := _length(med)
	if len_m < 160.0:  # dots and tiny ticks: just be near it
		var c1 := _centre(drawn)
		var c2 := _centre(med)
		return "ok" if c1.distance_to(c2) < 230.0 and _length(drawn) < len_m + 420.0 else "no"
	if _length(drawn) < len_m * 0.4:
		return "no"
	var P := _resample(drawn, 12)
	var M := _resample(med, 12)
	if _mean_dist(P, M) < 135.0 and P[0].distance_to(M[0]) < 280.0 and P[11].distance_to(M[11]) < 300.0:
		return "ok"
	if _mean_dist(P, _reversed(M)) < 135.0:
		return "reversed"
	return "no"


static func _centre(p: Array) -> Vector2:
	var s := Vector2.ZERO
	for q in p:
		s += q
	return s / maxf(1.0, p.size())
