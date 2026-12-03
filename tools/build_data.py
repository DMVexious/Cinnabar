"""
Build the game's data files from open datasets.

Usage:  python tools/build_data.py <raw_dir>

<raw_dir> must contain:
  mmah_dict.txt      Make Me a Hanzi dictionary.txt   (decompositions + etymology hints, LGPL)
  mmah_graphics.txt  Make Me a Hanzi graphics.txt     (stroke SVG paths, Arphic Public License)
  cedict.js          CC-CEDICT (as shipped in npm `hanzi`, CC BY-SA 4.0)
  subtlex.txt        SUBTLEX-CH word frequencies (GBK)
  hsk.json           drkameleon/complete-hsk-vocabulary complete.json (MIT)

Outputs (all plain JS so the game opens without a build step):
  data/lexicon.js    every CEDICT word (1-4 hanzi): pinyin + short gloss  -> AI guardrail + codex
  data/recipes.js    deterministic fusion recipes (FORM + WORD), etymology hints, puzzle targets
  data/strokes/*.json stroke paths for common characters (lazy-loaded for brush animation)
"""
import json, os, re, sys, collections
sys.stdout.reconfigure(encoding="utf-8")

RAW = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data")
os.makedirs(os.path.join(OUT, "strokes"), exist_ok=True)

STARTERS = list("人口木日月水火土女子心山")

# Radical variants -> the standalone character a player actually holds.
VARIANT = {
    "亻": "人", "氵": "水", "冫": "冰", "扌": "手", "忄": "心", "灬": "火", "艹": "草",
    "讠": "言", "钅": "金", "饣": "食", "纟": "丝", "礻": "示", "衤": "衣", "刂": "刀",
    "犭": "犬", "辶": "走", "⺮": "竹", "罒": "网", "疒": "病", "彳": "行", "宀": "家",
    "⺼": "肉", "𠂉": "人", "⺈": "刀", "攵": "文", "爫": "手", "⻊": "足", "⺶": "羊",
    "王": "王", "⺌": "小", "龵": "手", "耂": "老", "⺊": "卜", "䒑": "草", "覀": "西",
    "罓": "网", "⻗": "雨", "旡": "无", "牜": "牛", "⺧": "牛", "糹": "丝", "訁": "言",
}

def is_han(s):
    return all("㐀" <= c <= "鿿" or "\U00020000" <= c <= "\U0002ffff" for c in s)

# ---------- pinyin numeric -> tone marks ----------
TONES = {"a": "āáǎà", "e": "ēéěè", "i": "īíǐì", "o": "ōóǒò", "u": "ūúǔù", "ü": "ǖǘǚǜ"}
def mark(syl):
    syl = syl.replace("u:", "ü").replace("v", "ü")
    m = re.match(r"^([a-zü]+)([1-5])$", syl, re.I)
    if not m:
        return syl
    base, t = m.group(1), int(m.group(2))
    if t == 5:
        return base
    low = base.lower()
    if "a" in low: i = low.index("a")
    elif "e" in low: i = low.index("e")
    elif "ou" in low: i = low.index("o")
    else:
        i = max(low.rfind(v) for v in "iouü")
    if i < 0:
        return base  # syllabic m / ng / r
    v = low[i]
    return base[:i] + TONES[v][t - 1] + base[i + 1:]
def pinyin(numeric):
    return " ".join(mark(s) for s in numeric.split())

# ---------- frequency ----------
freq = {}
with open(os.path.join(RAW, "subtlex.txt"), encoding="gbk", errors="ignore") as f:
    for line in f:
        p = line.strip().split("\t")
        if len(p) > 2 and is_han(p[0]):
            try: freq[p[0]] = int(p[1])
            except ValueError: pass
rank = {w: i for i, w in enumerate(sorted(freq, key=lambda w: -freq[w]))}

hsk = {}
for e in json.load(open(os.path.join(RAW, "hsk.json"), encoding="utf-8")):
    lv = [int(re.sub(r"\D", "", l) or 7) for l in e["level"] if l.startswith("new")]
    hsk[e["simplified"]] = min(lv) if lv else 7

# ---------- CC-CEDICT ----------
lex = {}
txt = open(os.path.join(RAW, "cedict.js"), encoding="utf-8").read()
for line in txt.splitlines():
    m = re.match(r"^(\S+) (\S+) \[([^\]]+)\] /(.+)/\s*$", line)
    if not m:
        continue
    simp, py, gloss = m.group(2), m.group(3), m.group(4)
    if not (1 <= len(simp) <= 4 and is_han(simp)):
        continue
    glosses = [g for g in gloss.split("/") if g and not g.startswith(("variant of", "old variant", "see ", "CL:", "surname ", "Taiwan pr."))]
    if not glosses:
        continue
    g = "; ".join(glosses[:2])
    g = re.sub(r"\[[^\]]*\]", "", g)
    g = g[:70]
    if py.lower() != py and simp in lex:   # skip proper-noun readings if we already have one
        continue
    if simp not in lex or (lex[simp][0] != lex[simp][0].lower() and py == py.lower()):
        lex[simp] = (pinyin(py), g)

def common(w):
    return w in hsk or rank.get(w, 10**9) < 25000

# ---------- Make Me a Hanzi decompositions ----------
mm = {}
for line in open(os.path.join(RAW, "mmah_dict.txt"), encoding="utf-8"):
    d = json.loads(line)
    mm[d["character"]] = d
ids_to_char = {}
for c, d in mm.items():
    ids_to_char.setdefault(d["decomposition"], c)

def norm(comp):
    comp = VARIANT.get(comp, comp)
    if len(comp) == 1 and is_han(comp):
        return comp
    if comp in ids_to_char:           # nested IDS like ⿰木木 -> 林
        c = ids_to_char[comp]
        return VARIANT.get(c, c)
    return None

def split_ids(ids):
    """Split '⿱木⿰木木' into its two top-level operands."""
    if not ids or ids[0] not in "⿰⿱⿵⿶⿷⿸⿹⿺⿻⿴":
        return None
    def take(i):
        if ids[i] in "⿰⿱⿵⿶⿷⿸⿹⿺⿻⿴": a = take(i + 1); return take(a)
        if ids[i] in "⿲⿳": a = take(i + 1); b = take(a); return take(b)
        return i + 1
    try:
        a_end = take(1)
        b_end = take(a_end)
    except IndexError:
        return None
    if b_end != len(ids):
        return None
    return ids[1:a_end], ids[a_end:b_end]

recipes = collections.defaultdict(list)   # "A|B" sorted -> [(result, type, score)]
def add(a, b, r, typ, score):
    if a == r or b == r:
        return
    key = "|".join(sorted([a, b]))
    if any(x[0] == r for x in recipes[key]):
        return
    recipes[key].append((r, typ, score))

hints = {}
for c, d in mm.items():
    if not (len(c) == 1 and c in lex and common(c)):
        continue
    ety = d.get("etymology") or {}
    if ety.get("hint"):
        hints[c] = ety["hint"].replace("\xa0", " ")
    parts = split_ids(d["decomposition"])
    if not parts:
        continue
    a, b = norm(parts[0]), norm(parts[1])
    if a and b and a in lex and b in lex:
        ideo = ety.get("type") == "ideographic"
        add(a, b, c, "FORM", (0 if ideo else 1, rank.get(c, 10**6)))

# Triple-stacks the IDS parser can't see (品 晶 森 淼 鑫 焱 犇 磊 众 轰...)
for c, d in mm.items():
    ids = d["decomposition"]
    if len(ids) == 5 and ids[0] in "⿱⿰" and ids[2] in "⿱⿰" and ids[1] == ids[3] == ids[4] and c in lex:
        x = VARIANT.get(ids[1], ids[1])
        pair = ids_to_char.get(ids[2:], None)
        if pair and pair in lex:
            add(x, pair, c, "FORM", (0, rank.get(c, 10**6)))
        add(x, x + x, c, "FORM", (0, rank.get(c, 10**6)))

# Compound words: every split of a common 2-4 char word.
for w, (py, g) in lex.items():
    if len(w) < 2 or not common(w):
        continue
    for i in range(1, len(w)):
        a, b = w[:i], w[i:]
        if a in lex and b in lex:
            add(a, b, w, "WORD", (2, rank.get(w, 10**6)))

# Hand-curated MEANING links (ideas that relate but don't share strokes).
CURATED = [
    ("水", "冷", "冰", "Cold water freezes into ice."),
    ("云", "水", "雨", "Clouds heavy with water fall as rain."),
    ("火", "木", "炭", "Wood burned by fire becomes charcoal."),
    ("水", "火", "汽", "Fire boils water into steam."),
    ("日", "水", "云", "The sun lifts water into the sky as clouds."),
    ("土", "水", "泥", "Earth soaked with water becomes mud."),
    ("人", "心", "爱", "A person with a full heart loves."),
    ("火", "土", "石", "Earth baked by fire hardens into stone."),
    ("石", "火", "金", "Fire smelts metal out of stone."),
    ("日", "日", "昌", "Two suns: prosperity and brilliance."),
    ("雨", "电", "雷", "Rain and lightning bring thunder."),
    ("雨", "冷", "雪", "Rain in the cold falls as snow."),
    ("木", "火", "灰", "Burnt wood leaves ash."),
    ("子", "子", "孙", "Children of children are grandchildren."),
    ("人", "土", "坐", "Two people on the ground: to sit."),
    ("山", "火", "火山", "A mountain of fire is a volcano."),
    ("月", "夜", "梦", "Moonlit nights bring dreams."),
    ("口", "心", "说", "What the mouth says comes from the heart."),
    ("女", "心", "情", "Feelings of the heart."),
    ("水", "冰", "冷", "Ice water is cold."),
    ("天", "水", "雨", "Water from the sky is rain."),
    ("云", "电", "雷", "Charged clouds roar with thunder."),
    ("火", "日", "热", "Fire and sun: heat."),
    ("土", "土", "地", "Earth upon earth: the ground."),
    ("口", "口", "吵", "Many mouths make noise."),
    ("人", "人", "从", "One person following another."),
]
curated_notes = {}
for a, b, r, note in CURATED:
    key = "|".join(sorted([a, b]))
    recipes[key] = [x for x in recipes[key] if x[0] != r]
    recipes[key].append((r, "MEANING", (0.5, 0)))
    curated_notes[f"{key}>{r}"] = note

out_recipes = {}
for k, lst in recipes.items():
    lst.sort(key=lambda x: x[2])
    out_recipes[k] = [[r, t[0]] for r, t, _ in lst[:3]]   # F / W / M

# ---------- splits (拆): any char -> its two components ----------
splits = {}
for c, d in mm.items():
    if c not in lex: continue
    parts = split_ids(d["decomposition"])
    if parts:
        a, b = norm(parts[0]), norm(parts[1])
        if a and b and a in lex and b in lex and a != c and b != c:
            splits[c] = [a, b]
for w in lex:
    if 2 <= len(w) <= 4:
        splits.setdefault(w, list(w))

# ---------- reachability & puzzles ----------
depth = {s: 0 for s in STARTERS}
parent = {}
frontier = list(STARTERS)
while frontier:
    nxt = []
    for c in list(frontier):
        for p in splits.get(c, []):
            if p not in depth:
                depth[p] = depth[c] + 1
                parent[p] = ("split", c)
                frontier.append(p)
    have = list(depth)
    for a in frontier:
        for b in have:
            for r, t in out_recipes.get("|".join(sorted([a, b])), []):
                if r not in depth:
                    depth[r] = max(depth[a], depth[b]) + 1
                    parent[r] = (a, b)
                    nxt.append(r)
    frontier = nxt
reachable = set(depth)

def path_len(r, seen=None):
    seen = seen or set()
    if r in STARTERS or r in seen: return 0
    seen.add(r)
    a, b = parent[r]
    if a == "split":
        return 1 + path_len(b, seen)
    return 1 + path_len(a, seen) + path_len(b, seen)

puzzle_pool = []
for r in reachable:
    if r in STARTERS or parent[r][0] == "split": continue
    lvl = hsk.get(r)
    if lvl is None or lvl > 6: continue
    n = path_len(r)
    if 1 <= n <= 8:
        puzzle_pool.append((n, rank.get(r, 10**6), r, lvl > 4))
puzzle_pool.sort()
PUZZLES = []
seen_steps = collections.Counter()
for n, _, r, hi in puzzle_pool:
    if seen_steps[(hi, n)] < 8:   # HSK 1-4 and 5-6 have separate caps
        seen_steps[(hi, n)] += 1
        PUZZLES.append({"t": r, "par": n})

# ---------- emit ----------
def js(name, obj):
    return f"window.{name} = " + json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + ";\n"

lex_lines = "\n".join(f"{w}\t{p}\t{g}" for w, (p, g) in lex.items())
with open(os.path.join(OUT, "lexicon.js"), "w", encoding="utf-8") as f:
    f.write("// CC-CEDICT (CC BY-SA 4.0, https://cc-cedict.org) - word\\tpinyin\\tgloss\n")
    f.write("window.LEXICON_RAW = " + json.dumps(lex_lines, ensure_ascii=False) + ";\n")
    f.write(js("HSK_LEVEL", {w: l for w, l in hsk.items() if w in lex}))
    f.write(js("FREQ_RANK", {w: r for w, r in rank.items() if w in lex and r < 30000}))

with open(os.path.join(OUT, "recipes.js"), "w", encoding="utf-8") as f:
    f.write("// Generated by tools/build_data.py from Make Me a Hanzi (LGPL) + CC-CEDICT + SUBTLEX-CH\n")
    f.write(js("STARTERS", STARTERS))
    f.write(js("RECIPES", out_recipes))
    f.write(js("CURATED_NOTES", curated_notes))
    f.write(js("ETYMOLOGY", {c: h for c, h in hints.items() if c in reachable or c in lex and common(c)}))
    f.write(js("VARIANTS", VARIANT))
    f.write(js("PUZZLES", PUZZLES))
    f.write(js("SPLITS", {c: v for c, v in splits.items() if len(c) == 1 and (common(c) or c in reachable)}))

# strokes for every common single character we might show
want = {c for c in lex if len(c) == 1 and common(c)} | {c for w in reachable for c in w}
n_strokes = 0
for line in open(os.path.join(RAW, "mmah_graphics.txt"), encoding="utf-8"):
    d = json.loads(line)
    if d["character"] in want:
        with open(os.path.join(OUT, "strokes", f"{ord(d['character']):x}.json"), "w", encoding="utf-8") as f:
            json.dump({"s": d["strokes"], "m": d["medians"]}, f, separators=(",", ":"))
        n_strokes += 1

print(f"lexicon {len(lex)} | recipe pairs {len(out_recipes)} | reachable from starters {len(reachable)}")
print(f"puzzles {len(PUZZLES)} | stroke files {n_strokes}")
print("sample:", {k: out_recipes.get(k) for k in ["日|月", "木|木", "人|木", "女|子", "山|火", "水|每", "木|林"]})
print("puzzles:", " ".join(f"{p['t']}({p['par']})" for p in PUZZLES))
