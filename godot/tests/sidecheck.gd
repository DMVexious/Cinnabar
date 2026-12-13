extends Node
## The village side activities, driven through their buttons and text box: selling, the Buddha's wish, the lesson, teaching.
## godot --path godot res://tests/sidecheck.tscn   (needs a window)
var fails := 0
var st: Node


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func _buttons(root: Node) -> Array:
	var out := []
	for c in root.get_children():
		if c is Button:
			out.append(c)
		out.append_array(_buttons(c))
	return out


func _press(pred: Callable) -> bool:
	await get_tree().create_timer(0.35).timeout
	for b in _buttons(st.opts_box):
		if not b.disabled and pred.call(b.text):
			b.pressed.emit()
			return true
	return false


func _type(text: String) -> void:
	await get_tree().create_timer(0.35).timeout
	for c in st.opts_box.get_children():
		if c is HBoxContainer:
			for k in c.get_children():
				if k is LineEdit:
					k.text = text
					k.text_submitted.emit(text)
					return


func _ready() -> void:
	get_tree().create_timer(90.0).timeout.connect(func(): print("WATCHDOG: stalled, quitting"); get_tree().quit(2))
	call_deferred("_go")


func _go() -> void:
	Ai.online = false  # the offline merit rules, so the plea is deterministic
	Game.save_path = "user://sidecheck.json"
	Game.new_game()
	st = preload("res://scenes/stage.tscn").instantiate()
	add_child(st)
	print("stage up")
	await get_tree().create_timer(1.0).timeout
	print("start selling")
	var merchant := {"id": "merchant", "name": "商人", "special": "trade"}
	var buddha := {"id": "buddha", "name": "佛", "special": "wish"}
	var teacher := {"id": "teacher", "name": "王老师", "special": "teach"}
	for w in ["明", "日", "月", "好", "人", "山", "水", "火", "木", "女", "子", "你", "我"]:
		if not Game.S.discovered.has(w):
			Game.S.discovered[w] = {"from": null, "type": "START", "t": 99}

	# the merchant: sell a word, paid in incense
	Game.S.adv.incense = 0
	Game.S.adv.erase("sold")
	st.call_deferred("do_sell", merchant)
	var sold_ok := await _press(func(t): return t.find("→") >= 0)
	await get_tree().create_timer(1.5).timeout
	check(sold_ok, "the merchant offers words to sell")
	check(int(Game.S.adv.incense) > 0, "selling pays incense (got %d)" % int(Game.S.adv.incense))
	check(Game.S.adv.get("sold", {}).size() == 1, "the sold word is marked as sold")

	# the Buddha: ask for a word by its meaning; costs 1 incense
	Game.S.adv.incense = 2
	var before: int = int(Game.S.adv.incense)
	Ai.online = false
	st.call_deferred("do_wish", buddha)
	await _type("dragon")
	await get_tree().create_timer(1.2).timeout
	var granted := await _press(func(t): return t.find("龙") >= 0 or t.find("  ") >= 0)
	await get_tree().create_timer(1.5).timeout
	check(granted, "the Buddha offers words that mean dragon")
	await get_tree().create_timer(2.5).timeout
	await _type("请你给我龙")
	await get_tree().create_timer(4.0).timeout
	check(int(Game.S.adv.incense) == before - 1, "a granted word costs one incense")

	# the teacher: a lesson passes on the Loom sentence 你好 and earns a credit
	Game.S.adv.credits = 0
	Game.S.adv.incense = 0
	st.call_deferred("do_lesson", teacher)
	await get_tree().create_timer(1.0).timeout
	await _type("你好")
	await get_tree().create_timer(1.5).timeout
	check(int(Game.S.adv.credits) == 1 and int(Game.S.adv.incense) == 1, "passing the lesson earns a credit and 1 香")
	check(int(Game.S.loom.done.get("0", 0)) == 3, "the first challenge is cleared")

	# the teacher: teaching a word needs a credit
	Game.S.adv.credits = 0
	st.call_deferred("do_teach", teacher)
	await get_tree().create_timer(1.2).timeout
	check(Game.S.adv.credits == 0, "teaching needs a credit first")

	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://sidecheck.json"))
	get_tree().quit(1 if fails else 0)
