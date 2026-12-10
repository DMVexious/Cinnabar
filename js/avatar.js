// Your fighter: a drawn person you customise (skin, hair, outfit, name). Saved in your own save (Engine.state.adv.avatar);
// opened from ☰ Menu → 🎭 Avatar, and offered before your first duel.
window.Avatar = (() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const F = () => window.Fighters;
  const adv = () => Engine.state.adv;
  const get = () => { const a = { skin: F().SKINS[1], hair: F().HAIRS[0], hairStyle: "short", outfit: F().OUTFITS[0], name: "You", chosen: false, ...(adv().avatar || {}) }; if (!a.sprite) a.sprite = "hero1"; a.chosen = !!(a.chosen && a.heroPicked); return a; };   // saves from before the painted heroes get the picker once
  const look = (a = get()) => ({ skin: a.skin, hair: a.hair, hairStyle: a.hairStyle, outfit: a.outfit, trim: "#f2c14e", pants: "#2b2f3a", sprite: a.sprite || (F().hasPerson("hero1") ? "hero1" : null) });   // fights and cutscenes: painted hero

  // Each painted hero brings one small duel perk (see Boss.fight)
  const PERKS = {
    hero1: { name: "Sturdy", desc: "+1 HP in every duel.", hp: 1 },
    hero2: { name: "Calm", desc: "The first wrong answer of each duel costs nothing.", free: 1 },
    hero3: { name: "Scholar", desc: "Combo bonus starts at ×2 instead of ×3.", combo: 2 },
    hero4: { name: "Fierce", desc: "Every hit does +1 damage.", dmg: 1 },
    hero5: { name: "Lucky", desc: "1 in 4 wrong answers costs nothing.", luck: 0.25 },
    hero6: { name: "Second wind", desc: "Every 3rd right answer in a row heals 1 HP.", heal: 1 },
  };
  const perk = (a = get()) => PERKS[a.sprite] || {};

  function pick() {
    return new Promise((resolve) => {
      const a = get();
      let ov = $("#avatar");
      if (!ov) { ov = document.createElement("div"); ov.id = "avatar"; ov.className = "overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Choose your avatar"); document.body.appendChild(ov); }
      const nm = () => ($("#av-name")?.value.trim() || "").slice(0, 12) || "You";
      const sw = (key, list) => `<div class="av-row">${list.map(c => `<button class="av-c${c === a[key] ? " on" : ""}" data-k="${key}" data-v="${c}" style="background:${c}" aria-label="${key}"></button>`).join("")}</div>`;
      const draw = () => {
        ov.innerHTML = `<div class="av-card"><h3>Choose your hero</h3>
          <div class="av-preview">${F().person(look(a))}</div>
          <input id="av-name" maxlength="12" placeholder="Your name" value="${a.name === "You" ? "" : esc(a.name)}" aria-label="Your name">
          ${F().heroes().length ? `<div class="av-row av-heroes">${F().heroes().map(h => `<button class="av-h${a.sprite === h ? " on" : ""}" data-k="sprite" data-v="${h}" aria-label="Painted hero"><img alt="" src="img/people/${h}.webp"></button>`).join("")}<button class="av-s${a.sprite ? "" : " on"}" data-k="sprite" data-v="">Drawn</button></div>` : ""}
          <p class="av-perk">${PERKS[a.sprite] ? `<b>${PERKS[a.sprite].name}</b>: ${PERKS[a.sprite].desc}` : ""}</p>
          <button class="btn-primary" id="av-ok">Done</button></div>`;
      };
      ov.onclick = (e) => {
        const b = e.target.closest("[data-k]");
        if (b) { a.name = nm(); a[b.dataset.k] = b.dataset.v || null; if (b.dataset.k !== "sprite") a.sprite = null; draw(); }
        else if (e.target.id === "av-ok") {
          a.name = nm(); a.chosen = true; a.heroPicked = true;
          adv().avatar = { ...a }; Engine.save(); ov.classList.remove("show"); ov.onclick = null; resolve({ ...a });
        }
      };
      draw(); ov.classList.add("show");
    });
  }
  document.addEventListener("click", (e) => { if (e.target.closest("#btn-avatar")) { document.querySelector("#btn-close-menu")?.click(); pick(); } });
  return { get, look, pick, perk, PERKS };
})();
