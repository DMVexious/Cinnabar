extends Control
## The opening guide card (port of js/tutorial.js). Info steps wait for Next. Task steps wait until the player does the
## thing: main.gd calls notify(task) and the step moves on by itself. Only the card takes clicks, so the board stays usable.
## Progress is kept in user://tutorial.json so the guide resumes after the Journey scene changes.

signal finished_tutorial

const PATH := "user://tutorial.json"
const STEPS := [
	{"zh": "欢迎来到字炉。这里的字，是由部件炼成的。", "en": "Welcome to the Forge. Here, characters are forged from parts. I'll show you one thing at a time.", "task": ""},
	{"zh": "来，把「日」拖到「月」上面。", "en": "Your turn: drag the 日 tile onto the 月 tile and let go.", "task": "fuse",
		"ok": ["明！日加月，就是明。", "明 (míng) means bright: sun + moon. That's a fuse."]},
	{"zh": "现在，双击「明」，把它拆开。", "en": "Now double-click 明 to split it back into its parts.", "task": "split",
		"ok": ["拆开了！字可以合，也可以拆。", "Split! Tiles can be joined and taken apart as often as you like."]},
	{"zh": "右键点一个字，看看它的释义。", "en": "Right-click (or press and hold) any tile to see its meaning and stroke order. Every character has a story.", "task": "codex",
		"ok": ["很好。每个字都有它的故事。", "Every character has a story, and this is where you read it."]},
	{"zh": "底部是任务，按 HSK 的顺序，一次一个。", "en": "The bar at the bottom is your quest, in HSK order, one at a time.", "task": ""},
	{"zh": "点「旅」，去村子里走一走。", "en": "Tap Journey (旅) to walk around the village. Villagers give you quests, and you can come back to the forge any time.", "task": "journey"},
	{"zh": "按 Tab 打开字表，那里是你炼过的每一个字。", "en": "Press Tab to open the word list: every character you have forged is there.", "task": ""},
	{"zh": "顶上的 AI 标签显示 AI 是否连上。这是可选的，不设置也能完整地玩。", "en": "The AI tag at the top shows whether the AI is connected. It's optional: the game is fully playable without it.", "task": ""},
	{"zh": "进度会自动保存在这台设备上。去吧，开始炼字。", "en": "Your progress saves on this device automatically. Now go and start forging.", "task": ""},
]

var i := 0
var open := false
var advancing := false
var card: PanelContainer
var zh_l: Label
var en_l: Label
var wait_l: Label
var count_l: Label
var next_b: Button


func _ready() -> void:
	theme = Ink.make_theme()  # the game's font (with Chinese and pinyin) for everything on this screen
	# under a CanvasLayer there is no parent rect to anchor to: take the viewport size directly
	position = Vector2.ZERO
	size = get_viewport_rect().size
	mouse_filter = MOUSE_FILTER_IGNORE
	card = PanelContainer.new()
	card.add_theme_stylebox_override("panel", Ink.panel(0.96))
	card.anchor_left = 0.5
	card.anchor_right = 0.5
	card.anchor_top = 1.0
	card.anchor_bottom = 1.0
	card.offset_left = -440
	card.offset_right = 440
	card.offset_bottom = -132  # above the quest bar
	card.grow_vertical = GROW_DIRECTION_BEGIN
	card.custom_minimum_size = Vector2(880, 0)
	add_child(card)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 4)
	card.add_child(vb)
	var who := Label.new()
	who.text = "炉火师傅 · the Forge Master"
	who.add_theme_color_override("font_color", Ink.DIM)
	who.add_theme_font_size_override("font_size", 13)
	vb.add_child(who)
	zh_l = Label.new()
	zh_l.add_theme_font_override("font", Ink.font())
	zh_l.add_theme_font_size_override("font_size", 22)
	zh_l.add_theme_color_override("font_color", Ink.INK)
	zh_l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	vb.add_child(zh_l)
	en_l = Label.new()
	en_l.add_theme_font_size_override("font_size", 15)
	en_l.add_theme_color_override("font_color", Ink.DIM)
	en_l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	vb.add_child(en_l)
	wait_l = Label.new()
	wait_l.add_theme_font_size_override("font_size", 14)
	wait_l.add_theme_color_override("font_color", Ink.CINNABAR)
	vb.add_child(wait_l)
	var foot := HBoxContainer.new()
	vb.add_child(foot)
	count_l = Label.new()
	count_l.add_theme_font_size_override("font_size", 13)
	count_l.add_theme_color_override("font_color", Ink.DIM)
	count_l.size_flags_horizontal = SIZE_EXPAND_FILL
	foot.add_child(count_l)
	var skip := Button.new()
	skip.text = "Skip tutorial"
	skip.pressed.connect(_finish)
	foot.add_child(skip)
	next_b = Button.new()
	next_b.pressed.connect(_next)
	foot.add_child(next_b)
	_pass_clicks(self)  # only the buttons take clicks, so the tiles under the card stay usable
	visible = false


## Clicks go through the card's panel and text to the board; its buttons still work.
func _pass_clicks(n: Node) -> void:
	for c in n.get_children():
		if c is Control and not c is BaseButton:
			c.mouse_filter = MOUSE_FILTER_IGNORE
		_pass_clicks(c)


## Shows the card from the saved step, unless it was finished before.
func start_if_new() -> void:
	var saved := _load()
	if saved.get("seen", false):
		return
	i = clampi(int(saved.get("step", 0)), 0, STEPS.size() - 1)
	open = true
	visible = true
	_render()


func notify(task: String) -> void:
	if not open or STEPS[i].task != task or advancing:
		return
	if task == "journey":  # the scene changes right after this, so move on at once
		_next()
		return
	advancing = true
	zh_l.text = STEPS[i].ok[0]
	en_l.text = STEPS[i].ok[1]
	wait_l.text = "✓"
	await get_tree().create_timer(2.6).timeout
	if open and advancing:
		_next()


## The tiles the current step is about, so the forge can light them up (the web tutorial highlights them too).
func highlight_words() -> Array:
	if not open:
		return []
	match STEPS[i].task:
		"fuse":
			return ["日", "月"]
		"split":
			return ["明"]
		"codex":
			return ["日"]
	return []


func _render() -> void:
	var s: Dictionary = STEPS[i]
	advancing = false
	zh_l.text = s.zh
	en_l.text = s.en
	count_l.text = "%d / %d" % [i + 1, STEPS.size()]
	wait_l.text = "👉 Your turn. I'll move on when you've done it." if s.task != "" else ""
	next_b.text = "Skip this step" if s.task != "" else ("Start" if i == STEPS.size() - 1 else "Next")


func _next() -> void:
	if i >= STEPS.size() - 1:
		_finish()
		return
	i += 1
	_save(false)
	_render()


func _finish() -> void:
	open = false
	visible = false
	_save(true)
	finished_tutorial.emit()


func _save(seen: bool) -> void:
	var f := FileAccess.open(PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify({"seen": seen, "step": i}))


func _load() -> Dictionary:
	if not FileAccess.file_exists(PATH):
		return {}
	var f := FileAccess.open(PATH, FileAccess.READ)
	if f == null:
		return {}
	var d: Variant = JSON.parse_string(f.get_as_text())
	return d if d is Dictionary else {}
