extends Node
## Plays each ported quest mini-game through its real buttons (pass path) and checks a failing haggle.
## godot --headless --path godot res://tests/minigamecheck.tscn
var fails := 0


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


## Presses the first enabled button whose text matches; returns true if one was pressed.
func _press(g: Control, m: Callable) -> bool:
	for b in _buttons(g.body):
		if not b.disabled and m.call(b.text):
			b.pressed.emit()
			return true
	return false


## Runs a list of button matchers in order, waiting for the game to rebuild between presses.
func _play(step: Dictionary, queue: Array) -> Variant:
	var g: Control = preload("res://scripts/minigame.gd").new()
	g.step = step
	add_child(g)
	var result := [null]
	g.done.connect(func(ok): result[0] = ok)
	var tries := 0
	while result[0] == null and tries < 1500:
		if queue.size() and _press(g, queue[0]):
			queue.pop_front()
			await get_tree().create_timer(1.1).timeout  # let the game finish its pause and rebuild
		else:
			await get_tree().create_timer(0.05).timeout
		tries += 1
	var out = result[0]
	if out == null or queue.size():
		var texts := []
		for b in _buttons(g.body):
			texts.append(b.text + ("(off)" if b.disabled else ""))
		print("  left=%d result=%s buttons=%s" % [queue.size(), str(out), str(texts)])
	g.queue_free()
	return out


func _first(type: String) -> Dictionary:
	for qid in Game.quests:
		for s in Game.quests[qid].steps:
			if s.type == type:
				return s
	return {}


func _ready() -> void:
	call_deferred("_go")


func _go() -> void:
	# exam: press the words in their correct order
	var ex := _first("exam")
	var q := []
	for it in ex.items:
		for w in it.words:
			q.append(func(t): return t == w)
	check(await _play(ex, q) == true, "exam: correct word order passes")

	var li := _first("listen")
	q = []
	for it in li.items:
		q.append(func(t): return t == it.say)
	check(await _play(li, q) == true, "listen: picking the heard word passes")

	var ha := _first("haggle")
	q = []
	for r in ha.rounds:
		var ok_zh := ""
		for o in r.opts:
			if o.get("ok", false):
				ok_zh = o.zh
		q.append(func(t): return t.begins_with(ok_zh))
	check(await _play(ha, q) == true, "haggle: the right price passes")
	# failing: both wrong answers in round one, then one more in round two (allow is 2, so the third slip fails it)
	q = []
	for o in ha.rounds[0].opts:
		if not o.get("ok", false):
			var z1: String = o.zh
			q.append(func(t): return t.begins_with(z1))
	for o in ha.rounds[0].opts:
		if o.get("ok", false):
			var zc: String = o.zh
			q.append(func(t): return t.begins_with(zc))
	for o in ha.rounds[1].opts:
		if not o.get("ok", false):
			var z2: String = o.zh
			q.append(func(t): return t.begins_with(z2))
			break
	check(await _play(ha, q) == false, "haggle: a third slip fails the challenge")

	for type in ["navigate", "track"]:
		var gs := _first(type)
		q = []
		var arrows := {"up": "↑", "left": "←", "down": "↓", "right": "→"}
		for route in gs.routes:
			for seg in route:
				for k in int(seg[1]):
					var a: String = arrows[seg[0]]
					q.append(func(t): return t == a)
		check(await _play(gs, q) == true, "%s: walking every route reaches its goal" % type)

	var rt := _first("ritual")
	q = []
	for it in rt.items:
		for c in it.cards:
			var z: String = c.zh
			q.append(func(t): return t.ends_with(z + "  " + c.en) or t.contains(z + "  " + c.en))
	check(await _play(rt, q) == true, "ritual: the cards in order pass")

	print("DONE: %d failure(s)" % fails)
	get_tree().quit(1 if fails else 0)
