extends SceneTree
## Asset check: godot --headless --path godot --script res://tests/assetcheck.gd
## Every cutscene background, every character shown in a cutscene and every creature must have art.

func _init() -> void:
	var g: Node = load("res://scripts/game.gd").new()
	g.load_data()
	var missing: Array = []
	var bgs := {}
	var shown := {}
	for id in g.scenes_data:
		var sc: Dictionary = g.scenes_data[id]
		bgs[sc.get("bg", "")] = true
		for b in sc.get("beats", []):
			if b.has("bg"):
				bgs[b.bg] = true
			for k in b.get("show", {}):
				shown[k] = true
			if b.has("who"):
				shown[b.who] = true
	for bg in bgs:
		if g.scene_bg(bg) == null:
			missing.append("scene bg: " + bg)
	for who in shown:
		if g.portrait(who) == null:
			missing.append("portrait: " + who)
	for c in g.CREATURES:
		if g._tex("res://art/creatures/%s.webp" % c) == null:
			missing.append("creature: " + c)
	for p in g.PEOPLE:
		if g._tex("res://art/people/%s.webp" % p) == null:
			missing.append("person: " + p)
	for p in ["idle", "attack", "cast", "hurt"]:
		if g._tex("res://art/fighters/hero1_%s.webp" % p) == null:
			missing.append("hero pose: " + p)
	for v in ["inksplat", "flame", "water", "iceshard", "petals", "coins", "rock", "slash", "ring", "speed"]:
		if g._tex("res://art/vfx/%s.webp" % v) == null:
			missing.append("vfx: " + v)
	for m in DuelData.MOVE_ORDER:
		if g._tex("res://art/icons/%s.webp" % m) == null:
			missing.append("move icon: " + m)
	for c in DuelData.ORDER:
		for suffix in ["", "_idle2", "_attack"]:
			if g._tex("res://art/creatures/%s%s.webp" % [c, suffix]) == null:
				missing.append("duel creature art: %s%s" % [c, suffix])
		if g.scene_bg(DuelData.BOSSES[c].bg) == null:
			missing.append("duel arena: " + DuelData.BOSSES[c].bg)
	for n in g.npcs:
		if g._tex("res://art/npcs/%s.webp" % n.id) == null:
			missing.append("npc art: " + n.id)
	for w in ["walk1", "walk2"]:
		if g._tex("res://art/fighters/hero1_%s.webp" % w) == null:
			missing.append("hero " + w)
	if g._tex("res://art/maps/world.webp") == null:
		missing.append("world map")
	for loc in Story.LOCATIONS:
		if g.scene_bg(Story.LOCATIONS[loc].bg) == null:
			missing.append("stage background: " + loc)
	for gname in ["grass", "path", "stone", "water", "bridge", "rock", "field", "flower", "sand", "ash", "temple", "lava", "moss", "snow"]:
		if g._tex("res://art/ground/%s.webp" % gname) == null:
			missing.append("ground texture: " + gname)
	for b in ["temple", "school", "home_a", "home_b", "grandma", "hut", "smithy", "academyhall", "pavilion", "gardenhouse", "opera", "snowshrine", "grandforge", "shop_store", "shop_tea", "shop_food", "shop_goods", "city_a", "city_b", "city_c"]:
		if g._tex("res://art/buildings/%s.webp" % b) == null:
			missing.append("building: " + b)
	for pr in ["tree_a", "tree_b", "pine_a", "pine_b", "rock_a", "rock_b", "rock_c", "bamboo_a", "bamboo_b", "lantern", "well", "bigtree", "volcano", "stall_a", "stall_b", "stall_c", "gate", "arch", "mushroom"]:
		if g._tex("res://art/props/%s.webp" % pr) == null:
			missing.append("prop: " + pr)
	print("backgrounds %d, speakers/shown %d" % [bgs.size(), shown.size()])
	for m in missing:
		print("MISSING ", m)
	print("DONE: %d missing" % missing.size())
	quit(1 if missing.size() else 0)
