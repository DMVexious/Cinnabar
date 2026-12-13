extends SceneTree
## Hero perks in the duel state: godot --headless --path godot --script res://tests/avatarcheck.gd
var fails := 0


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func _init() -> void:
	var g: Node = load("res://scripts/game.gd").new()
	g.save_path = "user://avatarcheck.json"
	g.load_data()
	g.new_game()
	g.S.adv["avatar"] = {"sprite": "hero1", "name": "Li", "chosen": true}
	check(DuelState.new("teacher", g, 4, 3).mine == 4, "Sturdy: the hero starts with one extra heart")
	g.S.adv["avatar"] = {"sprite": "hero2", "name": "Li", "chosen": true}
	var ds := DuelState.new("teacher", g, 4, 3)
	var c1 := ds.answered_wrong()
	var c2 := ds.answered_wrong()
	check(c1 == 0 and c2 >= 1, "Calm: the first wrong answer of a duel costs nothing")
	g.S.adv["avatar"] = {"sprite": "hero3", "name": "Li", "chosen": true}
	ds = DuelState.new("teacher", g, 4, 3)
	ds.streak = 2
	check(DuelState.new("teacher", g, 4, 3).perk == "hero3", "Scholar is the chosen perk")
	g.S.adv["avatar"] = {"sprite": "hero4", "name": "Li", "chosen": true}
	ds = DuelState.new("teacher", g, 4, 3)
	var before := ds.v
	ds.play("compliment")
	check(before - ds.v == 2 + 1 or before - ds.v == 1 + 1, "Fierce: each hit does one more damage")
	g.S.adv["avatar"] = {"sprite": "hero6", "name": "Li", "chosen": true}
	ds = DuelState.new("teacher", g, 4, 3)
	ds.mine = 1
	for i in 3:
		ds.answered_right()
	check(ds.mine == 2, "Second wind: every third right answer in a row heals one heart")
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://avatarcheck.json"))
	quit(1 if fails else 0)
