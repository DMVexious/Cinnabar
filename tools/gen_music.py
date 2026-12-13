"""Generates the game's music locally with ACE-Step 1.5 (MIT) -> godot/audio/music/<track>.ogg.

Run it with ACE-Step's own environment:
    cd C:/Users/davem/audio-gen/ace-step && uv run python <repo>/tools/gen_music.py [track ...]
DiT-only (thinking=False) so it fits an 8 GB GPU. Tracks are instrumental, ~75 s; the game loops them.
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "godot"
OUT = ROOT / "audio" / "music"
ACE = Path("C:/Users/davem/audio-gen/ace-step")
TRACKS = {  # id: (caption, bpm)
    "village": ("peaceful Chinese village at dusk, warm guzheng and bamboo flute, gentle plucked strings, soft, lantern-lit evening, calm and nostalgic", 72),
    "forest": ("mysterious misty forest, dizi flute, sparse guzheng plucks, soft ambient pads, wind chimes, slow and magical", 66),
    "volcano": ("tense fiery mountain, deep taiko drums, rumbling low strings, Chinese percussion, dramatic and heavy", 84),
    "academy": ("scholarly calm courtyard, light pipa and guqin, gentle thoughtful melody, tidy and warm", 78),
    "temple": ("sacred mountain temple, resonant bells, deep gongs, serene choir-like pads, slow and reverent", 58),
    "market": ("lively festive night market, erhu and pipa folk melody, bright percussion, joyful, dancing", 112),
    "city": ("river city at evening, flowing guzheng arpeggios, warm erhu melody, gentle bustle, hopeful", 92),
    "shrine": ("snowy mountain shrine, crystalline bells, sparse guqin, cold quiet air, still and lonely", 60),
    "forgehall": ("epic great forge hall, anvil hits, heavy taiko, powerful horns, rhythmic and awe-inspiring", 96),
    "forge": ("focused crafting in a warm workshop, minimal ambient, soft guqin, subtle ticking percussion, meditative and loopable", 76),
    "battle": ("intense creature battle, fast taiko, driving erhu and pipa tremolo, epic and urgent", 148),
}
DURATION = 75


def main() -> None:
    sys.path.insert(0, str(ACE))
    import soundfile as sf
    from acestep.handler import AceStepHandler
    from acestep.llm_inference import LLMHandler
    from acestep.inference import GenerationParams, GenerationConfig, generate_music

    want = sys.argv[1:] or list(TRACKS)
    OUT.mkdir(parents=True, exist_ok=True)
    from acestep.model_downloader import ensure_main_model
    ensure_main_model(prefer_source="modelscope")  # ModelScope is hosted in China: much faster here than HuggingFace
    dit = AceStepHandler()
    llm = LLMHandler()
    dit.initialize_service(project_root=str(ACE), config_path="acestep-v15-turbo", device="cuda")
    tmp = ACE / "out_tmp"
    tmp.mkdir(exist_ok=True)
    for tid in want:
        if (OUT / f"{tid}.ogg").exists() and (OUT / f"{tid}.ogg").stat().st_size > 50000:
            print("have", tid, flush=True)  # made on an earlier run
            continue
        caption, bpm = TRACKS[tid]
        params = GenerationParams(caption=caption, lyrics="[Instrumental]", instrumental=True, bpm=bpm, duration=DURATION, thinking=False, seed=20261212 + len(tid))
        cfg = GenerationConfig(batch_size=1, audio_format="flac")
        res = generate_music(dit, llm, params, cfg, save_dir=str(tmp))
        if not res.success:
            print("FAILED", tid, res.error)
            continue
        src = res.audios[0]["path"]
        # libsndfile's Vorbis writer overflows its stack on Windows, so ffmpeg makes the Ogg from the FLAC
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-c:a", "libvorbis", "-q:a", "4", str(OUT / f"{tid}.ogg")], check=True)
        print("wrote", OUT / f"{tid}.ogg", flush=True)


if __name__ == "__main__":
    main()
