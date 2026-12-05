# Submission checklist · 提交清单

**Deadline: 6 December 2026, 23:59** (late entries are not accepted). Eligibility check 7 Dec; preliminary judging 8–9 Dec; finalists 10 Dec; Demo Day 11 Dec. The organiser may change the schedule, so re-check the official announcement. Organiser email: dic2026@cuhk.edu.cn.
**截止：2026 年 12 月 6 日 23:59**，逾期不收。

## Required materials · 必交材料

| # | Item | Status | Where / what is left |
|---|---|---|---|
| 1 | **Working project link** that opens directly (a demo account if a login is needed) | ❌ **needs you** | Deploy the static site (see "Deploying" below). No login is needed. Test the link in a private window. |
| 2 | **Bilingual README** (中文 + English): target users, problem, instructions, AI tools used, feedback from ≥ 2 real users, improvements from that feedback; **official attribution at the very beginning** | 🟡 drafted | `README.md` top. The attribution, users, problem, instructions and AI tools are written. **The feedback table is empty on purpose** and must come from real people. |
| 3 | **AI collaboration log**: ≥ 3 rounds of improvement with key prompts, problems, changes and the participant's decisions | 🟡 drafted | `docs/competition/AI_COLLABORATION_LOG.md` has 7 real rounds from 3 Dec (prompts quoted exactly). **Add** the 2 Dec session and what you did yourself. |
| 4 | Optional demo video ≤ 1 min | ⬜ optional | The README GIFs are real recordings; a one-minute cut can be made from them. |
| 5 | **Official attribution on the project homepage / About page** | ✅ done | Title screen, and ☰ Menu → About. |
| 6 | Register and submit all materials on the organiser's page | ❌ **needs you** | The registration link was not in the announcement you pasted. |

## Rules check · 规则自查

| Rule | State |
|---|---|
| Developed mainly by natural-language collaboration with AI; AI tools and human work stated | ✅ stated in the README and log (check the "done by people" text) |
| No copied work / no hidden pre-existing work or outside help | ✅ the game's git history starts 2 Dec 2026 (inside the 23 Nov – 6 Dec window). Third-party data is credited with its licences. Mention anything you did or got help with that the log doesn't show. |
| No fake AI conversations or fake user feedback | ✅ the log quotes the real conversation; feedback table left blank for real input |
| No sensitive personal data | ✅ nothing is collected; progress stays on the device |
| No API keys, tokens or passwords exposed | ✅ none in the repo, saves or APK (searched). Players type their own key on their own device. |
| Materials used with permission | ✅ data under open licences (CC BY-SA, LGPL, MIT); fonts from Google Fonts. Credited in the README and ☰ Menu → About. |
| No ads, paywalls, harmful software | ✅ |
| Doesn't claim to officially represent the university | ✅ only the required attribution is used |

## Deploying the link · 部署链接
The game is a static site (no server needed), about 25 MB. Easiest options, **both need your approval and your account** (publishing is outward-facing, so nothing is published without your yes):
- **GitHub Pages**: push the repo, enable Pages on `main`. Link: `https://<you>.github.io/<repo>/`.
- **Vercel**: `vercel --prod` from the project folder (a `vercel` login is needed).
Then open `<link>/?demo=1` on a phone and a laptop to check it. The in-game AI is optional; the judges can play fully without it. Mention in the README that the AI features need Ollama / a key.

## Three-day plan · 三天计划
- **Today (3 Dec):** confirm the README "done by people" text; deploy the link; start the two feedback sessions.
- **4–5 Dec:** run the sessions, make one real improvement after each, fill the README table and the log.
- **6 Dec (before 23:59, aim for noon):** final check of the link in a private window, submit, keep a copy of the submission receipt.
