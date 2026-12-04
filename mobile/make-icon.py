"""Draw the Cinnabar app icon: a cinnabar-red tile with a cream 炉 (the title seal). Writes mobile/resources/icon.png (1024px)."""
from PIL import Image, ImageDraw, ImageFont
import os, sys

SIZE = 1024
RED, RED_DARK, CREAM = (232, 65, 47), (168, 38, 26), (239, 230, 210)
FONT = sys.argv[1] if len(sys.argv) > 1 else r"C:\Windows\Fonts\STKAITI.TTF"

img = Image.new("RGBA", (SIZE, SIZE), RED)
# a soft vertical shade so it reads as a seal, not a flat square
shade = Image.new("RGBA", (SIZE, SIZE))
d = ImageDraw.Draw(shade)
for y in range(SIZE):
    t = y / SIZE
    d.line([(0, y), (SIZE, y)], fill=(RED_DARK[0], RED_DARK[1], RED_DARK[2], int(90 * t)))
img = Image.alpha_composite(img, shade)

draw = ImageDraw.Draw(img)
font = ImageFont.truetype(FONT, 640)
text = "炉"
box = draw.textbbox((0, 0), text, font=font)
w, h = box[2] - box[0], box[3] - box[1]
draw.text(((SIZE - w) / 2 - box[0], (SIZE - h) / 2 - box[1] - 20), text, font=font, fill=CREAM)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "resources", "icon.png")
img.convert("RGB").save(out)
print("wrote", out, img.size)
