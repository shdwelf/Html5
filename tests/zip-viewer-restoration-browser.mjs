import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { createZipViewerBuild } from '../tools/utility-restoration/zip-viewer.mjs';
import { ROOT } from '../tools/utility-restoration/common.mjs';
import { browserDeps, withBrowser } from './lib-browser.mjs';
import { observeUtilityDownloads } from './lib-utility-downloads.mjs';
import { makeZip, pixel } from './lib-quine-fixtures.mjs';

const deps = await browserDeps(); if (!deps) throw Error('Actual Chromium is mandatory; run npm ci.');
const parent = join(ROOT, '.cache/ordered-utilities/zip-viewer/browser'); await mkdir(parent, { recursive: true });
const work = await mkdtemp(join(parent, 'run-')), app = join(work, 'index.html');
await writeFile(app, createZipViewerBuild().get('index.html'), { mode: 0o600 });
const appUrl = pathToFileURL(app).href;

const inertHtml = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Inert Site</title>'
  + '<link rel="stylesheet" href="css/app.css"></head><body>'
  + '<button id="inert-button" onclick="parent.PWNED=1">inert button</button>'
  + '<a id="inert-link" href="javascript:parent.PWNED=2">js link</a>'
  + '<a id="ext-link" href="https://blocked.invalid/remote">external</a>'
  + '<script>parent.PWNED=3</script>'
  + '<form action="https://blocked.invalid/post"><input name="x"></form>'
  + '<img id="inert-image" src="img/pixel.png" alt="pixel"></body></html>';
const repairHtml = '<html><head><title>Broken Entry</title><link rel="stylesheet" href="style.css"><script src="app.js"></script>'
  + '<script src="https://cdn.blocked.invalid/lib.js"></script></head><body><h1 id="repair-heading">Repair me</h1>'
  + '<img src="logo.png"><a href="/abs/path">absolute</a></body></html>';
const fixtures = new Map();
for (const [name, data] of Object.entries({
  'inert.zip': makeZip({ 'site/index.html': inertHtml, 'site/css/app.css': '#inert-button{color:rgb(1,2,3)}', 'site/img/pixel.png': pixel }),
  'repair.zip': makeZip({ 'proj/index.html': repairHtml, 'proj/style.css': 'h1{color:rgb(9,9,9)}', 'proj/app.js': 'window.REPAIR_SCRIPT_RAN=1;', 'proj/logo.png': pixel, 'proj/readme.md': '# notes' }),
  'corrupt.zip': (() => { const zip = makeZip({ 'x.txt': 'payload bytes here' }, { method: 0 }); const cd = zip.readUInt32LE(zip.length - 6); const local = zip.readUInt32LE(cd + 42); zip[local + 30 + 5] ^= 0xff; return zip; })(),
  'traversal.zip': makeZip({ '../escape.txt': 'MUST STAY DATA' }),
  'nested.zip': makeZip({ 'inner/inner.zip': makeZip({ 'deep.txt': 'deep data' }), 'inner/plain.bin': Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2]) }),
})) { const path = join(work, name); await writeFile(path, data); fixtures.set(name, path); }

let browser;
async function boot() {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  const errors = [], requests = [], violations = [], consoles = [];
  page.setDefaultTimeout(6000); await page.setViewport({ width: 1280, height: 1000 });
  const directory = await mkdtemp(join(work, 'downloads-')), cdp = await page.createCDPSession(), downloads = observeUtilityDownloads(cdp, directory);
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: context.id, downloadPath: directory, eventsEnabled: true });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') consoles.push(msg.text()); });
  page.on('dialog', async dialog => { errors.push('Unexpected dialog'); await dialog.dismiss(); });
  await page.exposeFunction('zipViolation', value => violations.push(value));
  await page.evaluateOnNewDocument(() => {
    document.addEventListener('securitypolicyviolation', event => window.zipViolation({ directive: event.violatedDirective, top: self === top }));
    window.__storage = { reads: 0, writes: 0 };
    const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    Storage.prototype.getItem = function (...args) { window.__storage.reads++; return get.apply(this, args); };
    Storage.prototype.setItem = function (...args) { window.__storage.writes++; return set.apply(this, args); };
    window.__urls = new Set();
    const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
    URL.createObjectURL = blob => { const value = create.call(URL, blob); window.__urls.add(value); return value; };
    URL.revokeObjectURL = value => { window.__urls.delete(value); return revoke.call(URL, value); };
    const NativeWorker = Worker; window.__liveWorkers = new Set();
    window.Worker = class extends NativeWorker {
      constructor(...args) { super(...args); window.__liveWorkers.add(this); }
      terminate() { super.terminate(); window.__liveWorkers.delete(this); }
    };
  });
  await page.setRequestInterception(true);
  page.on('request', request => {
    if (/^(?:file:|data:|blob:|about:)/u.test(request.url())) void request.continue().catch(() => {});
    else { requests.push(request.url()); void request.abort().catch(() => {}); }
  });
  await page.goto(appUrl, { waitUntil: 'load' });
  await page.waitForSelector('#zip-stop');
  return { page, context, directory, errors, requests, violations, consoles, saved: downloads.saved, async close() {
    try {
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
      assert.equal(await page.evaluate(() => window.__urls.size), 0, 'owned URLs revoked');
      assert.equal(await page.evaluate(() => window.__liveWorkers.size), 0, 'workers terminated');
      assert.deepEqual(await page.evaluate(() => window.__storage), { reads: 0, writes: 0 });
      assert.deepEqual(errors, []); assert.deepEqual(requests, [], 'no remote request attempts');
      assert.deepEqual(violations.filter(v => v.top), [], 'no parent CSP violations');
      assert.deepEqual(consoles, []);
    } finally { downloads.dispose(); await context.close(); }
  } };
}
const text = (page, selector) => page.$eval(selector, node => node.textContent);
async function upload(page, name) {
  await (await page.$('#fileInput')).uploadFile(fixtures.get(name));
  await page.waitForFunction(() => document.body.dataset.zipBusy === 'false');
}
const status = page => text(page, '#statusbar');

await withBrowser(deps, async instance => {
  browser = instance;

  await test('complete retained tool layout starts offline with no worker/iframe/storage/remote activity', async () => {
    const r = await boot(), p = r.page;
    try {
      for (const id of ['fileInput', 'dropzone', 'zipSummary', 'fileList', 'searchBox', 'sidebar', 'toggleSidebarBtn', 'viewer', 'statusbar', 'selectedPath', 'showDiagnosticsBtn', 'showStructureBtn', 'showLinkedPreviewBtn', 'showExportBtn', 'showAuditBtn', 'zip-stop', 'zip-clear'])
        assert.ok(await p.$('#' + id), id);
      assert.equal(await p.$('iframe'), null, 'no preview iframe at boot');
      assert.equal(await p.evaluate(() => window.__liveWorkers.size), 0, 'no workers at boot');
      assert.equal(await p.evaluate(() => window.__urls.size), 0);
      assert.match(await text(p, '#statusbar'), /Unstarted/u);
      assert.match(await text(p, '.zip-review'), /inert ZIP data only/u);
      assert.equal(await p.$eval('#zip-stop', n => n.disabled), true);
    } finally { await r.close(); }
  });

  await test('bounded worker parses a verified archive; sidebar/filter/summary are inert', async () => {
    const r = await boot(), p = r.page;
    try {
      await upload(p, 'inert.zip');
      assert.match(await status(p), /Parsed 3 file\(s\)/u);
      assert.match(await text(p, '#zipSummary'), /Verified CRCs/u);
      assert.equal(await p.$$eval('#fileList .file-item', nodes => nodes.length), 3);
      await p.type('#searchBox', 'pixel');
      assert.equal(await p.$$eval('#fileList .file-item', nodes => nodes.length), 1);
      await p.$eval('#searchBox', n => { n.value = ''; n.dispatchEvent(new Event('input', { bubbles: true })); });
      await p.click('#fileList .file-item');
      assert.match(await text(p, '#selectedPath'), /inert\.zip/u);
      // Structure auto-shown after load.
      assert.match(await text(p, '#viewer'), /Project structure/u);
      assert.match(await text(p, '#viewer'), /Generic static\/web workspace/u);
    } finally { await r.close(); }
  });

  await test('HTML preview is inert: scripts/handlers/forms/javascript: URLs never execute or fetch', async () => {
    const r = await boot(), p = r.page;
    try {
      await upload(p, 'inert.zip');
      await p.$$eval('#fileList .file-item', nodes => nodes.find(n => n.textContent.includes('index.html'))?.click());
      assert.match(await text(p, '#viewer'), /HTML5 preview \+ audit/u);
      assert.match(await status(p), /Inert preview/u);
      // No iframe, no script ran, external link stripped of href, javascript: stripped.
      assert.equal(await p.$('#viewer iframe'), null);
      assert.equal(await p.evaluate(() => window.PWNED), undefined);
      assert.equal(await p.$eval('#viewer #ext-link', n => n.getAttribute('href')), null);
      assert.equal(await p.$eval('#viewer #inert-link', n => n.getAttribute('href')), null);
      assert.equal(await p.$('#viewer form'), null, 'form removed');
      assert.equal(await p.$('#viewer script'), null, 'script removed');
      // Mapped internal image is a live local blob preview.
      const src = await p.$eval('#viewer #inert-image', n => n.getAttribute('src'));
      assert.match(src, /^blob:/u);
      assert.deepEqual(await p.$eval('#viewer #inert-image', n => ({ w: n.naturalWidth, h: n.naturalHeight })), { w: 3, h: 2 });
      // Clicking the inert button does nothing active.
      await p.click('#viewer #inert-button');
      assert.equal(await p.evaluate(() => window.PWNED), undefined);
    } finally { await r.close(); }
  });

  await test('audit, diagnostics and binary identification run on verified bytes', async () => {
    const r = await boot(), p = r.page;
    try {
      await upload(p, 'repair.zip');
      await p.click('#showAuditBtn');
      assert.match(await text(p, '#viewer'), /HTML files audited/u);
      assert.match(await text(p, '#viewer'), /Score/u);
      assert.match(await status(p), /Audited 1 HTML/u);
      await p.click('#showDiagnosticsBtn');
      assert.match(await text(p, '#viewer'), /External refs: 1/u);
      assert.match(await text(p, '#viewer'), /absolute\/root refs: 1/u);
      // Binary identification for the nested ZIP magic bytes.
      await upload(p, 'nested.zip');
      await p.$$eval('#fileList .file-item', nodes => nodes.find(n => n.textContent.includes('plain.bin'))?.click());
      assert.match(await text(p, '#viewer'), /ZIP archive/u);
      assert.match(await text(p, '#viewer'), /high/u);
    } finally { await r.close(); }
  });

  await test('repaired export downloads inert standalone HTML with inlined assets', async () => {
    const r = await boot(), p = r.page;
    try {
      await upload(p, 'repair.zip');
      await p.click('#showExportBtn');
      await p.waitForSelector('#zip-entry-select');
      await p.click('#zip-export-download');
      await p.waitForFunction(() => document.getElementById('statusbar').textContent.includes('Downloaded index.offline.repaired.html'));
      assert.match(await status(p), /2 asset\(s\) inlined/u);
      const files = await readdir(r.directory);
      const saved = files.filter(f => f.endsWith('.html'));
      assert.equal(saved.length, 1, 'exactly one downloaded file: ' + files.join(','));
      const content = await p.evaluate(async name => (await fetch('file://' + name).catch(() => null), null), '');
      // Read the download from disk via the test harness instead of fetch.
      const { readFile: rf } = await import('node:fs/promises');
      const textContent = await rf(join(r.directory, saved[0]), 'utf8');
      assert.doesNotMatch(textContent, /<script/u, 'scripts stripped in export');
      assert.doesNotMatch(textContent, /onclick=/u, 'handlers stripped');
      assert.match(textContent, /data:image\/png;base64/u, 'image inlined');
      assert.match(textContent, /data:text\/css/u, 'css link inlined as data URL');
      assert.doesNotMatch(textContent, /cdn\.blocked\.invalid/u, 'external script reference removed');
      assert.match(await status(p), /external reference\(s\) stripped/u);
    } finally { await r.close(); }
  });

  await test('corrupt and traversal archives are refused fail-closed with a clear error', async () => {
    const r = await boot(), p = r.page;
    try {
      await upload(p, 'corrupt.zip');
      assert.match(await status(p), /^Failed:/u);
      assert.match(await status(p), /CRC|mismatch|metadata/u);
      assert.match(await text(p, '#zipSummary'), /No ZIP loaded yet/u);
      await upload(p, 'traversal.zip');
      assert.match(await status(p), /^Failed:.*path/iu);
      assert.equal(await p.evaluate(() => window.__liveWorkers.size), 0, 'failed workers terminated');
    } finally { await r.close(); }
  });

  await test('stop/clear, sidebar collapse and visibility teardown leave no retained state', async () => {
    const r = await boot(), p = r.page;
    try {
      await upload(p, 'inert.zip');
      assert.equal(await p.$$eval('#fileList .file-item', nodes => nodes.length), 3);
      await p.click('#zip-clear');
      assert.match(await status(p), /Session cleared/u);
      assert.equal(await p.$$eval('#fileList .file-item', nodes => nodes.length), 0);
      assert.match(await text(p, '#zipSummary'), /No ZIP loaded yet/u);
      assert.equal(await p.evaluate(() => window.__urls.size), 0, 'preview URLs revoked on clear');
      // Sidebar toggle retains original behavior.
      await p.click('#toggleSidebarBtn');
      assert.equal(await p.$eval('#sidebar', n => n.classList.contains('collapsed')), true);
      assert.equal(await text(p, '#toggleSidebarBtn'), 'Expand sidebar');
      await p.click('#toggleSidebarBtn');
      assert.equal(await p.$eval('#sidebar', n => n.classList.contains('collapsed')), false);
      // Hidden tab clears the session (no persistence).
      await upload(p, 'inert.zip');
      await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
      assert.match(await status(p), /Hidden tab/u);
      assert.match(await text(p, '#zipSummary'), /No ZIP loaded yet/u);
    } finally { await r.close(); }
  });
});
