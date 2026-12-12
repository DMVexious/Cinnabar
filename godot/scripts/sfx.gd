extends Node
## Sound: short effects by cue name (a few variants each, random pitch) and looping music with crossfades.
## Effects are CC0 Kenney packs listed in audio/sfx/manifest.json (built by tools/build_sfx.py); music files go in audio/music/<track>.ogg.
## A missing cue or track is silently ignored. F8 mutes everything.
## Cues: pickup drop charge fuse reveal stamp levelup quest split fizzle known route right wrong hit hit_heavy hurt clink crit roar
##       telegraph danger win lose door click blip step_grass step_stone step_wood step_snow.

signal cue_played(cue_name: String)

const SFX_DIR := "res://audio/sfx/"
const MUSIC_DIR := "res://audio/music/"
const VOICES := 12

var streams := {}  # cue -> Array of AudioStream
var db := {}  # cue -> volume in dB
var sfx_volume := 1.0
var music_volume := 0.55
var muted := false
var current_music := ""
var _voices: Array[AudioStreamPlayer] = []
var _next := 0
var _music: Array[AudioStreamPlayer] = []
var _active := 0
var _tw: Tween


func _ready() -> void:
	var path := SFX_DIR + "manifest.json"
	if FileAccess.file_exists(path):
		var m: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
		if m is Dictionary:
			for cue in m:
				var list: Array = []
				for f in m[cue].files:
					var s: AudioStream = load(SFX_DIR + f)
					if s:
						list.append(s)
				streams[cue] = list
				db[cue] = float(m[cue].db)
	for i in VOICES:
		var p := AudioStreamPlayer.new()
		add_child(p)
		_voices.append(p)
	for i in 2:
		var p := AudioStreamPlayer.new()
		p.volume_db = -80.0
		add_child(p)
		_music.append(p)


func cue(cue_name: String) -> void:
	cue_played.emit(cue_name)
	if muted or not streams.has(cue_name) or streams[cue_name].is_empty():
		return
	var arr: Array = streams[cue_name]
	var v := _voices[_next]
	_next = (_next + 1) % VOICES
	v.stream = arr[randi() % arr.size()]
	v.volume_db = db.get(cue_name, -6.0) + linear_to_db(maxf(sfx_volume, 0.0001))
	v.pitch_scale = randf_range(0.94, 1.06)
	v.play()


## Crossfade to a looping track. "" fades the music out.
func music(track: String, fade := 1.6) -> void:
	if track == current_music:
		return
	current_music = track
	var path := MUSIC_DIR + track + ".ogg"
	var next := _music[1 - _active]
	var prev := _music[_active]
	if _tw:
		_tw.kill()
	_tw = create_tween().set_parallel(true)
	if track != "" and ResourceLoader.exists(path) and not muted:
		var s: AudioStream = load(path)
		if s is AudioStreamOggVorbis:
			s.loop = true
		next.stream = s
		next.volume_db = -60.0
		next.play()
		_tw.tween_property(next, "volume_db", linear_to_db(music_volume), fade)
		_active = 1 - _active
	_tw.tween_property(prev, "volume_db", -60.0, fade)
	_tw.chain().tween_callback(prev.stop)


func set_muted(m: bool) -> void:
	muted = m
	for p in _music:
		p.stream_paused = m


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed and not e.echo and e.keycode == KEY_F8:
		set_muted(not muted)
