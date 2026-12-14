extends Node
## Every character a player can see must have a glyph in the font that draws it (or one of its fallbacks),
## otherwise it shows as a tofu box. Walks the Labels, Buttons, RichTextLabels and text fields of every screen
## (Journey and world with every quest open) and checks each character with Font.has_char across the fallback chain.
## godot --path godot res://tests/glyphshot.tscn --resolution 1280x720   (needs a window)

var fails := 0
var missing := {}  # char -> "screen: text"


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func rt(s: float) -> Signal:
	return get_tree().create_timer(s, true, false, true).timeout


func covered(f: Font, ch: String, depth := 0) -> bool:
	if f == null or depth > 6:
		return false
	if f.has_char(ch.unicode_at(0)):
		return true
	for fb in f.fallbacks:
		if covered(fb, ch, depth + 1):
			return true
	return false


func scan(screen: String, n: Node) -> void:
	if n is Control:
		var t := ""
		if n is Label or n is Button:
			t = n.text
		elif n is RichTextLabel:
			t = n.get_parsed_text()
		elif n is LineEdit:
			t = n.text + n.placeholder_text
		if t != "":
			var f: Font = n.get_theme_font("normal_font" if n is RichTextLabel else "font")
			for ch in t:
				var u := ch.unicode_at(0)
				if u <= 32 or u == 0x200B or (u >= 0xFE00 and u <= 0xFE0F) or u == 0x200D:
					continue  # spaces, line breaks and invisible joiners / emoji variation selectors
				if not missing.has(ch) and not covered(f, ch):
					missing[ch] = "%s: \"%s\" (U+%04X)" % [screen, t.substr(0, 40).replace("\n", " "), u]
	for c in n.get_children():
		scan(screen, c)


func visit(screen: String, path: String, wait := 1.4) -> Node:
	var node: Node = load(path).instantiate()
	add_child(node)
	await rt(wait)
	scan(screen, node)
	return node


func _ready() -> void:
	Ai.set_offline()
	Game.save_path = "user://glyphshot.json"
	Game.new_game()
	var tf := FileAccess.open("user://tutorial.json", FileAccess.WRITE)
	tf.store_string(JSON.stringify({"seen": true}))
	tf = null
	var n := 0
	for w in Game.hsk_level:
		if n < 200 and int(Game.hsk_level[w]) <= 4:
			Game.S.discovered[w] = {"from": null, "type": "START", "t": n}
			n += 1
	var m: Node = await visit("forge", "res://scenes/main.tscn", 1.5)
	var c := Game.curriculum()
	for j in c.size():  # every quest in the quest bar
		Game.S.quest.i = j
		m.render_quest()
		scan("quest bar", m.q_text)
	m._toggle_drawer()
	await rt(0.5)
	scan("forge word list", m)
	var s := preload("res://scripts/settings.gd").new()
	m.words_btn.get_parent().add_child(s)
	await rt(0.4)
	scan("settings", s)
	s.queue_free()
	Codex.open(m, "火车站")
	await rt(0.5)
	for layer in get_tree().get_nodes_in_group("codex"):
		scan("codex", layer)
	m.queue_free()
	await rt(0.3)
	for sc in ["cards", "loom", "book", "constellation", "gallery"]:
		var node: Node = await visit(sc, "res://scenes/%s.tscn" % sc)
		node.queue_free()
		await rt(0.3)
	for ch in range(0, Game.chapters.size() + 1):  # the Journey for every chapter, every quest open
		Game.S.adv.chapter = ch
		for qid in Game.quests:
			Game.S.adv.quests[qid] = {"started": true, "step": 0, "done": false}
		var j: Node = await visit("journey ch%d" % ch, "res://scenes/journey.tscn", 0.4)
		j.queue_free()
		await rt(0.2)
	Game.S.adv.chapter = 1
	var st: Node = await visit("world", "res://scenes/stage.tscn", 1.6)
	for qid in Game.quests:
		for k in Game.quests[qid].get("steps", []).size():
			for other in Game.quests:
				Game.S.adv.quests[other] = {"started": other == qid, "step": k, "done": false}
			st.render_hud()
			scan("world objectives", st.obj_lbl)
	st.queue_free()
	for ch in missing:
		print("   missing glyph ", ch, "  ", missing[ch])
	check(missing.is_empty(), "every visible character has a glyph in its font chain (%d missing)" % missing.size())
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://glyphshot.json"))
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://tutorial.json"))
	get_tree().quit(1 if fails else 0)
