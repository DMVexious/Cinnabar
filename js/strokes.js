// Brush-stroke animation using Make Me a Hanzi stroke outlines + medians (lazy-loaded per character).
const Strokes = (() => {
  const cache = new Map();
  const NS = "http://www.w3.org/2000/svg";
  let uid = 0;

  async function load(ch) {
    if (cache.has(ch)) return cache.get(ch);
    const p = fetch(`data/strokes/${ch.codePointAt(0).toString(16)}.json`)
      .then(r => (r.ok ? r.json() : null)).catch(() => null);
    cache.set(ch, p);
    return p;
  }

  function el(tag, attrs) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }

  // Draw one character. Returns a promise resolving when the animation finishes.
  async function draw(container, ch, { speed = 1, color = "#efe6d2", delay = 0 } = {}) {
    const data = await load(ch);
    if (!data) {
      const span = document.createElement("div");
      span.className = "fallback"; span.textContent = ch;
      span.style.opacity = 0; span.style.transition = "opacity .5s, filter .5s"; span.style.filter = "blur(8px)";
      container.appendChild(span);
      await new Promise(r => setTimeout(r, 30 + delay));
      span.style.opacity = 1; span.style.filter = "none";
      return new Promise(r => setTimeout(r, 400));
    }
    const svg = el("svg", { viewBox: "0 0 1024 1024", class: "stroke-svg" });
    const g = el("g", { transform: "scale(1,-1) translate(0,-900)" });
    svg.appendChild(g);
    const defs = el("defs", {}); svg.appendChild(defs);
    container.appendChild(svg);
    data.s.forEach(d => g.appendChild(el("path", { d, class: "bg" })));
    const anims = [];
    data.s.forEach((d, i) => {
      const id = `sc${uid++}`;
      const cp = el("clipPath", { id }); cp.appendChild(el("path", { d })); defs.appendChild(cp);
      const med = data.m[i];
      const pd = "M" + med.map(p => p.join(" ")).join(" L");
      let len = 0; for (let j = 1; j < med.length; j++) len += Math.hypot(med[j][0] - med[j - 1][0], med[j][1] - med[j - 1][1]);
      const path = el("path", { d: pd, class: "ink", "clip-path": `url(#${id})`, "stroke-width": 140, stroke: color });
      path.style.strokeDasharray = `${len + 140} ${len + 140}`;
      path.style.strokeDashoffset = len + 140;
      g.appendChild(path);
      anims.push({ path, len: len + 140 });
    });
    await new Promise(r => setTimeout(r, delay));
    for (const a of anims) {
      const dur = Math.max(120, a.len * 0.55) / speed;
      a.path.style.transition = `stroke-dashoffset ${dur}ms cubic-bezier(.4,0,.3,1)`;
      requestAnimationFrame(() => { a.path.style.strokeDashoffset = 0; });
      await new Promise(r => setTimeout(r, dur * 0.85));
      if (typeof Sfx !== "undefined" && Sfx.ready && speed < 3) Sfx.hover();
    }
  }

  async function drawWord(container, word, opts = {}) {
    container.innerHTML = "";
    for (const ch of word) await draw(container, ch, opts);
  }

  return { load, draw, drawWord };
})();
