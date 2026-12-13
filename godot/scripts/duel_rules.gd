class_name DuelRules
extends RefCounted
## What each creature does when you hit it (react), what a wrong answer costs, and its per-turn behaviour.
## Pure logic, port of the `rules` hooks in js/fighters.js. `host` is the Game autoload (or a test stand-in) and must provide
## S.adv.incense, owned_moves() and save(). Numbers are the game's balance: change them only on purpose.

var id: String
var st := {}
var host


func _init(creature_id: String, game) -> void:
	id = creature_id
	host = game
	match id:
		"stonebeast": st = {"armor": 3, "weak": 0}
		"firedragon": st = {"heat": 0, "breath": 0}
		"scribe": st = {"erased": [], "phase": 1}
		"cloudlion": st = {"anger": 0}
		"fox": st = {"hidden": 0, "lure": 0}
		"riverdragon": st = {"tide": 0}
		"frostbeast": st = {"armor": 3}
		"bull": st = {"rage": 0, "shield": 0, "puffed": 0}
		"madam": st = {"taste": "poem"}


static func _r(delta: int, zh: String, en: String, mood := "n", extra := {}) -> Dictionary:
	var d := {"delta": delta, "line": [zh, en], "mood": mood}
	d.merge(extra)
	return d


## Called at the start of each question. Returns the seconds allowed (0 = no limit).
func turn() -> int:
	match id:
		"firedragon":
			st.heat = mini(3, st.heat + 1)
			st.breath = 1 if st.heat >= 3 else 0
			return 9 if st.breath else 0
		"fox":
			st.hidden = 0 if st.lure else (1 if randf() < 0.5 else 0)
			st.lure = 0
		"riverdragon":
			st.tide = mini(3, st.tide + 1)
		"madam":
			st.taste = ["poem", "dance", "gift"].pick_random()
		"teacher":
			return 10
	return 0


## m is a move dict from DuelData.MOVES. Returns {delta, line, mood, crit?, sfx?}. delta = progress against the creature.
func react(m: Dictionary, fast := false) -> Dictionary:
	var tag: String = m.tag
	var big: bool = m.get("dmg", 0) >= 3
	var anim: String = m.anim
	var kind: String = m.get("kind", "")
	match id:
		"stonebeast":
			if anim == "ink":
				st.weak = 1
				return _r(0, "墨渗进了石缝里。", "Ink seeps into the cracks. Something glows.", "a", {"sfx": "clink"})
			if tag == "strike":
				if st.armor > 0:
					st.armor = maxi(0, st.armor - (2 if big else 1))
					return _r(0, "咔！", "Crack! A stone plate falls away.", "a", {"sfx": "clink"})
				var w: int = st.weak
				st.weak = 0
				if w:
					return _r(5, "啊！那里！", "Aaah! Not there!", "h", {"crit": true})
				return _r(2 if big else 1, "嗯……", "Hmm. That one hurt.", "a")
			return _r(0, "石头听不懂。", "Stone does not understand.", "n")
		"firedragon":
			var dodged: bool = st.breath == 1
			if dodged:
				st.heat = 0
				st.breath = 0
			var r: Dictionary
			if kind == "poem":
				st.heat = maxi(0, st.heat - 2)
				r = _r(1, "龙静静地听着诗。", "The dragon listens to the poem, calmer.", "s")
			elif tag == "praise":
				st.heat = maxi(0, st.heat - 1)
				r = _r(0, "哼，我不是小猫。", "Hmph. I'm not a kitten.", "s")
			elif anim == "bolt":
				r = _r(0, "火对火龙没用！", "Fire does nothing to a fire dragon!", "n")
			elif tag == "strike":
				r = _r(3 if big else 2, "痛！", "Ow!", "a", {"sfx": "hit"})
			elif tag == "jab":
				st.heat = mini(3, st.heat + 1)
				r = _r(1, "你敢笑我？", "You dare mock me?", "a")
			else:
				r = _r(1, "嗯。", "Hm.", "n")
			if dodged:
				r.delta += 2
				r.crit = true
				r.line = ["你躲开了火！", "You dodged the flames!"]
				r.sfx = "crit"
			return r
		"scribe":
			if anim == "ink":
				return _r(-1, "墨？这是我的墨。", "Ink? That is my ink.", "s")
			if anim == "bolt":
				return _r(3, "纸会烧！", "Paper burns!", "h", {"crit": true, "sfx": "crit"})
			if kind == "poem":
				return _r(2, "……这是什么？一首诗？", "...What is this? A poem?", "h", {"crit": true, "sfx": "crit"})
			if tag == "praise":
				return _r(1, "有人……夸我？", "Someone... praises me?", "h")
			if tag == "strike":
				return _r(2 if big else 1, "擦掉你。", "I will erase you.", "a", {"sfx": "hit"})
			if tag == "jab":
				return _r(0, "无聊。", "Boring.", "n")
			return _r(1, "嗯。", "Hm.", "n")
		"cloudlion":
			if tag == "strike" or tag == "jab":
				st.anger = mini(3, st.anger + 1)
				return _r(0, "你越用力，我越不动。", "The harder you push, the stiller I stand.", "a", {"sfx": "clink"})
			st.anger = maxi(0, st.anger - 1)
			if kind == "poem":
				return _r(2, "这首诗……很静。", "This poem... is very still.", "s", {"crit": true, "sfx": "crit"})
			return _r(1, "嗯，好。", "Mm. Good.", "s")
		"fox":
			if st.hidden:
				if kind == "gift" or tag == "jab":
					st.lure = 1
					return _r(0, "咦？那是什么？", "Oh? What's that?", "s")
				return _r(0, "哈！打不到！", "Ha! You can't touch me!", "s")
			if tag == "strike":
				return _r(3, "哎呀！", "Yow!", "h", {"crit": true, "sfx": "crit"})
			return _r(1 if (kind == "gift" or tag == "jab") else 0, "嗯？", "Hm?", "n")
		"riverdragon":
			if tag == "strike" and big and anim != "bolt":
				st.tide = 0
				return _r(3, "水坝！我的水！", "A dam! My water!", "h", {"crit": true, "sfx": "crit"})
			if anim == "bolt":
				return _r(2, "水汽……", "Only steam...", "a")
			if tag == "strike":
				return _r(1, "水吞掉了你的力气。", "The water swallows your strength.", "a")
			if anim == "ink":
				return _r(0, "墨在水里散开了。", "The ink spreads in the water.", "n")
			return _r(1, "嗯。", "Hm.", "n")
		"frostbeast":
			if anim == "bolt":
				st.armor = maxi(0, st.armor - (2 if big else 1))
				return _r(1 if st.armor == 0 else 0, "冰在化……", "The ice is melting...", "a", {"sfx": "clink"})
			if tag == "strike":
				if st.armor > 0:
					return _r(0, "冰壳挡住了。", "The ice shell turns it aside.", "n", {"sfx": "clink"})
				return _r(3 if big else 2, "啊！", "Aah!", "h", {"sfx": "hit"})
			return _r(1 if st.armor == 0 else 0, "嗯。", "Hm.", "n")
		"bull":
			if tag == "strike":
				st.rage = 2
				return _r(2 if big else 1, "哼！挠痒痒吗？", "Hmph! That tickles!", "a")
			if tag == "jab":
				var pu: bool = st.puffed == 1
				st.puffed = 0
				st.rage = 2
				if pu:
					return _r(5, "我的…我的自尊！", "My... my pride!", "h", {"crit": true})
				return _r(3, "你说什么?!", "What did you say?!", "a")
			if tag == "praise":
				st.rage = 0
				st.shield = 1
				st.puffed = 1
				return _r(0, "哈哈！你眼光不错！", "Ha! You've got good taste!", "s")
			return _r(0, "啥？别来这套！", "Huh? Don't try that on me!", "n")
		"madam":  # her bar is her heart: it fills, and insults cost progress (see wrong_bar)
			if tag == "strike":
				return _r(-2, "粗鲁！", "How crude!", "a")
			if tag == "jab":
				return _r(-3, "你太过分了！", "How dare you!", "a")
			if tag == "praise":
				return _r(1, "嘴真甜。", "Sweet talker.", "s")
			if m.get("kind", "") == st.taste:
				return _r(3, "哎呀…你怎么知道我喜欢这个？", "Oh... how did you know I love this?", "s", {"crit": true})
			return _r(1, "嗯，还不错。", "Hm, not bad.", "n")
		"merchant":
			if m.get("kind", "") == "gift":
				return _r(4, "哈哈，好说好说！", "Ha! Now we're talking!", "s", {"crit": true})
			if anim == "bolt":
				return _r(3, "我的货！！", "My goods!!", "h")
			if anim == "ink":
				return _r(2, "我的绸缎！", "My silk!", "h")
			if tag == "strike":
				return _r(1, "别打脸！", "Not the face!", "a")
			if tag == "jab":
				return _r(1, "你才穷！", "You're the poor one!", "a")
			return _r(0, "好话不值钱。", "Kind words are cheap.", "n")
		"teacher":  # manners beat muscle; a fast answer earns a bonus
			var r: Dictionary
			if tag == "praise":
				r = _r(2, "有礼貌，不错。", "Polite. Good.", "s")
			elif tag == "strike":
				r = _r(1, "课堂上不许打架！", "No fighting in my classroom!", "a")
			elif tag == "jab":
				r = _r(0, "不许顶嘴！", "Don't talk back!", "a")
			else:
				r = _r(1, "…专心点。", "...Focus.", "n")
			if fast and r.delta:
				r.delta += 1
				r.crit = true
			return r
	return _r(1, "嗯。", "Hm.")


## HP cost of a wrong answer (or a timeout).
func wrong() -> int:
	match id:
		"stonebeast":
			st.armor = mini(3, st.armor + 1)
			st.weak = 0
		"firedragon":
			var c := 2 if st.breath else 1
			if st.breath:
				st.heat = 0
				st.breath = 0
			return c
		"scribe":
			if st.phase == 2:
				var have: Array = host.owned_moves().filter(func(m): return not st.erased.has(m))
				if have.size() > 2:
					st.erased.append(have[randi() % have.size()])
		"cloudlion":
			return 2 if st.anger >= 2 else 1
		"fox":
			host.S.adv.incense = maxi(0, int(host.S.adv.get("incense", 0)) - 1)
			if not host.demo:
				host.save()
		"riverdragon":
			return 2 if st.tide >= 3 else 1
		"frostbeast":
			st.armor = mini(3, st.armor + 1)
		"bull":
			if st.shield == 1:
				st.shield = 0
				st.rage = maxi(0, st.rage - 1)
				return 0
			var cost := 2 if st.rage > 0 else 1
			st.rage = maxi(0, st.rage - 1)
			return cost
	return 1


## Which way the creature's bar moves: -1 empties it (you win at 0), +1 fills it (Madam Liu's heart).
func dir() -> int:
	return 1 if id == "madam" else -1


## Bar change for a wrong answer, on top of the HP cost (Madam Liu loses heart when you get one wrong).
func wrong_bar() -> int:
	return -1 if id == "madam" else 0


func on_right(streak: int) -> void:
	if id == "scribe" and st.erased.size() > 0 and streak >= 2:
		st.erased = []


func locked(move_id: String) -> bool:
	return id == "scribe" and st.erased.has(move_id)


## Called after each hit with the creature's remaining bar fraction. Returns {line, sfx} when it changes phase.
func phase(frac: float) -> Variant:
	if id == "scribe" and st.phase == 1 and frac <= 0.5:
		st.phase = 2
		return {"line": ["够了。我要把你的招式擦掉！", "Enough. I will erase your moves!"], "sfx": "roar"}
	return null


## Status tags for the HUD: [{text, tone}] with tone good / warn / bad.
func chips() -> Array:
	var out: Array = []
	match id:
		"stonebeast":
			out.append({"text": "石 Armour ×%d" % st.armor, "tone": "warn"})
			if st.weak:
				out.append({"text": "Weak point lit", "tone": "good"})
		"firedragon":
			out.append({"text": "热 Heat %s%s" % ["■".repeat(st.heat), "□".repeat(3 - st.heat)], "tone": "bad" if st.heat >= 2 else "warn"})
			if st.breath:
				out.append({"text": "BREATH: answer in 9s!", "tone": "bad"})
		"scribe":
			out.append({"text": "Erasing moves" if st.phase == 2 else "Phase 1", "tone": "bad" if st.phase == 2 else "warn"})
			if st.erased.size() > 0:
				out.append({"text": "erased: %s (win 2 in a row)" % " ".join(st.erased.map(func(m): return DuelData.MOVES[m].glyph)), "tone": "bad"})
		"cloudlion":
			out.append({"text": "怒 Anger %s%s" % ["■".repeat(st.anger), "□".repeat(3 - st.anger)], "tone": "bad" if st.anger >= 2 else ("warn" if st.anger else "good")})
		"fox":
			out.append({"text": "Hidden: lure him (Gift / Taunt)" if st.hidden else "Exposed: strike now!", "tone": "warn" if st.hidden else "good"})
			out.append({"text": "香 Incense %d" % int(host.S.adv.get("incense", 0)), "tone": "good"})
		"riverdragon":
			out.append({"text": "潮 Tide %s%s%s" % ["■".repeat(st.tide), "□".repeat(3 - st.tide), " FLOOD" if st.tide >= 3 else ""], "tone": "bad" if st.tide >= 3 else "warn"})
		"frostbeast":
			out.append({"text": "冰 Ice shell ×%d" % st.armor, "tone": "warn"})
		"teacher":
			out.append({"text": "⏱ 10s per question", "tone": "warn"})
		"bull":
			if st.rage > 0:
				out.append({"text": "😡 RAGING ×%d" % st.rage, "tone": "bad"})
			if st.shield:
				out.append({"text": "🛡 Flattered", "tone": "good"})
			if st.puffed:
				out.append({"text": "🎈 Puffed up", "tone": "warn"})
		"madam":
			var kind := {"poem": "📜 poetry", "dance": "💃 a dance", "gift": "🎁 a gift"}
			out.append({"text": "She is in the mood for %s" % kind[st.taste], "tone": "warn"})
		"merchant":
			out.append({"text": "🪔 Incense ×%d" % int(host.S.adv.get("incense", 0)), "tone": "good"})
	return out
