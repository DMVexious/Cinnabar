"""Converts the generated cutscene clips (godot/video_raw/cut_<scene>.mp4) to Theora (godot/video/<scene>.ogv),
the only video format Godot plays. 848x480, 20 fps, quality 2 (was 960x544 q3: the web pck must stay under itch.io's 200 MB), no audio, every frame a keyframe (-g 1): this ffmpeg build's libtheora writes corrupt inter frames). Usage: python tools/build_videos.py [scene ...]"""
import subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "godot"
RAW, OUT = ROOT / "video_raw", ROOT / "video"
OUT.mkdir(exist_ok=True)
want = set(sys.argv[1:])
for src in sorted(RAW.glob("cut_*.mp4")):
    sid = src.stem[4:]
    if want and sid not in want:
        continue
    dst = OUT / f"{sid}.ogv"
    if dst.exists() and dst.stat().st_mtime > src.stat().st_mtime:
        continue
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-an", "-vf", "scale=848:480", "-r", "20", "-c:v", "libtheora", "-q:v", "2", "-g", "1", str(dst)])
    print(f"{sid:16s} {'ok' if r.returncode == 0 else 'FAILED'}  {src.stat().st_size // 1024} KB -> {dst.stat().st_size // 1024 if dst.exists() else 0} KB")
