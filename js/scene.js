// Cutscenes: a full-screen illustrated scene with a drawn background, a cast that walks in and out, typewriter dialogue (Chinese,
// optional pinyin, English) and choices. Data lives in data/scenes.js (SCENES, CAST). Drawn with the same people/creature art as the duels.
//   Scene.play(id) -> Promise<{ choices }>   plays once per call; marks adv.scenes[id] so the Scenes list (☰ Menu) can replay it.
//   Click / Space / Enter go on, "Skip" jumps to the next choice or the end. Nothing here needs the network.
window.Scene = (() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const adv = () => Engine.state.adv;
  const PY_KEY = "hf.scene.py";
  const pyOn = () => { try { return localStorage.getItem(PY_KEY) === "1"; } catch { return false; } };

  // ---- backgrounds: sky gradient + layered silhouettes, in the ink-and-flat-colour style of the duel stages ----
  const hills = (y, amp, seed) => { let d = `M0 ${y}`; for (let x = 0; x <= 1000; x += 125) d += ` Q${x + 62} ${y - amp * (1 + Math.sin(x * .01 + seed))} ${x + 125} ${y - amp * .3 * Math.cos(x * .02 + seed)}`; return d + " V600 H0Z"; };
  const bg = ({ sky, layers = [], extra = "", ground }) => `<svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="g${sky[0].slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
    <rect width="1000" height="600" fill="url(#g${sky[0].slice(1)})"/>${extra}
    ${layers.map(l => `<path d="${l.d || hills(l.y, l.amp, l.seed || 0)}" fill="${l.c}"/>`).join("")}
    ${ground ? `<rect y="470" width="1000" height="130" fill="${ground}"/>` : ""}</svg>`;
  const stars = (n, seed) => Array.from({ length: n }, (_, k) => `<circle cx="${(k * 137 + seed * 53) % 1000}" cy="${(k * 71 + seed * 29) % 260}" r="${1 + (k % 3) * .6}" fill="#fff" opacity="${.35 + (k % 4) * .15}"/>`).join("");
  const trees = (n, c, seed, y = 470) => Array.from({ length: n }, (_, k) => { const x = (k * 1000 / n + (seed * 37) % 40), h = 120 + (k * 53 + seed * 17) % 90; return `<path d="M${x} ${y} l-34 0 l34 -${h} l34 ${h}Z" fill="${c}"/>`; }).join("");
  const BG = {
    village: bg({ sky: ["#f6c58a", "#e8828a"], extra: `<circle cx="760" cy="210" r="74" fill="#fff2d2" opacity=".9"/>`, layers: [{ y: 380, amp: 70, c: "#8b7aa8", seed: 1 }, { y: 440, amp: 50, c: "#5e5280", seed: 2 }, { y: 520, amp: 24, c: "#3b3556", seed: 3 }], ground: "#2c2742" }),
    night: bg({ sky: ["#0a1030", "#26325e"], extra: stars(60, 1) + `<circle cx="780" cy="130" r="48" fill="#f3efe0"/>`, layers: [{ y: 400, amp: 60, c: "#18204a", seed: 2 }, { y: 480, amp: 40, c: "#0e1431", seed: 5 }], ground: "#0a0e24" }),
    forest: bg({ sky: ["#07191a", "#14423a"], extra: stars(24, 3), layers: [{ y: 400, amp: 50, c: "#0d2f2c", seed: 1 }], ground: "#071a18" }).replace("</svg>", trees(9, "#0a2926", 1, 470) + trees(7, "#06201d", 4, 520) + "</svg>"),
    volcano: bg({ sky: ["#2a0a08", "#c2410c"], extra: `<path d="M250 480 L430 190 L520 190 L720 480Z" fill="#1b0a08"/><path d="M430 190 L520 190 L500 230 L450 230Z" fill="#ff6a1f"/><circle cx="475" cy="170" r="60" fill="#ff9a3c" opacity=".35"/>`, layers: [{ y: 470, amp: 36, c: "#2a0f0b", seed: 2 }], ground: "#180806" }),
    forge: bg({ sky: ["#140806", "#5a1a0a"], extra: `<rect x="0" y="0" width="1000" height="600" fill="#000" opacity=".15"/><path d="M0 120 H1000 M0 220 H1000" stroke="#3a1a10" stroke-width="10"/><g fill="#ff7a2e" opacity=".55"><circle cx="500" cy="360" r="90"/></g>`, ground: "#1c0b07" }),
    ink: bg({ sky: ["#f2efe6", "#d8d4c6"], extra: `<g fill="#14161c" opacity=".92"><circle cx="260" cy="260" r="150"/><circle cx="470" cy="340" r="210"/><circle cx="760" cy="250" r="170"/><circle cx="640" cy="420" r="130"/></g>`, ground: "#14161c" }),
    academy: bg({ sky: ["#cfe3ee", "#f3ead0"], layers: [{ y: 400, amp: 40, c: "#a5b9a2", seed: 2 }], ground: "#7f8f78" }),
    market: bg({ sky: ["#2a1020", "#6a2a48"], extra: `<g>${Array.from({ length: 9 }, (_, k) => `<circle cx="${60 + k * 112}" cy="${90 + (k % 3) * 34}" r="16" fill="#ffb347" opacity=".85"/><path d="M${60 + k * 112} 0 V${74 + (k % 3) * 34}" stroke="#4a2a1a" stroke-width="2"/>`).join("")}</g>`, layers: [{ y: 430, amp: 30, c: "#3a1830", seed: 4 }], ground: "#1c0c18" }),
    city: bg({ sky: ["#9ec4e0", "#efe4cc"], extra: `<path d="M0 360 H1000" stroke="#7f6a50" stroke-width="3"/><g fill="#c9b99a"><rect x="80" y="260" width="90" height="140"/><rect x="200" y="220" width="70" height="180"/><rect x="620" y="250" width="110" height="150"/><rect x="780" y="210" width="80" height="190"/></g>`, layers: [{ y: 450, amp: 20, c: "#6f9bb8", seed: 3 }], ground: "#3f7a9c" }),
    temple: bg({ sky: ["#1a2040", "#5a6a98"], extra: stars(34, 6) + `<path d="M300 480 L500 160 L700 480Z" fill="#26304f"/><rect x="470" y="150" width="60" height="30" fill="#a8261a"/>`, layers: [{ y: 470, amp: 36, c: "#161c38", seed: 2 }], ground: "#0e1226" }),
    shrine: bg({ sky: ["#8fb4d8", "#e8f1f8"], extra: `<path d="M180 470 L430 190 L700 470Z" fill="#dfeaf4"/><path d="M430 190 L520 300 L330 300Z" fill="#fff"/>`, layers: [{ y: 450, amp: 40, c: "#cddcec", seed: 1 }], ground: "#eef4fa" }),
  };

  // generated painting img/scenes/<id>.webp over the drawn background; the drawing is the fallback if the file is missing
  const bgMarkup = (id, vid) => `${BG[id] || BG.village}<img class="sc-bgimg" alt="" src="img/scenes/${id}.webp" onerror="this.remove()">${vid ? `<video class="sc-bgvid" src="img/video/${vid}.mp4" autoplay loop playsinline preload="auto" onerror="this.remove()"></video>` : ""}`;

  // ---- casting: person (drawn like the duel fighters) or creature (js/creatures.js) ----
  function figure(id) {
    if (id === "you") return window.Fighters.person(Avatar.look(Avatar.get()));
    const c = (window.CAST || {})[id];
    if (!c) return "";
    if (c.creature && window.Creatures) return window.Creatures.html(c.creature);
    return window.Fighters.person(c.look || {});
  }
  const nameOf = (id) => id === "you" ? { zh: Avatar.get().name, en: "you" } : ((window.CAST || {})[id] || { zh: "", en: "" });

  const hanOnly = /[㐀-鿿]/;
  const pinyinLine = (zh) => { let out = ""; const s = zh.replace(/[{}]/g, ""); for (let i = 0; i < s.length; i++) out += hanOnly.test(s[i]) ? (Lexicon.pyAt(s, i) || "") + " " : s[i]; return out.replace(/\s+/g, " ").trim(); };
  const textHtml = (zh, b) => esc(zh).replace(/\{([^}]*)\}/g, (_, g) => b.hole ? `<span class="sc-hole" aria-label="missing character"></span>` : `<span class="sc-fill">${g}</span>`);

  let ov = null;
  function ensure() {
    if (ov) return ov;
    ov = document.createElement("div"); ov.id = "scene"; ov.className = "scene"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Cutscene");
    document.body.appendChild(ov); return ov;
  }

  async function play(id, { replay = false } = {}) {
    const S = (window.SCENES || {})[id];
    if (!S) return { choices: {} };
    if (!Avatar.get().chosen && window.Avatar) { /* the picker appears at first start; scenes before that use the default look */ }
    const root = ensure(), choices = {};
    const cast = new Map();   // id -> slot ("left" | "center" | "right")
    let skipping = false, step = null, typing = false, finishTyping = null, pinyin = pyOn();
    root.innerHTML = `<div class="sc-bg">${bgMarkup(S.bg, S.video)}</div><div class="sc-stage" id="sc-stage"><div class="sc-cast" id="sc-cast"></div></div>
      <div class="sc-bar top"></div><div class="sc-bar bot"></div><div class="sc-flash" id="sc-flash"></div>
      <div class="sc-box" id="sc-box" hidden><div class="sc-who" id="sc-who"></div><p class="sc-zh hz" id="sc-zh" lang="zh-CN"></p><p class="sc-py" id="sc-py"></p><p class="sc-en" id="sc-en"></p>
        <div class="sc-opts" id="sc-opts"></div><div class="sc-hint" id="sc-hint">Click or press Space</div></div>
      <div class="sc-ctl"><button class="btn-ghost small" id="sc-py-btn" type="button" title="Show pinyin">拼</button><button class="btn-ghost small" id="sc-skip" type="button">Skip ▸▸</button></div>`;
    root.classList.add("show");
    // a clip with its own sound plays it, with the game music pushed far down; if the browser refuses sound, play it silent
    const vid = root.querySelector(".sc-bgvid"); if (vid) { vid.volume = 0.7; vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); }); setTimeout(() => { if (vid.isConnected && !vid.muted && vid.webkitAudioDecodedByteCount > 0) try { Sfx.duck?.(true); } catch {} }, 1200); }   // duck the music only when the clip really has sound
    if (S.title) { const t = document.createElement("div"); t.className = "sc-title"; t.innerHTML = `<b class="hz">${esc(S.title[0])}</b><small>${esc(S.title[1])}</small>`; root.appendChild(t); setTimeout(() => t.remove(), 2600); }

    const place = (cid, slot) => {
      cast.set(cid, slot);
      let el = root.querySelector(`[data-c="${cid}"]`);
      if (!el) { el = document.createElement("div"); el.className = "sc-ch"; el.dataset.c = cid; el.innerHTML = figure(cid); if ((window.CAST || {})[cid]?.creature) el.classList.add("big"); $("#sc-cast").appendChild(el); void el.offsetWidth; }
      el.dataset.slot = slot; el.classList.remove("out"); el.classList.add("in");
    };
    const remove = (cid) => { const el = root.querySelector(`[data-c="${cid}"]`); cast.delete(cid); if (el) { el.classList.add("out"); setTimeout(() => el.remove(), 500); } };
    const speaker = (cid) => root.querySelectorAll(".sc-ch").forEach(e => e.classList.toggle("speaking", e.dataset.c === cid));
    const fx = (name) => {
      const st = $("#sc-stage"), fl = $("#sc-flash");
      if (name === "shake") { st.classList.remove("shake"); void st.offsetWidth; st.classList.add("shake"); try { Sfx.gate?.(); } catch {} }
      if (name === "flash") { fl.className = "sc-flash go"; setTimeout(() => fl.className = "sc-flash", 700); try { Sfx.levelUp?.(); } catch {} }
      if (name === "blank") { fl.className = "sc-flash ink go"; setTimeout(() => fl.className = "sc-flash", 1300); try { Sfx.fizzle?.(); } catch {} }
      if (name === "rumble") { st.classList.remove("shake"); void st.offsetWidth; st.classList.add("shake"); try { Sfx.roar?.(); } catch {} }
    };

    const type = (zh, b) => new Promise(resolve => {
      const el = $("#sc-zh"); el.innerHTML = ""; typing = true;
      const html = textHtml(zh, b), plain = zh.replace(/[{}]/g, "");
      let i = 0, done = false;
      const fin = () => { if (done) return; done = true; typing = false; finishTyping = null; el.innerHTML = html; resolve(); };
      finishTyping = fin;
      if (skipping || !plain.length) return fin();
      const t = setInterval(() => { i++; el.textContent = plain.slice(0, i); if (i >= plain.length || done) { clearInterval(t); fin(); } }, 38);
    });

    const nextClick = () => new Promise(r => { step = r; });
    const onKey = (e) => {
      if (!root.classList.contains("show")) return;
      if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); advance(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); skip(); }
    };
    const advance = () => { if (typing) return finishTyping?.(); const r = step; step = null; r?.(); };
    const skip = () => { skipping = true; finishTyping?.(); const r = step; step = null; r?.(); };
    root.onclick = (e) => {
      if (e.target.closest("#sc-skip")) return skip();
      if (e.target.closest("#sc-py-btn")) { pinyin = !pinyin; try { localStorage.setItem(PY_KEY, pinyin ? "1" : "0"); } catch {} $("#sc-py").hidden = !pinyin; return; }
      if (e.target.closest(".sc-opt")) return;
      advance();
    };
    document.addEventListener("keydown", onKey, true);

    await wait(skipping ? 0 : 450);
    for (const b of S.beats) {
      if (b.off) b.off.forEach(remove);
      if (b.show) for (const [cid, slot] of Object.entries(b.show)) place(cid, slot);
      if (b.bg && BG[b.bg]) $(".sc-bg").innerHTML = bgMarkup(b.bg, b.video);
      if (b.fx && !skipping) fx(b.fx);
      if (b.pause && !skipping) await wait(b.pause);
      if (!b.zh && !b.choice) continue;
      if (b.choice) {
        skipping = false;   // a choice always waits for the player
        const box = $("#sc-box"); box.hidden = false; $("#sc-who").textContent = ""; $("#sc-zh").textContent = b.choice.zh || ""; $("#sc-py").hidden = true; $("#sc-en").textContent = b.choice.en || ""; $("#sc-hint").hidden = true;
        $("#sc-opts").innerHTML = b.choice.options.map((o, k) => `<button class="sc-opt btn-ghost" data-k="${k}"><b class="hz" lang="zh-CN">${esc(o.zh)}</b><small>${esc(o.en)}</small></button>`).join("");
        const k = await new Promise(r => { $("#sc-opts").onclick = (e) => { const bt = e.target.closest(".sc-opt"); if (bt) r(+bt.dataset.k); }; });
        const o = b.choice.options[k]; choices[b.choice.key] = o.value;
        const st = (adv().story = adv().story || {}); st[b.choice.key] = o.value; Engine.save();
        $("#sc-opts").innerHTML = ""; $("#sc-hint").hidden = false; continue;
      }
      const nm = b.who ? nameOf(b.who) : null;
      speaker(b.who);
      const box = $("#sc-box"); box.hidden = false; box.classList.toggle("narr", !b.who);
      $("#sc-who").innerHTML = nm ? `<b class="hz">${esc(nm.zh)}</b> <small>${esc(nm.en)}</small>` : "";
      $("#sc-py").textContent = pinyinLine(b.zh); $("#sc-py").hidden = !pinyin;
      $("#sc-en").textContent = b.en || ""; $("#sc-en").classList.remove("in"); void $("#sc-en").offsetWidth;
      await type(b.zh, b);
      $("#sc-en").classList.add("in");
      if (b.hole) { /* the hole stays until a later beat shows the same line filled */ }
      if (!skipping) await nextClick();
    }
    if (!skipping) await wait(150);
    document.removeEventListener("keydown", onKey, true);
    try { Sfx.duck?.(false); } catch {}
    root.classList.remove("show"); root.onclick = null; root.innerHTML = "";
    if (!replay) { (adv().scenes = adv().scenes || {})[id] = true; Engine.save(); }
    return { choices };
  }

  // ---- ☰ Menu → Scenes: replay what you have seen (a demo save shows everything) ----
  function gallery() {
    let g = $("#scene-list");
    if (!g) { g = document.createElement("div"); g.id = "scene-list"; g.className = "overlay"; g.setAttribute("role", "dialog"); g.setAttribute("aria-label", "Scenes"); document.body.appendChild(g); }
    const seen = adv().scenes || {}, all = Object.entries(window.SCENES || {});
    g.innerHTML = `<div class="sl-card"><button class="codex-close" id="sl-close" aria-label="Close">✕</button><h3>🎞 Scenes</h3>
      <p class="sl-note">Replay the cutscenes you have seen.${window.HF_DEMO ? " (Demo save: all unlocked.)" : ""}</p>
      <div class="sl-grid">${all.map(([id, s]) => { const ok = window.HF_DEMO || seen[id]; return `<button class="sl-item btn-ghost" data-id="${id}" ${ok ? "" : "disabled"}><b class="hz">${esc(s.title?.[0] || id)}</b><small>${ok ? esc(s.title?.[1] || "") : "🔒 not seen yet"}</small></button>`; }).join("")}</div></div>`;
    g.classList.add("show");
    g.onclick = async (e) => {
      if (e.target === g || e.target.closest("#sl-close")) return g.classList.remove("show");
      const b = e.target.closest(".sl-item"); if (!b || b.disabled) return;
      g.classList.remove("show"); $("#btn-close-menu")?.click(); await play(b.dataset.id, { replay: true });
    };
  }
  document.addEventListener("click", (e) => { if (e.target.closest("#btn-scenes")) gallery(); });

  return { play, gallery, has: (id) => !!(window.SCENES || {})[id], seen: (id) => !!(adv().scenes || {})[id] };
})();
