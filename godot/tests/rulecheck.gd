extends SceneTree
## Duel rules: godot --headless --path godot --script res://tests/rulecheck.gd
## Scripted sequences per creature (the behaviours the web game has), whole fights played to a win and to a loss, and quiz sanity.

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
	g.save_path = "user://rulecheck.json"
	g.load_data()
	g.new_game()
	g.demo = true
	g.S.adv.incense = 3

	_stonebeast()
	_firedragon()
	_fox()
	_frostbeast()
	_river()
	_scribe()
	_lion()
	_teacher()
	_fights()
	_quiz()
	DirAccess.remove_absolute(ProjectSettings.globalize_path(g.save_path))
	print("DONE: %d failure(s)" % fails)
	quit(1 if fails else 0)


func _stonebeast() -> void:
	var r := DuelRules.new("stonebeast", g)
	var x := r.react(M("punch"))
	check(r.st.armor == 2 and x.delta == 0, "stone: a strike chips one plate, no damage yet")
	x = r.react(M("rock"))
	check(r.st.armor == 0 and x.delta == 0, "stone: a heavy hit takes the last two plates")
	x = r.react(M("ink"))
	check(r.st.weak == 1 and x.delta == 0, "stone: ink lights the weak point")
	x = r.react(M("punch"))
	check(x.delta == 5 and x.get("crit", false) and r.st.weak == 0, "stone: strike on the lit weak point = 5 + crit")
	check(r.react(M("punch")).delta == 1 and r.react(M("rock")).delta == 2, "stone: plain strikes are 1, heavy 2")
	check(r.react(M("taunt")).delta == 0, "stone: non-strikes do nothing")
	r.wrong()
	check(r.st.armor == 1, "stone: a wrong answer grows a plate back")


func _firedragon() -> void:
	var r := DuelRules.new("firedragon", g)
	check(r.turn() == 0 and r.turn() == 0 and r.st.heat == 2, "dragon: heat rises each turn, no timer yet")
	check(r.turn() == 9 and r.st.breath == 1, "dragon: heat 3 = breath, 9 seconds")
	var x := r.react(M("punch"))
	check(x.delta == 4 and x.get("crit", false) and r.st.heat == 0 and r.st.breath == 0, "dragon: dodging the breath doubles the reward (2+2) and cools it")
	r.st.heat = 3
	r.st.breath = 1
	check(r.wrong() == 2 and r.st.breath == 0, "dragon: a wrong answer during breath costs 2")
	r.st.heat = 2
	check(r.react(M("poem")).delta == 1 and r.st.heat == 0, "dragon: a poem cools it by 2")
	check(r.react(M("fireball")).delta == 0, "dragon: fire does nothing")
	check(r.react(M("rock")).delta == 3 and r.react(M("punch")).delta == 2, "dragon: strikes 2, heavy 3")


func _fox() -> void:
	var r := DuelRules.new("fox", g)
	r.st.hidden = 1
	check(r.react(M("punch")).delta == 0, "fox: a strike on a hidden fox misses")
	r.react(M("gift"))
	check(r.st.lure == 1, "fox: a gift lures him out")
	r.turn()
	check(r.st.hidden == 0, "fox: a lured fox is exposed next turn")
	var x := r.react(M("punch"))
	check(x.delta == 3 and x.get("crit", false), "fox: exposed + strike = 3 + crit")
	var before: int = g.S.adv.incense
	r.wrong()
	check(g.S.adv.incense == before - 1, "fox: a wrong answer costs 1 incense")


func _teacher() -> void:
	var r := DuelRules.new("teacher", g)
	check(r.turn() == 10, "teacher: every question is timed at 10 seconds")
	check(r.react(M("compliment")).delta == 2 and r.react(M("compliment")).mood == "s", "teacher: manners (praise) are worth 2")
	check(r.react(M("punch")).delta == 1, "teacher: a strike is worth 1")
	check(r.react(M("taunt")).delta == 0, "teacher: talking back is worth 0")
	check(r.react(M("compliment"), true).delta == 3 and r.react(M("compliment"), true).crit, "teacher: a fast answer adds 1 and crits")
	check(r.react(M("punch"), true).delta == 2, "teacher: a fast strike also earns the bonus")
	check(r.chips().size() == 1 and r.chips()[0].text.begins_with("⏱"), "teacher: the timer chip shows on the HUD")
	check(r.wrong() == 1, "teacher: a wrong answer costs one heart")

func _frostbeast() -> void:
	var r := DuelRules.new("frostbeast", g)
	check(r.react(M("punch")).delta == 0 and r.react(M("rock")).delta == 0, "frost: the shell turns strikes aside")
	check(r.react(M("fireball")).delta == 0 and r.st.armor == 1, "frost: a big fire takes two layers")
	check(r.react(M("dflame")).delta == 1 and r.st.armor == 0, "frost: last layer melts, +1")
	check(r.react(M("punch")).delta == 2 and r.react(M("rock")).delta == 3, "frost: with the shell gone strikes hit (2 / 3)")
	r.wrong()
	check(r.st.armor == 1, "frost: a wrong answer freezes a layer back")


func _river() -> void:
	var r := DuelRules.new("riverdragon", g)
	r.turn()
	r.turn()
	r.turn()
	check(r.st.tide == 3 and r.wrong() == 2, "river: full tide makes wrong answers cost 2")
	check(r.react(M("fireball")).delta == 2 and r.st.tide == 3, "river: fire only makes steam (+2, no dam)")
	var x := r.react(M("rock"))
	check(x.delta == 3 and r.st.tide == 0 and x.get("crit", false), "river: a heavy non-fire hit dams the tide (+3, crit)")
	check(r.react(M("punch")).delta == 1 and r.wrong() == 1, "river: light hits are swallowed (+1), tide low = cost 1")


func _scribe() -> void:
	var r := DuelRules.new("scribe", g)
	check(r.react(M("ink")).delta == -1, "scribe: ink heals him")
	check(r.react(M("fireball")).delta == 3 and r.react(M("poem")).delta == 2, "scribe: fire 3, poem 2")
	check(r.phase(0.6) == null, "scribe: no phase change above half ink")
	var ph: Variant = r.phase(0.5)
	check(ph != null and r.st.phase == 2, "scribe: phase 2 at half ink")
	check(r.phase(0.3) == null, "scribe: phase 2 only fires once")
	r.wrong()
	check(r.st.erased.size() == 1 and r.locked(r.st.erased[0]), "scribe: phase 2 + wrong answer erases one of your moves")
	r.on_right(1)
	check(r.st.erased.size() == 1, "scribe: one right answer is not enough")
	r.on_right(2)
	check(r.st.erased.is_empty(), "scribe: two in a row restores the moves")


func _lion() -> void:
	var r := DuelRules.new("cloudlion", g)
	r.react(M("punch"))
	r.react(M("punch"))
	check(r.st.anger == 2 and r.wrong() == 2, "lion: two strikes = anger 2, wrong answers cost 2")
	check(r.react(M("compliment")).delta == 1 and r.st.anger == 1, "lion: praise calms it and wears it down")
	var x := r.react(M("poem"))
	check(x.delta == 2 and x.get("crit", false), "lion: a poem is 2 + crit")


## Best reply per creature, so every fight can actually be won.
func _bot(s: DuelState) -> String:
	var st: Dictionary = s.rules.st
	match s.rules.id:
		"stonebeast":
			return "rock" if st.armor > 0 else ("ink" if not st.weak else "punch")
		"cloudlion": return "poem"
		"fox": return "gift" if st.hidden else "punch"
		"riverdragon": return "rock"
		"frostbeast": return "dflame" if st.armor > 0 else "rock"
		"scribe": return "fireball"
	return "rock"


func _fights() -> void:
	for id in DuelData.ORDER:
		var d: Dictionary = DuelData.BOSSES[id]
		var s := DuelState.new(id, g, d.rounds, d.hearts)
		var turns := 0
		while not s.won() and turns < 80:
			turns += 1
			s.begin_turn()
			s.answered_right()
			var x := s.play(_bot(s))
			if x.won:
				break
		check(s.won() and s.mine >= d.hearts, "%s: all right answers + best replies WINS in %d turns, no HP lost (the default hero has +1 HP)" % [id, turns])
		var l := DuelState.new(id, g, d.rounds, d.hearts)
		turns = 0
		while not l.lost() and turns < 40:
			turns += 1
			l.begin_turn()
			l.answered_wrong()
		check(l.lost() and not l.won(), "%s: all wrong answers LOSES (%d turns, %d hearts)" % [id, turns, d.hearts])
	var s2 := DuelState.new("cloudlion", g, 5, 3)
	s2.answered_right()
	s2.answered_right()
	s2.answered_right()
	var x2 := s2.play("poem")
	check(x2.combo and x2.d == 3, "combo: streak 3 adds +1 to a damaging hit")
	s2.answered_wrong()
	check(s2.streak == 0, "combo: a wrong answer resets the streak")


func _quiz() -> void:
	for level in [1, 2, 3]:
		var p := Quiz.pool(g, level)
		check(p.ready.size() >= Quiz.NEED or g.demo, "quiz L%d: %d usable words (%d own)" % [level, p.all.size(), p.own.size()])
		var kinds := {}
		var bad := 0
		for i in 150:
			var t: String = p.picks[i % p.picks.size()]
			var q := Quiz.make(g, t, p)
			kinds[q.kind] = true
			var keys: Array = q.options.map(func(o): return o.key)
			if keys.size() < 3 or not keys.has(q.answer) or keys.size() != _uniq(keys).size():
				bad += 1
		check(bad == 0, "quiz L%d: 150 questions all have the answer among 3-4 distinct options (kinds: %s)" % [level, ",".join(kinds.keys())])
	check(Quiz.gloss(g, "明") != "", "quiz: gloss strips to a first sense (明 = %s)" % Quiz.gloss(g, "明"))


func _uniq(a: Array) -> Array:
	var o: Array = []
	for x in a:
		if not o.has(x):
			o.append(x)
	return o
