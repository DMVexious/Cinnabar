class_name Voice
extends RefCounted
## Reads Chinese aloud with the system voice (Windows ships Huihui, Yaoyao and Kangkang). Silent when no Chinese voice exists.
## Port of UI.say() in js/ui.js, which used speechSynthesis for the same job.

static var enabled := true  # the Settings switch "Speak new words aloud"
static var _voice_id := ""
static var _searched := false


static func _find() -> String:
	if _searched:
		return _voice_id
	_searched = true
	for v in DisplayServer.tts_get_voices():
		if String(v.get("language", "")).begins_with("zh") and _voice_id == "":
			_voice_id = v.get("id", "")
	return _voice_id


static func available() -> bool:
	return _find() != ""


## Speaks the text, interrupting whatever is being read. Returns false when there is no Chinese voice.
static func say(text: String) -> bool:
	var id := _find()
	if not enabled or id == "" or text == "":
		return false
	DisplayServer.tts_stop()
	DisplayServer.tts_speak(text, id, 80, 1.0, 0.9)
	return true
