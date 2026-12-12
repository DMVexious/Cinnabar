extends SceneTree
## Story logic: godot --headless --path godot --script res://tests/storycheck.gd
## Plays the story spine with scripted choices: tutorial -> chapter 1 -> quests -> gates -> chapter finish.

var fails := 0


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func _init() -> void:
	var g: Node = load("res://scripts/game.gd").new()
	g.save_path = "user://storycheck.json"
	g.load_data()
	g.new_game()
	var guide: Dictionary = g.npcs.filter(func(n): return n.id == "guide")[0]

	check(Story.chapter_n(g) == 0 and Story.unlocked(g, "village") and not Story.unlocked(g, "forest"), "start: chapter 0, only the village is open")
	check(Story.available(g, "tutorial") and not Story.available(g, "farmer1"), "the tutorial is available, chapter-1 quests are not")
	check(Story.marker(g, guide).glyph == "！", "A-Fu shows a ! marker")

	# tutorial: scene, own 好, scene, say, read
	Story.start_quest(g, "tutorial")
	var r := Story.advance(g, "tutorial")
	check(not r.finished and r.step.type == "own", "tutorial step 1 -> own 好")
	check(not Story.step_ready(g, r.step), "own 好 is not ready before you forge it")
	var f: Dictionary = g.fuse("女", "子")
	check(g.has("好"), "fusing 女 + 子 forges 好 (%s)" % f.kind)
	check(Story.step_ready(g, r.step), "own 好 is ready after forging")
	Story.advance(g, "tutorial")
	r = Story.advance(g, "tutorial")
	check(not r.finished and r.step.type == "say" and Story.step_ready(g, r.step), "say step is ready once 好 is owned")
	r = Story.advance(g, "tutorial")
	check(not r.finished and r.step.type == "read", "last step is the read pages")
	var inc0: int = g.S.adv.incense
	r = Story.advance(g, "tutorial")
	check(r.finished and r.starts_chapter == 1 and r.reward.incense == 2 and g.S.adv.incense == inc0 + 2, "finishing the tutorial pays 2 incense and starts chapter 1")
	var ch := Story.start_chapter(g, 1)
	check(Story.chapter_n(g) == 1 and ch.roots.size() > 10, "chapter 1 hands out roots (%d)" % ch.roots.size())
	check(g.S.discovered.size() > 12 + 10, "the roots are in your collection")
	check(Story.available(g, "farmer1") and Story.available(g, "child1") and not Story.available(g, "farmer2"), "chapter-1 quests open, chapter-2 ones stay closed")

	# give quest: the farmer wants rain
	Story.start_quest(g, "farmer1")
	var step := Story.current_step(g, "farmer1")
	check(not Story.step_ready(g, step), "farmer1: nothing to give yet")
	g.grant("雨", "test", "test")
	check(Story.give_ok(g, step, "雨") and Story.step_ready(g, step), "farmer1: owning 雨 makes the give step ready")
	r = Story.advance(g, "farmer1")
	check(r.finished and Story.qs(g, "farmer1").done, "farmer1 completes")
	check(not Story.available(g, "farmer1"), "a finished quest is not offered again")

	# deliveries
	Story.start_quest(g, "deliver1")
	var child: Dictionary = g.npcs.filter(func(n): return n.id == "child")[0]
	check(Story.deliveries_for(g, "child").size() == 1 and Story.marker(g, child).glyph == "货", "deliver1: the child is waiting for a delivery")
	check(Story.current_step(g, "deliver1").item == "苹果", "deliver1 asks for 苹果 first")

	# gate quest: the forest
	g.S.adv.chapter = 2
	check(Story.available(g, "forest") and not Story.unlocked(g, "forest"), "chapter 2: the forest quest is open, the forest still closed")
	Story.start_quest(g, "forest")
	g.grant("森林", "test", "test")
	r = Story.advance(g, "forest")
	check(r.finished and r.gate == "forest" and Story.unlocked(g, "forest"), "finishing the forest quest opens the forest")
	check(not Story.unlocked(g, "academy") and Story.npcs_at(g, "forest").size() == 2, "academy needs chapter 4; the forest has 2 villagers")
	g.S.adv.chapter = 4
	check(Story.unlocked(g, "academy") and not Story.unlocked(g, "temple"), "chapter 4 opens the academy only")

	# a chapter can only be finished once its HSK goal is met
	g.S.adv.chapter = 1
	check(not Story.chapter_ready(g) and Story.finish_chapter(g).is_empty(), "chapter 1 cannot be finished before its goal")
	var c1: Dictionary = g.chapters[0]
	var made := 0
	for w in g.hsk_level:
		if g.hsk_level[w] == int(c1.hsk) and not g.has(w) and made < int(c1.goal):
			g.S.discovered[w] = {"from": null, "type": "WORD", "t": 1000 + made}
			made += 1
	check(Story.chapter_ready(g), "owning %d HSK %d words meets the goal" % [c1.goal, c1.hsk])
	var fin := Story.finish_chapter(g)
	check(not fin.is_empty() and fin.next != null and Story.chapter_n(g) == 2, "finishing chapter 1 pays out and starts chapter 2")
	check(fin.outro_scene == "ch1_shadow", "chapter 1's outro is the shadow cutscene")

	var unplayable := {}
	for qid in g.quests:
		for st in g.quests[qid].steps:
			if not Story.PLAYABLE.has(st.type):
				unplayable[st.type] = true
	print("note: step types still placeholders: %s" % ", ".join(unplayable.keys()))
	DirAccess.remove_absolute(ProjectSettings.globalize_path(g.save_path))
	print("DONE: %d failure(s)" % fails)
	quit(1 if fails else 0)
