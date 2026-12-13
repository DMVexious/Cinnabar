class_name DuelState
extends RefCounted
## The numbers of a duel, with no presentation: bar, hearts, streak, combo bonus, which moves you may use.
## Port of the turn loop in js/boss.js `fight`. scripts/duel.gd animates what this returns.

const COMBO_AT := 3  # streak at which damaging hits get +1

var rules: DuelRules
var host
var max_v: int
var v: int  # creature bar: starts full, you win at 0
var hearts: int
var mine: int
var streak := 0
var best := 0
var right := 0
var timer_s := 0
var perk := "hero1"
var free_used := false  # Calm: the first wrong answer costs nothing


func _init(creature_id: String, game, rounds: int, hearts_: int) -> void:
	host = game
	rules = DuelRules.new(creature_id, game)
	max_v = rounds * 2
	v = 0 if rules.dir() > 0 else max_v  # Madam Liu's heart starts empty and fills
	hearts = hearts_
	mine = hearts_
	perk = str(game.S.adv.get("avatar", {}).get("sprite", "hero1"))  # your hero's duel perk (avatar.gd)
	if perk == "hero1":
		mine += 1  # Sturdy: +1 HP


func frac() -> float:
	return float(v) / float(max_v)


func won() -> bool:
	return v >= max_v if rules.dir() > 0 else v <= 0


func lost() -> bool:
	return mine <= 0


## Start of a question. Returns the seconds allowed (0 = unlimited).
func begin_turn() -> int:
	timer_s = rules.turn()
	return timer_s


func answered_right() -> void:
	right += 1
	streak += 1
	best = maxi(best, streak)
	rules.on_right(streak)
	if perk == "hero6" and streak % 3 == 0 and mine < hearts:  # Second wind
		mine += 1


## Wrong answer or timeout: returns the HP cost, already taken off.
func answered_wrong() -> int:
	streak = 0
	var cost := rules.wrong()
	v = clampi(v + rules.wrong_bar() * rules.dir(), 0, max_v)
	if perk == "hero2" and not free_used:  # Calm
		cost = 0
		free_used = true
	elif perk == "hero5" and randf() < 0.25:  # Lucky
		cost = 0
	mine = maxi(0, mine - cost)
	return cost


## [{id, disabled}] you may pick from after a right answer.
func moves() -> Array:
	var out: Array = []
	for id in host.owned_moves():
		if rules.locked(id):
			continue
		var m: Dictionary = DuelData.MOVES[id]
		out.append({"id": id, "disabled": m.get("cost", "") == "incense" and int(host.S.adv.get("incense", 0)) <= 0})
	return out


## Use a move. Returns the creature's reaction plus {d: bar change, combo: bool, won: bool, phase: Dictionary|null}.
func play(move_id: String, fast := false) -> Dictionary:
	var m: Dictionary = DuelData.MOVES[move_id]
	if m.get("cost", "") == "incense":
		host.S.adv.incense = maxi(0, int(host.S.adv.get("incense", 0)) - 1)
		if not host.demo:
			host.save()
	var x := rules.react(m, fast)
	var combo: bool = streak >= (2 if perk == "hero3" else COMBO_AT) and x.delta > 0  # Scholar starts combos at ×2
	var d: int = x.delta + (1 if combo else 0) + (1 if perk == "hero4" and x.delta > 0 else 0)  # Fierce: +1 per hit
	v = clampi(v + rules.dir() * d, 0, max_v)
	x.d = d
	x.combo = combo
	x.won = won()
	x.phase = null if x.won else rules.phase(frac())
	return x
