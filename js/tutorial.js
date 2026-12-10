// Opening tutorial: a guide card at the bottom of the screen teaches one thing at a time. "Task" steps wait for you to actually do it
// on the board (fuse 日+月, split 明, open a tile's details, open Journey) and move on by themselves; the screen is never blocked, so you
// can walk around, try other things, or skip a step. On the very first start you also create your avatar before the tutorial begins.
// Nothing here touches the save: it only remembers that it was seen (hf.tutorial.v2).
(() => {
  const $ = (s) => document.querySelector(s);
  const KEY = "hf.tutorial.v2";
  const seen = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
  const markSeen = () => { try { localStorage.setItem(KEY, "1"); } catch {} };
  if (window.HF_DEMO && /[?&]fresh=1/.test(location.search)) { try { localStorage.removeItem(KEY); } catch {} }   // a fresh demo replays the tutorial
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const tile = (w) => [...document.querySelectorAll("#board .tile")].find(t => t.querySelector(".hz")?.textContent === w);

  // info step: read it, press Next.  task step: `task` names what to wait for; `hl` is a selector or a function returning elements.
  const STEPS = [
    { zh: "欢迎来到字炉。这里的字，是由部件炼成的。", en: "Welcome to the Forge. Here, characters are forged from parts. I'll show you one thing at a time.", hl: null },
    { task: "fuse", hl: () => [tile("日"), tile("月")],
      zh: "来，把「日」拖到「月」上面。", en: "Your turn: drag the 日 tile onto the 月 tile and let go.",
      ok: { zh: "明！日加月，就是明。", en: "明 (míng) means bright: sun + moon. That's a fuse." } },
    { task: "split", hl: () => [tile("明")],
      zh: "现在，双击「明」，把它拆开。", en: "Now double-click 明 (double-tap on a phone) to split it back into its parts.",
      ok: { zh: "拆开了！字可以合，也可以拆。", en: "Split! Tiles can be joined and taken apart as often as you like." } },
    { task: "codex", hl: () => [tile("日") || document.querySelector("#board .tile")],
      zh: "右键点一个字（手机上长按），看看它的释义。", en: "Right-click any tile (long-press on a phone) to open its meaning and history. Close it again when you're done.",
      ok: { zh: "很好。每个字都有它的故事。", en: "Every character has a story, and this is where you read it." } },
    { zh: "底部是任务，按 HSK 的顺序，一次一个。", en: "The bar at the bottom is your quest, in HSK order, one at a time.", hl: "#quest" },
    { task: "journey", hl: "[data-view='adv']",
      zh: "点「旅」，去村子里走一走。", en: "Tap Journey (旅) to walk around the village. Villagers give you quests, and you can come back to the forge any time.",
      ok: { zh: "走吧，用方向键或点击移动。", en: "Walk with the arrow keys or WASD, or tap where you want to go. Talk to anyone with a gold ！" } },
    { zh: "「卡」用来复习，「句」用来造句，「书」是你的 HSK 进度。", en: "Cards review what you've learned, Sentences lets you build sentences, and the Book tracks HSK.", hl: "[data-view='cards']" },
    { zh: "想让 AI 帮你造新词吗？这是可选的。打开 ☰ 菜单 → AI。默认的免费共享 AI 已经开着，不设置也能完整地玩。", en: "New word ideas come from an AI. The free shared AI is already on by default; ☰ Menu → AI lets you pick your own. The game is fully playable without any setup.", hl: "#btn-menu" },
    { zh: "进度会自动保存在这台设备上。去吧，开始炼字。", en: "Your progress saves on this device automatically. Now go and start forging.", hl: null },
  ];

  let i = 0, open = false, doneTask = false, advancing = false;
  const box = document.createElement("div");
  box.id = "tut"; box.className = "tut"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Tutorial");
  box.innerHTML = `
    <div class="tut-card">
      <div class="tut-who"><span class="tut-seal">炉</span><span>炉火师傅 · the Forge Master</span></div>
      <p class="tut-zh" lang="zh-CN"></p>
      <p class="tut-en"></p>
      <p class="tut-wait" aria-live="polite"></p>
      <div class="tut-foot">
        <span class="tut-count"></span>
        <div class="tut-btns">
          <button class="btn-ghost small" id="tut-skip" type="button">Skip tutorial · 跳过</button>
          <button class="btn-primary small" id="tut-next" type="button">Next · 下一步</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(box);

  let lit = [];
  function highlight(h) {
    lit.forEach(el => el.classList.remove("tut-lit")); lit = [];
    if (!h) return;
    const els = typeof h === "function" ? h() : [$(h)];
    els.filter(Boolean).forEach(el => { el.classList.add("tut-lit"); lit.push(el); });
  }

  function render() {
    const s = STEPS[i];
    doneTask = false; advancing = false;
    box.querySelector(".tut-zh").textContent = s.zh;
    box.querySelector(".tut-en").textContent = s.en;
    box.querySelector(".tut-count").textContent = `${i + 1} / ${STEPS.length}`;
    box.querySelector(".tut-wait").textContent = s.task ? "👉 Your turn. I'll move on when you've done it." : "";
    box.querySelector("#tut-next").textContent = s.task ? "Skip this step · 跳过这步" : i === STEPS.length - 1 ? "Start · 开始" : "Next · 下一步";
    box.querySelector("#tut-next").classList.toggle("btn-ghost", !!s.task);
    box.querySelector("#tut-next").classList.toggle("btn-primary", !s.task);
    // a task about tiles needs those tiles on the board: tidy brings the starting set back if they were used up
    if (s.task === "fuse" && !(tile("日") && tile("月"))) $("#btn-tidy")?.click();
    if (s.task === "split" && !tile("明")) return next();   // nothing to split (already done or the tile is gone)
    setTimeout(() => highlight(s.hl), s.task ? 60 : 0);
  }

  function next() { if (i >= STEPS.length - 1) return finish(); i++; render(); }

  // the player did what the step asked: praise, then move on by itself
  async function complete(task) {
    const s = STEPS[i];
    if (!open || !s || s.task !== task || advancing) return;
    advancing = true; doneTask = true;
    box.querySelector(".tut-zh").textContent = s.ok.zh;
    box.querySelector(".tut-en").textContent = s.ok.en;
    box.querySelector(".tut-wait").textContent = "✓";
    highlight(null);
    await wait(2600);
    if (open && STEPS[i] === s) next();
  }

  // ---- watch the real game: no fake clicks, the step ends when the thing actually happened ----
  const f0 = Engine.fuse, s0 = Engine.split;
  Engine.fuse = async function (...a) { const r = await f0.apply(this, a); if (r && r.item === "明") complete("fuse"); return r; };
  Engine.split = function (...a) { const r = s0.apply(this, a); if (a[0] === "明") complete("split"); return r; };
  const cx = $("#codex");
  if (cx) new MutationObserver(() => {
    if (STEPS[i]?.task !== "codex" || !open) return;
    if (cx.classList.contains("show")) cx.dataset.tutSeen = "1";
    else if (cx.dataset.tutSeen) { delete cx.dataset.tutSeen; complete("codex"); }   // opened and closed again
  }).observe(cx, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("click", (e) => { if (open && STEPS[i]?.task === "journey" && e.target.closest("[data-view='adv']")) complete("journey"); }, true);

  function show(fromStart = true) {
    if (fromStart) i = 0;
    open = true; box.classList.add("show"); render();
  }
  function finish() {
    open = false; box.classList.remove("show"); highlight(null); markSeen();
  }
  box.querySelector("#tut-next").addEventListener("click", next);
  box.querySelector("#tut-skip").addEventListener("click", finish);

  // first Ignite: create your avatar, then the tutorial (once). ?tut=0 skips both.
  let force = false;
  async function begin() {
    const demo = /[?&]tut=0/.test(location.search);   // a demo save now runs the tutorial too; add &tut=0 to skip it
    await wait(900);
    if (!demo && window.Scene && Scene.has("prologue_world") && !Scene.seen("prologue_world")) await Scene.play("prologue_world");   // the story opens first
    if (!demo && window.Avatar && !Avatar.get().chosen) await Avatar.pick();
    if (force || (!seen() && !demo)) { await wait(300); show(true); }
    force = false;
  }
  $("#btn-start")?.addEventListener("click", begin);

  // a Tutorial button on the title screen: start the game (if needed), then play the tutorial from the beginning
  $("#btn-tutorial")?.addEventListener("click", () => {
    if ($("#game")?.classList.contains("active")) return show(true);
    force = true; $("#btn-start")?.click();
  });

  // replay from the menu
  $("#btn-replay-tut")?.addEventListener("click", () => { $("#menu")?.classList.remove("show"); show(true); });

  window.Tutorial = { show, finish, seen };
})();
