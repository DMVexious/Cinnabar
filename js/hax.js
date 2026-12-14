// HAX MODE (admin): a debug panel for testing the game. A small button in the settings menu asks for a code;
// once unlocked it can unlock every word, open every gate, finish every quest and show the answers.
// It only changes the player's own local save. The code check is a simple client-side hash, a deterrent for casual
// players, not real security (everything here runs in the browser).
window.Hax = (() => {
  const CODE_HASH = "fkbhq2hv47";             // hash of the access code
  const K = "cinnabar.hax", KA = "cinnabar.hax.answers";
  const get = (k) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
  const put = (k, v) => { try { v ? localStorage.setItem(k, "1") : localStorage.removeItem(k); } catch {} };
  // cyrb53: a small string hash that works on plain http (crypto.subtle needs https or localhost)
  const hash = (str, seed = 0) => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };
  let unlocked = get(K), answers = get(KA);
  const $ = (s) => document.querySelector(s);
  const note = (msg) => { try { UI.toast(msg, "gold"); } catch {} const el = $("#hax-log"); if (el) el.textContent = msg.replace(/<[^>]+>/g, ""); };
  const refresh = () => { try { UI.renderInventory(); UI.updateHud(); Talk.renderHud(); } catch {} };

  // ---- actions ----
  const actions = {
    words() {
      const list = Object.keys(window.HSK_LEVEL || {}).filter(w => Lexicon.has(w));
      const had = new Set(Engine.all());
      Engine.grantRoots(list, "HAX", 0);
      for (const w of list) if (!had.has(w) && Engine.state.discovered[w]) Engine.state.discovered[w].type = "GIFT";   // count as learned, so chapter goals can be met
      Engine.save(); refresh();
      return `Unlocked ${Engine.all().length - had.size} HSK words (${Engine.all().length} total).`;
    },
    everything() {
      const seen = new Set();
      for (const list of Object.values(window.RECIPES || {})) for (const [r] of list) seen.add(r);
      const before = Engine.all().length;
      Engine.grantRoots([...seen].filter(w => Lexicon.has(w)), "HAX", 0);
      refresh();
      return `Unlocked ${Engine.all().length - before} recipe words (${Engine.all().length} total).`;
    },
    gates() {
      const adv = Engine.state.adv; let n = 0;
      for (const id of ["forest", "mountain"]) {
        if (adv.gates[id]) continue;
        n++;
        try { World.openGate(id); } catch { adv.gates[id] = true; Engine.save(); }
      }
      return n ? `Opened ${n} gate(s). If you don't see them open, switch to Journey or reload.` : "All gates were already open.";
    },
    quests() {
      const adv = Engine.state.adv, Q = window.QUESTS || {};
      let n = 0;
      for (const [id, q] of Object.entries(Q)) {
        const s = adv.quests[id] || (adv.quests[id] = { started: false, step: 0, done: false });
        if (!s.done) { n++; s.started = true; s.step = q.steps.length; s.done = true; }
        if (q.gate && !adv.gates[q.gate]) adv.gates[q.gate] = true;
      }
      adv.chapter = (window.CHAPTERS || []).length + 1;      // the story counts as finished, so nothing stays chapter-locked
      Engine.save(); try { Engine.refreshQuest(); } catch {}
      refresh();
      return `Completed ${n} quest(s) and finished the story. Reload to refresh the village.`;
    },
    resources() {
      const adv = Engine.state.adv;
      adv.incense += 9999; adv.credits += 99;
      Engine.awardXp(100000);
      Engine.save(); refresh();
      return "Added 9999 incense, 99 lesson credits and a pile of XP.";
    },
    all() { return [actions.words(), actions.gates(), actions.quests(), actions.resources()].join(" "); },
  };

  function setAnswers(on) {
    answers = on; put(KA, on);
    document.body.classList.toggle("hax-answers", on);
    const b = $("#hax-answers"); if (b) b.textContent = on ? "👁 Answers: ON" : "👁 Answers: OFF";
  }

  // ---- UI (built here, so the rest of the game needs no changes) ----
  function openPanel() {
    let p = $("#hax");
    if (!p) {
      p = document.createElement("div");
      p.id = "hax"; p.className = "overlay"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "HAX MODE");
      p.innerHTML = `<div class="hax-card">
        <button class="codex-close" id="hax-close" aria-label="Close">✕</button>
        <h3>HAX MODE <small>(admin)</small></h3>
        <p class="hax-note">Changes only your own local save. Use it to test the game.</p>
        <div class="hax-grid">
          <button class="btn-primary" data-hax="all">⚡ Unlock EVERYTHING</button>
          <button class="btn-ghost" data-hax="words">📚 All HSK words</button>
          <button class="btn-ghost" data-hax="everything">🧬 All recipe words (slow, big save)</button>
          <button class="btn-ghost" data-hax="gates">⛩ Open all gates</button>
          <button class="btn-ghost" data-hax="quests">📜 Finish all quests</button>
          <button class="btn-ghost" data-hax="resources">✨ Max resources + XP</button>
          <button class="btn-ghost" id="hax-answers"></button>
          <button class="btn-ghost danger" id="hax-lock">🔒 Lock HAX mode</button>
        </div>
        <p class="hax-log" id="hax-log"></p>
      </div>`;
      document.body.appendChild(p);
      p.addEventListener("click", (e) => {
        if (e.target === p || e.target.id === "hax-close") return p.classList.remove("show");
        const a = e.target.closest("[data-hax]");
        if (a) { try { note(actions[a.dataset.hax]()); } catch (err) { note("Failed: " + (err.message || err)); } return; }
        if (e.target.id === "hax-answers") return setAnswers(!answers);
        if (e.target.id === "hax-lock") { unlocked = false; put(K, false); setAnswers(false); p.classList.remove("show"); sync(); }
      });
    }
    setAnswers(answers);
    $("#hax-log").textContent = "";
    p.classList.add("show");
  }

  function askCode(btn) {
    const row = document.createElement("span");
    row.className = "hax-ask";
    row.innerHTML = `<input type="password" id="hax-code" placeholder="code" autocomplete="off" aria-label="HAX code"><button class="btn-ghost" id="hax-go">OK</button>`;
    btn.replaceWith(row);
    const input = row.querySelector("input");
    const go = () => {
      if (hash(input.value.trim()) === CODE_HASH) { unlocked = true; put(K, true); sync(); openPanel(); }
      else { input.value = ""; input.placeholder = "wrong code"; input.classList.add("bad"); }
    };
    row.querySelector("#hax-go").onclick = go;
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } e.stopPropagation(); });
    input.focus();
  }

  // the menu button (re-created if the menu is rebuilt)
  function sync() {
    const actionsBar = document.querySelector("#adv-actions") || document.querySelector(".menu-actions");   // lives in the collapsed Advanced box
    if (!actionsBar) return;
    actionsBar.querySelector("#btn-hax, .hax-ask")?.remove();
    const b = document.createElement("button");
    b.id = "btn-hax"; b.className = "btn-ghost hax-btn"; b.textContent = unlocked ? "HAX MODE ✓" : "HAX MODE (admin)";
    b.title = "Admin / debug mode";
    b.onclick = () => (unlocked ? openPanel() : askCode(b));
    actionsBar.insertBefore(b, actionsBar.querySelector("#btn-close-menu"));
  }
  const start = () => { sync(); document.body.classList.toggle("hax-answers", unlocked && answers); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();

  return { hash, get unlocked() { return unlocked; }, get answers() { return unlocked && answers; }, actions };
})();
