class_name CreatureSprite
extends TextureRect
## Animated creature. Ink-style "boiling line" idle: alternate two generated poses (name.webp / name_idle2.webp)
## plus a slow breathing scale. attack() swaps to name_attack.webp with a lunge. Missing poses fall back to the base art.

const FLIP := 0.7  # seconds per idle pose

var idle: Array[Texture2D] = []
var attack_tex: Texture2D
var t := randf() * 10.0
var flip_t := 0.0
var busy := false
var freeze := false  # a duel choreography is driving the sprite: stop the idle motion


func setup(creature: String) -> CreatureSprite:
	expand_mode = EXPAND_IGNORE_SIZE
	stretch_mode = STRETCH_KEEP_ASPECT_CENTERED
	var base := Game._tex("res://art/creatures/%s.webp" % creature)
	if not base:  # people (Teacher Wang) have a portrait instead of creature art
		base = Game._tex("res://art/people/%s.webp" % creature)
	if base:
		idle.append(base)
	var alt := Game._tex("res://art/creatures/%s_idle2.webp" % creature)
	if alt:
		idle.append(alt)
	attack_tex = Game._tex("res://art/creatures/%s_attack.webp" % creature)
	texture = idle[0] if idle.size() > 0 else null
	resized.connect(func(): pivot_offset = size / 2.0)
	return self


## Brief second frame as a flinch when hit.
func flinch(secs := 0.22) -> void:
	if idle.size() > 1:
		texture = idle[1]
		await get_tree().create_timer(secs).timeout
		if not busy:
			texture = idle[0]


func _process(dt: float) -> void:
	if freeze:
		return
	t += dt
	var s := 1.0 + sin(t * 2.0) * 0.012
	scale = Vector2(s, 1.0 + sin(t * 2.0 + 0.7) * 0.02) if not busy else scale
	rotation = sin(t * 1.1) * 0.012
	if idle.size() > 1 and not busy:
		flip_t += dt
		if flip_t >= FLIP:
			flip_t = 0.0
			texture = idle[1] if texture == idle[0] else idle[0]


func attack() -> void:
	if busy or attack_tex == null:
		return
	busy = true
	texture = attack_tex
	var tw := create_tween()
	tw.tween_property(self, "scale", Vector2(1.12, 1.12), 0.12).set_trans(Tween.TRANS_BACK)
	tw.tween_property(self, "scale", Vector2.ONE, 0.3)
	tw.tween_interval(0.35)
	tw.tween_callback(func():
		busy = false
		texture = idle[0])
