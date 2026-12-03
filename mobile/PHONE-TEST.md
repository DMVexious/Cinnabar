# Phone test checklist (about 10 minutes)

The Android app was run on an emulator and passed (see `README.md`). These are the things only a real phone, or your own Groq key, can check. Tick them off, and tell me what fails.

## Install
1. Copy `hanzi-forge-debug.apk` to the phone. Open it, and allow "install unknown apps" if asked.
2. Launch **Hanzi Forge**. The title screen should say *Double-tap* and *Long-press*, not *Double-click*.

## Touch and layout
- [ ] Tap **Ignite**. Twelve tiles appear and nothing is cut off at the screen edges.
- [ ] Drag 日 onto 月: they fuse into 明, and the tile stays under your finger while you drag.
- [ ] Double-tap 明: it splits back into 日 and 月.
- [ ] Long-press a tile: its codex opens and is readable.
- [ ] Turn the phone sideways: the layout still fits.
- [ ] 旅 Journey: the joystick walks, 跑 run speeds up, 对话 talk opens a conversation when someone is close.
- [ ] Android **Back**: closes a panel first, then returns to the Forge, then puts the app away.

## Sound and speech (needs a real phone)
- [ ] A new discovery plays a sound, and the ♪ button mutes it.
- [ ] With a Chinese voice installed (Settings → System → Languages → Text-to-speech), a new word is spoken aloud. If there is no Chinese voice the game should stay silent and keep working.

## Save files
- [ ] ☰ Menu → **Export save** opens the Android share sheet. Send it to yourself.
- [ ] ☰ Menu → **Reset progress**, then **Import save** with that file: your words come back.

## Cards
- [ ] 卡 Cards → **Write**: trace a character with your finger. Strokes are accepted in order and the page doesn't scroll while you draw.
- [ ] **Type** mode: the on-screen keyboard appears and doesn't cover the answer box.

## AI (needs your own key)
1. ☰ Menu → AI → Provider **Groq**. Get a free key at <https://console.groq.com/keys> and paste it into **API key**.
2. Press **Test connection**. Expected: `✓ Groq · <model name>`. A wrong key should say *The server rejected that API key.*
3. Forge a pair with no recorded recipe (try 心 + 土): an AI result should appear with the **AI** tag, or a clear "the guardrail rejected it" message.
4. 句 Sentences → Free weave a sentence like 我爱你: it should be graded with a score.
5. Close the app, reopen it: the key is still saved on the phone, and **Export save** does not contain it.

If the model name Groq picks first is slow or gives empty replies, choose another from the **Model** list and tell me which one.

## Model finder (needs a real phone's RAM and a runner app)
- [ ] ☰ Menu → AI → **Find a model for this phone…**: the RAM it detected is roughly right, or you can correct it.
- [ ] The suggestions load, and a search such as *qwen 3b* returns models. Opening one lists files with *fits / tight / too big*.
- [ ] **Download** hands off to the phone's browser or download manager. A model of 2-3 GB downloads on Wi-Fi.
- [ ] After you start a model server on the phone, ☰ Menu → AI → **This phone** → **Test connection** shows the model name, and forging an unrecorded pair works. Note the speed and whether the phone gets hot.

## Performance (low-end phones)
- [ ] The title screen and the Forge open within a few seconds.
- [ ] Dragging tiles and the Journey stay smooth. If not, set ☰ Menu → **Effects → Reduced motion**.
