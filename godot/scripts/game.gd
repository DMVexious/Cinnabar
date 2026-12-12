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
var cutscene_id := ""  # which cutscene scenes/cutscene.tscn plays
var back_scene := "res://scenes/main.tscn"  # where a cutscene returns to
var lex := {}  # word -> {py, g}
var S: Dictionary  # save state


func _ready() -> void:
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
	return {"v": 2, "discovered": d, "order": starters.size(), "routes": {}, "xp": 0, "level": 1,
		"combo": 0, "lastNew": 0.0, "stats": {"fusions": 0, "splits": 0, "fizzles": 0, "routes": 0},
		"adv": {"chapter": 0, "duels": {}, "incense": 0}}


func new_game() -> void:
	S = fresh()


func load_game() -> void:
	S = fresh()
	if FileAccess.file_exists(save_path):
		var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(save_path))
		if d is Dictionary and d.has("discovered"):
			S = d
			for k in fresh().adv:  # saves from before duels existed
				if not S.adv.has(k):
					S.adv[k] = fresh().adv[k]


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


func gloss(w: String) -> String:
	return lex.get(w, {}).get("g", "")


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


func _reward_new(item: String, type: String, half := false) -> Dictionary:
	var combo := _bump_combo()
	var tier := rarity_index(item)
	var xp: int = RARITY_XP[tier] + (6 if type == "MEANING" or type == "SOUND" else 0)
	if half:
		xp = ceili(xp / 2.0)
	xp = int(roundf(xp * (1.0 + (combo - 1) * 0.25)))
	return {"combo": combo, "tier": tier, "xp": xp, "levelUp": _add_xp(xp)}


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
	var xp := 4 + rarity_index(o.r) * 3
	var res := {"kind": "route", "a": a, "b": b, "item": o.r, "type": o.type, "xp": xp,
		"levelUp": _add_xp(xp), "paths": 1 + S.routes[o.r].size(), "why": describe_why(a, b, o.r, o.type)}
	res.merge(extra)
	save()
	return res


# ---------- core actions ----------
## Fuse a + b. Results: new / route / known / fizzle.
func fuse(a: String, b: String) -> Dictionary:
	S.stats.fusions += 1
	var k := key(a, b)
	var options: Array = []
	for pr in recipes.get(k, []):
		if forge_allowed(pr[0]):
			options.append({"r": pr[0], "type": TYPE_FROM_CODE[pr[1]]})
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
			return {"kind": "fizzle", "a": a, "b": b, "reason": "inert"}
		save()
		return {"kind": "known", "a": a, "b": b, "item": options[0].r, "type": options[0].type,
			"secrets": total, "found": total}
	var why := describe_why(a, b, pick.r, pick.type)
	_record(pick.r, [a, b], pick.type, {"why": why})
	var res := {"kind": "new", "a": a, "b": b, "item": pick.r, "type": pick.type, "why": why}
	res.merge(_reward_new(pick.r, pick.type))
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
