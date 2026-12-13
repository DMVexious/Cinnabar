extends Node
## Cards screen in a real window: screenshots of each mode, and the Leitner scheduling.
## godot --path godot res://tests/cardsshot.tscn --resolution 1280x720
var fails := 0


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func _ready() -> void:
	call_deferred("_go")


func _shot(n: String) -> void:
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/cards_%s.png" % [dir, n])


func _go() -> void:
	Game.save_path = "user://cardsshot.json"
	Game.new_game()
	for w in ["明", "日", "月", "好", "人", "山", "水", "火", "木", "女", "子", "你", "我"]:
		if not Game.S.discovered.has(w):
			Game.S.discovered[w] = {"from": null, "type": "START", "t": 99}
	# scheduling: a fresh word graded Good goes to box 1 and is due later; Again sends it back to box 0
	var r := Game.review("明", 2)
	check(r.box == 1 and r.xp == 4, "review: first Good moves a new card to box 1 and pays 4 XP (web table)")
	check(Game.card_of("明").due > Game.now_ms(), "review: the card is due later, not now")
	check(Game.review("明", 0).box == 0, "review: Again sends it back to box 0")
	var q := Game.card_queue()
	check(q.total >= 13 and q.fresh.size() >= 1, "card queue: the deck counts every discovered word")

	var cards: Control = preload("res://scenes/cards.tscn").instantiate()
	add_child(cards)
	await get_tree().create_timer(0.8).timeout
	check(cards.cur != "", "the screen picks a card")
	_shot("read")
	cards._flip()
	await get_tree().create_timer(0.4).timeout
	check(cards.flipped and cards.back.visible, "flipping shows the answer side and the grades")
	_shot("back")
	cards._set_mode("quiz")
	await get_tree().create_timer(0.6).timeout
	_shot("quiz")
	cards._set_mode("tone")
	await get_tree().create_timer(0.6).timeout
	_shot("tone")
	cards._set_mode("type")
	await get_tree().create_timer(0.6).timeout
	_shot("type")
	cards._set_mode("write")
	await get_tree().create_timer(0.6).timeout
	_shot("write")
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://cardsshot.json"))
	get_tree().quit(1 if fails else 0)
