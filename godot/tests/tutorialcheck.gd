extends Node
## Opening guide: task steps move on only for their own event, progress survives a restart, skip ends it.
## godot --headless --path godot res://tests/tutorialcheck.tscn
var fails := 0


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func _ready() -> void:
	call_deferred("_go")


func _make() -> Control:
	var t: Control = preload("res://scripts/tutorial.gd").new()
	add_child(t)
	return t


func _go() -> void:
	DirAccess.remove_absolute(ProjectSettings.globalize_path(preload("res://scripts/tutorial.gd").PATH))
	var t := _make()
	t.start_if_new()
	check(t.open and t.i == 0, "a new player starts at the first step")
	t._next()  # info step -> fuse task
	check(t.i == 1, "info steps advance on Next")
	t.notify("split")
	check(t.i == 1, "an event for another task is ignored")
	t.notify("fuse")
	await get_tree().create_timer(2.8).timeout
	check(t.i == 2, "the fuse task moves on after its praise")
	t.notify("split")
	await get_tree().create_timer(2.8).timeout
	check(t.i == 3, "the split task moves on")
	t.notify("codex")
	await get_tree().create_timer(2.8).timeout
	check(t.i == 4, "the details task moves on")
	t._next()  # the quest bar explainer, then Journey
	check(t.STEPS[t.i].task == "journey", "reached the journey step")
	t.notify("journey")
	check(t.i == 6, "journey moves on at once (the scene changes next)")
	var t2 := _make()
	t2.start_if_new()
	check(t2.open and t2.i == 6, "a restart resumes at the saved step")
	t2._finish()
	check(not t2.open, "skip ends the guide")
	var t3 := _make()
	t3.start_if_new()
	check(not t3.open, "a finished guide does not come back")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(preload("res://scripts/tutorial.gd").PATH))
	print("DONE: %d failure(s)" % fails)
	get_tree().quit(1 if fails else 0)
