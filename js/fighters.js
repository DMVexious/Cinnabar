// Fighters: drawn people (inline SVG with separate arms, legs and head so they can be animated), the boss roster and the move list.
// Fighters.svg(spec) -> an <svg> string, facing right. The duel flips the foe with CSS.
window.Fighters = (() => {
  const INK = "#1a1210";
  const SKINS = ["#f3cfae", "#e2a877", "#c68a5a", "#8d5a3b"];
  const HAIRS = ["#1a1210", "#4a2a18", "#8a8a90", "#c9a227", "#b3195a"];
  const OUTFITS = ["#c8321f", "#2e6b9b", "#2f8f6a", "#7a4aa8", "#d08a1c", "#3a3f4a"];
  const STYLES = ["short", "long", "bun", "topknot"];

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
    bull: { id: "bull", name: "张铁牛", en: "Iron Bull Zhang", title: "A big man with a fragile ego", bar: "EGO", tone: "red", stage: "ring", dir: -1,
      look: { skin: "#c68a5a", hair: "#1a1210", hairStyle: "short", outfit: "#7a2a1c", trim: "#f2c14e", pants: "#2b2f3a", build: 1.42, beard: true },
      hint: "Hit him and he rages. Praise calms him (and puffs him up); a Taunt on a puffed-up Bull is devastating.",
      intro: ["我是铁牛！谁敢跟我打？", "I'm Iron Bull! Who dares fight me?"], win: ["呜呜…我不是最强的吗？", "Waaah... aren't I the strongest?"], lose: ["哈哈！回家练练吧！", "Hah! Go home and train!"],
      atk: ["看拳！", "Take this!"] },
    madam: { id: "madam", name: "柳如烟", en: "Madam Liu", title: "She can only be won over", bar: "HEART", tone: "pink", stage: "pavilion", dir: 1,
      look: { skin: "#f3cfae", hair: "#14101a", hairStyle: "bun", outfit: "#b3195a", trim: "#f2c14e", dress: true, build: .85, acc: "fan" },
      hint: "Violence and insults put her off. Charm her: give her the thing she is in the mood for (poem, dance or gift).",
      intro: ["哦？你想认识我吗？", "Oh? You want to get to know me?"], win: ["你赢了我的心。", "You've won my heart."], lose: ["无趣。再见。", "How dull. Goodbye."],
      atk: ["真无趣！", "How tiresome!"] },
    merchant: { id: "merchant", name: "钱老板", en: "Boss Qian", title: "Everything has a price", bar: "WALLET", tone: "gold", stage: "market", dir: -1,
      look: { skin: "#e2a877", hair: "#3a2a1a", hairStyle: "hat", outfit: "#c9a227", trim: "#7a2a1c", pants: "#3a2a1a", build: 1.18, stache: true, acc: "abacus" },
      hint: "Words don't move him, money does. A Gift (1 incense) empties his wallet; fire and ink make him pay for damages.",
      intro: ["想过关？先交钱！", "Want to pass? Pay up first!"], win: ["我的钱包…空了！", "My wallet... it's empty!"], lose: ["生意就是生意。", "Business is business."],
      atk: ["给我滚！", "Scram!"] },
    teacher: { id: "teacher", name: "王老师", en: "Teacher Wang", title: "Strict. Answer fast.", bar: "PATIENCE", tone: "blue", stage: "class", dir: -1, timer: 10,
      look: { skin: "#e8c19a", hair: "#8a8a90", hairStyle: "bald", outfit: "#2e4a6b", trim: "#efe6d2", pants: "#1f2733", build: .95, stache: false, glasses: true, acc: "ruler" },
      hint: "You only have 10 seconds per question. Quick answers hit harder, and he respects manners (Compliment) more than muscle.",
      intro: ["上课！坐好！", "Class begins! Sit up!"], win: ["很好…你毕业了。", "Very good... you graduate."], lose: ["下课！回去复习。", "Class dismissed! Go and review."],
      atk: ["不专心！", "Not paying attention!"] },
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
  };
  const owned = (id) => {
    const u = MOVES[id].unlock, a = Engine.state.adv;
    return !!(window.HF_DEMO || u.start || (u.level && Engine.state.level >= u.level) || (u.beat && (a.duels || {})[u.beat] > 0));
  };
  const hint = (id) => { const u = MOVES[id].unlock; return u.level ? `Reach level ${u.level}` : `Defeat ${BOSSES[u.beat].en}`; };
  const weaponSvg = (w) => ({
    sword: `<g transform="rotate(180)"><rect x="-3" y="-8" width="6" height="14" fill="#7a4a1c" stroke="${INK}" stroke-width="2"/><rect x="-9" y="-10" width="18" height="4" fill="#f2c14e" stroke="${INK}" stroke-width="2"/><path d="M-4 -10 L-3 -52 L0 -58 L3 -52 L4 -10Z" fill="#dfe6ee" stroke="${INK}" stroke-width="2"/></g>`,
    ruler: `<g transform="rotate(180)"><rect x="-4" y="-56" width="8" height="62" rx="2" fill="#d9b35c" stroke="${INK}" stroke-width="2"/><path d="M-4 -46h4M-4 -36h4M-4 -26h4M-4 -16h4" stroke="${INK}" stroke-width="1.6"/></g>`,
    fan: `<g transform="rotate(180)"><path d="M0 4 L-22 -34 A44 44 0 0 1 22 -34Z" fill="#ff7ebd" stroke="${INK}" stroke-width="2.4"/><path d="M0 4 L-11 -38 M0 4 L11 -38" stroke="${INK}" stroke-width="1.6"/></g>`,
  }[w] || "");
  return { svg, BOSSES, MOVES, owned, hint, weaponSvg, SKINS, HAIRS, OUTFITS, STYLES };
})();
