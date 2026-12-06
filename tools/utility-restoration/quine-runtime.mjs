/** Text-only parent UI. All project parsing/transformation lives in a bounded
 * disposable worker; the only executing project DOM is an explicitly consented
 * opaque-origin iframe. Original navigation/tool layout is retained by builder. */
export function installQuineViewer({ workerCode, kit, productTemplate, createPreview, makeProduct, pristine, limits }) {
  const $ = id => document.getElementById(id), viewer = $('viewer'), feedback = $('statusbar'), enc = new TextEncoder();
  let projects = [], infos = [], selected = 0, session = 0, view = 0, job = null, disposed = false, paused = false;
  const owned = new Map(), runner = createPreview(kit);
  function node(tag, text, parent, attributes = {}) {
    const n = document.createElement(tag); if (text !== null && text !== undefined) n.textContent = String(text);
    for (const [key, value] of Object.entries(attributes)) n.setAttribute(key, String(value));
    if (parent) parent.append(n); return n;
  }
  const message = (text, error = false) => { feedback.textContent = String(text).slice(0, 1500); feedback.dataset.error = String(error); };
  function button(text, id, parent, action, token = view) {
    const n = node('button', text, parent, { type: 'button', ...(id ? { id } : {}) });
    n.addEventListener('click', () => {
      if (!n.isConnected || disposed || paused || token !== view) return;
      try { const result = action(); if (result?.catch) result.catch(error => { if (!disposed && token === view) message('Refused: ' + error.message, true); }); }
      catch (error) { message('Refused: ' + error.message, true); }
    }); return n;
  }
  function checkbox(text, id, parent, checked = false) {
    const label = node('label', null, parent, { class: 'quine-check' }), input = node('input', null, label, { type: 'checkbox', id });
    input.checked = checked; label.append(document.createTextNode(' ' + text)); return input;
  }
  function select(labelText, id, parent, options, value) {
    const label = node('label', labelText, parent, { class: 'quine-select' }), input = node('select', null, label, { id });
    for (const option of options) node('option', option.label, input, { value: option.value });
    if (value !== undefined) input.value = value; return input;
  }
  function pre(text, parent = viewer) {
    const full = String(text), box = node('pre', full.slice(0, 65536), parent);
    if (full.length > 65536) node('p', 'Display truncated at 65,536 characters; original bounded bytes remain in session. This is not a changed input/export.', parent, { class: 'warn small' });
    return box;
  }
  function release(url) { clearTimeout(owned.get(url)); URL.revokeObjectURL(url); owned.delete(url); }
  function stopJob() { if (job) job.finish(null); }
  function stopAll(text) { stopJob(); runner.stop(); if (text) message(text); }
  function revokeAll() { for (const u of [...owned.keys()]) release(u); }
  function runJob(kind, data) {
    stopJob();
    if (disposed || paused) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' })); let worker, timer;
      const current = { finish(result, error) {
        if (job !== current) return;
        clearTimeout(timer); worker?.terminate(); URL.revokeObjectURL(url); job = null; document.body.dataset.quineBusy = 'false';
        if (error) reject(error); else resolve(result);
      } };
      job = current; document.body.dataset.quineBusy = 'true';
      try {
        worker = new Worker(url); timer = setTimeout(() => current.finish(null, Error('Worker terminated at the 8-second hard job limit')), limits.jobMs);
        worker.onmessage = ({ data }) => { if (data?.ok === true) current.finish(data.result); else current.finish(null, Error(String(data?.error || 'Worker rejected input').slice(0, 1200))); };
        worker.onerror = event => { event.preventDefault(); current.finish(null, Error('Local worker failed: ' + String(event.message).slice(0, 500))); };
        worker.postMessage({ kind, ...data });
      } catch (error) { current.finish(null, error); }
    });
  }
  function download(text, name, type = 'text/html') {
    if (enc.encode(text).length > 16 * 1024 * 1024 || owned.size >= 4) throw Error('Export size/pending-download bound');
    const url = URL.createObjectURL(new Blob([text], { type })); owned.set(url, setTimeout(() => release(url), 2000));
    const a = node('a', null, document.body, { href: url, download: name }); a.click(); a.remove(); message('Requested plaintext local download: ' + name);
  }
  function closeSidebar() { $('sidebar').classList.remove('open'); $('overlay').classList.remove('visible'); $('menuBtn').setAttribute('aria-expanded', 'false'); }
  function begin(title) {
    stopAll(); view++; viewer.replaceChildren(); viewer.scrollTop = 0; $('selectedPath').textContent = title; closeSidebar(); return view;
  }
  function chooseProject(parent, id, onChange) {
    const s = select('Selected project (archives are never merged)', id, parent, infos.map((info, i) => ({ label: info.name, value: String(i) })), String(selected));
    s.addEventListener('change', () => { if (!s.isConnected) return; selected = Number(s.value); stopAll(); onChange(); }); return s;
  }
  function empty(title) { begin(title); node('h2', title, viewer); node('p', 'Open authorized local files/ZIPs first. Imports remain inert; nothing is previewed automatically.', viewer); }
  function renderFiles() {
    const parent = $('fileList'), q = $('searchBox').value.slice(0, 240).trim().toLowerCase(), generation = session;
    parent.replaceChildren(); let count = 0;
    for (let pi = 0; pi < projects.length; pi++) for (const file of projects[pi].files) {
      const label = projects[pi].name + ' / ' + file.name; if (q && !label.toLowerCase().includes(q)) continue; count++;
      const b = node('button', null, parent, { type: 'button', class: 'file-item', 'data-project': pi, 'data-path': file.name });
      node('strong', file.name.split('/').at(-1), b); node('div', label, b, { class: 'small muted' });
      b.addEventListener('click', () => { if (!b.isConnected || generation !== session || disposed || paused) return; selected = pi; openFile(file); });
    }
    if (!count) node('p', 'No matching files.', parent, { class: 'small muted' });
    $('zipSummary').textContent = projects.length + ' project(s) / ' + projects.reduce((n, p) => n + p.files.length, 0) + ' files. Memory only.';
  }
  async function load(files) {
    if (!files.length) return;
    const token = begin('Import'), generation = ++session; message('Reading selected local files in a bounded worker…');
    try {
      const result = await runJob('load', { files });
      if (!result || token !== view || generation !== session || disposed) return;
      projects = result.projects; infos = result.infos; selected = 0; renderFiles(); renderStructure();
      message('Loaded ' + projects.reduce((n, p) => n + p.files.length, 0) + ' inert files. No project code executed.');
    } catch (error) { if (token === view && !disposed) { node('p', 'Import refused atomically; previous projects remain available.', viewer, { class: 'warn' }); message('Refused: ' + error.message, true); } }
    finally { $('fileInput').value = ''; }
  }
  function renderWelcome() {
    begin('Local review'); node('h2', 'HTML5 Quine Viewer · local restoration', viewer);
    const cards = node('div', null, viewer, { class: 'summary' });
    for (const [title, text] of [
      ['Compiler', 'Local Babel transforms reachable JS/JSX/TS/TSX modules, real import/export bindings, JSON/text/images and CSS into an offline consent-gated HTML. Pinned React 19, optional Lucide and local Tailwind runtime; no CDN.'],
      ['Inspect / Audit / Export', 'Browse original file bytes, diagnose static HTML compatibility/references, inline local HTML/CSS/assets/classic scripts and export an isolated app. This is not a security scanner, full Vite build or universal repair.'],
      ['Unstarted by default', 'Archive/project data is inert until separately authorized compilation and trusted-project execution. No npm scripts/config/plugins, server, network fetches or persistent storage.'],
    ]) { const c = node('section', null, cards, { class: 'card' }); node('h3', title, c); node('p', text, c); }
    node('p', 'Bounds: 16 MiB combined input; 256 entries; 4 MiB/file; 32 MiB expansion; ratio ≤200; 1 MiB UTF-8 text; 128 reachable modules / 2 MiB code; 12 MiB payload / 16 MiB final HTML; hard 8-second worker deadline. Preview Stop/15-second wall timer is best effort, not hostile-code CPU or memory isolation.', viewer, { class: 'small warn' });
    node('p', 'Inspect only sources you are authorized to use. Original application rights, independent security/privacy, public packaging and native/device acceptance remain open. Local dependency licenses do not license the supplied utility.', viewer, { class: 'small muted' });
  }
  function renderStructure() {
    if (!projects.length) return empty('Project Structure'); begin('Structure'); node('h2', 'Project Structure', viewer);
    for (const info of infos) {
      const c = node('section', null, viewer, { class: 'card section' }); node('h3', info.name, c);
      pre(JSON.stringify({ files: info.fileCount, expandedBytes: info.expandedBytes, frameworks: info.frameworks, roots: info.rootCandidates, entries: info.entries, html: info.htmlEntries, css: info.cssEntries, images: info.imageCount, folders: info.folders }, null, 2), c);
    }
  }
  async function renderAudit(diagnostics = false) {
    if (!projects.length) return empty(diagnostics ? 'Diagnostics' : 'HTML5 Audit');
    const token = begin(diagnostics ? 'Diagnostics' : 'Audit'), generation = session;
    node('h2', diagnostics ? 'Static diagnostics' : 'HTML5 compatibility audit', viewer);
    chooseProject(viewer, 'auditProject', () => renderAudit(diagnostics));
    node('p', 'Compatibility scores are heuristics, not security/rights approval or proof that all runtime resources work offline. No input script runs during analysis.', viewer, { class: 'small warn' });
    message('Analyzing HTML as data…');
    const result = await runJob('audit', { project: projects[selected] });
    if (!result || token !== view || generation !== session || disposed) return;
    if (!result.length) node('p', 'No HTML entries; inspect structure or use the module compiler.', viewer);
    for (const row of result) {
      const c = node('section', null, viewer, { class: 'card section' }); node('h3', row.name, c);
      if (!diagnostics) node('p', 'Static compatibility: ' + row.score + '/100', c);
      pre(JSON.stringify(diagnostics ? { externalReferences: row.external, rootRelativeReferences: row.absolute, moduleScripts: row.moduleScripts, inlineHandlers: row.handlers, framesOrBase: row.activeFrames, refresh: row.refresh, limitations: row.warnings } : row, null, 2), c);
      button('View inert source', '', c, () => openFile(projects[selected].files.find(f => f.name === row.name)), token);
    }
    message('Static analysis complete; no project code executed.');
  }
  function openFile(file) {
    begin(file.name); node('h2', file.name, viewer); node('p', file.bytes.length + ' original bytes. Source is inert text; HTML/SVG never auto-preview in this parent.', viewer, { class: 'small muted' });
    const extension = file.name.split('.').at(-1).toLowerCase();
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif', 'ico'].includes(extension)) {
      const types = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', avif: 'image/avif', ico: 'image/x-icon' };
      let binary = ''; for (let i = 0; i < file.bytes.length; i += 32768) binary += String.fromCharCode(...file.bytes.subarray(i, i + 32768));
      const img = node('img', null, viewer, { alt: 'Selected raster asset', src: 'data:' + types[extension] + ';base64,' + btoa(binary), class: 'quine-image' });
      img.addEventListener('error', () => { img.remove(); message('Raster image could not be decoded; original bytes retained.', true); });
    } else if (['html', 'htm', 'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'css', 'json', 'txt', 'md', 'xml', 'svg', 'toml', 'yaml', 'yml', 'py', 'go', 'rs'].includes(extension)) {
      if (file.bytes.length > limits.textBytes) node('p', 'Source exceeds the 1 MiB text/display/compile bound. Binary identity retained; not decoded.', viewer, { class: 'warn' });
      else { try { let text = new TextDecoder('utf-8', { fatal: true }).decode(file.bytes); if (extension === 'json') { try { text = JSON.stringify(JSON.parse(text), null, 2); } catch {} } pre(text); } catch { node('p', 'Not valid UTF-8; no lossy conversion performed.', viewer, { class: 'warn' }); } }
    } else pre(JSON.stringify({ name: file.name, bytes: file.bytes.length, type: 'Binary data; not executed or silently transcoded' }, null, 2));
    if (/\.html?$/iu.test(file.name)) button('Prepare isolated HTML export', 'fileExportBtn', viewer, () => renderExport(file.name));
  }
  function resultPanel(payload, parent, { autoPreview = false } = {}) {
    runner.validate(payload); const token = view, generation = session;
    parent.replaceChildren(); node('h3', 'Transformation complete · unexecuted', parent); pre(JSON.stringify(payload.stats, null, 2), parent);
    node('p', 'The following download includes selected project source as PLAINTEXT, wrapped in a consent-gated offline viewer. It is not a public release or a full Vite build.', parent, { class: 'small warn' });
    const controls = node('div', null, parent, { class: 'tagrow' }), preview = node('div', null, parent, { id: 'compiledPreview' });
    const consent = checkbox('I trust this project and explicitly consent to executing it in the opaque preview (not hostile-code CPU/memory isolation).', 'previewConsent', parent);
    const current = () => parent.isConnected && token === view && generation === session && !disposed && !paused;
    const product = () => { if (!current()) throw Error('Stale project output'); return makeProduct(payload, kit, productTemplate); };
    button('Download isolated offline HTML', 'dlCompiledBtn', controls, () => download(product(), payload.title.replace(/[^a-z0-9_-]/giu, '_').slice(0, 80) + '.html'), token);
    const start = button('Run isolated preview', 'previewCompiledBtn', controls, () => {
      if (!current()) return;
      runner.start(preview, payload, { consent: consent.checked, onStop: message }); message('Trusted project running inside an opaque iframe. Stop/navigation/hiding ends the preview.');
    }, token); start.disabled = true;
    button('Open consent-gated tab', 'openTabBtn', controls, () => {
      const text = product(); if (owned.size >= 4) throw Error('Pending export/tab bound');
      const url = URL.createObjectURL(new Blob([text], { type: 'text/html' })); owned.set(url, setTimeout(() => release(url), 30000));
      window.open(url, '_blank', 'noopener,noreferrer'); message('Requested separate consent-gated tab. Browser popup policy may block it; no project auto-starts.');
    }, token);
    button('View generated source', 'viewSourceBtn', controls, () => { runner.stop(); preview.replaceChildren(); pre(product(), preview); }, token);
    button('Stop preview', 'stopPreviewBtn', controls, () => { runner.stop(); message('Preview stopped'); }, token);
    consent.addEventListener('change', () => { start.disabled = !consent.checked; if (!consent.checked) runner.stop(); });
    const warning = node('details', null, parent); node('summary', 'Transform warnings / limits', warning); pre(payload.warnings.join('\n'), warning);
    if (autoPreview) { consent.checked = true; start.disabled = false; start.click(); }
  }
  function renderCompiler() {
    if (!projects.length) return empty('Compiler'); begin('Compiler'); node('h2', 'React / ES modules / TypeScript → isolated HTML5', viewer);
    chooseProject(viewer, 'compilerProject', renderCompiler);
    const project = projects[selected], info = infos[selected], token = view, generation = session;
    const optionsBox = node('section', null, viewer, { class: 'step', id: 'compilerOptions' });
    const root = select('Project root', 'compilerRoot', optionsBox, info.rootCandidates.map(r => ({ label: r || '(archive root)', value: r })), info.root);
    const entry = select('Reachable entry (App-only gets an explicit createRoot wrapper)', 'compilerEntry', optionsBox, info.entries.map(n => ({ label: n, value: n })));
    const htmlSelect = select('HTML shell (one matching module entry only)', 'compilerHtml', optionsBox, [{ value: '', label: 'Generate a root div' }, ...info.htmlEntries.map(n => ({ value: n, label: n }))]);
    const css = select('Additional CSS (reachable CSS imports are automatic)', 'compilerCss', optionsBox, info.cssEntries.map(n => ({ value: n, label: n })));
    css.multiple = true; css.size = Math.min(5, Math.max(2, info.cssEntries.length)); for (const o of css.options) o.selected = false;
    const tailwind = checkbox('Use pinned local Tailwind 4 runtime (no CDN/plugins/config)', 'optTailwind', optionsBox, true);
    const transpile = checkbox('Transpile JSX/TypeScript using local Babel', 'optBabel', optionsBox, true);
    const inline = checkbox('Inline reachable images/fonts/media as data URIs', 'optInlineImages', optionsBox, true);
    const lucideOption = checkbox('Enable pinned local Lucide React icons (not arbitrary package resolution)', 'optLucide', optionsBox, info.frameworks.includes('Lucide'));
    const label = node('label', 'Export title', optionsBox, { class: 'quine-select' }), title = node('input', null, label, { id: 'optTitle', type: 'text', maxlength: 120 }); title.value = info.title;
    const consent = checkbox('I am authorized to transform this local project. Compile as data only; do not run npm scripts/plugins/configs.', 'compileConsent', optionsBox);
    const previewConsent = checkbox('Also run this trusted project after compile: I explicitly consent to isolated code execution.', 'compilePreviewConsent', optionsBox);
    const controls = node('div', null, viewer, { class: 'tagrow' }), log = node('pre', 'Awaiting explicit compile consent.', viewer, { id: 'compileLog', class: 'log section' }), result = node('section', null, viewer, { id: 'compileResult', class: 'section' });
    async function compile(andPreview) {
      if (!consent.checked || (andPreview && !previewConsent.checked)) throw Error('Explicit compile consent and separate preview consent (when requested) are required');
      runner.stop(); result.replaceChildren(); log.textContent = 'Compiling reachable modules in an 8-second disposable worker. Project code is not executed here.'; message('Compiling local sources as data…');
      try {
        const payload = await runJob('compile', { project, options: { root: root.value, entry: entry.value, htmlEntry: htmlSelect.value, cssEntries: [...css.selectedOptions].map(o => o.value), tailwind: tailwind.checked, transpile: transpile.checked, inlineAssets: inline.checked, lucide: lucideOption.checked, title: title.value, compileConsent: consent.checked } });
        if (!payload || token !== view || generation !== session || disposed) return;
        log.textContent = 'Complete: ' + payload.stats.modules + ' reachable modules; no project execution in compiler. See warnings and separately consent to preview.';
        resultPanel(payload, result, { autoPreview: andPreview && previewConsent.checked }); message('Compilation complete. Output is unexecuted unless you requested a trusted preview.');
      } catch (error) { if (token === view && generation === session && !disposed) { log.textContent = 'Refused: ' + error.message; message(log.textContent, true); } }
    }
    const compileButton = button('Compile to single HTML5', 'compileBtn', controls, () => compile(false));
    const both = button('Compile & trusted preview', 'compilePreviewBtn', controls, () => compile(true));
    const enable = () => { compileButton.disabled = !consent.checked; both.disabled = !consent.checked || !previewConsent.checked; };
    const invalidate = () => { stopAll(); result.replaceChildren(); log.textContent = 'Options changed; prior output invalidated.'; enable(); };
    optionsBox.addEventListener('input', invalidate); optionsBox.addEventListener('change', invalidate); enable();
    root.addEventListener('change', () => { for (const s of [entry, htmlSelect, css]) for (const o of s.options) o.disabled = !!o.value && !o.value.startsWith(root.value); const first = [...entry.options].find(o => !o.disabled); if (first) entry.value = first.value; htmlSelect.value = ''; });
    node('p', 'Localized imports: React/ReactDOM 19.2.6, react JSX runtimes, clsx 2.1.1, tailwind-merge 3.4.0; optional Lucide 0.468.0. Other npm/Node packages, incompatible declared React versions, CSS Modules, import.meta, top-level await, computed import/require and executable build configs are refused with diagnostics, not replaced with CDN guesses.', viewer, { class: 'small muted section' });
  }
  function renderExport(preselected = '') {
    if (!projects.length) return empty('Export'); begin('Export'); node('h2', 'Inline local HTML / CSS / assets / classic scripts', viewer);
    chooseProject(viewer, 'exportProject', () => renderExport());
    const project = projects[selected], info = infos[selected], token = view, generation = session;
    if (!info.htmlEntries.length) { node('p', 'No HTML entries. Use the module compiler for a source project.', viewer); return; }
    const optionsBox = node('section', null, viewer, { class: 'step' });
    const root = select('Project root', 'exportRoot', optionsBox, info.rootCandidates.map(r => ({ value: r, label: r || '(archive root)' })), info.root);
    const entry = select('HTML entry', 'entrySelect', optionsBox, info.htmlEntries.map(n => ({ value: n, label: n })), preselected || info.htmlEntries[0]);
    const consent = checkbox('I am authorized to inline these local assets/scripts into a plaintext consent-gated offline export. Do not execute it yet.', 'exportConsent', optionsBox);
    const result = node('section', null, viewer, { id: 'compileResult' });
    const b = button('Build isolated HTML export', 'dlChosen', optionsBox, async () => {
      if (!consent.checked) throw Error('Explicit inlining consent is required'); message('Inlining local assets in a bounded worker…'); result.replaceChildren(); runner.stop();
      try {
        const payload = await runJob('repair', { project, options: { root: root.value, entry: entry.value, title: entry.value.split('/').at(-1).replace(/\.html?$/iu, ''), inlineAssets: true, tailwind: false, compileConsent: consent.checked } });
        if (!payload || token !== view || generation !== session || disposed) return;
        resultPanel(payload, result); message('Local HTML export prepared, not executed. Inspect warnings, then explicitly download or consent to preview.');
      } catch (error) { if (token === view && !disposed) message('Refused: ' + error.message, true); }
    }); b.disabled = true;
    const invalidate = () => { stopAll(); result.replaceChildren(); b.disabled = !consent.checked; };
    optionsBox.addEventListener('input', invalidate); optionsBox.addEventListener('change', invalidate);
    node('p', 'Modules/TSX require the module compiler. No remote downloads or fabricated missing assets. Recursive local CSS imports and url() assets are bounded; unsupported imports/srcset/async scripts fail explicitly. Navigation metadata/frames are suppressed, inline handlers become listeners; this is neither universal fidelity nor hostile-code sanitization.', viewer, { class: 'small warn section' });
  }
  function renderQuine() {
    begin('Quine'); node('h2', 'Quine · clean offline viewer', viewer);
    node('p', 'This self-download is the pristine app captured before any imports. It excludes projects, source text, compile results and session state. It still includes the pinned tools and full notices. Project exports use their separate explicit plaintext route.', viewer);
    button('Download offline viewer (no session)', 'dlQ', viewer, () => download(pristine, 'quine-viewer.local.html'));
    button('Copy clean viewer source', 'cpQ', viewer, async () => { if (!navigator.clipboard?.writeText) throw Error('Clipboard is unavailable; use Download'); await navigator.clipboard.writeText(pristine); message('Copied pristine app source; no session'); }); pre(pristine);
  }
  const actions = { showCompilerBtn: renderCompiler, showDiagnosticsBtn: () => renderAudit(true), showStructureBtn: renderStructure, showExportBtn: () => renderExport(), showAuditBtn: () => renderAudit(false), showQuineBtn: renderQuine };
  for (const [id, action] of Object.entries(actions)) $(id).addEventListener('click', () => { if (disposed || paused) return; Promise.resolve().then(action).catch(error => message('Refused: ' + error.message, true)); });
  $('fileInput').addEventListener('change', event => { if (!disposed && !paused) void load([...event.target.files]); });
  $('searchBox').addEventListener('input', renderFiles);
  $('menuBtn').addEventListener('click', () => { const open = $('sidebar').classList.toggle('open'); $('overlay').classList.toggle('visible', open); $('menuBtn').setAttribute('aria-expanded', String(open)); if (open) $('searchBox').focus(); });
  $('overlay').addEventListener('click', closeSidebar); document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSidebar(); stopAll('Canceled pending work / stopped preview'); } });
  for (const type of ['dragenter', 'dragover', 'dragleave', 'drop']) $('dropzone').addEventListener(type, event => { event.preventDefault(); $('dropzone').classList.toggle('drag', type === 'dragenter' || type === 'dragover'); if (type === 'drop' && !disposed && !paused) void load([...event.dataTransfer.files]); });
  $('quine-stop').addEventListener('click', () => stopAll('Canceled pending work / stopped preview; previous imported projects retained'));
  $('quine-clear').addEventListener('click', () => { if (disposed || paused) return; stopAll(); revokeAll(); session++; projects = []; infos = []; selected = 0; $('searchBox').value = ''; $('fileInput').value = ''; renderFiles(); renderWelcome(); message('Cleared imported session/output. Existing downloaded files are not erased.'); });
  document.addEventListener('visibilitychange', () => { paused = document.hidden; if (paused) { stopAll('Pending work / preview stopped while hidden'); revokeAll(); } });
  window.addEventListener('pagehide', event => { paused = true; stopAll(); revokeAll(); if (!event.persisted) { disposed = true; $('fileInput').disabled = true; } });
  window.addEventListener('pageshow', event => { if (event.persisted && !disposed) { paused = false; message('Restored unstarted; previews/jobs were canceled.'); } });
  renderFiles(); renderWelcome(); document.body.dataset.quineReady = 'true'; document.body.dataset.quineBusy = 'false'; message('Local review ready. No project loaded or executed; no startup network or persistent storage.');
}
