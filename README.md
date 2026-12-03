> **2026 AI Vibe Coding 大赛**
> 主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部
>
> **2026 AI Vibe Coding Competition**
> Presented by the Division of Intercultural Communication
> School of Humanities and Social Science
> The Chinese University of Hong Kong, Shenzhen

**本 README 为中英双语 · This README is bilingual:** [中文说明](#中文说明) · [English summary](#english-summary) · 完整英文文档见下方 / the full English documentation continues below.

**在线体验 · Try it:** `TODO(你): 部署后把链接填在这里 / paste the live link here after deploying`　(add `/?demo=1` to open a pre-filled demo save · 链接后加 `/?demo=1` 可打开已有进度的演示存档)

---

## 中文说明

**字炉 Hanzi Forge** 是一个学习汉字和词汇的游戏：把汉字的部件拖到一起「合成」新字新词，双击把字「拆开」，在像素小村里和村民对话、完成任务，并用闪卡、选择题、拼音输入、声调题和**笔顺描红**来复习。内容按 HSK 1–6 级排列。

**这个项目为谁而做？** 学习中文的同学（尤其是国际学生和零基础到 HSK 6 的学习者）。*[TODO(你): 请改成你真实面对的用户]*

**解决什么问题？** 记汉字常常是死记硬背，字形、读音和词义互相割裂。字炉让学习者通过「部件 → 汉字 → 词语」的组合与拆分，理解字为什么长这样、词是怎么来的；每个新词都附发音、释义和例句。

**怎么使用？**
1. 打开链接，点「点火」。
2. 把一个字块拖到另一个字块上合成（如 日 + 月 → 明）；双击（手机上双击/长按）拆分或查看字典。
3. 完成底部的任务、去「旅」里和村民说话、用「句」造句、用「卡」复习（可选：选择题、拼音输入、声调、笔顺描红）。
4. 想要 AI 现场造新词？在 ☰ 菜单 → AI 里选择 Ollama（本机）、Groq（自己的 key）或手机本地模型。**不开 AI 也能完整游玩。**

**使用的 AI 工具与分工。**
- 开发：**Claude Code**（Anthropic 的命令行 AI 编程助手，用自然语言对话完成需求说明、编码、测试、改错）；用 **Claude in Chrome** 扩展做浏览器里的实际操作与截图测试。完整的对话与改进过程见 [`docs/competition/AI_COLLABORATION_LOG.md`](docs/competition/AI_COLLABORATION_LOG.md)。
- 游戏里的 AI（可选）：本机 Ollama（gemma4:mini）、Groq（用户自己的 key）或任何兼容 OpenAI 的接口。AI 的每个回答都要通过「词典护栏」：只有 CC-CEDICT 词典里真实存在的词才会被接受。
- **由人完成的工作 [TODO(你): 请核对并按事实修改]：** 提出产品方向和优先级（先做网页版、再做安卓版，加入 Groq key 选项，用 Hugging Face 实时搜索小模型并按手机配置推荐，应用内下载模型），决定哪些下载/部署可以进行，验收结果并提出修改意见。*[在这里补充你亲自做的编码、测试、找用户等工作]*

**真实用户反馈（至少两位）。** `TODO(你)`：按 [`docs/competition/FEEDBACK_GUIDE.md`](docs/competition/FEEDBACK_GUIDE.md) 征得同意后让至少两位真实用户试用，把他们的原话写在这里（可匿名）。*这里不能由 AI 代写。*

| 用户（匿名） | 反馈（原话） | 我们据此做的改进 |
|---|---|---|
| `TODO` | `TODO` | `TODO` |
| `TODO` | `TODO` | `TODO` |

**隐私与安全。** 不收集个人信息，进度只保存在你的设备上；API key 只存在你自己的设备，不在代码、存档或安装包里。使用托管 AI 时，AI 看到的字词和句子会发给你选择的服务商（界面里有提示）。

**数据来源。** CC-CEDICT（CC BY-SA 4.0）、Make Me a Hanzi（LGPL / Arphic）、SUBTLEX-CH、complete-hsk-vocabulary（MIT）；字体来自 Google Fonts。详见下方英文文档末尾。

---

## English summary

**Hanzi Forge** is a game for learning Chinese characters and words. Drag character parts together to *fuse* new characters and words, double-click to *split* them, explore a pixel village and talk to the villagers, and review with flashcards, multiple-choice quizzes, typed pinyin, a tone quiz and **stroke-by-stroke tracing**. Content follows HSK 1–6.

**Who is it for?** People learning Chinese, especially international students, from beginners to HSK 6. *[TODO(you): change this to the users you actually tested with]*

**What problem does it solve?** Characters are often memorised by rote, with shape, sound and meaning kept apart. Forging words from parts shows *why* a character looks the way it does and how words are built; every new word comes with pronunciation, a meaning and an example sentence.

**How is it used?**
1. Open the link and press **Ignite**.
2. Drag one tile onto another to fuse them (日 + 月 → 明). Double-click (double-tap / long-press on a phone) to split or open the dictionary entry.
3. Finish the quest at the bottom, talk to villagers in **旅**, weave sentences in **句**, review in **卡** (flip, quiz, type, tones, trace).
4. Want an AI to forge new words live? ☰ Menu → AI → Ollama (your PC), Groq (your own key) or a model on your phone. **The game is fully playable without any AI.**

**AI tools used, and what people did.**
- Development: **Claude Code** (Anthropic's command-line AI coding assistant), driven by natural-language conversation for requirements, coding, testing and fixing; the **Claude in Chrome** extension for real browser testing and screenshots. The full conversation history of improvements is in [`docs/competition/AI_COLLABORATION_LOG.md`](docs/competition/AI_COLLABORATION_LOG.md).
- In-game AI (optional): local Ollama (gemma4:mini), Groq (the user's own key) or any OpenAI-compatible API. Every AI answer must pass a *dictionary guardrail*: only words that really exist in CC-CEDICT are accepted.
- **Done by people [TODO(you): check and correct against what really happened]:** product direction and priorities (web version first, then Android, a Groq key option, live Hugging Face search for small models with a suggestion for the phone, in-app model download), approving which downloads and deployments may happen, accepting or rejecting results. *[Add the coding, testing and user research you did yourself.]*

**Real user feedback (at least two users).** `TODO(you)`: follow [`docs/competition/FEEDBACK_GUIDE.md`](docs/competition/FEEDBACK_GUIDE.md), get consent, let at least two real people try it, and record their words here (anonymised). *This part must not be written by the AI.*

| User (anonymous) | Feedback (their words) | What we changed because of it |
|---|---|---|
| `TODO` | `TODO` | `TODO` |
| `TODO` | `TODO` | `TODO` |

**Privacy and safety.** No personal data is collected. Progress stays on your device. API keys live only on your own device: they are not in the code, the saves or the app package. With a hosted AI provider, the words and sentences the AI sees are sent to the provider you chose (the app says so).

**Data sources.** CC-CEDICT (CC BY-SA 4.0), Make Me a Hanzi (LGPL / Arphic), SUBTLEX-CH, complete-hsk-vocabulary (MIT); fonts from Google Fonts. See the end of the English documentation below.

---

<div align="center">

# 炉 Cinnabar
### 字炉 · *Hanzi Forge*

**Fuse characters. Split them apart. Watch Mandarin grow.**

[![AI: local or your own key](https://img.shields.io/badge/AI-local%20or%20your%20own%20key-e8412f?style=for-the-badge)](#-ai-runs-on-your-machine-or-with-your-own-key)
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
- **No setup:** on GitHub, open **Actions → Build Android APK → Run workflow**, then download the `hanzi-forge-debug-apk` artifact.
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

## 🗺️ Roadmap

- 🔏 **A signed release APK and a Play Store listing.** The workflow builds a debug APK you can sideload.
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
