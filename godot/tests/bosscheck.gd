extends SceneTree
## The Bull, Madam Liu and Boss Qian: godot --headless --path godot --script res://tests/bosscheck.gd
var fails := 0
var g: Node


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func M(id: String) -> Dictionary:
	return DuelData.MOVES[id]


func _init() -> void:
	g = load("res://scripts/game.gd").new()
	g.save_path = "user://bosscheck.json"
	g.load_data()
	g.new_game()
	g.demo = true
	g.S.adv.incense = 3

	var bull := DuelRules.new("bull", g)
	check(bull.react(M("punch")).delta == 1 and bull.st.rage == 2, "bull: a strike is worth 1 and makes him rage")
	check(bull.react(M("compliment")).delta == 0 and bull.st.puffed == 1 and bull.st.shield == 1, "bull: praise puffs him up and shields him once")
	check(bull.react(M("taunt")).delta == 5, "bull: a taunt on a puffed-up bull is worth 5")
	check(bull.react(M("taunt")).delta == 3, "bull: a taunt after that is worth 3")
	bull.react(M("compliment"))
	check(bull.wrong() == 0 and bull.st.shield == 0, "bull: a wrong answer is free while he is flattered")
	bull.st.rage = 1
	check(bull.wrong() == 2, "bull: a wrong answer costs 2 while he rages")

	var madam := DuelRules.new("madam", g)
	check(madam.dir() == 1, "madam: her heart fills rather than empties")
	check(madam.react(M("punch")).delta == -2 and madam.react(M("taunt")).delta == -3, "madam: strikes and insults set her back")
	madam.st.taste = "gift"
	var gift := M("gift")
	check(madam.react(gift).delta == 3 and madam.react(gift).crit, "madam: her favourite gift is worth 3 with a crit")
	check(madam.wrong_bar() == -1, "madam: a wrong answer costs her a little heart")
	check(madam.react(M("compliment")).delta == 1, "madam: praise is worth 1")

	var merchant := DuelRules.new("merchant", g)
	check(merchant.react(M("gift")).delta == 4, "merchant: a gift empties his wallet (4)")
	check(merchant.react(M("fireball")).delta == 3, "merchant: fire damages his goods (3)")
	check(merchant.react(M("ink")).delta == 2, "merchant: ink ruins his silk (2)")
	check(merchant.react(M("compliment")).delta == 0, "merchant: kind words are cheap (0)")
	check(merchant.chips()[0].text.begins_with("🪔"), "merchant: the incense chip shows")

	# the duel state moves the bar the right way for each
	var ds := DuelState.new("madam", g, 4, 3)
	check(ds.v == 0 and not ds.won(), "a Madam duel starts with her heart empty")
	ds.play("gift")
	ds.v = ds.max_v - 1
	ds.play("compliment")
	check(ds.won(), "a Madam duel is won when her heart is full")
	var dsb := DuelState.new("bull", g, 4, 3)
	check(dsb.v == dsb.max_v and not dsb.won(), "a Bull duel starts full and is won at zero")

	print("DONE: %d failure(s)" % fails)
	g.free()
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://bosscheck.json"))
	quit(1 if fails else 0)
