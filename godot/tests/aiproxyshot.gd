extends Node
## The shared AI behind a blocked network: with no proxy known (as on a PC whose system proxy keys are empty),
## probe() must try direct, then the common local proxy ports, connect, remember the proxy and forge live.
## godot --path godot res://tests/aiproxyshot.tscn --resolution 1280x720   (needs a window and the network)

var fails := 0


func check(c: bool, m: String) -> void:
	print(("ok   " if c else "FAIL ") + m)
	if not c:
		fails += 1


func snap(n: String) -> void:
	var dir := ProjectSettings.globalize_path("res://shots")
	DirAccess.make_dir_recursive_absolute(dir)
	get_viewport().get_texture().get_image().save_png("%s/aiproxy_%s.png" % [dir, n])


func _ready() -> void:
	Game.save_path = "user://aiproxyshot.json"
	Game.new_game()
	var tf := FileAccess.open("user://tutorial.json", FileAccess.WRITE)
	tf.store_string(JSON.stringify({"seen": true}))
	tf = null
	var saved_proxy: String = str(Ai.cfg.get("proxy", ""))
	for i in 160:  # the start-up check can take ~20 s when it has to try every port
		if not Ai._probing:
			break
		await get_tree().create_timer(0.25).timeout
	Ai.cfg["proxy"] = ""  # forget everything: no saved proxy, no system proxy
	Ai.proxy_host = ""
	Ai.proxy_port = 0
	await Ai.probe()
	print("status: ", Ai.status)
	check(Ai.online, "the shared AI is reached with no proxy configured (%s)" % Ai.status)
	if Ai.via_proxy != "":
		check(str(Ai.cfg.get("proxy", "")) == Ai.via_proxy, "the working proxy %s is remembered in ai.json" % Ai.via_proxy)
	var m: Node = load("res://scenes/main.tscn").instantiate()
	add_child(m)
	await get_tree().create_timer(1.5).timeout
	check(m.ai_lbl.text.contains("AI · shared"), "the top bar says the AI is connected (%s)" % m.ai_lbl.text)
	# live fusions of pairs with no recipe, through the real forge, until one forges a new word (max 3 calls)
	var tries := 0
	var got := {}
	var base := ["人", "木", "火", "水", "山", "心", "土", "女", "子", "口", "日", "月"]
	for x in base:
		for y in base:
			if tries >= 3 or got.get("kind", "") == "new" or x >= y or not Game.needs_ai(x, y):
				continue
			tries += 1
			var t0 := Time.get_ticks_msec()
			var r: Dictionary = await Game.fuse_ai(x, y)
			var ms := Time.get_ticks_msec() - t0
			print("live fuse %s+%s -> %s (%s) in %d ms" % [x, y, r.get("item", "-"), r.get("reason", r.kind), ms])
			check(r.get("reason", "") != "offline" and ms < 9500, "%s+%s went to the AI and came back within the cap" % [x, y])
			got = r
	check(got.get("kind", "") == "new", "the live AI forged a new word: %s" % got.get("item", "none"))
	m.update_hud()
	await get_tree().create_timer(0.3).timeout
	snap("forge")
	var s := preload("res://scripts/settings.gd").new()
	m.words_btn.get_parent().add_child(s)  # where the Book menu puts it: on top of the HUD
	await get_tree().create_timer(0.6).timeout
	check(s.ai_lbl.text.begins_with("AI connected"), "Settings says: %s" % s.ai_lbl.text)
	snap("settings")
	if saved_proxy != "":
		Ai.cfg["proxy"] = saved_proxy
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://aiproxyshot.json"))
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://tutorial.json"))
	get_tree().quit(1 if fails else 0)
