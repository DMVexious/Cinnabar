extends Node
## AI forging: when a pair has no recipe on record, a language model proposes a word and the Guardrail checks it.
## Backends (tried in this order unless you pick one in user://ai.json):
##   local   an OpenAI-compatible server on this PC (127.0.0.1:8087, your own model)
##   shared  the website's free proxy (a small Vercel function holds the key; limited per hour)
##   custom  any OpenAI-compatible URL + model (+ key)
## Autoload "Ai". Game finds it by name, so tests that load game.gd alone still run without it.

signal status_changed
signal thinking(a: String, b: String)

const LOCAL_URL := "http://127.0.0.1:8087/v1"
const SHARED_URL := "https://cinnabar-snowy.vercel.app/api/shared"
const CFG_PATH := "user://ai.json"
const SYSTEM := """You are the spirit of a Chinese character forge in a word-crafting game. The player combines two Chinese items. Reply with ONE real, common Simplified Chinese character or word (1-4 hanzi) that is the most satisfying, logical result of combining them, like a crafting game: 水+冷=冰, 云+水=雨, 日+月=明, 火+山=火山.
Link types: FORM (components of a real character), WORD (they form a real compound word), MEANING (the ideas combine into a related concept), SOUND (pun/homophone).
Rules:
- The result MUST be a real word found in a standard Chinese dictionary. Never invent words.
- Do NOT just glue A and B together unless that exact compound is a common word.
- Prefer a candidate from the provided dictionary shortlist when one fits; otherwise choose another real common word linked by meaning.
- If no real word fits both items well, do NOT force one: reply {"result":"none"}. A pair with no good result should simply do nothing.
- explanation: one short English sentence (max 20 words).
Reply with the JSON object only. Do not explain or reason step by step."""
const SCHEMA_HINT := "\nRespond with a single JSON object that matches this JSON schema:\n{\"type\":\"object\",\"properties\":{\"result\":{\"type\":\"string\",\"description\":\"1-4 Simplified Chinese characters\"},\"link_type\":{\"type\":\"string\",\"enum\":[\"FORM\",\"WORD\",\"MEANING\",\"SOUND\"]},\"explanation\":{\"type\":\"string\",\"description\":\"one short English sentence\"}},\"required\":[\"result\",\"link_type\",\"explanation\"]}"

var online := false
var provider := ""  # local | shared | custom
var model := ""
var base := ""
var api_key := ""
var label := "AI: checking..."
var cfg := {"provider": "auto", "url": "", "model": "", "key": ""}
var last_error := ""
var _by_char: Dictionary
var _probing := false
var warmed := false


func _ready() -> void:
	if FileAccess.file_exists(CFG_PATH):
		var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(CFG_PATH))
		if d is Dictionary:
			cfg.merge(d, true)
	probe()


func save_cfg() -> void:
	var f := FileAccess.open(CFG_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(cfg))


## One HTTP request with a hard time limit. Returns {ok, status, text}.
func _http(url: String, method: int, body := "", headers: PackedStringArray = [], timeout := 8.0) -> Dictionary:
	var req := HTTPRequest.new()
	req.timeout = timeout
	add_child(req)
	var err := req.request(url, headers, method, body)
	if err != OK:
		req.queue_free()
		return {"ok": false, "status": 0, "text": ""}
	var r: Array = await req.request_completed
	req.queue_free()
	var code: int = r[1]
	return {"ok": r[0] == HTTPRequest.RESULT_SUCCESS and code >= 200 and code < 300, "status": code, "text": (r[3] as PackedByteArray).get_string_from_utf8()}


func _use_backend(prov: String, url: String, mdl: String, key := "") -> void:
	provider = prov
	base = url
	model = mdl
	api_key = key
	online = true
	label = "AI · %s%s" % [prov, (" · " + mdl) if mdl != "" else ""]
	var g := get_node_or_null("/root/Game")
	if g:
		g.ai_online = true
	status_changed.emit()


func probe() -> void:
	if _probing:
		return
	_probing = true
	online = false
	label = "AI: checking..."
	status_changed.emit()
	var order: Array = ["local", "shared"] if cfg.provider == "auto" else [cfg.provider]
	for p in order:
		if p == "local":
			var r := await _http(LOCAL_URL + "/models", HTTPClient.METHOD_GET, "", [], 2.5)
			if r.ok:
				var j: Variant = JSON.parse_string(r.text)
				var id := ""
				if j is Dictionary and j.get("data") is Array and j.data.size() > 0:
					id = str(j.data[0].get("id", ""))
				_use_backend("local", LOCAL_URL, cfg.model if cfg.model != "" else id)
				warm()  # a local server unloads its model when idle; load it now so the first fusion is fast
				break
		elif p == "shared":
			var r := await _http(SHARED_URL + "/models", HTTPClient.METHOD_GET, "", [], 5.0)
			if r.ok:
				_use_backend("shared", SHARED_URL, "")
				break
		elif p == "custom" and cfg.url != "":
			_use_backend("custom", cfg.url, cfg.model, cfg.key)
			break
	if not online:
		label = "AI offline"
		var g := get_node_or_null("/root/Game")
		if g:
			g.ai_online = false
		status_changed.emit()
	_probing = false


## A tiny request so the local model is loaded before the player needs it.
func warm() -> void:
	if provider != "local" or warmed:
		return
	await complete([{"role": "user", "content": "ok"}], 0.0, 4, 150.0)
	warmed = true


## One chat completion; returns the model's text (JSON). "" on any failure (last_error says why).
func complete(messages: Array, temperature := 0.3, max_tokens := 300, timeout := 30.0) -> String:
	var msgs: Array = messages.duplicate(true)
	if msgs.size() > 0 and msgs[0].role == "system":
		msgs[0].content += SCHEMA_HINT
	var body := {"messages": msgs, "temperature": temperature, "max_tokens": max_tokens}
	if provider == "local":
		body["chat_template_kwargs"] = {"enable_thinking": false}  # a reasoning model takes ~50 s otherwise, 3 s with this
	else:
		body["response_format"] = {"type": "json_object"}
	if model != "":
		body["model"] = model
	var headers: PackedStringArray = ["Content-Type: application/json"]
	if api_key != "":
		headers.append("Authorization: Bearer " + api_key)
	var r := await _http(base + "/chat/completions", HTTPClient.METHOD_POST, JSON.stringify(body), headers, timeout)
	if not r.ok:
		last_error = "HTTP %d" % r.status if r.status > 0 else "no answer in time"
		return ""
	var j: Variant = JSON.parse_string(r.text)
	if j is Dictionary and j.get("choices") is Array and j.choices.size() > 0:
		return str(j.choices[0].get("message", {}).get("content", ""))
	last_error = "bad reply"
	return ""


func _build_index(g) -> void:
	_by_char = {}
	for w in g.lex:
		if w.length() < 2 or not g.freq_rank.has(w):
			continue
		var seen := {}
		for c in w:
			if not seen.has(c):
				seen[c] = true
				if not _by_char.has(c):
					_by_char[c] = []
				_by_char[c].append(w)
	for c in _by_char:
		_by_char[c].sort_custom(func(x, y): return g.freq_rank[x] < g.freq_rank[y])


## Retrieval for the model: common real words that contain any character of x.
func containing(g, x: String, n := 12) -> Array:
	if _by_char == null or _by_char.is_empty():
		_build_index(g)
	var out: Array = []
	for c in x:
		for w in _by_char.get(c, []).slice(0, n):
			if w != x and not out.has(w):
				out.append(w)
	return out.slice(0, n)


func _describe(g, x: String) -> String:
	return "%s (%s: %s)" % [x, g.pinyin(x), g.gloss(x)] if g.lex.has(x) else x


## Ask the model to fuse a + b. Returns Guardrail.validate()'s result, or {ok:false, reason: offline|timeout|network|...}.
func fuse(g, a: String, b: String, exclude: Array = [], level := 0) -> Dictionary:
	if not online:
		return {"ok": false, "reason": "offline", "detail": "no AI is connected"}
	thinking.emit(a, b)
	var shortlist: Array = (containing(g, a) + containing(g, b)).filter(func(w): return not exclude.has(w) and (level == 0 or level >= 9 or w.length() == 1 or (g.hsk_level.has(w) and g.hsk_level[w] <= level)))
	var user := "A: %s\nB: %s\n" % [_describe(g, a), _describe(g, b)]
	if level > 0 and level < 9:
		user += "Vocabulary level: the answer must be an HSK %d word or an easier one. If none fits, reply {\"result\":\"none\"}.\n" % level
	user += "Dictionary shortlist: %s" % " ".join(shortlist)
	if not exclude.is_empty():
		user += "\nAlready discovered from this pair (give something different): %s" % ", ".join(exclude)
	var messages: Array = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user}]
	var last := {"ok": false, "reason": "none", "detail": ""}
	for attempt in 3:
		var raw := await complete(messages, 0.0 if attempt == 0 else 0.6, 300, 30.0)
		if raw == "":
			return {"ok": false, "reason": "timeout" if last_error.contains("time") else "network", "detail": last_error}
		var v := Guardrail.validate(g, raw, a, b, exclude)
		if v.ok:
			v.attempts = attempt + 1
			return v
		last = v
		messages.append({"role": "assistant", "content": raw.substr(0, 400)})
		messages.append({"role": "user", "content": "Rejected: %s. Answer again with a different REAL, common Simplified Chinese word that exists in a standard dictionary." % v.detail})
	return last


# ---- shared recipe lock: the first accepted answer for a pair is stored on the website so every player gets the same result ----
func lock_get(k: String) -> Dictionary:
	var r := await _http("%s/recipe?k=%s" % [SHARED_URL, k.uri_encode()], HTTPClient.METHOD_GET, "", [], 2.5)
	if not r.ok:
		return {}
	var j: Variant = JSON.parse_string(r.text)
	return j if j is Dictionary and j.get("r") is String else {}


func lock_put(k: String, e: Dictionary) -> void:
	_http("%s/recipe" % SHARED_URL, HTTPClient.METHOD_POST, JSON.stringify({"k": k, "r": e.r, "type": e.type, "why": e.get("why", "")}), ["Content-Type: application/json"], 4.0)
