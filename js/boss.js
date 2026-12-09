// Boss battles, drawn like a Pokemon Showdown duel: the boss up on the right, your 炉 down on the left, a text box and
// four "moves" (the answers). A right answer hits the boss, a wrong one lets it hit you.
// Questions mix three kinds so a fight practises reading, meaning and listening:
//   meaning -> hanzi, hanzi -> meaning, and "listen, then pick the word".
// Boss.fight(cfg) resolves to true (won) or false (lost / gave up). Nothing here touches the save.
window.Boss = (() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const gloss = (w) => {
    const g = Lexicon.get(w)?.g || "";
    let out = "", depth = 0;
    for (const ch of g) { if (ch === "(") depth++; else if (ch === ")") depth = Math.max(0, depth - 1); else if (!depth) out += ch; }
    return out.split(/[;,]/).map(x => x.trim()).find(Boolean) || g.replace(/[()]/g, "");
  };
  const usable = (w) => window.HSK_LEVEL[w] && w.length <= 3 && Lexicon.has(w) && Lexicon.clean(w) && gloss(w).length > 1 && gloss(w).length <= 38 && !/^(surname|variant|abbr|used |particle|classifier|modal|interjection|onomatopoeia)/i.test(gloss(w));

  // words for the fight: the ones the player owns first, topped up from the HSK list so a fresh save still gets a fair fight
  function pool(level) {
    const all = Object.keys(window.HSK_LEVEL).filter(w => window.HSK_LEVEL[w] <= level && usable(w));
    const own = shuffle(all.filter(w => Engine.has(w)));
    return { own, all, picks: [...own.slice(0, 12), ...shuffle(all.filter(w => !Engine.has(w))).slice(0, 12)] };
  }

  function makeQuestion(target, p) {
    const kinds = window.speechSynthesis ? ["meaning", "hanzi", "listen"] : ["meaning", "hanzi"], kind = kinds[Math.floor(Math.random() * kinds.length)];
    const others = shuffle(p.all.filter(w => w !== target && gloss(w) !== gloss(target))).slice(0, 3);
    if (kind === "hanzi") {   // show the hanzi, pick the meaning
      return { kind, prompt: `<span class="bq-hz hz" lang="zh-CN">${esc(target)}</span><span class="bq-py">${esc(Lexicon.get(target).py)}</span><span class="bq-ask">What does it mean?</span>`,
        options: shuffle([target, ...others]).map(w => ({ key: w, label: esc(gloss(w)) })), answer: target };
    }
    if (kind === "listen") {  // hear it, pick the hanzi
      return { kind, say: target, prompt: `<button class="bq-say" id="bq-say" aria-label="Play the word">🔊</button><span class="bq-ask">Listen. Which word is it?</span><button class="bq-hint" id="bq-hint">No sound? Show the pinyin</button><span class="bq-py" id="bq-pyhint" hidden>${esc(Lexicon.get(target).py)}</span>`,
        options: shuffle([target, ...others]).map(w => ({ key: w, label: `<span class="hz" lang="zh-CN">${esc(w)}</span>` })), answer: target };
    }
    return { kind, prompt: `<span class="bq-mean">${esc(gloss(target))}</span><span class="bq-ask">Which word means this?</span>`,   // meaning -> hanzi
      options: shuffle([target, ...others]).map(w => ({ key: w, label: `<span class="hz" lang="zh-CN">${esc(w)}</span>` })), answer: target };
  }

  const hpTone = (f) => f > .5 ? "hp-g" : f > .2 ? "hp-y" : "hp-r";
  async function fight(cfg) {
    if (!Avatar.get().chosen) await Avatar.pick();
    const { level = 1, rounds = 5, hearts = 3 } = cfg;
    // the opponent is a village NPC (cfg.npc); without one it falls back to cfg.zh/name/en
    const f = cfg.npc ? Avatar.foe(cfg.npc) : { glyph: cfg.zh || "兽", name: cfg.name || "Boss", en: cfg.en || "", color: "#ff6a4d" };
    const zh = f.glyph, name = f.name, en = cfg.title || f.en, me = Avatar.get();
    return new Promise((resolve) => {
      const p = pool(level);
      if (cfg.words) p.picks = [...shuffle(cfg.words.filter(usable)), ...p.picks.filter(w => !cfg.words.includes(w))];   // review fights: the words you missed come first
      const targets = shuffle(p.picks).slice(0, rounds + hearts);   // spare questions: each miss uses one up
      if (targets.length < rounds) { resolve(false); return; }
      let hp = rounds, mine = hearts, i = 0, locked = true, over = false, streak = 0, best = 0, right = 0;
      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!over) fn(); }, ms); timers.add(t); };
      let ov = $("#boss");
      if (!ov) { ov = document.createElement("div"); ov.id = "boss"; ov.className = "overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Boss battle"); document.body.appendChild(ov); }
      const onKey = (e) => {
        if (e.key === "Escape") return finish(false);
        if (/^[1-4]$/.test(e.key) && !locked) ov.querySelectorAll(".bt-move")[+e.key - 1]?.click();
      };
      const finish = (won) => { over = true; timers.forEach(clearTimeout); timers.clear(); document.removeEventListener("keydown", onKey); ov.classList.remove("show"); ov.onclick = null; resolve(won); };
      const bar = (f) => `<div class="bt-hp"><b>HP</b><div class="bt-hp-track"><i class="${hpTone(f)}" style="width:${Math.max(0, f) * 100}%"></i></div></div>`;
      const setBar = (sel, f) => { const el = $(sel); if (el) { el.style.width = Math.max(0, f) * 100 + "%"; el.className = hpTone(f); } };
      const say = (html) => { const m = $("#bt-text"); if (m) { m.innerHTML = html; m.classList.remove("in"); void m.offsetWidth; m.classList.add("in"); } };
      const fx = (sel, cls, ms = 600) => { const el = $(sel); if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); later(() => el.classList.remove(cls), ms); };
      const pop = (sel, txt, cls) => { const host = $(sel); if (!host) return; const d = document.createElement("span"); d.className = "bt-pop " + cls; d.textContent = txt; host.appendChild(d); later(() => d.remove(), 1100); };
      const burst = (sel, color) => { const host = $(sel); if (!host) return; for (let n = 0; n < 12; n++) { const d = document.createElement("i"); d.className = "bt-spark"; const a = Math.random() * 6.283, r = 40 + Math.random() * 50; d.style.cssText = `--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r}px;background:${color}`; host.appendChild(d); later(() => d.remove(), 700); } };

      function scene() {
        ov.innerHTML = `<div class="bt" id="bt">
          <button class="bt-run" id="boss-flee" aria-label="Run away">Run ✕</button>
          <div class="bt-arena">
            <div class="bt-sky"></div><div class="bt-floor"></div>
            <div class="bt-plate bt-foe-plate"><div class="bt-name"><span class="hz">${esc(zh)}</span> ${esc(name)} <em>Lv${esc(level)}</em></div>${bar(1)}<div class="bt-sub">${esc(en)}</div></div>
            <div class="bt-spot bt-foe-spot"><div class="bt-shadow"></div><div class="bt-seal"></div><div class="bt-sprite bt-foe hz" id="bt-foe" style="--fc:${f.color}" lang="zh-CN">${esc(zh)}</div></div>
            <div class="bt-spot bt-me-spot"><div class="bt-shadow"></div><div class="bt-sprite bt-me hz" id="bt-me" style="--mc:${me.color}" lang="zh-CN">${esc(me.glyph)}</div></div>
            <div class="bt-plate bt-me-plate"><div class="bt-name"><span class="hz">${esc(me.glyph)}</span> ${esc(me.name)}</div>${bar(1)}<div class="bt-sub" id="bt-me-hp">${mine}/${hearts}</div></div>
          </div>
          <div class="bt-ui"><div class="bt-text in" id="bt-text"></div><div class="bt-moves" id="bt-moves"></div></div></div>`;
        const foe = $("#bt-foe"); foe.classList.add("enter");
        say(`<b class="hz">${esc(zh)}</b> <b>${esc(name)}</b> challenges you to a duel!`);
        later(() => { foe.classList.remove("enter"); ask(); }, 1500);
      }
      function ask() {
        const q = makeQuestion(targets[i], p); locked = false;
        say(q.prompt);
        $("#bt-moves").innerHTML = q.options.map((o, k) => `<button class="bt-move m${k}" data-k="${esc(o.key)}"><kbd>${k + 1}</kbd><span>${o.label}</span></button>`).join("");
        if (q.say) { later(() => UI.say(q.say), 250); const b = $("#bq-say"); if (b) b.onclick = () => UI.say(q.say); const h = $("#bq-hint"); if (h) h.onclick = () => { $("#bq-pyhint").hidden = false; h.hidden = true; }; }
        ov.onclick = (e) => {
          if (e.target.closest("#boss-flee")) return finish(false);
          const b = e.target.closest(".bt-move"); if (!b || locked) return;
          locked = true; strike(b, b.dataset.k === q.answer, q);
        };
      }
      function strike(b, ok, q) {
        const w = targets[i], info = `<b class="hz">${esc(w)}</b> ${esc(Lexicon.get(w).py)}: ${esc(gloss(w))}`;
        ov.querySelectorAll(".bt-move").forEach(x => { x.disabled = true; if (x.dataset.k === q.answer) x.classList.add("right"); });
        say(`${esc(me.name)} used <b>${esc(b.querySelector("span").textContent.trim().slice(0, 40))}</b>!`);
        if (ok) {
          b.classList.add("right"); right++; streak++; best = Math.max(best, streak); hp--;
          later(() => { fx("#bt-foe", "hit"); fx("#bt", "shake", 380); burst("#bt-foe-spot", "#f2c14e"); setBar(".bt-foe-plate .bt-hp-track i", hp / rounds);
            const crit = streak >= 3; pop("#bt-foe-spot", crit ? "COMBO ×" + streak : "-1", crit ? "crit" : "dmg"); try { Sfx.quest(); } catch {}
            say(`${crit ? "A critical hit! " : "It's super effective! "}${info}`); }, 550);
        } else {
          b.classList.add("wrong"); streak = 0; mine--;
          later(() => { say(`It missed! ${esc(name)} strikes back.`); fx("#bt-foe", "lunge", 500); }, 550);
          later(() => { fx("#bt-me", "hurt", 500); fx("#bt", "shake", 380); burst("#bt-me-spot", "#e8412f"); setBar(".bt-me-plate .bt-hp-track i", mine / hearts); $("#bt-me-hp").textContent = Math.max(0, mine) + "/" + hearts;
            pop("#bt-me-spot", "-1", "dmg bad"); try { Sfx.fizzle(); } catch {} say(`✗ It was ${info}`); }, 1050);
        }
        later(() => {
          i++;
          if (hp <= 0) return end(true);
          if (mine <= 0 || i >= targets.length) return end(false);
          ask();
        }, ok ? 2500 : 3000);
      }
      function end(won) {
        locked = true;
        say(won ? `<b class="hz">${esc(zh)}</b> ${esc(name)} yields. You win the duel!` : `You have no HP left… <b>${esc(name)}</b> wins this round.`);
        $("#bt-moves").innerHTML = "";
        fx(won ? "#bt-foe" : "#bt-me", "faint", 1e7);
        try { won ? Sfx.levelUp() : Sfx.fizzle(); } catch {}
        later(() => {
          $("#bt-text").innerHTML = `<div class="bt-result ${won ? "win" : "lose"}"><h3>${won ? "VICTORY" : "DEFEATED"}</h3>
            <p>${won ? `You kept ${mine} of ${hearts} HP.` : "Review your words and try again."} · ${right} hit${right === 1 ? "" : "s"} · best combo ×${best}</p>
            <button class="btn-primary" id="boss-done">${won ? "Continue" : "Back"}</button></div>`;
          ov.onclick = (e) => { if (e.target.closest("#boss-flee")) return finish(false); if (e.target.id === "boss-done") finish(won); };
        }, 1500);
      }
      document.addEventListener("keydown", onKey);
      ov.classList.add("show");
      scene();
    });
  }
  return { fight };
})();
