# Experiment notes: phone-friendly AI (saved for later; not used by the game)

Goal: a model that runs on an average 8 GB phone without a Groq key and is good enough for the non-fusion features (sentence grading, chat, Buddha, examples).

## 1. Fusion (combining two items)
- Tests: 45 pairs with fixed answers (tools/experiments/fusion-test-45*.cjs).
- Dictionary-compound rules (the game's current recipes): 43/45, but circular, because most answers are dictionary compounds.
- Gloss-overlap ranker over dictionary words: 10/45. Not usable.
- LLMs on CPU, GPU off: granite4.2:3b 31/45 (5.3 s median); qwen3.5:2b 11/45 (4.6 s); qwen3.5:0.8b 15/45 (2.7 s).
- Conclusion: rules first for compounds; an LLM only for meaning-pairs; fast 0.8B is too weak on its own.

## 2. Sentence grading (the Sentences screen)
- Test: 81 items built from the game's own challenges (27 correct answers, 27 scrambled word orders, 27 wrong meanings), tools/experiments/grade-test-v1.cjs.
- Game's current grading prompt (v1):
  - granite4.2:3b 56/81 (lenient: accepted 19 of 27 scrambles)
  - qwen3.5:2b 64/81 (strict: rejected 17 of 27 correct answers, marked "meaning does not match")
- Revised matching rule added to the same prompt (v2, tools/experiments/grade-test-v2.cjs):
  - qwen3.5:2b 76/81 (median 0.77 s)
  - qwen3.5:0.8b 71/81 (median 0.43 s)
- The change is only a clearer rule: "matches_prompt is TRUE when the sentence expresses the same meaning, even if the wording differs." The game's prompt in js/ollama.js is NOT changed yet.

## Caveats
- All test items were generated automatically from the game's own data, so they are not learner mistakes. A real learner test is still needed.
- Speeds were measured on a desktop PC with the GPU turned off. A phone is slower, so these are not phone numbers.
- Only one run per model; no confidence intervals.

## Next steps (when we come back to this)
1. Apply the v2 matching rule to js/ollama.js, in its own commit, after a browser test of the Sentences screen.
2. Test qwen3.5:0.8b and qwen3.5:2b on fusion with the rule-first design, end to end.
3. Measure on a real Android phone (llama.cpp on-device engine already exists on the main branch).
4. Only then consider fine-tuning a small model on the verified pairs.
