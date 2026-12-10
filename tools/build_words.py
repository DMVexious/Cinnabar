"""Builds api/shared/words.txt (every 1-4 hanzi CC-CEDICT entry, one per line) for the recipe lock's server-side check.
Run after data/lexicon.js changes:  python tools/build_words.py"""
import json, re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / "data" / "lexicon.js").read_text(encoding="utf8")
raw = json.loads(re.search(r'LEXICON_RAW = (".*?");\n', src, re.S).group(1))
han = re.compile(r"^[㐀-鿿]{1,4}$")
words = sorted({l.split("\t")[0] for l in raw.split("\n") if han.match(l.split("\t")[0])})
assert "冰" in words and "明" in words and len(words) > 50000
open(root / "api" / "shared" / "words.txt", "w", encoding="utf8", newline="\n").write("\n".join(words))
print(len(words), "words")
