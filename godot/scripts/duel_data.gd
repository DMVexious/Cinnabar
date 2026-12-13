class_name DuelData
## Creature roster and move list for duels. Port of js/fighters.js (BOSSES creatures, MOVES).
## level / rounds / hearts come from the quest steps in data/quests.json (boss1..boss6, riddle1).
## Human bosses: teacher is ported (Teacher Wang); bull, madam and merchant are not yet.

const BOSSES := {
	"stonebeast": {"zh": "石兽", "en": "Stone Beast", "title": "A carved guardian sitting on a stolen root", "bar": "STONE", "stage": "forest", "bg": "forest",
		"hint": "Strikes chip off its three stone plates (a big hit takes two). Splash ink into the cracks to light up its weak point, then strike it for a huge hit. A wrong answer grows a plate back.",
		"intro": ["谁……动了我的树根？", "Who... touched my root?"], "win": ["石头……碎了。", "The stone... is broken."], "lose": ["回去，小小的人。", "Go back, little one."], "atk": ["砰！", "Slam!"],
		"level": 1, "rounds": 5, "hearts": 3, "attack": "charge"},
	"firedragon": {"zh": "火龙", "en": "Fire Dragon", "title": "Bound to the mountain, not born evil", "bar": "FLAME", "stage": "volcano", "bg": "volcano",
		"hint": "Its heat rises every turn. At full heat it breathes fire: answer that question within 9 seconds to dodge it and hit back harder. A Love Poem calms it. Fire does nothing to a fire dragon.",
		"intro": ["谁来了？我的火很热。", "Who comes? My fire burns hot."], "win": ["火……终于凉了。", "The fire... has finally cooled."], "lose": ["小心火，孩子。", "Mind the fire, child."], "atk": ["吼！", "ROAR!"],
		"level": 1, "rounds": 7, "hearts": 3, "attack": "breath"},
	"scribe": {"zh": "墨无", "en": "The Blank Scribe", "title": "He erases what he cannot make perfect", "bar": "INK", "stage": "void", "bg": "ink",
		"hint": "Ink heals him (he is made of it) and fire burns him. A Love Poem moves him most. Below half ink he starts erasing your moves; win two answers in a row to get them back.",
		"intro": ["不完美的字，都该擦掉。", "Every imperfect character should be erased."], "win": ["……我写不出完美的字。", "...I cannot write the perfect character."], "lose": ["空白才是最好的。", "Blank is best."], "atk": ["擦掉！", "Erase!"],
		"level": 3, "rounds": 9, "hearts": 4, "attack": "ink"},
	"cloudlion": {"zh": "云狮", "en": "Cloud Lion", "title": "A temple guardian who cannot be forced", "bar": "PRIDE", "stage": "temple", "bg": "temple",
		"hint": "Force makes it stiller: every strike raises its anger, and at anger 2 its hits cost 2. Praise, poetry, dance and gifts calm it and wear its pride down.",
		"intro": ["你要上台阶？先让我看看你的心。", "You would climb the steps? First show me your heart."], "win": ["你的心，是静的。请上去吧。", "Your heart is still. Please go up."], "lose": ["心不静，就不能上去。", "Without a still heart you cannot climb."], "atk": ["静！", "Hush!"],
		"level": 2, "rounds": 5, "hearts": 3, "attack": "charge"},
	"fox": {"zh": "夜狐", "en": "Night Fox Thief", "title": "He steals what you cannot hold on to", "bar": "LOOT", "stage": "market", "bg": "market",
		"hint": "He hides every other turn: a strike on a hidden fox misses. A Gift or a Taunt lures him out, and he is exposed next turn: strike him then for a big hit. Each wrong answer costs you 1 incense.",
		"intro": ["嘿嘿，你的东西，现在是我的。", "Hehe. Your things are mine now."], "win": ["哎呀，我的袋子！", "Ow, my sack!"], "lose": ["谢谢你的香！", "Thanks for the incense!"], "atk": ["抓住了！", "Got you!"],
		"level": 2, "rounds": 6, "hearts": 3, "attack": "dash"},
	"riverdragon": {"zh": "河龙", "en": "River Dragon", "title": "The river city's tide, held by ink", "bar": "TIDE", "stage": "river", "bg": "city",
		"hint": "The tide rises every turn. At full tide your wrong answers cost 2 until you land a heavy hit (3 or more) to dam it. Light hits are swallowed by the water; fire only makes steam.",
		"intro": ["河水……不听我的了。", "The river... no longer listens to me."], "win": ["水，又静了。", "The water is calm again."], "lose": ["小心，水很深。", "Careful. The water is deep."], "atk": ["哗！", "Splash!"],
		"level": 3, "rounds": 6, "hearts": 3, "attack": "water"},
	"teacher": {"zh": "王老师", "en": "Teacher Wang", "title": "Strict. Answer fast.", "bar": "PATIENCE", "stage": "class", "bg": "academy",
		"hint": "You only have 10 seconds per question. Quick answers hit harder, and he respects manners (Compliment) more than muscle.",
		"intro": ["上课！坐好！", "Class begins! Sit up!"], "win": ["很好…你毕业了。", "Very good... you graduate."], "lose": ["下课！回去复习。", "Class dismissed! Go and review."], "atk": ["不专心！", "Not paying attention!"],
		"level": 2, "rounds": 4, "hearts": 3, "attack": "dash"},
	"frostbeast": {"zh": "霜兽", "en": "Frost Beast", "title": "Ice that the mountain temple could not melt", "bar": "ICE", "stage": "snow", "bg": "shrine",
		"hint": "Its ice shell turns every blow aside. Only fire melts it (Fireball or Dragon Flame, a big one takes two layers). Once the shell is gone, strikes work. A wrong answer freezes a layer back.",
		"intro": ["山上……好冷。你不冷吗？", "It is so cold on the mountain. Aren't you cold?"], "win": ["冰……化了。", "The ice... has melted."], "lose": ["冷，就睡吧。", "Cold. Go to sleep."], "atk": ["冻！", "Freeze!"],
		"level": 3, "rounds": 7, "hearts": 3, "attack": "ice"},
}
const ORDER := ["stonebeast", "firedragon", "cloudlion", "fox", "scribe", "riverdragon", "frostbeast"]

## tag: strike (damage) / praise / jab (taunt) / charm. dmg 3+ counts as a heavy hit. unlock: start | level | beat (defeat that boss once).
const MOVES := {
	"punch": {"name": "Punch", "glyph": "拳", "tag": "strike", "dmg": 2, "anim": "punch", "unlock": {"start": 1}},
	"compliment": {"name": "Compliment", "glyph": "赞", "tag": "praise", "dmg": 0, "anim": "sparkle", "unlock": {"start": 1}},
	"taunt": {"name": "Taunt", "glyph": "嘲", "tag": "jab", "dmg": 0, "anim": "taunt", "unlock": {"start": 1}},
	"poem": {"name": "Love Poem", "glyph": "诗", "tag": "charm", "kind": "poem", "anim": "petals", "unlock": {"start": 1}},
	"gift": {"name": "Gift", "glyph": "礼", "tag": "charm", "kind": "gift", "anim": "throw", "cost": "incense", "unlock": {"start": 1}},
	"dance": {"name": "Dance", "glyph": "舞", "tag": "charm", "kind": "dance", "anim": "dance", "unlock": {"level": 2}},
	"fireball": {"name": "Fireball", "glyph": "火", "tag": "strike", "dmg": 3, "anim": "bolt", "unlock": {"level": 3}},
	"ink": {"name": "Ink Splash", "glyph": "墨", "tag": "strike", "dmg": 2, "anim": "ink", "unlock": {"level": 5}},
	"ladle": {"name": "Iron Ladle", "glyph": "勺", "tag": "strike", "dmg": 2, "anim": "throw", "unlock": {"beat": "bull"}},
	"fanslice": {"name": "Silk Fan", "glyph": "扇", "tag": "strike", "dmg": 2, "anim": "slash", "unlock": {"beat": "madam"}},
	"coin": {"name": "Gold Coins", "glyph": "币", "tag": "strike", "dmg": 2, "anim": "throw", "unlock": {"beat": "merchant"}},
	"ruler": {"name": "Bamboo Ruler", "glyph": "尺", "tag": "strike", "dmg": 3, "anim": "slash", "unlock": {"beat": "teacher"}},
	"rock": {"name": "Rock Throw", "glyph": "石", "tag": "strike", "dmg": 3, "anim": "throw", "unlock": {"beat": "stonebeast"}},
	"dflame": {"name": "Dragon Flame", "glyph": "龙", "tag": "strike", "dmg": 3, "anim": "bolt", "unlock": {"beat": "firedragon"}},
}
const MOVE_ORDER := ["punch", "compliment", "taunt", "poem", "gift", "dance", "fireball", "ink", "ladle", "fanslice", "coin", "ruler", "rock", "dflame"]
