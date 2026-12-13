extends SceneTree
## Lists the system text-to-speech voices and whether one speaks Chinese: godot --headless --path godot --script res://tests/voicecheck.gd
func _init() -> void:
	var voices := DisplayServer.tts_get_voices()
	var zh := 0
	for v in voices:
		var lang: String = v.get("language", "")
		if lang.begins_with("zh"):
			zh += 1
	print("voices: %d, Chinese: %d" % [voices.size(), zh])
	for v in voices:
		if String(v.get("language", "")).begins_with("zh"):
			print("  zh: %s (%s)" % [v.get("name", ""), v.get("language", "")])
	quit(0)
