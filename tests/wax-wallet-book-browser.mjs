/** Real Chromium, retained evidence and a synthetic local vault. No external navigation or wallet access. */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { unzipSync } from '../vendor/fflate/index.mjs';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { INPUT_SHA256 } from '../tools/audit-wax-wallet.mjs';
import { browserDeps, ROOT, serve, withBrowser } from './lib-browser.mjs';

const deps = await browserDeps();
if (!deps) throw new Error('WAX book browser checks require the locked Puppeteer/Chromium dependencies; refusing a silent skip.');
const { server, port } = await serve();
const origin = `http://127.0.0.1:${port}`;
const extracted = await mkdtemp(join(tmpdir(), 'greeran-real-webxdc-'));
for (const [path, bytes] of Object.entries(unzipSync(await readFile(join(ROOT, 'greeran-book.xdc'))))) {
  assert.ok(!path.startsWith('/') && !path.split('/').includes('..'));
  await mkdir(join(extracted, path, '..'), { recursive: true });
  await writeFile(join(extracted, path), bytes);
}
const packaged = await serve(extracted);
const packageOrigin = `http://127.0.0.1:${packaged.port}`;

const vault = JSON.stringify({ files: { '/notes/synthetic.txt': 'Synthetic unpublished note; keep unchanged.' } });
const screenshots = join(ROOT, '.cache/wax-ypfaw-wam/browser');
await mkdir(screenshots, { recursive: true });
let browser;

async function boot(path, { width = 1440, height = 900, offline = false } = {}) {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  const external = [], requests = [], errors = [];
  const target = /^(file:|https?:)/u.test(path) ? path : origin + path;
  const allowedOrigin = target.startsWith('file:') ? null : new URL(target).origin;
  await page.setViewport({ width, height });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = request.url(); requests.push({ url, type: request.resourceType() });
    if (/^https?:/u.test(url) && new URL(url).origin !== allowedOrigin) {
      external.push(url); void request.abort();
    } else void request.continue();
  });
  await page.evaluateOnNewDocument((value) => {
    localStorage.setItem('greeran-book-intro-seen-v1', 'seen');
    localStorage.setItem('greeran-book-vault-v1', value);
  }, vault);
  if (offline) await page.setOfflineMode(true);
  await page.goto(target, { waitUntil: 'networkidle0' });
  return {
    page, requests,
    async close() {
      try {
        assert.deepEqual(external, [], 'the book must not automatically contact explorers, wallet services or other external hosts');
        assert.deepEqual(errors, [], 'no browser runtime exception');
        assert.equal(await page.evaluate(() => localStorage.getItem('greeran-book-vault-v1')), vault, 'reading the new file must not rewrite the pre-existing synthetic draft vault');
      } finally { await context.close(); }
    },
  };
}

try {
  await withBrowser(deps, async (instance) => {
    browser = instance;
    for (const width of [1440, 1024, 390, 320]) {
      await test(`the canonical wallet file is readable and its ledger scroll is contained at ${width}px`, async () => {
        const ui = await boot('/greeran-book.html', { width }), { page } = ui;
        try {
          await page.click('.book-map a[href="#wax-wallet-file"]');
          await page.waitForFunction(() => location.hash === '#wax-wallet-file');
          const layout = await page.evaluate(() => {
            const section = document.getElementById('wax-wallet-file');
            const rect = section.getBoundingClientRect();
            const title = document.getElementById('wax-wallet-title').getBoundingClientRect();
            const header = document.querySelector('.studio-bar');
            const wrap = section.querySelector('.wallet-table-wrap');
            return {
              left: rect.left, right: rect.right, width: innerWidth,
              titleTop: title.top, stickyBottom: getComputedStyle(header).position === 'sticky' ? header.getBoundingClientRect().bottom : 0,
              scrollWidth: wrap.scrollWidth, clientWidth: wrap.clientWidth,
              totals: [...section.querySelectorAll('.wallet-totals b')].map((node) => node.textContent),
              times: [...section.querySelectorAll('tbody time')].map((node) => node.getAttribute('datetime')),
            };
          });
          assert.ok(layout.left >= 0 && layout.right <= width + 1, JSON.stringify(layout));
          assert.ok(layout.titleTop >= layout.stickyBottom, `new anchor must not hide the wallet heading under the sticky header: ${JSON.stringify(layout)}`);
          assert.deepEqual(layout.totals, ['0.26945119 WAX', '0.26945019 WAX', '+0.00000100 WAX']);
          assert.deepEqual(layout.times, ['2021-12-09T05:46:47.000', '2021-12-09T05:46:46.500', '2021-12-09T05:46:46.500']);
          if (width < 500) {
            assert.ok(layout.scrollWidth > layout.clientWidth, 'the narrow-screen ledger scrolls instead of clipping numbers');
            await page.focus('.wallet-table-wrap');
            await page.keyboard.press('ArrowRight');
            await page.waitForFunction(() => document.querySelector('.wallet-table-wrap').scrollLeft > 0);
          }
          await page.click('#wax-wallet-file summary');
          assert.equal(await page.$eval('#wax-wallet-file details', (node) => node.open), true);
          assert.match(await page.$eval('#wax-wallet-file details', (node) => node.innerText), /managed.wax@cosign/u);
          await page.keyboard.press('Enter');
          assert.equal(await page.$eval('#wax-wallet-file details', (node) => node.open), false, 'native summary works from the keyboard');
          if (width === 1440 || width === 390) await (await page.$('#wax-wallet-file')).screenshot({ path: join(screenshots, `wallet-${width}.png`) });
          assert.deepEqual(ui.requests.filter(({ type }) => ['fetch', 'xhr', 'websocket'].includes(type)), [], 'no automatic live-balance or wallet RPC');
        } finally { await ui.close(); }
      });
    }
    await test('the generated inline book opens the same wallet file without a stylesheet/script network dependency', async () => {
      const ui = await boot('/greeran-book-inlined.html#wax-wallet-file'), { page } = ui;
      try {
        assert.equal(await page.$eval('#bookIntro', (node) => node.hidden), true);
        assert.equal(await page.$$eval('#wax-wallet-file tbody tr', (nodes) => nodes.length), 3);
        assert.match(await page.$eval('#wax-wallet-file', (node) => node.innerText), /Net change, not a balance/u);
        assert.deepEqual(ui.requests.filter(({ type }) => ['script', 'stylesheet', 'fetch', 'xhr', 'websocket'].includes(type)), []);
        assert.equal(await page.$eval('.wallet-table-wrap', (node) => getComputedStyle(node).overflowX), 'auto');
      } finally { await ui.close(); }
    });
    await test('the inline wallet narrative remains readable from file with the browser offline', async () => {
      const ui = await boot(pathToFileURL(join(ROOT, 'greeran-book-inlined.html')).href + '#wax-wallet-file', { width: 390, offline: true }), { page } = ui;
      try {
        assert.equal(await page.evaluate(() => navigator.onLine), false);
        await page.$eval('#wax-wallet-file details', (node) => { node.open = true; });
        const text = await page.$eval('#wax-wallet-file', (node) => node.innerText);
        assert.match(text, /806-byte RAM sale/u);
        assert.match(text, /not an authenticated acquisition clock/u);
        assert.match(text, /standalone inline HTML copy does not embed those files/u);
        assert.deepEqual(ui.requests.filter(({ url }) => /^https?:/u.test(url)), []);
      } finally { await ui.close(); }
    });
    await test('local evidence links serve the unaltered CSV and audit; citations reach the source register', async () => {
      const ui = await boot('/greeran-book.html#wax-wallet-file'), { page } = ui;
      try {
        const result = await page.evaluate(async () => {
          const csvLink = document.querySelector('#wax-wallet-file a[download]');
          const bytes = await (await fetch(csvLink.href)).arrayBuffer();
          const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
          const auditLink = [...document.querySelectorAll('#wax-wallet-file a')].find((node) => node.textContent === 'Arithmetic receipt');
          const audit = await (await fetch(auditLink.href)).json();
          return { bytes: bytes.byteLength, sha256, audit };
        });
        assert.equal(result.bytes, 283);
        assert.equal(result.sha256, INPUT_SHA256);
        assert.equal(result.audit.totals.netChangeWAX, '0.00000100');
        assert.deepEqual(result.audit, JSON.parse(await readFile(join(ROOT, 'docs/research/wax-ypfaw-wam/audit.json'), 'utf8')));
        await page.click('#wax-wallet-file a[href="#src-127"]');
        await page.waitForFunction(() => location.hash === '#src-127');
        assert.match(await page.$eval('#src-127', (node) => node.innerText), /283 bytes/u);
        assert.match(await page.$eval('#src-129', (node) => node.innerText), /not an authenticated acquisition timestamp/u);
      } finally { await ui.close(); }
    });
    await test('the extracted real Webxdc ZIP opens and supplies its original CSV, audit, report and bibliography without external access', async () => {
      const ui = await boot(packageOrigin + '/index.html#wax-wallet-file', { width: 390 }), { page } = ui;
      try {
        assert.equal(await page.$$eval('#wax-wallet-file tbody tr', (rows) => rows.length), 3);
        const retained = await page.evaluate(async () => {
          const get = async (path) => {
            const response = await fetch(path); if (!response.ok) throw new Error(path + ': ' + response.status);
            return response;
          };
          const bytes = await (await get('./docs/research/wax-ypfaw-wam/ypfaw.wam_transfers.csv')).arrayBuffer();
          const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
          return {
            bytes: bytes.byteLength, hash,
            audit: await (await get('./docs/research/wax-ypfaw-wam/audit.json')).json(),
            report: await (await get('./docs/greeran-wax-wallet-source-review.md')).text(),
            bibliography: await (await get('./greeran-book-bibliography.html')).text(),
          };
        });
        assert.equal(retained.bytes, 283); assert.equal(retained.hash, INPUT_SHA256);
        assert.equal(retained.audit.totals.netChangeWAX, '0.00000100');
        assert.match(retained.report, /acquisition time unverified/u);
        assert.match(retained.bibliography, /id="wax-wallet-sources"/u);
        await page.setOfflineMode(true);
        await page.click('#wax-wallet-file a[href="#src-127"]');
        await page.waitForFunction(() => location.hash === '#src-127');
        assert.match(await page.$eval('#src-127', (node) => node.innerText), /283 bytes/u);
      } finally { await ui.close(); }
    });
    await test('the bibliography has a separately dated WAX section linking back to the generated wallet file', async () => {
      const ui = await boot('/greeran-book-bibliography.html', { width: 390 }), { page } = ui;
      try {
        assert.match(await page.$eval('#wax-wallet-sources', (node) => node.innerText), /draft reference 17 November 2026/u);
        assert.equal(await page.$eval('#wax-wallet-sources a[href="greeran-book-inlined.html#wax-wallet-file"]', (node) => new URL(node.href).hash), '#wax-wallet-file');
        const bounds = await page.$eval('#wax-wallet-sources', (node) => ({ right: node.getBoundingClientRect().right, viewport: innerWidth }));
        assert.ok(bounds.right <= bounds.viewport + 1);
      } finally { await ui.close(); }
    });
  });
} finally {
  await Promise.all([server, packaged.server].map((item) => new Promise((resolve, reject) => item.close((error) => error ? reject(error) : resolve()))));
  await rm(extracted, { recursive: true, force: true });
}
