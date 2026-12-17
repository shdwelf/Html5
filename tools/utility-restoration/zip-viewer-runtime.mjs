/** Reviewed local runtime for the retained ZIP audit/viewer shell. All archive
 * parsing runs in a disposable worker (shared quine-core data-only parser) with a
 * hard deadline; projects are inert bytes here, never executed, stored or sent.
 * The builder injects the authored core source as `createZipViewerCore.source`. */
export function installZipViewer({ createZipViewerCore, limits, workerUrlFactory }) {
  const $ = id => document.getElementById(id);
  const ui = {
    fileInput: $('fileInput'), dropzone: $('dropzone'), zipSummary: $('zipSummary'), fileList: $('fileList'),
    searchBox: $('searchBox'), sidebar: $('sidebar'), toggle: $('toggleSidebarBtn'), viewer: $('viewer'),
    statusbar: $('statusbar'), selected: $('selectedPath'), stop: $('zip-stop'), clear: $('zip-clear'),
    buttons: { diagnostics: $('showDiagnosticsBtn'), structure: $('showStructureBtn'), linked: $('showLinkedPreviewBtn'), export: $('showExportBtn'), audit: $('showAuditBtn') }
  };
  for (const [key, node] of Object.entries({ ...ui, ...ui.buttons })) if (!node) throw Error('Missing retained ZIP viewer control: ' + key);
  const text = new TextDecoder('utf-8', { fatal: true });
  const encoder = new TextEncoder();
  const core = createZipViewerCore();
  core.source = createZipViewerCore.source;
  const PANEL = '<div class="summary">'
    + '<div class="card"><strong>Purpose</strong><p class="small muted">Browse ZIP contents locally, detect workspace/project structure, audit HTML5 readiness, preview files inertly, and download repaired standalone HTML.</p></div>'
    + '<div class="card"><strong>Audit support</strong><p class="small muted">Checks for HTML5 doctype, charset, viewport, title, external dependencies, inline asset repair potential, and likely offline blockers.</p></div>'
    + '<div class="card"><strong>Export support</strong><p class="small muted">Choose a detected HTML entry point and download a repaired standalone HTML file with internal assets inlined as data URLs.</p></div>'
    + '<div class="card"><strong>Review limits</strong><p class="small muted">Parsing is bounded and fail-closed; previews suppress handlers/navigation. Not hostile-archive containment, security audit or release approval.</p></div>'
    + '</div><p>Select a file from the left after loading a ZIP.</p>';
  ui.viewer.innerHTML = PANEL;

  const state = { zip: null, files: [], structure: null, selected: -1, urls: new Set(), timer: 0, job: 0, previewFrame: null };
  if (document.body) document.body.dataset.zipBusy = 'false';
    const report = message => { ui.statusbar.textContent = message; delete ui.statusbar.dataset.error; };
  const failReport = message => { ui.statusbar.textContent = 'Failed: ' + message; ui.statusbar.dataset.error = 'true'; };
  const busy = on => { for (const button of [...Object.values(ui.buttons), ui.fileInput.parentElement]) button.disabled = on; ui.stop.disabled = !on; };
  ui.stop.disabled = true;
  busy(false); renderList(); renderSummary();

  function makeWorkerUrl() {
    if (workerUrlFactory) return workerUrlFactory();
    const source = '(' + workerMain.toString() + ')(' + JSON.stringify(createZipViewerCore.source) + ');';
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    state.urls.add(url);
    return url;
  }

  function runWorker(bytes, timeoutMs = 8000) {
    return new Promise((resolvePromise, rejectPromise) => {
      const job = ++state.job;
      let worker, settled = false;
      const finish = (fn, value) => { if (settled || job !== state.job) return; settled = true; clearTimeout(state.timer); try { worker?.terminate(); } catch { /* worker teardown */ } fn(value); };
      const deadline = setTimeout(() => finish(rejectPromise, Error('Archive operation exceeded its ' + timeoutMs / 1000 + '-second hard deadline')), timeoutMs);
      state.timer = Number(deadline);
      try {
        worker = new Worker(makeWorkerUrl());
      } catch (error) { finish(rejectPromise, error); return; }
      worker.onmessage = event => { const m = event.data || {}; m.ok ? finish(resolvePromise, m.project) : finish(rejectPromise, Error(m.error || 'Worker failure')); };
      worker.onerror = event => finish(rejectPromise, Error(event.message || 'Worker error'));
      worker.postMessage({ bytes }, [bytes.buffer]);
    });
  }

  function stopWork(note = 'Canceled; archive session cleared') {
    state.job++; clearTimeout(state.timer);
  for (const url of state.urls) URL.revokeObjectURL(url);
  state.urls.clear();
  if (state.previewFrame) { state.previewFrame.remove(); state.previewFrame = null; }
  if (document.body) document.body.dataset.zipBusy = 'false';
    state.zip = null; state.files = []; state.structure = null; state.selected = -1;
    ui.fileInput.value = ''; ui.searchBox.value = '';
    ui.selected.textContent = 'No file selected';
    ui.viewer.innerHTML = PANEL;
    renderSummary(); renderList(); busy(false); report(note);
  }

  async function loadFiles(list) {
    const files = [...list];
    if (files.length !== 1 || !/\.zip$/iu.test(files[0].name)) { failReport('Choose exactly one .zip file (bounded local review).'); return; }
    stopWork('Ready');
    if (files[0].size > limits.inputBytes) { failReport('ZIP input exceeds the 16 MiB bound.'); return; }
    busy(true); report('Parsing archive as inert data…');
    if (document.body) document.body.dataset.zipBusy = 'true';
    try {
      const bytes = new Uint8Array(await files[0].arrayBuffer());
      const parsed = await runWorker(bytes);
      state.zip = files[0].name;
      state.files = parsed.files.map((f, index) => ({ ...f, index }));
      state.structure = analyzeStructure(state.zip, parsed.files);
      renderSummary(); renderList(); showStructure();
      report('Parsed ' + state.files.length + ' file(s), ' + parsed.expandedBytes + ' expanded bytes. Archive is inert; choose a tool.');
    } catch (error) { failReport(String(error.message || error)); renderSummary(); renderList(); }
    finally { busy(false); if (document.body) document.body.dataset.zipBusy = 'false'; }
  }

  const escapeHtml = value => String(value).replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const extName = name => (name.includes('.') ? name.split('.').at(-1) : '').toLowerCase();
  const baseName = name => name.split('/').at(-1);
  const mimeOf = name => core.mime(name);
  const isText = f => /\.(?:txt|md|markdown|json|xml|svg|css|m?js|ts|jsx|tsx|csv|ya?ml|toml|ini|py|rb|go|rs|java|c|h|sh|log)$/iu.test(f.name);
  const isHtml = f => /\.(?:html?|xhtml)$/iu.test(f.name);
  const isImage = f => /\.(?:png|jpe?g|gif|webp|bmp|avif|svg|ico)$/iu.test(f.name);
  function decode(bytes, label) { try { return text.decode(bytes); } catch { throw Error(label + ' is not valid UTF-8'); } }

  function renderSummary() {
    if (!state.zip) { ui.zipSummary.textContent = 'No ZIP loaded yet.'; return; }
    const total = state.files.reduce((n, f) => n + f.bytes.length, 0);
    ui.zipSummary.innerHTML = '<div><strong>' + escapeHtml(state.zip) + '</strong></div>'
      + '<div><strong>Files:</strong> ' + state.files.length + '</div>'
      + '<div><strong>Expanded bytes:</strong> ' + total + ' / ' + limits.expandedBytes + '</div>'
      + '<div class="muted small">Verified CRCs, paths, bounds and structure in a bounded worker.</div>';
  }
  function renderList() {
    const query = ui.searchBox.value.trim().toLowerCase();
    const rows = state.files.filter(f => !query || f.name.toLowerCase().includes(query));
    if (!rows.length) { ui.fileList.innerHTML = state.files.length ? '<div class="muted" style="padding:12px">No matching files.</div>' : ''; return; }
    ui.fileList.replaceChildren(...rows.map(f => {
      const button = document.createElement('button'); button.type = 'button';
      button.className = 'file-item' + (f.index === state.selected ? ' active' : '');
      const title = document.createElement('div'); const strong = document.createElement('strong'); strong.textContent = baseName(f.name); title.append(strong);
      const sub = document.createElement('div'); sub.className = 'small muted'; sub.textContent = f.name + ' · ' + f.bytes.length + ' B';
      button.append(title, sub);
      button.addEventListener('click', () => { state.selected = f.index; renderList(); openFile(f); });
      return button;
    }));
  }

  function analyzeStructure(zipName, files) {
    const names = files.map(f => f.name);
    const byDir = new Map();
    for (const name of names) {
      const top = name.includes('/') ? name.split('/')[0] : '(root)';
      byDir.set(top, (byDir.get(top) || 0) + 1);
    }
    const has = re => files.some(f => re.test(f.name));
    const pkg = files.find(f => /(?:^|\/)package\.json$/iu.test(f.name));
    let frameworks = [], ecosystem = 'Generic static/web workspace';
    if (pkg) {
      ecosystem = 'Node/JavaScript project';
      let meta = {}; try { meta = JSON.parse(decode(pkg.bytes, pkg.name)); } catch { meta = {}; }
      const deps = { ...meta.devDependencies, ...meta.dependencies };
      for (const [key, label] of [['next', 'Next.js'], ['react', 'React'], ['vue', 'Vue'], ['@angular/core', 'Angular'], ['svelte', 'Svelte'], ['vite', 'Vite'], ['electron', 'Electron']]) if (Object.hasOwn(deps, key)) frameworks.push(label);
    }
    if (has(/(?:^|\/)pyproject\.toml$/iu) || has(/(?:^|\/)requirements\.txt$/iu)) ecosystem = ecosystem === 'Generic static/web workspace' ? 'Python project' : ecosystem + ' + Python';
    if (has(/\.go$/u) || has(/(?:^|\/)go\.mod$/u)) ecosystem = ecosystem === 'Generic static/web workspace' ? 'Go project' : ecosystem + ' + Go';
    const htmlFiles = files.filter(f => isHtml(f));
    let entryPoints = names.filter(n => /(?:^|\/)index\.html$/iu.test(n)).slice(0, 10);
    if (!entryPoints.length) entryPoints = htmlFiles.slice(0, 10).map(f => f.name);
    const counts = kind => files.filter(f => kind(f)).length;
    return { zipName, ecosystem, frameworks, entryPoints, fileCount: files.length,
      html: counts(isHtml), scripts: counts(f => /\.(?:m?js|jsx|tsx?)$/iu.test(f.name)), styles: counts(f => /\.css$/iu.test(f.name)), images: counts(isImage),
      folders: [...byDir.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10) };
  }

  function analyzeHtmlRefs(source) {
    const external = [], absolute = [], moduleScripts = (source.match(/<script[^>]*type=["']module["']/giu) || []).length;
    const fetchCalls = (source.match(/\bfetch\s*\(/gu) || []).length + (source.match(/\bXMLHttpRequest\b/gu) || []).length;
    const doc = new DOMParser().parseFromString(source, 'text/html');
    for (const node of doc.querySelectorAll('[src],[href]')) {
      for (const attr of ['src', 'href']) {
        const value = node.getAttribute(attr);
        if (!value || value.startsWith('#') || value.startsWith('data:')) continue;
        if (/^(?:https?:)?\/\//iu.test(value)) external.push(value);
        else if (value.startsWith('/')) absolute.push(value);
      }
    }
    return { external, absolute, moduleScripts, fetchCalls, title: doc.querySelector('title')?.textContent?.trim() || '' };
  }

  function auditHtml(f) {
    const source = decode(f.bytes, f.name);
    const refs = analyzeHtmlRefs(source);
    const flags = [], warnings = [], suggestions = [];
    let score = 100;
    const checks = [
      [/^\s*<!doctype html>/iu, 'HTML5 doctype present', 'Missing HTML5 doctype', 'Add <!DOCTYPE html> at the top of the document.', 15],
      [/<meta[^>]+charset=/iu, 'Charset found', 'Missing charset declaration', 'Add <meta charset="utf-8">.', 8],
      [/<meta[^>]+name=["']viewport["']/iu, 'Viewport found', 'Missing viewport meta', 'Add a responsive viewport meta tag.', 8],
      [/<title>[^<]+<\/title>/iu, 'Title found', 'Missing or empty title', 'Add a descriptive <title>.', 6]
    ];
    for (const [re, ok, warn, fix, cost] of checks) { if (re.test(source)) flags.push(ok); else { score -= cost; warnings.push(warn); suggestions.push(fix); } }
    if (refs.external.length) { score -= Math.min(25, refs.external.length * 5); warnings.push(refs.external.length + ' external resource reference(s)'); suggestions.push('Bundle CDN resources locally for offline use.'); }
    if (refs.absolute.length) { score -= Math.min(15, refs.absolute.length * 3); warnings.push(refs.absolute.length + ' absolute/root path reference(s)'); suggestions.push('Convert root paths to relative paths.'); }
    if (refs.moduleScripts) { score -= 6; warnings.push(refs.moduleScripts + ' module script(s) may be restricted under file://'); suggestions.push('Serve via local HTTP or bundle scripts for offline use.'); }
    if (refs.fetchCalls) { score -= 4; warnings.push(refs.fetchCalls + ' runtime fetch/XHR reference(s) cannot work offline'); suggestions.push('Inline required data or keep the network dependency explicit.'); }
    const inlineable = countInlineable(f, source);
    flags.push(inlineable + ' internal asset(s) can likely be inlined');
    if (!inlineable) warnings.push('No internal linked assets were found to inline');
    score = Math.max(0, score);
    const summary = score >= 80 ? 'Strong HTML5/offline readiness.' : score >= 50 ? 'Moderate issues detected for offline HTML5 preview.' : 'Significant issues detected; repaired export may still be partial.';
    return { score, summary, flags, warnings, suggestions, refs };
  }

  function resolveZipPath(fromPath, rel) {
    const clean = rel.split('#')[0].split('?')[0];
    const parts = clean.startsWith('/') ? [] : fromPath.split('/').slice(0, -1);
    for (const part of clean.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') { if (!parts.length) return null; parts.pop(); } else parts.push(part);
    }
    return parts.join('/');
  }
  const byName = new Map();
  function indexFiles() { byName.clear(); for (const f of state.files) byName.set(f.name, f); }
  function findAsset(from, ref) {
    if (!byName.size) indexFiles();
    const target = resolveZipPath(from, ref);
    return target === null ? undefined : byName.get(target);
  }
  function countInlineable(f, source) {
    let count = 0;
    for (const match of source.matchAll(/(?:src|href)=["']([^"']+)["']/giu)) {
      const ref = match[1];
      if (!ref || /^(?:https?:)?\/\//iu.test(ref) || ref.startsWith('data:') || ref.startsWith('#') || ref.startsWith('mailto:') || ref.startsWith('tel:')) continue;
      if (findAsset(f.name, ref)) count++;
    }
    return count;
  }

  function repairDocument(f, { inline }) {
    const source = decode(f.bytes, f.name);
    const doc = new DOMParser().parseFromString(source, 'text/html');
    let mapped = 0, external = 0;
    for (const node of doc.querySelectorAll('script,iframe,frame,frameset,object,embed,form,base,noscript>iframe')) { node.remove(); }
    for (const node of doc.querySelectorAll('link[rel="modulepreload"],link[rel="preload"]')) node.remove();
    for (const node of doc.querySelectorAll('*')) {
      for (const attribute of [...node.attributes]) {
        const name = attribute.name.toLowerCase(), value = attribute.value;
        if (name.startsWith('on')) { node.removeAttribute(attribute.name); continue; }
        if (!['src', 'href', 'xlink:href'].includes(name)) continue;
        if (/^\s*javascript:/iu.test(value)) { node.removeAttribute(attribute.name); continue; }
        if (/^(?:https?:)?\/\//iu.test(value)) { external++; if (node.tagName === 'A') { node.removeAttribute(attribute.name); } continue; }
        if (value.startsWith('data:') || value.startsWith('#') || value.startsWith('mailto:') || value.startsWith('tel:')) continue;
        const asset = findAsset(f.name, value);
        if (asset) {
          const type = mimeOf(asset.name);
          if (inline) node.setAttribute(attribute.name, core.dataUrl(asset.bytes, type));
          else { const url = URL.createObjectURL(new Blob([asset.bytes], { type })); state.urls.add(url); node.setAttribute(attribute.name, url); }
          mapped++;
        }
      }
    }
    for (const style of doc.querySelectorAll('style')) style.textContent = style.textContent.replace(/@import[^;]+;?/giu, '/* removed @import */');
    return { html: '<!DOCTYPE html>\n' + doc.documentElement.outerHTML, mapped, external };
  }

  function download(name, textBytes, type = 'text/html') {
    const url = URL.createObjectURL(new Blob([textBytes], { type }));
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => { URL.revokeObjectURL(url); state.urls.delete(url); }, 4000);
  }
  const exportName = path => baseName(path).replace(/\.(?:html?|xhtml)$/iu, '') + '.offline.repaired.html';

  function statusBar(textValue, isError = false) { isError ? failReport(textValue) : report(textValue); }

  function openFile(f) {
    ui.selected.textContent = state.zip + ' / ' + f.name;
    try {
      if (isHtml(f)) return void showHtmlDetail(f);
      if (isImage(f)) {
        const url = URL.createObjectURL(new Blob([f.bytes], { type: mimeOf(f.name) })); state.urls.add(url);
        ui.viewer.innerHTML = '<h3>Image preview (inert)</h3><p class="small muted">' + escapeHtml(mimeOf(f.name)) + ' · ' + f.bytes.length + ' bytes</p><img class="zip-image" alt="' + escapeHtml(f.name) + '" src="' + url + '">';
        return void statusBar('Image preview is a local blob; nothing executed.');
      }
      if (isText(f)) return void showSource(f, decode(f.bytes, f.name));
      showBinary(f);
    } catch (error) { failReport(String(error.message || error)); }
  }

  function showSource(f, source) {
    const pre = document.createElement('pre'); pre.textContent = source;
    const head = document.createElement('h3'); head.textContent = /\.json$/iu.test(f.name) ? 'JSON source' : 'Source preview';
    ui.viewer.replaceChildren(head, pre);
    statusBar('Inert source view; ' + f.bytes.length + ' bytes.');
  }

  function showBinary(f) {
    const info = identify(f);
    ui.viewer.innerHTML = '<h3>Binary file identification</h3><table>'
      + row('ZIP', state.zip) + row('Path', f.name) + row('Detected type', info.type) + row('Confidence', info.confidence) + row('Reason', info.reason) + row('Size', f.bytes.length + ' bytes') + '</table>';
    statusBar('Binary identified locally; nothing executed.');
  }
  const row = (k, v) => '<tr><th>' + escapeHtml(k) + '</th><td>' + escapeHtml(v) + '</td></tr>';
  function identify(f) {
    const b = f.bytes;
    const sig = [...b.slice(0, 12)].map(v => v.toString(16).padStart(2, '0')).join(' ');
    const starts = hex => sig.startsWith(hex);
    if (starts('89 50 4e 47')) return { type: 'PNG image', confidence: 'high', reason: 'PNG magic bytes' };
    if (starts('ff d8 ff')) return { type: 'JPEG image', confidence: 'high', reason: 'JPEG magic bytes' };
    if (starts('47 49 46 38')) return { type: 'GIF image', confidence: 'high', reason: 'GIF magic bytes' };
    if (starts('25 50 44 46')) return { type: 'PDF document', confidence: 'high', reason: 'PDF magic bytes' };
    if (starts('00 61 73 6d')) return { type: 'WebAssembly module', confidence: 'high', reason: 'WASM magic bytes' };
    if (starts('50 4b 03 04') || starts('50 4b 05 06')) return { type: 'ZIP archive', confidence: 'high', reason: 'ZIP magic bytes' };
    if (starts('4d 5a')) return { type: 'Windows executable', confidence: 'high', reason: 'MZ executable signature' };
    if (starts('1f 8b')) return { type: 'gzip data', confidence: 'high', reason: 'gzip magic bytes' };
    const ext = extName(f.name);
    return { type: ext ? ext.toUpperCase() + ' file' : 'Unknown binary file', confidence: 'low', reason: ext ? 'Extension-based guess' : 'No known extension or signature detected' };
  }

  function auditCard(f, audit) {
    return '<div class="card ' + (audit.score >= 80 ? 'audit-good' : audit.score >= 50 ? 'audit-warn' : 'audit-bad') + '" style="margin-bottom:12px">'
      + '<div class="tagrow" style="justify-content:space-between;align-items:center;margin-bottom:8px"><strong>' + escapeHtml(f.name) + '</strong><span class="badge">Score ' + audit.score + '/100</span></div>'
      + '<div class="small muted" style="margin-bottom:8px">' + escapeHtml(audit.summary) + '</div>'
      + '<div>' + audit.flags.map(v => '<span class="pill">' + escapeHtml(v) + '</span>').join('') + '</div></div>';
  }
  function auditDetails(audit) {
    return '<table><tr><th>Summary</th><td>' + escapeHtml(audit.summary) + '</td></tr>'
      + '<tr><th>Flags</th><td>' + (audit.flags.map(escapeHtml).join('<br>') || '<span class="muted">No flags</span>') + '</td></tr>'
      + '<tr><th>Warnings</th><td>' + (audit.warnings.map(escapeHtml).join('<br>') || '<span class="muted">No warnings</span>') + '</td></tr>'
      + '<tr><th>Fix suggestions</th><td>' + (audit.suggestions.map(escapeHtml).join('<br>') || '<span class="muted">No suggestions</span>') + '</td></tr></table>';
  }

  function showHtmlDetail(f) {
    const audit = auditHtml(f);
    const preview = repairDocument(f, { inline: false });
    ui.viewer.innerHTML = '<h3>HTML5 preview + audit</h3><div class="summary">'
      + '<div class="card"><strong>Audit score</strong><div class="small ' + (audit.score >= 80 ? 'ok' : audit.score >= 50 ? 'warn' : 'danger') + '">' + audit.score + '/100</div></div>'
      + '<div class="card"><strong>External resources</strong><div class="small ' + (audit.refs.external.length ? 'warn' : 'muted') + '">' + audit.refs.external.length + '</div></div>'
      + '<div class="card"><strong>Assets mapped</strong><div class="small muted">' + preview.mapped + '</div></div></div>'
      + '<div id="zip-preview-host" class="zip-preview-wrap"></div>'
      + '<div class="section"><h3>Audit details</h3>' + auditDetails(audit) + '</div>';
    const host = $('zip-preview-host');
    const parsed = new DOMParser().parseFromString(preview.html, 'text/html');
    host.append(...parsed.body.childNodes);
    statusBar('Inert preview: scripts, handlers, forms and navigation suppressed; ' + preview.mapped + ' internal asset(s) mapped, ' + preview.external + ' external reference(s) stripped.');
  }

  function showAudit() {
    if (!state.zip) return void failReport('Load a ZIP first.');
    const htmlFiles = state.files.filter(f => isHtml(f));
    const audits = htmlFiles.map(f => ({ f, audit: auditHtml(f) }));
    const avg = audits.length ? Math.round(audits.reduce((n, a) => n + a.audit.score, 0) / audits.length) : 0;
    ui.viewer.innerHTML = '<h2>HTML5 audit</h2><div class="summary">'
      + '<div class="card"><strong>HTML files audited</strong><div class="small muted">' + audits.length + '</div></div>'
      + '<div class="card"><strong>Average score</strong><div class="small ' + (avg >= 80 ? 'ok' : avg >= 50 ? 'warn' : 'danger') + '">' + avg + '/100</div></div>'
      + '<div class="card"><strong>Repairable entries</strong><div class="small muted">' + exportableEntries().length + '</div></div></div>'
      + '<p class="small muted">Audit checks HTML5 basics and offline readiness; previews and exports remain inert.</p>'
      + (audits.length ? audits.map(a => auditCard(a.f, a.audit)).join('') : '<p class="warn">No HTML files found to audit.</p>');
    ui.selected.textContent = 'HTML5 audit';
    statusBar(audits.length ? 'Audited ' + audits.length + ' HTML file(s).' : 'No HTML files in this archive.');
  }

  function showDiagnostics() {
    if (!state.zip) return void failReport('Load a ZIP first.');
    const findings = [];
    for (const f of state.files.filter(f => isHtml(f)).slice(0, 50)) {
      const refs = analyzeHtmlRefs(decode(f.bytes, f.name));
      if (refs.external.length || refs.absolute.length || refs.moduleScripts || refs.fetchCalls) findings.push({ f, refs });
    }
    ui.viewer.innerHTML = '<h2>Offline diagnostics</h2><p class="small muted">Common offline blockers: external dependencies, absolute paths, module/fetch restrictions and source-only projects.</p>'
      + (findings.length ? findings.map(({ f, refs }) => '<div class="card audit-warn" style="margin-bottom:10px"><div><strong>' + escapeHtml(f.name) + '</strong></div>'
        + '<div class="small warn">External refs: ' + refs.external.length + ', absolute/root refs: ' + refs.absolute.length + ', module scripts: ' + refs.moduleScripts + ', fetch/XHR: ' + refs.fetchCalls + '</div></div>').join('')
        : '<p class="muted">No obvious external, absolute-path, module or fetch issues found in scanned HTML files.</p>');
    ui.selected.textContent = 'Offline diagnostics';
    statusBar(findings.length ? findings.length + ' file(s) have likely offline blockers.' : 'No blockers found.');
  }

  function showStructure() {
    if (!state.zip || !state.structure) return void failReport('Load a ZIP first.');
    const s = state.structure;
    ui.viewer.innerHTML = '<h2>Project structure</h2><p class="small muted">Detected from verified archive entries; metadata files are parsed as data only.</p>'
      + '<div class="card"><h3>' + escapeHtml(s.zipName) + '</h3><table>'
      + row('Ecosystem', s.ecosystem)
      + row('Frameworks', s.frameworks.join(', ') || 'None detected')
      + row('Likely entry points', s.entryPoints.join(' · ') || 'None detected')
      + row('Counts', s.fileCount + ' files; HTML ' + s.html + ', JS/TS ' + s.scripts + ', CSS ' + s.styles + ', images ' + s.images)
      + row('Top folders', s.folders.map(([name, count]) => name + ' (' + count + ')').join(' · '))
      + '</table></div>';
    ui.selected.textContent = 'Project structure';
  }

  function exportableEntries() {
    const seen = new Set(); const out = [];
    for (const name of state.structure?.entryPoints || []) {
      const f = state.files.find(file => file.name === name && isHtml(file));
      if (f && !seen.has(f.name)) { seen.add(f.name); out.push(f); }
    }
    for (const f of state.files.filter(file => isHtml(file))) if (!seen.has(f.name)) { seen.add(f.name); out.push(f); }
    return out;
  }

  function showExportChooser() {
    if (!state.zip) return void failReport('Load a ZIP first.');
    const choices = exportableEntries();
    ui.viewer.innerHTML = '<h2>Download repaired HTML</h2><p class="small muted">Internal assets are inlined as data URLs; scripts/handlers/forms are stripped for an inert offline copy.</p>'
      + (choices.length ? '<div class="card"><label for="zip-entry-select"><strong>Detected entry file</strong></label><div class="section"><select id="zip-entry-select" style="width:100%">'
        + choices.map((f, i) => '<option value="' + i + '">' + escapeHtml(f.name) + '</option>').join('') + '</select></div>'
        + '<div class="section tagrow"><button type="button" id="zip-export-preview">Preview selected entry</button><button type="button" id="zip-export-download">Download repaired HTML</button></div></div>'
        : '<p class="warn">No HTML entry points were detected for export.</p>');
    ui.selected.textContent = 'Download repaired HTML';
    $('zip-export-preview')?.addEventListener('click', () => { const f = choices[Number($('zip-entry-select').value)]; if (f) { state.selected = f.index; renderList(); openFile(f); } });
    $('zip-export-download')?.addEventListener('click', () => {
      const f = choices[Number($('zip-entry-select').value)]; if (!f) return;
      const repaired = repairDocument(f, { inline: true });
      download(exportName(f.name), repaired.html);
      statusBar('Downloaded ' + exportName(f.name) + ' · ' + repaired.mapped + ' asset(s) inlined, ' + repaired.external + ' external reference(s) stripped.');
    });
  }

  function showLinkedPreview() {
    if (!state.zip) return void failReport('Load a ZIP first.');
    const entry = exportableEntries()[0];
    if (!entry) return void failReport('No previewable HTML entry detected.');
    state.selected = entry.index; renderList(); openFile(entry);
  }

  // Retained shell controls.
  ui.toggle.addEventListener('click', () => {
    const collapsed = ui.sidebar.classList.toggle('collapsed');
    ui.toggle.textContent = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
    ui.toggle.setAttribute('aria-expanded', String(!collapsed));
  });
  ui.fileInput.addEventListener('change', event => loadFiles(event.target.files));
  for (const type of ['dragenter', 'dragover']) ui.dropzone.addEventListener(type, event => { event.preventDefault(); ui.dropzone.classList.add('drag'); });
  for (const type of ['dragleave', 'drop']) ui.dropzone.addEventListener(type, event => { event.preventDefault(); ui.dropzone.classList.remove('drag'); });
  ui.dropzone.addEventListener('drop', event => loadFiles(event.dataTransfer.files));
  ui.searchBox.addEventListener('input', renderList);
  ui.buttons.diagnostics.addEventListener('click', showDiagnostics);
  ui.buttons.structure.addEventListener('click', showStructure);
  ui.buttons.linked.addEventListener('click', showLinkedPreview);
  ui.buttons.export.addEventListener('click', showExportChooser);
  ui.buttons.audit.addEventListener('click', showAudit);
  ui.stop.addEventListener('click', () => stopWork());
  ui.clear.addEventListener('click', () => stopWork('Session cleared; no archive data retained'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopWork('Hidden tab: archive session cleared (no persistence)'); });
  window.addEventListener('pagehide', () => stopWork('Unloaded'));
}

/** Data-only worker: exact bounded quine-core ZIP parser, no DOM/network/storage. */
function workerMain(coreSource) {
  const factory = new Function(coreSource + '\nreturn createQuineCore;');
  const core = factory()();
  onmessage = async event => {
    try {
      const bytes = new Uint8Array(event.data.bytes);
      const parsed = await core.parseZip(bytes);
      const files = parsed.files.map(f => ({ name: f.name, bytes: f.bytes }));
      postMessage({ ok: true, project: { files, entryCount: parsed.entryCount, expandedBytes: parsed.expandedBytes } }, files.map(f => f.bytes.buffer));
    } catch (error) { postMessage({ ok: false, error: String(error && error.message || error) }); }
  };
}
