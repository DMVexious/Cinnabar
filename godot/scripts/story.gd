class_name Story
extends RefCounted
## The story spine: quests, chapters, markers and gates. Pure logic (port of js/talk.js quest handling); the stage scene
## presents it. `g` is the Game autoload (or a test stand-in).
## Mini-game steps: cloze is playable; the others (exam, listen, haggle, navigate, ritual, track) are placeholders that can be skipped.

const LOCATIONS := {
	"village": {"zh": "字村", "en": "Hanzi Village", "bg": "village", "map": Vector2(740, 440)},
	"forest": {"zh": "森林", "en": "The Forest", "bg": "forest", "map": Vector2(330, 230)},
	"volcano": {"zh": "火山", "en": "The Volcano", "bg": "volcano", "map": Vector2(1215, 260)},
	"academy": {"zh": "学堂", "en": "The Scholar's Road", "bg": "academy", "map": Vector2(290, 505)},
	"temple": {"zh": "云台", "en": "Cloud Steps", "bg": "temple", "map": Vector2(815, 100)},
	"market": {"zh": "夜市", "en": "The Night Market", "bg": "market", "map": Vector2(1250, 590)},
	"city": {"zh": "河城", "en": "The River City", "bg": "city", "map": Vector2(790, 760)},
	"shrine": {"zh": "山庙", "en": "The Mountain Temple", "bg": "shrine", "map": Vector2(205, 790)},
	"forgehall": {"zh": "炉殿", "en": "The Great Forge", "bg": "forge", "map": Vector2(1395, 120)},
}
const PLAYABLE := ["scene", "read", "own", "give", "say", "deliver", "boss", "cloze"]


static func qs(g, id: String) -> Dictionary:
	if not g.S.adv.quests.has(id):
		g.S.adv.quests[id] = {"started": false, "step": 0, "done": false}
	return g.S.adv.quests[id]


static func chapter_n(g) -> int:
	return int(g.S.adv.chapter)


static func chapter(g) -> Dictionary:
	var n := chapter_n(g)
	return g.chapters[n - 1] if n >= 1 and n <= g.chapters.size() else {}


static func chapter_ready(g) -> bool:
	var c := chapter(g)
	return not c.is_empty() and g.hsk_owned(int(c.hsk)) >= int(c.goal)


static func available(g, id: String) -> bool:
	var q: Dictionary = g.quests[id]
	if qs(g, id).started:
		return false
	if int(q.get("chapter", 0)) > chapter_n(g):
		return false
	for r in q.get("requires", []):
		if not qs(g, r).done:
			return false
	return true


static func give_ok(g, step: Dictionary, w: String) -> bool:
	if step.get("accept", []).has(w):
		return true
	if step.has("contains") and w.contains(step.contains):
		return true
	var gl: String = g.gloss(w).to_lower()
	for m in step.get("meanings", []):
		if RegEx.create_from_string("\\b%ss?\\b" % m).search(gl):
			return true
	return false


static func give_candidates(g, step: Dictionary) -> Array:
	return g.item_order().filter(func(w): return give_ok(g, step, w))


static func step_ready(g, step: Dictionary) -> bool:
	match step.type:
		"own":
			return g.has(step.word)
		"give":
			return not give_candidates(g, step).is_empty()
		"say":
			return step.get("need", []).all(func(w): return g.has(w))
		"read", "scene", "boss", "cloze", "exam", "listen", "haggle", "navigate", "ritual", "track":
			return true
	return false  # deliver: the other villager acts


static func deliveries_for(g, npc_id: String) -> Array:
	var out: Array = []
	for qid in g.quests:
		var s := qs(g, qid)
		if s.started and not s.done:
			var st: Dictionary = g.quests[qid].steps[s.step]
			if st.type == "deliver" and st.to == npc_id:
				out.append(qid)
	return out


## The "!" / "?" over a villager: {glyph, ready} or null.
static func marker(g, npc: Dictionary) -> Variant:
	if not deliveries_for(g, npc.id).is_empty():
		return {"glyph": "货", "ready": true}
	for qid in npc.get("quests", []):
		var s := qs(g, qid)
		if s.done:
			continue
		if s.started:
			return {"glyph": "？", "ready": step_ready(g, g.quests[qid].steps[s.step])}
		if available(g, qid):
			return {"glyph": "！", "ready": true}
	if npc.id == "guide" and chapter_ready(g):
		return {"glyph": "！", "ready": true}
	return null


static func unlocked(g, loc: String) -> bool:
	var ch := chapter_n(g)
	match loc:
		"village":
			return true
		"forest":
			return g.S.adv.gates.has("forest")
		"volcano":
			return g.S.adv.gates.has("mountain")
		"academy":
			return ch >= 4
		"temple":
			return ch >= 5
		"market":
			return ch >= 6
		"city":
			return ch >= 7
		"shrine":
			return ch >= 8
		"forgehall":
			return ch >= 9
	return false


static func npcs_at(g, loc: String) -> Array:
	return g.npcs.filter(func(n): return n.get("zone", "village") == loc)


## True when some villager in this location has something ready for you (the map pin glows).
static func hot(g, loc: String) -> bool:
	for n in npcs_at(g, loc):
		var m: Variant = marker(g, n)
		if m != null and m.ready:
			return true
	return false


# ---------- quests ----------
static func current_step(g, qid: String) -> Dictionary:
	return g.quests[qid].steps[qs(g, qid).step]


static func start_quest(g, qid: String) -> void:
	qs(g, qid).started = true
	g.save()


## Move a quest on one step. Returns {finished, step | reward, level_up, gate, starts_chapter, done_lines}.
static func advance(g, qid: String) -> Dictionary:
	var q: Dictionary = g.quests[qid]
	var s := qs(g, qid)
	s.step += 1
	if s.step < q.steps.size():
		g.save()
		return {"finished": false, "step": q.steps[s.step]}
	s.done = true
	var r: Dictionary = q.get("reward", {})
	g.S.adv.incense = int(g.S.adv.incense) + int(r.get("incense", 0))
	var up: bool = g.award_xp(int(r.xp)) if r.has("xp") else false
	if q.has("gate"):
		g.S.adv.gates[q.gate] = true
	g.save()
	return {"finished": true, "reward": r, "level_up": up, "gate": q.get("gate", ""), "starts_chapter": int(q.get("startsChapter", 0)), "done_lines": q.done}


## Begin chapter n: hand out its roots and incense. Returns {roots, incense, intro_scene, intro}.
static func start_chapter(g, n: int, giver := "阿福") -> Dictionary:
	var c: Dictionary = g.chapters[n - 1]
	g.S.adv.chapter = n
	g.S.adv.incense = int(g.S.adv.incense) + int(c.incense)
	var roots: Array = g.grant_roots(c.roots, giver, n)
	g.next_quest(true, 0)  # open this chapter's HSK level on the quest track
	g.save()
	return {"roots": roots, "incense": int(c.incense), "intro_scene": c.get("introScene", ""), "intro": c.intro}


## The chapter's goal is met: pay out, play the outro, then start the next chapter (or end the story).
static func finish_chapter(g) -> Dictionary:
	var c := chapter(g)
	if c.is_empty() or not chapter_ready(g):
		return {}
	var n := chapter_n(g)
	var up: bool = g.award_xp(100 * n)
	var out := {"xp": 100 * n, "level_up": up, "outro": c.outro, "outro_scene": c.get("outroScene", ""), "next": null, "story_done": false}
	if n < g.chapters.size():
		out.next = start_chapter(g, n + 1)
	else:
		g.S.adv.chapter = g.chapters.size() + 1
		g.next_quest(true, 0)
		g.save()
		out.story_done = true
	return out


# ---------- for the HUD and the map ----------
static func npc_name(g, id: String) -> String:
	for n in g.npcs:
		if n.id == id:
			return n.name
	return id


## What to do next, as short lines: started quests first, then villagers with a "!" waiting.
static func objectives(g) -> Array:
	var lines: Array = []
	for qid in g.quests:
		var s := qs(g, qid)
		if s.started and not s.done:
			var st := current_step(g, qid)
			if st.type == "deliver":
				lines.append("货 %s: take it to %s" % [g.quests[qid].zh, npc_name(g, st.to)])
			else:
				# a plain bullet: a leading ？ read like a broken glyph in the quest log
				var line := "▸ %s: %s" % [g.quests[qid].zh, st.prompt[1] if st.has("prompt") else ""]
				if st.has("hint") and not step_ready(g, st):
					line += "
   " + str(st.hint)
				lines.append(line)
	if lines.is_empty():
		for n in g.npcs:
			var m: Variant = marker(g, n)
			if m != null and m.glyph == "！" and lines.size() < 3:
				lines.append("！ %s  (%s)" % [n.name, LOCATIONS.get(n.get("zone", "village"), {}).get("zh", "")])
	return lines
