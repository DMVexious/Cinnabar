extends Node
## Text must stay inside its box, like a player sees it. Walks every visible Label / RichTextLabel / Button on each
## screen and flags text wider (or, when wrapped, taller) than its rect, and controls that leave their panel or the
## window. Also renders EVERY forge quest in the quest bar. Screenshots go to shots/overflow_*.png.
## godot --path godot res://tests/overflowshot.tscn --resolution 1280x720   (needs a window)

var fails := 0
var found: Array = []
var tag := ""


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func snap(n: String) -> void:
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	var s := get_viewport().get_visible_rect().size
	get_viewport().get_texture().get_image().save_png("%s/overflow_%s_%dx%d.png" % [dir, n, int(s.x), int(s.y)])


func rt(s: float) -> Signal:
	return get_tree().create_timer(s, true, false, true).timeout


## The overflow checker: returns a list of problems under root.
func scan(root: Node) -> Array:
	var out: Array = []
	_scan(root, out)
	return out


func _scan(n: Node, out: Array) -> void:
	if n is CanvasItem and not n.is_visible_in_tree():
		return
	if n is ScrollContainer:
		return  # scrolled content is clipped on purpose
	if n is Control and n.size.x > 0 and n.size.y > 0 and n.modulate.a > 0.05:
		var c: Control = n
		var what := "%s \"%s\"" % [c.get_class(), _text(c).substr(0, 40)]
		if (c is Label or c is Button or c is RichTextLabel) and _text(c).strip_edges() != "":
			if c is Label and c.autowrap_mode == TextServer.AUTOWRAP_OFF and not c.clip_text and c.text_overrun_behavior == TextServer.OVERRUN_NO_TRIMMING:
				if c.get_minimum_size().x > c.size.x + 2.0:
					out.append("%s: text %d px wider than its box %d px" % [what, int(c.get_minimum_size().x - c.size.x), int(c.size.x)])
			if c is Label and c.autowrap_mode != TextServer.AUTOWRAP_OFF:
				var lines: int = c.get_line_count() if c.max_lines_visible < 0 else mini(c.get_line_count(), c.max_lines_visible)
				var need: float = lines * c.get_line_height() + 2.0
				if need > c.size.y + 4.0:
					out.append("%s: wrapped text %d px taller than its box" % [what, int(need - c.size.y)])
			if c is Button and not c.clip_text and c.text_overrun_behavior == TextServer.OVERRUN_NO_TRIMMING and c.get_minimum_size().x > c.size.x + 2.0:
				out.append("%s: label %d px wider than the button" % [what, int(c.get_minimum_size().x - c.size.x)])
			var r := c.get_global_rect()
			var p := c.get_parent()
			while p != null and not (p is PanelContainer or p is Panel):
				p = p.get_parent()
			if p is Control and p.is_visible_in_tree():
				var pr: Rect2 = (p as Control).get_global_rect().grow(3.0)
				if not pr.encloses(r):
					out.append("%s: sticks out of its panel (%s vs %s)" % [what, r, pr])
			var vr := Rect2(Vector2.ZERO, get_viewport().get_visible_rect().size).grow(2.0)
			var ct := c.get_global_transform_with_canvas()
			var vis := Rect2(ct.origin, c.size * ct.get_scale())
			# fully off-screen = a closed drawer or a world label away from the camera: fine. Half on = cut off.
			if vr.intersects(vis) and not vr.encloses(vis) and not _in_world(c) and not _faint(c):
				out.append("%s: cut off by the window edge (%s)" % [what, vis])
	for ch in n.get_children():
		_scan(ch, out)


## Name tags that float over the 2D world move with the camera; the window edge is expected to cut them.
func _in_world(c: Node) -> bool:
	var p := c.get_parent()
	while p != null:
		if p is Node2D:
			return true
		if p is CanvasLayer:
			return false
		p = p.get_parent()
	return false


## Decorative watermarks (nearly transparent text) are meant to bleed off the edge.
func _faint(c: Control) -> bool:
	return c is Label and c.get_theme_color("font_color").a < 0.2


func _text(c: Control) -> String:
	if c is Label or c is Button:
		return c.text
	if c is RichTextLabel:
		return c.get_parsed_text()
	return ""


func report(screen: String, root: Node) -> void:
	var probs := scan(root)
	for x in probs:
		print("   ", screen, ": ", x)
	check(probs.is_empty(), "%s: no text outside its box (%d problem(s))" % [screen, probs.size()])


func _ready() -> void:
	Ai.set_offline()
	Game.save_path = "user://overflowshot.json"
	Game.new_game()
	var tf := FileAccess.open("user://tutorial.json", FileAccess.WRITE)
	tf.store_string(JSON.stringify({"seen": true}))
	tf = null
	var n := 0
	for w in Game.hsk_level:  # a well-used save: long word lists everywhere
		if n < 160 and int(Game.hsk_level[w]) <= 3:
			Game.S.discovered[w] = {"from": null, "type": "START", "t": n}
			n += 1

	# 1. the forge, with every quest in the quest bar
	var m: Node = load("res://scenes/main.tscn").instantiate()
	add_child(m)
	await rt(1.5)
	var bar: Control = m.q_text.get_parent().get_parent().get_parent()
	var worst := -1
	var worst_w := 0.0
	var bad: Array = []
	var c := Game.curriculum()
	for j in c.size():
		Game.S.quest.i = j
		m.render_quest()
		var full: float = m.q_text.get_theme_font("font").get_string_size(m.q_text.text, HORIZONTAL_ALIGNMENT_LEFT, -1, m.q_text.get_theme_font_size("font_size")).x
		if full > worst_w:
			worst_w = full
			worst = j
		await get_tree().process_frame
		var probs := scan(bar)
		if not probs.is_empty() and bad.size() < 5:
			bad.append("%s: %s" % [c[j].t, probs[0]])
		if not Rect2(Vector2.ZERO, Vector2(1280, 720)).grow(2.0).encloses(bar.get_global_rect()):
			bad.append("%s: the quest bar leaves the screen %s" % [c[j].t, bar.get_global_rect()])
	for x in bad:
		print("   quest: ", x)
	check(bad.is_empty(), "all %d quests fit in the quest bar (longest: %s, %d px of text)" % [c.size(), c[worst].t, int(worst_w)])
	Game.S.quest.i = worst
	m.render_quest()
	await rt(0.3)
	snap("forge_longest_quest")
	report("forge", m)
	m._toggle_drawer()
	await rt(0.6)
	report("forge + word list", m)
	snap("forge_drawer")
	var s := preload("res://scripts/settings.gd").new()
	m.add_child(s)
	await rt(0.5)
	report("settings", s)
	snap("settings")
	s.queue_free()
	Codex.open(m, "火车站")
	await rt(0.8)
	for layer in get_tree().get_nodes_in_group("codex"):
		report("codex", layer)
	snap("codex")
	m.queue_free()
	await rt(0.4)

	# 2. the story: every chapter with every quest started, then each quest step alone, on the Journey and in the world
	var chapters: int = Game.chapters.size()
	var story_bad: Array = []
	for ch in range(0, chapters + 1):
		Game.S.adv.chapter = ch
		for qid in Game.quests:
			Game.S.adv.quests[qid] = {"started": true, "step": 0, "done": false}
		var j: Node = load("res://scenes/journey.tscn").instantiate()
		add_child(j)
		await rt(0.5)
		for x in scan(j):
			story_bad.append("journey ch%d: %s" % [ch, x])
		for l in j.find_children("*", "Label", true, false):
			if l.autowrap_mode != TextServer.AUTOWRAP_OFF and l.global_position.x < 250.0 and l.get_global_rect().end.x > 256.0:
				story_bad.append("journey ch%d: the quest log text runs out of the side panel (%s)" % [ch, l.get_global_rect()])
		if ch == chapters:
			snap("journey_all_quests")
		j.queue_free()
		await rt(0.2)
	Game.S.adv.chapter = 1
	var st: Node = load("res://scenes/stage.tscn").instantiate()
	add_child(st)
	await rt(1.6)
	var longest := ""
	var longest_n := 0
	for qid in Game.quests:
		var steps: Array = Game.quests[qid].get("steps", [])
		for k in maxi(1, steps.size()):
			for other in Game.quests:
				Game.S.adv.quests[other] = {"started": other == qid, "step": k, "done": false}
			st.render_hud()
			await get_tree().process_frame
			var t: String = st.obj_lbl.text
			if t.length() > longest_n:
				longest_n = t.length()
				longest = "%s/%d" % [qid, k]
			for x in scan(st.obj_lbl.get_parent()):
				if x.contains("wrapped") or x.contains("wider"):
					story_bad.append("stage %s step %d: %s" % [qid, k, x])
	for qid in Game.quests:
		Game.S.adv.quests[qid] = {"started": true, "step": 0, "done": false}
	st.render_hud()
	await rt(0.3)
	snap("stage_all_quests")
	var op: Control = st.obj_panel
	check(op.get_global_rect().grow(2.0).encloses(st.obj_lbl.get_global_rect()), "the stage quest text stays inside its panel with every quest open")
	st.queue_free()
	await rt(0.4)
	for x in story_bad.slice(0, 12):
		print("   ", x)
	check(story_bad.is_empty(), "every chapter and quest step fits on the Journey and the world HUD (longest step %s)" % longest)
	Game.S.adv.chapter = 0
	for qid in Game.quests:
		Game.S.adv.quests.erase(qid)

	# 3. every other screen
	for sc in ["cards", "loom", "book", "constellation", "gallery", "journey", "stage"]:
		var path := "res://scenes/%s.tscn" % sc
		if not ResourceLoader.exists(path):
			continue
		var node: Node = load(path).instantiate()
		add_child(node)
		await rt(1.6)
		report(sc, node)
		snap(sc)
		node.queue_free()
		await rt(0.4)

	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://overflowshot.json"))
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://tutorial.json"))
	get_tree().quit(1 if fails else 0)
