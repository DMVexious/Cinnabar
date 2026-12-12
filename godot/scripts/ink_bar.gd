class_name InkBar
extends Control
## Slanted brush-stroke bar with a lagging "trail" that shows how much you just took off.

var value := 1.0
var trail := 1.0
var fill := Ink.CINNABAR
var trail_color := Color("f0cf8a")
var back := Color(Ink.INK, 0.72)
var skew := 14.0
var _tw: Tween


func set_to(v: float, animate := true) -> void:
	v = clampf(v, 0.0, 1.0)
	if _tw:
		_tw.kill()
	if not animate:
		value = v
		trail = v
		queue_redraw()
		return
	_tw = create_tween()
	_tw.tween_method(_set_value, value, v, 0.14)
	if v > trail:
		_tw.parallel().tween_method(_set_trail, trail, v, 0.14)
	else:
		_tw.tween_interval(0.35)
		_tw.tween_method(_set_trail, trail, v, 0.5)


func _set_value(v: float) -> void:
	value = v
	queue_redraw()


func _set_trail(v: float) -> void:
	trail = v
	queue_redraw()


func _draw() -> void:
	var w := size.x
	var h := size.y
	draw_colored_polygon(_quad(0.0, 1.0, w, h), back)
	if trail > value:
		draw_colored_polygon(_quad(0.0, trail, w, h), trail_color)
	if value > 0.0:
		draw_colored_polygon(_quad(0.0, value, w, h), fill)
	var edge := PackedVector2Array([Vector2(skew, 0), Vector2(w, 0), Vector2(w - skew, h), Vector2(0, h), Vector2(skew, 0)])
	draw_polyline(edge, Color(Ink.PAPER, 0.85), 2.0)


func _quad(from: float, to: float, w: float, h: float) -> PackedVector2Array:
	var a := w * from
	var b := w * to
	return PackedVector2Array([Vector2(a + skew, 0), Vector2(maxf(b, a + 1.0), 0), Vector2(maxf(b, a + 1.0) - skew, h), Vector2(a, h)])
