<div align="center">

# 炉 Cinnabar
### 字炉 · *Hanzi Forge*

**Fuse characters. Split them apart. Watch Mandarin grow.**

[![Fully local](https://img.shields.io/badge/AI-100%25%20local-e8412f?style=for-the-badge)](#-ai-runs-on-your-machine)
[![HSK 1–6](https://img.shields.io/badge/HSK-1%E2%80%936-f2c14e?style=for-the-badge)](#-a-story-that-follows-hsk-1--6)
[![No build step](https://img.shields.io/badge/build-none-3fe0a8?style=for-the-badge)](#-quick-start)
[![Vanilla JS](https://img.shields.io/badge/vanilla-JS%20%2B%20canvas-8f9bff?style=for-the-badge)](#-under-the-hood)

<img src="docs/screenshot-title.jpg" alt="Hanzi Forge title screen" width="85%">

<br>

<img src="docs/demo-split.gif" alt="Double-click 明 to split it into 日 and 月" width="60%">

*Double-click **明** and it splits back into **日** + **月**.*

</div>

---

## ✨ Why it's fun

- 🔥 **110,000+ dictionary words** to discover (CC-CEDICT, 109,739 entries)
- 🧩 **21,000+ recorded recipes**: 21,404 pairs of characters that are known to combine
- 🌀 **Every pair is a possible combination.** 100 items give 4,950 pairs. 1,000 items give **499,500**. Your collection grows quadratically, so the more you find, the more you can try.
- 🏠 **Fully local.** The AI runs on your own computer through [Ollama](https://ollama.com). No cloud API, no account, no tracking.
- ✍️ **3,052 characters** with animated brush strokes, drawn from Make Me a Hanzi
- 📚 **11,423 HSK words** (levels 1–6, plus 7–9) in a built-in HSK Book
- 🏅 **17 badges**, 6 story chapters, 118 quests and a daily streak
- 🕸️ **A constellation** where every link tells you *why* two things connect

<div align="center">
<img src="docs/screenshot-forge.jpg" alt="The Forge: tiles, quest bar and inventory" width="90%">
</div>

---

## 🎮 How it plays

| Action | What it does |
|---|---|
| **Drag** a tile onto another | **Fuse** them: 日 + 月 → 明 |
| **Double-click** a tile | **Split** it: 海 → 水 + 每 |
| **Right-click** any tile | Open its **codex**: meaning, origin, links |
| **G** | Cycle the screens: Forge → Journey → Sentences → Cards → Constellation |
| **B** | Open the **HSK Book** |

Every discovery is linked to the pair that made it, with one of five link types:

| Link | Meaning | Example |
|---|---|---|
| 形 **FORM** | the two are components of a real character | 女 + 子 → 好 |
| 词 **WORD** | they spell a real compound word | 电 + 脑 → 电脑 |
| 义 **MEANING** | the ideas combine | 水 + 冷 → 冰 |
| 音 **SOUND** | homophone or pun | |
| 拆 **SPLIT** | taken apart from a bigger character | 明 → 日 + 月 |

Reach a word you already own from a *different* pair and it counts as a **new path**: a bit of XP and an extra edge in your constellation.

---

## 📈 A story that follows HSK 1 → 6

You start in the **Journey**, a night village, with 阿福 the guide. After the tutorial, the story runs through **six chapters, one per HSK level**:

- **New roots each chapter.** 270 root components (字根) are handed out in total, chosen so that most of each level becomes forgeable.
- **An ordered quest track.** Quests climb HSK 1 → 6, and within a level the most common words come first. A new level opens when the story reaches its chapter, so harder words never show up early.
- **Chapter goals.** Learn N new words of the current level. Forge them, or get them from lessons and the Buddha's wishes.
- **A daily streak.** The first quest you finish each day extends your streak and pays a bonus.
- **The Journey.** Talk to villagers by building sentences from the words you've forged. The AI plays each character, and every line it writes must pass the dictionary guardrail.

---

## 🤖 AI runs on your machine

Pairs that nobody has recorded go to a **local LLM through Ollama**:

```
fuse(A, B)
 ├─ recorded recipe?  → instant result (21,404 pairs)
 ├─ cached AI answer? → reuse, so the game stays consistent
 └─ ask Ollama (local, JSON-schema output, temperature 0)
       └─ Guardrail: must be a real word in the 110k-entry dictionary
            ✗ hallucinated / not CJK / too long → retried with feedback
            ✓ pinyin + meaning come from the dictionary, never from the AI
```

The guardrail means the AI can add real words but can't teach you fake ones. The sentence judge and the NPC dialogue follow the same rule.

Without Ollama, the game still works: the 21,000+ recorded recipes are always there. Unknown pairs just fizzle.

---

## 🚀 Quick start

1. Clone the repo, then double-click **`start.bat`**, or run:
   ```bash
   python tools/serve.py
   ```
   and open **http://localhost:8765**.
2. *(Optional, for AI fusions)* Install [Ollama](https://ollama.com) and pull a small model, e.g.:
   ```bash
   ollama pull gemma4:mini
   ```
   The game detects it at `localhost:11434`, and you can switch models in the ☰ menu.

> Open the game through the local server, not by double-clicking `index.html`. Browsers block stroke-data loading and Ollama requests from `file://` pages.

Progress saves automatically in your browser. Use **☰ → Export save** to back it up or move it to another PC.

---

## 🧰 Under the hood

- **No framework, no build step.** Plain JavaScript, canvas and Web Audio. Edit a file and reload.
- **Procedural audio.** Karplus-Strong guqin plucks, gongs and bells, synthesised live.
- **Effects you can tune.** Full or reduced motion (☰ menu). Reduced mode follows your OS setting by default.
- **Self-test suite.** Open `tests/guardrail.html` (also linked from the ☰ menu) to run the automated checks.
- **One honest footnote on "fully local":** the AI, the dictionary, the strokes and your save all stay on your machine. The only outside request is the typeface from Google Fonts.

### Project layout

```
index.html            UI shell
css/style.css         cyber-ink theme, tile/rarity styles, animations
js/lexicon.js         dictionary lookup, rarity tiers, search, retrieval for the AI
js/engine.js          game logic: fuse/split, XP, combo, quests, badges, streak, save
js/ollama.js          Ollama bridge + Guardrail sanitizer
js/vfx.js             canvas particles: bursts, shockwaves, rays, ink, vortex, ambient bg
js/audio.js           Web Audio synthesis: guqin plucks, gongs, bells, ambience
js/strokes.js         animated brush strokes from Make Me a Hanzi stroke data
js/graph.js           force-directed constellation view with lineage tracing
js/ui.js              board drag & drop, reveal, codex, HUD, menu
js/world.js           Journey: procedural map, sprites, lantern lighting, compass
js/book.js            HSK Book: per-level word lists, forgeable-now status, build plans
js/talk.js            Journey: dialogue, quests, Buddha wishes, lessons, trading, AI chat
js/loom.js            sentence builder (challenges, AI grading, journal)
js/cards.js           spaced-repetition flashcards
data/story.js         prologue + 6 HSK chapters with their root components
data/world.js         villagers, dialogue lines and quests
data/sentences.js     grammar words + sentence challenges
data/*.js, strokes/   generated by tools/build_data.py
docs/                 screenshots and demo for this README
tests/guardrail.html  self-test suite
```

Rebuild the data with `python tools/build_data.py <raw_dir>` (see the docstring for the source files).

---

## 🗺️ Roadmap

- 📱 **Mobile.** A phone-friendly version, with touch controls for the Journey.
- 🌐 **A free hosted API.** So people can play without installing Ollama. The AI stays optional, and the recorded recipes always work offline.

---

## 📚 Data credits

- **CC-CEDICT**: CC BY-SA 4.0, https://cc-cedict.org
- **Make Me a Hanzi** (decompositions, etymology hints, stroke graphics): LGPL / Arphic Public License, https://github.com/skishore/makemeahanzi
- **SUBTLEX-CH** word frequencies: Cai & Brysbaert (2010)
- **complete-hsk-vocabulary**: MIT, https://github.com/drkameleon/complete-hsk-vocabulary

<div align="center">

*Made with 字 and 炉.*

</div>
