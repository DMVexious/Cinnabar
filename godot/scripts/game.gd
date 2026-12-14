extends Node
## Autoload "Game": data, save state and the fuse/split rules. Port of js/engine.js (offline recipes only).
## Data comes from godot/data/*.json, written by tools/export_godot_data.cjs from the web game's data/*.js.
## shortcut: no AI forging, no quests, no story gating (mustShow) yet; add them when the story layer is ported.

const TYPE_FROM_CODE := {"F": "FORM", "W": "WORD", "M": "MEANING"}
const RARITY_XP := [10, 18, 30, 50, 80]
const RARITIES := ["common", "uncommon", "rare", "epic", "legendary"]
const COMBO_WINDOW_MS := 25000.0

const CREATURES := ["stonebeast", "firedragon", "scribe", "cloudlion", "fox", "frostbeast", "riverdragon"]
const PEOPLE := ["afu", "zhou", "smith", "forgemaster", "scholar", "teacher", "apprentice", "boatman", "child", "farmer", "grandma", "guard", "hermit",
	"keeper", "madam", "merchant", "monk", "oldmonk", "pageboy", "pilgrim", "shepherd", "taoist", "tourist", "traveler", "vendor", "bull",
	"hero1", "hero2", "hero3", "hero4", "hero5", "hero6"]

var save_path := "user://save.json"
var recipes: Dictionary
var splits: Dictionary
var hsk_level: Dictionary
var freq_rank: Dictionary
var etymology: Dictionary
var curated_notes: Dictionary
var starters: Array
var chapters: Array
var root_set := {}
var cast: Dictionary
var scenes_data: Dictionary
var puzzles: Array
var examples: Array
var quests: Dictionary
var npcs: Array
var cutscene_id := ""  # which cutscene scenes/cutscene.tscn plays
var back_scene := "res://scenes/main.tscn"  # where a cutscene returns to
var lex := {}  # word -> {py, g}
var S: Dictionary  # save state


## F11 toggles fullscreen. The game keeps its 16:9 frame and letterboxes any other window shape.
func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed and not e.echo and e.keycode == KEY_F11:
		var full := DisplayServer.window_get_mode() == DisplayServer.WINDOW_MODE_FULLSCREEN
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED if full else DisplayServer.WINDOW_MODE_FULLSCREEN)


func _ready() -> void:
	get_tree().root.theme = Ink.make_theme()  # popups, dialogs, tooltips and any screen without its own theme
	load_data()
	load_game()


func _json(name: String) -> Variant:
	return JSON.parse_string(FileAccess.get_file_as_string("res://data/%s.json" % name))


func load_data() -> void:
	recipes = _json("recipes")
	splits = _json("splits")
	hsk_level = _json("hsk_level")
	freq_rank = _json("freq_rank")
	etymology = _json("etymology")
	curated_notes = _json("curated_notes")
	starters = _json("starters")
	chapters = _json("chapters")
	cast = _json("cast")
	scenes_data = _json("scenes")
	puzzles = _json("puzzles")
	examples = _json("examples")
	quests = _json("quests")
	npcs = _json("npcs")
	for c in chapters:
		for r in c.get("roots", []):
			root_set[r] = true
	for line in FileAccess.get_file_as_string("res://data/lexicon.tsv").split("\n"):
		var p := line.split("\t")
		if p.size() >= 3 and p[0] != "":
			lex[p[0]] = {"py": p[1], "g": p[2]}
	var fix: Dictionary = _json("pinyin_fix")  # common characters: most common reading first
	for ch in fix:
		lex[ch] = {"py": fix[ch].get("py", ""), "g": fix[ch].get("g", "")}


# ---------- duels ----------
## Practice mode (Bestiary): every move is owned and the duel tops up its word list, so any creature can be fought.
var demo := false
var duel_id := ""


## Move unlocks: start (everyone), level (player level), beat (defeat that creature once).
func owned(move_id: String) -> bool:
	var u: Dictionary = DuelData.MOVES[move_id].unlock
	return demo or u.has("start") or (u.has("level") and int(S.level) >= u.level) \
		or (u.has("beat") and int(S.adv.duels.get(u.beat, 0)) > 0)


func owned_moves() -> Array:
	return DuelData.MOVE_ORDER.filter(func(m): return owned(m))


# ---------- art ----------
func _tex(path: String) -> Texture2D:
	return load(path) if ResourceLoader.exists(path) else null


func scene_bg(id: String) -> Texture2D:
	return _tex("res://art/scenes/%s.webp" % id)


## Creature or person art for a cast id ("you" is the first hero). Null if there is none yet.
func portrait(id: String) -> Texture2D:
	if id == "you":
		id = "hero1"
	var c: Dictionary = cast.get(id, {})
	var tries: Array = []
	if c.has("creature"):
		tries.append("res://art/creatures/%s.webp" % c.creature)
	if c.get("look") is Dictionary:
		tries.append("res://art/people/%s.webp" % c.look.sprite)
	tries.append_array(["res://art/people/%s.webp" % id, "res://art/creatures/%s.webp" % id])
	for p in tries:
		var t := _tex(p)
		if t:
			return t
	return null


func display_name(id: String) -> String:
	return "You" if id == "you" else str(cast.get(id, {}).get("en", id))


# ---------- state ----------
func fresh() -> Dictionary:
	var d := {}
	for i in starters.size():
		d[starters[i]] = {"from": null, "type": "START", "t": i}
	return {"v": 2, "discovered": d, "order": starters.size(), "routes": {}, "aiCache": {}, "xp": 0, "level": 1,
		"combo": 0, "lastNew": 0.0, "stats": {"fusions": 0, "splits": 0, "fizzles": 0, "routes": 0, "aiCalls": 0, "aiAccepted": 0, "aiRejected": 0},
		"adv": {"chapter": 0, "duels": {}, "incense": 0, "quests": {}, "gates": {}, "met": {}, "loc": "village", "credits": 1},
		"quest": {"i": -1, "moves": 0, "stars": {}, "wait": false}, "streak": {"last": "", "count": 0, "best": 0}}


func new_game() -> void:
	S = fresh()
	next_quest(false)


func load_game() -> void:
	S = fresh()
	if FileAccess.file_exists(save_path):
		var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(save_path))
		if d is Dictionary and d.has("discovered"):
			S = d
			var f := fresh()
			for k in f.adv:  # saves from before duels existed
				if not S.adv.has(k):
					S.adv[k] = f.adv[k]
			for k in ["quest", "streak", "aiCache"]:
				if not S.has(k):
					S[k] = f[k]
			for k in f.stats:
				if not S.stats.has(k):
					S.stats[k] = f.stats[k]
	if int(S.quest.i) < 0 and not S.quest.wait:
		next_quest(false)


func save() -> void:
	var f := FileAccess.open(save_path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(S))


# ---------- helpers ----------
## shortcut: GDScript sorts by code point, JS by UTF-16 unit; they differ only for private-use vs astral chars.
func key(a: String, b: String) -> String:
	var arr := [a, b]
	arr.sort()
	return "|".join(arr)


func has(w: String) -> bool:
	return S.discovered.has(w)


func item_order() -> Array:
	var ks: Array = S.discovered.keys()
	ks.sort_custom(func(x, y): return S.discovered[x].t < S.discovered[y].t)
	return ks


func rarity_index(w: String) -> int:
	if starters.has(w) or root_set.has(w):
		return 0
	var h: Variant = hsk_level.get(w)
	var f: Variant = freq_rank.get(w)
	var by_hsk := 4 if h == null else (0 if h <= 2 else (1 if h <= 4 else (2 if h <= 6 else 3)))
	var by_freq := 4 if f == null else (0 if f < 2000 else (1 if f < 6000 else (2 if f < 15000 else 3)))
	return mini(by_hsk, by_freq)


func xp_need(lv: int) -> int:
	return 60 + lv * 40


## HSK level of the current chapter; once the story is finished nothing is hidden.
func level_cap() -> int:
	var ch: int = S.adv.chapter
	if ch > chapters.size():
		return 9
	return int(chapters[maxi(1, ch) - 1].hsk)


## The forge reaches one HSK level beyond your own.
func forge_cap() -> int:
	return 9 if level_cap() >= 9 else level_cap() + 1


func forge_allowed(w: String) -> bool:
	return forge_cap() >= 9 or w.length() == 1 or (hsk_level.has(w) and hsk_level[w] <= forge_cap())


# ---------- quests: an HSK curriculum ----------
## "Forge this word" quests sorted by HSK level, then by frequency. A level only opens when the story reaches its chapter.
var _curric: Array = []


func curriculum() -> Array:
	if _curric.is_empty():
		for p in puzzles:
			_curric.append({"t": p.t, "par": int(p.par), "h": int(hsk_level.get(p.t, 9)), "f": int(freq_rank.get(p.t, 1000000000))})
		_curric.sort_custom(func(a, b): return a.h < b.h or (a.h == b.h and a.f < b.f))
	return _curric


## Pick the next quest at or after `from` (wrapping). Locked levels are waited for, not skipped. i = -1 waits for a chapter, -2 = all done.
func next_quest(_announce := true, from := -999) -> void:
	var start: int = int(S.quest.i) + 1 if from == -999 else from
	var c := curriculum()
	var cap := level_cap()
	var n := c.size()
	var any_left := false
	for k in n:
		var j := (maxi(0, start) + k) % n
		if has(c[j].t):
			continue
		any_left = true
		if c[j].h <= cap:
			S.quest.i = j
			S.quest.moves = 0
			S.quest.wait = false
			return
	S.quest.i = -1 if any_left else -2
	S.quest.wait = any_left
	S.quest.moves = 0


func current_quest() -> Variant:
	if int(S.quest.i) < 0:
		return null
	var p: Dictionary = curriculum()[int(S.quest.i)]
	return {"target": p.t, "par": p.par, "moves": int(S.quest.moves), "hsk": mini(p.h, 7)}


func count_move() -> void:
	if int(S.quest.i) >= 0:
		S.quest.moves += 1


func _day_key(unix: float) -> String:
	var d := Time.get_date_dict_from_unix_time(int(unix))
	return "%04d-%02d-%02d" % [d.year, d.month, d.day]


func _touch_streak() -> Dictionary:
	var now := Time.get_unix_time_from_system()
	var today := _day_key(now)
	var st: Dictionary = S.streak
	if st.last == today:
		return {"count": int(st.count), "first": false}
	st.count = int(st.count) + 1 if st.last == _day_key(now - 86400.0) else 1
	st.last = today
	st.best = maxi(int(st.best), int(st.count))
	return {"count": int(st.count), "first": true}


## Call after an item is gained. Returns the finished-quest summary or null.
func check_quest(item: String) -> Variant:
	var q: Variant = current_quest()
	if q == null or q.target != item:
		return null
	var stars := 3 if q.moves <= q.par else (2 if q.moves <= ceili(q.par * 1.6) + 1 else 1)
	S.quest.stars[item] = maxi(int(S.quest.stars.get(item, 0)), stars)
	var bonus: int = 30 + q.par * 15 + stars * 10
	var day := _touch_streak()
	var daily: int = 20 + mini(day.count, 10) * 5 if day.first else 0
	var up := _add_xp(bonus + daily)
	var done := {"target": item, "stars": stars, "bonus": bonus, "daily": daily, "streak": day.count, "levelUp": up, "moves": q.moves, "par": q.par}
	next_quest(false)
	return done


func skip_quest() -> void:
	next_quest(true)
	save()


## Words of exactly this HSK level you have gained by play (not the starters or story roots).
func hsk_owned(level: int) -> int:
	var n := 0
	for w in S.discovered:
		var t: String = S.discovered[w].type
		if t != "START" and t != "ROOT" and int(hsk_level.get(w, -1)) == level:
			n += 1
	return n


func award_xp(n: int) -> bool:
	var up := _add_xp(n)
	save()
	return up


## A word given by a character (the Buddha, a teacher, a quest) rather than forged.
func grant(word: String, giver: String, why: String) -> Dictionary:
	if not lex.has(word):
		return {"kind": "invalid", "item": word}
	if has(word):
		return {"kind": "known", "item": word}
	_record(word, null, "GIFT", {"giver": giver, "why": why})
	var res := {"kind": "new", "item": word, "type": "GIFT", "a": giver, "b": "赐", "why": why}
	res.merge(_reward_new(word, "GIFT"))
	save()
	return res


## Root components handed out by the story (no XP: they are building blocks, not discoveries).
func grant_roots(list: Variant, giver: String, chapter: int) -> Array:  # a string of characters or an array
	var added: Array = []
	for c in list:
		if lex.has(c) and not has(c):
			_record(c, null, "ROOT", {"giver": giver, "chapter": chapter, "why": "A root (字根) from %s, chapter %d." % [giver, chapter]})
			added.append(c)
	save()
	return added


## CC-CEDICT writes cross-references as traditional|simplified (自個兒|自个儿); the game font is Simplified only,
## so keep the simplified half (the traditional one drew as empty boxes).
var _trad_ref := RegEx.create_from_string("[^\\s|,;()\\[]+\\|([^\\s|,;()\\[]+)")


func gloss(w: String) -> String:
	var g: String = lex.get(w, {}).get("g", "")
	return _trad_ref.sub(g, "$1", true) if g.contains("|") else g


func pinyin(w: String) -> String:
	return lex.get(w, {}).get("py", "")


func _add_xp(n: int) -> bool:
	S.xp += n
	var up := false
	while S.xp >= xp_need(int(S.level)):
		S.xp -= xp_need(int(S.level))
		S.level += 1
		up = true
	return up


func _bump_combo() -> int:
	var now := Time.get_unix_time_from_system() * 1000.0
	S.combo = mini(int(S.combo) + 1, 9) if now - float(S.lastNew) < COMBO_WINDOW_MS else 1
	S.lastNew = now
	return int(S.combo)


## 0..1 of the combo window left, and the current combo (0 when it ran out).
func combo_state() -> Dictionary:
	var left := COMBO_WINDOW_MS - (Time.get_unix_time_from_system() * 1000.0 - float(S.lastNew))
	return {"combo": int(S.combo) if left > 0 else 0, "frac": maxf(0.0, left / COMBO_WINDOW_MS)}


func _record(item: String, from: Variant, type: String, extra := {}) -> void:
	var d := {"from": from, "type": type, "t": int(S.order)}
	d.merge(extra)
	S.discovered[item] = d
	S.order += 1


func _reward_new(item: String, type: String, half := false, ai := false) -> Dictionary:
	var combo := _bump_combo()
	var tier := rarity_index(item)
	var xp: int = RARITY_XP[tier] + (6 if type == "MEANING" or type == "SOUND" else 0) + (8 if ai else 0)
	if half:
		xp = ceili(xp / 2.0)
	xp = int(roundf(xp * (1.0 + (combo - 1) * 0.25)))
	var up := _add_xp(xp)
	return {"combo": combo, "tier": tier, "xp": xp, "levelUp": up, "quest": check_quest(item)}


func describe_why(a: String, b: String, r: String, type: String) -> String:
	var note: String = curated_notes.get("%s>%s" % [key(a, b), r], "")
	if note != "":
		return note
	if type == "FORM":
		return etymology.get(r, "%s is written by joining %s and %s." % [r, a, b])
	if type == "WORD":
		return "%s + %s spell the word %s: “%s”." % [a, b, r, gloss(r)]
	return "%s and %s combine into %s." % [a, b, r]


func _route_known(r: String, k: String) -> bool:
	var d: Dictionary = S.discovered.get(r, {})
	var from: Variant = d.get("from")
	if from is Array and from.size() == 2 and key(from[0], from[1]) == k:
		return true
	for p in S.routes.get(r, []):
		if key(p[0], p[1]) == k:
			return true
	return false


## A known item reached through a new pair: smaller reward, but it adds an edge to the graph.
func _new_route(a: String, b: String, o: Dictionary, extra := {}) -> Dictionary:
	if not S.routes.has(o.r):
		S.routes[o.r] = []
	S.routes[o.r].append([a, b, o.type])
	S.stats.routes += 1
	var xp := 4 + rarity_index(o.r) * 3 + (4 if o.get("ai", false) else 0)
	var up := _add_xp(xp)
	var res := {"kind": "route", "a": a, "b": b, "item": o.r, "type": o.type, "xp": xp,
		"levelUp": up, "quest": check_quest(o.r), "paths": 1 + S.routes[o.r].size(), "why": describe_why(a, b, o.r, o.type)}
	res.merge(extra)
	save()
	return res


# ---------- core actions ----------
var ai_online := false  # set by the Ai autoload


func _ai() -> Node:
	var ml := Engine.get_main_loop()
	return ml.root.get_node_or_null("Ai") if ml is SceneTree else null


## Everything this pair can make right now: offline recipes first, then answers the AI gave before.
func _options(k: String) -> Array:
	var options: Array = []
	for pr in recipes.get(k, []):
		if forge_allowed(pr[0]):
			options.append({"r": pr[0], "type": TYPE_FROM_CODE[pr[1]]})
	for x in S.aiCache.get(k, []):
		if x.has("r") and forge_allowed(x.r):
			options.append({"r": x.r, "type": x.type, "why": x.get("why", ""), "ai": true})
	return options


## True only for a truly unknown pair: no recipe and no AI answer on record (as the web engine). A pair whose
## results you already own resolves at once from the offline data and never waits for the network.
func needs_ai(a: String, b: String) -> bool:
	var k := key(a, b)
	if not _options(k).is_empty():
		return false
	for x in S.aiCache.get(k, []):
		if x.get("inert", false):
			return false
	return true


## Like fuse, but asks the AI first when the pair has no recipe on record (async: may take a few seconds).
func fuse_ai(a: String, b: String) -> Dictionary:
	var ai := _ai()
	if ai != null and ai.online and needs_ai(a, b):
		var k := key(a, b)
		var options := _options(k)
		var exclude: Array = options.map(func(o): return o.r)
		var entry := {}
		if options.is_empty() and not S.aiCache.has(k) and ai.provider == "shared":  # someone may already have settled this pair
			var lock: Dictionary = await ai.lock_get(k)
			if not lock.is_empty() and lex.has(lock.r) and forge_allowed(lock.r):
				entry = {"r": lock.r, "type": lock.get("type", "MEANING"), "why": lock.get("why", "")}
				S.aiCache[k] = [entry]
		if entry.is_empty():
			S.stats.aiCalls += 1
			var res: Dictionary = await ai.fuse(self, a, b, exclude, forge_cap())
			if res.ok and forge_allowed(res.result):
				S.stats.aiAccepted += 1
				entry = {"r": res.result, "type": res.link, "why": res.why}
				if not S.aiCache.has(k):
					S.aiCache[k] = []
				S.aiCache[k].append(entry)
				ai.lock_put(k, entry)
			else:
				S.stats.aiRejected += 1
				var reason: String = res.get("reason", "none")
				if res.ok:
					reason = "highhsk"
				if not (reason in ["timeout", "network", "offline", "highhsk"]):
					if not S.aiCache.has(k):
						S.aiCache[k] = []
					S.aiCache[k].append({"inert": true, "reason": reason})
	return fuse(a, b)


## Fuse a + b with offline recipes and cached AI answers. Results: new / route / known / fizzle.
func fuse(a: String, b: String) -> Dictionary:
	S.stats.fusions += 1
	count_move()
	var k := key(a, b)
	var options := _options(k)
	var pick: Variant = null
	for o in options:
		if not has(o.r):
			pick = o
			break
	var total := options.size()
	# Every result of this pair is owned, but maybe not via THIS pair: that's a new path.
	if pick == null:
		for o in options:
			if not _route_known(o.r, k):
				return _new_route(a, b, o, {"secrets": total, "found": total})
		if options.is_empty():
			S.stats.fizzles += 1
			var too_high: Array = []
			for pr in recipes.get(k, []):
				if hsk_level.has(pr[0]) and hsk_level[pr[0]] > forge_cap():
					too_high.append(hsk_level[pr[0]])
			save()
			if too_high.size() > 0:
				return {"kind": "fizzle", "a": a, "b": b, "reason": "highhsk", "level": too_high.min(), "cap": forge_cap()}
			for x in S.aiCache.get(k, []):
				if x.get("inert", false):
					return {"kind": "fizzle", "a": a, "b": b, "reason": x.get("reason", "inert")}
			return {"kind": "fizzle", "a": a, "b": b, "reason": "none" if ai_online else "offline"}
		save()
		return {"kind": "known", "a": a, "b": b, "item": options[0].r, "type": options[0].type,
			"secrets": total, "found": total}
	var is_ai: bool = pick.get("ai", false)
	var why: String = pick.why if is_ai and pick.get("why", "") != "" else describe_why(a, b, pick.r, pick.type)
	_record(pick.r, [a, b], pick.type, {"why": why, "ai": is_ai})
	var res := {"kind": "new", "a": a, "b": b, "item": pick.r, "type": pick.type, "why": why, "ai": is_ai}
	res.merge(_reward_new(pick.r, pick.type, false, is_ai))
	var seen := {}
	for o in options:
		seen[o.r] = true
	res.secrets = seen.size()
	res.found = seen.keys().filter(func(x): return has(x)).size()
	save()
	return res


## Split an item into its components.
func split(item: String) -> Dictionary:
	var parts: Variant = splits.get(item)
	if parts == null and item.length() > 1:
		parts = []
		for i in item.length():
			parts.append(item[i])
	if parts == null:
		return {"kind": "unsplittable", "item": item}
	S.stats.splits += 1
	count_move()
	var results: Array = []
	for p in parts:
		if has(p):
			results.append({"item": p, "isNew": false})
		else:
			_record(p, [item], "SPLIT", {"why": "%s is a building block of %s." % [p, item]})
			var r := {"item": p, "isNew": true}
			r.merge(_reward_new(p, "SPLIT", true))
			results.append(r)
	save()
	return {"kind": "split", "item": item, "parts": results}


# ---------- flashcards: Leitner boxes over everything you've discovered (port of js/engine.js) ----------
const BOX_MS := [60000.0, 600000.0, 86400000.0, 259200000.0, 604800000.0, 1814400000.0]


func now_ms() -> float:
	return Time.get_unix_time_from_system() * 1000.0


func _cards() -> Dictionary:
	if not S.has("cards"):
		S.cards = {}
	return S.cards


## Words in the deck. `filter` is a Callable(word) -> bool. Returns {due, fresh, total, learned}.
func card_queue(filter := Callable()) -> Dictionary:
	var cards := _cards()
	var now := now_ms()
	var list: Array = []
	for w in S.discovered:
		if filter.is_valid() and not filter.call(w):
			continue
		if S.discovered[w].get("type", "") == "ROOT" and not hsk_level.has(w):  # root parts that are not HSK words stay out
			continue
		list.append(w)
	var due: Array = list.filter(func(w): return cards.has(w) and float(cards[w].due) <= now)
	due.sort_custom(func(a, b): return float(cards[a].due) < float(cards[b].due))
	var fresh: Array = list.filter(func(w): return not cards.has(w))
	fresh.sort_custom(func(a, b): return int(S.discovered[a].get("t", 0)) < int(S.discovered[b].get("t", 0)))
	var learned := 0
	for w in list:
		if cards.has(w) and int(cards[w].box) >= 3:
			learned += 1
	return {"due": due, "fresh": fresh, "total": list.size(), "learned": learned}


func card_of(w: String) -> Variant:
	return _cards().get(w)


## grade: 0 again, 1 hard, 2 good, 3 easy. Returns the card with xp and levelUp.
func review(w: String, grade: int) -> Dictionary:
	var cards := _cards()
	var was_due: bool = not cards.has(w) or float(cards[w].due) <= now_ms()
	var c: Dictionary = cards.get(w, {"box": 0, "due": 0.0, "right": 0, "wrong": 0})
	c.box = 0 if grade == 0 else (maxi(1, int(c.box)) if grade == 1 else mini(5, int(c.box) + grade - 1))
	c.due = now_ms() + BOX_MS[c.box] * (0.5 if grade == 1 else 1.0)
	if grade > 0:
		c.right = int(c.right) + 1
	else:
		c.wrong = int(c.wrong) + 1
	cards[w] = c
	S.stats["reviews"] = int(S.stats.get("reviews", 0)) + 1
	var xp: int = [1, 2, 4, 5][grade] if was_due else 0
	var levelup := award_xp(xp) if xp > 0 else false
	save()
	return c.merged({"xp": xp, "levelUp": levelup})


## Dictionary words whose English gloss contains the keyword, most common first (port of Lexicon.byMeaning).
func by_meaning(q: String, n := 12) -> Array:
	var key := q.strip_edges().to_lower()
	var hits: Array = []
	if key == "":
		return hits
	var re := RegEx.create_from_string("\\b" + key + "\\b")  # the English word anywhere in the gloss
	for w in lex:
		var gloss := String(lex[w].get("g", "")).to_lower()
		if gloss.contains(key) and re.search(gloss) != null:
			hits.append(w)
	hits.sort_custom(func(x, y): return int(freq_rank.get(x, 1000000000)) < int(freq_rank.get(y, 1000000000)))
	return hits.slice(0, n)


# ---------- daily challenge and review boss (js/daily.js) ----------
var duel_words: Array = []  # a fight built from these words (the review boss); empty = the usual quiz for the level
var duel_mode := ""  # "daily" or "review" while that fight is on: its reward is paid when it is won
var last_reward := ""  # shown on the forge after a fight


func day_key() -> String:
	return _day_key(Time.get_unix_time_from_system())


func daily_done() -> bool:
	return str(S.adv.get("daily", "")) == day_key()


## The words you got wrong on flashcards and have not mastered: the review boss is built from them (most missed first).
func missed_words() -> Array:
	var out: Array = []
	for w in S.discovered:
		var c: Variant = card_of(w)
		if c and int(c.wrong) > 0 and int(c.box) <= 2:
			out.append(w)
	out.sort_custom(func(a, b): return int(card_of(a).wrong) > int(card_of(b).wrong))
	return out.slice(0, 12)


## Pays the reward for a won daily or review fight, once a day each, then clears the fight.
func pay_duel_reward() -> void:
	if duel_mode == "daily" and not daily_done():
		var day := _touch_streak()
		S.adv["daily"] = day_key()
		S.adv["incense"] = int(S.adv.get("incense", 0)) + 2
		var up := _add_xp(60 + mini(int(day.count), 10) * 5)
		last_reward = "🔥 Daily challenge won · day %d in a row · +2 香" % int(day.count) + (" · LEVEL UP" if up else "")
	elif duel_mode == "review" and str(S.adv.get("review", "")) != day_key():
		S.adv["review"] = day_key()
		_add_xp(40)
		last_reward = "✓ Review boss beaten · +40 XP"
	save()
	duel_mode = ""
	duel_words = []
