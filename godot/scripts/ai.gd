extends Node
## AI forging: when a pair has no recipe on record, a language model proposes a word and the Guardrail checks it.
## Backends (user://ai.json "provider"):
##   shared  default: the website free Groq proxy (https://cinnabar-snowy.vercel.app/api/shared; the key stays on Vercel)
##   custom  advanced: any OpenAI-compatible URL + model (+ key)
## Old saves that picked "auto" or "local" (this-PC server) are moved to shared. Every call is capped at CALL_SEC.
## Autoload "Ai". Game finds it by name, so tests that load game.gd alone still run without it.

signal status_changed
signal thinking(a: String, b: String)

const SHARED_URL := "https://cinnabar-snowy.vercel.app/api/shared"
const CFG_PATH := "user://ai.json"
const PROVIDERS := ["shared", "custom"]
const CALL_SEC := 6.0  # the whole AI answer (all retries) must arrive within this, or the pair just fizzles
const MAX_TEMP := 0.2  # low temperature: the same pair should give the same, sensible word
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
var provider := ""  # shared | custom
var model := ""
var base := ""
var api_key := ""
var label := "AI: checking..."
var cfg := {"provider": "shared", "url": "", "model": "", "key": ""}
var last_error := ""
var _by_char: Dictionary
var _probing := false
var held_off := false  # tests: set_offline() keeps a late connection check from switching the AI back on
var proxy_host := ""
var proxy_port := 0


func _ready() -> void:
	if FileAccess.file_exists(CFG_PATH):
		var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(CFG_PATH))
		if d is Dictionary:
			cfg.merge(d, true)
	if migrate(cfg):
		save_cfg()
	_find_proxy()
	var t := Timer.new()  # offline: look again every minute (a proxy may have been switched on)
	t.wait_time = RETRY_SEC
	t.autostart = true
	t.timeout.connect(_retry_tick)
	add_child(t)
	probe()


## Older builds could pick "auto" or "local" (an AI server on this PC). Both now mean the shared AI. True if changed.
static func migrate(c: Dictionary) -> bool:
	if c.get("provider", "") in PROVIDERS:
		return false
	c["provider"] = "shared"
	return true


## Use the same proxy as the browser: ai.json "proxy", then HTTPS_PROXY / HTTP_PROXY, then the Windows system proxy.
## Where the website is only reachable through a proxy, Godot would otherwise never reach the shared AI.
func _find_proxy() -> void:
	var p := str(cfg.get("proxy", ""))
	for v in ["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy"]:
		if p == "":
			p = OS.get_environment(v)
	if p == "" and OS.get_name() == "Windows":
		var out: Array = []
		OS.execute("reg", ["query", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings"], out)
		var txt: String = "\n".join(PackedStringArray(out))
		if RegEx.create_from_string("ProxyEnable\\s+REG_DWORD\\s+0x1\\b").search(txt):
			p = parse_proxy_server(txt)
	var hp := split_proxy(p)
	proxy_host = hp[0]
	proxy_port = hp[1]


## "ProxyServer    REG_SZ    127.0.0.1:10808" or "...    http=h:1;https=h:2" -> the https (or only) address.
static func parse_proxy_server(reg_text: String) -> String:
	for line in reg_text.split("\n"):
		if line.strip_edges().begins_with("ProxyServer"):
			var v := line.strip_edges().get_slice("REG_SZ", 1).strip_edges()
			for part in v.split(";"):
				if part.begins_with("https="):
					return part.trim_prefix("https=")
			var first: String = v.split(";")[0]
			return first.get_slice("=", 1) if first.contains("=") else first
	return ""


## "http://127.0.0.1:10808/" -> ["127.0.0.1", 10808]; anything unusable -> ["", 0].
static func split_proxy(p: String) -> Array:
	p = p.strip_edges()
	if p.contains("://"):
		if p.begins_with("socks"):
			return ["", 0]  # Godot speaks HTTP proxies only
		p = p.get_slice("://", 1)
	p = p.trim_suffix("/")
	var i := p.rfind(":")
	if i <= 0 or not p.substr(i + 1).is_valid_int():
		return ["", 0]
	return [p.substr(0, i), p.substr(i + 1).to_int()]


func save_cfg() -> void:
	var f := FileAccess.open(CFG_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(cfg))


## One HTTP request with a hard time limit. Returns {ok, status, text}.
func _http(url: String, method: int, body := "", headers: PackedStringArray = [], timeout := 8.0) -> Dictionary:
	var req := HTTPRequest.new()
	req.timeout = timeout
	if proxy_host != "" and not (url.contains("://127.") or url.contains("://localhost")):  # a server on this PC needs no proxy
		req.set_http_proxy(proxy_host, proxy_port)
		req.set_https_proxy(proxy_host, proxy_port)
	add_child(req)
	var err := req.request(url, headers, method, body)
	if err != OK:
		req.queue_free()
		return {"ok": false, "status": 0, "text": ""}
	var r: Array = await req.request_completed
	req.queue_free()
	var code: int = r[1]
	return {"ok": r[0] == HTTPRequest.RESULT_SUCCESS and code >= 200 and code < 300, "status": code, "text": (r[3] as PackedByteArray).get_string_from_utf8()}


## Tests: no AI from now on, even if a connection check is still running (it would switch it back on).
func set_offline() -> void:
	held_off = true
	online = false
	var g := get_node_or_null("/root/Game")
	if g:
		g.ai_online = false


func _use_backend(prov: String, url: String, mdl: String, key := "") -> void:
	if held_off:
		return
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


## Local proxy ports to try when the shared server is blocked: v2rayN (mixed / http), Clash (mixed), Clash Verge, plain SOCKS-style 1080.
const PROXY_PORTS := [10808, 10809, 7890, 7897, 1080]
const RETRY_SEC := 60.0
var status := "Checking the AI…"  # one full sentence for Settings; label is the short form for the top bar
var via_proxy := ""


## Finds a working backend. Shared: the saved / system proxy first, then direct, then common local proxy ports;
## the first proxy that answers is remembered in ai.json "proxy". While offline it tries again every RETRY_SEC.
func probe() -> void:
	if _probing:
		return
	_probing = true
	online = false
	label = "AI: checking..."
	status = "Checking the AI…"
	status_changed.emit()
	if cfg.provider == "custom" and str(cfg.url) != "":
		_use_backend("custom", str(cfg.url).strip_edges().trim_suffix("/"), str(cfg.model), str(cfg.key))
		status = "AI connected (your server %s)" % str(cfg.url)
	else:
		var routes: Array = []  # "" = direct, else "host:port"
		if proxy_host != "":
			routes.append("%s:%d" % [proxy_host, proxy_port])
		routes.append("")
		for port in PROXY_PORTS:
			var hp := "127.0.0.1:%d" % port
			if not routes.has(hp):
				routes.append(hp)
		for route in routes:
			var hp := split_proxy(route) if route != "" else ["", 0]
			proxy_host = hp[0]
			proxy_port = hp[1]
			var r := await _http(SHARED_URL + "/models", HTTPClient.METHOD_GET, "", [], 5.0 if route == "" else 3.0)
			if r.ok:
				via_proxy = route
				_use_backend("shared", SHARED_URL, "")
				label = "AI · shared" + (" · via proxy" if route != "" else "")
				status = "AI connected" + ((" (via proxy %s)" % route) if route != "" else "")
				if route != "" and str(cfg.get("proxy", "")) != route:
					cfg["proxy"] = route
					save_cfg()
				break
			last_error = "HTTP %d" % r.status if r.status > 0 else "no answer in time"
		if not online:
			proxy_host = ""
			proxy_port = 0
	if not online:
		label = "AI unreachable · click to retry"
		status = "AI unreachable: this network blocks the shared server. Set a proxy or a custom server in Settings."
		var g := get_node_or_null("/root/Game")
		if g:
			g.ai_online = false
	print("[AI] ", status)
	status_changed.emit()
	_probing = false


func _retry_tick() -> void:
	if not online and not _probing and not held_off:
		probe()


## One chat completion; returns the model's text (JSON). "" on any failure (last_error says why).
## Temperature is capped at MAX_TEMP and the wait at CALL_SEC, so a stalled server never holds the game.
func complete(messages: Array, temperature := 0.0, max_tokens := 300, timeout := CALL_SEC, seed := 7) -> String:
	var msgs: Array = messages.duplicate(true)
	if msgs.size() > 0 and msgs[0].role == "system" and msgs[0].content == SYSTEM:  # the fuse schema only: the judge has its own fields
		msgs[0].content += SCHEMA_HINT
	var body := {"messages": msgs, "temperature": minf(temperature, MAX_TEMP), "max_tokens": max_tokens, "seed": seed,
		"response_format": {"type": "json_object"}}
	if model != "":
		body["model"] = model
	var headers: PackedStringArray = ["Content-Type: application/json"]
	if api_key != "":
		headers.append("Authorization: Bearer " + api_key)
	var r := await _http(base + "/chat/completions", HTTPClient.METHOD_POST, JSON.stringify(body), headers, minf(timeout, CALL_SEC))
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
	var last := {"ok": false, "reason": "timeout", "detail": "the AI took too long"}
	var t0 := Time.get_ticks_msec()
	for attempt in 3:  # like the web: one time budget for all tries, then the pair fizzles
		var left := CALL_SEC - (Time.get_ticks_msec() - t0) / 1000.0
		if attempt > 0 and left < 1.5:
			break
		var raw := await complete(messages, 0.0 if attempt == 0 else MAX_TEMP, 300, maxf(1.5, left))
		if raw == "":
			return {"ok": false, "reason": "timeout" if last_error.contains("time") else "network", "detail": last_error}
		var v := check(g, raw, a, b, exclude, level)
		if v.ok:
			v.attempts = attempt + 1
			return v
		last = v
		if v.reason == "none":  # the model says nothing fits: trust that, the pair simply fizzles
			break
		messages.append({"role": "assistant", "content": raw.substr(0, 400)})
		messages.append({"role": "user", "content": "Rejected: %s. Answer again with a different REAL, common Simplified Chinese word that exists in a standard dictionary and clearly comes from combining A and B, or reply {\"result\":\"none\"}." % v.detail})
	return last


## The guardrail plus two checks: the word must be allowed at the player level (single characters always are,
## as forge_allowed) and plausibly made from the two parts (Guardrail.plausible). Otherwise it is refused.
static func check(g, raw: String, a: String, b: String, exclude: Array, level: int) -> Dictionary:
	var v := Guardrail.validate(g, raw, a, b, exclude)
	if not v.ok:
		return v
	var r: String = v.result
	if level > 0 and level < 9 and r.length() > 1 and int(g.hsk_level.get(r, 99)) > level:
		return {"ok": false, "reason": "highhsk", "detail": "\"%s\" is above HSK %d" % [r, level], "level": int(g.hsk_level.get(r, 9))}
	if not Guardrail.plausible(g, a, b, r, v.link):
		return {"ok": false, "reason": "implausible", "detail": "\"%s\" has no clear link to %s or %s" % [r, a, b]}
	return v


# ---- shared recipe lock: the first accepted answer for a pair is stored on the website so every player gets the same result ----
func lock_get(k: String) -> Dictionary:
	var r := await _http("%s/recipe?k=%s" % [SHARED_URL, k.uri_encode()], HTTPClient.METHOD_GET, "", [], 2.0)
	if not r.ok:
		return {}
	var j: Variant = JSON.parse_string(r.text)
	return j if j is Dictionary and j.get("r") is String else {}


func lock_put(k: String, e: Dictionary) -> void:
	_http("%s/recipe" % SHARED_URL, HTTPClient.METHOD_POST, JSON.stringify({"k": k, "r": e.r, "type": e.type, "why": e.get("why", "")}), ["Content-Type: application/json"], 4.0)
