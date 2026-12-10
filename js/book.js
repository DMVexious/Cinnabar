// 书 HSK Book: every HSK word by level, which ones you own, which you can forge right now, and how.
const Book = (() => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const { esc } = UI;
  let level = 1, filter = "all", query = "", limit = 400, selected = null;
  const LEVELS = [1, 2, 3, 4, 5, 6, 7];
  const byLevel = new Map(LEVELS.map(l => [l, Object.keys(window.HSK_LEVEL).filter(w => window.HSK_LEVEL[w] === l)
    .sort((a, b) => (window.FREQ_RANK[a] ?? 1e9) - (window.FREQ_RANK[b] ?? 1e9))]));

  function status(w, reach) { return Engine.has(w) ? "own" : reach.has(w) ? "forge" : "miss"; }

  function render() {
    const reach = Engine.reachable();
    const words = byLevel.get(level);
    const own = words.filter(w => Engine.has(w)).length, forge = words.filter(w => !Engine.has(w) && reach.has(w)).length;
    $("#book-progress").innerHTML = `<b>${own}</b> / ${words.length} known · <b class="f">${forge}</b> forgeable right now
      <div class="bp-bar"><i class="o" style="width:${100 * own / words.length}%"></i><i class="f" style="width:${100 * forge / words.length}%"></i></div>`;
    $$(".book-tabs button").forEach(b => {
      const l = +b.dataset.l, ws = byLevel.get(l), o = ws.filter(w => Engine.has(w)).length;
      b.classList.toggle("active", l === level);
      const locked = l > Engine.levelCap();
      b.classList.toggle("locked", locked);
      b.querySelector("i").textContent = locked ? "🔒" : `${Math.round(100 * o / ws.length)}%`;
    });
    let list = words.filter(w => (filter === "all" || status(w, reach) === filter) && (!query || Lexicon.matches(w, query)));
    const total = list.length;
    list = list.slice(0, limit);
    $("#book-grid").innerHTML = list.map(w => {
      const e = Lexicon.get(w), st = status(w, reach);
      return `<div class="bw ${st}${w === selected ? " sel" : ""}" data-w="${esc(w)}" title="${esc(e ? `${e.py}: ${e.g}` : w)}"><span class="hz" lang="zh-CN">${esc(w)}</span><span class="py">${esc(e?.py || "")}</span></div>`;
    }).join("") + (total > limit ? `<button class="btn-ghost small" id="book-more">Show ${Math.min(400, total - limit)} more (${total - limit} left)</button>` : "")
      || `<div class="inv-empty">Nothing here.</div>`;
  }

  function detail(w) {
    selected = w;
    const e = Lexicon.get(w), reach = Engine.reachable(), st = status(w, reach), box = $("#book-detail");
    let how = "";
    if (st === "own") {
      const d = Engine.info(w);
      how = `<div class="bd-st own">✓ You know this word</div><p class="bd-how">${d.from ? `Forged from ${d.from.map(esc).join(d.type === "SPLIT" ? "" : " + ")}` : d.giver ? `Given by ${esc(d.giver)}` : "A starting character"}.</p>
        <button class="btn-ghost small" data-codex="${esc(w)}">Open codex</button>`;
    } else if (st === "forge") {
      const steps = Engine.plan(w) || [];
      how = `<div class="bd-st forge">⚒ You can forge this now (${steps.length} step${steps.length === 1 ? "" : "s"})</div><ol class="bd-steps">` +
        steps.slice(0, 10).map(s => s.op === "split" ? `<li>拆 Split <b>${esc(s.c)}</b> → get <b>${esc(s.result)}</b></li>` : `<li><b>${esc(s.a)}</b> + <b>${esc(s.b)}</b> → <b>${esc(s.result)}</b></li>`).join("") +
        (steps.length > 10 ? `<li>…and ${steps.length - 10} more</li>` : "") + `</ol>`;
    } else {
      const ch = (window.CHAPTERS || []).find(c => c.hsk >= window.HSK_LEVEL[w]);
      how = `<div class="bd-st miss">Not forgeable from your words yet</div>
        <p class="bd-how">Ways to get it:</p><ul class="bd-steps">
        ${ch && Engine.state.adv.chapter < ch.n ? `<li>Reach <b>${esc(ch.zh)}</b> in the story: 阿福 gives new roots each chapter</li>` : ""}
        <li>Ask <b>王老师</b> for an <b>HSK word</b> lesson (1 课)</li>
        <li>Beg the <b>石佛</b> for a word meaning “${esc(((e?.g || "").split(/[\/;]/).map(x => x.replace(/\(.*?\)|\[.*?\]/g, "").trim()).find(x => x && x.length <= 24) || "…"))}” (1 香)</li>
        <li>Fuse related words: the AI forge may surprise you</li></ul>`;
    }
    box.innerHTML = `<div class="bd-hz">${esc(w)}</div><div class="bd-py">${esc(e?.py || "")} <button class="icon-btn small" data-say="${esc(w)}">🔊</button></div>
      <div class="bd-g">${esc(e?.g || "")}</div><div class="bd-lv">HSK ${window.HSK_LEVEL[w] > 6 ? "7-9" : window.HSK_LEVEL[w]} · ${esc(Lexicon.RARITY_LABEL[Lexicon.rarity(w)])}</div>${how}`;
    $$(".bw.sel").forEach(x => x.classList.remove("sel"));
    $(`.bw[data-w="${CSS.escape(w)}"]`)?.classList.add("sel");
  }

  function open(l) {
    if (l) level = l; else level = Math.min(Engine.levelCap(), 6);
    limit = 400; selected = null;
    $("#book-detail").innerHTML = `<div class="bd-empty">Click a word to see what it means and how to make it.<br><br><span class="lg own">known</span> <span class="lg forge">forgeable now</span> <span class="lg miss">not yet</span></div>`;
    $("#book").classList.add("show"); Sfx.ui(); render();
  }

  $("#book").addEventListener("click", (e) => {
    const t = e.target;
    if (t.id === "book" || t.closest("#book-close")) return $("#book").classList.remove("show");
    const tab = t.closest(".book-tabs button"); if (tab) { if (+tab.dataset.l > Engine.levelCap()) return UI.toast("🔒 Harder words unlock as the story moves on. Finish this level first.", "gold"); level = +tab.dataset.l; limit = 400; Sfx.ui(); return render(); }
    const f = t.closest(".book-filter button"); if (f) { filter = f.dataset.f; $$(".book-filter button").forEach(x => x.classList.toggle("active", x === f)); Sfx.ui(); return render(); }
    if (t.id === "book-more") { limit += 400; return render(); }
    const bw = t.closest(".bw"); if (bw) { Sfx.hover(); return detail(bw.dataset.w); }
    const sy = t.closest("[data-say]"); if (sy) return UI.say(sy.dataset.say);
    const cx = t.closest("[data-codex]"); if (cx) { $("#book").classList.remove("show"); return UI.openCodex(cx.dataset.codex); }
  });
  $("#book-search").addEventListener("input", (e) => { query = e.target.value; limit = 400; render(); });
  $("#btn-book").onclick = () => open();
  addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "b" && e.target.tagName !== "INPUT" && $("#game").classList.contains("active") && !window.Talk?.isOpen && !$(".overlay.show")) open();
  });

  return { open, render };
})();
window.Book = Book;
