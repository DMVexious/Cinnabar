"""Bundle the Google Fonts the game uses so it works fully offline, and fetch their licence files.

Run once from the project folder:   python tools/fetch-fonts.py
It downloads the font files (woff2) and the SIL OFL licence text of each family into fonts/, writes css/fonts.css,
and prints what to change in index.html (replace the two Google Fonts <link> tags with <link rel="stylesheet" href="css/fonts.css">).
Noto Serif SC and Ma Shan Zheng are large (Chinese glyphs): expect tens of MB in total. Check the size before shipping the app.
Source: fonts.googleapis.com and github.com/google/fonts (OFL.txt files). Needs an internet connection.
"""
import os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = os.path.join(ROOT, "fonts")
CSS_URL = ("https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&family=Noto+Serif+SC:wght@400;700;900"
           "&family=Space+Grotesk:wght@400;500;700&family=JetBrains+Mono:wght@400;700&display=swap")
OFL = {"masahanzheng": "Ma Shan Zheng", "notoserifsc": "Noto Serif SC", "spacegrotesk": "Space Grotesk", "jetbrainsmono": "JetBrains Mono"}
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"}  # so Google serves woff2

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()

os.makedirs(FONTS, exist_ok=True)
css = get(CSS_URL).decode("utf8")
out, n = [], 0
for m in re.finditer(r"url\((https://[^)]+\.woff2)\)", css):
    url = m.group(1)
    name = f"f{n:03d}.woff2"; n += 1
    with open(os.path.join(FONTS, name), "wb") as f: f.write(get(url))
    css = css.replace(url, "../fonts/" + name)
    print("font", n, name)
with open(os.path.join(ROOT, "css", "fonts.css"), "w", encoding="utf8") as f: f.write(css)
for folder, label in OFL.items():
    try:
        with open(os.path.join(FONTS, f"OFL-{folder}.txt"), "wb") as f: f.write(get(f"https://raw.githubusercontent.com/google/fonts/main/ofl/{folder}/OFL.txt"))
        print("licence", label)
    except Exception as e:
        print("COULD NOT FETCH the licence for", label, "-", e, "(get OFL.txt from github.com/google/fonts/tree/main/ofl/" + folder + ")")
print("\nDone:", n, "font files. Now edit index.html: replace the two fonts.googleapis.com <link> tags with")
print('  <link rel="stylesheet" href="css/fonts.css">')
print("then copy fonts/ and css/fonts.css into the app (mobile/copy-web.cjs).")
