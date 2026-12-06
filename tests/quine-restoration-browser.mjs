import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { createQuineBuild } from '../tools/utility-restoration/quine.mjs';
import { ROOT } from '../tools/utility-restoration/common.mjs';
import { browserDeps, withBrowser } from './lib-browser.mjs';
import { observeUtilityDownloads } from './lib-utility-downloads.mjs';
import { makeZip, reactFiles, classicFiles } from './lib-quine-fixtures.mjs';
const deps = await browserDeps(); if (!deps) throw Error('Actual Chromium is mandatory; run npm ci.');
const parent = join(ROOT, '.cache/ordered-utilities/quine-viewer/browser'); await mkdir(parent, { recursive: true });
const work = await mkdtemp(join(parent, 'run-')), app = join(work, 'index.html');
await writeFile(app, createQuineBuild().get('index.html'), { mode: 0o600 });
const appUrl = pathToFileURL(app).href;
const fixturePaths = new Map();
for (const [name, data] of Object.entries({ 'react.zip': makeZip(reactFiles), 'classic.zip': makeZip(classicFiles),
  'one.zip': makeZip({ 'main.js': `document.getElementById('root').textContent='PROJECT_ONE';` }),
  'two.zip': makeZip({ 'main.js': `document.getElementById('root').textContent='PROJECT_TWO';` }),
  'unsupported.zip': makeZip({ 'main.js': `import x from '@unavailable/package';document.body.textContent=x;` }),
  'traversal.zip': makeZip({ '../escape.js': 'THIS MUST STAY DATA' }),
  'link.zip': makeZip([{ name: 'link', bytes: 'target', attrs: (0xa1ff << 16) >>> 0 }]),
  'bad-crc.zip': (() => { const zip = makeZip({ x: 'checksum required' }, { method: 0 }); zip[31] ^= 1; return zip; })(),
  'hostile.html': '<!doctype html><html><head><title>INERT_IMPORT_SENTINEL</title></head><body><img src="https://blocked.invalid/automatic" onerror="parent.pwned=1"><script>parent.pwned=1;throw Error("NO_AUTO_EXECUTION")</script></body></html>',
  "file 'quoted' <img onerror=pwned=1>.txt": 'INERT_FILENAME_TEXT',
})) { const path = join(work, name); await writeFile(path, data); fixturePaths.set(name, path); }
let browser;
async function boot({ location = appUrl, product = false } = {}) {
  const context = await browser.createBrowserContext(), page = await context.newPage(), errors = [], requests = [], violations = [], consoles = [];
  page.setDefaultTimeout(6000); await page.setViewport({ width: 1280, height: 1000 });
  const directory = await mkdtemp(join(work, 'downloads-')), cdp = await page.createCDPSession(), downloads = observeUtilityDownloads(cdp, directory);
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: context.id, downloadPath: directory, eventsEnabled: true });
  page.on('pageerror', error => errors.push(error.message)); page.on('console', msg => { if (msg.type() === 'error') consoles.push(msg.text()); });
  page.on('dialog', async d => { errors.push('Unexpected project dialog'); await d.dismiss(); });
  await page.exposeFunction('quineViolation', value => violations.push(value));
  await page.evaluateOnNewDocument(() => {
    document.addEventListener('securitypolicyviolation', e => window.quineViolation({ directive: e.violatedDirective, blocked: e.blockedURI, top: self === top }));
    window.__storage = { reads: 0, writes: 0 }; const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    Storage.prototype.getItem = function (...args) { window.__storage.reads++; return get.apply(this, args); };
    Storage.prototype.setItem = function (...args) { window.__storage.writes++; return set.apply(this, args); };
    window.__urls = new Set(); const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
    URL.createObjectURL = blob => { const value = create.call(URL, blob); window.__urls.add(value); return value; };
    URL.revokeObjectURL = value => { window.__urls.delete(value); return revoke.call(URL, value); };
    const NativeWorker = Worker; window.__liveWorkers = new Set(); window.__heldWorkerMessages = []; window.__holdWorkerMessages = false; window.__stallNextWorker = false;
    window.Worker = class extends NativeWorker {
      constructor(value, options) {
        let testUrl = null;
        if (window.__stallNextWorker) { window.__stallNextWorker = false; testUrl = URL.createObjectURL(new Blob(['for(;;){}'], { type: 'text/javascript' })); }
        super(testUrl || value, options); this.testUrl = testUrl; window.__liveWorkers.add(this);
      }
      set onmessage(callback) { super.onmessage = event => { if (window.__holdWorkerMessages) window.__heldWorkerMessages.push(() => callback(event)); else callback(event); }; }
      get onmessage() { return super.onmessage; }
      terminate() { super.terminate(); window.__liveWorkers.delete(this); if (this.testUrl) { URL.revokeObjectURL(this.testUrl); this.testUrl = null; } }
    };
  });
  await page.setRequestInterception(true); page.on('request', request => {
    if (/^(?:file:|data:|blob:|about:)/u.test(request.url())) void request.continue().catch(() => {});
    else { requests.push(request.url()); void request.abort().catch(() => {}); }
  });
  await page.goto(location, { waitUntil: 'load' });
  if (product) await page.waitForFunction(() => document.getElementById('product-feedback')?.textContent.startsWith('Offline file ready'));
  else await page.waitForFunction(() => document.body.dataset.quineReady === 'true');
  return { page, context, directory, errors, requests, violations, consoles, saved: downloads.saved, async close({ expectedViolations = [], expectedErrors = [], allowSecurityConsole = false } = {}) {
    try {
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
      assert.equal(await page.evaluate(() => window.__urls.size), 0, 'owned worker/export URLs revoked'); assert.equal(await page.evaluate(() => window.__liveWorkers.size), 0, 'all owned workers terminated');
      assert.deepEqual(await page.evaluate(() => window.__storage), { reads: 0, writes: 0 });
      assert.deepEqual(errors, expectedErrors); assert.deepEqual(requests, [], 'no remote request attempts escape the policy');
      for (const v of violations) assert.ok(!v.top && expectedViolations.includes(v.directive), 'unexpected/parent CSP violation: ' + JSON.stringify(v));
      if (!expectedViolations.length) assert.deepEqual(violations, []);
      if (!allowSecurityConsole) assert.deepEqual(consoles, []);
    } finally { downloads.dispose(); await context.close(); }
  } };
}
const text = (page, selector) => page.$eval(selector, n => n.textContent);
async function clickVisible(page, selector) {
  await page.$eval(selector, n => n.scrollIntoView({ block: 'center', inline: 'nearest' }));
  await page.waitForFunction(selector => { const n = document.querySelector(selector), r = n.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.width > 0 && r.height > 0 && (hit === n || n.contains(hit)); }, {}, selector);
  await page.click(selector);
}
// A closing mobile sidebar still paints/hit-tests during its CSS transition.
// Wait for the real pointer target and completed view, not a fixed sleep or a
// forced DOM click that would skip a user's occlusion/navigation failure.
async function openCompiler(page) {
  await clickVisible(page, '#showCompilerBtn');
  await page.waitForSelector('#optTitle', { visible: true });
}
async function upload(page, ...names) { await (await page.$('#fileInput')).uploadFile(...names.map(n => fixturePaths.get(n) || n)); await page.waitForFunction(() => document.body.dataset.quineBusy === 'false'); }
async function load(page, ...names) { await upload(page, ...names); assert.match(await text(page, '#statusbar'), /^Loaded/u); }
async function compile(page, { html = true, preview = false } = {}) {
  await openCompiler(page); if (html) await page.select('#compilerHtml', 'demo/index.html');
  await page.click('#compileConsent'); if (preview) await page.click('#compilePreviewConsent');
  await page.click(preview ? '#compilePreviewBtn' : '#compileBtn');
  await page.waitForFunction(() => !!document.getElementById('previewConsent') || document.getElementById('statusbar').dataset.error === 'true');
  assert.match(await text(page, '#statusbar'), /Compilation complete/u); assert.ok(await page.$('#dlCompiledBtn'));
}
async function startPreview(page) { await page.click('#previewConsent'); await page.click('#previewCompiledBtn'); const frame = await (await page.$('iframe')).contentFrame(); assert.ok(frame); return frame; }
async function assertReact(frame) {
  await frame.waitForSelector('#counter'); assert.equal(await text(frame, '#counter'), 'Tally 7'); await frame.click('#counter'); assert.equal(await text(frame, '#counter'), 'Tally 8');
  await frame.click('#lazy'); await frame.waitForFunction(() => document.getElementById('lazy').textContent === 'lazy module ready');
  assert.equal(await text(frame, '#scope'), 'outer'); assert.equal(await frame.$eval('#counter', n => n.dataset.scope), 'inner');
  assert.equal(await text(frame, '#raw'), 'SYNTHETIC_PROJECT_ONLY <img src=x onerror=parent.pwned=1>');
  assert.equal(await frame.$('#raw img'), null); assert.ok(await frame.$('svg#icon path'));
  assert.deepEqual(await frame.$eval('#pixel', n => ({ width: n.naturalWidth, height: n.naturalHeight })), { width: 3, height: 2 });
  await frame.waitForFunction(() => getComputedStyle(document.querySelector('main')).padding === '16px');
  assert.equal(await frame.$eval('#counter', n => getComputedStyle(n).borderTopColor), 'rgb(12, 34, 56)');
}
await withBrowser(deps, async instance => {
  browser = instance;
  await test('complete original tool layout starts offline with no project/frame/worker/storage or remote dependencies', async () => {
    const r = await boot(), p = r.page;
    try {
      for (const id of ['showCompilerBtn', 'showDiagnosticsBtn', 'showStructureBtn', 'showExportBtn', 'showAuditBtn', 'showQuineBtn']) assert.ok(await p.$('#' + id));
      assert.equal(await p.$('iframe'), null); assert.equal(await p.evaluate(() => window.__liveWorkers.size), 0); assert.equal(await p.evaluate(() => window.__urls.size), 0);
      assert.match(await text(p, '#viewer'), /not a security scanner/u); assert.match(await text(p, '#statusbar'), /Local review ready/u);
    } finally { await r.close(); }
  });
  await test('ZIP, loose bytes, filtering, quotes/HTML-like filenames and HTML audit stay inert; diagnostics find real parsed references', async () => {
    const r = await boot(), p = r.page;
    try {
      await load(p, 'react.zip', 'hostile.html', "file 'quoted' <img onerror=pwned=1>.txt"); assert.equal(await p.$$eval('.file-item', n => n.length), 18);
      assert.equal(await p.$('iframe,#fileList img'), null); assert.equal(await p.evaluate(() => window.pwned), undefined);
      await p.$eval('#searchBox', n => { n.value = 'quoted'; n.dispatchEvent(new Event('input')); }); assert.equal(await p.$$eval('.file-item', n => n.length), 1);
      await p.click('.file-item'); assert.ok((await text(p, '#viewer')).includes('INERT_FILENAME_TEXT')); assert.equal(await p.$('#viewer img'), null);
      await p.click('#showDiagnosticsBtn'); await p.select('#auditProject', '1'); await p.waitForFunction(() => document.querySelector('#statusbar').textContent.startsWith('Static analysis complete'));
      assert.ok((await text(p, '#viewer')).includes('https://blocked.invalid/automatic')); assert.equal(await p.$('iframe'), null); assert.equal(await p.evaluate(() => window.pwned), undefined);
      await p.click('#showAuditBtn'); await p.waitForFunction(() => document.querySelector('#statusbar').textContent.startsWith('Static analysis complete')); assert.match(await text(p, '#viewer'), /Static compatibility/u);
    } finally { await r.close(); }
  });
  await test('actual TSX module graph, aliases/reexports/scopes, JSON/raw/PNG, Lucide and Tailwind work only after separate consent', async () => {
    const r = await boot(), p = r.page;
    try {
      await load(p, 'react.zip'); await openCompiler(p); assert.equal(await p.$eval('#compileBtn', n => n.disabled), true);
      await p.$eval('#compileBtn', n => n.dispatchEvent(new Event('click'))); assert.equal(await p.$('#dlCompiledBtn'), null); assert.match(await text(p, '#statusbar'), /Explicit compile consent/u);
      await compile(p); assert.equal(await p.$('iframe'), null); assert.equal(await p.$eval('#previewCompiledBtn', n => n.disabled), true);
      await p.$eval('#previewCompiledBtn', n => n.dispatchEvent(new Event('click'))); assert.equal(await p.$('iframe'), null);
      const frame = await startPreview(p); assert.equal(await p.$eval('iframe', n => n.getAttribute('sandbox')), 'allow-scripts');
      await assertReact(frame); assert.equal(await frame.evaluate(() => { try { parent.document.body.dataset.bad = 'bad'; return 'BAD'; } catch (e) { return e.name; } }), 'SecurityError');
      assert.equal(await p.evaluate(() => window.pwned), undefined);
    } finally { await r.close(); }
  });
  await test('real completed compiled-HTML download reopens fully offline, starts unexecuted, then runs the actual interactive app', async () => {
    const r = await boot(), p = r.page; let file;
    try {
      await load(p, 'react.zip'); await compile(p); const before = new Set(await readdir(r.directory)); await p.click('#dlCompiledBtn'); file = await r.saved(before, '.html');
      assert.ok(file.text.length > 1200000); assert.ok(file.text.includes('SYNTHETIC_PROJECT_ONLY')); assert.ok(file.text.includes('ISC License')); assert.equal(await p.$('iframe'), null);
      await p.waitForFunction(() => window.__urls.size === 0);
    } finally { await r.close(); }
    const reboot = await boot({ location: pathToFileURL(file.path).href, product: true }), page = reboot.page;
    try {
      assert.equal(await page.$('iframe'), null); assert.equal(await page.$eval('#product-start', n => n.disabled), true);
      await page.click('#product-consent'); await page.click('#product-start'); const frame = await (await page.$('iframe')).contentFrame(); await assertReact(frame);
      await page.click('#product-stop'); assert.equal(await page.$('iframe'), null);
    } finally { await reboot.close(); }
  });
  await test('real HTML/CSS/image/classic-script inlining and rewritten handlers survive an actual saved/offline reopened export', async () => {
    const r = await boot(), p = r.page; let file;
    try {
      await load(p, 'classic.zip'); await p.click('#showExportBtn'); assert.equal(await p.$eval('#dlChosen', n => n.disabled), true);
      await p.click('#exportConsent'); await p.click('#dlChosen'); await p.waitForSelector('#previewConsent'); assert.equal(await p.$('iframe'), null);
      const frame = await startPreview(p); await frame.waitForFunction(() => window.CLASSIC_SYNTHETIC_RUNS === 1);
      assert.equal(await text(frame, '#classic-value'), 'classic script ran'); await frame.click('#classic-button'); assert.equal(await text(frame, '#classic-button'), 'classic clicked');
      assert.equal(await frame.$eval('#classic-button', n => getComputedStyle(n).color), 'rgb(17, 34, 51)'); assert.equal(await frame.$eval('body', n => getComputedStyle(n).backgroundColor), 'rgb(240, 245, 250)');
      assert.equal(await frame.$eval('#classic-image', n => n.naturalWidth), 3);
      const before = new Set(await readdir(r.directory)); await p.click('#dlCompiledBtn'); file = await r.saved(before, '.html'); assert.ok(file.text.includes('data:image/png;base64,'));
    } finally { await r.close(); }
    const reboot = await boot({ location: pathToFileURL(file.path).href, product: true });
    try { await reboot.page.click('#product-consent'); await reboot.page.click('#product-start'); const frame = await (await reboot.page.$('iframe')).contentFrame(); await frame.waitForFunction(() => window.CLASSIC_SYNTHETIC_RUNS === 1); await frame.click('#classic-button'); assert.equal(await text(frame, '#classic-button'), 'classic clicked'); }
    finally { await reboot.close(); }
  });
  await test('multiple archives with identical paths are separate projects, and options/navigation invalidate prior executable output', async () => {
    const r = await boot(), p = r.page;
    try {
      await load(p, 'one.zip', 'two.zip'); await compile(p, { html: false }); let frame = await startPreview(p); await frame.waitForFunction(() => document.getElementById('root').textContent === 'PROJECT_ONE');
      await p.select('#compilerProject', '1'); assert.equal(await p.$('iframe,#dlCompiledBtn'), null);
      await p.click('#compileConsent'); await p.click('#compileBtn'); await p.waitForSelector('#previewConsent'); frame = await startPreview(p); await frame.waitForFunction(() => document.getElementById('root').textContent === 'PROJECT_TWO');
      const oldButton = await p.$('#dlCompiledBtn'); await p.$eval('#optTitle', n => { n.value = 'changed'; n.dispatchEvent(new Event('change', { bubbles: true })); });
      assert.equal(await p.$('iframe,#dlCompiledBtn'), null); const before = await readdir(r.directory); await oldButton.evaluate(n => n.click()); assert.deepEqual(await readdir(r.directory), before);
    } finally { await r.close(); }
  });
  await test('actual refused traversal/link/CRC imports leave prior projects intact and usable, never partial replacement or execution', async () => {
    const r = await boot(), p = r.page;
    try {
      await load(p, 'one.zip'); const summary = await text(p, '#zipSummary');
      for (const name of ['traversal.zip', 'link.zip', 'bad-crc.zip']) { await upload(p, name); assert.match(await text(p, '#statusbar'), /^Refused:/u); assert.equal(await text(p, '#zipSummary'), summary); assert.equal(await p.$$eval('.file-item', n => n.length), 1); assert.equal(await p.$('iframe'), null); }
      await compile(p, { html: false }); const frame = await startPreview(p); await frame.waitForFunction(() => document.getElementById('root').textContent === 'PROJECT_ONE');
    } finally { await r.close(); }
  });
  await test('unsupported actual compiler import is a visible inert error, not partial HTML, network fallback or a lost source session', async () => {
    const r = await boot(), p = r.page;
    try {
      await load(p, 'unsupported.zip'); await openCompiler(p); await p.click('#compileConsent'); await p.click('#compileBtn');
      await p.waitForFunction(() => document.getElementById('statusbar').dataset.error === 'true'); assert.match(await text(p, '#compileLog'), /Unsupported offline package: @unavailable\/package/u);
      assert.equal(await p.$('iframe,#dlCompiledBtn'), null); assert.equal(await p.$$eval('.file-item', n => n.length), 1); assert.equal(await p.evaluate(() => window.__liveWorkers.size), 0);
    } finally { await r.close(); }
  });
  await test('synthetically held REAL-worker messages cannot repopulate canceled imports or erase a newer pending worker/timer', async () => {
    const r = await boot(), p = r.page;
    try {
      await p.evaluate(() => { window.__holdWorkerMessages = true; }); await (await p.$('#fileInput')).uploadFile(fixturePaths.get('one.zip'));
      await p.waitForFunction(() => window.__heldWorkerMessages.length === 1); await p.click('#quine-clear'); assert.match(await text(p, '#zipSummary'), /^0 project/u);
      await (await p.$('#fileInput')).uploadFile(fixturePaths.get('two.zip')); await p.waitForFunction(() => window.__heldWorkerMessages.length === 2);
      await p.evaluate(() => window.__heldWorkerMessages[0]()); assert.equal(await p.$eval('body', n => n.dataset.quineBusy), 'true'); assert.match(await text(p, '#zipSummary'), /^0 project/u);
      await p.evaluate(() => { window.__holdWorkerMessages = false; window.__heldWorkerMessages[1](); }); await p.waitForFunction(() => document.querySelector('#statusbar').textContent.startsWith('Loaded'));
      assert.ok((await text(p, '#fileList')).includes('two.zip')); assert.equal((await text(p, '#fileList')).includes('one.zip'), false); assert.equal(await p.evaluate(() => window.__liveWorkers.size), 0);
      await compile(p, { html: false }); const frame = await startPreview(p); await frame.waitForFunction(() => document.getElementById('root').textContent === 'PROJECT_TWO');
    } finally { await r.close(); }
  });
  await test('a real synthetic infinite worker is cancelable and is forcibly terminated by the unchanged 8-second parent deadline', async () => {
    const r = await boot(), p = r.page;
    try {
      await p.evaluate(() => { window.__stallNextWorker = true; }); await (await p.$('#fileInput')).uploadFile(fixturePaths.get('one.zip')); await p.waitForFunction(() => document.body.dataset.quineBusy === 'true');
      await p.click('#quine-stop'); assert.equal(await p.evaluate(() => window.__liveWorkers.size), 0); assert.equal(await p.evaluate(() => window.__urls.size), 0);
      await p.evaluate(() => { window.__stallNextWorker = true; }); const start = performance.now(); await (await p.$('#fileInput')).uploadFile(fixturePaths.get('one.zip'));
      await p.waitForFunction(() => document.getElementById('statusbar').textContent.includes('8-second hard job limit'), { timeout: 10500 });
      const elapsed = performance.now() - start; assert.ok(elapsed >= 7500 && elapsed < 10500, String(elapsed)); assert.equal(await p.evaluate(() => window.__liveWorkers.size), 0); assert.equal(await p.evaluate(() => window.__urls.size), 0);
      assert.match(await text(p, '#zipSummary'), /^0 project/u); await load(p, 'two.zip');
    } finally { await r.close(); }
  });
  await test('independent synthetic hostile project proves opaque DOM, network/frame/worker/form/popup/top-navigation restrictions, not universal security', async () => {
    const file = join(work, 'restricted-synthetic.zip');
    await writeFile(file, makeZip({ 'main.js': `const checks={};try{parent.document.body.dataset.PWNED='yes';checks.parent='BAD'}catch(e){checks.parent=e.name}try{window.open('https://blocked.invalid/popup','_blank');checks.popup='attempted'}catch(e){checks.popup=e.name}try{top.location='https://blocked.invalid/top';checks.top='BAD'}catch(e){checks.top=e.name}try{const w=new Worker('data:text/javascript,postMessage(1)');w.onmessage=()=>{checks.workerRan=true};w.onerror=()=>{checks.workerBlocked=true;w.terminate()};checks.worker='pending async policy result'}catch(e){checks.worker=e.name;checks.workerBlocked=e.name==='SecurityError'}fetch('https://blocked.invalid/fetch').then(()=>checks.fetch='BAD',()=>checks.fetch='blocked');const img=new Image();img.src='https://blocked.invalid/image';const nested=document.createElement('iframe');nested.src='https://blocked.invalid/frame';document.body.append(nested);const form=document.createElement('form');form.action='https://blocked.invalid/form';document.body.append(form);form.submit();window.syntheticChecks=checks;document.getElementById('root').textContent='restrictions fixture ran';` }));
    const r = await boot(), p = r.page;
    try {
      await load(p, file); await compile(p, { html: false }); const frame = await startPreview(p); await frame.waitForFunction(() => window.syntheticChecks?.fetch === 'blocked' && window.syntheticChecks.workerBlocked === true);
      const result = await frame.evaluate(() => window.syntheticChecks); assert.equal(result.parent, 'SecurityError'); assert.equal(result.top, 'SecurityError'); assert.equal(result.workerBlocked, true, 'actual worker error, not constructor-return guessing'); assert.equal(result.workerRan, undefined, 'no worker message/code execution');
      assert.equal(await p.evaluate(() => document.body.dataset.PWNED), undefined); assert.equal(p.url(), appUrl); assert.equal(await p.$eval('iframe', n => n.sandbox.value), 'allow-scripts');
      assert.ok(r.violations.some(v => v.directive === 'connect-src')); assert.ok(r.violations.some(v => v.directive === 'img-src')); assert.ok(r.violations.some(v => v.directive === 'frame-src')); assert.ok(r.violations.some(v => v.directive === 'worker-src'));
    } finally { await r.close({ expectedViolations: ['connect-src', 'img-src', 'frame-src', 'worker-src', 'form-action'], allowSecurityConsole: true }); }
  });
  await test('runtime errors are inert child text, and synthetic hide/BFCache/unload controls stop frames/jobs and revoke export URLs', async () => {
    const file = join(work, 'runtime-error.zip'); await writeFile(file, makeZip({ 'main.js': `throw Error('<img src=x onerror=parent.pwned=1> SYNTHETIC_ERROR');` }));
    const r = await boot(), p = r.page;
    try {
      await load(p, file); await compile(p, { html: false }); const frame = await startPreview(p); await frame.waitForSelector('#__quine_runtime_error'); assert.match(await text(frame, '#__quine_runtime_error'), /<img src=x/u); assert.equal(await frame.$('#__quine_runtime_error img'), null); assert.equal(await p.evaluate(() => window.pwned), undefined);
      await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); }); assert.equal(await p.$('iframe'), null);
      await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
      await p.evaluate(() => { window.__stallNextWorker = true; }); await (await p.$('#fileInput')).uploadFile(fixturePaths.get('one.zip')); await p.waitForFunction(() => document.body.dataset.quineBusy === 'true');
      await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
      assert.equal(await p.evaluate(() => window.__liveWorkers.size), 0); assert.equal(await p.evaluate(() => window.__urls.size), 0); assert.equal(await p.$eval('body', n => n.dataset.quineBusy), 'false');
      await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
      await p.click('#showQuineBtn'); await p.click('#dlQ'); assert.equal(await p.evaluate(() => window.__urls.size), 1);
      const summary = await text(p, '#zipSummary');
      await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false }))); assert.equal(await p.evaluate(() => window.__urls.size), 0); assert.equal(await p.$eval('#fileInput', n => n.disabled), true);
      await p.click('#quine-clear'); assert.equal(await text(p, '#zipSummary'), summary, 'a disposed page cannot change/repopulate session');
    } finally { await r.close({ expectedErrors: ['<img src=x onerror=parent.pwned=1> SYNTHETIC_ERROR'], allowSecurityConsole: true }); }
  });
  await test('actual clean self HTML download excludes imported source/session and reopens the complete compiler offline with working real exports', async () => {
    const r = await boot(), p = r.page; let file;
    try {
      await load(p, 'react.zip'); await compile(p); await p.click('#showQuineBtn'); const before = new Set(await readdir(r.directory)); await p.click('#dlQ'); file = await r.saved(before, '.html');
      assert.ok(file.text.length > 4900000); assert.equal(file.text.includes('SYNTHETIC_PROJECT_ONLY'), false); assert.equal(file.text.includes('INERT_CONFIG_SENTINEL'), false); assert.equal(file.text.includes('demo/src/App.tsx'), false); assert.ok(file.text.includes('MIT License'));
    } finally { await r.close(); }
    const reboot = await boot({ location: pathToFileURL(file.path).href }), page = reboot.page;
    try { assert.match(await text(page, '#zipSummary'), /^0 project/u); await load(page, 'one.zip'); await compile(page, { html: false }); const frame = await startPreview(page); await frame.waitForFunction(() => document.getElementById('root').textContent === 'PROJECT_ONE'); const before = new Set(await readdir(reboot.directory)); await page.click('#dlCompiledBtn'); assert.ok((await reboot.saved(before, '.html')).text.includes('PROJECT_ONE')); }
    finally { await reboot.close(); }
  });
  await test('compile-and-preview requires both consents; a real noopener Blob tab is separately gated and runs offline', async () => {
    const r = await boot(), p = r.page; let popup;
    try {
      await load(p, 'one.zip'); await openCompiler(p); await p.click('#compileConsent');
      assert.equal(await p.$eval('#compilePreviewBtn', n => n.disabled), true);
      await p.$eval('#compilePreviewBtn', n => n.dispatchEvent(new Event('click'))); assert.equal(await p.$('iframe,#dlCompiledBtn'), null); assert.match(await text(p, '#statusbar'), /separate preview consent/u);
      await compile(p, { html: false, preview: true }); let frame = await (await p.$('iframe')).contentFrame();
      await frame.waitForFunction(() => document.getElementById('root').textContent === 'PROJECT_ONE'); assert.equal(await p.$eval('#previewConsent', n => n.checked), true);
      await p.click('#previewConsent'); assert.equal(await p.$('iframe'), null);
      const target = browser.waitForTarget(t => t.type() === 'page' && t.browserContext() === r.context && t.url().startsWith('blob:'), { timeout: 6000 });
      await p.click('#openTabBtn'); popup = await (await target).page(); popup.setDefaultTimeout(6000);
      popup.on('pageerror', error => r.errors.push(error.message)); popup.on('console', msg => { if (msg.type() === 'error') r.consoles.push(msg.text()); });
      await popup.setRequestInterception(true); popup.on('request', request => {
        if (/^(?:file:|data:|blob:|about:)/u.test(request.url())) void request.continue().catch(() => {});
        else { r.requests.push(request.url()); void request.abort().catch(() => {}); }
      });
      await popup.exposeFunction('quinePopupViolation', value => r.violations.push(value));
      await popup.evaluateOnNewDocument(() => document.addEventListener('securitypolicyviolation', e => window.quinePopupViolation({ directive: e.violatedDirective, blocked: e.blockedURI, top: self === top })));
      await popup.waitForFunction(() => document.getElementById('product-feedback')?.textContent.startsWith('Offline file ready'));
      assert.equal(await popup.evaluate(() => window.opener), null); assert.equal(await popup.$('iframe'), null); assert.equal(await popup.$eval('#product-start', n => n.disabled), true);
      await popup.click('#product-consent'); await popup.click('#product-start'); frame = await (await popup.$('iframe')).contentFrame();
      await frame.waitForFunction(() => document.getElementById('root').textContent === 'PROJECT_ONE'); await popup.click('#product-stop'); assert.equal(await popup.$('iframe'), null);
    } finally { if (popup && !popup.isClosed()) await popup.close(); await r.close(); }
  });
  await test('actual yielding preview expires at its unchanged 15-second wall timer; this is not hostile CPU containment', async () => {
    const r = await boot(), p = r.page;
    try {
      await load(p, 'one.zip'); await compile(p, { html: false }); const start = performance.now(), frame = await startPreview(p);
      await frame.waitForFunction(() => document.getElementById('root').textContent === 'PROJECT_ONE');
      await p.waitForFunction(() => document.getElementById('statusbar').textContent.includes('15-second wall-timer limit'), { timeout: 17500 });
      const elapsed = performance.now() - start; assert.ok(elapsed >= 14500 && elapsed < 17500, String(elapsed)); assert.equal(await p.$('iframe'), null);
      assert.equal(await p.evaluate(() => window.__urls.size), 0); assert.equal(await p.evaluate(() => window.__liveWorkers.size), 0);
    } finally { await r.close(); }
  });
  await test('320px layout, keyboard sidebar/filter, long title/source and a real compiled preview remain usable without page overflow', async () => {
    const r = await boot(), p = r.page;
    try {
      await p.setViewport({ width: 320, height: 844 }); await load(p, 'react.zip'); await p.click('#menuBtn'); assert.equal(await p.$eval('#menuBtn', n => n.getAttribute('aria-expanded')), 'true'); assert.equal(await p.evaluate(() => document.activeElement.id), 'searchBox');
      await p.type('#searchBox', 'App.tsx'); await p.click('.file-item'); assert.equal(await p.$eval('#menuBtn', n => n.getAttribute('aria-expanded')), 'false'); assert.ok((await text(p, '#viewer')).includes('export default function App'));
      await openCompiler(p);
      await p.$eval('#optTitle', n => { n.value = 'W'.repeat(120); n.dispatchEvent(new Event('input', { bubbles: true })); }); await clickVisible(p, '#compileConsent'); await clickVisible(p, '#compileBtn');
      try { await p.waitForSelector('#previewConsent'); } catch (error) {
        await writeFile(join(work, 'mobile-failure.json'), JSON.stringify(await p.evaluate(() => ({ status: document.querySelector('#statusbar').textContent, busy: document.body.dataset.quineBusy, log: document.querySelector('#compileLog')?.textContent, consent: document.querySelector('#compileConsent')?.checked, disabled: document.querySelector('#compileBtn')?.disabled })), null, 2));
        await p.screenshot({ path: join(work, 'mobile-failure.png'), fullPage: true }); throw error;
      }
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
      const frame = await startPreview(p); await frame.waitForSelector('#counter'); await frame.click('#counter'); assert.equal(await text(frame, '#counter'), 'Tally 8');
      await p.focus('#stopPreviewBtn'); assert.equal(await p.evaluate(() => document.activeElement.id), 'stopPreviewBtn'); await p.keyboard.press('Enter'); assert.equal(await p.$('iframe'), null);
      await p.screenshot({ path: join(work, 'quine-320px.png'), fullPage: true });
    } finally { await r.close(); }
  });
});
