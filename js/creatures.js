// Creatures for the story duels and cutscenes: inline SVG in the same ink-outline, flat-colour style as Fighters.svg, facing right
// (the duel flips the foe with CSS). Parts carry classes so the duel can animate them (.cr-head, .cr-jaw, .cr-tail, .cr-plate, .cr-brush).
// Creatures.svg(id) -> an <svg> string. A generated image can replace one later: set Fighters.BOSSES[id].img and the duel uses it instead.
window.Creatures = (() => {
  const INK = "#1a1210";
  const st = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const moods = (cx, cy, kind) => kind === "eye"
    ? `<g class="br br-n" stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M${cx - 9} ${cy - 10}h14"/></g>
       <g class="br br-a" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"><path d="M${cx - 10} ${cy - 15}l16 7"/></g>
       <g class="br br-h" stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M${cx - 10} ${cy - 8}l16 -6"/></g>` : "";

  // ---- Stone Beast 石兽: a carved guardian lion. Armour plates chip off (data-armor), a glowing glyph shows on the chest when its weak point is exposed ----
  function stonebeast(p = {}) {
    const stone = p.stone || "#8b909a", dark = p.dark || "#5b606c", light = p.light || "#adb3be", moss = p.moss || "#5f8a5c", eye = p.eye || "#7dffc4", glow = p.glow || "#7dffc4";
    const plate = (x, y, p) => `<g class="cr-plate" data-p="${p}" transform="translate(${x} ${y})"><path d="M-22 0 L-11 -17 H11 L22 0 L11 17 H-11Z" fill="${light}" ${st}/><path d="M-9 -4 H9 M-5 5 H5" stroke="${dark}" stroke-width="2" fill="none"/></g>`;
    const mane = Array.from({ length: 9 }, (_, k) => { const a = k * .7 - 1.2; return `<circle cx="${236 + Math.cos(a) * 38}" cy="${102 + Math.sin(a) * 40}" r="17" fill="${dark}" ${st}/>`; }).join("");
    return `<svg class="fg cr" viewBox="0 0 300 210" data-mood="n" data-armor="3" aria-hidden="true">
      <ellipse cx="150" cy="196" rx="120" ry="9" fill="rgba(0,0,0,.28)"/>
      <path class="cr-tail" d="M44 126 C14 118 6 92 22 78 C28 92 40 96 52 98Z" fill="${stone}" ${st}/><circle cx="22" cy="78" r="12" fill="${dark}" ${st}/>
      <g class="cr-legs">${[[52, 0], [92, 3], [152, 0], [190, 3]].map(([x, o]) => `<rect x="${x}" y="130" width="34" height="${62 - o}" rx="11" fill="${o ? dark : stone}" ${st}/><path d="M${x + 6} ${186 - o} h22" stroke="${INK}" stroke-width="3"/>`).join("")}</g>
      <path class="cr-body" d="M40 128 C40 78 100 68 150 72 C202 76 224 96 224 130 C224 154 212 164 192 164 H62 C48 164 40 148 40 128Z" fill="${stone}" ${st}/>
      <path d="M60 150 q14 -6 22 4 M170 90 q-10 14 4 26 M96 100 q8 8 2 18" fill="none" stroke="${dark}" stroke-width="2.4"/>
      <path d="M58 138 q8 -10 18 -2 q-4 10 -18 2Z M196 146 q8 -8 16 0 q-8 8 -16 0Z" fill="${moss}" opacity=".8"/>
      ${plate(98, 80, 1)}${plate(140, 72, 2)}${plate(184, 82, 3)}
      <text class="cr-weak" x="186" y="140" font-size="30" text-anchor="middle" fill="${glow}" style="font-family:var(--hz),serif;font-weight:900;filter:drop-shadow(0 0 6px ${glow})">${p.glyph || "石"}</text>
      <g class="cr-head" style="transform-origin:240px 110px">${mane}
        <ellipse cx="244" cy="108" rx="34" ry="30" fill="${stone}" ${st}/>
        <path d="M252 120 C268 112 296 114 298 128 C298 142 276 146 256 140Z" fill="${light}" ${st}/>
        <path d="M268 140 l5 12 l5 -12 M284 138 l4 11 l4 -11" fill="#f4f1e8" ${st} stroke-width="2.4"/>
        <ellipse cx="294" cy="124" rx="5" ry="4" fill="${INK}"/>
        <path d="M226 78 l-4 -20 l14 12 M254 74 l6 -20 l8 16" fill="${dark}" ${st}/>
        <circle cx="258" cy="100" r="6" fill="${eye}"/><circle cx="259" cy="100" r="2.4" fill="${INK}"/>${moods(258, 100, "eye")}
      </g></svg>`;
  }

  // ---- Fire Dragon 火龙: a long eastern dragon, coiled; the jaw opens for the breath ----
  function firedragon(p = {}) {
    const red = p.red || "#e2452a", dark = p.dark || "#7a1d12", gold = p.gold || "#f2c14e", flame = p.flame || "#ff8a2b";
    const spine = "M24 178 C66 212 114 150 152 164 C198 180 178 116 214 110 C226 108 232 100 236 90";
    const scales = Array.from({ length: 12 }, (_, k) => { const t = k / 11; return `<circle cx="${30 + t * 190 + (k % 2) * 3}" cy="${174 - Math.sin(t * 5) * 20 - t * 62}" r="4" fill="${dark}" opacity=".55"/>`; }).join("");
    const mane = `<path d="M206 74 C190 58 196 40 210 36 C206 50 214 56 222 56 C216 44 226 30 238 30 C232 44 238 52 246 54 C246 44 258 38 266 40 C258 52 262 60 268 64 C250 64 226 70 206 74Z" fill="${flame}" ${st}/>`;
    return `<svg class="fg cr" viewBox="0 0 300 210" data-mood="n" aria-hidden="true">
      <ellipse cx="140" cy="198" rx="124" ry="8" fill="rgba(0,0,0,.28)"/>
      <path class="cr-body" d="${spine}" fill="none" stroke="${INK}" stroke-width="40" stroke-linecap="round"/>
      <path d="${spine}" fill="none" stroke="${red}" stroke-width="33" stroke-linecap="round"/>
      <path d="${spine}" fill="none" stroke="${gold}" stroke-width="8" stroke-linecap="round" opacity=".92" transform="translate(0 7)"/>
      ${scales}
      <g class="cr-claws"><path d="M112 176 l-6 18 M122 176 l0 20 M132 176 l6 18" stroke="${INK}" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M186 124 l8 14 M194 120 l12 10" stroke="${INK}" stroke-width="4" stroke-linecap="round" fill="none"/></g>
      <g class="cr-head" style="transform-origin:226px 92px">${mane}
        <path d="M206 60 C196 40 214 26 226 24 C220 38 226 46 228 56Z" fill="${gold}" ${st}/>
        <path d="M212 70 C222 52 262 50 292 66 L298 80 C270 80 240 84 220 94 C206 90 204 80 212 70Z" fill="${red}" ${st}/>
        <path d="M272 58 q10 -4 12 4 M264 62 q6 -2 8 2" stroke="${INK}" stroke-width="2.4" fill="none"/>
        <g class="cr-jaw" style="transform-origin:224px 94px"><path d="M222 92 C246 96 276 92 292 84 L290 96 C266 110 238 108 224 102Z" fill="${dark}" ${st}/><path d="M250 98 l3 -9 l3 9 M270 94 l3 -8 l3 8" fill="#f4f1e8" ${st} stroke-width="2"/></g>
        <path d="M262 66 C282 60 300 50 296 34 M258 70 C280 76 298 70 300 58" fill="none" stroke="${gold}" stroke-width="3.4" stroke-linecap="round"/>
        <circle cx="246" cy="70" r="7" fill="#ffe16a" ${st} stroke-width="2.6"/><ellipse cx="247" cy="70" rx="2.2" ry="5" fill="${INK}"/>${moods(246, 70, "eye")}
        <circle cx="284" cy="66" r="2.4" fill="${INK}"/>
      </g></svg>`;
  }

  // ---- Blank Scribe 墨无: a tall robed figure with a blank white mask, a huge brush, and holes in its robe where characters used to be ----
  function scribe() {
    const robe = "#15171e", ink = "#2a2d3a", paper = "#f4f1e8";
    const holes = [[56, 124, 14], [84, 150, 11], [64, 176, 9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${paper}" opacity=".92"/>`).join("");
    return `<svg class="fg cr" viewBox="0 0 140 220" data-mood="n" aria-hidden="true">
      <ellipse class="cr-shadow" cx="70" cy="212" rx="40" ry="6" fill="rgba(0,0,0,.3)"/>
      <g class="cr-float">
        <g class="cr-brush" style="transform-origin:112px 120px"><rect x="108" y="40" width="7" height="150" rx="3" fill="#6b4a2a" ${st}/><path d="M104 190 C104 176 120 176 120 190 C122 206 112 218 112 218 C112 218 102 206 104 190Z" fill="${robe}" ${st}/><circle cx="112" cy="222" r="3" fill="${robe}"/></g>
        <path d="M44 84 C26 140 20 190 34 214 L42 202 L52 216 L62 204 L72 218 L84 204 L94 216 L104 204 C118 190 112 140 96 84Z" fill="${robe}" ${st}/>
        ${holes}
        <path d="M44 92 C22 110 16 150 30 166 C40 150 46 120 56 100Z" fill="${ink}" ${st} class="fg-arm b"/>
        <path d="M94 96 C112 104 118 126 108 150 C98 140 92 120 88 104Z" fill="${ink}" ${st} class="fg-arm f"/>
        <g class="cr-head" style="transform-origin:70px 80px">
          <path d="M40 62 C36 22 104 22 100 62 C96 76 84 84 70 84 C56 84 44 76 40 62Z" fill="${robe}" ${st}/>
          <ellipse cx="72" cy="58" rx="22" ry="27" fill="${paper}" ${st}/>
          <path class="mo mo-n" d="M62 72h20" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
          <path class="mo mo-a" d="M60 74 l6 -5 l6 5 l6 -5 l6 5" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
          <path class="mo mo-h" d="M72 68 v10" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
          <path class="mo mo-s" d="M62 70 q10 8 20 0" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
          <path d="M80 62 q2 14 0 24" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".85"/>
          <circle cx="80" cy="88" r="3.4" fill="${INK}"/>
          <g class="br br-n" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"><path d="M60 52h9M78 52h9"/></g>
          <g class="br br-a" stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M59 49l11 4M88 49l-11 4"/></g>
          <g class="br br-h" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"><path d="M60 54l10 -3M87 54l-10 -3"/></g>
        </g>
      </g></svg>`;
  }

  // palette variants: same bodies, new creatures (each has its own rules in Fighters.BOSSES)
  const cloudlion = () => stonebeast({ stone: "#d9cfae", dark: "#a39466", light: "#f1e9cc", moss: "#e0c36a", eye: "#ffd35a", glow: "#ffd35a", glyph: "云" });
  const frostbeast = () => stonebeast({ stone: "#a9d4ec", dark: "#5b8fb8", light: "#e4f4ff", moss: "#cfeaff", eye: "#9ad8ff", glow: "#bfe8ff", glyph: "霜" });
  const riverdragon = () => firedragon({ red: "#2f7fc0", dark: "#173f6b", gold: "#bfe8ff", flame: "#58b8e8" });
  // ---- Night Fox Thief 夜狐: a masked fox spirit with a loot sack; person-sized so it fits the same stage spot ----
  function fox() {
    const fur = "#e8802a", dark = "#8a3d12", cream = "#fbeed2", mask = "#1a1a24";
    return `<svg class="fg cr" viewBox="0 0 140 220" data-mood="n" aria-hidden="true">
      <ellipse cx="70" cy="212" rx="38" ry="6" fill="rgba(0,0,0,.3)"/>
      <path class="cr-tail" d="M40 150 C6 150 -6 110 14 92 C24 108 36 112 50 112Z" fill="${fur}" ${st}/><path d="M14 92 C4 104 6 118 16 128 C20 114 18 102 14 92Z" fill="${cream}" ${st}/>
      <g class="cr-body"><rect x="44" y="84" width="52" height="70" rx="16" fill="${fur}" ${st}/><path d="M56 96 q14 22 28 0 v40 q-14 10 -28 0Z" fill="${cream}" ${st}/>
        <rect x="96" y="92" width="26" height="40" rx="10" fill="#6b4a2a" ${st} transform="rotate(14 108 112)"/><path d="M100 96 l16 -6" stroke="${INK}" stroke-width="3"/></g>
      <rect x="48" y="146" width="18" height="58" rx="8" fill="${dark}" ${st}/><rect x="74" y="146" width="18" height="58" rx="8" fill="${dark}" ${st}/>
      <path d="M44 100 C30 112 30 140 40 146 L48 130Z" fill="${fur}" ${st} class="fg-arm b"/><path d="M96 100 C110 112 110 140 100 146 L92 130Z" fill="${fur}" ${st} class="fg-arm f"/>
      <g class="cr-head" style="transform-origin:70px 80px"><path d="M40 52 L44 18 L62 40Z M100 52 L96 18 L78 40Z" fill="${fur}" ${st}/><path d="M46 44 L47 28 L56 40Z M94 44 L93 28 L84 40Z" fill="${mask}"/>
        <path d="M40 54 C40 30 100 30 100 54 C102 72 86 84 70 84 C54 84 38 72 40 54Z" fill="${fur}" ${st}/>
        <path d="M44 56 C54 74 86 74 96 56 C86 84 54 84 44 56Z" fill="${cream}"/>
        <path d="M44 52 H96 V62 H44Z" fill="${mask}" ${st}/><circle cx="58" cy="57" r="4" fill="#ffe16a"/><circle cx="82" cy="57" r="4" fill="#ffe16a"/><circle cx="59" cy="57" r="1.8" fill="${INK}"/><circle cx="83" cy="57" r="1.8" fill="${INK}"/>
        <ellipse cx="70" cy="70" rx="5" ry="3.6" fill="${INK}"/>
        <path class="mo mo-n" d="M62 76q8 4 16 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path class="mo mo-s" d="M60 74q10 10 20 0" fill="#fff" stroke="${INK}" stroke-width="2.6"/><path class="mo mo-a" d="M62 79q8 -6 16 0" stroke="${INK}" stroke-width="2.8" fill="none"/><ellipse class="mo mo-h" cx="70" cy="77" rx="4" ry="5" fill="${INK}"/>
        <g class="br br-n" stroke="${INK}" stroke-width="2.6"><path d="M52 48h12M76 48h12"/></g><g class="br br-a" stroke="${INK}" stroke-width="3"><path d="M52 46l12 4M88 46l-12 4"/></g><g class="br br-h" stroke="${INK}" stroke-width="2.6"><path d="M52 50l12 -3M88 50l-12 -3"/></g>
      </g></svg>`;
  }

  // generated art: img/boss/<id>.webp (a cut-out sprite facing right). It is used once it has loaded; the SVG above is the fallback.
  const have = new Set();
  const ART0 = () => Object.keys(ART);
  const html = (id) => have.has(id) ? `<div class="cr cr-img-wrap" data-armor="3" data-weak="0"><img class="cr-img" alt="" src="img/boss/${id}.webp"><i class="cr-weak-img">!</i></div>` : (ART[id] || ART.stonebeast)();
  setTimeout(() => ART0().forEach(id => { const im = new Image(); im.onload = () => have.add(id); im.src = `img/boss/${id}.webp`; }), 0);

  const ART = { stonebeast, firedragon, scribe, cloudlion, frostbeast, riverdragon, fox };
  return { svg: (id) => (ART[id] || ART.stonebeast)(), html, ids: Object.keys(ART), has: (id) => have.has(id) };
})();
