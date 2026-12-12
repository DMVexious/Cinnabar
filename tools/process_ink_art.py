"""Raw ink-wash PNGs (godot/art_raw) -> game WebPs (godot/art).

creature_* / person_*: the paper colour is removed with "colour to alpha" (keeps ink and red strokes, drops the cream
background), cropped to the figure. scene_*: resized only. Usage: python tools/process_ink_art.py [name_prefix]
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent / "godot"
RAW, OUT = ROOT / "art_raw", ROOT / "art"
MAX = {"creature": 768, "person": 512, "scene": 1280, "fighter": 768, "vfx": 512, "icon": 192, "npc": 640, "map": 1536, "ground": 512, "bld": 1024, "prop": 640}
DIR = {"creature": "creatures", "person": "people", "scene": "scenes", "fighter": "fighters", "vfx": "vfx", "icon": "icons", "npc": "npcs", "map": "maps", "ground": "ground", "bld": "buildings", "prop": "props"}
NOISE = 0.11  # alpha below this is paper texture, not ink


BG_DIST = 0.075  # a pixel this close to the paper colour can be background


def silhouette(a: np.ndarray, paper: np.ndarray):
    """1 inside the figure, 0 outside: paper-coloured pixels connected to the image border are background.
    Pale parts of a figure (a white lion, a white robe) are not near-paper *and* border-connected, so they stay opaque."""
    near = np.abs(a - paper).max(axis=2) < BG_DIST
    lab, _ = ndimage.label(near)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, border[border > 0])
    fg = ~bg
    fg = ndimage.binary_opening(fg, iterations=2)  # drop paper-fibre specks
    fg = ndimage.binary_fill_holes(fg)
    wide = ndimage.binary_dilation(fg, iterations=6)  # ink strokes always sit inside this; paper texture outside it is dropped
    return ndimage.gaussian_filter(fg.astype(np.float32), 1.6), ndimage.gaussian_filter(wide.astype(np.float32), 2.0)


def color_to_alpha(img: Image.Image, solid=True) -> Image.Image:
    """solid=True keeps pale areas of the figure opaque (creatures, people, fighters); False is for effects and icons."""
    a = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    paper = np.median(border, axis=0)
    # per channel: how far the pixel is from the paper colour, relative to the room available in that direction
    below = np.clip((paper - a) / np.maximum(paper, 1e-3), 0, 1)
    above = np.clip((a - paper) / np.maximum(1 - paper, 1e-3), 0, 1)
    alpha = np.maximum(below, above).max(axis=2)
    alpha = np.clip((alpha - NOISE) / (1 - NOISE), 0, 1)
    safe = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.clip((a - paper) / safe + paper, 0, 1)
    if solid:
        soft, wide = silhouette(a, paper)
        m = soft[..., None]
        rgb = m * a + (1 - m) * rgb
        alpha = np.maximum(alpha * wide, soft)
    rgba = np.dstack([rgb, alpha])
    return Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA")


def crop_to_figure(im: Image.Image, pad=12) -> Image.Image:
    box = Image.fromarray((np.asarray(im)[..., 3] > 18).astype(np.uint8) * 255).getbbox()
    if not box:
        return im
    l, t, r, b = box
    return im.crop((max(l - pad, 0), max(t - pad, 0), min(r + pad, im.width), min(b + pad, im.height)))


def main() -> None:
    prefix = sys.argv[1] if len(sys.argv) > 1 else ""
    for src in sorted(RAW.glob(f"{prefix}*.png")):
        kind, _, name = src.stem.partition("_")
        if kind not in MAX:
            continue
        im = Image.open(src)
        if kind not in ("scene", "map", "ground"):
            im = crop_to_figure(color_to_alpha(im, solid=kind in ("creature", "person", "fighter", "npc", "bld", "prop")))
        else:
            im = im.convert("RGB")
        im.thumbnail((MAX[kind], MAX[kind]), Image.LANCZOS)
        dst = OUT / DIR[kind] / f"{name}.webp"
        dst.parent.mkdir(parents=True, exist_ok=True)
        im.save(dst, "WEBP", quality=86, method=4)  # method 6 is pathologically slow on RGBA
        print(f"{src.name:34s} -> {dst.relative_to(ROOT)}  {im.size}  {dst.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
