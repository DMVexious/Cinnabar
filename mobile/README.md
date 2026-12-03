# Hanzi Forge for Android

This folder wraps the web game (one level up) as an Android app with [Capacitor](https://capacitorjs.com).
The game code is not copied or forked: `npm run web` copies `index.html`, `css/`, `js/` and `data/` into `www/`, and Capacitor packages that.

## Build the APK

### Easiest: GitHub Actions (nothing to install)
1. Push the repo to GitHub.
2. **Actions → Build Android APK → Run workflow.**
3. Download the `hanzi-forge-debug-apk` artifact, unzip it, and install `app-debug.apk` on your phone (allow "install unknown apps" for your file manager).

### Locally
You need Node 18+, **JDK 17** and the **Android SDK** (Android Studio installs both; set `ANDROID_HOME`).

```bash
cd mobile
npm install
npm run android:init     # one time: generates the android/ project
npm run build:apk        # -> android/app/build/outputs/apk/debug/app-debug.apk
npm run open             # or open the project in Android Studio
```

After changing the web game, run `npm run android:sync` to repackage it.

## Using the AI on a phone

Ollama can't run on a phone. Open **☰ Menu → AI** in the app and either:

- choose **Groq**, paste your key from <https://console.groq.com/keys>, and press **Test connection**; or
- choose **Ollama** and enter the address of Ollama running on your PC, e.g. `http://192.168.1.20:11434`. Start Ollama there with `OLLAMA_HOST=0.0.0.0` (and allow it through the firewall).

The key is stored only in the app's local storage on that phone. It is not in the APK, not in the repo and not in save files. Words and sentences the AI sees are sent to the provider you chose. Without any AI the game still works from its recorded recipes.

## A small model on the phone

☰ Menu → AI → **Find a model for this phone…** searches Hugging Face for small GGUF models and marks each file *fits* / *tight* / *too big* for your RAM (about half your RAM minus 0.6 GB is treated as room for the model file). Pick a file, download it, and run it with an app that serves an OpenAI-style address on the phone, for example llama.cpp's `llama-server` in Termux:

```
llama-server -m "model.gguf" --host 127.0.0.1 --port 8080 -c 4096
```

Then choose **This phone** (it uses `http://127.0.0.1:8080/v1`, no key) and press **Test connection**. The app does not run models itself. A bundled engine would need native code and a 1-2 GB in-app download, which is a bigger step that should be tested on a real phone first. Models are chosen by name from live Hugging Face results, so check a model's licence on its page; the finder skips gated models in its suggestions.

## Notes

- Network requests go through Capacitor's native HTTP (`CapacitorHttp` in `capacitor.config.json`), which avoids browser cross-origin limits and allows plain-`http` addresses on your home network.
- **Export save** opens the Android share sheet (the web version downloads a file). **Import save** uses the normal file picker.
- Text-to-speech uses the phone's own Chinese voice if one is installed (Settings → Language → Text-to-speech).
- The debug APK is unsigned for the Play Store. A release build needs your own signing key.
- **Back button:** closes the open panel or conversation first, then returns from a side screen to the Forge, and only then puts the app away.
- **Build status:** the debug APK compiles (Capacitor 6, JDK 17, Android SDK 34, about 12 MB, package `app.hanziforge.game`, minSdk 22, targetSdk 34, `INTERNET` permission only) and was installed and run on an **Android 14 emulator**. On it: the game loads and renders in the phone layout, dragging a tile onto another fuses them, a long-press opens the codex, the Journey joystick walks and the talk button opens a conversation, the Back button behaves as above, and the touch wording is shown. Things that need a real phone and were not checked: speech (the emulator has no Chinese voice), the Export-save share sheet, performance on a low-end device, and a real Groq key. Also on the emulator, the in-app **AI settings** were exercised against the Ollama on the host PC (`http://10.0.2.2:11434`): the connection test found `gemma4:mini`, and fusing 心 + 土 produced an AI-forged 中心 through the app's native network layer and the Guardrail.
- The AI layer is covered by `tests/guardrail.html`, and the hosted-API path was also run against a real OpenAI-compatible server (a local Ollama) while writing it. It has not been run against Groq itself, 

To check the parts an emulator can't (speech, the share sheet, a real Groq key, speed on a slow phone), follow [`PHONE-TEST.md`](PHONE-TEST.md).
