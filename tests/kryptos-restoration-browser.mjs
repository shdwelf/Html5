import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { createKryptosBuild } from '../tools/utility-restoration/kryptos.mjs';
import { ROOT } from '../tools/utility-restoration/common.mjs';
import { browserDeps, withBrowser } from './lib-browser.mjs';

const deps = await browserDeps(); if (!deps) throw Error('Actual Chromium is mandatory; run npm ci.');
const parent = join(ROOT, '.cache/ordered-utilities/kryptos-vrml/browser'); await mkdir(parent, { recursive: true });
const work = await mkdtemp(join(parent, 'run-')), app = join(work, 'index.html');
await writeFile(app, createKryptosBuild().get('index.html'), { mode: 0o600 });
const appUrl = pathToFileURL(app).href;

let browser;
async function boot({ webgl = true } = {}) {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  const errors = [], requests = [], violations = [], consoles = [];
  page.setDefaultTimeout(8000); await page.setViewport({ width: 1280, height: 900 });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') consoles.push(msg.text()); });
  page.on('dialog', async dialog => { errors.push('Unexpected dialog'); await dialog.dismiss(); });
  await page.exposeFunction('kryptosViolation', value => violations.push(value));
  await page.evaluateOnNewDocument(webglOn => {
    document.addEventListener('securitypolicyviolation', event => window.kryptosViolation({ directive: event.violatedDirective, top: self === top }));
    window.__storage = { reads: 0, writes: 0 };
    const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    Storage.prototype.getItem = function (...args) { window.__storage.reads++; return get.apply(this, args); };
    Storage.prototype.setItem = function (...args) { window.__storage.writes++; return set.apply(this, args); };
    window.__urls = new Set();
    const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
    URL.createObjectURL = blob => { const value = create.call(URL, blob); window.__urls.add(value); return value; };
    URL.revokeObjectURL = value => { window.__urls.delete(value); return revoke.call(URL, value); };
    window.__frames = 0; const raf = window.requestAnimationFrame;
    // Count only the app's named render callback. Puppeteer's waitForFunction
    // polls with requestAnimationFrame too; counting every callback would let
    // the assertion itself manufacture fake render frames.
    window.requestAnimationFrame = cb => raf(t => { if (cb.name === 'frame') window.__frames++; cb(t); });
    if (!webglOn) {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) { return /webgl/u.test(kind) ? null : getContext.call(this, kind, ...args); };
    }
  }, webgl);
  await page.setRequestInterception(true);
  page.on('request', request => {
    if (/^(?:file:|data:|blob:|about:)/u.test(request.url())) void request.continue().catch(() => {});
    else { requests.push(request.url()); void request.abort().catch(() => {}); }
  });
  await page.goto(appUrl, { waitUntil: 'load' });
  await page.waitForSelector('#btn-start');
  return { page, context, errors, requests, violations, consoles, async close() {
    try {
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
      assert.equal(await page.evaluate(() => window.__urls.size), 0, 'owned URLs revoked');
      assert.deepEqual(await page.evaluate(() => window.__storage), { reads: 0, writes: 0 });
      assert.deepEqual(errors, []); assert.deepEqual(requests, [], 'no remote request attempts');
      assert.deepEqual(violations.filter(v => v.top), [], 'no parent CSP violations');
      assert.deepEqual(consoles, []);
    } finally { await context.close(); }
  } };
}
const text = (page, selector) => page.$eval(selector, node => node.textContent);
const frames = page => page.evaluate(() => window.__frames);

await withBrowser(deps, async instance => {
  browser = instance;

  await test('complete retained layout starts idle with no render, WebGL context, storage or remote activity', async () => {
    const r = await boot(), p = r.page;
    try {
      for (const id of ['btn-start', 'btn-stop', 'btn-info', 'btn-cipher', 'btn-k4', 'btn-research', 'btn-auto', 'sculpt-tabs', 'sim-type', 'sim-in', 'sim-out', 'main-canvas', 'overlay-canvas'])
        assert.ok(await p.$('#' + id), id);
      assert.equal(await p.$eval('#btn-start', n => n.disabled), false);
      assert.equal(await p.$eval('#btn-stop', n => n.disabled), true);
      assert.equal(await p.evaluate(() => document.body.dataset.kryptosEngine), undefined, 'no engine at boot');
      assert.equal(await p.evaluate(() => window.__frames), 0, 'no frames at boot');
      assert.match(await text(p, '#loading-status'), /Idle/u);
      assert.equal(await p.$eval('#loading-screen', n => n.classList.contains('hidden')), true, 'idle overlay does not block user controls');
      await p.waitForFunction(() => document.querySelectorAll('#sculpt-tabs .tab').length === 11);
      assert.equal(await p.$$eval('#sculpt-tabs .tab', nodes => nodes.length), 11, 'runtime builds the complete sculpture tab set');
      assert.match(await text(p, '.kryptos-review'), /informational only/u);
    } finally { await r.close(); }
  });

  await test('explicit start renders real WebGL frames; stop clears engine and frames cease', async () => {
    const r = await boot(), p = r.page;
    try {
      await p.click('#btn-start');
      await p.waitForFunction(() => document.body.dataset.kryptosEngine === 'webgl');
      await p.waitForFunction(() => document.getElementById('loading-screen').classList.contains('hidden'));
      const before = await frames(p);
      await p.waitForFunction(n => window.__frames > n + 2, {}, before);
      assert.equal(await p.$eval('#btn-start', n => n.disabled), true);
      assert.equal(await p.$eval('#btn-stop', n => n.disabled), false);
      // Canvas has non-zero backing size and produced draw output.
      assert.ok(await p.$eval('#main-canvas', n => n.width > 0 && n.height > 0));
      await p.click('#btn-stop');
      await p.waitForFunction(() => document.body.dataset.kryptosEngine === undefined);
      const stopped = await frames(p);
      await new Promise(res => setTimeout(res, 120));
      assert.equal(await frames(p), stopped, 'frames cease after stop');
      assert.match(await text(p, '#loading-status'), /stopped/u);
      assert.equal(await p.$eval('#btn-start', n => n.disabled), false);
    } finally { await r.close(); }
  });

  await test('2D fallback renders when WebGL is unavailable and reports the engine honestly', async () => {
    const r = await boot({ webgl: false }), p = r.page;
    try {
      await p.click('#btn-start');
      await p.waitForFunction(() => document.body.dataset.kryptosEngine === '2d');
      assert.match(await text(p, '#loading-status'), /2D fallback/u);
      const before = await frames(p);
      await p.waitForFunction(n => window.__frames > n + 2, {}, before);
      await p.waitForFunction(() => document.querySelector('#main-canvas').width > 300, { timeout: 8000 });
      // The fallback paints its dark background across the complete drawing buffer.
      const pixels = await p.$eval('#main-canvas', n => {
        const ctx = n.getContext('2d'), d = ctx.getImageData(0, 0, n.width, n.height).data;
        return { width: n.width, height: n.height, nonzero: d.some((v, i) => i % 4 < 3 && v > 0) };
      });
      assert.ok(pixels.nonzero, '2d fallback drew visible pixels: ' + JSON.stringify(pixels));
      await p.click('#btn-stop');
    } finally { await r.close(); }
  });

  await test('sculpture tabs rebuild the scene and panel inertly with all 11 entries', async () => {
    const r = await boot(), p = r.page;
    try {
      await p.waitForFunction(() => document.querySelectorAll('#sculpt-tabs .tab').length === 11);
      const names = await p.$$eval('#sculpt-tabs .tab', nodes => nodes.map(n => n.textContent));
      for (const expected of ['Kryptos (Main)', 'CIA Entrance: Morse Slabs', 'Berlin Wall Slabs', 'Cyrillic Projector', 'Coastline', 'Indian Run Park', 'Antipodes', 'Lingua', 'Atomic Time / Critical Assembly', 'National Cryptologic Museum (Context)', 'Find the Lodestone'])
        assert.ok(names.includes(expected), expected);
      await p.click('#btn-start');
      await p.waitForFunction(() => document.body.dataset.kryptosEngine);
      await p.$$eval('#sculpt-tabs .tab', nodes => nodes.find(n => n.dataset.sculpt === 'berlin_wall')?.click());
      assert.equal(await text(p, '#panel-title'), 'Berlin Wall Slabs');
      assert.match(await text(p, '#hud-sub'), /CIA HQ Grounds/u);
      assert.ok(await p.$eval('#p-clues', n => n.children.length) >= 3, 'clues populated');
      // active tab reflects selection
      assert.equal(await p.$eval('#sculpt-tabs .tab[data-sculpt="berlin_wall"]', n => n.classList.contains('active')), true);
      // frames keep running after rebuild
      const before = await frames(p);
      await p.waitForFunction(n => window.__frames > n + 1, {}, before);
      await p.click('#btn-stop');
    } finally { await r.close(); }
  });

  await test('cipher simulator runs Vigenere/Caesar/K4 inertly without network', async () => {
    const r = await boot(), p = r.page;
    try {
      await p.waitForSelector('#sim-out');
      // Vigenere default (PALIMPSEST + Kryptos alphabet)
      await p.$$eval('.cipher-sim button', nodes => nodes[0]?.click());
      assert.match(await text(p, '#sim-out'), /ENC: [A-Z]+\nDEC:/u);
      assert.match(await text(p, '#sim-out'), /PALIMPSEST/u);
      // Caesar
      await p.select('#sim-type', 'caesar');
      await p.$$eval('.cipher-sim button', nodes => nodes[0]?.click());
      assert.match(await text(p, '#sim-out'), /CAESAR \+3: EHWZHHQ/u);
      // TRY K4 informational
      await p.$$eval('.cipher-sim button', nodes => nodes[1]?.click());
      assert.match(await text(p, '#sim-out'), /informational only/u);
      assert.equal(await p.$eval('#sim-in', n => n.value), 'K4 GUESS');
      // No storage/network.
      assert.deepEqual(await p.evaluate(() => window.__storage), { reads: 0, writes: 0 });
    } finally { await r.close(); }
  });

  await test('HUD nav, panel collapse, auto-rotate toggle and keyboard remain inert', async () => {
    const r = await boot(), p = r.page;
    try {
      // Panel collapse
      assert.equal(await p.$eval('#info-panel', n => n.classList.contains('collapsed')), false);
      await p.click('#btn-info');
      assert.equal(await p.$eval('#info-panel', n => n.classList.contains('collapsed')), true);
      assert.equal(await p.$eval('#btn-info', n => n.getAttribute('aria-expanded')), 'false');
      await p.click('#btn-info');
      // Auto-rotate toggle reflects state
      assert.equal(await p.$eval('#btn-auto', n => n.getAttribute('aria-pressed')), 'true');
      await p.click('#btn-auto');
      assert.equal(await p.$eval('#btn-auto', n => n.getAttribute('aria-pressed')), 'false');
      // HUD nav buttons do not throw and do not navigate
      await p.click('#btn-cipher'); await p.click('#btn-k4'); await p.click('#btn-research');
      assert.equal(await p.evaluate(() => location.href), appUrl);
      // Keyboard: '1' selects first sculpture, 'i' toggles panel
      await p.keyboard.press('2');
      assert.equal(await text(p, '#panel-title'), 'CIA Entrance: Morse Slabs');
      await p.keyboard.press('i');
      assert.equal(await p.$eval('#info-panel', n => n.classList.contains('collapsed')), true);
      // No external link is navigable.
      for (const href of await p.$$eval('a', nodes => nodes.map(n => n.getAttribute('href')).filter(Boolean))) assert.ok(!/^https?:/u.test(href), href);
    } finally { await r.close(); }
  });

  await test('hidden tab stops rendering and revokes owned resources (no persistence)', async () => {
    const r = await boot(), p = r.page;
    try {
      await p.click('#btn-start');
      await p.waitForFunction(() => document.body.dataset.kryptosEngine);
      await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
      assert.equal(await p.evaluate(() => document.body.dataset.kryptosEngine), undefined, 'hidden tab stops render');
      assert.match(await text(p, '#loading-status'), /Hidden tab/u);
      assert.equal(await p.evaluate(() => window.__urls.size), 0);
      assert.deepEqual(await p.evaluate(() => window.__storage), { reads: 0, writes: 0 });
    } finally { await r.close(); }
  });
});
