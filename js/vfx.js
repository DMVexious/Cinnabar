// Canvas VFX: ambient ink background + additive particle effects on an overlay canvas.
const Vfx = (() => {
  const bg = document.getElementById("bg"), bgx = bg.getContext("2d");
  const fx = document.getElementById("fx"), fxx = fx.getContext("2d");
  let W = 0, H = 0, DPR = 1;
  const parts = [];   // additive particles
  const rings = [];
  const texts = [];
  const vortices = new Set();
  let flashA = 0, flashC = "255,255,255";
  let watermarkPool = ["字", "炉"];

  function resize() {
    W = innerWidth; H = innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(2.4e6 / Math.max(1, W * H))));   // same pixel budget as the Journey canvas
    for (const c of [bg, fx]) { c.width = W * DPR; c.height = H * DPR; }
    bgx.setTransform(DPR, 0, 0, DPR, 0, 0); fxx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  addEventListener("resize", resize); resize();

  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}`; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- ambient background ----------
  const plumes = Array.from({ length: 7 }, (_, i) => ({
    x: Math.random(), y: Math.random(), r: rnd(0.25, 0.5), vx: rnd(-1, 1) * 0.00004, vy: rnd(-1, 1) * 0.00004,
    c: ["232,65,47", "143,155,255", "63,224,168", "242,193,78", "60,40,90", "120,30,30", "30,60,90"][i], a: rnd(0.05, 0.11),
  }));
  const motes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(0.4, 1.8), v: rnd(0.00002, 0.00012), p: Math.random() * 6 }));
  const marks = [];
  let energy = 0; // boosts background after big events

  function drawBg(t, dt) {
    bgx.globalCompositeOperation = "source-over";
    bgx.fillStyle = "#07080c"; bgx.fillRect(0, 0, W, H);
    bgx.globalCompositeOperation = "lighter";
    for (const p of plumes) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < -0.2 || p.x > 1.2) p.vx *= -1;
      if (p.y < -0.2 || p.y > 1.2) p.vy *= -1;
      const R = p.r * Math.max(W, H), x = p.x * W, y = p.y * H;
      const g = bgx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, `rgba(${p.c},${p.a * (1 + energy * 2)})`); g.addColorStop(1, `rgba(${p.c},0)`);
      bgx.fillStyle = g; bgx.fillRect(x - R, y - R, R * 2, R * 2);
    }
    // watermark glyphs from the player's own collection
    if (Math.random() < 0.004 && marks.length < 4) {
      marks.push({ ch: watermarkPool[Math.floor(Math.random() * watermarkPool.length)], x: rnd(0.1, 0.8), y: rnd(0.2, 0.8), s: rnd(160, 340), life: 0, max: rnd(9000, 15000) });
    }
    bgx.globalCompositeOperation = "source-over";
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i]; m.life += dt;
      const k = m.life / m.max, a = Math.sin(Math.PI * Math.min(1, k)) * 0.045;
      bgx.font = `${m.s}px "Ma Shan Zheng", KaiTi, serif`;
      bgx.fillStyle = `rgba(239,230,210,${a})`;
      bgx.fillText(m.ch, m.x * W, m.y * H - k * 30);
      if (k >= 1) marks.splice(i, 1);
    }
    bgx.globalCompositeOperation = "lighter";
    for (const m of motes) {
      m.y -= m.v * dt; m.x += Math.sin(t * 0.0003 + m.p) * 0.00005 * dt;
      if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      const a = 0.25 + 0.25 * Math.sin(t * 0.002 + m.p);
      bgx.fillStyle = `rgba(255,190,150,${a * (1 + energy)})`;
      bgx.beginPath(); bgx.arc(m.x * W, m.y * H, m.s, 0, 7); bgx.fill();
    }
    energy *= 0.985;
  }

  // ---------- particles ----------
  // Reduced motion: keep about 35% of particles, dampen flashes and pulses, skip long light rays.
  let reduced = false;
  const keepRate = () => (reduced ? 0.35 : 1);
  function spawn(p) {
    if (reduced && Math.random() > keepRate()) return;
    parts.push(Object.assign({ life: 0, max: 900, drag: 0.96, g: 0, size: 3, shrink: true, glow: true, rot: 0, vr: 0 }, p));
  }

  function burst(x, y, color, n = 40, speed = 7, size = 3.5) {
    const c = rgb(color);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = rnd(0.3, 1) * speed;
      spawn({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c, size: rnd(size * 0.4, size), max: rnd(500, 1100), g: 0.05 });
    }
    // bright core sparks
    for (let i = 0; i < n / 3; i++) {
      const a = Math.random() * Math.PI * 2, s = rnd(0.5, 1) * speed * 1.6;
      spawn({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c: "255,255,255", size: rnd(1, 2), max: rnd(250, 500), streak: true });
    }
  }
  function ink(x, y, color, n = 14) {
    const c = rgb(color);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = rnd(1, 4.5);
      spawn({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c, size: rnd(6, 16), max: rnd(700, 1300), drag: 0.9, blob: true, glow: false });
    }
  }
  function ring(x, y, color, maxR = 160, width = 6, dur = 600) { rings.push({ x, y, c: rgb(color), r: 0, maxR, w: width, life: 0, max: dur }); }
  function rays(x, y, color, dur = 1800) { if (reduced) return; rings.push({ x, y, c: rgb(color), rays: true, life: 0, max: dur, rot: Math.random() }); }
  function text(x, y, str, color = "#f2c14e", size = 20) { texts.push({ x, y, str, c: rgb(color), size, life: 0, max: 1300 }); }
  function smoke(x, y) {
    for (let i = 0; i < 26; i++) {
      spawn({ x: x + rnd(-20, 20), y: y + rnd(-10, 10), vx: rnd(-1.2, 1.2), vy: rnd(-2.4, -0.4), c: "120,120,130", size: rnd(10, 26), max: rnd(800, 1500), drag: 0.97, blob: true, glow: false, grow: true });
    }
    for (let i = 0; i < 10; i++) spawn({ x, y, vx: rnd(-3, 3), vy: rnd(-3, 1), c: "255,120,60", size: rnd(1, 2.5), max: rnd(300, 600), g: 0.12 });
  }
  function trail(x, y, color) {
    spawn({ x: x + rnd(-8, 8), y: y + rnd(-8, 8), vx: rnd(-0.4, 0.4), vy: rnd(-0.8, 0), c: rgb(color), size: rnd(1.5, 3.5), max: rnd(300, 600) });
  }
  function glyphRain(chars, n = 40) {
    for (let i = 0; i < n; i++) {
      spawn({ x: rnd(0, W), y: rnd(-200, -10), vx: rnd(-0.6, 0.6), vy: rnd(1.5, 4), c: ["242,193,78", "232,65,47", "239,230,210"][i % 3], size: rnd(16, 34), max: rnd(2200, 3400), drag: 1, glyph: chars[i % chars.length], rot: rnd(-1, 1), vr: rnd(-0.04, 0.04), shrink: false, glow: false });
    }
  }
  function flash(color = "#ffffff", a = 0.5) { flashC = rgb(color); flashA = reduced ? a * 0.35 : a; }
  function pulse(k = 1) { energy = Math.min(2, energy + k * (reduced ? 0.3 : 1)); }

  // Converging swirl while waiting for the forge
  function vortex(x, y, color) {
    const v = { x, y, c: rgb(color), t: 0, alive: true };
    vortices.add(v);
    return { stop() { v.alive = false; vortices.delete(v); }, move(nx, ny) { v.x = nx; v.y = ny; } };
  }

  // ---------- loop ----------
  let last = performance.now(), fxIdle = false;
  function frame(t) {
    const dt = Math.min(50, t - last); last = t;
    const k = dt / 16.67;
    // the ambient background is hidden under the Journey map and invisible (opacity 0) in the bright theme
    if (!window.World?.active && document.documentElement.dataset.theme !== "bright") drawBg(t, dt);
    // nothing on the effects layer: clear it once, then leave it alone
    const busy = parts.length || rings.length || texts.length || vortices.size || flashA > 0.01;
    if (!busy && fxIdle) { requestAnimationFrame(frame); return; }
    fxIdle = !busy;

    fxx.clearRect(0, 0, W, H);
    if (flashA > 0.01) { fxx.fillStyle = `rgba(${flashC},${flashA})`; fxx.fillRect(0, 0, W, H); flashA *= 0.86; }

    for (const v of vortices) {
      v.t += dt;
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2, r = rnd(90, 170);
        spawn({ x: v.x + Math.cos(a) * r, y: v.y + Math.sin(a) * r, vx: 0, vy: 0, c: v.c, size: rnd(1.5, 3.2), max: 700, orbit: v, ang: a, rad: r });
      }
      fxx.globalCompositeOperation = "lighter";
      const R = 70 + Math.sin(v.t * 0.01) * 10;
      const g = fxx.createRadialGradient(v.x, v.y, 0, v.x, v.y, R);
      g.addColorStop(0, `rgba(${v.c},0.35)`); g.addColorStop(1, `rgba(${v.c},0)`);
      fxx.fillStyle = g; fxx.fillRect(v.x - R, v.y - R, R * 2, R * 2);
    }

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      const L = p.life / p.max;
      if (L >= 1) { parts.splice(i, 1); continue; }
      if (p.orbit) {
        p.ang += 0.09 * k; p.rad *= Math.pow(0.955, k);
        p.x = p.orbit.x + Math.cos(p.ang) * p.rad; p.y = p.orbit.y + Math.sin(p.ang) * p.rad;
      } else {
        p.vx *= Math.pow(p.drag, k); p.vy = p.vy * Math.pow(p.drag, k) + p.g * k;
        p.x += p.vx * k; p.y += p.vy * k; p.rot += p.vr * k;
      }
      const a = p.glyph ? Math.min(1, (1 - L) * 2) * 0.9 : (1 - L);
      let s = p.shrink ? p.size * (1 - L * 0.7) : p.size;
      if (p.grow) s = p.size * (0.6 + L);
      fxx.globalCompositeOperation = p.glow ? "lighter" : "source-over";
      if (p.glyph) {
        fxx.save(); fxx.translate(p.x, p.y); fxx.rotate(p.rot);
        fxx.font = `${s}px "Ma Shan Zheng", KaiTi, serif`; fxx.fillStyle = `rgba(${p.c},${a})`;
        fxx.fillText(p.glyph, -s / 2, s / 2); fxx.restore();
      } else if (p.blob) {
        fxx.fillStyle = `rgba(${p.c},${a * 0.45})`;
        fxx.beginPath(); fxx.arc(p.x, p.y, s, 0, 7); fxx.fill();
      } else if (p.streak) {
        fxx.strokeStyle = `rgba(${p.c},${a})`; fxx.lineWidth = s;
        fxx.beginPath(); fxx.moveTo(p.x, p.y); fxx.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); fxx.stroke();
      } else {
        fxx.fillStyle = `rgba(${p.c},${a})`;
        fxx.beginPath(); fxx.arc(p.x, p.y, s, 0, 7); fxx.fill();
        if (s > 2) { fxx.fillStyle = `rgba(${p.c},${a * 0.15})`; fxx.beginPath(); fxx.arc(p.x, p.y, s * 3, 0, 7); fxx.fill(); }
      }
    }

    fxx.globalCompositeOperation = "lighter";
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.life += dt; const L = r.life / r.max;
      if (L >= 1) { rings.splice(i, 1); continue; }
      if (r.rays) {
        fxx.save(); fxx.translate(r.x, r.y); fxx.rotate(r.rot + L * 0.6);
        const a = Math.sin(Math.PI * L) * 0.35;
        for (let j = 0; j < 14; j++) {
          fxx.rotate(Math.PI * 2 / 14);
          const g = fxx.createLinearGradient(0, 0, 0, -Math.max(W, H) * 0.6);
          g.addColorStop(0, `rgba(${r.c},${a})`); g.addColorStop(1, `rgba(${r.c},0)`);
          fxx.fillStyle = g; fxx.beginPath(); fxx.moveTo(-6, 0); fxx.lineTo(-40, -Math.max(W, H) * 0.6); fxx.lineTo(40, -Math.max(W, H) * 0.6); fxx.lineTo(6, 0); fxx.fill();
        }
        fxx.restore();
      } else {
        const e = 1 - Math.pow(1 - L, 3);
        fxx.strokeStyle = `rgba(${r.c},${1 - L})`; fxx.lineWidth = r.w * (1 - L) + 0.5;
        fxx.beginPath(); fxx.arc(r.x, r.y, e * r.maxR, 0, 7); fxx.stroke();
      }
    }

    fxx.globalCompositeOperation = "source-over";
    for (let i = texts.length - 1; i >= 0; i--) {
      const tx = texts[i]; tx.life += dt; const L = tx.life / tx.max;
      if (L >= 1) { texts.splice(i, 1); continue; }
      const y = tx.y - 60 * (1 - Math.pow(1 - L, 2));
      const sc = L < 0.15 ? 0.6 + L / 0.15 * 0.6 : 1.2 - Math.min(0.2, (L - 0.15));
      fxx.save(); fxx.translate(tx.x, y); fxx.scale(sc, sc);
      fxx.font = `700 ${tx.size}px "Space Grotesk", sans-serif`; fxx.textAlign = "center";
      fxx.shadowColor = `rgba(${tx.c},0.9)`; fxx.shadowBlur = 14;
      fxx.fillStyle = `rgba(${tx.c},${1 - Math.max(0, L - 0.6) / 0.4})`;
      fxx.fillText(tx.str, 0, 0); fxx.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    burst, ink, ring, rays, text, smoke, trail, glyphRain, flash, pulse, vortex,
    setWatermarks(list) { if (list.length) watermarkPool = list; },
    setReduced(on) { reduced = !!on; },
  };
})();
