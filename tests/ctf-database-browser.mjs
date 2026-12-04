// Mandatory Chromium. Real supplied dataset stays local/ignored; no exploit runs.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { browserDeps, withBrowser } from './lib-browser.mjs';
import { ROOT, CTF_SOURCE, createLocalBuild, extractDatabase, renderStandalone } from '../tools/ctf-database/build-local.mjs';

const deps = await browserDeps();
if (!deps) throw Error('Actual Chromium dependencies required; run npm ci.');
const records = extractDatabase(), html = createLocalBuild().get('index.html');
const hostile = '</script><img src="https://invalid.example/pixel" onerror="window.__ctfInjected=1"><script>window.__ctfInjected=2</script>';
const fixture = { ...records[0], name: 'SYNTHETIC ' + hostile, sol: hostile };
const synthetic = renderStandalone([fixture], { file: 'SYNTHETIC FIXTURE ONLY', sha256: 'not-source-evidence', datasetSha256: 'not-source-evidence' });
const pages = new Map([['/index.html', html], ['/synthetic.html', synthetic]]);
const parent = join(ROOT, '.cache/ctf-database/browser'); await mkdir(parent, { recursive: true });
const work = await mkdtemp(join(parent, 'run-'));
const server = createServer((request, response) => {
  const text = pages.get(request.url);
  if (request.url === '/favicon.ico') { response.writeHead(204).end(); return; }
  if (request.method !== 'GET' || !text) { response.writeHead(404).end(); return; }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(text);
});
await new Promise(resolve => server.listen(0, '0.0.0.0', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function downloaded(directory, filename) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const names = await readdir(directory);
    if (names.includes(filename) && !names.some(name => name.endsWith('.crdownload'))) return { path: join(directory, filename), text: await readFile(join(directory, filename), 'utf8') };
    await delay(50);
  }
  assert.fail('No completed browser download: ' + filename);
}
async function boot(url = origin + '/index.html') {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  const errors = [], requests = [], violations = [];
  await page.setViewport({ width: 1280, height: 900 });
  const downloadDir = await mkdtemp(join(work, 'downloads-'));
  const session = await page.createCDPSession();
  await session.send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: context.id, downloadPath: downloadDir });
  page.on('pageerror', error => errors.push(error.message));
  await page.exposeFunction('captureCtfViolation', event => violations.push(event));
  await page.evaluateOnNewDocument(() => {
    document.addEventListener('securitypolicyviolation', event => window.captureCtfViolation(event.violatedDirective));
  });
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = request.url();
    if ((url.startsWith(origin + '/') && (pages.has(new URL(url).pathname) || new URL(url).pathname === '/favicon.ico')) || url.startsWith('file:') || url.startsWith('blob:')) void request.continue().catch(() => {});
    else { requests.push(url); void request.abort().catch(() => {}); }
  });
  page.on('dialog', async dialog => { errors.push('Unexpected script dialog'); await dialog.dismiss(); });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelectorAll('#tableBody tr').length > 0);
  return { page, context, downloadDir, async close() {
    try { assert.deepEqual(errors, [], 'no JS exceptions or challenge execution'); assert.deepEqual(requests, [], 'zero unexpected resource attempts'); assert.deepEqual(violations, [], 'no concealed CSP failures'); }
    finally { await context.close(); }
  } };
}
async function search(page, value) {
  await page.$eval('#searchBox', (node, value) => { node.value = value; node.dispatchEvent(new Event('input', { bubbles: true })); }, value);
}
const indexes = page => page.$$eval('#tableBody button', nodes => nodes.map(node => Number(node.dataset.recordIndex)));
try {
  await withBrowser(deps, async instance => {
    browser = instance;
    await test('actual dataset boots all 439 records offline; all five script-like solutions remain inert text', async () => {
      const r = await boot(), p = r.page;
      try {
        assert.deepEqual(await indexes(p), records.map((_, index) => index));
        assert.match(await p.$eval('#statsBar', node => node.textContent), /439 of 439/u);
        const unsafe = records.flatMap((row, index) => /<\/?script|<img|<iframe/iu.test(row.sol) ? [index] : []);
        assert.equal(unsafe.length, 5);
        for (const index of unsafe) {
          await p.click(`button[data-record-index="${index}"]`);
          assert.equal(await p.$eval('#solution', node => node.textContent), records[index].sol);
          assert.equal(await p.$('#solution script,#solution iframe,#solution img'), null);
          await p.keyboard.press('Escape');
        }
        assert.deepEqual(await p.evaluate(async () => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookie: document.cookie, databases: (await indexedDB.databases()).length })), { local: [], session: [], cookie: '', databases: 0 });
      } finally { await r.close(); }
    });
    await test('search/category/year/difficulty filters, persistent sorting, no-results and reset use the actual data', async () => {
      const r = await boot(), p = r.page;
      try {
        await p.select('#catFilter', 'Crypto'); await p.select('#diffFilter', 'Easy'); await p.select('#yearFilter', '2019');
        const expected = records.flatMap((row, index) => row.cat === 'Crypto' && row.diff === 'Easy' && row.year === 2019 ? [index] : []);
        assert.ok(expected.length > 1); assert.deepEqual(await indexes(p), expected);
        await p.click('th[data-sort="name"] button');
        const sorted = [...expected].sort((a, b) => records[a].name.localeCompare(records[b].name) || a - b);
        assert.deepEqual(await indexes(p), sorted);
        await search(p, 'RSA');
        assert.deepEqual(await indexes(p), sorted.filter(index => Object.values(records[index]).join('\n').toLowerCase().includes('rsa')));
        await search(p, 'NOT-A-REAL-RECORD-9f30f81');
        assert.equal(await p.$eval('#noResults', node => node.hidden), false);
        await p.click('#resetFilters'); assert.deepEqual(await indexes(p), records.map((_, index) => index));
        await p.click('th[data-sort="year"] button');
        const years = await p.$$eval('#tableBody tr', rows => rows.map(row => Number(row.children[3].textContent)));
        assert.deepEqual(years, [...years].sort((a, b) => a - b));
        await p.setViewport({ width: 320, height: 800 });
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
        await p.screenshot({ path: join(work, 'ctf-320px.png'), fullPage: true });
      } finally { await r.close(); }
    });
    await test('real filtered JSON and standalone HTML downloads round-trip full data and reboot without a server', async () => {
      const r = await boot(), p = r.page;
      let saved;
      try {
        await p.select('#catFilter', 'Web'); await search(p, 'XSS');
        const selected = await indexes(p);
        assert.ok(selected.length > 0 && selected.length < records.length);
        await p.click('#exportJson');
        const json = JSON.parse((await downloaded(r.downloadDir, 'ctf-filtered.json')).text);
        assert.deepEqual(json.records, selected.map(index => records[index]));
        assert.equal(json.source.sha256, CTF_SOURCE.sha256);
        await p.click('#downloadSelf');
        saved = await downloaded(r.downloadDir, 'ctf-database-local.html');
        const match = saved.text.match(/<script id="ctf-data" type="application\/json">([\s\S]*?)<\/script>/u);
        assert.ok(match); assert.deepEqual(JSON.parse(match[1]).records, records);
        await writeFile(join(work, 'standalone-reboot.html'), saved.text);
      } finally { await r.close(); }
      const reopened = await boot(pathToFileURL(join(work, 'standalone-reboot.html')).href);
      try { assert.deepEqual(await indexes(reopened.page), records.map((_, index) => index)); }
      finally { await reopened.close(); }
    });
    await test('synthetic hostile record fields cannot break raw-text data or create active DOM nodes', async () => {
      const r = await boot(origin + '/synthetic.html'), p = r.page;
      try {
        assert.equal(await p.$eval('#tableBody button', node => node.textContent), fixture.name);
        await p.click('#tableBody button');
        assert.equal(await p.$eval('#solution', node => node.textContent), hostile);
        assert.equal(await p.evaluate(() => window.__ctfInjected), undefined);
        assert.equal(await p.$$eval('script', nodes => nodes.length), 2);
        assert.equal(await p.$('iframe,img,script[src],[onerror]'), null);
      } finally { await r.close(); }
    });
  });
} finally { await new Promise(resolve => server.close(resolve)); }
