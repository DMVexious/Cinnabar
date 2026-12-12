extends Node
## Audio cue hooks. Nothing plays yet: connect real sounds here once there is audio.
## Cues used by duels: roar battle danger telegraph right wrong hit hit_heavy hurt win lose.
signal cue_played(cue_name: String)


func cue(cue_name: String) -> void:
	cue_played.emit(cue_name)
