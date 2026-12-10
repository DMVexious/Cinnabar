// Zero-asset Web Audio sound design: guqin-like plucks (Karplus-Strong), gongs, booms, ambience.
const Sfx = (() => {
  let ctx, master, sfxBus, musicBus, reverb, comp;
  let sfxVol = 0.8, musicVol = 0.35, muted = false, musicOff = false, ducked = false;
  const musicGain = () => (musicOff ? 0 : musicVol * 0.5 * (ducked ? 0.02 : 1));
  const applyMusic = () => { if (musicBus) musicBus.gain.setTargetAtTime(musicGain(), now(), 0.1); if (sfxBus) sfxBus.gain.setTargetAtTime(sfxVol * (ducked ? 0.25 : 1), now(), 0.1); };
  let musicNodes = null;
  const PENTA = [0, 2, 4, 7, 9];            // C D E G A
  const noteHz = (deg, oct = 0, base = 220) => {
    const o = Math.floor(deg / 5) + oct, d = ((deg % 5) + 5) % 5;
    return base * Math.pow(2, o + PENTA[d] / 12);
  };

  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
    master.connect(comp).connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = musicGain(); musicBus.connect(master);
    // generated hall reverb
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    reverb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.32;
    reverb.connect(wet).connect(master);
    startMusic();
  }
  const now = () => ctx.currentTime;
  const out = (node, rev = 0.5) => {
    node.connect(sfxBus);
    if (rev) { const g = ctx.createGain(); g.gain.value = rev; node.connect(g).connect(reverb); }
  };

  // ---- Karplus-Strong pluck: the "guqin" voice ----
  const pluckCache = new Map();
  function pluckBuffer(freq, decay = 0.996, bright = 0.5) {
    const key = `${freq.toFixed(1)}|${decay}|${bright}`;
    if (pluckCache.has(key)) return pluckCache.get(key);
    const sr = ctx.sampleRate, dur = 2.6, n = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    const period = Math.max(2, Math.round(sr / freq));
    const ring = new Float32Array(period);
    for (let i = 0; i < period; i++) ring[i] = (Math.random() * 2 - 1);
    let idx = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      const cur = ring[idx];
      const nextIdx = (idx + 1) % period;
      const avg = (cur * (0.5 + bright * 0.5) + ring[nextIdx] * (0.5 - bright * 0.5));
      ring[idx] = avg * decay;
      d[i] = cur * 0.6 + prev * 0.4; prev = cur;
      idx = nextIdx;
    }
    pluckCache.set(key, buf);
    return buf;
  }
  function pluck(freq, t = 0, vol = 0.5, rev = 0.6, decay = 0.996) {
    if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = pluckBuffer(freq, decay);
    const g = ctx.createGain(); g.gain.value = vol;
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 3800;
    src.connect(f).connect(g); out(g, rev);
    src.start(now() + t);
  }

  function tone(type, f0, f1, dur, vol, t = 0, rev = 0.3) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, now() + t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), now() + t + dur);
    g.gain.setValueAtTime(0.0001, now() + t);
    g.gain.exponentialRampToValueAtTime(vol, now() + t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now() + t + dur);
    o.connect(g); out(g, rev); o.start(now() + t); o.stop(now() + t + dur + 0.05);
  }

  let noiseBuf;
  function noise(dur, vol, ftype, f0, f1, t = 0, q = 1, rev = 0.3) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, now() + t); f.frequency.exponentialRampToValueAtTime(f1, now() + t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now() + t); g.gain.exponentialRampToValueAtTime(vol, now() + t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now() + t + dur);
    s.connect(f).connect(g); out(g, rev); s.start(now() + t); s.stop(now() + t + dur + 0.05);
  }

  // Inharmonic gong / bell
  function gong(base = 110, vol = 0.35, dur = 4, t = 0) {
    [1, 1.47, 2.09, 2.56, 3.39, 4.17].forEach((r, i) => tone("sine", base * r * 1.01, base * r * 0.985, dur / (1 + i * 0.35), vol / (1 + i * 0.9), t, 0.8));
    noise(0.08, vol * 0.5, "bandpass", 1800, 600, t, 1.2);
  }
  function bell(freq, vol = 0.18, t = 0) {
    // simple FM bell
    const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.frequency.value = freq; mod.frequency.value = freq * 3.5;
    mg.gain.setValueAtTime(freq * 2.2, now() + t); mg.gain.exponentialRampToValueAtTime(1, now() + t + 1.6);
    g.gain.setValueAtTime(0.0001, now() + t); g.gain.exponentialRampToValueAtTime(vol, now() + t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, now() + t + 2.2);
    mod.connect(mg).connect(car.frequency); car.connect(g); out(g, 0.9);
    car.start(now() + t); mod.start(now() + t); car.stop(now() + t + 2.3); mod.stop(now() + t + 2.3);
  }

  // ---- charge loop while the forge thinks ----
  let charge = null;
  function chargeStart() {
    if (!ctx || charge) return;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator();
    const lg = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o1.type = "sawtooth"; o2.type = "sawtooth"; o1.frequency.value = 55; o2.frequency.value = 55.6;
    o1.frequency.linearRampToValueAtTime(110, now() + 8); o2.frequency.linearRampToValueAtTime(111.5, now() + 8);
    f.type = "lowpass"; f.Q.value = 8; f.frequency.setValueAtTime(200, now()); f.frequency.exponentialRampToValueAtTime(2400, now() + 8);
    lfo.frequency.value = 6; lg.gain.value = 120; lfo.connect(lg).connect(f.frequency);
    g.gain.setValueAtTime(0.0001, now()); g.gain.exponentialRampToValueAtTime(0.09, now() + 0.3);
    o1.connect(f); o2.connect(f); f.connect(g); out(g, 0.4);
    o1.start(); o2.start(); lfo.start();
    // little ticking plucks
    let step = 0;
    const tick = setInterval(() => { pluck(noteHz(step % 10, 1), 0, 0.08, 0.5, 0.99); step += 2; }, 260);
    charge = { stop: () => {
      clearInterval(tick);
      g.gain.cancelScheduledValues(now()); g.gain.setValueAtTime(g.gain.value, now()); g.gain.exponentialRampToValueAtTime(0.0001, now() + 0.15);
      [o1, o2, lfo].forEach(o => o.stop(now() + 0.2));
    } };
  }
  function chargeStop() { if (charge) { charge.stop(); charge = null; } }

  // ---- ambient music: slow pentatonic plucks over a drone ----
  function startMusic() {
    if (musicNodes) return;
    const d1 = ctx.createOscillator(), d2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    d1.type = "sine"; d2.type = "triangle"; d1.frequency.value = 55; d2.frequency.value = 82.6;
    f.type = "lowpass"; f.frequency.value = 400; g.gain.value = 0.05;
    d1.connect(f); d2.connect(f); f.connect(g).connect(musicBus);
    d1.start(); d2.start();
    const melody = () => {
      if (!musicNodes) return;
      const deg = [0, 2, 3, 4, 5, 7, 9][Math.floor(Math.random() * 7)];
      const src = ctx.createBufferSource(); src.buffer = pluckBuffer(noteHz(deg, 0, 220), 0.997);
      const pg = ctx.createGain(); pg.gain.value = 0.22;
      src.connect(pg); pg.connect(musicBus); const rg = ctx.createGain(); rg.gain.value = 0.7; pg.connect(rg).connect(reverb);
      src.start();
      musicNodes.timer = setTimeout(melody, 1400 + Math.random() * 3200);
    };
    musicNodes = { d1, d2, timer: setTimeout(melody, 2000) };
  }

  // ---- public sound palette ----
  const api = {
    init,
    get ready() { return !!ctx; },
    setSfx(v) { sfxVol = v; if (sfxBus) sfxBus.gain.value = v; },
    setMusic(v) { musicVol = v; applyMusic(); },
    duck(on) { ducked = !!on; applyMusic(); },   // quiet music while a question needs listening
    toggleMusic() { musicOff = !musicOff; applyMusic(); return musicOff; },
    toggleMute() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : 1, now(), 0.05); return muted; },
    get muted() { return muted; },

    hover() { if (ctx) tone("sine", 1800, 1600, 0.04, 0.015, 0, 0); },
    pickup(i = 0) { if (!ctx) return; pluck(noteHz(5 + (i % 5), 0), 0, 0.22, 0.3, 0.99); noise(0.08, 0.05, "highpass", 3000, 6000, 0, 1, 0); },
    drop() { if (ctx) { tone("sine", 180, 90, 0.12, 0.12, 0, 0.1); noise(0.05, 0.05, "lowpass", 900, 300, 0, 1, 0); } },
    spawn() { if (ctx) { pluck(noteHz(7, 0), 0, 0.18, 0.4, 0.99); } },
    hoverTarget() { if (ctx) tone("triangle", 660, 990, 0.08, 0.05, 0, 0.2); },
    chargeStart, chargeStop,

    fuse(combo = 1, tier = 0) {
      if (!ctx) return;
      tone("sine", 120, 38, 0.6, 0.5, 0, 0.2);                     // boom
      noise(0.35, 0.25, "lowpass", 4000, 200, 0, 0.8, 0.5);         // whoosh
      const root = Math.min(combo - 1, 6);
      [0, 2, 4].forEach((d, i) => pluck(noteHz(root + d, 0), i * 0.07, 0.45, 0.7));
      if (tier >= 2) [0, 4, 7].forEach((d, i) => bell(noteHz(root + d, 2), 0.1, 0.15 + i * 0.09));
    },
    discover(combo = 1, tier = 0) {
      if (!ctx) return;
      const root = Math.min(combo - 1, 8);
      [0, 1, 2, 3, 5].forEach((d, i) => pluck(noteHz(root + d, 1), 0.05 + i * 0.06, 0.32, 0.8, 0.997));
      bell(noteHz(root + 5, 2), 0.12, 0.38);
      if (tier >= 3) gong(tier >= 4 ? 82 : 110, tier >= 4 ? 0.45 : 0.3, 4.5, 0.05);
      if (tier >= 4) [0, 2, 4, 5, 7, 9, 10].forEach((d, i) => bell(noteHz(d, 3), 0.06, 0.5 + i * 0.08));
    },
    known() { if (ctx) { pluck(noteHz(4, 0), 0, 0.25, 0.5); pluck(noteHz(2, 0), 0.08, 0.2, 0.5); } },
    fizzle() {
      if (!ctx) return;
      noise(0.7, 0.22, "lowpass", 1500, 80, 0, 2, 0.4);
      tone("sawtooth", 160, 50, 0.45, 0.08, 0, 0.2);
      tone("sine", 70, 40, 0.3, 0.3, 0.02, 0);
    },
    split() {
      if (!ctx) return;
      noise(0.12, 0.3, "highpass", 2500, 7000, 0, 1, 0.3);
      tone("square", 900, 200, 0.12, 0.05, 0, 0.1);
      pluck(noteHz(7, 0), 0.05, 0.3, 0.6); pluck(noteHz(3, 0), 0.12, 0.3, 0.6);
    },
    stamp() { if (ctx) { tone("sine", 90, 40, 0.25, 0.5, 0, 0.1); noise(0.06, 0.25, "lowpass", 1200, 300, 0, 1, 0.2); } },
    levelUp() {
      if (!ctx) return;
      gong(98, 0.4, 5);
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((d, i) => pluck(noteHz(d, 0), 0.1 + i * 0.05, 0.3, 0.8));
      [0, 2, 4].forEach((d, i) => bell(noteHz(d + 5, 2), 0.12, 0.7 + i * 0.12));
    },
    quest() {
      if (!ctx) return;
      gong(130, 0.35, 4);
      [0, 2, 4, 5, 7].forEach((d, i) => bell(noteHz(d, 2), 0.12, 0.05 + i * 0.1));
    },
    // sentence loom: each placed word is the next note of a rising pentatonic line
    note(i = 0, t = 0, vol = 0.3) { if (ctx) pluck(noteHz(i % 12, 0), t, vol, 0.6, 0.995); },
    route() { if (ctx) { [0, 2, 4, 7].forEach((d, i) => pluck(noteHz(d + 3, 0), i * 0.06, 0.25, 0.6)); bell(noteHz(7, 2), 0.07, 0.25); } },
    weave(n = 4, score = 3) {
      if (!ctx) return;
      for (let i = 0; i < n; i++) pluck(noteHz(i, 1), i * 0.11, 0.3, 0.7, 0.997);
      const end = n * 0.11;
      [0, 2, 4].forEach((d, i) => bell(noteHz(d + score, 2), 0.1, end + i * 0.08));
      if (score >= 5) gong(110, 0.3, 4, end);
    },
    // journey
    step(tile = 0) {
      if (!ctx) return;
      const hard = tile === 2 || tile === 15 || tile === 4; // stone / temple / bridge
      noise(0.05, hard ? 0.05 : 0.035, hard ? "bandpass" : "lowpass", hard ? 1800 : 700, hard ? 900 : 300, 0, hard ? 3 : 1, 0.05);
    },
    blip(i = 5) { if (ctx) pluck(noteHz(i, 1), 0, 0.07, 0.15, 0.985); },
    coin() { if (ctx) { bell(noteHz(7, 2), 0.1); bell(noteHz(9, 2), 0.08, 0.08); } },
    gate() { if (!ctx) return; gong(73, 0.4, 5); noise(0.8, 0.2, "lowpass", 600, 80, 0, 1, 0.5); [0, 2, 4, 7].forEach((d, i) => bell(noteHz(d, 2), 0.08, 0.3 + i * 0.12)); },
    wish() {
      if (!ctx) return;
      gong(98, 0.45, 6);
      [0, 2, 4, 5, 7, 9, 10, 12].forEach((d, i) => bell(noteHz(d, 2), 0.09, 0.2 + i * 0.09));
      [0, 4, 7].forEach((d, i) => pluck(noteHz(d, 0), 0.9 + i * 0.1, 0.35, 0.9, 0.998));
    },
    // ---- duels (synthesized, no files): impacts, creature sounds, and a drum loop under the fight ----
    hit(big = false) { if (!ctx) return; tone("sine", big ? 150 : 200, 45, big ? 0.28 : 0.18, big ? 0.55 : 0.4, 0, 0.1); noise(big ? 0.16 : 0.09, big ? 0.4 : 0.28, "lowpass", 2400, 220, 0, 1, 0.2); },
    clink() { if (!ctx) return; noise(0.05, 0.3, "highpass", 4000, 9000, 0, 1, 0.2); bell(noteHz(9, 2), 0.1); tone("triangle", 520, 240, 0.12, 0.12, 0, 0.1); },
    whoosh() { if (ctx) noise(0.3, 0.22, "bandpass", 500, 2600, 0, 1.4, 0.25); },
    roar() { if (!ctx) return; tone("sawtooth", 110, 48, 0.9, 0.22, 0, 0.5); tone("sawtooth", 165, 70, 0.8, 0.1, 0.05, 0.5); noise(0.9, 0.3, "lowpass", 1400, 120, 0, 1, 0.5); },
    crit() { if (!ctx) return; [0, 4, 7, 12].forEach((d, i) => bell(noteHz(d, 2), 0.09, i * 0.06)); noise(0.12, 0.3, "highpass", 3000, 8000, 0, 1, 0.3); },
    danger() { if (!ctx) return; gong(65, 0.4, 3); tone("square", 196, 196, 0.12, 0.07, 0, 0.2); tone("square", 185, 185, 0.12, 0.07, 0.16, 0.2); },
    battleStart() {
      if (!ctx || api._battle) return; let n = 0; const root = [0, 0, 3, 5];
      api._battle = setInterval(() => {
        if (muted) return; const b = n % 16;
        if (b % 4 === 0) tone("sine", 120, 42, 0.18, 0.32, 0, 0.05);
        if (b % 4 === 2) noise(0.05, 0.1, "highpass", 5000, 9000, 0, 1, 0.1);
        if (b % 8 === 6) tone("triangle", 220, 220, 0.1, 0.05, 0, 0.2);
        if (b % 4 === 0) pluck(noteHz(root[(b / 4) | 0], -1), 0, 0.22, 0.4, 0.99);
        n++;
      }, 240);
    },
    battleStop() { if (api._battle) { clearInterval(api._battle); api._battle = null; } },
    snap() { if (!ctx) return; noise(0.25, 0.3, "bandpass", 3000, 400, 0, 2, 0.3); tone("sawtooth", 300, 60, 0.35, 0.08, 0, 0.2); },
    ui() { if (ctx) tone("sine", 900, 1200, 0.05, 0.05, 0, 0); },
    error() { if (ctx) { tone("square", 220, 180, 0.1, 0.05, 0, 0); tone("square", 180, 150, 0.12, 0.05, 0.1, 0); } },
  };
  return api;
})();
