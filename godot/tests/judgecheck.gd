extends Node
## The AI sentence judge against the local model (needs the AI online): godot --path godot res://tests/judgecheck.tscn
var fails := 0


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func _ready() -> void:
	call_deferred("_go")


func _go() -> void:
	await Ai.probe()
	for i in 40:  # a check already running at start-up makes probe() return at once
		if not Ai._probing:
			break
		await get_tree().create_timer(0.25).timeout
	if not Ai.online:
		print("SKIP: no AI online (%s)" % Ai.last_error)
		get_tree().quit(0)
		return
	var good: Dictionary = await Judge.grade("我爱你。", "I love you.")
	check(good.ok and int(good.score) >= 4, "a natural sentence gets a good score (%s)" % str(good.get("score", "-")))
	check(good.matches == true, "the sentence matches the target meaning")
	var bad: Dictionary = await Judge.grade("你爱我猫狗。", "I love you.")
	check(bad.ok and int(bad.score) <= 3, "a broken sentence gets a low score (%s)" % str(bad.get("score", "-")))
	var corr: String = bad.get("correction", "")
	check(corr == "" or Judge._is_chinese_words(corr), "any correction is real Chinese (%s)" % corr)
	print("DONE: %d failure(s)" % fails)
	get_tree().quit(1 if fails else 0)
