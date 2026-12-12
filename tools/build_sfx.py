"""Copies the chosen CC0 Kenney sounds (godot/audio_raw/*) into godot/audio/sfx/<cue>_<n>.ogg and writes manifest.json.
Packs: Kenney Impact Sounds, Interface Sounds, RPG Audio (all CC0, kenney.nl). Usage: python tools/build_sfx.py"""
import glob, json, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "godot"
RAW, OUT = ROOT / "audio_raw", ROOT / "audio" / "sfx"
IMP, UI, RPG = "impact-sounds", "interface-sounds", "rpg-audio"
# cue -> (globs, volume dB)
CUES = {
    "pickup": ([f"{UI}/**/select_00[1-3].ogg"], -8), "drop": ([f"{UI}/**/drop_00[1-3].ogg"], -8), "charge": ([f"{UI}/**/maximize_00[1-2].ogg"], -9),
    "fuse": ([f"{IMP}/**/impactBell_heavy_00[0-2].ogg"], -5), "reveal": ([f"{RPG}/**/bookOpen*.ogg", f"{IMP}/**/impactBell_heavy_003.ogg"], -6),
    "stamp": ([f"{IMP}/**/impactWood_heavy_00[0-2].ogg"], -3), "levelup": ([f"{UI}/**/confirmation_00[1-2].ogg", f"{IMP}/**/impactBell_heavy_004.ogg"], -4),
    "quest": ([f"{RPG}/**/handleCoins*.ogg"], -5), "split": ([f"{RPG}/**/knifeSlice*.ogg"], -6), "fizzle": ([f"{UI}/**/error_00[1-3].ogg"], -8),
    "known": ([f"{UI}/**/tick_00[1-3].ogg"], -9), "route": ([f"{UI}/**/switch_00[1-3].ogg"], -7), "right": ([f"{UI}/**/confirmation_00[3-4].ogg"], -6),
    "wrong": ([f"{UI}/**/error_00[4-6].ogg"], -8), "hit": ([f"{IMP}/**/impactPunch_medium_00[0-2].ogg"], -3), "hit_heavy": ([f"{IMP}/**/impactPunch_heavy_00[0-2].ogg"], -2),
    "hurt": ([f"{IMP}/**/impactSoft_heavy_00[0-2].ogg"], -3), "clink": ([f"{IMP}/**/impactMetal_light_00[0-2].ogg"], -5), "crit": ([f"{IMP}/**/impactGlass_heavy_00[0-2].ogg"], -4),
    "roar": ([f"{IMP}/**/impactPlate_heavy_00[0-2].ogg"], -3), "telegraph": ([f"{RPG}/**/creak*.ogg"], -6), "danger": ([f"{IMP}/**/impactBell_heavy_00[0-1].ogg"], -6),
    "win": ([f"{UI}/**/confirmation_00[1-4].ogg"], -4), "lose": ([f"{IMP}/**/impactPlate_heavy_00[3-4].ogg"], -4), "door": ([f"{RPG}/**/doorOpen*.ogg"], -6),
    "click": ([f"{UI}/**/click_00[1-5].ogg"], -10), "blip": ([f"{UI}/**/tick_00[1-3].ogg"], -16),
    "step_grass": ([f"{IMP}/**/footstep_grass_00[0-4].ogg"], -16), "step_stone": ([f"{IMP}/**/footstep_concrete_00[0-4].ogg"], -16),
    "step_wood": ([f"{IMP}/**/footstep_wood_00[0-4].ogg"], -16), "step_snow": ([f"{IMP}/**/footstep_snow_00[0-4].ogg"], -15),
}

OUT.mkdir(parents=True, exist_ok=True)
manifest = {}
for cue, (globs, vol) in CUES.items():
    files = []
    for g in globs:
        files += sorted(glob.glob(str(RAW / g), recursive=True))
    names = []
    for i, f in enumerate(files):
        dst = OUT / f"{cue}_{i}.ogg"
        shutil.copyfile(f, dst)
        names.append(dst.name)
    manifest[cue] = {"files": names, "db": vol}
    print(f"{cue:10s} {len(names)} file(s)")
(OUT / "manifest.json").write_text(json.dumps(manifest, indent=1))
print("total", sum(len(v["files"]) for v in manifest.values()), "files")
