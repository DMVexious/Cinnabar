<div align="center">

# 炉 Cinnabar
### 字炉 · *Cinnabar*

**English** · [中文](#中文)

</div>

<div align="center">

**Fuse characters. Split them apart. Watch Mandarin grow.**

[![AI: local or your own key](https://img.shields.io/badge/AI-local%20or%20your%20own%20key-e8412f?style=for-the-badge)](#-ai-runs-on-your-machine-or-with-your-own-key)
[![HSK 1–6](https://img.shields.io/badge/HSK-1%E2%80%936-f2c14e?style=for-the-badge)](#-a-story-that-follows-hsk-1--6)
[![No build step](https://img.shields.io/badge/build-none-3fe0a8?style=for-the-badge)](#-quick-start)
[![Vanilla JS](https://img.shields.io/badge/vanilla-JS%20%2B%20canvas-8f9bff?style=for-the-badge)](#-under-the-hood)

<img src="docs/screenshot-title.jpg" alt="Cinnabar title screen" width="85%">

<br>

<img src="docs/demo-split.gif" alt="Double-click 明 to split it into 日 and 月" width="60%">

*Double-click **明** and it splits back into **日** + **月**.*

</div>

**Who is it for?** People learning Chinese, especially international students, from beginners to HSK 6.

**What problem does it solve?** Characters are often memorised by rote, with shape, sound and meaning kept apart. Forging words from parts shows *why* a character looks the way it does and how words are built; every new word comes with pronunciation, a meaning and an example sentence.

**Try it:** (live link to be added after deployment) · add `/?demo=1` to open a pre-filled demo save.

---

## ✨ Why it's fun

- 🔥 **110,000+ dictionary words** to discover (CC-CEDICT, 109,739 entries)
- 🧩 **21,000+ recorded recipes**: 21,404 pairs of characters that are known to combine
- 🌀 **Every pair is a possible combination.** 100 items give 4,950 pairs. 1,000 items give **499,500**. Your collection grows quadratically, so the more you find, the more you can try.
- 🏠 **Local by default.** The AI runs on your own computer through [Ollama](https://ollama.com): no account, no tracking. Or plug in your own [Groq](https://console.groq.com/keys) key (or any OpenAI-compatible API), which is what the phone app uses.
- ✍️ **3,052 characters** with animated brush strokes, drawn from Make Me a Hanzi
- 📚 **11,423 HSK words** (levels 1–6, plus 7–9) in a built-in HSK Book
- 🏅 **17 badges**, 6 story chapters, 118 quests and a daily streak
- 🃏 **Seven ways to review**: flip, recall, listen, multiple-choice quiz, type the pinyin, pick the tones, or **trace the character stroke by stroke**
- 📱 **Touch-friendly.** Long-press, double-tap, a Journey joystick and a phone layout. Everything also works from the keyboard.
- 🕸️ **A constellation** where every link tells you *why* two things connect

<div align="center">
<img src="docs/screenshot-forge.jpg" alt="The Forge: tiles, quest bar and inventory" width="90%">
</div>

<div align="center">
<img src="docs/demo-forge.gif" alt="A recording of the Forge: fusing 日 and 月, fusing 人 and 木, then splitting 明" width="75%">

*A screen recording: fuse 日 + 月, fuse 人 + 木, then double-click 明 to split it.*
</div>

<div align="center">
<img src="docs/demo-journey.gif" alt="Walking the village and talking to 阿福" width="45%">
<img src="docs/demo-sentences.gif" alt="Weaving 你好 in Sentences" width="45%">
<img src="docs/demo-cards.gif" alt="Quiz and Type modes on the cards" width="45%">
<img src="docs/demo-constellation.gif" alt="Zooming and filtering the constellation" width="45%">

*Journey · Sentences · Cards · Constellation*
</div>

<div align="center">
<img src="docs/screenshot-journey.jpg" alt="The Journey: a night village with villagers and quests" width="45%">
<img src="docs/screenshot-sentences.jpg" alt="Sentences: weave your forged words" width="45%">
<img src="docs/screenshot-cards.jpg" alt="Cards: quiz mode" width="45%">
<img src="docs/screenshot-constellation.jpg" alt="The constellation of everything you've discovered" width="45%">
</div>

---

## 🎮 How it plays

| Action | What it does |
|---|---|
| **Drag** a tile onto another | **Fuse** them: 日 + 月 → 明 |
| **Double-click** (touch: **double-tap**) a tile | **Split** it: 海 → 水 + 每 |
| **Right-click** (touch: **long-press**) any tile | Open its **codex**: meaning, origin, links |
| **Tab** to a tile, **Enter**, then **Enter** on another | Fuse from the keyboard. **S** splits, **C** opens the codex, **Delete** removes |
| **G** | Cycle the screens: Forge → Journey → Sentences → Cards → Constellation |
| **B** | Open the **HSK Book** |

On a phone the Journey has an on-screen joystick, a run button and a talk button.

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
- **Quests all the way to HSK 6.** 118 quests: 62 across HSK 1–4, plus 26 at HSK 5 and 30 at HSK 6.
- **Chapter goals.** Learn N new words of the current level. Forge them, or get them from lessons and the Buddha's wishes.
- **A daily streak.** The first quest you finish each day extends your streak and pays a bonus.
- **The Journey.** Talk to villagers by building sentences from the words you've forged. The AI plays each character, and every line it writes must pass the dictionary guardrail.

---

## 🃏 Cards: seven ways to review

Your whole collection is a spaced-repetition deck (six Leitner boxes, from 1 minute to 21 days). Pick how you want to be tested:

| Mode | You do | Graded by |
|---|---|---|
| 字→义 **Read**, 义→字 **Recall**, 音→字 **Listen** | flip the card | you (Again / Hard / Good / Easy) |
| 选 **Quiz** | pick the right word from four | the game |
| 打 **Type** | type the pinyin. Tones (`míng` or `ming2`) earn an Easy | the game |
| 调 **Tones** | pick the reading with the right tones | the game |
| 写 **Write** | trace the character, one stroke at a time, in the right order and direction | how clean it was |

<div align="center">
<img src="docs/demo-trace.gif" alt="Tracing 口 stroke by stroke in Write mode" width="45%">

*Write mode: trace 口 one stroke at a time.*
</div>

Each card's back shows an example sentence with pinyin. 100+ are hand-written, so this works offline. With Ollama on you can also ask for an AI one.

---

## 🤖 AI runs on your machine, or with your own key

Pairs that nobody has recorded go to an LLM. Pick the backend in **☰ Menu → AI**:

| Provider | Needs | Where your words go |
|---|---|---|
| **Ollama** (default) | Ollama on this PC, or on another PC on your network | nowhere: it stays on your machine |
| **Groq** | a free API key from [console.groq.com](https://console.groq.com/keys) | to Groq's servers |
| **Other OpenAI-compatible API** | a server URL and a key | to that server |
| **This phone** | a small model running in a server app on the same phone (no key) | nowhere: it stays on the phone |
| **On this device (built in)**, Android app only | nothing: the app downloads a small model itself and runs it with llama.cpp (no server, no key) | nowhere: it stays on the phone |

**Find a model for this phone** (☰ Menu → AI) searches Hugging Face live for small GGUF models, asks for your phone's RAM (it reads what the browser reports and lets you correct it), and labels every file *fits*, *tight* or *too big*. It suggests the best-fitting builds first, favouring families that handle Chinese well, and gives you a download link and the command to serve the file. In the **web** version you download the file and run it with a model-server app (for example llama.cpp's `llama-server` in Termux), then choose **This phone**. In the **Android app** you tap **Download to this app** and it runs the model itself (progress bar, resume and a SHA-256 check included). That built-in engine was tested on an Android emulator with a 0.5B model; speed and heat on a real phone have not been measured. See [`docs/ENGINE.md`](docs/ENGINE.md). The fit rule is an estimate (room for the file is about half your RAM minus 0.6 GB), not a measurement.

Your key is typed into the menu and stored only in the browser or app on that device. It is never part of a save file, and it is not in this repo. The same Guardrail checks every answer, whichever backend gave it:

```
fuse(A, B)
 ├─ recorded recipe?  → instant result (21,404 pairs)
 ├─ cached AI answer? → reuse, so the game stays consistent
 └─ ask Ollama (local, JSON-schema output, temperature 0)
       └─ Guardrail: must be a real word in the 110k-entry dictionary
            ✗ hallucinated / not CJK / too long → retried with feedback
            ✓ pinyin + meaning come from the dictionary, never from the AI
```

The guardrail means the AI can add real words but can't teach you fake ones. A hosted model can't get around it either. The sentence judge and the NPC dialogue follow the same rule.

Without Ollama, the game still works: the 21,000+ recorded recipes are always there. Unknown pairs just fizzle. In Sentences, a free sentence that matches one of the hand-checked examples is verified offline too.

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

**Try it with progress already in it:** open **http://localhost:8765/?demo=1**. It plays on a separate demo save (79 words, level 16), so your real progress is untouched. Add `&fresh=1` to rebuild it, or `&fresh=1&blank=1` for an empty one.

> Open the game through the local server, not by double-clicking `index.html`. Browsers block stroke-data loading and Ollama requests from `file://` pages.

Progress saves automatically in your browser. Use **☰ → Export save** to back it up or move it to another PC.

---

## 📱 Android app

The phone app is the same game wrapped with [Capacitor](https://capacitorjs.com). There is no Ollama on a phone, so open **☰ Menu → AI**, choose **Groq**, and paste your key (or point **Ollama** at one running on your PC). Without any AI the app still plays with all the recorded recipes.

<div align="center">
<img src="docs/demo-android.gif" alt="A screen recording of the app running on an Android emulator: fusing, the codex, the Journey" width="22%">
<img src="docs/screenshot-android-forge.jpg" alt="The Forge on Android" width="22%">
<img src="docs/screenshot-android-codex.jpg" alt="The codex on Android" width="22%">
<img src="docs/screenshot-android-journey.jpg" alt="The Journey on Android, with the joystick" width="22%">

*Recorded on an Android 14 emulator.*
</div>

**Build the APK** (details in [`mobile/README.md`](mobile/README.md)):
- **No setup:** on GitHub, open **Actions → Build Android APK → Run workflow**, then download the `cinnabar-debug-apk` artifact.
- **Locally:** install Node, JDK 17 and the Android SDK, then `cd mobile && npm install && npm run android:init && npm run build:apk`.

---

## 🧰 Under the hood

- **No framework, no build step.** Plain JavaScript, canvas and Web Audio. Edit a file and reload.
- **Procedural audio.** Karplus-Strong guqin plucks, gongs and bells, synthesised live.
- **Effects you can tune.** Full or reduced motion (☰ menu). Reduced mode follows your OS setting by default.
- **Self-test suite.** Open `tests/guardrail.html` (also linked from the ☰ menu) to run the automated checks.
- **One honest footnote on "local":** with Ollama, the AI, the dictionary, the strokes and your save all stay on your machine. The only outside request is the typeface from Google Fonts (it loads without blocking, and falls back to system fonts offline). If you choose a hosted provider, the words and sentences the AI sees are sent to that provider.

### Project layout

```
index.html            UI shell
css/style.css         cyber-ink theme, tile/rarity styles, animations
css/mobile.css        touch controls, keyboard focus, phone and landscape layouts
mobile/               Android (APK) wrapper built with Capacitor
.github/workflows/    android.yml builds a debug APK in GitHub Actions
js/lexicon.js         dictionary lookup, rarity tiers, search, retrieval for the AI
js/engine.js          game logic: fuse/split, XP, combo, quests, badges, streak, save
js/ollama.js          AI bridge (Ollama / Groq / any OpenAI-compatible API) + Guardrail sanitizer
js/vfx.js             canvas particles: bursts, shockwaves, rays, ink, vortex, ambient bg
js/audio.js           Web Audio synthesis: guqin plucks, gongs, bells, ambience
js/strokes.js         animated brush strokes from Make Me a Hanzi stroke data
js/graph.js           force-directed constellation view with lineage tracing
js/ui.js              board drag & drop, reveal, codex, HUD, menu
js/world.js           Journey: procedural map, sprites, lantern lighting, compass
js/book.js            HSK Book: per-level word lists, forgeable-now status, build plans
js/talk.js            Journey: dialogue, quests, Buddha wishes, lessons, trading, AI chat
js/loom.js            sentence builder (challenges, AI grading, journal)
js/cards.js           spaced-repetition flashcards: 7 review modes, stroke tracing
js/touch.js           long-press codex, Journey joystick
js/demo.js            ?demo=1 pre-filled demo save
data/story.js         prologue + 6 HSK chapters with their root components
data/world.js         villagers, dialogue lines and quests
data/sentences.js     grammar words + sentence challenges
data/examples.js      hand-written example sentences (offline card examples)
data/*.js, strokes/   generated by tools/build_data.py
docs/                 screenshots and demo for this README
tests/guardrail.html  self-test suite
```

Rebuild the data with `python tools/build_data.py <raw_dir>` (see the docstring for the source files). Without the raw files, `node tools/add_puzzles.cjs` recomputes just the quest targets from the shipped data.

---

## 🛠️ How this was made

- **Development:** **Claude Code** (Anthropic's command-line AI coding assistant), driven by natural-language conversation for requirements, coding, testing and fixing; the **Claude in Chrome** extension for real browser testing and screenshots.
- **In-game AI (optional):** local Ollama (gemma4:mini), Groq (the user's own key) or any OpenAI-compatible API. Every AI answer must pass a *dictionary guardrail*: only words that really exist in CC-CEDICT are accepted.
- **Done by the person:** product direction and priorities (web version first, then Android, a Groq key option, live Hugging Face search for small models with a suggestion for the phone, in-app model download), approving which downloads and deployments may happen, accepting or rejecting results.

**Real user feedback.** After consented sessions with at least two real people, their words (anonymised) and the changes made because of them will be added here.

| User (anonymous) | Feedback (their words) | What we changed because of it |
|---|---|---|
| User A (first-time player, consented) | "I'm Chinese and I've never seen these words before" | Added the Journey: villagers and quests introduce words in context, so new players meet them before being asked to use them. (Journey is in the first commit, 004309e.) |
| User B (consented) | "This doesn't help with grammar though" | Added the sentence builder with grammar feedback (grammatical yes/no, score, correction), and changed the grader to judge meaning rather than exact wording (773f3cc). Sentence builder is also in 004309e. |

---

## 🔒 Privacy and data

No personal data is collected. Progress stays on your device. API keys live only on your own device: they are not in the code, the saves or the app package. With a hosted AI provider, the words and sentences the AI sees are sent to the provider you chose (the app says so).

---

## 🗺️ Roadmap

- 🔏 **A signed release APK and a Play Store listing.** The workflow builds a debug APK you can sideload.
- 🌐 **A free hosted API.** So people can play without installing Ollama. The AI stays optional, and the recorded recipes always work offline.

---

## 📚 Data credits

- **CC-CEDICT**: CC BY-SA 4.0, https://cc-cedict.org
- **Make Me a Hanzi** (decompositions, etymology hints, stroke graphics): LGPL / Arphic Public License, https://github.com/skishore/makemeahanzi
- **SUBTLEX-CH** word frequencies: Cai & Brysbaert (2010)
- **complete-hsk-vocabulary**: MIT, https://github.com/drkameleon/complete-hsk-vocabulary
- **Fonts**: Google Fonts (Ma Shan Zheng, Noto Serif SC, Space Grotesk, JetBrains Mono; open licences)

This project is an independent personal project. It is not endorsed by, affiliated with, or presented by any university, department or competition organiser.

<div align="center">

*Made with 字 and 炉.*

</div>

---

<a id="中文"></a>

<div align="center">

# 炉 Cinnabar
### 字炉 · *Cinnabar*

[English](#炉-cinnabar) · **中文**

</div>

<div align="center">

**合成汉字，拆开汉字，看中文成长。**

[![AI：本地或自备 key](https://img.shields.io/badge/AI-%E6%9C%AC%E5%9C%B0%E6%88%96%E8%87%AA%E5%B8%A6%20key-e8412f?style=for-the-badge)](#-ai-在你的电脑上运行或用你自己的-key)
[![HSK 1–6](https://img.shields.io/badge/HSK-1%E2%80%936-f2c14e?style=for-the-badge)](#-一个跟随-hsk-1--6-的故事)
[![无需构建](https://img.shields.io/badge/build-none-3fe0a8?style=for-the-badge)](#-快速开始)
[![Vanilla JS](https://img.shields.io/badge/vanilla-JS%20%2B%20canvas-8f9bff?style=for-the-badge)](#-底层实现)

<img src="docs/screenshot-title.jpg" alt="字炉标题画面" width="85%">

<br>

<img src="docs/demo-split.gif" alt="双击明，把它拆成日和月" width="60%">

*双击 **明**，它会拆回 **日** + **月**。*

</div>

**这个项目为谁而做？** 学习中文的人，尤其是国际学生，从零基础到 HSK 6 的学习者。

**解决什么问题？** 记汉字常常是死记硬背，字形、读音和词义彼此割裂。字炉让你通过部件组合成字、字组成词，理解字为什么长成这个样子、词是怎样构成的；每个新词都附带发音、释义和例句。

**在线体验：** （上线后在此填入链接）· 在链接后加 `/?demo=1`，即可打开已有进度的演示存档。

---

## ✨ 为什么好玩

- 🔥 **11 万多个词典词条**可以发现（CC-CEDICT，109,739 条）
- 🧩 **2.1 万多条已记录的合成配方**：21,404 对已知可以组合的汉字
- 🌀 **每一对都可能组合。** 100 个字可以组成 4,950 对，1,000 个字可以组成 **499,500** 对。你的收藏呈平方级增长，找到的越多，能尝试的也越多。
- 🏠 **默认本地运行。** AI 通过 [Ollama](https://ollama.com) 在你自己的电脑上运行：无需账号，不做追踪。也可以接入你自己的 [Groq](https://console.groq.com/keys) key（或任何兼容 OpenAI 的接口），手机应用就是这样用的。
- ✍️ **3,052 个汉字**，配有动画毛笔笔画，数据来自 Make Me a Hanzi
- 📚 **11,423 个 HSK 词汇**（1–6 级，外加 7–9 级），收录在内置的 HSK 词典里
- 🏅 **17 枚徽章**、6 个故事章节、118 个任务，以及每日连续学习记录
- 🃏 **七种复习方式**：翻卡、回忆、听音、选择题、拼音输入、声调选择，或**一笔一画描摹汉字**
- 📱 **触屏友好。** 长按、双击、旅途中的摇杆和手机布局。键盘操作同样可用。
- 🕸️ **星座图**：每条连线都告诉你两个字为什么相连

<div align="center">
<img src="docs/screenshot-forge.jpg" alt="锻造台：字块、任务栏和背包" width="90%">
</div>

<div align="center">
<img src="docs/demo-forge.gif" alt="锻造台录屏：合成日和月、合成人和木，然后拆开明" width="75%">

*录屏：合成 日 + 月，合成 人 + 木，然后双击 明 拆开。*
</div>

<div align="center">
<img src="docs/demo-journey.gif" alt="走过村庄并与阿福对话" width="45%">
<img src="docs/demo-sentences.gif" alt="在造句中组合你好" width="45%">
<img src="docs/demo-cards.gif" alt="卡片中的选择题和打字模式" width="45%">
<img src="docs/demo-constellation.gif" alt="缩放并筛选星座图" width="45%">

*旅途 · 造句 · 卡片 · 星座图*
</div>

<div align="center">
<img src="docs/screenshot-journey.jpg" alt="旅途：有村民和任务的夜村" width="45%">
<img src="docs/screenshot-sentences.jpg" alt="造句：组合你锻造出的词" width="45%">
<img src="docs/screenshot-cards.jpg" alt="卡片：选择题模式" width="45%">
<img src="docs/screenshot-constellation.jpg" alt="你发现的一切组成的星座图" width="45%">
</div>

---

## 🎮 怎么玩

| 操作 | 作用 |
|---|---|
| **拖动**一个字块到另一个上 | **合成**：日 + 月 → 明 |
| **双击**（触屏：**双击轻触**）一个字块 | **拆分**：海 → 水 + 每 |
| **右击**（触屏：**长按**）任意字块 | 打开它的**图鉴**：释义、来源、关联 |
| 用 **Tab** 选中字块，按 **Enter**，再在另一个上按 **Enter** | 用键盘合成。**S** 拆分，**C** 打开图鉴，**Delete** 删除 |
| **G** | 切换页面：锻造台 → 旅途 → 造句 → 卡片 → 星座图 |
| **B** | 打开 **HSK 词典** |

在手机上，旅途中有屏幕摇杆、跑步键和对话键。

每个发现都与造出它的那一对相连，共有五种关联类型：

| 关联 | 含义 | 例子 |
|---|---|---|
| 形 **FORM** | 两者是一个真实汉字的部件 | 女 + 子 → 好 |
| 词 **WORD** | 两者组成一个真实的合成词 | 电 + 脑 → 电脑 |
| 义 **MEANING** | 两者的意思相结合 | 水 + 冷 → 冰 |
| 音 **SOUND** | 同音或谐音 | |
| 拆 **SPLIT** | 从一个更大的字拆出来 | 明 → 日 + 月 |

如果你从一个**不同的**组合中得到一个已经拥有的词，它就算作**新路径**：获得少量经验值，并在你的星座图中增加一条连线。

---

## 📈 一个跟随 HSK 1 → 6 的故事

你从**旅途**开始，这是一个夜色中的村庄，向导是阿福。教程结束后，故事分为**六章，每章对应一个 HSK 级别**：

- **每章有新的字根。** 总共分配 270 个字根（字根），选择时尽量让每个级别的大部分词都能被锻造出来。
- **有顺序的任务线。** 任务按 HSK 1 → 6 递进，同一级别内最常用的词排在前面。故事推进到相应章节时才开放新级别，因此较难的词不会过早出现。
- **任务一直到 HSK 6。** 118 个任务：HSK 1–4 有 62 个，HSK 5 有 26 个，HSK 6 有 30 个。
- **章节目标。** 学会当前级别的 N 个新词。可以自己锻造，也可以通过课程或佛像的心愿获得。
- **每日连续学习。** 你每天完成的第一个任务会延续连续记录，并获得奖励。
- **旅途。** 用你锻造出的词造句，与村民对话。AI 扮演每个角色，它写的每一句话都必须通过词典护栏。

---

## 🃏 卡片：七种复习方式

你的全部收藏是一副间隔重复卡组（六个 Leitner 盒子，间隔从 1 分钟到 21 天）。选择你想要的测试方式：

| 模式 | 你做什么 | 评分方式 |
|---|---|---|
| 字→义 **Read**、义→字 **Recall**、音→字 **Listen** | 翻卡 | 你自己（Again / Hard / Good / Easy） |
| 选 **Quiz** | 从四个中选出正确的词 | 游戏 |
| 打 **Type** | 输入拼音。带声调的写法（`míng` 或 `ming2`）算作 Easy | 游戏 |
| 调 **Tones** | 选出声调正确的读音 | 游戏 |
| 写 **Write** | 按正确的顺序和方向，一笔一画描摹汉字 | 描摹的干净程度 |

<div align="center">
<img src="docs/demo-trace.gif" alt="写模式中一笔一画描摹口字" width="45%">

*写模式：一笔一画描摹 口。*
</div>

每张卡片背面显示一个带拼音的例句。100 多个例句是手写的，因此离线也能用。开启 Ollama 后，还可以请 AI 生成例句。

---

## 🤖 AI 在你的电脑上运行，或使用你自己的 key

没有人记录过的词对会交给大语言模型处理。在 **☰ 菜单 → AI** 中选择后端：

| 服务商 | 需要什么 | 你的字词发往何处 |
|---|---|---|
| **Ollama**（默认） | 本机的 Ollama，或你局域网内另一台电脑上的 Ollama | 哪里都不去：留在你的电脑上 |
| **Groq** | 来自 [console.groq.com](https://console.groq.com/keys) 的免费 API key | Groq 的服务器 |
| **其他兼容 OpenAI 的 API** | 服务器地址和 key | 该服务器 |
| **本手机** | 在同一部手机上的服务器应用中运行的小模型（无需 key） | 哪里都不去：留在手机上 |
| **本设备（内置）**，仅限 Android 应用 | 无需任何东西：应用自行下载小模型，并用 llama.cpp 运行（无需服务器，无需 key） | 哪里都不去：留在手机上 |

**为本手机查找模型**（☰ 菜单 → AI）会实时在 Hugging Face 上搜索小型 GGUF 模型，询问你手机的内存（它会读取浏览器报告的数值，你也可以修改），并为每个文件标注 *适合*、*勉强* 或 *太大*。它会优先推荐最合适的版本，并偏向能很好处理中文的模型系列，同时提供下载链接和启动该文件的命令。在**网页版**中，你需要下载文件，用模型服务器应用运行（例如 Termux 中的 llama.cpp `llama-server`），然后选择**本手机**。在 **Android 应用**中，点击**下载到本应用**，应用会自行运行模型（包含进度条、断点续传和 SHA-256 校验）。该内置引擎已在 Android 模拟器上用 0.5B 模型测试过；真实手机上的速度和发热尚未测量。详见 [`docs/ENGINE.md`](docs/ENGINE.md)。适配判断只是估计（存放模型文件的空间约为内存的一半减去 0.6 GB），并非实测。

你的 key 只在菜单中输入，仅保存在该设备的浏览器或应用里。它绝不会出现在存档中，也不在本仓库中。无论哪个后端给出答案，同一个护栏都会检查：

```
fuse(A, B)
 ├─ 已记录的配方？  → 立即得出结果（21,404 对）
 ├─ 已缓存的 AI 答案？ → 复用，保证游戏前后一致
 └─ 询问 Ollama（本地，JSON 模式输出，temperature 0）
       └─ 护栏：必须是 110k 条词典中真实存在的词
            ✗ 编造 / 非汉字 / 过长 → 带着反馈重试
            ✓ 拼音和释义都来自词典，从不来自 AI
```

护栏让 AI 只能添加真实的词，而不能教你假的词。托管模型也无法绕过它。句子评分和 NPC 对话遵循同样的规则。

即使没有 Ollama，游戏依然可以运行：21,000 多条已记录的配方始终可用。未知的组合只会没有反应。在造句中，与某个人工核对过的示例相符的自由造句，也会离线验证。

---

## 🚀 快速开始

1. 克隆仓库，然后双击 **`start.bat`**，或运行：
   ```bash
   python tools/serve.py
   ```
   再打开 **http://localhost:8765**。
2. *（可选，用于 AI 合成）* 安装 [Ollama](https://ollama.com) 并拉取一个小模型，例如：
   ```bash
   ollama pull gemma4:mini
   ```
   游戏会在 `localhost:11434` 检测到它，你也可以在 ☰ 菜单中切换模型。

**先体验带进度的版本：** 打开 **http://localhost:8765/?demo=1**。它使用单独的演示存档（79 个词，第 16 级），因此你的真实进度不会受影响。加上 `&fresh=1` 可以重建，或使用 `&fresh=1&blank=1` 得到空存档。

> 请通过本地服务器打开游戏，不要直接双击 `index.html`。浏览器会阻止从 `file://` 页面加载笔画数据和访问 Ollama。

进度会自动保存在你的浏览器中。使用 **☰ → Export save** 可以备份，或将进度转移到另一台电脑。

---

## 📱 Android 应用

手机应用是用 [Capacitor](https://capacitorjs.com) 包装的同一个游戏。手机上没有 Ollama，因此请打开 **☰ 菜单 → AI**，选择 **Groq**，并粘贴你的 key（或让 **Ollama** 指向你电脑上运行的服务）。即使不使用任何 AI，应用也可以用全部已记录的配方正常游玩。

<div align="center">
<img src="docs/demo-android.gif" alt="应用在 Android 模拟器上运行的录屏：合成、图鉴、旅途" width="22%">
<img src="docs/screenshot-android-forge.jpg" alt="Android 上的锻造台" width="22%">
<img src="docs/screenshot-android-codex.jpg" alt="Android 上的图鉴" width="22%">
<img src="docs/screenshot-android-journey.jpg" alt="Android 上带摇杆的旅途" width="22%">

*录制于 Android 14 模拟器。*
</div>

**构建 APK**（详见 [`mobile/README.md`](mobile/README.md)）：
- **无需设置：** 在 GitHub 上打开 **Actions → Build Android APK → Run workflow**，然后下载 `cinnabar-debug-apk` 构件。
- **本地构建：** 安装 Node、JDK 17 和 Android SDK，然后执行 `cd mobile && npm install && npm run android:init && npm run build:apk`。

---

## 🧰 底层实现

- **无框架，无需构建步骤。** 纯 JavaScript、canvas 和 Web Audio。修改文件后刷新即可。
- **程序化音频。** Karplus-Strong 古琴拨弦、锣和钟，实时合成。
- **可调节的效果。** 完整或减弱动效（☰ 菜单）。减弱模式默认跟随系统设置。
- **自测套件。** 打开 `tests/guardrail.html`（也可从 ☰ 菜单进入）运行自动检查。
- **关于"本地"的一个说明：** 使用 Ollama 时，AI、词典、笔画和你的存档都留在你的电脑上。唯一的外部请求是 Google Fonts 的字体（它不会阻塞加载，离线时回退到系统字体）。如果选择托管服务商，AI 看到的字词和句子会被发送给该服务商。

### 项目结构

```
index.html            界面框架
css/style.css         赛博墨色主题、字块/稀有度样式、动画
css/mobile.css        触控、键盘焦点、手机和横屏布局
mobile/               使用 Capacitor 构建的 Android（APK）包装
.github/workflows/    android.yml 在 GitHub Actions 中构建调试版 APK
js/lexicon.js         词典查询、稀有度等级、搜索、为 AI 检索
js/engine.js          游戏逻辑：合成/拆分、经验值、连击、任务、徽章、连续记录、存档
js/ollama.js          AI 桥接（Ollama / Groq / 任何兼容 OpenAI 的接口）+ 护栏过滤
js/vfx.js             canvas 粒子：爆发、冲击波、光线、墨迹、漩涡、环境背景
js/audio.js           Web Audio 合成：古琴拨弦、锣、钟、环境音
js/strokes.js         来自 Make Me a Hanzi 笔画数据的动画毛笔笔画
js/graph.js           带血缘追踪的力导向星座图
js/ui.js              字块拖放、揭示、图鉴、界面信息与菜单
js/world.js           旅途：程序生成的地图、精灵、灯笼照明、罗盘
js/book.js            HSK 词典：每级词表、当前可锻造状态、构建计划
js/talk.js            旅途：对话、任务、佛像心愿、课程、交易、AI 聊天
js/loom.js            造句（挑战、AI 评分、日志）
js/cards.js           间隔重复卡片：7 种复习模式、笔画描摹
js/touch.js           长按图鉴、旅途摇杆
js/demo.js            ?demo=1 预设演示存档
data/story.js         序章 + 6 个 HSK 章节及其字根
data/world.js         村民、对话台词和任务
data/sentences.js     语法词 + 造句挑战
data/examples.js      手写示例句（离线卡片例句）
data/*.js, strokes/   由 tools/build_data.py 生成
docs/                 本 README 使用的截图和演示
tests/guardrail.html  自测套件
```

使用 `python tools/build_data.py <raw_dir>` 重建数据（源文件说明见脚本的文档字符串）。没有原始文件时，`node tools/add_puzzles.cjs` 只会根据已附带的数据重新计算任务目标。

---

## 🛠️ 制作过程

- **开发：** **Claude Code**（Anthropic 的命令行 AI 编程助手），通过自然语言对话完成需求说明、编码、测试和修复；使用 **Claude in Chrome** 扩展进行真实的浏览器测试和截图。
- **游戏内的 AI（可选）：** 本地 Ollama（gemma4:mini）、Groq（用户自己的 key）或任何兼容 OpenAI 的接口。每个 AI 答案都必须通过**词典护栏**：只有 CC-CEDICT 中真实存在的词才会被接受。
- **由本人完成的工作：** 产品方向和优先级（先做网页版，再做安卓版，加入 Groq key 选项，为手机推荐实时搜索的 Hugging Face 小模型，应用内下载模型），决定哪些下载和部署可以进行，接受或拒绝结果。

**真实用户反馈。** 在获得同意的情况下，与至少两位真实用户进行试用后，他们的原话（匿名）以及因此做出的改进将添加在此处。

| 用户（匿名） | 反馈（原话） | 据此做出的改进 |
|---|---|---|
| 用户 A（已同意） | "我是中国人，但我从来没见过这些词" | 加入了旅途：村民和任务把词放在语境里介绍，新玩家在被要求使用之前就先见到它们。（旅途包含在第一次提交 004309e 中。） |
| 用户 B（已同意） | "这个对语法没什么帮助" | 加入了带语法反馈的造句功能（是否语法正确、评分、修改建议），并把评分改为判断意思而不是字面一致（773f3cc）。造句功能同样包含在 004309e 中。 |

---

## 🔒 隐私与数据

不收集任何个人数据。进度只保存在你的设备上。API key 只存在你自己的设备中：不在代码、存档或应用安装包里。使用托管 AI 服务商时，AI 看到的字词和句子会发送给你选择的服务商（应用中会有提示）。

---

## 🗺️ 路线图

- 🔏 **签名正式版 APK 和应用商店上架。** 目前的工作流构建的是可以直接侧载的调试版 APK。
- 🌐 **免费托管的 API。** 让人们无需安装 Ollama 也能游玩。AI 仍是可选的，已记录的配方始终可离线使用。

---

## 📚 数据来源

- **CC-CEDICT**：CC BY-SA 4.0，https://cc-cedict.org
- **Make Me a Hanzi**（部件分解、词源提示、笔画图形）：LGPL / Arphic Public License，https://github.com/skishore/makemeahanzi
- **SUBTLEX-CH** 词频：Cai & Brysbaert (2010)
- **complete-hsk-vocabulary**：MIT，https://github.com/drkameleon/complete-hsk-vocabulary
- **字体**：Google Fonts（马善政楷体、思源宋体 Noto Serif SC、Space Grotesk、JetBrains Mono；开放许可）

本项目是一个独立的个人项目。它未获得任何大学、院系或比赛主办方的认可、隶属或呈现。

<div align="center">

*以字为墨，以炉为器。*

</div>
