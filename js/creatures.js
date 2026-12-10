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
  function stonebeast() {
    const stone = "#8b909a", dark = "#5b606c", light = "#adb3be", moss = "#5f8a5c";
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
      <text class="cr-weak" x="186" y="140" font-size="30" text-anchor="middle" fill="#7dffc4" style="font-family:var(--hz),serif;font-weight:900;filter:drop-shadow(0 0 6px #7dffc4)">石</text>
      <g class="cr-head" style="transform-origin:240px 110px">${mane}
        <ellipse cx="244" cy="108" rx="34" ry="30" fill="${stone}" ${st}/>
        <path d="M252 120 C268 112 296 114 298 128 C298 142 276 146 256 140Z" fill="${light}" ${st}/>
        <path d="M268 140 l5 12 l5 -12 M284 138 l4 11 l4 -11" fill="#f4f1e8" ${st} stroke-width="2.4"/>
        <ellipse cx="294" cy="124" rx="5" ry="4" fill="${INK}"/>
        <path d="M226 78 l-4 -20 l14 12 M254 74 l6 -20 l8 16" fill="${dark}" ${st}/>
        <circle cx="258" cy="100" r="6" fill="#7dffc4"/><circle cx="259" cy="100" r="2.4" fill="${INK}"/>${moods(258, 100, "eye")}
      </g></svg>`;
  }

  // ---- Fire Dragon 火龙: a long eastern dragon, coiled; the jaw opens for the breath ----
  function firedragon() {
    const red = "#e2452a", dark = "#7a1d12", gold = "#f2c14e", flame = "#ff8a2b";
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

  const ART = { stonebeast, firedragon, scribe };
  return { svg: (id) => (ART[id] || ART.stonebeast)(), ids: Object.keys(ART) };
})();
