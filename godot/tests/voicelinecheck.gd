extends Node
## Cutscene voice acting: godot --headless --path godot res://tests/voicelinecheck.tscn
## A voice file starts the Voice player and ducks the music bus; a missing file or the switch off is silent.
var fails := 0


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func _ready() -> void:
	var real: String = "res://audio/music/" + Array(DirAccess.get_files_at("res://audio/music")).filter(func(f): return f.ends_with(".ogg"))[0]  # long enough to still be playing
	var music := AudioServer.get_bus_index(&"Music")
	check(AudioServer.get_bus_index(&"Voice") >= 0 and music >= 0, "Voice and Music buses exist")
	check(Sfx.voice("res://audio/voice/nope_99.ogg") == 0.0 and not Sfx._vp.playing, "a missing voice file is silently skipped")
	var len_s := Sfx.voice(real)
	check(len_s > 0.0 and Sfx._vp.playing and Sfx._vp.bus == &"Voice", "a voice file plays on the Voice bus (%.2fs)" % len_s)
	await get_tree().create_timer(0.4).timeout
	check(AudioServer.get_bus_volume_db(music) < -7.0, "music ducked (%.1f dB)" % AudioServer.get_bus_volume_db(music))
	Sfx.voice_stop()
	await get_tree().create_timer(0.8).timeout
	check(not Sfx._vp.playing and AudioServer.get_bus_volume_db(music) > -0.5, "stopping the line releases the duck")
	Sfx.voice_on = false
	check(Sfx.voice(real) == 0.0 and not Sfx._vp.playing, "voice acting off: silent")
	Sfx.voice_on = true
	# a real cutscene must run through all its beats with or without voice files
	var sid: String = Game.scenes_data.keys()[0]
	Game.cutscene_id = sid
	var cs: Control = load("res://scripts/cutscene.gd").new()
	cs.embedded = true
	add_child(cs)
	await get_tree().create_timer(0.2).timeout
	cs.beats = [{"zh": "你好", "en": "hi"}]
	cs.idx = -1
	cs._apply(cs.beats[0])
	check(cs.zh_l.text == "你好", "cutscene applies a beat with no voice file")
	cs._exit()
	print("DONE: %d failure(s)" % fails)
	get_tree().quit(1 if fails else 0)
