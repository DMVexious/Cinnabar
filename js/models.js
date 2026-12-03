// Model finder: live search of Hugging Face for small GGUF models, with a "fits your phone" check and suggestions.
// On the web it helps you pick and download a file, which you run with a local model-server app, then choose
// "This phone" in ☰ Menu → AI. Inside the Android app (the LocalLlm plugin exists) it can also download the file
// into the app's own storage with one tap and run it with the built-in engine ("On this device"). See docs/ENGINE.md.
(() => {
  const $ = (s) => document.querySelector(s);
  const { esc, toast } = UI;
  const MF = ModelFit;
  const RAMS = [3, 4, 6, 8, 12, 16];
  const QUERIES = ["gemma-3-4b-it", "gemma-3-1b-it", "Qwen2.5-3B-Instruct", "Qwen2.5-1.5B-Instruct", "Llama-3.2-3B-Instruct", "Llama-3.2-1B-Instruct", "SmolLM2-1.7B-Instruct", "Phi-3.5-mini-instruct"];

  // ---------- the phone's RAM ----------
  // Browsers report deviceMemory rounded, and never above 8, so "8" can mean 8 or more. The user can correct it.
  function detectRam() {
    let saved = null; try { saved = +localStorage.getItem("hf.ram"); } catch {}
    if (RAMS.includes(saved)) return { gb: saved, guessed: false };
    const d = navigator.deviceMemory;
    if (d) return { gb: RAMS.reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a), guessed: true, atLeast: d >= 8 };
    return { gb: 6, guessed: true, unknown: true };
  }
  let ram = detectRam();

  // ---------- network ----------
  async function getJson(url, ms = 12000) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(url, { signal: ac.signal });
      if (!r.ok) throw new Error(r.status === 429 ? "Hugging Face is rate-limiting this connection. Try again in a minute." : `Hugging Face answered HTTP ${r.status}.`);
      return await r.json();
    } catch (e) {
      throw new Error(e.name === "AbortError" ? "Hugging Face didn't answer in time." : /Hugging Face/.test(e.message) ? e.message : "Couldn't reach Hugging Face. Check your connection.");
    } finally { clearTimeout(t); }
  }
  const search = (q, limit) => getJson(MF.searchUrl(q, limit));
  const detail = (id) => getJson(MF.detailUrl(id));

  // ---------- rendering ----------
  const FIT = { good: ["fits", "good"], tight: ["tight", "tight"], "too-big": ["too big", "big"] };
  const pill = (fit) => `<span class="mf-pill ${FIT[fit][1]}">${FIT[fit][0]}</span>`;
  const fmtGB = (bytes) => (bytes / MF.GB).toFixed(bytes < 1e10 ? 2 : 1) + " GB";
  const fmtN = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "k" : String(n || 0);
  const budget = () => MF.budgetGB(ram.gb);

  function renderDevice() {
    const opts = RAMS.map(g => `<option value="${g}"${g === ram.gb ? " selected" : ""}>${g} GB</option>`).join("");
    const how = ram.unknown ? "couldn't be detected, so please set it" : ram.guessed ? `detected${ram.atLeast ? " (browsers stop at 8, so it may be more)" : ""}` : "set by you";
    $("#models-dev").innerHTML = `Your phone's RAM <select id="models-ram" aria-label="Phone RAM">${opts}</select> <small>${how}</small>
      <div class="mf-budget">Room for the model file: about <b>${budget().toFixed(1)} GB</b></div>`;
    $("#models-ram").onchange = (e) => { ram = { gb: +e.target.value, guessed: false }; try { localStorage.setItem("hf.ram", String(ram.gb)); } catch {} renderDevice(); loadSuggestions(); runSearch(); };
  }

  function card(m, extra = "") {
    const p = MF.paramsB(m), hopeless = p && MF.roughMinGB(p) > budget();
    return `<button class="mf-card" data-id="${esc(m.id)}" type="button">
      <b>${esc(m.id)}</b>
      <small>${p ? p.toFixed(p < 10 ? 1 : 0) + "B params · " : ""}↓ ${fmtN(m.downloads)} · ${esc(MF.licenseOf(m.tags))}${m.gated ? " · needs a login" : ""}</small>
      ${extra}${hopeless ? pill("too-big") : ""}
    </button>`;
  }

  // ---------- suggestions ----------
  const sugCache = new Map();
  async function loadSuggestions() {
    const box = $("#models-sug"), key = ram.gb;
    box.innerHTML = `<div class="mf-msg">Looking for models that fit ${ram.gb} GB…</div>`;
    try {
      if (!sugCache.has(key)) sugCache.set(key, (async () => {
        const found = (await Promise.all(QUERIES.map(q => search(q, 5).then(r => r.find(m => !m.gated && MF.isTextModel(m.id) && MF.nameMatches(m.id, q))).catch(() => null)))).filter(Boolean);
        const uniq = [...new Map(found.map(m => [m.id, m])).values()].filter(m => { const p = MF.paramsB(m); return p && MF.roughMinGB(p) <= budget(); });
        const withFiles = (await Promise.all(uniq.map(async m => {
          try { const d = await detail(m.id); const pick = MF.pickQuant(MF.ggufFiles(d.siblings), budget()); return pick ? { m, pick } : null; } catch { return null; }
        }))).filter(Boolean);
        return withFiles.sort((a, b) => MF.score(b.m.id, MF.paramsB(b.m)) - MF.score(a.m.id, MF.paramsB(a.m))).slice(0, 3);
      })());
      const list = await sugCache.get(key);
      if (key !== ram.gb) return;
      box.innerHTML = list.length
        ? list.map(({ m, pick }) => card(m, `<small class="mf-pick">Suggested file: ${esc(pick.quant)} · ${fmtGB(pick.bytes)} ${pill(pick.fit)}</small>`)).join("")
        : `<div class="mf-msg">Nothing fitting came back. Try the search below, or choose a different RAM size.</div>`;
    } catch (e) { sugCache.delete(key); box.innerHTML = `<div class="mf-msg bad">${esc(e.message)} <button class="btn-ghost small" id="models-retry" type="button">Retry</button></div>`; }
  }

  // ---------- live search ----------
  let seq = 0, timer = null;
  async function runSearch() {
    const q = $("#models-q").value.trim(), box = $("#models-list"), my = ++seq;
    if (q.length < 2) { box.innerHTML = `<div class="mf-msg">Type at least two letters, for example <i>qwen 3b</i>, <i>gemma</i> or <i>llama 3.2</i>.</div>`; return; }
    box.innerHTML = `<div class="mf-msg">Searching…</div>`;
    try {
      const r = await search(q, 24);
      if (my !== seq) return;
      const hide = $("#models-hide").checked;
      const shown = r.filter(m => MF.isTextModel(m.id)).filter(m => !hide || !(MF.paramsB(m) && MF.roughMinGB(MF.paramsB(m)) > budget()));
      box.innerHTML = shown.length ? shown.map(m => card(m)).join("") : `<div class="mf-msg">No GGUF models found${hide && r.length ? " that could fit. Untick “Hide models too big for my phone” to see them." : "."}</div>`;
    } catch (e) { if (my === seq) box.innerHTML = `<div class="mf-msg bad">${esc(e.message)}</div>`; }
  }

  // ---------- one model: its files ----------
  async function showModel(id) {
    const box = $("#models-detail");
    box.innerHTML = `<div class="mf-msg">Loading files…</div>`; box.scrollIntoView({ block: "nearest" });
    try {
      const d = await detail(id), files = MF.ggufFiles(d.siblings), pick = MF.pickQuant(files, budget());
      const rows = files.map(f => {
        const fit = MF.fitOf(f.bytes, budget()), best = pick && pick.file === f.file;
        return `<tr class="${best ? "best" : ""}"><td>${esc(f.quant)}${best ? " ★" : ""}<small>${esc(f.file)}</small></td><td>${fmtGB(f.bytes)}</td><td>${pill(fit)}</td>
          <td>${NATIVE ? `<button class="btn-primary small" data-dl="${esc(MF.downloadUrl(id, f.file))}" data-name="${esc(MF.localName(f.file))}" data-sha="${esc(f.sha256 || "")}" data-bytes="${f.bytes}" type="button">Download to this app</button>` : ""}
          <a class="btn-ghost small" href="${esc(MF.downloadUrl(id, f.file))}" target="_blank" rel="noopener">${NATIVE ? "Link" : "Download"}</a>
          <button class="btn-ghost small" data-copy="${esc(MF.downloadUrl(id, f.file))}" type="button">Copy link</button></td></tr>`;
      }).join("");
      const first = (pick || files[0]);
      box.innerHTML = `<h4>${esc(id)}</h4>
        <p class="mf-msg">${pick ? `★ is the file I'd try first on ${ram.gb} GB: a ${esc(pick.quant)} build, a common speed/quality balance.` : "None of these files fit comfortably in this much RAM. Pick a smaller model."}
        Bigger files give better answers but run slower and warmer.</p>
        <div class="mf-tablewrap"><table class="mf-table"><tr><th>Build</th><th>Size</th><th>Fit</th><th></th></tr>${rows || `<tr><td colspan="4">No GGUF files listed.</td></tr>`}</table></div>
        ${NATIVE ? `<p class="mf-msg mf-warn">Downloads are large (about ${fmtGB(pick ? pick.bytes : first ? first.bytes : 0)} for the ★ file). Use <b>Wi-Fi</b> unless you have plenty of mobile data. Nothing is downloaded until you tap the button, and you can cancel and resume later.</p>` : ""}
        <a class="btn-ghost small" href="${esc(MF.pageUrl(id))}" target="_blank" rel="noopener">Open the model page (licence, details)</a>
        ${first && !NATIVE ? `<details><summary>How do I run it on my phone?</summary>
          <ol><li>Download the file above.</li><li>Run it with an app that serves a model over an OpenAI-style address on the phone, for example llama.cpp's <code>llama-server</code> in Termux:<br><code>${esc(MF.serverCommand(first.file))}</code> <button class="btn-ghost small" data-copy="${esc(MF.serverCommand(first.file))}" type="button">Copy</button></li>
          <li>Here, go to ☰ Menu → AI and choose <b>This phone</b>, then <b>Test connection</b>.</li></ol></details>` : ""}
        ${NATIVE ? "" : `<button class="btn-primary small" id="models-use" type="button">Use “This phone” in AI settings</button>`}`;
    } catch (e) { box.innerHTML = `<div class="mf-msg bad">${esc(e.message)}</div>`; }
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast("Copied"); }
    catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); toast("Copied"); } catch { toast("Couldn't copy. Long-press the link instead."); } t.remove(); }
  }

  // ---------- built-in engine: download into the app, list, use, delete (Android app only) ----------
  const LL = () => window.Capacitor?.Plugins?.LocalLlm;
  const NATIVE = !!(window.Capacitor?.isNativePlatform?.() && LL());
  const PENDING_KEY = "hf.dl.pending";   // the link of an unfinished download, so it can be resumed
  const getPending = () => { try { return JSON.parse(localStorage.getItem(PENDING_KEY) || "{}"); } catch { return {}; } };
  const setPending = (o) => { try { localStorage.setItem(PENDING_KEY, JSON.stringify(o)); } catch {} };
  let dl = null;           // { file, received, total, rate } while a download runs
  let installed = { models: [], loaded: null, freeBytes: 0 };
  const mb = (b) => b >= 1e9 ? (b / 1e9).toFixed(2) + " GB" : Math.round(b / 1e6) + " MB";

  async function refreshInstalled() {
    if (!NATIVE) return;
    try { installed = await LL().listModels(); } catch {}
    renderDl();
  }
  function renderDl() {
    const box = $("#models-dl"); if (!box || !NATIVE) return;
    const chosen = Ollama.device ? Ollama.model : null;
    const rows = installed.models.map(m => {
      if (m.partial) {
        const p = getPending()[m.file];
        return `<div class="mf-dlrow"><span><b>${esc(m.file)}</b><small>unfinished · ${mb(m.bytes)} so far</small></span>
          ${p && !dl ? `<button class="btn-primary small" data-dl="${esc(p.url)}" data-name="${esc(m.file)}" data-sha="${esc(p.sha || "")}" data-bytes="${p.bytes || 0}" type="button">Resume</button>` : ""}
          <button class="btn-ghost small" data-del="${esc(m.file)}" type="button">Discard</button></div>`;
      }
      const use = chosen === m.file;
      return `<div class="mf-dlrow${use ? " using" : ""}"><span><b>${esc(m.file)}</b><small>${mb(m.bytes)}${use ? " · in use" : ""}</small></span>
        ${use ? "" : `<button class="btn-primary small" data-use="${esc(m.file)}" type="button">Use</button>`}
        <button class="btn-ghost small" data-del="${esc(m.file)}" type="button">Delete</button></div>`;
    }).join("");
    const bar = dl ? (() => {
      const pct = dl.total ? Math.min(100, dl.received / dl.total * 100) : 0;
      return `<div class="mf-dlrow active"><span><b>Downloading ${esc(dl.file)}</b>
        <small>${mb(dl.received)}${dl.total ? " of " + mb(dl.total) + " · " + pct.toFixed(0) + "%" : ""}${dl.rate ? " · " + (dl.rate / 1e6).toFixed(1) + " MB/s" : ""}</small>
        <div class="mf-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct.toFixed(0)}"><i style="width:${pct}%"></i></div></span>
        <button class="btn-ghost small" data-cancel="1" type="button">Cancel</button></div>`; })() : "";
    box.innerHTML = `<h4>On this device</h4>${bar}${rows || (dl ? "" : `<p class="mf-msg">No model downloaded yet.</p>`)}
      <p class="mf-msg">Free space on this phone: ${installed.freeBytes ? mb(installed.freeBytes) : "?"}. Models are stored in the app's private storage and are removed with the app.</p>`;
  }
  async function startDownload(btn) {
    if (!NATIVE || dl) return toast(dl ? "A download is already running." : "Not available here.");
    const url = btn.dataset.dl, file = btn.dataset.name, sha = btn.dataset.sha || "", bytes = +btn.dataset.bytes || 0;
    if (bytes && installed.freeBytes && installed.freeBytes < bytes + 3e8) return toast(`Not enough free space: this file is ${mb(bytes)} and the phone has ${mb(installed.freeBytes)} free.`, "red");
    setPending({ ...getPending(), [file]: { url, sha, bytes } });
    dl = { file, received: 0, total: bytes, rate: 0 }; renderDl();
    try {
      await LL().download({ url, filename: file, sha256: sha || undefined });
      const p = getPending(); delete p[file]; setPending(p);
      dl = null; await refreshInstalled();
      toast(`Downloaded ${esc(file)}. Tap “Use” to switch the AI to it.`, "gold");
    } catch (e) {
      dl = null; await refreshInstalled();
      if (e.code === "cancelled") toast("Download paused. Tap Resume to continue later.");
      else { if (e.code === "checksum" || e.code === "bad_url") { const p = getPending(); delete p[file]; setPending(p); } toast(esc(e.message || "Download failed."), "red"); }
    }
  }
  async function useModel(file) {
    Ollama.configure({ provider: "device" }); Ollama.setModel(file);
    overlay.classList.remove("show");
    document.dispatchEvent(new Event("hf-ai-changed"));
    toast("AI set to “On this device”. The first answer takes a moment while the model loads.", "gold");
  }
  async function deleteModel(file, btn) {
    if (btn.dataset.armed !== "1") { const old = btn.textContent; btn.dataset.armed = "1"; btn.textContent = "Tap again"; setTimeout(() => { btn.dataset.armed = ""; btn.textContent = old; }, 3000); return; }
    try { const r = await LL().deleteModel({ file }); installed.freeBytes = r.freeBytes; } catch (e) { return toast(esc(e.message || "Couldn't delete."), "red"); }
    const p = getPending(); delete p[file]; setPending(p);
    Ollama.forget(file);
    await refreshInstalled(); toast(`Deleted ${esc(file)}.`);
    document.dispatchEvent(new Event("hf-ai-changed"));
  }
  if (NATIVE) {
    LL().addListener("downloadProgress", (p) => { if (dl && p.file === dl.file) { dl.received = p.received; dl.total = p.total || dl.total; dl.rate = p.bytesPerSec; renderDl(); } });
  }

  // ---------- wiring ----------
  const overlay = $("#models");
  function open() {
    ram = detectRam(); renderDevice(); overlay.classList.add("show"); $("#models-detail").innerHTML = ""; loadSuggestions(); runSearch();
    if (NATIVE) {
      $("#models-intro").innerHTML = `Pick a small model and tap <b>Download to this app</b>. It is stored on this phone and runs inside the app with no server and no key. Every answer is still checked against the dictionary, so a small model's mistakes are caught.`;
      refreshInstalled();
    }
  }
  $("#ai-find")?.addEventListener("click", open);
  $("#models-close").onclick = () => overlay.classList.remove("show");
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) return overlay.classList.remove("show");
    const c = e.target.closest(".mf-card"); if (c) return showModel(c.dataset.id);
    const cp = e.target.closest("[data-copy]"); if (cp) return copy(cp.dataset.copy);
    const d = e.target.closest("[data-dl]"); if (d) return startDownload(d);
    const u = e.target.closest("[data-use]"); if (u) return useModel(u.dataset.use);
    const x = e.target.closest("[data-del]"); if (x) return deleteModel(x.dataset.del, x);
    if (e.target.closest("[data-cancel]")) { LL().cancelDownload(); return; }
    if (e.target.id === "models-retry") return loadSuggestions();
    if (e.target.id === "models-use") { Ollama.configure({ provider: "local" }); overlay.classList.remove("show"); toast("AI set to “This phone”. Start your model server, then press Test connection in ☰ Menu → AI.", "gold"); }
  });
  $("#models-q").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(runSearch, 400); });
  $("#models-hide").addEventListener("change", runSearch);
  window.ModelFinder = { open };
})();
