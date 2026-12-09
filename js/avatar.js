// Avatars: your fighter in duels (a glyph, a colour, a name) and the glyph + colour each village NPC fights with.
// Saved in the player's own save (Engine.state.adv.avatar); opened from ☰ Menu → 🎭 Avatar, and offered before your first duel.
window.Avatar = (() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const GLYPHS = ["炉", "人", "火", "水", "木", "山", "龙", "虎", "剑", "星", "月", "风"];
  const COLORS = ["#f2c14e", "#ff6a4d", "#3fe0a8", "#57c7ff", "#b98bff", "#ff7ebd"];
  const NPC_GLYPH = { guide: "福", monk: "僧", buddha: "佛", teacher: "师", farmer: "农", child: "月", grandma: "奶", merchant: "商", keeper: "守", spirit: "神", guard: "石", hermit: "隐", woodcutter: "樵", smith: "铁", scholar: "书", pageboy: "童", oldmonk: "禅", pilgrim: "香", vendor: "贩", tourist: "游", boatman: "船", traveler: "旅", taoist: "道", shepherd: "牧", forgemaster: "炉", apprentice: "徒" };
  const hue = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const adv = () => Engine.state.adv;
  const get = () => ({ glyph: "炉", color: COLORS[0], name: "You", chosen: false, ...(adv().avatar || {}) });
  /** The fighter shown for a village NPC: their glyph, a colour of their own, their name. */
  const foe = (npc) => ({ glyph: NPC_GLYPH[npc.id] || [...npc.name].pop(), color: `hsl(${hue(npc.id)} 85% 62%)`, name: npc.name, en: npc.en });

  function pick() {
    return new Promise((resolve) => {
      const a = get();
      let ov = $("#avatar");
      if (!ov) { ov = document.createElement("div"); ov.id = "avatar"; ov.className = "overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Choose your avatar"); document.body.appendChild(ov); }
      const nm = () => ($("#av-name")?.value.trim() || "").slice(0, 12) || "You";
      const draw = () => {
        ov.innerHTML = `<div class="av-card"><h3>Choose your fighter</h3>
          <div class="av-preview hz" style="--mc:${a.color}" lang="zh-CN">${esc(a.glyph)}</div>
          <input id="av-name" maxlength="12" placeholder="Your name" value="${a.name === "You" ? "" : esc(a.name)}" aria-label="Your name">
          <div class="av-row">${GLYPHS.map(g => `<button class="av-g hz${g === a.glyph ? " on" : ""}" data-g="${g}" lang="zh-CN">${g}</button>`).join("")}</div>
          <div class="av-row">${COLORS.map(c => `<button class="av-c${c === a.color ? " on" : ""}" data-c="${c}" style="background:${c}" aria-label="colour"></button>`).join("")}</div>
          <button class="btn-primary" id="av-ok">Done</button></div>`;
      };
      ov.onclick = (e) => {
        const g = e.target.closest("[data-g]"), c = e.target.closest("[data-c]");
        if (g) { a.name = nm(); a.glyph = g.dataset.g; draw(); }
        else if (c) { a.name = nm(); a.color = c.dataset.c; draw(); }
        else if (e.target.id === "av-ok") {
          a.name = nm(); a.chosen = true;
          adv().avatar = { ...a }; Engine.save(); ov.classList.remove("show"); ov.onclick = null; resolve({ ...a });
        }
      };
      draw(); ov.classList.add("show");
    });
  }
  document.addEventListener("click", (e) => { if (e.target.closest("#btn-avatar")) { document.querySelector("#btn-close-menu")?.click(); pick(); } });
  return { get, foe, pick };
})();
