// Opening tutorial: one narrator walks a new player through the game and the optional AI setup.
// It shows once, after the first "Ignite the Forge", and can be replayed from ☰ Menu → Replay tutorial.
// Skippable at any time. Nothing here touches the save: it only remembers that it was seen (hf.tutorial.v1).
(() => {
  const $ = (s) => document.querySelector(s);
  const KEY = "hf.tutorial.v1";
  const seen = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
  const markSeen = () => { try { localStorage.setItem(KEY, "1"); } catch {} };

  // Each step: the narrator's words (Chinese, then English), and optionally a part of the screen to highlight.
  const STEPS = [
    { zh: "欢迎来到字炉。这里的字，是由部件炼成的。", en: "Welcome to the Forge. Here, characters are forged from parts.", hl: null },
    { zh: "把一个字，拖到另一个字上面，它们就会合成新字、新词。", en: "Drag one tile onto another to fuse them. Try 日 onto 月: they make 明.", hl: "#board" },
    { zh: "双击一个字，可以把它拆开。", en: "Double-click a tile to split it back into its parts.", hl: "#board" },
    { zh: "右键（手机上长按）一个字，就能看到它的释义和来历。", en: "Right-click (long-press on a phone) a tile to see its meaning and how it was made.", hl: "#board" },
    { zh: "底部是任务。按 HSK 的顺序，一次一个。", en: "The bar at the bottom is your quest, in HSK order, one at a time.", hl: "#quest" },
    { zh: "在「旅」里，你可以逛村子、和村民说话，他们会给你任务。", en: "In Journey, walk the village and talk to the villagers, who give you quests.", hl: "[data-view='adv']" },
    { zh: "「卡」用来复习，「句」用来造句，「书」是你的 HSK 进度。", en: "Cards review what you've learned, Sentences lets you build sentences, and the Book tracks HSK.", hl: "[data-view='cards']" },
    { zh: "想让 AI 帮你造新词吗？这是可选的。打开 ☰ 菜单 → AI，选择手机上的模型、Ollama，或你自己的 Groq key。不设置也能完整地玩。", en: "Want an AI to suggest new words? It's optional: open ☰ Menu → AI to pick a model on this phone, Ollama, or your own Groq key. The game is fully playable without it.", hl: "#btn-menu" },
    { zh: "进度会自动保存在这台设备上。去吧，开始炼字。", en: "Your progress saves on this device automatically. Now go and start forging.", hl: null },
  ];

  let i = 0, open = false;
  const box = document.createElement("div");
  box.id = "tut"; box.className = "tut"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Tutorial");
  box.innerHTML = `
    <div class="tut-card">
      <div class="tut-who"><span class="tut-seal">炉</span><span>炉火师傅 · the Forge Master</span></div>
      <p class="tut-zh" lang="zh-CN"></p>
      <p class="tut-en"></p>
      <div class="tut-foot">
        <span class="tut-count"></span>
        <div class="tut-btns">
          <button class="btn-ghost small" id="tut-skip" type="button">Skip · 跳过</button>
          <button class="btn-primary small" id="tut-next" type="button">Next · 下一步</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(box);

  let lit = null;
  function highlight(sel) {
    if (lit) { lit.classList.remove("tut-lit"); lit = null; }
    if (!sel) return;
    const el = document.querySelector(sel);
    if (el) { el.classList.add("tut-lit"); lit = el; }
  }

  function render() {
    const s = STEPS[i];
    box.querySelector(".tut-zh").textContent = s.zh;
    box.querySelector(".tut-en").textContent = s.en;
    box.querySelector(".tut-count").textContent = `${i + 1} / ${STEPS.length}`;
    box.querySelector("#tut-next").textContent = i === STEPS.length - 1 ? "Start · 开始" : "Next · 下一步";
    highlight(s.hl);
  }

  function show(fromStart = true) {
    if (fromStart) i = 0;
    open = true; box.classList.add("show"); render();
  }
  function finish() {
    open = false; box.classList.remove("show"); highlight(null); markSeen();
  }
  box.querySelector("#tut-next").addEventListener("click", () => {
    if (i >= STEPS.length - 1) return finish();
    i++; render();
  });
  box.querySelector("#tut-skip").addEventListener("click", finish);
  addEventListener("keydown", (e) => {
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); finish(); }
    if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); box.querySelector("#tut-next").click(); }
    if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); i--; render(); }
  }, true);

  // first Ignite: show the tutorial once (after the game screen appears)
  const start = $("#btn-start");
  if (start) start.addEventListener("click", () => {
    if (seen() || /[?&]demo=1/.test(location.search) && !/[?&]tut=1/.test(location.search)) return;
    setTimeout(() => show(true), 900);
  });

  // a Tutorial button on the title screen: start the game (if needed), then play the tutorial from the beginning
  const titleBtn = $("#btn-tutorial");
  if (titleBtn) titleBtn.addEventListener("click", () => {
    const gameOn = $("#game")?.classList.contains("active");
    if (!gameOn) $("#btn-start")?.click();
    setTimeout(() => show(true), gameOn ? 0 : 900);
  });

  // replay from the menu
  const rep = $("#btn-replay-tut");
  if (rep) rep.addEventListener("click", () => { $("#menu")?.classList.remove("show"); show(true); });

  window.Tutorial = { show, finish, seen };
})();
