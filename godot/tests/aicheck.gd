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
	# --- only a truly unknown pair goes to the AI: a known recipe or an owned result never waits for the network
	check(not g.needs_ai("日", "月"), "a pair with a recipe is never sent to the AI")
	g.fuse("日", "月")
	check(g.has("明") and not g.needs_ai("日", "月"), "a pair whose result you own is never sent to the AI either")
	# --- provider migration: old auto/local saves become the shared AI
	var c1 := {"provider": "auto"}
	check(Ai.migrate(c1) and c1.provider == "shared", "an old 'auto' setting moves to shared")
	var c2 := {"provider": "local"}
	check(Ai.migrate(c2) and c2.provider == "shared", "an old 'local' (this PC) setting moves to shared")
	var c3 := {"provider": "custom"}
	check(not Ai.migrate(c3) and c3.provider == "custom", "a custom server setting is kept")
	check(Ai.cfg.provider in ["shared", "custom"], "the live config is shared or custom (%s)" % Ai.cfg.provider)
	# --- accuracy checks on top of the guardrail
	var off := Ai.check(g, "{\"result\":\"电脑\",\"link_type\":\"MEANING\",\"explanation\":\"x\"}", "火", "水", [], 0)
	check(not off.ok and off.reason == "implausible", "an unrelated real word (火+水 -> 电脑) is refused as implausible (%s)" % off.get("reason", "ok"))
	var form := Ai.check(g, "{\"result\":\"明\",\"link_type\":\"MEANING\",\"explanation\":\"x\"}", "日", "月", [], 0)
	check(form.ok and form.link == "FORM", "a real component fusion (日+月 -> 明) passes")
	var hard := ""
	for w in ["水平", "水果", "水分", "汽水", "开水"]:
		if hard == "" and int(g.hsk_level.get(w, 99)) > 1:
			hard = w
	if hard != "":
		var hv := Ai.check(g, "{\"result\":\"%s\",\"link_type\":\"WORD\",\"explanation\":\"x\"}" % hard, "水", "火", [], 1)
		check(not hv.ok and hv.reason == "highhsk", "a word above the player level (%s at HSK 1) is refused" % hard)
	check(Guardrail.plausible(g, "火", "山", "火山", "WORD"), "proven links (WORD) are always plausible")
	# --- the system proxy is read like a browser would
	check(Ai.split_proxy("http://127.0.0.1:10808/") == ["127.0.0.1", 10808], "proxy URL is split into host and port")
	check(Ai.split_proxy("socks5://127.0.0.1:1080") == ["", 0], "a SOCKS proxy is ignored (HTTP proxies only)")
	check(Ai.parse_proxy_server("    ProxyServer    REG_SZ    http=a:1;https=b:2") == "b:2", "the https entry of a per-protocol system proxy is used")
	check(Ai.parse_proxy_server("    ProxyServer    REG_SZ    127.0.0.1:10808") == "127.0.0.1:10808", "a single system proxy is used")
	print("proxy: ", Ai.proxy_host, ":", Ai.proxy_port)
	# --- live backend
	for i in 40:
		if Ai.online or not Ai._probing:
			break
		await get_tree().create_timer(0.25).timeout
	print("backend: ", Ai.label)
	if Ai.online:
		var t0 := Time.get_ticks_msec()
		var live: Dictionary = await g.fuse_ai("木", "水")
		print("  live fusion 木+水 -> ", live.get("item", live.get("reason", "?")), "  (", Time.get_ticks_msec() - t0, " ms, kind ", live.kind, ")")
		check(live.kind in ["new", "route", "known", "fizzle"], "a live fusion through %s returned a valid result" % Ai.provider)
		check(Time.get_ticks_msec() - t0 < 9500, "the live fusion finished within the time cap")
		var t1 := Time.get_ticks_msec()
		var owned: Dictionary = await g.fuse_ai("日", "月")
		check(owned.kind != "fizzle" and Time.get_ticks_msec() - t1 < 100, "with the AI online, an owned pair still resolves at once (%d ms)" % (Time.get_ticks_msec() - t1))
		if live.kind == "new":
			check(g.forge_allowed(live.item), "the live AI word is allowed at the player level")
	else:
		print("note: no AI backend reachable here, live test skipped")
	print("DONE: %d failure(s)" % fails)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://aicheck.json"))
	get_tree().quit(1 if fails else 0)
