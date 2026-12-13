extends SceneTree
## The daily challenge and review boss rewards: godot --headless --path godot --script res://tests/dailycheck.gd
var fails := 0


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func _init() -> void:
	var g: Node = load("res://scripts/game.gd").new()
	g.save_path = "user://dailycheck.json"
	g.load_data()
	g.new_game()
	g.S.adv.incense = 0
	var xp0: int = g.S.xp

	g.duel_mode = "daily"
	check(not g.daily_done(), "the daily challenge is open at the start of the day")
	g.pay_duel_reward()
	check(g.daily_done(), "winning the daily challenge marks it done for today")
	check(int(g.S.adv.incense) == 2, "the daily reward pays 2 香")
	check(int(g.S.xp) > xp0 or int(g.S.level) > 1, "the daily reward pays XP")
	check(g.last_reward.begins_with("🔥"), "the reward is announced on the forge")
	check(g.duel_mode == "" and g.duel_words.is_empty(), "the fight is cleared after the reward")

	var incense: int = g.S.adv.incense
	g.duel_mode = "daily"
	g.pay_duel_reward()
	check(int(g.S.adv.incense) == incense, "a second daily win the same day pays nothing")

	# the review boss needs five words missed on flashcards
	g.S.adv.erase("review")
	check(g.missed_words().is_empty(), "no missed words at the start")
	var n := 0
	for w in g.S.discovered.keys():
		if n >= 5:
			break
		g.S.cards[w] = {"box": 0, "due": 0.0, "right": 0, "wrong": 1}
		n += 1
	check(g.missed_words().size() == 5, "five words missed on flashcards are the review boss's words")
	g.duel_mode = "review"
	var before: int = g.S.xp
	var lv0: int = g.S.level
	g.pay_duel_reward()
	check(str(g.S.adv.review) == g.day_key(), "the review reward is paid once a day")
	check(int(g.S.xp) > before or int(g.S.level) > lv0, "the review pays XP")

	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://dailycheck.json"))
	quit(1 if fails else 0)
