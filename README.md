# 字炉 Hanzi Forge

A crafting/discovery game about Chinese characters. Drag one tile onto another to **fuse** them (日 + 月 → 明, 火 + 山 → 火山), double-click to **split** a character into its parts (海 → 水 + 每), and watch your collection grow into a **constellation graph** where every edge tells you *why* two things connect:

| Link | Meaning | Example |
|---|---|---|
| 形 FORM | the two are components of a real character | 女 + 子 → 好 |
| 词 WORD | they spell a real compound word | 电 + 脑 → 电脑 |
| 义 MEANING | the ideas combine | 水 + 冷 → 冰 |
| 音 SOUND | homophone / pun | |
| 拆 SPLIT | taken apart from a bigger character | 明 → 日 + 月 |

Pairs nobody has recorded are sent to a **local LLM through Ollama**. A guardrail makes sure it can only add real words.
Reaching a word you already own from a *different* pair counts as a **new path** (small XP + an extra edge in the graph).

## Story: HSK 1 → HSK 6

A new game starts in the Journey with **阿福 the guide**, whose tutorial teaches fusing, splitting and talking. After that the story runs through **six chapters, one per HSK level**:

- **New roots each chapter.** Every chapter hands out 40-50 new root components (字根). They were chosen by `tools/plan_chapters.cjs`, a greedy set cover over Make Me a Hanzi decompositions, so that most of that level becomes forgeable. By the final chapter, 77-93% of every HSK 1-6 level can be forged.
- **Chapter goals.** Each goal is to *learn* N new words of that level. Starters and given roots don't count.
- **Words you can't forge.** Teacher Wang's **HSK word** lessons and the Buddha's wishes cover them, so every word is obtainable.
- **The book.** The **书 HSK Book** (press **B**) lists every HSK word, marks which ones you know and which you can forge right now, and gives step-by-step instructions to make each one.

Five screens (press **G** to cycle):

- **旅 Journey** (Part 2): walk a night village (WASD / arrows, Shift to run, E to talk). You talk to villagers by building sentences from the words you've forged, and the local AI plays each character (every line it writes must pass the dictionary guardrail). There are 9 quests (give a word, say a sentence, know a word), word-locked gates (the forest needs 森林, the volcano needs 火山), and three special characters:
  - **石佛 the Stone Buddha:** offer 香 incense, name an English meaning, then persuade him in Chinese. The AI scores your sincerity and politeness, and a reverse dictionary picks the real word he grants.
  - **王老师 the teacher:** lessons (the sentence challenges) earn 课 credits, which buy "teach me a word related to one I know".
  - **钱老板 the merchant:** buys rare words for incense.

- **合 Forge**: fuse and split; the inventory filters by length (1字 / 2字 / 3字 / 4+字).
- **句 Sentences**: weave forged words plus free grammar words (我 是 的 了 吗…) into sentences. 27 challenges are graded offline by an answer key; with Ollama on, the AI grades any phrasing and free sentences (grammar, a 1–5 naturalness score, a translation and a suggested fix).
- **卡 Cards**: spaced-repetition flashcards (Leitner boxes) of everything you've discovered, in Read / Recall / Listen modes, with an optional AI example sentence.
- **星 Constellation**: the discovery graph.

Progress saves automatically to the browser (localStorage, for `http://localhost:8765`). Use ☰ → Export / Import save to back it up or move it to another PC.

## Quick start

1. Double-click **`start.bat`** (or run `python tools/serve.py` and open http://localhost:8765).
2. *(Optional, for AI fusions)* Install [Ollama](https://ollama.com) and pull a small model, e.g. `ollama pull gemma4:mini`. The game auto-detects it at `localhost:11434` and lets you switch models in the ☰ menu.

Without Ollama the game still works with ~21,000 recorded recipe pairs. Unknown pairs just fizzle.

Open the page through the local server, not by double-clicking `index.html`: browsers block stroke-data loading and Ollama requests from `file://` pages.

## How the AI part works

```
fuse(A, B)
 ├─ recorded recipe?  (Make Me a Hanzi decompositions + CC-CEDICT words + curated meaning links)
 │     └─ yes → instant result; a pair can hide up to 3 "secrets", fuse again for the next
 ├─ cached AI answer for this pair? → reuse (game stays consistent)
 └─ ask Ollama  (POST /api/chat, JSON-schema structured output, temperature 0)
       prompt includes a retrieval shortlist: common real words containing A or B
       └─ Guardrail.validate()
            ✗ not JSON / empty / non-CJK / > 4 chars / echoes an input / duplicate
            ✗ not in CC-CEDICT (110k words) → "hallucination", retried up to 3x with feedback
            ✓ pinyin + meaning replaced with dictionary values (AI can't mislead the learner)
            ✓ link type re-verified by the game (AI says MEANING, but 火山 contains 火 → WORD)

judge(sentence)            Guardrail.judge(): score clamped 1-5 · "ungrammatical" caps score at 2
                           correction must segment into real dictionary words and overlap the
                           learner's sentence (pinyin in brackets stripped) · Chinese removed from
                           the translation · the GAME, not the AI, decides pass/fail and XP
npcTalk / persuade         Guardrail.line(): reply must be ≤ 40 hanzi made of dictionary words
                           (pinyin/English stripped); mood & sincerity clamped; canned line if it fails
chooseWord / teach         AI may only pick an index from the game's own dictionary shortlist
example(word)              Guardrail.example(): must contain the word, ≤ 24 chars, dictionary words only
```

Run **`tests/guardrail.html`** (also linked from the ☰ menu) for 87 automated checks: sanitizer and sentence-judge edge cases, new paths, flashcards, challenge solvability, save import/export, data invariants, offline fallback, rapid-click double-fuse, hint planner, and live Ollama calls when available.

## Project layout

```
index.html            UI shell
css/style.css         cyber-ink theme, tile/rarity styles, animations
js/lexicon.js         dictionary lookup, rarity tiers, search, retrieval for the AI
js/engine.js          pure game logic: fuse/split, XP, combo, quests, hint planner, save
js/ollama.js          Ollama bridge + Guardrail sanitizer
js/vfx.js             canvas particles: bursts, shockwaves, rays, ink, vortex, ambient bg
js/audio.js           Web Audio synthesis: Karplus-Strong guqin plucks, gongs, bells, ambience
js/strokes.js         animated brush strokes from Make Me a Hanzi stroke data
js/graph.js           force-directed constellation view with lineage tracing
js/ui.js              board drag & drop, reveal, codex, HUD, menu
js/world.js           Journey: procedural map, sprites, lantern lighting, movement
js/book.js            HSK Book: per-level word lists, forgeable-now status, build plans
data/story.js         prologue + 6 HSK chapters with their root components
js/talk.js            Journey: dialogue, quests, Buddha wishes, lessons, trading, AI chat
data/world.js         villagers, dialogue lines and quests (hand-written)
js/loom.js            sentence builder (challenges, AI grading, journal)
js/cards.js           spaced-repetition flashcards
data/sentences.js     grammar words + sentence challenges (hand-written)
data/*.js, strokes/   generated by tools/build_data.py
tests/guardrail.html  self-test suite
```

Rebuild the data with `python tools/build_data.py <raw_dir>` (see the docstring for the source files).

## Data credits

- **CC-CEDICT**: CC BY-SA 4.0, https://cc-cedict.org
- **Make Me a Hanzi** (decompositions, etymology hints, stroke graphics): LGPL / Arphic Public License, https://github.com/skishore/makemeahanzi
- **SUBTLEX-CH** word frequencies: Cai & Brysbaert (2010)
- **complete-hsk-vocabulary**: MIT, https://github.com/drkameleon/complete-hsk-vocabulary
