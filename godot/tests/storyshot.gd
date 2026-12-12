extends Node
## Plays the story opening on the real stage with a dialogue-driving bot, and screenshots it.
## godot --path godot res://tests/storyshot.tscn   (needs a window)

var stage: Node
var fails := 0


func rt(s: float) -> Signal:
	return get_tree().create_timer(s, true, false, true).timeout


func snap(name: String) -> void:
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/story_%s.png" % [dir, name])


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func key_accept() -> void:
	var ev := InputEventAction.new()
	ev.action = "ui_accept"
	ev.pressed = true
	Input.parse_input_event(ev)


func actor(id: String) -> Dictionary:
	for a in stage.actors:
		if a.data.id == id:
			return a
	return {}


## Drive the open conversation: pick sensible options until it closes. Returns the labels it saw.
func drive(max_secs := 60.0) -> Array:
	var seen: Array = []
	var t0 := Time.get_ticks_msec()
	var idle := 0.0
	while Time.get_ticks_msec() - t0 < max_secs * 1000.0:
		await rt(0.15)
		var cut := false
		for l in stage.get_children():
			if l is CanvasLayer and l.layer == 40:
				cut = true
		if cut:
			key_accept()
			idle = 0.0
			continue
		if stage.typing:
			stage._finish_typing()
		var btns: Array = stage.opts_box.get_children().filter(func(b): return b is Button and not b.is_queued_for_deletion() and not b.disabled)
		if btns.is_empty():
			if not stage.talking and not stage.busy:
				idle += 0.15
				if idle > 0.6:
					return seen
			continue
		idle = 0.0
		var labels: Array = stage.opts_box.get_children().filter(func(b): return not b.is_queued_for_deletion()).map(func(b): return b.text)
		seen.append(labels)
		var pick := -1
		for i in labels.size():
			var t: String = labels[i]
			if (t.begins_with("货") or t.begins_with("！") or t.begins_with("？") or t.begins_with("第")) and not t.contains("(not ready)") and not stage.opts_box.get_child(i).disabled:
				pick = i
				break
		if pick < 0 and labels.size() == 1:
			pick = 0
		if pick < 0 and labels.size() > 1 and String(labels[labels.size() - 1]).begins_with("↩"):
			pick = 0
		if pick < 0:
			pick = labels.size() - 1  # Leave
		await rt(0.1)
		stage.picked.emit(pick)
	return seen


func _ready() -> void:
	Game.save_path = "user://storyshot.json"
	Game.new_game()
	Game.S.adv.loc = "village"
	stage = load("res://scenes/stage.tscn").instantiate()
	add_child(stage)
	await rt(2.2)
	await snap("1_village")
	check(stage.actors.size() == 11, "the village shows its 11 villagers (%d)" % stage.actors.size())
	var guide := actor("guide")
	check(guide.mark.visible and guide.mark.text == "！", "A-Fu has a ! marker")

	# walk to A-Fu with real key input, like a player
	stage.target = Vector2(guide.x - 60.0, guide.y + 4.0)
	await rt(4.0)
	check(stage.hpos.distance_to(Vector2(guide.x, guide.y)) < 100.0, "the hero walked to A-Fu (%.0f px away)" % stage.hpos.distance_to(Vector2(guide.x, guide.y)))
	check(not stage.near.is_empty(), "A-Fu is in talking range")
	await snap("2_near")
	stage.open_talk(guide)
	await rt(1.0)
	await snap("3_dialogue")
	var seen: Array = await drive(40.0)  # tutorial: scene, then it asks you to forge 好
	check(Story.qs(Game, "tutorial").started and Story.qs(Game, "tutorial").step == 1, "the tutorial started and played its first scene (step %d)" % Story.qs(Game, "tutorial").step)
	await snap("4_after_scene")

	# the player goes to the forge and makes 好
	Game.fuse("女", "子")
	check(Game.has("好"), "forged 好")
	stage.render_hud()
	await snap("5_quest_ready")
	stage.open_talk(guide)
	await drive(90.0)
	check(Story.qs(Game, "tutorial").done, "the tutorial quest finished")
	check(Story.chapter_n(Game) == 1, "chapter 1 started")
	check(Game.S.discovered.size() > 40, "the chapter's roots arrived (%d items)" % Game.S.discovered.size())
	await rt(0.5)
	await snap("6_chapter1")
	check(actor("farmer").mark.visible and actor("farmer").mark.text == "！", "after chapter 1 the farmer has a quest for you")

	# the forest gate blocks the way until its quest opens it
	var T: float = stage.TP
	stage.hpos = Vector2(19.5 * T, 15.6 * T)
	stage.target = Vector2(19.5 * T, 12.0 * T)
	await rt(2.5)
	check(stage.loc == "village" and stage.hpos.y > 14.0 * T, "the closed forest gate stops the hero (y = %.1f tiles)" % (stage.hpos.y / T))
	Game.S.adv.gates["forest"] = true
	stage._apply_gates()
	stage.hpos = Vector2(19.5 * T, 15.6 * T)
	stage.target = Vector2(19.5 * T, 12.0 * T)
	await rt(3.0)
	check(stage.loc == "forest", "with the gate open the portal leads to the forest (now in %s)" % stage.loc)
	await snap("6b_forest")

	# the map shows the same story state
	stage.queue_free()
	var j: Node = load("res://scenes/journey.tscn").instantiate()
	add_child(j)
	await rt(1.2)
	await snap("7_map")
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://storyshot.json"))
	get_tree().quit(1 if fails else 0)
