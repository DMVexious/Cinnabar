class_name Minimap
extends Control
## The corner minimap (N toggles it; M opens the Journey map). Port of minimap() in js/world.js: the zone's ground, its
## buildings and exits, the villagers (gold when they have a quest ready), you, and the part of the zone the camera shows.

const SCALE_MAX := 168.0
const COL := {
	"grass": Color("5b7d3a"), "path": Color("b19b6c"), "stone": Color("8a8478"), "water": Color("3f6f8f"), "bridge": Color("7a5a3a"),
	"rock": Color("6b6257"), "field": Color("a7a04a"), "flower": Color("c58ab0"), "sand": Color("d8c58a"), "ash": Color("55504a"),
	"temple": Color("9a3b30"), "lava": Color("c0442a"), "moss": Color("4f6b3d"), "snow": Color("e7ecf0"),
}
const SOLID_COL := Color("2e2a26")
const GATE_COL := Color("6a4a2a")

var tex: ImageTexture
var zone_w := 1
var zone_h := 1
var buildings: Array = []  # [Rect2 in tiles, Color]
var portals: Array = []  # Rect2 in tiles
var dots: Array = []  # [Vector2 in tiles, ready]
var player := Vector2.ZERO  # tiles
var view := Rect2()  # camera view in tiles
var on := true
var zone_name := ""


func set_zone(Z: Dictionary, tile_ground: Dictionary, solid: Array, gate_tile: int) -> void:
	zone_w = int(Z.W)
	zone_h = int(Z.H)
	var img := Image.create(zone_w, zone_h, false, Image.FORMAT_RGBA8)
	var tiles: Array = Z.tiles
	for y in zone_h:
		for x in zone_w:
			var t := int(tiles[y * zone_w + x])
			var c: Color = COL.get(tile_ground.get(t, "grass"), COL.grass)
			if solid.has(t):
				c = SOLID_COL
			if t == gate_tile:
				c = GATE_COL
			img.set_pixel(x, y, c)
	tex = ImageTexture.create_from_image(img)
	zone_name = "%s  %s" % [Z.zh, Z.en]
	buildings = []
	for o in Z.objects:
		if o.kind == "building":
			var b: Dictionary = o.b
			var col := Color(0.82, 0.75, 0.6, 0.85) if b.id != "temple" else Color("b8322a")
			buildings.append([Rect2(float(b.x), float(b.y), float(b.w), float(b.h)), col])
	portals = []
	for p in Z.portals:
		portals.append(Rect2(float(p.x0), float(p.y0), float(p.x1 - p.x0 + 1), float(p.y1 - p.y0 + 1)))
	queue_redraw()


func set_state(player_tiles: Vector2, view_tiles: Rect2, npc_dots: Array) -> void:
	player = player_tiles
	view = view_tiles
	dots = npc_dots
	queue_redraw()


func _draw() -> void:
	if not on or tex == null:
		return
	var w := clampf(size.x, 96.0, SCALE_MAX)
	var h := w * float(zone_h) / float(zone_w)
	var sc := w / float(zone_w)
	draw_rect(Rect2(-6, -6, w + 12, h + 30), Color(0.04, 0.03, 0.03, 0.85))
	draw_rect(Rect2(-5, -5, w + 10, h + 28), Color(0.95, 0.76, 0.31, 0.7), false, 1.0)
	draw_texture_rect(tex, Rect2(0, 0, w, h), false)
	for b in buildings:
		var r: Rect2 = b[0]
		draw_rect(Rect2(r.position * sc, r.size * sc), b[1])
	for p in portals:
		draw_rect(Rect2(p.position * sc - Vector2.ONE, p.size * sc + Vector2(2, 2)), Color("5fd0ff"))
	draw_rect(Rect2(view.position * sc, view.size * sc), Color(1, 1, 1, 0.35), false, 1.0)
	for d in dots:
		var pos: Vector2 = d[0] * sc
		draw_circle(pos, 3.2 if d[1] else 2.2, Color("f2c14e") if d[1] else Color("e8412f"))
	draw_circle(player * sc, 3.0, Color("ffffff"))
	draw_arc(player * sc, 3.0, 0, TAU, 12, Color("111111"), 1.5)
	draw_string(ThemeDB.fallback_font, Vector2(0, h + 14), zone_name, HORIZONTAL_ALIGNMENT_CENTER, w, 12, Color("f6e7c8"))
