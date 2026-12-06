import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { createDiceBuild } from '../tools/utility-restoration/dice-ball.mjs';
import { ROOT } from '../tools/utility-restoration/common.mjs';
import { browserDeps, withBrowser, pngLitPixels } from './lib-browser.mjs';
import { observeUtilityDownloads } from './lib-utility-downloads.mjs';
const deps = await browserDeps(); if (!deps) throw Error('Actual Chromium is mandatory; run npm ci.');
const parent = join(ROOT, '.cache/ordered-utilities/dice-ball/browser'); await mkdir(parent, { recursive: true });
const work = await mkdtemp(join(parent, 'run-')), app = join(work, 'index.html');
await writeFile(app, createDiceBuild().get('index.html'), { mode: 0o600 });
const url = pathToFileURL(app).href, delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser;
async function boot({ location = url, css = false, random = 0.25, lang, languages = ['en-US'] } = {}) {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  const errors = [], requests = [], violations = [], directory = await mkdtemp(join(work, 'downloads-'));
  page.setDefaultTimeout(6000); await page.setViewport({ width: 1280, height: 1000 });
  const cdp = await page.createCDPSession(), downloads = observeUtilityDownloads(cdp, directory); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: context.id, downloadPath: directory, eventsEnabled: true });
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', async dialog => { errors.push('Unexpected dialog'); await dialog.dismiss(); });
  await page.exposeFunction('diceViolation', value => violations.push(value));
  await page.evaluateOnNewDocument((css, random, languages) => {
    Object.defineProperty(navigator, 'languages', { configurable: true, value: languages });
    document.addEventListener('securitypolicyviolation', event => window.diceViolation(event.violatedDirective));
    window.__storage = { reads: 0, writes: 0 };
    const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    Storage.prototype.getItem = function (...args) { window.__storage.reads++; return get.apply(this, args); };
    Storage.prototype.setItem = function (...args) { window.__storage.writes++; return set.apply(this, args); };
    window.__frames = 0; const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = callback => raf(time => { window.__frames++; callback(time); });
    window.__urls = new Set(); const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
    URL.createObjectURL = blob => { const value = create.call(URL, blob); window.__urls.add(value); return value; };
    URL.revokeObjectURL = value => { window.__urls.delete(value); return revoke.call(URL, value); };
    if (random !== null) { window.__random = random; Math.random = () => window.__random; }
    if (css) {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) { return /webgl/u.test(kind) ? null : getContext.call(this, kind, ...args); };
    }
  }, css, random, languages);
  await page.setRequestInterception(true);
  page.on('request', request => {
    if (/^(file:|data:|blob:)/u.test(request.url())) void request.continue().catch(() => {});
    else { requests.push(request.url()); void request.abort().catch(() => {}); }
  });
  const target = new URL(location); if (lang !== undefined) target.searchParams.set('lang', lang);
  await page.goto(target.href, { waitUntil: 'load' });
  await page.waitForFunction(() => ['webgl', 'css'].includes(document.body.dataset.diceEngine));
  const selectedLanguage = await page.$eval('html', n => n.lang);
  assert.match(await page.$eval('#dice-feedback', n => n.textContent), { en: /Local review ready/u, de: /Lokale Prüfung bereit/u, es: /Revisión local lista/u }[selectedLanguage]);
  return { page, directory, saved: downloads.saved, async close() {
    try { assert.deepEqual(errors, []); assert.deepEqual(violations, [], 'no hidden CSP failures'); assert.deepEqual(requests, [], 'no remote request attempts'); assert.deepEqual(await page.evaluate(() => window.__storage), { reads: 0, writes: 0 }); }
    finally { downloads.dispose(); await context.close(); }
  } };
}
const text = (page, selector) => page.$eval(selector, node => node.textContent);
async function input(page, value) { await page.$eval('#custom-input', (node, value) => { node.value = value; node.dispatchEvent(new Event('input', { bubbles: true })); }, value); }
async function add(page, value) { await input(page, value); await page.click('#answers-add'); }
async function rows(page) { return page.$$eval('#history-wrapper tbody tr', nodes => nodes.map(row => [...row.cells].map(cell => cell.textContent))); }
async function holdCompletions(page) {
  await page.evaluate(() => {
    const native = window.setTimeout; window.__held = [];
    window.setTimeout = (callback, ms, ...args) => {
      if (ms === 1200 || ms === 600) { const id = native(() => {}, 60000); window.__held.push({ id, run: () => callback(...args) }); return id; }
      return native(callback, ms, ...args);
    };
  });
}
const release = (page, index) => page.evaluate(index => window.__held[index].run(), index);
function csvRows(text) {
  const rows = []; let row = [], cell = '', quote = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { if (quote && text[i + 1] === '"') { cell += c; i++; } else quote = !quote; }
    else if (!quote && c === ',') { row.push(cell); cell = ''; }
    else if (!quote && c === '\r' && text[i + 1] === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
    else cell += c;
  }
  assert.equal(quote, false); return rows;
}
await withBrowser(deps, async instance => {
  browser = instance;
  await test('full utility starts real WebGL offline; all seven shapes yield correct controlled odds/results with painted pixels', async () => {
    const r = await boot(), p = r.page;
    try {
      assert.equal(await p.$eval('body', n => n.dataset.diceEngine), 'webgl');
      const fixtures = [[4, 2, '2.5'], [6, 2, '3.5'], [8, 3, '4.5'], [10, 3, '5.5'], [12, 4, '6.5'], [20, 6, '10.5'], [100, 26, '50.5']];
      let count = 0;
      for (const [sides, expected, ev] of fixtures) {
        await p.select('#dice-type', String(sides)); assert.equal(await text(p, '#stat-ev'), ev);
        await p.click('#roll-btn'); await p.waitForFunction(count => document.querySelector('#stat-rolls').textContent === String(count), {}, ++count);
        assert.equal(await text(p, '#dice-result-text'), 'Result: ' + expected);
        assert.equal(await text(p, '#stat-odds'), `1/${sides} (${(100 / sides).toFixed(1)}%)`);
        assert.equal(await p.$eval('#roll-btn', n => n.disabled), false);
      }
      assert.equal(await text(p, '#stat-avg'), '6.6'); assert.equal((await rows(p)).length, 7);
      const image = await (await p.$('#dice-canvas')).screenshot({ path: join(work, 'real-webgl.png') });
      const pixels = pngLitPixels(image, 125); assert.ok(pixels && pixels.lit > 300 && pixels.lit < pixels.total, JSON.stringify(pixels));
    } finally { await r.close(); }
  });
  await test('no-WebGL CSS fallback and an explicit fallback switch retain useful D20/D100 operations without duplicate cubes', async () => {
    const r = await boot({ css: true, random: 1 - Number.EPSILON }), p = r.page;
    try {
      assert.equal(await p.$eval('body', n => n.dataset.diceEngine), 'css');
      assert.equal(await p.$$eval('#css-dice-cube > div', nodes => nodes.length), 6);
      await p.select('#dice-type', '20'); await p.click('#roll-btn'); await p.waitForFunction(() => document.querySelector('#stat-rolls').textContent === '1');
      assert.equal(await text(p, '#dice-result-text'), 'Result: 20');
      await p.click('#dice-css'); await p.click('#dice-css'); assert.equal(await p.$$eval('#fallback-dice', nodes => nodes.length), 1);
      await p.select('#dice-type', '100'); await p.click('#roll-btn'); await p.waitForFunction(() => document.querySelector('#stat-rolls').textContent === '2');
      assert.equal(await text(p, '#dice-result-text'), 'Result: 100'); assert.equal(await text(p, '#stat-avg'), '60.0');
    } finally { await r.close(); }
  });
  await test('custom answers are inert DOM text in tags/ball/history; mode pools, removal and invalid atomic batches work', async () => {
    const r = await boot(), p = r.page, hostile = '<img src="https://invalid.example/pixel" onerror="window.pwned=1">';
    try {
      await add(p, hostile + ',line "quoted",=2+3'); assert.equal(await p.$$eval('#custom-tags .tag', n => n.length), 3);
      assert.equal(await p.$('#custom-tags img,#custom-tags script'), null);
      await p.evaluate(() => { window.__random = 18.5 / 21; }); await p.click('#ball'); await p.waitForFunction(() => !document.querySelector('#ball').classList.contains('shake-animation'));
      assert.equal(await text(p, '#ball-text'), hostile); assert.equal((await rows(p))[0][4], hostile);
      assert.equal(await p.$('#history-wrapper img,#history-wrapper script'), null); assert.equal(await p.evaluate(() => window.pwned), undefined);
      await p.click('#mode-hacker'); assert.equal(await p.$$eval('#custom-tags .tag', n => n.length), 0);
      await add(p, 'HACKER_SYNTHETIC'); await p.click('#mode-standard'); assert.equal(await p.$$eval('#custom-tags .tag', n => n.length), 3);
      await p.click('#custom-tags button'); assert.equal(await p.$$eval('#custom-tags .tag', n => n.length), 2);
      await add(p, 'valid,' + 'x'.repeat(161)); assert.match(await text(p, '#dice-feedback'), /Refused/u); assert.equal(await p.$$eval('#custom-tags .tag', n => n.length), 2);
      await add(p, 'x'.repeat(4097)); assert.match(await text(p, '#dice-feedback'), /Refused/u); assert.equal(await p.$$eval('#custom-tags .tag', n => n.length), 2);
      await p.click('#answers-clear'); assert.equal(await p.$$eval('#custom-tags .tag', n => n.length), 0);
      await p.click('#mode-hacker'); assert.ok((await text(p, '#custom-tags')).includes('HACKER_SYNTHETIC'));
    } finally { await r.close(); }
  });
  await test('late callbacks after reset/changed die cannot complete or erase a newer pending roll; double clicks count once', async () => {
    const r = await boot(), p = r.page;
    try {
      await holdCompletions(p); await p.click('#roll-btn'); await p.$eval('#roll-btn', n => n.dispatchEvent(new Event('click')));
      assert.equal(await p.evaluate(() => window.__held.length), 1);
      await p.click('#dice-reset'); await p.click('#roll-btn'); await release(p, 0);
      assert.equal(await text(p, '#stat-rolls'), '0'); assert.equal(await p.$eval('#roll-btn', n => n.disabled), true);
      await release(p, 1); assert.equal(await text(p, '#stat-rolls'), '1'); await release(p, 0); assert.equal(await text(p, '#stat-rolls'), '1');
      await p.click('#roll-btn'); await p.select('#dice-type', '20'); await release(p, 2);
      assert.equal(await text(p, '#stat-rolls'), '1'); assert.equal(await p.$eval('#roll-btn', n => n.disabled), false);
      assert.equal((await rows(p)).length, 1);
    } finally { await r.close(); }
  });
  await test('Clear History and Stop cancel both outcomes and all animation frames without repopulating cleared data', async () => {
    const r = await boot({ css: true }), p = r.page;
    try {
      await holdCompletions(p); await p.click('#roll-btn'); await p.click('#ball'); await p.click('#history-clear');
      await release(p, 0); await release(p, 1); assert.deepEqual(await rows(p), []); assert.equal(await text(p, '#stat-rolls'), '0');
      await p.click('#roll-btn'); await p.click('#ball'); await p.click('#dice-stop'); await release(p, 2); await release(p, 3);
      await delay(100); const count = await p.evaluate(() => window.__frames); await delay(200); assert.equal(await p.evaluate(() => window.__frames), count);
      assert.deepEqual(await rows(p), []); assert.equal(await p.$eval('#roll-btn', n => n.disabled), false); assert.equal(await p.$eval('#ball', n => n.classList.contains('shake-animation')), false);
      await p.click('#roll-btn'); await release(p, 4); assert.equal(await text(p, '#stat-rolls'), '1');
    } finally { await r.close(); }
  });
  await test('mode/custom changes reject captured old oracle callbacks; keyboard controls complete only the current mode', async () => {
    const r = await boot(), p = r.page;
    try {
      await add(p, 'STANDARD_SYNTHETIC'); const detachedStandardTag = await p.$('#custom-tags button');
      await holdCompletions(p); await p.focus('#ball'); await p.keyboard.press('Enter'); await p.click('#mode-hacker'); await release(p, 0); assert.deepEqual(await rows(p), []);
      await p.click('#ball'); await add(p, 'HACKER_SYNTHETIC'); await release(p, 1); assert.deepEqual(await rows(p), []);
      await p.focus('#ball'); await p.keyboard.press('Space'); await release(p, 1); assert.equal(await text(p, '#ball-text'), '…');
      await detachedStandardTag.evaluate(node => node.click());
      await release(p, 2); assert.equal((await rows(p))[0][2], 'hacker');
      await p.click('#ball'); await p.click('#answers-clear'); await release(p, 3); assert.equal((await rows(p)).length, 1);
    } finally { await r.close(); }
  });
  await test('actual CSV download preserves quotes/newlines and neutralizes formulas; empty export is refused and blob URLs are revoked', async () => {
    const r = await boot({ random: 1 - Number.EPSILON }), p = r.page;
    try {
      await p.click('#history-export'); assert.match(await text(p, '#dice-feedback'), /No history/u); assert.deepEqual(await readdir(r.directory), []);
      await add(p, '=2+3'); await p.click('#ball'); await p.waitForFunction(() => document.querySelectorAll('#history-wrapper tbody tr').length === 1);
      await add(p, 'He said "yes"\nnext'); await p.click('#ball'); await p.waitForFunction(() => document.querySelectorAll('#history-wrapper tbody tr').length === 2);
      const before = new Set(await readdir(r.directory)); await p.click('#history-export'); const file = await r.saved(before, '.csv');
      const parsed = csvRows(file.text); assert.equal(parsed.length, 3); assert.equal(parsed[1].length, 5);
      assert.equal(parsed[1][4], 'He said "yes"\nnext'); assert.equal(parsed[2][4], "'=2+3"); assert.match(parsed[1][0], /^\d{4}-\d{2}-\d{2}T/u);
      assert.equal(await p.evaluate(() => window.__urls.size), 1); await p.waitForFunction(() => window.__urls.size === 0);
    } finally { await r.close(); }
  });
  await test('real self HTML download excludes session/custom data and reboots full WebGL utility offline with working exports', async () => {
    const r = await boot(), p = r.page; let file;
    try {
      await add(p, 'SESSION_ONLY_SYNTHETIC_MARKER'); await p.click('#roll-btn'); await p.waitForFunction(() => document.querySelector('#stat-rolls').textContent === '1');
      const before = new Set(await readdir(r.directory)); await p.click('#dice-self'); file = await r.saved(before, '.html');
      assert.ok(file.text.startsWith('<!doctype html>\n')); assert.ok(file.text.length > 650000); assert.equal(file.text.includes('SESSION_ONLY_SYNTHETIC_MARKER'), false);
      assert.equal(file.text.includes('The MIT License'), true);
    } finally { await r.close(); }
    const reboot = await boot({ location: pathToFileURL(file.path).href, random: null });
    try {
      assert.equal(await text(reboot.page, '#stat-rolls'), '0'); assert.deepEqual(await rows(reboot.page), []);
      assert.equal(await reboot.page.$$eval('#custom-tags .tag', n => n.length), 0);
      await reboot.page.click('#roll-btn'); await reboot.page.waitForFunction(() => document.querySelector('#stat-rolls').textContent === '1');
      assert.match(await text(reboot.page, '#dice-result-text'), /^Result: [1-6]$/u);
      const before = new Set(await readdir(reboot.directory)); await reboot.page.click('#history-export'); assert.equal(csvRows((await reboot.saved(before, '.csv')).text).length, 2);
    } finally { await reboot.close(); }
  });
  await test('actual WebGL context loss cancels pending work and reaches working CSS fallback without a stuck button', async () => {
    const r = await boot(), p = r.page;
    try {
      await p.click('#roll-btn');
      assert.equal(await p.$eval('#dice-canvas', canvas => { const gl = canvas.getContext('webgl2'); const extension = gl.getExtension('WEBGL_lose_context'); if (!extension) return false; extension.loseContext(); return true; }), true);
      await p.waitForFunction(() => document.body.dataset.diceEngine === 'css'); assert.equal(await text(p, '#stat-rolls'), '0');
      await p.click('#roll-btn'); await p.waitForFunction(() => document.querySelector('#stat-rolls').textContent === '1'); assert.equal((await rows(p)).length, 1);
    } finally { await r.close(); }
  });
  await test('320px layout, visible long custom text, focus and synthetic persisted-page lifecycle guards work in real Chromium', async () => {
    const r = await boot({ css: true, random: 1 - Number.EPSILON }), p = r.page;
    try {
      await p.setViewport({ width: 320, height: 844 }); await add(p, 'W'.repeat(160));
      await p.click('#ball'); await p.waitForFunction(() => document.querySelectorAll('#history-wrapper tbody tr').length === 1);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
      await p.screenshot({ path: join(work, 'dice-320px.png'), fullPage: true });
      await holdCompletions(p); await p.click('#roll-btn'); await p.click('#ball');
      await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
      await release(p, 0); await release(p, 1); assert.equal((await rows(p)).length, 1); assert.equal(await text(p, '#stat-rolls'), '0');
      await delay(100); const frames = await p.evaluate(() => window.__frames); await delay(150); assert.equal(await p.evaluate(() => window.__frames), frames);
      await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
      await p.click('#roll-btn'); await release(p, 2); assert.equal(await text(p, '#stat-rolls'), '1');
    } finally { await r.close(); }
  });
  await test('synthetic visibility/unload fixtures cancel late work, resume safely and revoke export URLs in actual Chromium', async () => {
    const r = await boot(), p = r.page;
    try {
      await holdCompletions(p); await p.click('#roll-btn'); await release(p, 0);
      await p.click('#history-export'); assert.equal(await p.evaluate(() => window.__urls.size), 1);
      await p.click('#roll-btn'); await p.click('#ball');
      await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
      await release(p, 1); await release(p, 2); assert.equal(await text(p, '#stat-rolls'), '1'); assert.equal((await rows(p)).length, 1);
      await delay(80); const frames = await p.evaluate(() => window.__frames); await delay(120); assert.equal(await p.evaluate(() => window.__frames), frames);
      await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
      await p.click('#roll-btn'); await release(p, 3); assert.equal(await text(p, '#stat-rolls'), '2');
      await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
      assert.equal(await p.evaluate(() => window.__urls.size), 0); assert.equal(await p.$eval('#roll-btn', n => n.disabled), true);
      await p.click('#ball'); assert.equal((await rows(p)).length, 2);
    } finally { await r.close(); }
  });

  await test('English/German/Spanish UI, accessible labels and decimals switch live without changing a pending roll, typed input or completed data', async () => {
    const r = await boot({ css: true }), p = r.page;
    try {
      await input(p, 'UNSAVED_مرحبا_é'); await holdCompletions(p); await p.click('#roll-btn');
      await p.select('#dice-language', 'de');
      assert.equal(await p.$eval('html', n => n.lang + ':' + n.dir), 'de:ltr');
      assert.equal(await text(p, '#roll-btn'), 'Würfeln'); assert.equal(await text(p, '#dice-result-text'), 'Wurf läuft…');
      assert.equal(await p.$eval('#dice-type', n => n.getAttribute('aria-label')), 'Anzahl der Würfelflächen wählen');
      assert.equal(await text(p, '#stat-ev'), '3,5'); assert.equal(await p.$eval('#roll-btn', n => n.disabled), true);
      await p.select('#dice-language', 'es'); assert.equal(await text(p, '#dice-result-text'), 'Tirando…');
      assert.equal(await text(p, '#roll-btn'), 'Tirar dados'); assert.equal(await p.$eval('#custom-input', n => n.value), 'UNSAVED_مرحبا_é');
      await release(p, 0); assert.equal(await text(p, '#dice-result-text'), 'Resultado: 2');
      assert.equal(await text(p, '#stat-rolls'), '1'); assert.equal((await rows(p))[0][1], 'Dados');
      assert.equal(await text(p, '#history-wrapper th'), 'Hora (UTC)'); assert.equal(await p.$eval('#history-wrapper td', n => n.dataset.label), 'Hora (UTC)');
      await p.select('#dice-language', 'en'); assert.equal(await text(p, '#dice-result-text'), 'Result: 2'); assert.equal(await text(p, '#stat-ev'), '3.5');
      assert.equal(await p.evaluate(() => window.__held.length), 1); assert.equal((await rows(p)).length, 1);
      await p.click('#ball'); await p.select('#dice-language', 'de');
      assert.equal(await text(p, '#ball-text'), '…'); assert.equal(await p.$eval('#ball', n => n.getAttribute('aria-disabled')), 'true');
      await p.select('#dice-language', 'es'); assert.equal(await p.evaluate(() => window.__held.length), 2);
      await release(p, 1); assert.equal(await text(p, '#ball-text'), 'Ask again later', 'supplied answer is not translated');
      assert.equal((await rows(p))[0][4], 'Ask again later'); assert.equal((await rows(p)).length, 2);
      await p.select('#dice-language', 'de'); await release(p, 1); assert.equal((await rows(p)).length, 2, 'switching cannot replay an answer');
      assert.equal(await p.$eval('#custom-input', n => n.value), 'UNSAVED_مرحبا_é');
    } finally { await r.close(); }
  });
  await test('regional URL/browser language negotiation and unsupported/malformed fallback work offline without storage or translated payloads', async () => {
    const fixtures = [
      { lang: 'de-CH', languages: ['es-MX'], expected: 'de', label: 'Würfeln' },
      { lang: 'unsupported', languages: ['zz', 'es-AR'], expected: 'es', label: 'Tirar dados' },
      { lang: '__proto__', languages: ['fr-FR'], expected: 'en', label: 'Roll Dice' },
      { lang: 'de<script>', languages: ['zz'], expected: 'en', label: 'Roll Dice' },
    ];
    for (const { expected, label, ...options } of fixtures) {
      const r = await boot({ ...options, css: true });
      try {
        assert.equal(await r.page.$eval('html', n => n.lang), expected); assert.equal(await text(r.page, '#roll-btn'), label);
        assert.equal(await r.page.$eval('#dice-language', n => n.value), expected);
        assert.match(await text(r.page, '.dice-review pre'), /The MIT License/u);
      } finally { await r.close(); }
    }
  });
  await test('localized errors retranslate, Unicode/hostile answers remain inert and real CSV/self downloads preserve stable schemas and clean offline reboot', async () => {
    const r = await boot({ css: true, lang: 'de', random: 1 - Number.EPSILON }), p = r.page; let file;
    const marker = 'SESSION_PRIVATE_مرحبا_é', hostile = '<img src="https://invalid.example/i18n" onerror="window.pwned=1">';
    try {
      await add(p, 'x'.repeat(4097)); assert.match(await text(p, '#dice-feedback'), /Abgelehnt: Höchstens 4096/u);
      await p.select('#dice-language', 'es'); assert.match(await text(p, '#dice-feedback'), /Rechazado: Como máximo 4096/u);
      assert.equal(await p.$$eval('#custom-tags .tag', n => n.length), 0);
      await add(p, hostile + ',' + marker); assert.equal(await p.$('#custom-tags img,#custom-tags script'), null);
      await p.click('#ball'); await p.waitForFunction(() => document.querySelectorAll('#history-wrapper tbody tr').length === 1);
      assert.equal(await text(p, '#ball-text'), marker); assert.equal((await rows(p))[0][4], marker);
      await p.select('#dice-language', 'de'); assert.equal(await text(p, '#ball-text'), marker); assert.equal(await p.evaluate(() => window.pwned), undefined);
      let before = new Set(await readdir(r.directory)); await p.click('#history-export');
      const csv = csvRows((await r.saved(before, '.csv')).text); assert.equal(csv[0][0], 'Time (UTC; request time)'); assert.equal(csv[1][1], '8-Ball'); assert.equal(csv[1][2], 'standard'); assert.equal(csv[1][4], marker);
      before = new Set(await readdir(r.directory)); await p.click('#dice-self'); file = await r.saved(before, '.html');
      assert.equal(file.text.includes(marker), false); assert.equal(file.text.includes(hostile), false); assert.ok(file.text.includes('Español'));
      await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
      const previous = await p.$eval('html', n => n.lang);
      await p.$eval('#dice-language', n => { n.value = 'es'; n.dispatchEvent(new Event('change')); });
      assert.equal(await p.$eval('html', n => n.lang), previous, 'disposed UI cannot mutate locale');
    } finally { await r.close(); }
    const reboot = await boot({ location: pathToFileURL(file.path).href, css: true, lang: 'es-MX' });
    try {
      assert.equal(await text(reboot.page, '#stat-rolls'), '0'); assert.deepEqual(await rows(reboot.page), []);
      assert.equal(await text(reboot.page, '#roll-btn'), 'Tirar dados'); await reboot.page.click('#roll-btn');
      await reboot.page.waitForFunction(() => document.querySelector('#stat-rolls').textContent === '1'); assert.equal(await text(reboot.page, '#dice-result-text'), 'Resultado: 2');
    } finally { await reboot.close(); }
  });
  await test('German/Spanish 320px selector, keyboard focus, long labels and original Unicode custom text remain usable in real Chromium', async () => {
    const r = await boot({ css: true }), p = r.page;
    try {
      await p.setViewport({ width: 320, height: 844 }); await add(p, 'نص_أصلي_é');
      for (const language of ['de', 'es']) {
        await p.select('#dice-language', language); await p.focus('#dice-language');
        assert.equal(await p.evaluate(() => document.activeElement.id), 'dice-language');
        await p.keyboard.press('Tab'); assert.notEqual(await p.evaluate(() => document.activeElement.id), 'dice-language');
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, language);
        assert.ok((await text(p, '#custom-tags')).includes('نص_أصلي_é'));
        await p.screenshot({ path: join(work, 'dice-i18n-' + language + '-320px.png'), fullPage: true });
      }
    } finally { await r.close(); }
  });
});
