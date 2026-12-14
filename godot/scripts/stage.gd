extends Node
## The walking world. Each zone is the web game's own tile map (tiles, scenery, portals: data/world_zones.json) painted in ink:
## a shader blends the ground textures, buildings / trees / props are y-sorted sprites, collision is the tile grid, lanterns light the dusk.
## Talk to villagers for quests; cutscenes and duels play on top. Rules live in Story / Game; this is presentation.

const TP := 48.0  # pixels per tile (the web game used 32)
const K := TP / 32.0
const FIG_H := 122.0
const TALK_RANGE := 86.0
const SPEED := 235.0
const R := 9.0  # collision half-width at the feet
const GROUNDS := ["grass", "path", "stone", "water", "bridge", "rock", "field", "flower", "sand", "ash", "temple", "lava", "moss", "snow"]
const TILE_GROUND := {0: "grass", 1: "path", 2: "stone", 3: "water", 4: "bridge", 6: "rock", 8: "field", 9: "flower", 11: "sand", 14: "ash", 15: "temple", 16: "lava", 17: "moss", 18: "snow"}
const SOLID := [3, 5, 6, 7, 10, 13, 16]  # WATER TREE ROCK WALL BAMBOO GATE LAVA
const T_GATE := 13
const BUILDING_ART := {"temple": "temple", "school": "school", "home1": "home_a", "home2": "home_b", "grandma": "grandma", "hut": "hut", "forge": "smithy",
	"hall": "academyhall", "pavilion": "pavilion", "garden": "gardenhouse", "pagoda": "temple", "stage": "opera", "snowshrine": "snowshrine", "grandforge": "grandforge"}
const SIGN_ART := {"店": "shop_store", "茶": "shop_tea", "饭": "shop_food", "货": "shop_goods"}
## kind -> [sprite names, size in tiles, "h" = height / "w" = width]
const PROPS := {
	"tree": [["tree_a", "tree_b"], 3.6, "h"], "pine": [["pine_a", "pine_b"], 4.4, "h"], "rock": [["rock_a", "rock_b", "rock_c"], 1.5, "h"],
	"bamboo": [["bamboo_a", "bamboo_b"], 3.4, "h"], "lantern": [["lantern"], 2.3, "h"], "well": [["well"], 2.6, "h"], "bigtree": [["bigtree"], 8.5, "h"],
	"volcano": [["volcano"], 11.0, "w"], "stall": [["stall_a", "stall_b", "stall_c"], 3.3, "w"], "gate": [["gate"], 3.4, "w"], "arch": [["arch"], 4.6, "w"],
	"mushroom": [["mushroom"], 1.5, "h"],
}

var data: Dictionary
var loc := "village"
var Z: Dictionary
var W := 0
var H := 0
var tiles: PackedInt32Array
var world: Node2D
var ground: ColorRect
var ysort: Node2D
var tags: Node2D
var cam: Camera2D
var shade: CanvasModulate
var hud: CanvasLayer
var over: CanvasLayer
var fx: DuelFX
var hero: Sprite2D
var hpos := Vector2.ZERO
var face_left := false
var walk_t := 0.0
var actors: Array = []  # {data, node, tag, mark, x, y, tex, k}
var gate_nodes := {}  # gate id -> Array of nodes to hide when it opens
var arches: Array = []
var target := Vector2(-1, -1)
var target_actor: Dictionary = {}
var near: Dictionary = {}
var talking := false
var busy := false
var tex_idle: Texture2D
var tex_walk: Array[Texture2D] = []
var _ground_tex: Texture2DArray
var _noise: NoiseTexture2D
var _tex_cache := {}
var _portal_cool := 0.0
var _moving := false
var _step_t := 0.0

# hud
var loc_lbl: Label
var chap_lbl: Label
var chap_bar: InkBar
var obj_lbl: Label
var prompt_lbl: Label
var hint_lbl: Label
var obj_panel: Panel
var dim: ColorRect
var toast_lbl: Label
var toast_tw: Tween
var mini: Minimap  # the corner minimap (N toggles it)
# dialogue
var dlg: Control
var portrait: TextureRect
var name_lbl: Label
var zh_lbl: Label
var en_lbl: Label
var opts_box: VBoxContainer
var typing := false
var type_tw: Tween
signal picked(i)
signal advance_pressed


func _ready() -> void:
	Game.demo = false
	data = JSON.parse_string(FileAccess.get_file_as_string("res://data/world_zones.json"))
	loc = Game.S.adv.get("loc", "village")
	if not Story.unlocked(Game, loc):
		loc = "village"
	Game.S.adv.loc = loc
	world = Node2D.new()
	add_child(world)
	cam = Camera2D.new()
	cam.position_smoothing_enabled = true
	cam.position_smoothing_speed = 7.0
	add_child(cam)
	hud = CanvasLayer.new()
	hud.layer = 10
	add_child(hud)
	over = CanvasLayer.new()
	over.layer = 30
	add_child(over)
	fx = DuelFX.new()
	add_child(fx)
	fx.setup(world, over, cam)
	shade = CanvasModulate.new()
	add_child(shade)
	_load_shared()
	_build_hud()
	_build_dialogue()
	enter_zone(loc, Vector2(-1, -1), true)
	render_hud()
	cam.make_current()


func _tex(kind: String, name: String) -> Texture2D:
	var key := kind + "/" + name
	if not _tex_cache.has(key):
		_tex_cache[key] = Game._tex("res://art/%s/%s.webp" % [kind, name])
	return _tex_cache[key]


func _load_shared() -> void:
	var imgs: Array[Image] = []
	for g in GROUNDS:
		var im: Image = (load("res://art/ground/%s.webp" % g) as Texture2D).get_image()
		im.convert(Image.FORMAT_RGB8)
		im.resize(512, 512)
		imgs.append(im)
	_ground_tex = Texture2DArray.new()
	_ground_tex.create_from_images(imgs)
	var n := FastNoiseLite.new()
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = 0.02
	n.fractal_octaves = 3
	_noise = NoiseTexture2D.new()
	_noise.noise = n
	_noise.width = 256
	_noise.height = 256
	_noise.seamless = true
	tex_idle = _tex("fighters", "hero1_idle")
	for w in ["walk1", "walk2"]:
		tex_walk.append(_tex("fighters", "hero1_%s" % w))


# ================= building a zone =================
func _clear_zone() -> void:
	for c in world.get_children():
		c.queue_free()
	actors.clear()
	gate_nodes.clear()
	arches.clear()
	near = {}
	target = Vector2(-1, -1)


func enter_zone(id: String, at_tile: Vector2, first := false) -> void:
	loc = id
	Game.S.adv.loc = id
	Z = data.zones[id]
	if mini:
		mini.set_zone(Z, TILE_GROUND, SOLID, T_GATE)
	W = int(Z.W)
	H = int(Z.H)
	tiles = PackedInt32Array(Z.tiles)
	if id == "village":  # the export ran with every gate open, so put the gate tiles back (they are walkable only once their quest is done)
		for gid in data.gates:
			for t in data.gates[gid].tiles:
				tiles[int(t[1]) * W + int(t[0])] = T_GATE
	_clear_zone()
	_build_ground()
	ysort = Node2D.new()
	ysort.y_sort_enabled = true
	world.add_child(ysort)
	tags = Node2D.new()
	tags.z_index = 200
	world.add_child(tags)
	_build_objects()
	_build_actors()
	_build_hero(at_tile)
	_build_lights()
	cam.limit_left = 0
	cam.limit_top = 0
	cam.limit_right = int(W * TP)
	cam.limit_bottom = int(H * TP)
	cam.position = hpos
	cam.reset_smoothing()
	_apply_gates()
	loc_lbl.text = "%s  %s" % [Z.zh, Z.en]
	Sfx.music(loc)
	render_hud()
	if not first:
		fx.fade_black(1.0, 0.0, 0.5)
	fx.stamp(Z.zh, Z.en, Ink.CINNABAR, 0.45, 150)


func _zone_base() -> int:
	var counts := {}
	for t in tiles:
		if t in [0, 2, 14, 15, 17, 18]:
			counts[t] = counts.get(t, 0) + 1
	var best := 0
	var bn := -1
	for t in counts:
		if counts[t] > bn:
			bn = counts[t]
			best = t
	return best


func _build_ground() -> void:
	var base := _zone_base()
	var img := Image.create(W, H, false, Image.FORMAT_R8)
	for y in H:
		for x in W:
			var t: int = tiles[y * W + x]
			var gname: String = TILE_GROUND.get(t, TILE_GROUND[base])
			img.set_pixel(x, y, Color(float(GROUNDS.find(gname)) / 255.0, 0, 0))
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/ground.gdshader")
	m.set_shader_parameter("ids", ImageTexture.create_from_image(img))
	m.set_shader_parameter("grounds", _ground_tex)
	m.set_shader_parameter("noise", _noise)
	m.set_shader_parameter("grid", Vector2(W, H))
	m.set_shader_parameter("tile_px", TP)
	m.set_shader_parameter("water_id", float(GROUNDS.find("water")))
	ground = ColorRect.new()
	ground.size = Vector2(W, H) * TP
	ground.material = m
	ground.z_index = -100
	world.add_child(ground)


## bias pushes the y-sort origin south, so a villager standing in a doorway draws in front of that building.
func _place(tex: Texture2D, feet: Vector2, size_px: float, by_height: bool, flip := false, bias := 0.0) -> Node2D:
	var holder := Node2D.new()
	holder.position = feet + Vector2(0, bias)
	var s := Sprite2D.new()
	s.texture = tex
	s.centered = false
	var sc := size_px / float(tex.get_height() if by_height else tex.get_width())
	s.scale = Vector2(-sc if flip else sc, sc)
	s.position = Vector2((tex.get_width() * sc / 2.0) if flip else (-tex.get_width() * sc / 2.0), -tex.get_height() * sc - bias)
	holder.add_child(s)
	ysort.add_child(holder)
	return holder


func _build_objects() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 1234
	for o in Z.objects:
		var kind: String = o.kind
		var feet := Vector2(float(o.x), float(o.y)) * K
		if kind == "building":
			var b: Dictionary = o.b
			var art: String = BUILDING_ART.get(b.id, "")
			if art == "":
				if SIGN_ART.has(b.sign) and str(b.id).begins_with("shop"):
					art = SIGN_ART[b.sign]
				elif str(b.id).begins_with("cityhouse"):
					art = ["city_a", "city_b", "city_c"][int(str(b.id).substr(9)) % 3]
				else:
					art = "home_a"
			var tex := _tex("buildings", art)
			if tex:
				var node := _place(tex, feet + Vector2(0, TP * 0.35), float(b.w) * TP * 1.12, false)
				if b.get("glow", false):
					_glow_at(feet + Vector2(0, -TP * 1.2), 230.0, Color(1.0, 0.7, 0.35))
		elif kind == "buddha":
			continue  # the Stone Buddha is a villager, drawn with the others
		elif PROPS.has(kind):
			var spec: Array = PROPS[kind]
			var names: Array = spec[0]
			var v := int(o.get("v", rng.randi() % 4))
			var tex := _tex("props", names[v % names.size()])
			if tex == null:
				continue
			var sz: float = float(spec[1]) * TP * float(o.get("s", 1.0))
			var node := _place(tex, feet, sz, spec[2] == "h", (int(o.x) + int(o.y)) % 2 == 0 and kind in ["tree", "pine", "bamboo", "rock", "stall"])
			if kind == "lantern":
				pass
			elif kind == "gate":
				gate_nodes[o.id] = gate_nodes.get(o.id, []) + [node]
			elif kind == "arch":
				arches.append({"node": node, "label": o.get("label", ""), "chapter": int(o.get("chapter", 0)), "feet": feet})
				var l := Label.new()
				l.text = str(o.get("label", ""))
				l.add_theme_font_override("font", Ink.font())
				l.add_theme_font_size_override("font_size", 26)
				l.add_theme_color_override("font_color", Ink.PAPER)
				l.add_theme_color_override("font_outline_color", Color(Ink.INK, 0.95))
				l.add_theme_constant_override("outline_size", 8)
				l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
				l.size = Vector2(160, 36)
				l.position = feet + Vector2(-80, -sz * 0.62)
				tags.add_child(l)
				var lk := Story.chapter_n(Game) < int(o.get("chapter", 0))
				if lk:
					node.modulate = Color(0.6, 0.6, 0.66)
					l.text += "  锁"
			elif kind == "mushroom":
				_glow_at(feet + Vector2(0, -TP * 0.5), 120.0, Color(0.4, 0.9, 0.8))


func _glow_at(pos: Vector2, radius: float, color: Color) -> void:
	var l := PointLight2D.new()
	l.texture = _light_tex()
	l.position = pos
	l.texture_scale = radius / 128.0
	l.color = color
	l.energy = 0.42
	world.add_child(l)


var _lt: GradientTexture2D


func _light_tex() -> GradientTexture2D:
	if _lt == null:
		_lt = GradientTexture2D.new()
		_lt.fill = GradientTexture2D.FILL_RADIAL
		_lt.fill_from = Vector2(0.5, 0.5)
		_lt.fill_to = Vector2(1.0, 0.5)
		_lt.width = 256
		_lt.height = 256
		_lt.gradient = Gradient.new()
		_lt.gradient.set_color(0, Color(1, 1, 1, 1))
		_lt.gradient.set_color(1, Color(1, 1, 1, 0))
	return _lt


func _build_lights() -> void:
	# a dusk over the whole zone, then warm pools of light at the lanterns
	var d: String = Z.dark
	var m := RegEx.create_from_string("[0-9.]+").search_all(d)
	var a := 0.45
	var tint := Color(0.5, 0.55, 0.75)
	if m.size() >= 4:
		a = float(m[3].get_string())
		tint = Color(float(m[0].get_string()) / 255.0, float(m[1].get_string()) / 255.0, float(m[2].get_string()) / 255.0)
	shade.color = Color.WHITE.lerp(Color(0.25 + tint.r * 1.8, 0.28 + tint.g * 1.6, 0.4 + tint.b * 1.6).clamp(), clampf(a * 1.15, 0.0, 0.8))
	var n := 0
	for l in Z.lights:
		if n > 120:
			break
		var col := (l.c as String).split(",")
		_glow_at(Vector2(float(l.x), float(l.y)) * K, float(l.r) * K * 1.1, Color(float(col[0]) / 255.0, float(col[1]) / 255.0, float(col[2]) / 255.0))
		n += 1


func _build_actors() -> void:
	for n in Story.npcs_at(Game, loc):
		var tex := _tex("npcs", n.id)
		if tex == null:
			continue
		var feet := Vector2(float(n.x), float(n.y)) * TP
		var big: bool = n.id == "buddha"
		var node := _place(tex, feet, FIG_H * (1.9 if big else 1.0), true, false, TP * 1.6)
		var sh := _shadow(feet)
		world.add_child(sh)
		sh.z_index = -50
		var tag := Label.new()
		tag.text = n.name
		tag.add_theme_font_override("font", Ink.font())
		tag.add_theme_font_size_override("font_size", 19)
		tag.add_theme_color_override("font_color", Ink.PAPER)
		tag.add_theme_color_override("font_outline_color", Color(Ink.INK, 0.95))
		tag.add_theme_constant_override("outline_size", 7)
		tag.size = Vector2(160, 26)
		tag.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		var top := FIG_H * (1.9 if big else 1.0)
		tag.position = feet + Vector2(-80, -top - 28)
		tags.add_child(tag)
		var mark := Label.new()
		mark.add_theme_font_override("font", Ink.font())
		mark.add_theme_font_size_override("font_size", 28)
		mark.add_theme_color_override("font_color", Ink.PAPER)
		mark.add_theme_stylebox_override("normal", Ink.box(Ink.CINNABAR, Ink.PAPER, 20, 6))
		mark.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		mark.size = Vector2(44, 44)
		mark.position = feet + Vector2(-22, -top - 76)
		mark.visible = false
		tags.add_child(mark)
		actors.append({"data": n, "node": node, "tag": tag, "mark": mark, "x": feet.x, "y": feet.y, "tex": tex, "k": 1.0, "top": top})


func _shadow(feet: Vector2) -> Sprite2D:
	var sp := Sprite2D.new()
	sp.texture = _light_tex()
	sp.modulate = Color(Ink.INK, 0.55)
	sp.position = feet + Vector2(0, -3)
	sp.scale = Vector2(0.62, 0.16)
	return sp


func _build_hero(at_tile: Vector2) -> void:
	var p := Vector2.ZERO
	if at_tile.x >= 0:
		p = at_tile * TP
	elif Game.S.adv.get("x") != null and Game.S.adv.get("zone", "") == loc:
		p = Vector2(float(Game.S.adv.x), float(Game.S.adv.y))
	elif Z.spawn != null:
		p = Vector2(float(Z.spawn.x), float(Z.spawn.y)) * K
	else:
		p = Vector2(W, H) * TP / 2.0
	hpos = p
	hero = Sprite2D.new()
	hero.centered = false
	hero.texture = tex_idle
	hero.material = ShaderMaterial.new()
	(hero.material as ShaderMaterial).shader = load("res://shaders/ink_fx.gdshader")
	var holder := Node2D.new()
	holder.position = hpos
	ysort.add_child(holder)
	holder.add_child(hero)
	hero.set_meta("holder", holder)
	_hero_frame(false, 0)
	var sh := _shadow(hpos)
	world.add_child(sh)
	sh.z_index = -50
	hero.set_meta("shadow", sh)


# ================= collision & portals =================
func _gate_open(tile_x: int, tile_y: int) -> bool:
	for gid in data.gates:
		for t in data.gates[gid].tiles:
			if int(t[0]) == tile_x and int(t[1]) == tile_y:
				return Game.S.adv.gates.has(gid)
	return false


func _solid_at(p: Vector2) -> bool:
	var tx := int(floorf(p.x / TP))
	var ty := int(floorf(p.y / TP))
	if tx < 0 or ty < 0 or tx >= W or ty >= H:
		return true
	var t: int = tiles[ty * W + tx]
	if t == T_GATE:
		return not _gate_open(tx, ty)
	return t in SOLID


func _walkable(p: Vector2) -> bool:
	return not (_solid_at(p + Vector2(-R, 2)) or _solid_at(p + Vector2(R, 2)) or _solid_at(p + Vector2(-R, -6)) or _solid_at(p + Vector2(R, -6)))


func _apply_gates() -> void:
	for gid in gate_nodes:
		for n in gate_nodes[gid]:
			n.visible = not Game.S.adv.gates.has(gid)


func _check_portal() -> void:
	var tx := int(floorf(hpos.x / TP))
	var ty := int(floorf(hpos.y / TP))
	for p in Z.portals:
		if tx >= int(p.x0) and tx <= int(p.x1) and ty >= int(p.y0) and ty <= int(p.y1):
			var ok := true
			if str(p.gate) != "" and not Game.S.adv.gates.has(p.gate):
				ok = false
			if int(p.chapter) > Story.chapter_n(Game):
				ok = false
			if not ok:
				if _portal_cool <= 0.0:
					toast("The way to %s is closed for now." % data.zones[p.to].zh, Ink.CINNABAR)
					_portal_cool = 2.0
				return
			busy = true
			Sfx.cue("door")
			fx.fade_black(0.0, 1.0, 0.3)
			await get_tree().create_timer(0.35).timeout
			Game.S.adv.zone = p.to
			enter_zone(p.to, Vector2(float(p.at[0]), float(p.at[1])))
			busy = false
			return


# ================= movement =================
func _update_minimap() -> void:
	if mini == null or Z == null:
		return
	var dots: Array = []
	for a in actors:
		dots.append([Vector2(a.x, a.y) / TP, false])
	var center := cam.get_screen_center_position()
	mini.set_state(hpos / TP, Rect2((center - Vector2(640, 360)) / TP, Vector2(1280, 720) / TP), dots)


func _process(dt: float) -> void:
	_update_minimap()
	var now := Time.get_ticks_msec()
	_portal_cool = maxf(0.0, _portal_cool - dt)
	if not talking and not busy and hero != null:
		var dir := Vector2.ZERO
		dir.x = (1.0 if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT) else 0.0) - (1.0 if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT) else 0.0)
		dir.y = (1.0 if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN) else 0.0) - (1.0 if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP) else 0.0)
		if dir != Vector2.ZERO:
			target = Vector2(-1, -1)
			target_actor = {}
		elif target.x >= 0.0:
			var to := target - hpos
			if to.length() < 8.0:
				target = Vector2(-1, -1)
				if not target_actor.is_empty():
					var a := target_actor
					target_actor = {}
					open_talk(a)
			else:
				dir = to.normalized()
		var spd := SPEED * (1.7 if Input.is_key_pressed(KEY_SHIFT) else 1.0)
		_moving = dir != Vector2.ZERO
		if _moving:
			dir = dir.normalized()
			var step := dir * spd * dt
			if _walkable(hpos + Vector2(step.x, 0)):
				hpos.x += step.x
			if _walkable(hpos + Vector2(0, step.y)):
				hpos.y += step.y
			walk_t += dt * (spd / SPEED)
			_step_t += dt * (spd / SPEED)
			if _step_t > 0.34:
				_step_t = 0.0
				Sfx.cue(_surface())
			if absf(dir.x) > 0.15:
				face_left = dir.x < 0.0
			_check_portal()
	_hero_frame(_moving and not talking and not busy, now)
	# who is in range
	near = {}
	var best := TALK_RANGE
	for a in actors:
		var d := Vector2(a.x, a.y).distance_to(hpos)
		if d < best:
			best = d
			near = a
	for a in actors:
		var on: bool = a == near and not talking
		a.tag.scale = a.tag.scale.lerp(Vector2.ONE * (1.15 if on else 1.0), 1.0 - exp(-12.0 * dt))
		a.tag.pivot_offset = Vector2(80, 13)
		a.mark.position.y = a.y - a.top - 76.0 + sin(now / 260.0 + a.x) * 4.0
	var show_prompt := not near.is_empty() and not talking and not busy
	prompt_lbl.text = "E  ·  Talk to %s   %s" % [near.data.name, near.data.en] if show_prompt else ""
	hint_lbl.visible = not show_prompt and not talking
	cam.position = hpos + Vector2(0, -40)
	Game.S.adv.x = hpos.x
	Game.S.adv.y = hpos.y
	Game.S.adv.zone = loc


## Which footstep sound the ground under the hero makes.
func _surface() -> String:
	var tx := clampi(int(floorf(hpos.x / TP)), 0, W - 1)
	var ty := clampi(int(floorf(hpos.y / TP)), 0, H - 1)
	match tiles[ty * W + tx]:
		2, 15:
			return "step_stone"
		4:
			return "step_wood"
		18:
			return "step_snow"
	return "step_grass"


func _hero_frame(moving: bool, now: int) -> void:
	var tex: Texture2D = tex_idle
	var bob := 0.0
	if moving:
		tex = tex_walk[int(walk_t * 6.0) % 2] if tex_walk.size() == 2 and tex_walk[0] else tex_idle
		bob = absf(sin(walk_t * 12.0)) * -5.0
	else:
		bob = sin(now / 600.0) * 1.2
	var sc := FIG_H / float(tex.get_height())
	hero.texture = tex
	hero.scale = Vector2(-sc if face_left else sc, sc)
	hero.position = Vector2((tex.get_width() * sc / 2.0) if face_left else (-tex.get_width() * sc / 2.0), -tex.get_height() * sc + bob)
	var holder: Node2D = hero.get_meta("holder")
	holder.position = hpos
	var sh: Sprite2D = hero.get_meta("shadow") if hero.has_meta("shadow") else null
	if sh:
		sh.position = hpos + Vector2(0, -3)


func _unhandled_input(e: InputEvent) -> void:
	if talking or busy:
		return
	if e is InputEventKey and e.pressed and not e.echo:
		if (e.keycode == KEY_E or e.keycode == KEY_SPACE or e.keycode == KEY_ENTER) and not near.is_empty():
			open_talk(near)
		elif e.keycode == KEY_M:
			get_tree().change_scene_to_file("res://scenes/journey.tscn")
		elif e.keycode == KEY_N and mini:
			mini.on = not mini.on
			mini.queue_redraw()
	elif e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		var wp: Vector2 = cam.get_screen_center_position() + (e.position - Vector2(640, 360))
		target_actor = {}
		for a in actors:
			if Rect2(a.x - 44.0, a.y - a.top - 4.0, 88.0, a.top + 14.0).has_point(wp):
				target_actor = a
				target = Vector2(a.x + (-62.0 if hpos.x < a.x else 62.0), a.y + 6.0)
				return
		target = wp


func _label(text: String, size: int, color := Ink.INK, outline := 0) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", Ink.font())
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	if outline > 0:
		l.add_theme_color_override("font_outline_color", Color(1, 0.97, 0.9, 0.95))
		l.add_theme_constant_override("outline_size", outline)
	return l


func _build_hud() -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = Ink.make_theme()
	hud.add_child(root)
	mini = Minimap.new()
	mini.position = Vector2(1280 - 172, 68)
	mini.size = Vector2(168, 120)
	mini.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(mini)
	var bar := Panel.new()
	bar.size = Vector2(1280, 56)
	bar.add_theme_stylebox_override("panel", Ink.box(Color(Ink.INK, 0.88), Color.TRANSPARENT, 0, 0))
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(bar)
	var info: Dictionary = Story.LOCATIONS[loc]
	loc_lbl = _label("%s  %s" % [info.zh, info.en], 28, Ink.PAPER)
	loc_lbl.position = Vector2(20, 8)
	root.add_child(loc_lbl)
	chap_lbl = _label("", 16, Color(Ink.PAPER, 0.8))
	chap_lbl.position = Vector2(330, 6)
	root.add_child(chap_lbl)
	chap_bar = InkBar.new()
	chap_bar.position = Vector2(330, 34)
	chap_bar.size = Vector2(240, 10)
	chap_bar.back = Color(Ink.PAPER, 0.22)
	root.add_child(chap_bar)
	Nav.tabs(root, "journey")
	var map := Button.new()
	map.text = "地图 Map  (M)"
	map.position = Vector2(1090, 66)
	map.size = Vector2(176, 36)
	map.pressed.connect(func(): get_tree().change_scene_to_file("res://scenes/journey.tscn"))
	root.add_child(map)
	var op := Panel.new()
	obj_panel = op
	op.position = Vector2(14, 66)
	op.size = Vector2(360, 118)
	op.add_theme_stylebox_override("panel", Ink.box(Color(Ink.PAPER, 0.82), Color(Ink.INK, 0.4), 10, 8))
	op.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(op)
	obj_lbl = _label("", 15, Ink.INK)
	obj_lbl.position = Vector2(24, 72)
	obj_lbl.size = Vector2(340, 106)
	obj_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	obj_lbl.clip_text = true  # long quest prompts stay inside the panel (the panel grows to 6 lines, then clips)
	obj_lbl.max_lines_visible = 6
	root.add_child(obj_lbl)
	prompt_lbl = _label("", 24, Ink.PAPER, 9)
	prompt_lbl.position = Vector2(340, 676)
	prompt_lbl.size = Vector2(600, 36)
	prompt_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	root.add_child(prompt_lbl)
	toast_lbl = _label("", 20, Ink.INK, 9)
	toast_lbl.size = Vector2(1080, 30)
	toast_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_lbl.modulate.a = 0.0
	toast_lbl.position = Vector2(100, 590)
	root.add_child(toast_lbl)
	hint_lbl = _label("WASD / arrows to walk  ·  Shift to run  ·  click to walk  ·  E to talk  ·  N minimap  ·  M map", 15, Ink.PAPER, 6)
	hint_lbl.position = Vector2(240, 692)
	hint_lbl.size = Vector2(800, 22)
	hint_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint_lbl.modulate.a = 0.9
	root.add_child(hint_lbl)


func _build_dialogue() -> void:
	dlg = Control.new()
	dlg.set_anchors_preset(Control.PRESET_FULL_RECT)
	dlg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	dlg.theme = Ink.make_theme()
	dlg.visible = false
	hud.add_child(dlg)
	dim = ColorRect.new()
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.color = Color(0.05, 0.03, 0.02, 0.38)
	dim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	dlg.add_child(dim)
	var panel := Panel.new()
	panel.position = Vector2(30, 466)
	panel.size = Vector2(1220, 240)
	panel.add_theme_stylebox_override("panel", Ink.panel(0.94))
	panel.mouse_filter = Control.MOUSE_FILTER_STOP
	panel.gui_input.connect(func(e: InputEvent):
		if e is InputEventMouseButton and e.pressed and typing:
			_finish_typing())
	dlg.add_child(panel)
	portrait = TextureRect.new()
	portrait.position = Vector2(46, 100)
	portrait.size = Vector2(320, 366)
	portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	portrait.mouse_filter = Control.MOUSE_FILTER_IGNORE
	dlg.add_child(portrait)
	dlg.move_child(portrait, 0)
	var stack := VBoxContainer.new()
	stack.position = Vector2(390, 478)
	stack.size = Vector2(590, 214)
	stack.add_theme_constant_override("separation", 6)
	dlg.add_child(stack)
	name_lbl = _label("", 22, Ink.CINNABAR)
	stack.add_child(name_lbl)
	zh_lbl = _label("", 32, Ink.INK)
	zh_lbl.autowrap_mode = TextServer.AUTOWRAP_ARBITRARY
	zh_lbl.custom_minimum_size = Vector2(580, 0)
	stack.add_child(zh_lbl)
	en_lbl = _label("", 18, Ink.DIM)
	en_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	en_lbl.custom_minimum_size = Vector2(580, 0)
	stack.add_child(en_lbl)
	var sc := ScrollContainer.new()
	sc.position = Vector2(1000, 476)
	sc.size = Vector2(236, 222)
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	dlg.add_child(sc)
	opts_box = VBoxContainer.new()
	opts_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	opts_box.add_theme_constant_override("separation", 6)
	sc.add_child(opts_box)


# ================= rendering =================
func toast(text: String, color := Ink.INK) -> void:
	toast_lbl.text = text
	toast_lbl.add_theme_color_override("font_color", color)
	toast_lbl.modulate.a = 1.0
	if toast_tw:
		toast_tw.kill()
	toast_tw = create_tween()
	toast_tw.tween_interval(3.2)
	toast_tw.tween_property(toast_lbl, "modulate:a", 0.0, 0.6)


func render_hud() -> void:
	var c := Story.chapter(Game)
	if c.is_empty():
		chap_lbl.text = "Prologue  ·  talk to A-Fu in the village" if Story.chapter_n(Game) == 0 else "The story is complete. Keep forging."
		chap_bar.set_to(0.0, false)
	else:
		var have: int = Game.hsk_owned(int(c.hsk))
		chap_lbl.text = "%s  %s   ·   HSK %d words  %d / %d" % [c.zh, c.title, c.hsk, have, c.goal]
		chap_bar.set_to(float(have) / float(c.goal), false)
	var lines := Story.objectives(Game)
	obj_lbl.text = "\n".join(lines.slice(0, 4)) if not lines.is_empty() else "Nothing pressing. Explore, forge, or take on the next chapter."
	obj_panel.size.y = clampf(20.0 + mini(obj_lbl.get_line_count(), 6) * obj_lbl.get_line_height(), 52.0, 20.0 + 6 * obj_lbl.get_line_height())
	obj_lbl.size.y = obj_panel.size.y - 12.0
	for a in actors:
		var m: Variant = Story.marker(Game, a.data)
		a.mark.visible = m != null
		if m != null:
			a.mark.text = m.glyph
			a.mark.add_theme_stylebox_override("normal", Ink.box(Ink.CINNABAR if m.ready else Ink.DIM, Ink.PAPER, 20, 6))


func _npc_name(id: String) -> String:
	return Story.npc_name(Game, id)


# ================= dialogue primitives =================
func _show_dialogue(a: Dictionary) -> void:
	dlg.visible = true
	talking = true
	var tex: Texture2D = a.tex
	var at := AtlasTexture.new()
	at.atlas = tex
	var h := tex.get_height()
	at.region = Rect2(0, 0, tex.get_width(), h * 0.66)
	portrait.texture = at
	name_lbl.text = "%s   %s" % [a.data.name, a.data.en]


func _hide_dialogue() -> void:
	dlg.visible = false
	talking = false
	target = Vector2(-1, -1)


func _finish_typing() -> void:
	if type_tw:
		type_tw.kill()
	zh_lbl.visible_ratio = 1.0
	typing = false


## The line appears character by character. Click to show it all at once.
func say(zh: String, en := "") -> void:
	Sfx.cue("blip")
	zh_lbl.text = zh
	en_lbl.text = en
	for c in opts_box.get_children():
		c.queue_free()
	zh_lbl.visible_ratio = 0.0
	typing = true
	if type_tw:
		type_tw.kill()
	type_tw = create_tween()
	type_tw.tween_property(zh_lbl, "visible_ratio", 1.0, maxf(0.25, zh.length() * 0.04))
	type_tw.tween_callback(func(): typing = false)
	while typing:
		await get_tree().process_frame
	await get_tree().create_timer(0.12).timeout


## Show option buttons; returns the index picked. disabled = indices that are shown but cannot be picked.
func choose(labels: Array, disabled := []) -> int:
	for c in opts_box.get_children():
		c.queue_free()
	for i in labels.size():
		var b := Button.new()
		b.text = labels[i]
		b.add_theme_font_size_override("font_size", 17)
		b.custom_minimum_size = Vector2(0, 40)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.disabled = disabled.has(i)
		b.pressed.connect(func(): picked.emit(i))
		opts_box.add_child(b)
	var i: int = await picked
	return i


func wait_next(last := false) -> void:
	await choose(["✓ 好的  Got it" if last else "▸ Next"])


# ================= talking =================
func open_talk(a: Dictionary) -> void:
	if talking or busy:
		return
	_show_dialogue(a)
	var hello: Array = a.data.get("hello", ["你好！", "Hello!"])
	await say(hello[0], hello[1])
	await menu_loop(a)
	_hide_dialogue()
	render_hud()


func menu_loop(a: Dictionary) -> void:
	var npc: Dictionary = a.data
	while true:
		var items: Array = []  # [label, act]
		var disabled: Array = []
		for qid in Story.deliveries_for(Game, npc.id):
			items.append(["货  Hand over an item", ["deliver", qid]])
		for qid in npc.get("quests", []):
			var s := Story.qs(Game, qid)
			if s.done:
				continue
			var q: Dictionary = Game.quests[qid]
			if s.started:
				var st := Story.current_step(Game, qid)
				if st.type == "deliver":
					items.append(["？ %s\n   (take it to %s)" % [q.zh, _npc_name(st.to)], ["wait", qid]])
					disabled.append(items.size() - 1)
				elif Story.step_ready(Game, st):
					items.append(["？ %s  %s" % [q.zh, q.title], ["step", qid]])
				else:
					items.append(["？ %s  (not ready)" % q.zh, ["hint", qid]])
			elif Story.available(Game, qid):
				items.append(["！ %s  %s" % [q.zh, q.title], ["start", qid]])
		if npc.id == "guide" and Story.chapter_ready(Game):
			items.append(["第 Finish the chapter", ["finish"]])
		var special: String = npc.get("special", "")
		if special == "wish":
			items.append(["求 Ask for a word  (1 香)", ["wish"]])
		if special == "teach":
			items.append(["上 Lesson  (say the next sentence)", ["lesson"]])
			items.append(["教 Teach me a word  (1 课)", ["teach"]])
		if special == "trade":
			items.append(["卖 Sell a word", ["sell"]])
		if npc.has("spar"):
			var sparred: bool = _adv().get("spar", {}).has(npc.spar)
			items.append(["切磋 Spar%s" % ("" if sparred else "  (first win: +1 香)"), ["spar"]])
		items.append(["聊 Chat", ["chat"]])
		items.append(["Leave", ["leave"]])
		var i := await choose(items.map(func(x): return x[0]), disabled)
		var act: Array = items[i][1]
		match act[0]:
			"leave":
				return
			"chat":
				var l: Array = Game.npcs.filter(func(n): return n.id == npc.id)[0].get("hello", ["你好！", "Hello!"])
				await say(l[0], l[1])
			"wish":
				await do_wish(npc)
			"lesson":
				await do_lesson(npc)
			"teach":
				await do_teach(npc)
			"sell":
				await do_sell(npc)
			"spar":
				await do_spar(npc)
			"hint":
				var st := Story.current_step(Game, act[1])
				await say(st.prompt[0], "%s\n%s" % [st.prompt[1], st.get("hint", "")])
			"start":
				Story.start_quest(Game, act[1])
				var st := Story.current_step(Game, act[1])
				if st.type == "scene" or st.type == "read":
					await run_step(npc, act[1])
				else:
					await say(st.prompt[0], st.prompt[1])
				render_hud()
			"step":
				await run_step(npc, act[1])
			"deliver":
				await do_deliver(npc, act[1])
			"finish":
				await do_finish_chapter(npc)
			"wait":
				pass
		render_hud()


# ================= quest steps =================
func run_step(npc: Dictionary, qid: String) -> void:
	var st := Story.current_step(Game, qid)
	match st.type:
		"own":
			await advance_quest(npc, qid)
		"scene":
			busy = true
			await play_scene(st.scene)
			busy = false
			await advance_quest(npc, qid)
		"read":
			for i in st.pages.size():
				await say(st.pages[i][0], st.pages[i][1])
				await wait_next(i == st.pages.size() - 1)
			await advance_quest(npc, qid)
		"say":
			var refs: Array = st.get("refs", ["你好"])
			await say("“%s”" % refs[0], "You say: %s" % st.get("target", ""))
			var reply: Array = Game.npcs.filter(func(n): return n.id == npc.id)[0].get("hello", ["你好！", "Hello!"])
			await say(reply[0], reply[1])
			await advance_quest(npc, qid)
		"give":
			var cands := Story.give_candidates(Game, st)
			var labels: Array = cands.slice(0, 12).map(func(w): return "%s  %s  %s" % [w, Game.pinyin(w), Quiz.gloss(Game, w)])
			labels.append("↩ Back")
			await say(st.prompt[0], st.prompt[1])
			var i := await choose(labels)
			if i < cands.size() and i < 12:
				toast("You give %s to %s." % [cands[i], npc.name], Ink.GOLD)
				await advance_quest(npc, qid)
		"boss":
			await run_boss(npc, qid, st)
		"cloze":
			await run_cloze(npc, qid, st)
		_:
			await run_placeholder(npc, qid, st)


func advance_quest(npc: Dictionary, qid: String) -> void:
	var q: Dictionary = Game.quests[qid]
	var r := Story.advance(Game, qid)
	render_hud()
	if not r.finished:
		var st: Dictionary = r.step
		if st.type == "read" or st.type == "scene":
			await run_step(npc, qid)
		elif npc.id == q.npc:
			await say(st.prompt[0], st.prompt[1])
		else:
			toast("%s  %s" % [q.zh, st.prompt[1]], Ink.GOLD)
		return
	var bonus: Dictionary = r.reward
	fx.stamp("完成", "QUEST COMPLETE  ·  %s%s%s" % [q.zh, ("   +%d XP" % int(bonus.xp)) if bonus.has("xp") else "", ("   +%d 香" % int(bonus.incense)) if bonus.has("incense") else ""], Ink.CINNABAR, 1.0, 160)
	Sfx.cue("quest")
	if r.gate != "":
		_apply_gates()
		toast("A new path opens.", Ink.GOLD)
	if npc.id == q.npc:
		await say(r.done_lines[0], r.done_lines[1])
	else:
		toast("%s  %s" % [r.done_lines[0], r.done_lines[1]], Ink.GOLD)
	if r.starts_chapter > 0 and Story.chapter_n(Game) < r.starts_chapter:
		await do_start_chapter(npc, r.starts_chapter)
	if r.level_up:
		fx.stamp("升级", "LEVEL UP", Ink.GOLD, 0.8, 170)


func do_start_chapter(npc: Dictionary, n: int) -> void:
	var res := Story.start_chapter(Game, n, npc.name)
	var c: Dictionary = Game.chapters[n - 1]
	fx.stamp(c.zh, "%s  ·  %d new roots" % [c.title, res.roots.size()], Ink.GOLD, 1.1, 170)
	fx.screen_flash(0.4, 0.4)
	Sfx.cue("levelup")
	toast("%s  %s   ·   %d new roots (字根)   ·   +%d 香" % [c.zh, c.title, res.roots.size(), res.incense], Ink.GOLD)
	render_hud()
	if res.intro_scene != "" and Game.scenes_data.has(res.intro_scene):
		busy = true
		await play_scene(res.intro_scene)
		busy = false
	else:
		for i in res.intro.size():  # a list of [zh, en] pairs
			await say(res.intro[i][0], res.intro[i][1])
			await wait_next(i == res.intro.size() - 1)


func do_finish_chapter(npc: Dictionary) -> void:
	var res := Story.finish_chapter(Game)
	if res.is_empty():
		return
	fx.screen_flash(0.5, 0.5)
	fx.stamp("章成", "CHAPTER COMPLETE  ·  +%d XP" % res.xp, Ink.GOLD, 1.0, 170)
	await say(res.outro[0], res.outro[1])
	if res.outro_scene != "" and Game.scenes_data.has(res.outro_scene):
		busy = true
		await play_scene(res.outro_scene)
		busy = false
	if res.next != null:
		await do_start_chapter(npc, Story.chapter_n(Game))
	elif res.story_done:
		fx.stamp("终", "THE STORY IS COMPLETE", Ink.CINNABAR, 1.4, 200)
		toast("You finished the story! Keep forging: there are thousands of words left.", Ink.GOLD)
	render_hud()


func do_deliver(npc: Dictionary, qid: String) -> void:
	var st := Story.current_step(Game, qid)
	await say(st.ask[0], "")  # Chinese only: working out what they want is the exercise
	while true:
		var bag: Array = st.bag.duplicate()
		bag.shuffle()
		var labels: Array = bag.map(func(b): return "%s  %s" % [b[0], b[1]])
		labels.append("↩ Back")
		var i := await choose(labels)
		if i >= bag.size():
			return
		if bag[i][0] != st.item:
			toast("Not that one. Read what they said again.", Ink.CINNABAR)
			await say("不是这个。再听一听。", "")
			await say(st.ask[0], "")
			continue
		var res := Game.grant(st.item, npc.name, "Delivered to %s." % npc.name)
		toast("Delivered %s %s%s" % [st.item, Game.pinyin(st.item), "   ·   new word!" if res.kind == "new" else ""], Ink.GOLD)
		await say("谢谢你！%s" % st.ask[0], "Thank you!")
		await advance_quest(npc, qid)
		return


func play_scene(ids: Variant) -> void:
	var list: Array = ids if ids is Array else [ids]
	for id in list:
		if not Game.scenes_data.has(id):
			continue
		Game.cutscene_id = id
		var layer := CanvasLayer.new()
		layer.layer = 40
		add_child(layer)
		var c: Control = load("res://scenes/cutscene.tscn").instantiate()
		c.embedded = true
		layer.add_child(c)
		await c.finished
		layer.queue_free()


func run_boss(npc: Dictionary, qid: String, st: Dictionary) -> void:
	if not DuelData.BOSSES.has(st.boss):
		await run_placeholder(npc, qid, st)
		return
	busy = true
	_hide_dialogue()
	if st.has("scene"):
		await play_scene(st.scene)
	var won := await fight(st.boss)
	if won and st.has("winScene"):
		await play_scene(str(st.winScene).replace("{ending}", Game.S.adv.get("ending", "erase")))
	busy = false
	_show_dialogue(_actor_of(npc))
	if won:
		await advance_quest(npc, qid)
	else:
		await say("再来！先多学一些字吧。", "Come again! Learn a few more words first.")


func _actor_of(npc: Dictionary) -> Dictionary:
	for a in actors:
		if a.data.id == npc.id:
			return a
	return actors[0]


func fight(boss: String) -> bool:
	Game.duel_id = boss
	Game.demo = false
	var d: Node = load("res://scenes/duel.tscn").instantiate()
	d.embedded = true
	var result := [false]
	d.finished.connect(func(w): result[0] = w)
	add_child(d)
	await d.leave
	cam.make_current()
	Sfx.music(loc)
	Engine.time_scale = 1.0
	render_hud()
	return result[0]


func run_cloze(npc: Dictionary, qid: String, st: Dictionary) -> void:
	for item in st.items:
		while true:
			await say(str(item.zh).replace("__", "＿＿"), item.en)
			var opts: Array = item.opts.duplicate()
			opts.shuffle()
			var i := await choose(opts)
			if opts[i] == item.ans:
				toast("Correct!", Color("4f7a2a"))
				break
			toast("Not quite. Try again.", Ink.CINNABAR)
	await advance_quest(npc, qid)


const MINIGAMES := ["exam", "listen", "haggle", "navigate", "track", "ritual"]


## Quest challenges that are not a duel or cloze: they run as an overlay (minigame.gd).
func run_placeholder(npc: Dictionary, qid: String, st: Dictionary) -> void:
	if MINIGAMES.has(st.type):
		busy = true
		_hide_dialogue()
		var layer := CanvasLayer.new()
		layer.layer = 40
		add_child(layer)
		var g: Control = preload("res://scripts/minigame.gd").new()
		g.step = st
		layer.add_child(g)
		var ok: bool = await g.done
		layer.queue_free()
		busy = false
		_show_dialogue(_actor_of(npc))
		if ok:
			await advance_quest(npc, qid)
		else:
			await say("再试一次吧。", "Try again when you are ready.")
		return
	await say("（%s）" % st.type, "This challenge is being rebuilt in ink and cannot be played yet.\nYou may skip it for now.")
	var i := await choose(["Skip it  ▸", "↩ Back"])
	if i == 0:
		toast("Challenge skipped (placeholder).", Ink.DIM)
		await advance_quest(npc, qid)


# ================= side activities (talk.js: the Buddha, the teacher, the merchant) =================
## Asks for a line of text in the dialogue box. Returns the trimmed, lower-case text.
func _ask_text(placeholder: String) -> String:
	for c in opts_box.get_children():
		c.queue_free()
	var row := HBoxContainer.new()
	var le := LineEdit.new()
	le.placeholder_text = placeholder
	le.custom_minimum_size = Vector2(380, 40)
	le.add_theme_font_size_override("font_size", 18)
	row.add_child(le)
	var go := Button.new()
	go.text = "Ask  ▸"
	go.add_theme_font_size_override("font_size", 17)
	go.custom_minimum_size = Vector2(110, 40)
	row.add_child(go)
	opts_box.add_child(row)
	le.call_deferred("grab_focus")
	go.pressed.connect(func(): picked.emit(0))
	le.text_submitted.connect(func(_t): picked.emit(0))
	await picked
	var out := le.text.strip_edges().to_lower()
	for c in opts_box.get_children():
		c.queue_free()
	return out


func _adv() -> Dictionary:
	return Game.S.adv


func _loom_state() -> Dictionary:
	if not Game.S.has("loom"):
		Game.S["loom"] = {"done": {}, "seen": {}, "log": []}
	return Game.S.loom


func _sentences() -> Array:
	var d: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/sentences.json"))
	return d if d is Array else []


func _all_owned(words: Array) -> bool:
	for w in words:
		if not Game.has(w):
			return false
	return true


## The Buddha: ask for a word by its English meaning, pay 1 香 and take one of the matches.
## shortcut: the web version has you persuade him in a sentence (AI-judged); here the incense is the price.
func do_wish(npc: Dictionary) -> void:
	if int(_adv().get("incense", 0)) < 1:
		await say("你没有香了。", "You have no incense left.")
		toast("Earn 香 incense from quests, or sell rare words to the merchant at the market.", Ink.GOLD)
		return
	var wish := await _ask_text("an English meaning, like dragon or friend")
	var re := RegEx.create_from_string("^[a-z][a-z' -]{1,29}$")
	if re.search(wish) == null:
		toast("Type an English meaning, like “dragon” or “friend”.", Ink.CINNABAR)
		return
	var found: Array = Game.by_meaning(wish, 12).filter(func(w): return Game.forge_allowed(w))
	if found.is_empty():
		var stop := ["the", "a", "an", "to", "of", "and", "very", "big", "small", "good", "my", "some", "for", "with", "word", "that", "means"]
		for k in wish.split(" ", false):
			if k.length() > 2 and not stop.has(k):
				for w in Game.by_meaning(k, 6):
					if Game.forge_allowed(w) and not found.has(w):
						found.append(w)
	if found.is_empty():
		await say("此字不在经中。换一个说法吧。", "There is no word for “%s” in the scriptures. Try saying it more simply." % wish)
		return
	var fresh: Array = found.filter(func(w): return not Game.has(w)).slice(0, 8)
	if fresh.is_empty():
		await say("你已经有这个字了。", "You already own every word for “%s”." % wish)
		return
	await say("说吧。你要哪一个字？", "Speak. Which of these words do you want?")
	var labels: Array = fresh.map(func(w): return "%s  %s  %s" % [w, Game.pinyin(w), Game.gloss(w)])
	labels.append("↩ Back")
	var i := await choose(labels)
	if i >= fresh.size():
		return
	var w: String = fresh[i]
	var plea := await _ask_text("say it in Chinese, politely: 请… 谢谢")
	var merit := 0
	var line: Array = []
	var verdict := "offline rules"
	var p := {"ok": false}
	if Ai.online:
		var buddha_persona := ""
		for n in Game.npcs:
			if n.id == "buddha":
				buddha_persona = str(n.get("persona", ""))
		p = await Judge.persuade(buddha_persona, npc.name, npc.get("en", ""), plea, wish)
	if p.ok:
		merit = int(p.sincerity) + (2 if p.polite else 0) + (1 if p.grammatical else -2) + (1 if plea.contains("请") else 0)
		var passed := merit >= 8
		line = [p.zh, p.en] if p.zh != "" else []
		verdict = "sincerity %d/10%s → merit %d (need 8)" % [p.sincerity, " · polite" if p.polite else "", merit]
		if not passed:
			await say(line[0] if line.size() == 2 else "你的心还不够诚。再试一次。", line[1] if line.size() == 2 else "Your heart is not sincere enough. Try again.")
			toast("🙏 " + verdict, Ink.GOLD)
			return
	else:
		var o := Judge.offline_merit(plea, plea.length())
		verdict = "merit %d/10 (need 6, offline rules: 请 +4, 谢谢 +2, 3+ characters +2)" % o.merit
		if not o.pass:
			await say("你的心还不够诚。再试一次。", "Your heart is not sincere enough. Try again.")
			toast("🙏 " + verdict, Ink.GOLD)
			return
	_adv().incense = int(_adv().get("incense", 0)) - 1
	_adv()["wishes"] = int(_adv().get("wishes", 0)) + 1
	Game.grant(w, npc.name, "Granted by the Stone Buddha when you asked for “%s”." % wish)
	Game.save()
	toast("🙏 " + verdict, Ink.GOLD)
	if line.size() == 2:
		await say(line[0], line[1])
	await say("“%s”赐给你。好好用。" % w, "“%s” (%s) is yours. Use it well." % [w, Game.pinyin(w)])
	toast("Granted %s %s" % [w, Game.pinyin(w)], Ink.GOLD)
	render_hud()


## The teacher's lesson: say the next Loom sentence in Chinese. Passing earns a credit and 1 香 the first time.
## shortcut: offline only, the answer keys decide (the web version also asks the AI about other phrasings).
func do_lesson(npc: Dictionary) -> void:
	var sents := _sentences()
	var lo := _loom_state()
	var next := -1
	for i in sents.size():
		if not lo.done.has(str(i)) and _all_owned(sents[i].need):
			next = i
			break
	if next < 0:
		for i in sents.size():
			if not lo.done.has(str(i)):
				var miss := ""
				for w in sents[i].need:
					if not Game.has(w):
						miss = w
						break
				await say("先去学“%s”这个字。" % miss, "First go and forge the word “%s” (in 合 Forge), then come back." % miss)
				return
		await say("你都学会了！真棒！", "You've learned everything! Amazing!")
		return
	var ch: Dictionary = sents[next]
	await say("请用中文说：“%s”" % ch.en, "Please say in Chinese: “%s”" % ch.en)
	var typed := await _ask_text("the sentence in Chinese")
	var p := typed
	for mark in ["，", "。", "！", "？", "、", ",", ".", "!", "?", " "]:
		p = p.replace(mark, "")
	var passed: bool = ch.refs.has(p)
	var stars := 3
	if not passed and Ai.online:  # other phrasings are graded by the AI, as in the web lesson
		var j: Dictionary = await Judge.grade(p + "。", str(ch.en))
		if j.ok:
			passed = j.grammatical and (j.score >= 4 or (j.score == 3 and j.correction == "")) and j.matches
			stars = maxi(1, int(j.score) - 2)
	if not passed:
		await say("不太对。再试一次。", "Not quite. Try again.")
		return
	var first: bool = not lo.done.has(str(next))
	lo.done[str(next)] = stars
	if first:
		_adv().credits = int(_adv().get("credits", 0)) + 1
		_adv().incense = int(_adv().get("incense", 0)) + 1
		Game.award_xp(40)
		toast("📖 Lesson passed ★★★ · +1 课 credit · +1 香", Ink.GOLD)
	Game.save()
	await say("很好！你学得很快。", "Very good! You learn fast.")
	render_hud()


## Teach me a word: the teacher offers new words of the chapter's level; one credit buys the one you choose.
func do_teach(npc: Dictionary) -> void:
	if int(_adv().get("credits", 0)) < 1:
		await say("先上课，再学新词。", "Take a lesson first, then you can learn new words.")
		return
	var level: int = int(Story.chapter(Game).get("hsk", 1))
	var cands: Array = []
	for w in Game.hsk_level:
		if int(Game.hsk_level[w]) == level and not Game.has(w):
			cands.append(w)
	cands.sort_custom(func(a, b): return int(Game.freq_rank.get(a, 1000000000)) < int(Game.freq_rank.get(b, 1000000000)))
	cands = cands.slice(0, 8)
	if cands.is_empty():
		await say("HSK%d级的词你都认识了！" % level, "You already know every HSK %d word!" % level)
		return
	var labels: Array = cands.map(func(w): return "%s  %s  %s" % [w, Game.pinyin(w), Game.gloss(w)])
	labels.append("↩ Back")
	var i := await choose(labels)
	if i >= cands.size():
		return
	var w: String = cands[i]
	_adv().credits = int(_adv().credits) - 1
	Game.grant(w, npc.name, "Taught by %s." % npc.name)
	Game.save()
	await say("今天学“%s”。" % w, "Today we learn “%s”." % w)
	render_hud()


## The merchant: sell a word you own. Rarer words pay more incense; each word sells once.
func do_sell(npc: Dictionary) -> void:
	if not _adv().has("sold"):
		_adv()["sold"] = {}
	var sold: Dictionary = _adv().sold
	var values := [0, 1, 2, 3, 5]
	var offers: Array = []
	for w in Game.S.discovered:
		var v: int = values[clampi(Game.rarity_index(w), 0, 4)]
		if v > 0 and not sold.has(w):
			offers.append([w, v])
	offers.sort_custom(func(a, b): return a[1] > b[1])
	offers = offers.slice(0, 10)
	if offers.is_empty():
		await say("我现在没有兴趣买字。", "I'm not interested in buying words right now.")
		return
	var labels: Array = offers.map(func(o): return "%s  %s  →  %d 香" % [o[0], Game.pinyin(o[0]), o[1]])
	labels.append("↩ Back")
	var i := await choose(labels)
	if i >= offers.size():
		return
	var w: String = offers[i][0]
	var value: int = offers[i][1]
	sold[w] = 1
	_adv().incense = int(_adv().get("incense", 0)) + value
	Game.save()
	toast("+%d 香" % value, Ink.GOLD)
	if value >= 3:
		await say("哇！“%s”是好字！给你%d炷香。" % [w, value], "Wow! “%s” is a fine word! Here are %d incense." % [w, value])
	else:
		await say("好，“%s”我要了。给你香。" % w, "Fine, I'll take “%s”. Here's incense." % w)
	render_hud()


## Sparring: a friendly duel with one of the human bosses. The first win pays 1 香 and 40 XP.
func do_spar(npc: Dictionary) -> void:
	var id: String = npc.spar
	if not _adv().has("spar"):
		_adv()["spar"] = {}
	var sp: Dictionary = _adv().spar
	busy = true
	_hide_dialogue()
	var won := await fight(id)
	busy = false
	_show_dialogue(_actor_of(npc))
	if won and not sp.has(id):
		sp[id] = 1
		_adv().incense = int(_adv().get("incense", 0)) + 1
		Game.award_xp(40)
		toast("⚔ First sparring win · +1 香 · +40 XP", Ink.GOLD)
	Game.save()
	if won:
		await say("不错！下次再来。", "Not bad! Come back another time.")
	else:
		await say("还差得远呢。", "You still have a long way to go.")
