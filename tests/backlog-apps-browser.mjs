/** Mandatory real Chromium, actual imports/downloads and extracted archives. Public fixtures only. */
import assert from 'node:assert/strict';
import { createDecipheriv, pbkdf2Sync } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { unzipSync } from '../vendor/fflate/index.mjs';
import { CYBERVAULT_COMPANIONS } from '../scripts/lib/cybervault-companions.mjs';
import { RESTORED_APPS } from '../scripts/build-backlog-apps.mjs';
import { VAULT_MAGIC } from '../apps/poetic-wallet/core.mjs';
import { browserDeps, serve, withBrowser, ROOT } from './lib-browser.mjs';
const deps = await browserDeps(); if (!deps) throw new Error('Restored apps require locked Chromium dependencies; refusing to skip.');
const directory = join(ROOT, '.cache/app-backlog/browser'), downloads = join(directory, 'downloads'), screenshots = join(directory, 'screenshots');
await mkdir(downloads, { recursive: true }); await mkdir(screenshots, { recursive: true });
for (const app of RESTORED_APPS) {
  const files = unzipSync(new Uint8Array(await readFile(join(ROOT, `${app.slug}.xdc`))));
  for (const [name, value] of Object.entries(files)) { assert.ok(!name.includes('..') && !name.startsWith('/')); const file = join(directory, 'unpacked', app.slug, name); await mkdir(join(file, '..'), { recursive: true }); await writeFile(file, value); }
}
const { server, port } = await serve(ROOT), origin = `http://127.0.0.1:${port}`;
async function set(page, selector, value) { await page.$eval(selector, (node, text) => { node.value = text; node.dispatchEvent(new Event('input', { bubbles: true })); }, value); }
async function clickText(page, text) {
  const handle = await page.evaluateHandle((value) => [...document.querySelectorAll('button')].find((node) => node.textContent.trim() === value), text);
  const element = handle.asElement(); assert.ok(element, 'Missing real UI button: ' + text); await element.click(); await handle.dispose();
}
async function downloaded(before, suffix, target) {
  for (let index = 0; index < 500; index++) {
    const files = await readdir(target), name = files.find((file) => !before.has(file) && file.endsWith(suffix));
    if (name && !files.includes(name + '.crdownload')) return { name, text: await readFile(join(target, name), 'utf8'), path: join(target, name) };
    await delay(20);
  }
  assert.fail('No completed actual browser download: ' + suffix);
}
try {
  await withBrowser(deps, async (browser) => {
    async function boot(path) {
      const context = await browser.createBrowserContext(), page = await context.newPage(), errors = [], external = [], missing = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('response', (response) => { if (response.status() >= 400 && response.url().startsWith(origin) && !response.url().endsWith('/favicon.ico')) missing.push(response.url()); });
      await page.setRequestInterception(true);
      page.on('request', (request) => { if (/^https?:/u.test(request.url()) && new URL(request.url()).origin !== origin) { external.push(request.url()); void request.abort(); } else void request.continue(); });
      await page.evaluateOnNewDocument(() => { window.__persistentWrites = 0; const original = Storage.prototype.setItem; Storage.prototype.setItem = function (...args) { window.__persistentWrites++; return original.apply(this, args); }; });
      const downloadDir = await mkdtemp(join(downloads, 'case-'));
      const session = await page.createCDPSession(); await session.send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: context.id, downloadPath: downloadDir });
      if (path.includes('/unpacked/')) await page.evaluateOnNewDocument(() => { globalThis.webxdc = { selfAddr: 'synthetic@example.invalid', selfName: 'Synthetic test', sendUpdate() {}, setUpdateListener: async () => 0, getAllUpdates: async () => [] }; });
      await page.setViewport({ width: 1280, height: 900 });
      await page.goto(origin + path, { waitUntil: 'networkidle0' });
      return { page, errors, external, missing, downloadDir, async close() { await context.close(); assert.deepEqual(errors, [], 'uncaught page errors'); assert.deepEqual(external, [], 'no remote requests'); assert.deepEqual(missing, [], 'all required local assets exist'); } };
    }
    await test('the 106-app library lists four unique restorations, not three duplicate wallet brands', async () => {
      const r = await boot('/public/apps/index.html');
      try {
        await r.page.waitForFunction(() => document.querySelectorAll('#app-list .card').length === 106);
        for (const app of RESTORED_APPS) { await set(r.page, '#app-search', app.slug.replaceAll('-', ' ')); const links = await r.page.$$eval('#app-list a', (rows) => rows.map((row) => row.getAttribute('href'))); assert.ok(links.includes(`./${app.slug}/index.html`), 'Searchable entry ' + app.slug); }
      } finally { await r.close(); }
    });
    await test('network topology: real imports, selectable graph, text-only hostile labels and completed JSON/SVG downloads', async () => {
      const r = await boot('/public/apps/network-topology/index.html'), page = r.page;
      try {
        assert.equal(await page.$eval('#host-count', (node) => node.textContent), '0'); await page.click('#demo'); assert.equal(await page.$$eval('#topology g', (nodes) => nodes.length), 4);
        await page.click('#topology g'); assert.match(await page.$eval('#selection', (node) => node.textContent), /192\.0\.2\.1/u);
        const value = { schema: 1, source: 'Synthetic public browser fixture', synthetic: true, observedAt: null, hosts: [{ address: '192.0.2.1', label: '<img src=x onerror="window.__injected=1">', ports: [{ port: 443, protocol: 'tcp', state: 'open', service: 'https' }] }, { address: '192.0.2.20', label: 'Public endpoint', ports: [] }], edges: [{ from: '192.0.2.1', to: '192.0.2.20', kind: 'reported-link' }] };
        await set(page, '#evidence', JSON.stringify(value)); await page.click('#import'); assert.equal(await page.$$eval('#hosts tr', (nodes) => nodes.length), 2); assert.equal(await page.$('#hosts img'), null); assert.equal(await page.evaluate(() => window.__injected), undefined);
        let before = new Set(await readdir(r.downloadDir)); await page.click('#export-json'); const json = await downloaded(before, '.json', r.downloadDir); assert.deepEqual(JSON.parse(json.text), value);
        before = new Set(await readdir(r.downloadDir)); await page.click('#export-svg'); const svg = await downloaded(before, '.svg', r.downloadDir); assert.match(svg.text, /SYNTHETIC EXAMPLE/u); assert.match(svg.text, /&lt;img/u); assert.doesNotMatch(svg.text, /<script|<img/u);
        assert.equal(await page.evaluate((xml) => { const doc = new DOMParser().parseFromString(xml, "image/svg+xml"); return [...doc.querySelectorAll("*")].some((node) => [...node.attributes].some((attr) => attr.name.startsWith("on"))); }, svg.text), false);
        await set(page, '#evidence', '{"schema":1}'); await page.click('#import'); assert.match(await page.$eval('#status', (node) => node.textContent), /refused; previous report retained/u); assert.equal(await page.$eval('#host-count', (node) => node.textContent), '2');
        await set(page, '#host-filter', 'endpoint'); assert.equal(await page.$$eval('#hosts tr', (nodes) => nodes.length), 1); await set(page, '#host-filter', '');
        await page.setViewport({ width: 390, height: 844 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
        await page.screenshot({ path: join(screenshots, 'network-topology-mobile.png'), fullPage: true }); await page.setViewport({ width: 1400, height: 1000 });
        await page.screenshot({ path: join(screenshots, 'network-topology-desktop.png'), fullPage: true });
        await page.click('#clear'); assert.equal(await page.$eval('#host-count', (node) => node.textContent), '0'); assert.equal(await page.$eval('#export-json', (node) => node.disabled), true);
      } finally { await r.close(); }
    });
    await test('Nmap file import strips unrelated data and clearing invalidates a delayed file read', async () => {
      const r = await boot('/public/apps/network-topology/index.html'), page = r.page;
      const file = join(directory, 'synthetic-nmap.xml');
      await writeFile(file, '<nmaprun args="DO NOT RETAIN"><host><address addr="2001:db8::1" addrtype="ipv6"/><ports><port protocol="tcp" portid="22"><state state="filtered"/><service name="ssh"/><script output="DO NOT RETAIN"/></port></ports></host></nmaprun>');
      try {
        await (await page.$('#evidence-file')).uploadFile(file); await page.waitForFunction(() => document.getElementById('host-count').textContent === '1'); assert.equal(await page.$eval('#edge-count', (node) => node.textContent), '0'); assert.match(await page.$eval('#hosts', (node) => node.textContent), /filtered/u);
        await page.evaluate(() => { const read = File.prototype.text; File.prototype.text = async function () { await new Promise((resolve) => setTimeout(resolve, 250)); return read.call(this); }; });
        await (await page.$('#evidence-file')).uploadFile(file); await page.click('#clear'); await delay(350); assert.equal(await page.$eval('#host-count', (node) => node.textContent), '0');
      } finally { await r.close(); }
    });
    await test('NetScope opens real IPv4/IPv6 arithmetic, invalidates stale results and fits 320px', async () => {
      const r = await boot('/public/apps/netscope/index.html'), page = r.page;
      try {
        assert.equal(await page.$eval('#topology-panel', (node) => node.hidden), true); await set(page, '#cidr', '2001:db8::23/64'); await set(page, '#candidate', '2001:db8::1'); await page.click('#calculate');
        assert.match(await page.$eval('#subnet-results', (node) => node.textContent), /18446744073709551616/u); assert.match(await page.$eval('#membership', (node) => node.textContent), /inside/u); assert.match(await page.$eval('#subnet-caveat', (node) => node.textContent), /no broadcast/u);
        await set(page, '#cidr', '192.0.2.3/31'); assert.equal(await page.$$eval('#subnet-results dd', (nodes) => nodes.length), 0); await set(page, '#candidate', '192.0.2.2'); await page.click('#calculate'); assert.match(await page.$eval('#subnet-caveat', (node) => node.textContent), /point-to-point/u);
        await set(page, '#cidr', '192.0.2.3/99'); await page.click('#calculate'); assert.equal(await page.$$eval('#subnet-results dd', (nodes) => nodes.length), 0); assert.match(await page.$eval('#subnet-heading', (node) => node.textContent), /refused/u);
        await page.setViewport({ width: 320, height: 800 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true); await page.screenshot({ path: join(screenshots, 'netscope-320px.png'), fullPage: true });
      } finally { await r.close(); }
    });
    await test('single integrated Haiku Research tab: actual encrypted download, authenticated re-import and wrong-password preservation', async () => {
      const r = await boot('/public/apps/haiku-workbench/index.html#tool=research');
      const page = await (await r.page.waitForSelector('#haiku-research-frame')).contentFrame();
      try {
        await page.waitForSelector('#public-vector');
        const storageBefore = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['zen-theme-id']);
        await page.click('details.fixture summary'); await page.click('#public-vector'); await page.waitForFunction(() => !document.getElementById('candidate').hidden); await page.click('#keep');
        assert.equal(await page.$$eval('#records .record', (nodes) => nodes.length), 1);
        await set(page, '#passphrase', 'short'); await page.click('#export'); await page.waitForFunction(() => document.getElementById('status').textContent.includes('Export refused'));
        const password = 'synthetic browser fixture passphrase'; await set(page, '#passphrase', password); const before = new Set(await readdir(r.downloadDir)); await page.click('#export'); const saved = await downloaded(before, '.haikuvault', r.downloadDir); assert.ok(saved.text.startsWith(VAULT_MAGIC)); assert.doesNotMatch(saved.text, /abandon|passphrase/u);
        const packet = Buffer.from(saved.text.trim().slice(VAULT_MAGIC.length), 'base64'), key = pbkdf2Sync(password, packet.subarray(1, 17), 120000, 32, 'sha256'), decipher = createDecipheriv('aes-256-gcm', key, packet.subarray(17, 29)); decipher.setAuthTag(packet.subarray(-16)); const plain = Buffer.concat([decipher.update(packet.subarray(29, -16)), decipher.final()]); assert.equal(JSON.parse(plain).records[0].mnemonic.endsWith('about'), true);
        await page.waitForFunction(() => !document.getElementById('export').disabled); await set(page, '#passphrase', 'wrong password'); await (await page.$('#vault-file')).uploadFile(saved.path); await page.waitForFunction(() => document.getElementById('status').textContent.includes('Import refused; session unchanged')); assert.equal(await page.$$eval('#records .record', (nodes) => nodes.length), 1);
        await page.click('#lock'); assert.equal(await page.$$eval('#records .record', (nodes) => nodes.length), 0); await set(page, '#passphrase', password); await (await page.$('#vault-file')).uploadFile(saved.path); await page.waitForFunction(() => document.getElementById('status').textContent.includes('Authenticated and validated 1')); assert.equal(await page.$$eval('#records .record', (nodes) => nodes.length), 1);
        assert.equal(await page.$eval('#passphrase', (node) => node.value), ''); assert.equal(await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } })), storageBefore, 'research must not change the suite’s theme-only storage');
        await r.page.setViewport({ width: 390, height: 844 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true); await r.page.screenshot({ path: join(screenshots, 'haiku-research-mobile.png'), fullPage: true });
        await r.page.reload({ waitUntil: 'load' }); const fresh = await (await r.page.waitForSelector('#haiku-research-frame')).contentFrame(); await fresh.waitForSelector('#records'); assert.equal(await fresh.$$eval('#records .record', (nodes) => nodes.length), 0);
      } finally { await r.close(); }
    });
    await test('wallet mining cancellation prevents a late candidate from returning after the user clears it', async () => {
      const r = await boot('/public/apps/haiku-workbench/index.html#tool=research'), page = await (await r.page.waitForSelector('#haiku-research-frame')).contentFrame();
      await page.waitForSelector('#mine');
      try {
        await page.evaluate(() => { const digest = crypto.subtle.digest.bind(crypto.subtle); crypto.subtle.digest = async (...args) => { await new Promise((resolve) => setTimeout(resolve, 200)); return digest(...args); }; });
        await page.click('#research-ack'); await page.click('#mine'); await page.click('#cancel'); await delay(350);
        assert.equal(await page.$eval('#candidate', (node) => node.hidden), true); assert.equal(await page.$$eval('#records .record', (nodes) => nodes.length), 0); assert.match(await page.$eval('#status', (node) => node.textContent), /cancelled/u);
      } finally { await r.close(); }
    });
    await test('Cybervault boots credential-free, runs notes and exposes honest financial/network capability gates', async () => {
      const r = await boot('/public/apps/cybervault/index.html'), page = r.page;
      try {
        assert.equal(await page.$('input[type=password]'), null); await clickText(page, 'App Store'); await page.waitForFunction(() => [...document.querySelectorAll('button')].some((node) => node.textContent.trim() === 'Waves Exchange'));
        assert.equal(await page.$eval('button[title^="External URL importing"]', (node) => node.disabled), true);
        await clickText(page, 'Waves Exchange'); await page.waitForSelector('[data-restoration-gate="Waves is not connected"]'); assert.equal(await page.$('input[type=password]'), null);
        await clickText(page, 'Network Topology'); await page.waitForSelector('iframe[data-local-companion="network-topology"]');
        await clickText(page, 'Notepad'); await page.waitForSelector('textarea'); await page.click('textarea'); await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control'); await page.type('textarea', 'Synthetic public note, not a credential.');
        assert.equal(await page.$eval('textarea', (node) => node.value), 'Synthetic public note, not a credential.');
        const before = new Set(await readdir(r.downloadDir)); await page.click('button[title="Export plaintext notes (unencrypted)"]'); const notes = await downloaded(before, '.json', r.downloadDir); assert.equal(JSON.parse(notes.text)[0].content, 'Synthetic public note, not a credential.');
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['zen-theme-id'], 'only the bundled suite theme is persisted, not desktop notes'); assert.equal(await page.evaluate(() => sessionStorage.length), 0);
        assert.equal(await page.evaluate(() => JSON.stringify({ ...localStorage }).includes('Synthetic public note')), false);
        await page.setViewport({ width: 1400, height: 1000 }); await page.screenshot({ path: join(screenshots, 'cybervault-desktop.png'), fullPage: true });
        await page.reload({ waitUntil: 'networkidle0' }); await clickText(page, 'Notepad'); await page.waitForSelector('textarea'); assert.notEqual(await page.$eval('textarea', (node) => node.value), 'Synthetic public note, not a credential.');
      } finally { await r.close(); }
    });
    for (const mode of ['public', 'standalone']) await test(`Cybervault ${mode}: all seven tools run inside the desktop; real encoding, scan conversion and card downloads`, async () => {
      const path = mode === 'public' ? '/public/apps/cybervault/index.html' : '/.cache/app-backlog/browser/unpacked/cybervault/index.html';
      const r = await boot(path), page = r.page;
      try {
        const textFile = join(directory, 'synthetic-cybervault-book.txt');
        await writeFile(textFile, 'Synthetic offline Cybervault ebook. No upload or external service.');
        for (const app of CYBERVAULT_COMPANIONS) {
          await clickText(page, app.name);
          const element = await page.waitForSelector(`iframe[data-local-companion="${app.slug}"]`), frame = await element.contentFrame();
          await frame.waitForFunction(() => document.readyState === 'complete');
          assert.ok(frame.url().startsWith(origin + path.slice(0, path.lastIndexOf('/') + 1) + `companions/${app.slug}/`));
          assert.equal(await frame.$('[data-restoration-gate]'), null);
          if (app.slug === 'cyberchef') {
            await frame.waitForSelector('#ops-search'); await set(frame, '#ops-search', 'To Base64');
            await frame.click('#ops-list .op'); await set(frame, '#input', 'Cybervault offline'); await frame.click('#bake');
            await frame.waitForFunction(() => document.getElementById('output').value === 'Q3liZXJ2YXVsdCBvZmZsaW5l');
          } else if (app.slug === 'wikiinajar') {
            await frame.waitForFunction(() => Number(document.getElementById('statPages').textContent) > 20);
            await frame.evaluate(() => { location.hash = '#/search?q=DjVu'; });
            await frame.waitForFunction(() => document.body.textContent.includes('DjVu') && location.hash.includes('/search'));
          } else if (app.slug === 'yubnub') {
            await frame.waitForSelector('#cmdInput'); await set(frame, '#cmdInput', 'man random'); await frame.click('#btnGo');
            await frame.waitForFunction(() => document.body.textContent.includes('random'));
          } else if (app.slug === 'network-topology') {
            await frame.waitForSelector('#demo'); await frame.click('#demo');
            assert.equal(await frame.$eval('#host-count', node => node.textContent), '4');
          } else if (app.slug === 'netscope') {
            await frame.waitForSelector('#cidr'); await set(frame, '#cidr', '2001:db8::23/64'); await frame.click('#calculate');
            assert.match(await frame.$eval('#subnet-results', node => node.textContent), /18446744073709551616/u);
          } else if (app.slug === 'djvu-reader') {
            await frame.waitForSelector('#ebookFormats tr'); await (await frame.$('#ebookInput')).uploadFile(textFile); await frame.click('#ebookConvert');
            await frame.waitForFunction(() => ['ready', 'error'].includes(document.getElementById('ebookStatus').dataset.state), { timeout: 60000 });
            assert.equal(await frame.$eval('#ebookStatus', node => node.dataset.state), 'ready');
            const before = new Set(await readdir(r.downloadDir)); await frame.click('#ebookSave'); const out = await downloaded(before, '.djvu', r.downloadDir);
            assert.equal((await readFile(out.path)).subarray(0, 8).toString(), 'AT&TFORM');
            await frame.click('#ebookView'); await frame.waitForFunction(() => document.getElementById('status').textContent === 'Page 1 of 1 rendered locally.', { timeout: 30000 });
            assert.ok(await frame.$eval('#pageCanvas', canvas => !canvas.hidden && canvas.width > 100));
          } else if (app.slug === 'postcard-forge') {
            await frame.waitForSelector('#caption'); await set(frame, '#caption', 'Synthetic Cybervault card'); await frame.select('#exportFormat', 'svg');
            const before = new Set(await readdir(r.downloadDir)); await frame.click('#exportCard'); const svg = await downloaded(before, '.svg', r.downloadDir);
            assert.match(svg.text, /Synthetic Cybervault card/u); assert.match(svg.text, /width="6in"/u);
          }
          assert.equal(await page.$('[data-restoration-gate]'), null, 'local app selection never substitutes a capability note');
        }
        await page.screenshot({ path: join(screenshots, `cybervault-${mode}-embedded-forge.png`), fullPage: true });
      } finally { await r.close(); }
    });
    await test('Cybervault screensaver draws real canvas pixels and exits without presenting a security lock', async () => {
      const r = await boot('/public/apps/cybervault/index.html'), page = r.page;
      try {
        await clickText(page, 'Screensavers');
        const handle = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find((node) => node.textContent.trim().startsWith('The Matrix Digital Rain')));
        assert.ok(handle.asElement()); await handle.asElement().click(); await handle.dispose(); await page.waitForSelector('canvas'); await delay(1000);
        const lit = await page.$eval('canvas', (canvas) => { const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data; let count = 0; for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 30) count++; return count; }); assert.ok(lit > 1000, 'actual nonblank matrix pixels');
        await page.screenshot({ path: join(screenshots, 'cybervault-matrix-canvas.png'), fullPage: true }); await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('canvas'));
        assert.equal(await page.$('input[type=password]'), null); assert.match(await page.$eval('#desktop-safety', (node) => node.textContent), /No real authentication/u);
        await page.setViewport({ width: 390, height: 844 }); await page.reload({ waitUntil: 'networkidle0' }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true); await page.screenshot({ path: join(screenshots, 'cybervault-mobile.png'), fullPage: true });
      } finally { await r.close(); }
    });
    await test('every actual XDC boots after extraction, without reaching back into source directories', async () => {
      for (const app of RESTORED_APPS) {
        const r = await boot(`/.cache/app-backlog/browser/unpacked/${app.slug}/index.html`);
        try { await r.page.waitForSelector(app.family === 'desktop' ? '#cybervault-workbench' : app.family === 'suite' ? '[role=tab]' : '#app-title'); assert.match(await r.page.title(), new RegExp(app.slug === 'network-topology' ? 'Network Topology' : app.slug === 'netscope' ? 'NetScope' : app.family === 'suite' ? 'Haiku Workbench' : 'Cybervault', 'u')); }
        finally { await r.close(); }
      }
    });
  });
} finally { server.close(); }
