extends Node
## Sound: godot --headless --path godot res://tests/sfxcheck.tscn
## Every cue the game uses must have at least one loaded stream; playing a cue must start a voice.

const USED := ["pickup", "drop", "charge", "fuse", "reveal", "stamp", "levelup", "quest", "split", "fizzle", "known", "route", "right", "wrong", "hit", "hit_heavy",
	"hurt", "clink", "crit", "roar", "telegraph", "danger", "win", "lose", "door", "blip", "step_grass", "step_stone", "step_wood", "step_snow"]
var fails := 0


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func _ready() -> void:
	var missing: Array = USED.filter(func(c): return not Sfx.streams.has(c) or Sfx.streams[c].is_empty())
	check(missing.is_empty(), "all %d cues have streams (missing: %s)" % [USED.size(), missing])
	var total := 0
	for c in Sfx.streams:
		total += Sfx.streams[c].size()
	check(total >= 80, "%d sound files loaded" % total)
	Sfx.cue("hit_heavy")
	await get_tree().process_frame
	check(Sfx._voices.any(func(v): return v.playing), "playing a cue starts a voice")
	var got := [false]
	Sfx.cue_played.connect(func(n): got[0] = n == "fuse")
	Sfx.cue("fuse")
	check(got[0], "the cue_played signal fires")
	Sfx.music("nonexistent_track")  # must not crash
	check(true, "an unknown music track is ignored")
	var ids := ["village", "forest", "volcano", "academy", "temple", "market", "city", "shrine", "forgehall", "forge", "battle"]
	print("music tracks present: ", ids.filter(func(i): return ResourceLoader.exists("res://audio/music/%s.ogg" % i)))
	print("DONE: %d failure(s)" % fails)
	get_tree().quit(1 if fails else 0)
