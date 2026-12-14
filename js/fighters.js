// Fighters: drawn people (inline SVG with separate arms, legs and head so they can be animated), the boss roster and the move list.
// Fighters.svg(spec) -> an <svg> string, facing right. The duel flips the foe with CSS.
window.Fighters = (() => {
  const INK = "#1a1210";
  const SKINS = ["#f3cfae", "#e2a877", "#c68a5a", "#8d5a3b"];
  const HAIRS = ["#1a1210", "#4a2a18", "#8a8a90", "#c9a227", "#b3195a"];
  const OUTFITS = ["#c8321f", "#2e6b9b", "#2f8f6a", "#7a4aa8", "#d08a1c", "#3a3f4a"];
  const STYLES = ["short", "long", "bun", "topknot"];

  // painted people: img/people/<id>.webp (cut-out, facing right). Used once loaded; the drawn svg below is the fallback.
  const PEOPLE = ["hero1", "hero2", "hero3", "hero4", "hero5", "hero6", "afu", "zhou", "smith", "forgemaster", "scholar", "teacher", "oldmonk", "vendor", "boatman", "taoist", "bull", "madam", "merchant", "child", "guard", "monk", "farmer", "grandma", "keeper", "hermit", "pageboy", "pilgrim", "tourist", "traveler", "shepherd", "apprentice"];
  const havePeople = new Set();
  setTimeout(() => PEOPLE.forEach(id => { const im = new Image(); im.onload = () => havePeople.add(id); im.src = `img/people/${id}.webp`; }), 0);
  const person = (s) => (s && s.sprite && havePeople.has(s.sprite)) ? `<div class="fg fg-img" data-mood="n"><img class="fg-sprite" alt="" src="img/people/${s.sprite}.webp"></div>` : svg(s);

  function svg(s) {
    s = { skin: SKINS[1], hair: HAIRS[0], hairStyle: "short", outfit: OUTFITS[0], trim: "#f2c14e", pants: "#2b2f3a", build: 1, beard: false, dress: false, acc: "", ...s };
    const hw = 26 * s.build, lx = 70 - hw * .5, rx = 70 + hw * .5, lw = 17 * Math.min(s.build, 1.2);
    const st = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
    const arm = (cls, px, acc) => `<g class="fg-arm ${cls}" style="transform-origin:${px}px 92px"><rect x="${px - 7.5}" y="88" width="15" height="52" rx="7.5" fill="${s.outfit}" ${st}/><rect x="${px - 7.5}" y="124" width="15" height="9" fill="${s.trim}" ${st} opacity=".9"/><circle cx="${px}" cy="145" r="8" fill="${s.skin}" ${st}/><g class="fg-hold" transform="translate(${px} 145)">${acc || ""}</g></g>`;
    const backAcc = { fan: `<g transform="rotate(-20) translate(0 -4)"><path d="M0 0 L-18 -26 A30 30 0 0 1 18 -26Z" fill="#e8412f" ${st}/><path d="M0 0 L-9 -27 M0 0 L9 -27" stroke="${INK}" stroke-width="1.5"/></g>`,
      abacus: `<g transform="rotate(-70) translate(-6 -16)"><rect width="34" height="20" rx="2" fill="#7a2a1c" ${st}/><path d="M0 7h34M0 14h34" stroke="#f2c14e" stroke-width="2"/><circle cx="8" cy="7" r="2.6" fill="#f2c14e"/><circle cx="18" cy="14" r="2.6" fill="#f2c14e"/><circle cx="27" cy="7" r="2.6" fill="#f2c14e"/></g>`,
      ruler: `<rect x="-3" y="-44" width="7" height="48" rx="1.5" fill="#d9b35c" ${st}/>` }[s.acc] || "";
    const hairBack = s.hairStyle === "long" ? `<path d="M44 48 C34 88 40 112 62 110 L62 64Z" fill="${s.hair}" ${st}/>` : "";
    const hairTop = {
      short: `<path d="M44 56 C42 26 98 22 96 54 C88 42 62 40 50 58Z" fill="${s.hair}" ${st}/>`,
      long: `<path d="M44 56 C42 26 98 22 96 54 C86 40 62 38 50 60Z" fill="${s.hair}" ${st}/>`,
      bun: `<path d="M44 56 C42 26 98 22 96 54 C88 42 62 40 50 58Z" fill="${s.hair}" ${st}/><circle cx="62" cy="26" r="10" fill="${s.hair}" ${st}/><path d="M56 30l12-4" stroke="#f2c14e" stroke-width="3"/>`,
      topknot: `<path d="M44 56 C42 26 98 22 96 54 C88 42 62 40 50 58Z" fill="${s.hair}" ${st}/><rect x="58" y="14" width="12" height="14" rx="5" fill="${s.hair}" ${st}/>`,
      hat: `<path d="M48 40 C48 14 92 14 92 40Z" fill="#7a2a1c" ${st}/><ellipse cx="70" cy="40" rx="31" ry="7" fill="#9b3a26" ${st}/><circle cx="70" cy="16" r="4" fill="#f2c14e" ${st}/>`,
      bald: `<path d="M50 40 C58 30 78 28 90 38" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3"/><path d="M44 58 C43 52 45 46 48 44 L50 60Z" fill="${s.hair}" ${st}/>`,
    }[s.hairStyle] || "";
    const beard = s.beard ? `<path d="M54 66 C58 96 94 96 98 64 C90 76 62 76 54 66Z" fill="${s.hair}" ${st}/>` : "";
    const stache = s.stache ? `<path d="M78 66 q8 -6 18 0 q-8 6 -18 0Z" fill="${s.hair}" ${st}/>` : "";
    const glasses = s.acc === "glasses" || s.glasses ? `<g fill="rgba(180,220,255,.25)" ${st} stroke-width="2"><circle cx="79" cy="56" r="7"/><circle cx="93" cy="56" r="7"/><path d="M86 56h0M72 55l-6-2"/></g>` : "";
    const legs = s.dress
      ? `<path d="M${70 - hw * .8} 146 L${70 - hw * 1.1} 206 L${70 + hw * 1.1} 206 L${70 + hw * .8} 146Z" fill="${s.outfit}" ${st}/><path d="M${70 - hw * 1.1} 198 H${70 + hw * 1.1}" stroke="${s.trim}" stroke-width="5"/><path d="M${70 + hw * .2} 150 L${70 + hw * .4} 206" stroke="${INK}" stroke-width="2" opacity=".5"/>`
      : `<g class="fg-leg b"><rect x="${lx - lw / 2}" y="144" width="${lw}" height="60" rx="7" fill="${s.pants}" ${st}/><path d="M${lx - lw / 2 - 2} 202 h${lw + 14} a5 5 0 0 1 0 10 h${-(lw + 12)}z" fill="${INK}"/></g>
         <g class="fg-leg f"><rect x="${rx - lw / 2}" y="144" width="${lw}" height="60" rx="7" fill="${s.pants}" ${st}/><path d="M${rx - lw / 2 - 2} 202 h${lw + 14} a5 5 0 0 1 0 10 h${-(lw + 12)}z" fill="${INK}"/></g>`;
    return `<svg class="fg" viewBox="0 0 140 220" data-mood="n" aria-hidden="true">
      <g class="fg-body">${arm("b", 70 - hw + 1, backAcc)}${legs}
      <rect x="62" y="74" width="16" height="14" fill="${s.skin}" ${st}/>
      <rect x="${70 - hw}" y="82" width="${2 * hw}" height="70" rx="15" fill="${s.outfit}" ${st}/>
      <path d="M${70 - hw + 6} 100 q${hw - 6} 16 ${2 * hw - 12} 0" fill="none" stroke="${s.trim}" stroke-width="3.4" opacity=".85"/>
      <rect x="${70 - hw}" y="138" width="${2 * hw}" height="9" fill="${s.trim}" ${st}/>
      ${arm("f", 70 + hw - 1, "")}
      <g class="fg-head" style="transform-origin:70px 80px">${hairBack}
        <circle cx="70" cy="56" r="26" fill="${s.skin}" ${st}/><circle cx="46" cy="58" r="5.5" fill="${s.skin}" ${st}/>
        <path d="M96 56 q5 4 0 8" fill="${s.skin}" ${st}/>
        ${beard}${hairTop}
        <circle cx="79" cy="57" r="3" fill="${INK}"/><circle cx="92" cy="57" r="3" fill="${INK}"/>
        <g class="br br-n" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"><path d="M74 49h9M88 49h9"/></g>
        <g class="br br-a" stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M73 47l10 4M97 47l-10 4"/></g>
        <g class="br br-h" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"><path d="M74 51l9-3M97 51l-9-3"/></g>
        <path class="mo mo-n" d="M82 70h10" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
        <path class="mo mo-s" d="M80 67q7 9 14 0" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse class="mo mo-h" cx="87" cy="71" rx="4.5" ry="5.5" fill="${INK}"/>
        <path class="mo mo-a" d="M80 73q7-8 14 0" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
        <circle class="blush" cx="76" cy="66" r="4" fill="#ff7a90" opacity=".0"/><circle class="blush" cx="97" cy="66" r="3.4" fill="#ff7a90" opacity=".0"/>
        ${stache}${glasses}</g></g></svg>`;
  }

  // ---- bosses: each one plays by different rules (see js/boss.js for how the rules are applied) ----
  const BOSSES = {
    bull: { id: "bull", sprite: "bull", name: "张铁牛", en: "Iron Bull Zhang", title: "A big man with a fragile ego", bar: "EGO", tone: "red", stage: "ring", dir: -1,
      look: { skin: "#c68a5a", hair: "#1a1210", hairStyle: "short", outfit: "#7a2a1c", trim: "#f2c14e", pants: "#2b2f3a", build: 1.42, beard: true },
      hint: "Hit him and he rages. Praise calms him (and puffs him up); a Taunt on a puffed-up Bull is devastating.",
      intro: ["我是铁牛！谁敢跟我打？", "I'm Iron Bull! Who dares fight me?"], win: ["呜呜…我不是最强的吗？", "Waaah... aren't I the strongest?"], lose: ["加油，再来一次！", "Nice try! Give it another go."],
      atk: ["看拳！", "Take this!"] },
    madam: { id: "madam", sprite: "madam", name: "柳如烟", en: "Madam Liu", title: "She can only be won over", bar: "HEART", tone: "pink", stage: "pavilion", dir: 1,
      look: { skin: "#f3cfae", hair: "#14101a", hairStyle: "bun", outfit: "#b3195a", trim: "#f2c14e", dress: true, build: .85, acc: "fan" },
      hint: "Violence and insults put her off. Charm her: give her the thing she is in the mood for (poem, dance or gift).",
      intro: ["哦？你想认识我吗？", "Oh? You want to get to know me?"], win: ["你赢了我的心。", "You've won my heart."], lose: ["下次再聊。", "Maybe next time."],
      atk: ["真无趣！", "How tiresome!"] },
    merchant: { id: "merchant", sprite: "merchant", name: "钱老板", en: "Boss Qian", title: "Everything has a price", bar: "WALLET", tone: "gold", stage: "market", dir: -1,
      look: { skin: "#e2a877", hair: "#3a2a1a", hairStyle: "hat", outfit: "#c9a227", trim: "#7a2a1c", pants: "#3a2a1a", build: 1.18, stache: true, acc: "abacus" },
      hint: "Words don't move him, money does. A Gift (1 incense) empties his wallet; fire and ink make him pay for damages.",
      intro: ["想过关？先交钱！", "Want to pass? Pay up first!"], win: ["我的钱包…空了！", "My wallet... it's empty!"], lose: ["生意就是生意。", "Business is business."],
      atk: ["给我滚！", "Scram!"] },
    teacher: { id: "teacher", sprite: "teacher", name: "王老师", en: "Teacher Wang", title: "Strict. Answer fast.", bar: "PATIENCE", tone: "blue", stage: "class", dir: -1, timer: 10,
      look: { skin: "#e8c19a", hair: "#8a8a90", hairStyle: "bald", outfit: "#2e4a6b", trim: "#efe6d2", pants: "#1f2733", build: .95, stache: false, glasses: true, acc: "ruler" },
      hint: "You only have 10 seconds per question. Quick answers hit harder, and he respects manners (Compliment) more than muscle.",
      intro: ["上课！坐好！", "Class begins! Sit up!"], win: ["很好…你毕业了。", "Very good... you graduate."], lose: ["下课！回去复习。", "Class dismissed! Go and review."],
      atk: ["不专心！", "Not paying attention!"] },
    // ---- story creatures: same duel, but each has its own `rules` (see Boss.fight: init, turn, react, wrong, chips, sync, phase, attack) ----
    stonebeast: { id: "stonebeast", kind: "creature", art: "stonebeast", wide: true, name: "石兽", en: "Stone Beast", title: "A carved guardian sitting on a stolen root", bar: "STONE", tone: "gray", stage: "forest", dir: -1,
      hint: "Strikes chip off its three stone plates (a big hit takes two). Splash ink into the cracks to light up its weak point, then strike it for a huge hit. A wrong answer grows a plate back.",
      intro: ["谁……动了我的树根？", "Who... touched my root?"], win: ["石头……碎了。", "The stone... is broken."], lose: ["再试试吧。", "Try again whenever you like."], atk: ["砰！", "Slam!"],
      rules: {
        init(st) { st.armor = 3; st.weak = 0; },
        react(m, st) {
          if (m.anim === "ink") { st.weak = 1; return { delta: 0, line: ["墨渗进了石缝里。", "Ink seeps into the cracks. Something glows."], mood: "a", sfx: "clink" }; }
          if (m.tag === "strike") {
            if (st.armor > 0) { st.armor = Math.max(0, st.armor - ((m.dmg || 0) >= 3 ? 2 : 1)); return { delta: 0, line: ["咔！", "Crack! A stone plate falls away."], mood: "a", sfx: "clink" }; }
            const w = st.weak; st.weak = 0;
            return w ? { delta: 5, crit: true, line: ["啊！那里！", "Aaah! Not there!"], mood: "h" } : { delta: (m.dmg || 0) >= 3 ? 2 : 1, line: ["嗯……", "Hmm. That one hurt."], mood: "a" };
          }
          return { delta: 0, line: ["石头听不懂。", "Stone does not understand."], mood: "n" };
        },
        wrong(st) { st.armor = Math.min(3, st.armor + 1); st.weak = 0; return 1; },
        chips(st) { return `<span class="chip warn">🪨 Armour ×${st.armor}</span>${st.weak ? `<span class="chip good">✨ Weak point lit</span>` : ""}`; },
        sync(st, el) { const s = el.querySelector(".cr"); if (s) { s.setAttribute("data-armor", st.armor); s.setAttribute("data-weak", st.weak ? "1" : "0"); } },
        async attack(c, cost) {
          c.mood(c.foeEl, "a"); try { Sfx.roar(); } catch {}
          const dx = c.rel(c.meEl).x - c.rel(c.foeEl).x + 150;
          await Promise.all([c.anim(c.foeEl, [{ translate: "0 0", rotate: "0deg" }, { translate: "-6px -30px", rotate: "-7deg", offset: .3 }, { translate: `${dx}px 0`, rotate: "4deg", offset: .58 }, { translate: `${dx}px 0`, offset: .76 }, { translate: "0 0", rotate: "0deg" }], { duration: 1100 }),
            c.wait(640).then(async () => { c.shake(true); try { Sfx.hit(true); } catch {} await c.hurtMe(cost); })]);
        },
      } },
    firedragon: { id: "firedragon", kind: "creature", art: "firedragon", wide: true, name: "火龙", en: "Fire Dragon", title: "Bound to the mountain, not born evil", bar: "FLAME", tone: "orange", stage: "volcano", dir: -1,
      hint: "Its heat rises every turn. At full heat it breathes fire: answer that question within 9 seconds to dodge it and hit back harder. A Love Poem calms it. Fire does nothing to a fire dragon.",
      intro: ["谁来了？我的火很热。", "Who comes? My fire burns hot."], win: ["火……终于凉了。", "The fire... has finally cooled."], lose: ["小心火。", "Mind the fire."], atk: ["吼！", "ROAR!"],
      rules: {
        init(st) { st.heat = 0; st.breath = 0; },
        turn(st) { st.heat = Math.min(3, st.heat + 1); st.breath = st.heat >= 3 ? 1 : 0; if (st.breath) { try { Sfx.danger(); } catch {} } return st.breath ? 9 : 0; },
        react(m, st) {
          const dodged = st.breath; if (dodged) { st.heat = 0; st.breath = 0; }
          let r;
          if (m.kind === "poem") { st.heat = Math.max(0, st.heat - 2); r = { delta: 1, line: ["龙静静地听着诗。", "The dragon listens to the poem, calmer."], mood: "s" }; }
          else if (m.tag === "praise") { st.heat = Math.max(0, st.heat - 1); r = { delta: 0, line: ["哼，我不是小猫。", "Hmph. I'm not a kitten."], mood: "s" }; }
          else if (m.anim === "bolt") r = { delta: 0, line: ["火对火龙没用！", "Fire does nothing to a fire dragon!"], mood: "n" };
          else if (m.tag === "strike") r = { delta: (m.dmg || 0) >= 3 ? 3 : 2, line: ["痛！", "Ow!"], mood: "a", sfx: "hit" };
          else if (m.tag === "jab") { st.heat = Math.min(3, st.heat + 1); r = { delta: 1, line: ["你敢笑我？", "You dare mock me?"], mood: "a" }; }
          else r = { delta: 1, line: ["嗯。", "Hm."], mood: "n" };
          if (dodged) { r.delta += 2; r.crit = true; r.line = ["你躲开了火！", "You dodged the flames!"]; r.sfx = "crit"; }
          return r;
        },
        wrong(st) { const c = st.breath ? 2 : 1; if (st.breath) { st.heat = 0; st.breath = 0; } return c; },
        chips(st) { return `<span class="chip ${st.heat >= 2 ? "bad" : "warn"}">🔥 Heat ${"■".repeat(st.heat)}${"□".repeat(3 - st.heat)}</span>${st.breath ? `<span class="chip bad">💥 BREATH: answer in 9s!</span>` : ""}`; },
        async attack(c, cost) {
          const jaw = c.foeEl.querySelector(".cr-jaw"); c.mood(c.foeEl, "a"); try { Sfx.roar(); } catch {}
          if (cost >= 2) {   // fire breath
            const o = c.rel(c.meEl), from = (() => { const r = c.rel(c.foeEl); return { x: r.x - r.w * .34, y: r.y - r.h * .22 }; })();
            c.anim(jaw, [{ transform: "rotate(0)" }, { transform: "rotate(-22deg)", offset: .2 }, { transform: "rotate(-22deg)", offset: .8 }, { transform: "rotate(0)" }], { duration: 1100 });
            await c.wait(250);
            await Promise.all(Array.from({ length: 6 }, (_, k) => c.fly(from, { x: o.x, y: o.y - 20 + (k - 3) * 14 }, { html: `<i class="bt-orb" style="--c:#ff7a2e"></i>`, ms: 520, arc: 20, delay: k * 70 })));
            await c.hurtMe(cost);
          } else {   // tail whip
            const dx = c.rel(c.meEl).x - c.rel(c.foeEl).x + 120;
            await Promise.all([c.anim(c.foeEl, [{ translate: "0 0" }, { translate: "20px 0", offset: .25 }, { translate: `${dx}px 0`, offset: .5 }, { translate: `${dx}px 0`, offset: .66 }, { translate: "0 0" }], { duration: 950 }), c.wait(480).then(() => { try { Sfx.hit(); } catch {} return c.hurtMe(cost); })]);
          }
        },
      } },
    scribe: { id: "scribe", kind: "creature", art: "scribe", wide: true, name: "墨无", en: "The Blank Scribe", title: "He erases what he cannot make perfect", bar: "INK", tone: "ink", stage: "void", dir: -1,
      hint: "Ink heals him (he is made of it) and fire burns him. A Love Poem moves him most. Below half ink he starts erasing your moves; win two answers in a row to get them back.",
      intro: ["不完美的字，都该擦掉。", "Every imperfect character should be erased."], win: ["……我写不出完美的字。", "...I cannot write the perfect character."], lose: ["再练练，你可以的。", "Practice a bit more. You can do it."], atk: ["擦掉！", "Erase!"],
      rules: {
        init(st) { st.erased = []; st.phase = 1; },
        react(m, st) {
          if (m.anim === "ink") return { delta: -1, line: ["墨？这是我的墨。", "Ink? That is my ink."], mood: "s" };
          if (m.anim === "bolt") return { delta: 3, crit: true, line: ["纸会烧！", "Paper burns!"], mood: "h", sfx: "crit" };
          if (m.kind === "poem") return { delta: 2, crit: true, line: ["……这是什么？一首诗？", "...What is this? A poem?"], mood: "h", sfx: "crit" };
          if (m.tag === "praise") return { delta: 1, line: ["有人……夸我？", "Someone... praises me?"], mood: "h" };
          if (m.tag === "strike") return { delta: (m.dmg || 0) >= 3 ? 2 : 1, line: ["擦掉你。", "I will erase you."], mood: "a", sfx: "hit" };
          if (m.tag === "jab") return { delta: 0, line: ["无聊。", "Boring."], mood: "n" };
          return { delta: 1, line: ["嗯。", "Hm."], mood: "n" };
        },
        onRight(st, streak) { if (st.erased.length && streak >= 2) st.erased = []; },
        locked(id, st) { return st.erased.includes(id); },
        phase(st, f) { if (st.phase === 1 && f <= .5) { st.phase = 2; return { line: ["够了。我要把你的招式擦掉！", "Enough. I will erase your moves!"], sfx: "roar" }; } return null; },
        wrong(st) {
          if (st.phase === 2) { const have = Object.keys(MOVES).filter(owned).filter(id => !st.erased.includes(id)); if (have.length > 2) st.erased.push(have[Math.floor(Math.random() * have.length)]); }
          return 1;
        },
        chips(st) { return `<span class="chip ${st.phase === 2 ? "bad" : "warn"}">${st.phase === 2 ? "✒ Erasing moves" : "✒ Phase 1"}</span>${st.erased.length ? `<span class="chip bad">erased: ${st.erased.map(id => MOVES[id].icon).join(" ")} (win 2 in a row)</span>` : ""}`; },
        async attack(c, cost) {
          const brush = c.foeEl.querySelector(".cr-brush"), o = c.rel(c.meEl), f = c.rel(c.foeEl); c.mood(c.foeEl, "a"); try { Sfx.whoosh(); } catch {}
          c.anim(brush, [{ transform: "rotate(0)" }, { transform: "rotate(-60deg)", offset: .35 }, { transform: "rotate(40deg)", offset: .6 }, { transform: "rotate(0)" }], { duration: 800 });
          await Promise.all(Array.from({ length: 5 }, (_, k) => c.fly({ x: f.x - 30, y: f.y - 10 + k * 8 }, { x: o.x, y: o.y - 30 + k * 12 }, { html: `<i class="bt-ink"></i>`, ms: 480, arc: 30, delay: 200 + k * 60 })));
          await c.hurtMe(cost);
        },
      } },
    cloudlion: { id: "cloudlion", kind: "creature", art: "cloudlion", wide: true, name: "云狮", en: "Cloud Lion", title: "A temple guardian who cannot be forced", bar: "PRIDE", tone: "gold", stage: "temple", dir: -1,
      hint: "Force makes it stiller: every strike raises its anger, and at anger 2 its hits cost 2. Praise, poetry, dance and gifts calm it and wear its pride down.",
      intro: ["你要上台阶？先让我看看你的心。", "You would climb the steps? First show me your heart."], win: ["你的心，是静的。请上去吧。", "Your heart is still. Please go up."], lose: ["心不静，就不能上去。", "Without a still heart you cannot climb."], atk: ["静！", "Hush!"],
      rules: {
        init(st) { st.anger = 0; },
        react(m, st) {
          if (m.tag === "strike" || m.tag === "jab") { st.anger = Math.min(3, st.anger + 1); return { delta: 0, line: ["你越用力，我越不动。", "The harder you push, the stiller I stand."], mood: "a", sfx: "clink" }; }
          st.anger = Math.max(0, st.anger - 1);
          return m.kind === "poem" ? { delta: 2, crit: true, line: ["这首诗……很静。", "This poem... is very still."], mood: "s", sfx: "crit" } : { delta: 1, line: ["嗯，好。", "Mm. Good."], mood: "s" };
        },
        wrong(st) { return st.anger >= 2 ? 2 : 1; },
        chips(st) { return `<span class="chip ${st.anger >= 2 ? "bad" : st.anger ? "warn" : "good"}">😤 Anger ${"■".repeat(st.anger)}${"□".repeat(3 - st.anger)}</span>`; },
        async attack(c, cost) {
          c.mood(c.foeEl, "a"); try { Sfx.roar(); } catch {}
          const dx = c.rel(c.meEl).x - c.rel(c.foeEl).x + 150;
          await Promise.all([c.anim(c.foeEl, [{ translate: "0 0" }, { translate: "-8px -22px", offset: .3 }, { translate: `${dx}px 0`, offset: .58 }, { translate: `${dx}px 0`, offset: .72 }, { translate: "0 0" }], { duration: 1000 }), c.wait(600).then(async () => { try { Sfx.hit(true); } catch {} await c.hurtMe(cost); })]);
        },
      } },
    fox: { id: "fox", kind: "creature", art: "fox", wide: true, name: "夜狐", en: "Night Fox Thief", title: "He steals what you cannot hold on to", bar: "LOOT", tone: "gold", stage: "market", dir: -1,
      hint: "He hides every other turn: a strike on a hidden fox misses. A Gift or a Taunt lures him out, and he is exposed next turn: strike him then for a big hit. Each wrong answer costs you 1 incense.",
      intro: ["嘿嘿，你的东西，现在是我的。", "Hehe. Your things are mine now."], win: ["哎呀，我的袋子！", "Ow, my sack!"], lose: ["谢谢你的香！", "Thanks for the incense!"], atk: ["抓住了！", "Got you!"],
      rules: {
        init(st) { st.hidden = 0; st.lure = 0; },
        turn(st) { st.hidden = st.lure ? 0 : (Math.random() < .5 ? 1 : 0); st.lure = 0; return 0; },
        react(m, st) {
          if (st.hidden) {
            if (m.kind === "gift" || m.tag === "jab") { st.lure = 1; return { delta: 0, line: ["咦？那是什么？", "Oh? What's that?"], mood: "s" }; }
            return { delta: 0, line: ["哈！打不到！", "Ha! You can't touch me!"], mood: "s" };
          }
          if (m.tag === "strike") return { delta: 3, crit: true, line: ["哎呀！", "Yow!"], mood: "h", sfx: "crit" };
          return { delta: m.kind === "gift" || m.tag === "jab" ? 1 : 0, line: ["嗯？", "Hm?"], mood: "n" };
        },
        wrong(st) { const a = Engine.state.adv; a.incense = Math.max(0, (a.incense || 0) - 1); Engine.save(); try { Talk.renderHud(); } catch {} return 1; },
        chips(st) { return `<span class="chip ${st.hidden ? "warn" : "good"}">🦊 ${st.hidden ? "Hidden: lure him (Gift / Taunt)" : "Exposed: strike now!"}</span><span class="chip good">🪔 ${Engine.state.adv.incense || 0}</span>`; },
        async attack(c, cost) {
          c.mood(c.foeEl, "a"); try { Sfx.whoosh(); } catch {}
          const dx = c.rel(c.meEl).x - c.rel(c.foeEl).x + 110;
          await Promise.all([c.anim(c.foeEl, [{ translate: "0 0" }, { translate: `${dx}px 0`, offset: .35 }, { translate: `${dx}px -26px`, offset: .5 }, { translate: "0 0" }], { duration: 760 }), c.wait(280).then(() => c.hurtMe(cost))]);
        },
      } },
    riverdragon: { id: "riverdragon", kind: "creature", art: "riverdragon", wide: true, name: "河龙", en: "River Dragon", title: "The river city's tide, held by ink", bar: "TIDE", tone: "blue", stage: "river", dir: -1,
      hint: "The tide rises every turn. At full tide your wrong answers cost 2 until you land a heavy hit (3 or more) to dam it. Light hits are swallowed by the water; fire only makes steam.",
      intro: ["河水……不听我的了。", "The river... no longer listens to me."], win: ["水，又静了。", "The water is calm again."], lose: ["小心，水很深。", "Careful. The water is deep."], atk: ["哗！", "Splash!"],
      rules: {
        init(st) { st.tide = 0; },
        turn(st) { st.tide = Math.min(3, st.tide + 1); return 0; },
        react(m, st) {
          if (m.tag === "strike" && (m.dmg || 0) >= 3 && m.anim !== "bolt") { st.tide = 0; return { delta: 3, crit: true, line: ["水坝！我的水！", "A dam! My water!"], mood: "h", sfx: "crit" }; }
          if (m.anim === "bolt") return { delta: 2, line: ["水汽……", "Only steam..."], mood: "a" };
          if (m.tag === "strike") return { delta: 1, line: ["水吞掉了你的力气。", "The water swallows your strength."], mood: "a" };
          if (m.anim === "ink") return { delta: 0, line: ["墨在水里散开了。", "The ink spreads in the water."], mood: "n" };
          return { delta: 1, line: ["嗯。", "Hm."], mood: "n" };
        },
        wrong(st) { return st.tide >= 3 ? 2 : 1; },
        chips(st) { return `<span class="chip ${st.tide >= 3 ? "bad" : "warn"}">🌊 Tide ${"■".repeat(st.tide)}${"□".repeat(3 - st.tide)}${st.tide >= 3 ? " FLOOD" : ""}</span>`; },
        async attack(c, cost) {
          const o = c.rel(c.meEl), f = c.rel(c.foeEl); c.mood(c.foeEl, "a"); try { Sfx.roar(); } catch {}
          await Promise.all(Array.from({ length: cost >= 2 ? 6 : 3 }, (_, k) => c.fly({ x: f.x - f.w * .34, y: f.y - f.h * .2 }, { x: o.x, y: o.y - 20 + (k - 2) * 14 }, { html: `<i class="bt-orb" style="--c:#58b8e8"></i>`, ms: 520, arc: 20, delay: k * 70 })));
          await c.hurtMe(cost);
        },
      } },
    frostbeast: { id: "frostbeast", kind: "creature", art: "frostbeast", wide: true, name: "霜兽", en: "Frost Beast", title: "Ice that the mountain temple could not melt", bar: "ICE", tone: "blue", stage: "snow", dir: -1,
      hint: "Its ice shell turns every blow aside. Only fire melts it (Fireball or Dragon Flame, a big one takes two layers). Once the shell is gone, strikes work. A wrong answer freezes a layer back.",
      intro: ["山上……好冷。你不冷吗？", "It is so cold on the mountain. Aren't you cold?"], win: ["冰……化了。", "The ice... has melted."], lose: ["没关系，再来。", "No worries, come back anytime."], atk: ["冻！", "Freeze!"],
      rules: {
        init(st) { st.armor = 3; },
        react(m, st) {
          if (m.anim === "bolt") { st.armor = Math.max(0, st.armor - ((m.dmg || 0) >= 3 ? 2 : 1)); return { delta: st.armor === 0 ? 1 : 0, line: ["冰在化……", "The ice is melting..."], mood: "a", sfx: "clink" }; }
          if (m.tag === "strike") return st.armor > 0 ? { delta: 0, line: ["冰壳挡住了。", "The ice shell turns it aside."], mood: "n", sfx: "clink" } : { delta: (m.dmg || 0) >= 3 ? 3 : 2, line: ["啊！", "Aah!"], mood: "h", sfx: "hit" };
          return { delta: st.armor === 0 ? 1 : 0, line: ["嗯。", "Hm."], mood: "n" };
        },
        wrong(st) { st.armor = Math.min(3, st.armor + 1); return 1; },
        chips(st) { return `<span class="chip warn">❄ Ice shell ×${st.armor}</span>`; },
        sync(st, el) { const s = el.querySelector(".cr"); if (s) { s.setAttribute("data-armor", st.armor); } },
        async attack(c, cost) {
          c.mood(c.foeEl, "a"); try { Sfx.roar(); } catch {}
          const o = c.rel(c.meEl), f = c.rel(c.foeEl);
          await Promise.all(Array.from({ length: 4 }, (_, k) => c.fly({ x: f.x - f.w * .3, y: f.y - f.h * .1 }, { x: o.x, y: o.y - 20 + (k - 2) * 12 }, { html: `<span class="bt-item sm">❄️</span>`, ms: 500, arc: 30, spin: 360, delay: k * 80 })));
          await c.hurtMe(cost);
        },
      } },
  };

  // ---- moves: how you hit back after a right answer. kind = what it is, for boss rules ----
  // unlock: start (everyone), level (your player level), beat (defeat that boss once and it drops this item)
  const MOVES = {
    punch: { name: "Punch", icon: "👊", tag: "strike", dmg: 2, anim: "punch", unlock: { start: 1 } },
    compliment: { name: "Compliment", icon: "🌸", tag: "praise", dmg: 0, anim: "sparkle", unlock: { start: 1 } },
    taunt: { name: "Taunt", icon: "💢", tag: "jab", dmg: 0, anim: "taunt", unlock: { start: 1 } },
    poem: { name: "Love Poem", icon: "📜", tag: "charm", kind: "poem", anim: "petals", unlock: { start: 1 } },
    gift: { name: "Gift", icon: "🎁", tag: "charm", kind: "gift", anim: "throw", cost: "incense", unlock: { start: 1 }, item: "🎁" },
    dance: { name: "Dance", icon: "💃", tag: "charm", kind: "dance", anim: "dance", unlock: { level: 2 } },
    fireball: { name: "Fireball", icon: "🔥", tag: "strike", dmg: 3, anim: "bolt", color: "#ff7a2e", unlock: { level: 3 } },
    ink: { name: "Ink Splash", icon: "🖌️", tag: "strike", dmg: 2, anim: "ink", unlock: { level: 5 } },
    ladle: { name: "Iron Ladle", icon: "🥄", tag: "strike", dmg: 2, anim: "throw", item: "🥄", unlock: { beat: "bull" } },
    fanslice: { name: "Silk Fan", icon: "🪭", tag: "strike", dmg: 2, anim: "slash", weapon: "fan", unlock: { beat: "madam" } },
    coin: { name: "Gold Coins", icon: "🪙", tag: "strike", dmg: 2, anim: "throw", item: "🪙", unlock: { beat: "merchant" } },
    ruler: { name: "Bamboo Ruler", icon: "📏", tag: "strike", dmg: 3, anim: "slash", weapon: "ruler", unlock: { beat: "teacher" } },
    rock: { name: "Rock Throw", icon: "🪨", tag: "strike", dmg: 3, anim: "throw", item: "🪨", unlock: { beat: "stonebeast" } },
    dflame: { name: "Dragon Flame", icon: "🐲", tag: "strike", dmg: 3, anim: "bolt", color: "#ff4d2e", unlock: { beat: "firedragon" } },
  };
  const owned = (id) => {
    const u = MOVES[id].unlock, a = Engine.state.adv;
    return !!(window.HF_DEMO || u.start || (u.level && Engine.state.level >= u.level) || (u.beat && (a.duels || {})[u.beat] > 0));
  };
  const hint = (id) => { const u = MOVES[id].unlock; return u.level ? `Reach level ${u.level}` : `Win a duel against ${BOSSES[u.beat].en}`; };
  const weaponSvg = (w) => ({
    sword: `<g transform="rotate(180)"><rect x="-3" y="-8" width="6" height="14" fill="#7a4a1c" stroke="${INK}" stroke-width="2"/><rect x="-9" y="-10" width="18" height="4" fill="#f2c14e" stroke="${INK}" stroke-width="2"/><path d="M-4 -10 L-3 -52 L0 -58 L3 -52 L4 -10Z" fill="#dfe6ee" stroke="${INK}" stroke-width="2"/></g>`,
    ruler: `<g transform="rotate(180)"><rect x="-4" y="-56" width="8" height="62" rx="2" fill="#d9b35c" stroke="${INK}" stroke-width="2"/><path d="M-4 -46h4M-4 -36h4M-4 -26h4M-4 -16h4" stroke="${INK}" stroke-width="1.6"/></g>`,
    fan: `<g transform="rotate(180)"><path d="M0 4 L-22 -34 A44 44 0 0 1 22 -34Z" fill="#ff7ebd" stroke="${INK}" stroke-width="2.4"/><path d="M0 4 L-11 -38 M0 4 L11 -38" stroke="${INK}" stroke-width="1.6"/></g>`,
  }[w] || "");
  return { svg, person, hasPerson: (id) => havePeople.has(id), heroes: () => PEOPLE.filter(id => id.startsWith("hero") && havePeople.has(id)), BOSSES, MOVES, owned, hint, weaponSvg, SKINS, HAIRS, OUTFITS, STYLES };
})();
