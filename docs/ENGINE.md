# On-device AI engine (Android)

The Android app can run a small language model **inside the app**: no server, no key, nothing leaves the phone.
Choose **☰ Menu → AI → Provider → On this device (built in)**. The option exists only inside the Android app.

## How it fits together

```
Model finder (js/models.js)  --tap "Download to this app"-->  LocalLlm plugin (Java)  --> app private storage  files/models/*.gguf
Ollama bridge (js/ollama.js, provider "device")  --complete()-->  LocalLlm.generate  --JNI-->  llama.cpp (C++)
                                                                              every answer still goes through the Guardrail
```

| Piece | Where |
|---|---|
| Capacitor plugin (Java) | `mobile/plugins/capacitor-local-llm/android/src/main/java/app/hanziforge/localllm/` |
| JNI wrapper + CMake | `.../android/src/main/cpp/llm_jni.cpp`, `CMakeLists.txt` |
| llama.cpp source (not committed) | `.../android/src/main/cpp/llama.cpp/`, fetched by `mobile/fetch-llama.cjs` |
| JS provider `device` | `js/ollama.js` |
| Download UI, downloaded-models list | `js/models.js` |

Plugin API (`window.Capacitor.Plugins.LocalLlm`): `status()`, `listModels()`, `download({url, filename, sha256?})` with
`downloadProgress` events `{file, received, total, bytesPerSec}`, `cancelDownload()`, `deleteModel({file})`, `load({file})`,
`unload()`, `generate({messages, maxTokens, temperature, seed})` -> `{text, tokens, ms, promptTokens, tokensPerSec}`, `cancelGenerate()`.

### Behaviour
- **Download**: resumable (`NAME.gguf.part` plus an HTTP `Range` request), https from `huggingface.co` only, free space is checked first (file size + 300 MB), SHA-256 is verified when Hugging Face supplies one (`lfs.sha256`), then the file is renamed. Cancel keeps the partial file so it can be resumed. Nothing downloads without an explicit tap.
- **Run**: model is memory-mapped, `n_ctx` 2048, threads = min(4, cores), CPU only. The model's own chat template is applied (ChatML if it has none). Sampler chain: **grammar** (llama.cpp's generic `grammars/json.gbnf`, so the output is always valid JSON) then top-k 40, top-p 0.95, temperature, seeded pick (greedy at temperature 0). Stops at end-of-generation, `maxTokens`, or cancel. Runs on a background thread. The model loads lazily on the first answer, and is unloaded when the player switches provider or the app is destroyed.
- **Errors** (bad or non-GGUF file, too big for the phone's RAM, out of memory, disk full, dropped connection, checksum mismatch) come back as clear messages, not crashes.
- The JSON grammar guarantees *valid JSON*, not the schema: the schema is spelled out in the prompt (as for hosted APIs) and the Guardrail checks the content.

## Pinned versions and licences

| Component | Version | Licence |
|---|---|---|
| llama.cpp / ggml | tag **b12800** (2026-11-26), `mobile/fetch-llama.cjs` | **MIT** |
| Capacitor | 6.x | MIT |
| Android NDK | 27.2.12479018 | Android NDK licence |
| CMake | 3.22.1 | BSD-3 |

The llama.cpp MIT licence text is `llama.cpp/LICENSE` in the fetched source, and must be kept with any binary distribution
(the APK contains compiled llama.cpp/ggml code in `liblocalllm.so`). Models are separate works with their own licences
(the finder shows each model's licence; check the model page).

## Rebuild

```bash
cd mobile
npm install                 # registers the local plugin (file: dependency)
node fetch-llama.cjs        # downloads the pinned llama.cpp tarball (skipped if present)
npm run android:init        # first time only (fetches llama.cpp, copies the web app, adds android/)
npm run build:apk           # sync + gradlew assembleDebug
```
Needs JDK 17, Android SDK 34 with `ndk;27.2.12479018` and `cmake;3.22.1`. Native ABIs: `arm64-v8a` and `x86_64` (`abiFilters` in the plugin's `build.gradle`).
On Windows build from a **short path** (long-path limits break the CMake/Ninja step), for example `C:\hf\proj`.
A first build compiles llama.cpp twice (once per ABI) and takes several minutes.
To change the llama.cpp version: edit `TAG` in `fetch-llama.cjs`, re-run it, rebuild, and expect to adapt `llm_jni.cpp`
(this tag already marks `llama_batch_get_one`/`llama_decode` deprecated; they still work and the warning is silenced).

## Known limits
- **Android 8.0 (API 26) or newer** for the engine (llama.cpp needs `posix_madvise`). The app itself still installs on older Android; the provider then reports that the engine could not start.
- CPU only, baseline instruction set (no dot-product/i8mm tuned build), so a phone is slower than it could be. A multi-variant build (`GGML_CPU_ALL_VARIANTS` with dynamic backends) would be a later speed-up.
- Download runs while the app is in the foreground; if Android kills the app the partial file stays and can be resumed (no foreground service yet).
- One model at a time, 2048-token memory. Very long conversations with the village characters are trimmed by the game, not by the engine; a prompt that does not fit is refused with a message.
- Tiny models (0.5B) are weak at Chinese; the Guardrail rejects bad answers, so expect more "the AI could not forge that" results than with a large model. 1.5B-3B models are better but slower and warmer.
- Real arm64 phone speed, heat and low-RAM behaviour have **not** been measured. See the test record below.

## Verified on an emulator (2026-12-03/04)

Setup: Android 14 (API 34) **x86_64** emulator, 4 GB RAM, 4-6 vCPU, WHPX acceleration, software GPU, host PC (not a phone).
APK: `app-debug.apk` 21.2 MB containing `liblocalllm.so` for both `arm64-v8a` (6.0 MB) and `x86_64` (6.7 MB).
Screenshots are in [`engine-evidence/`](engine-evidence/).

| Check | Result |
|---|---|
| In-app download (Qwen/Qwen2.5-0.5B-Instruct-GGUF Q4_K_M, 491,400,032 bytes) | Worked, progress bar and MB/s shown (`08-downloading.png`). The emulator's network dropped the connection at about 27 MB ("Software caused connection abort"); the app showed the error, kept the `.part` file and **Resume** continued with an HTTP Range request to the end. |
| Checksum | The app verified SHA-256 before renaming; `sha256sum` of the stored file independently gave the same `74a4da8c...a9db` that Hugging Face lists. |
| Cancel a download | Kept the partial file (24 MB) and offered Resume. |
| Choose "On this device" | Provider and model shown as connected (`14-settings-device.png`); the title screen then says "AI ready (On this device (built in))". |
| Restart keeps the model | Force-stop and relaunch: still "AI ready", no re-download. |
| Real AI fusion by touch | Dragging 火 onto 女 (no recorded recipe) showed "AI: No recipe on record. Asking qwen2.5-0.5b-instruct-q4_k_m.gguf to forge 火 + 女…", and after the Guardrail accepted the answer a new **火鸡** tile with the AI badge appeared; stats showed `aiAccepted: 1` (`48-final.png`). |
| UI stays responsive while generating | The settings menu opened instantly while the model was running (`45-menu-open-mid-generation.png`). Generation runs on its own thread. |
| Output always valid JSON | Yes in every call logged (grammar sampler). Wrong *content* is rejected by the Guardrail (`non_cjk`, `echo`, `not_a_word`). |
| Speed | Decode **11-19 tok/s** (typically 15-17); prompt processing about 60 tok/s once the file is in the page cache. A first answer after loading is slower (about 17 s for a 418-token prompt) because the memory-mapped file is read from disk. Model load took 1-2 s. This is an x86 emulator on a desktop CPU with AVX2: **do not read it as phone speed**. |
| Quality of a 0.5B model | Poor but safe. On 10 pairs with no recorded recipe it produced an accepted word 4 times (山羊, 火鸡) and was rejected 6 times. Sentence grading gave valid grades with correct translations (3 of 3) after the prompt-template fix below. |
| Cancel generation | `cancelGenerate` stopped a long generation after 2.6 s and the next answer worked (0.8 s). |
| Delete frees space | Free space 6.47 GB -> 6.96 GB, folder empty, AI shows offline with a hint (`51-deleted.png`). |
| arm64-v8a | **Compiles and links** (`lib/arm64-v8a/liblocalllm.so` is in the APK). It could not be run: no arm64 device or emulator here. |

Problems found and fixed during the run (kept for whoever changes this next):
1. Excluding folders when unpacking llama.cpp removed `src/models`, which the library needs. `fetch-llama.cjs` now unpacks everything.
2. llama.cpp needs `posix_madvise` (API 23+): the native library is built for API 26 (`-DANDROID_PLATFORM=android-26`).
3. A first, un-optimised x86_64 build was about 0.5 tok/s. Enabling AVX2/FMA for the x86_64 emulator build, and 6 vCPUs, gave 11-19 tok/s. (The grammar sampler was also moved out of the sampler chain so it only checks the chosen token, as llama.cpp's own sampler does; this did not change the speed on its own but is the cheaper design on a 150k-token vocabulary.)
4. A 0.5B model copies a raw JSON schema back as its "answer". For this provider the prompt now shows a fill-in template (`{"result": "<...>", ...}`) instead of the schema.

Not verified: real arm64 phone speed and heat, behaviour on 3-4 GB phones under memory pressure, long sessions, the Android back button during a download, a download surviving the app being backgrounded, and any model other than Qwen2.5-0.5B.
