extends Node
## AI forging: godot --headless --path godot res://tests/aicheck.tscn
## Guardrail unit checks (no network) plus, when a backend is reachable, a real fusion through Game.fuse_ai.

var fails := 0


func check(cond: bool, msg: String) -> void:
	print(("ok   " if cond else "FAIL ") + msg)
	if not cond:
		fails += 1


func _ready() -> void:
	Game.save_path = "user://aicheck.json"
	Game.new_game()
	var g := Game
	# --- guardrail: no network
	var v := Guardrail.validate(g, "```json\n{\"result\":\"汽水\",\"link_type\":\"MEANING\",\"explanation\":\"Steam from fire and water.\"}\n```", "火", "水")
	check(v.ok and v.result == "汽水" and v.link in ["WORD", "MEANING"], "accepts a real word wrapped in a code fence (%s)" % v.get("link", ""))
	check(Guardrail.validate(g, "{\"result\":\"none\"}", "火", "水").reason == "none", "a 'none' answer is a no-result")
	check(Guardrail.validate(g, "{\"result\":\"fire\",\"link_type\":\"WORD\",\"explanation\":\"x\"}", "火", "水").reason == "non_cjk", "rejects non-Chinese")
	check(Guardrail.validate(g, "{\"result\":\"火\",\"link_type\":\"WORD\",\"explanation\":\"x\"}", "火", "水").reason == "echo", "rejects an echo of an input")
	check(Guardrail.validate(g, "{\"result\":\"龘龘\",\"link_type\":\"WORD\",\"explanation\":\"x\"}", "火", "水").reason == "not_a_word", "rejects a word that is not in the dictionary")
	check(Guardrail.validate(g, "{\"result\":\"汽水\",\"link_type\":\"WORD\",\"explanation\":\"x\"}", "火", "水", ["汽水"]).reason == "duplicate", "rejects a duplicate of a known result")
	check(Guardrail.validate(g, "not json at all", "火", "水").reason == "malformed", "rejects non-JSON")
	check(Guardrail.verify_link(g, "日", "月", "明", "MEANING") == "FORM", "日+月 -> 明 is relabelled FORM")
	check(Guardrail.verify_link(g, "火", "山", "火山", "MEANING") == "WORD", "火+山 -> 火山 is relabelled WORD")
	# --- offline cache path: an AI answer already on record is used without a network call
	g.S.aiCache[g.key("人", "月")] = [{"r": "汽", "type": "MEANING", "why": "Steam from fire and water."}]
	var r: Dictionary = await g.fuse_ai("人", "月")
	check(r.kind == "new" and r.item == "汽" and r.ai, "a cached AI answer forges 汽 and is flagged AI (%s)" % r.kind)
	check(g.S.discovered.has("汽") and g.S.discovered["汽"].get("ai", false), "the item remembers it was AI-made")
	# --- inert pairs are remembered and fizzle without asking again
	g.S.aiCache[g.key("山", "心")] = [{"inert": true, "reason": "none"}]
	check(not g.needs_ai("山", "心"), "an inert pair is not sent to the AI again")
	# --- live backend
	for i in 40:
		if Ai.online or not Ai._probing:
			break
		await get_tree().create_timer(0.25).timeout
	print("backend: ", Ai.label)
	for i in 600:  # a cold local model can take a while to load
		if not Ai.online or Ai.provider != "local" or Ai.warmed:
			break
		await get_tree().create_timer(0.25).timeout
	if Ai.online:
		var t0 := Time.get_ticks_msec()
		var live: Dictionary = await g.fuse_ai("木", "水")
		print("  live fusion 木+水 -> ", live.get("item", live.get("reason", "?")), "  (", Time.get_ticks_msec() - t0, " ms, kind ", live.kind, ")")
		check(live.kind in ["new", "route", "known", "fizzle"], "a live fusion through %s returned a valid result" % Ai.provider)
	else:
		print("note: no AI backend reachable here, live test skipped")
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://aicheck.json"))
	get_tree().quit(1 if fails else 0)
