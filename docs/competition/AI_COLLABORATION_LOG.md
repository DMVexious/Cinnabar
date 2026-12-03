# AI Collaboration Log · AI 协作记录

> **2026 AI Vibe Coding 大赛** · 主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部
> **2026 AI Vibe Coding Competition** · Presented by the Division of Intercultural Communication, School of Humanities and Social Science, The Chinese University of Hong Kong, Shenzhen

**What this is.** A record of how the project was improved by talking to an AI coding assistant (**Claude Code**, with the Claude Sonnet 5.5 model, plus the Claude in Chrome browser extension for testing). Prompts are quoted **word for word** (typos kept) from the conversation of **3 December 2026**. Nothing here was invented afterwards.

**Not in this log yet [TODO(you)]:** the first working session of 2 December 2026, which created the original game (the git history shows commits on that day: *Initial commit*, *HSK-ordered quest track…*, *Make the menu scroll…*, *Keep the HSK Book panel inside the window*, *Rewrite README…*). Add its key prompts from your own chat history. The AI cannot see that earlier session, so it must not be written for you.

**How to read the "Participant decision" lines.** They record choices the person made in the conversation. Please check each one is accurate.

---

## Round 1 · Review the game and plan (3 Dec)

**Key prompt.** "Check on the game, what would be changes or what do you think about the game in terms of interactivity, fun, studying,  and if you were to demonstrate it how would you go about it?"

**What the AI did.** Read the whole code base (through an exploration helper) and reported strengths and gaps for interactivity, fun and studying, and a demo plan.

**Problems found.** Quests stopped at HSK 4 although the README promised HSK 1–6; split and codex needed double-click/right-click (unusable on touch); no keyboard path; no phone layout; cards were self-graded only; no stroke practice.

**Participant decision.** Approved the plan, and set the order: *"finish all the HTML version first, then we can work on the mobile APK version (ie, how to make the ai shit work, perhaps groq or something like this, add the groq key option or smth )"*.

## Round 2 · Content gap, touch and phone layout

**What changed.** HSK 5–6 quests added (62 → 118); long-press opens the dictionary entry, double-tap splits, an on-screen joystick for the village, keyboard control of tiles, screen-reader labels, phone and landscape layouts.

**Problems and fixes.** The first quest list pushed some HSK 1–4 quests out (they shared one cap), so HSK 5–6 got their own cap. The first long-press test did nothing because the code looked the word up in the wrong place; it was found by testing in a browser and fixed.

## Round 3 · Study depth

**What changed.** Four new card modes (multiple-choice quiz, type the pinyin, tone quiz, trace the character stroke by stroke), 111 hand-written example sentences so cards work offline, offline sentence checking against those examples, hints that say what to do next.

**Problems and fixes.** The tracing box overlapped the meaning text on the card, and the back of cards was cramped; both fixed after looking at screenshots. Stroke tracing was tested by simulated and then real mouse drags.

## Round 4 · "Finish until nothing is left"

**Key prompt (goal).** "Just finish up till you believe theres nothing to add anymore"

**What the AI did.** Added a pre-filled demo save (`?demo=1`), recorded real screen recordings of every screen for the README, rewrote the docs, and repeatedly reported honestly what it could not verify.

**Participant decision.** Allowed specific downloads for building and testing (Android build tools, then an emulator), and later said *"i think its all good"* about the remaining checks.

## Round 5 · Pluggable AI and the Android app

**Key prompt.** The Groq key option (Round 1) became a real feature: the AI can be local Ollama, Groq with the user's own key, or any OpenAI-compatible server. A Capacitor Android wrapper and a build workflow were added.

**Problem found by real testing.** Run against a real OpenAI-style server (the local Ollama), a "thinking" model returned **empty answers**, which a fake test server could never have shown. The client now detects that, retries with reasoning turned down, and remembers what worked. Two regression tests added.

**Participant decision.** Asked for a Groq key option. (The AI designed it so the key is typed by the user and stored only on the device, never in the code or saves.)

## Round 6 · Testing the Android app on an emulator

**What the AI did.** With the participant's permission, installed an Android emulator, ran the app, and drove it with real touch input.

**Problems found and fixed.** The Android Back button closed the whole app (now: close panel → leave a side screen → put the app away); the dictionary panel was see-through on the phone's browser engine; the touch wording only appeared after the first tap; the save note said "browser" inside the app. It also proved an AI fusion working inside the app through the native network layer.

## Round 7 · Small models on phones

**Key prompts.**
- "Oh yeah perhaps we can add something like a download link for smaller models that even phones cna install? Something new also, like the inkling series perhaps? Just something that wont hallucinate and can run on most modern phones with like 8gb vrams"
- "Perhaps something they can choose? I was thinking that it just focnnects to some huggingface thing cause i've seen ebfore in apps that you can have a live search kind of thing to like huggingface, and so they can choose the model, and we give like a suggested model for whatever phone they have too or something with some algorithm? Would this be possible? "
- "I think it's fine, even if its a 1-2gb in app download, i think it'll be better since the user doenst have to go outside of the web to be able to sue it, itll be more simple and native towards the application"

**What the AI did.** Searched the web: the only "Inkling" model found (Inkling-Small) is 13–17 GB, not phone-sized; said no model can promise it won't hallucinate (the dictionary guardrail is what protects the game); proposed and built a **Model finder** (live Hugging Face search, a fits / tight / too-big label from the phone's RAM, suggestions that prefer families good at Chinese). 13 new tests (115 in total).

**Participant decisions.** Asked for live search and a phone-based suggestion instead of a fixed list, then chose to build the engine **inside** the app (1–2 GB in-app download) rather than require a second app, and asked for a helper agent to build it while the competition entry is prepared.

## Round 8 · Built-in on-device engine

**What the AI did.** A helper agent (a second AI worker started by the main session, working on its own git branch) built the engine: a small Android plugin around llama.cpp (an open-source engine for running models locally), an in-app model downloader with progress, resume and a SHA-256 check, and a new "On this device (built in)" AI choice. The main session then inspected the branch (authorship, no keys, files as reported), merged it, and re-ran the whole test suite (148 of 148 pass).

**Problems found by real testing (by the helper, on the Android emulator).** The first build failed on the engine's source unpacking and on an Android API level; the 0.5B test model copied the answer schema back instead of answering, so every sentence grade failed until the prompt became a fill-in template; the emulator's network dropped the download at about 27 MB, which was handled by resuming. The tiny model forges poorly (4 of 10 unrecorded pairs were accepted, 6 were rejected by the dictionary guardrail), which is exactly the case the guardrail exists for.

**Participant decisions.** Chose to build the engine inside the app and accept a 1–2 GB in-app download; approved the developer downloads and the helper agent; asked that all tools be kept in one folder so nothing is downloaded twice.

**Not verified.** Real arm64 phone speed, heat and battery; 3–4 GB phones under memory pressure; any model other than Qwen2.5-0.5B. Details in `docs/ENGINE.md`.

---

## What the AI did vs. what the person did

| AI (Claude Code) | Person (participant) |
|---|---|
| Wrote and edited the code, tests and documents; ran browser and emulator tests; found and fixed the bugs listed above | Set the goal and priorities; chose the features (Groq key option, live model search, phone suggestions, in-app download); approved every download and tool installation; decided what counted as finished; **[TODO(you): add what you coded, tested, drew, wrote or researched yourself]** |

## Honest limits

- No real phone has run the app yet; the checklist for it is `mobile/PHONE-TEST.md`.
- No real Groq key has been tried (the same code was tested against a real OpenAI-compatible local server).
- User feedback from real people is **not** in this file; it belongs in the README table, after consented tests.
