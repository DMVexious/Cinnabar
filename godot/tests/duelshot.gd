extends Node
## Plays a whole duel on the real scene and screenshots the key moments into godot/shots/.
## godot --path godot res://tests/duelshot.tscn -- <creature id>   (needs a window)
## Right answers with the best reply per creature, one deliberate wrong answer on turn 3 (their attack), until the fight ends.

var duel: Node
var done := false
var won := false
var turn_flag := false
var cid := "firedragon"


func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() > 0:
		cid = args[0]
	Game.save_path = "user://duelshot.json"
	Game.new_game()
	Game.demo = true
	Game.S.adv.incense = 3
	Game.duel_id = cid
	duel = load("res://scenes/duel.tscn").instantiate()
	duel.finished.connect(func(w): done = true; won = w)
	duel.turn_done.connect(func(): turn_flag = true)
	add_child(duel)
	play()


func rt(s: float) -> Signal:
	return get_tree().create_timer(s, true, false, true).timeout


func snap(name: String, delay := 0.0) -> void:
	if delay > 0.0:
		await rt(delay)
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/%s_%s.png" % [dir, cid, name])


## Best reply per creature (same as tests/rulecheck.gd).
func bot() -> String:
	var st: Dictionary = duel.s.rules.st
	match cid:
		"stonebeast": return "rock" if st.armor > 0 else ("ink" if not st.weak else "punch")
		"cloudlion": return "poem"
		"fox": return "gift" if st.hidden else "punch"
		"riverdragon": return "rock"
		"frostbeast": return "dflame" if st.armor > 0 else "rock"
		"scribe": return "fireball"
	return "rock"


func play() -> void:
	snap("a_emerge", 1.0)
	snap("b_title", 3.4)
	await duel.waiting_go
	await rt(0.3)
	await snap("c_hint")
	duel.go.emit.call_deferred()  # deferred: the duel emits waiting_answer synchronously inside go
	var turn := 0
	var end_seen := false
	while not done and turn < 16:
		var q: Dictionary = await duel.waiting_answer
		var breath: bool = cid == "firedragon" and duel.s.rules.st.breath == 1
		await rt(0.5)
		if turn == 0 or breath:
			await snap("d_question%s" % ("_breath" if breath else ""))
		var wrong_turn := turn == 2
		var key: String = q.answer
		if wrong_turn:
			for o in q.options:
				if o.key != q.answer:
					key = o.key
					break
		turn_flag = false
		duel.answered.emit(key)
		if not wrong_turn:
			await duel.waiting_move
			await rt(0.3)
			if turn == 0:
				await snap("e_moves")
			var pick := bot()
			duel.move_chosen.emit(pick)
			snap("f_t%d_a" % turn, 0.3)
			snap("f_t%d_b" % turn, 0.7)
		else:
			snap("h_telegraph", 0.9)
			snap("h_attack_a", 1.35)
			snap("h_attack_b", 1.8)
			snap("h_hurt", 2.5)
		while not turn_flag and not done:
			if duel.ended and not end_seen:
				end_seen = true
				snap("k_end_a", 0.5)
				snap("k_end_b", 1.3)
				snap("k_end_c", 2.3)
			await rt(0.1)
		turn += 1
	await rt(0.5)
	snap("l_result")
	await rt(0.8)
	print("DUELSHOT %s: won=%s turns=%d hearts=%d/%d" % [cid, won, turn, duel.s.mine, duel.s.hearts])
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://duelshot.json"))
	get_tree().quit()
