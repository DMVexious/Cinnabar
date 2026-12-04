"""Install mobile/resources/icon.png as the Android launcher icon (legacy + round + adaptive foreground).
Run after `npx cap add android` (the android/ folder is generated, so the icon is applied each time it is created)."""
from PIL import Image, ImageDraw
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "resources", "icon.png")
RES = os.path.join(HERE, "android", "app", "src", "main", "res")
LEGACY = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
FOREGROUND = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}

if not os.path.isdir(RES):
    raise SystemExit("android/ not found: run `npx cap add android` first")
icon = Image.open(SRC).convert("RGBA")

def round_mask(im):
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).ellipse((0, 0, im.size[0] - 1, im.size[1] - 1), fill=255)
    out = im.copy(); out.putalpha(m); return out

for dens, px in LEGACY.items():
    d = os.path.join(RES, f"mipmap-{dens}"); os.makedirs(d, exist_ok=True)
    small = icon.resize((px, px), Image.LANCZOS)
    small.convert("RGB").save(os.path.join(d, "ic_launcher.png"))
    round_mask(small).save(os.path.join(d, "ic_launcher_round.png"))
for dens, px in FOREGROUND.items():
    d = os.path.join(RES, f"mipmap-{dens}"); os.makedirs(d, exist_ok=True)
    icon.resize((px, px), Image.LANCZOS).save(os.path.join(d, "ic_launcher_foreground.png"))
print("launcher icon installed in", RES)
