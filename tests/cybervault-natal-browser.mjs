/** Real square canvas, actual downloads and explicit cross-frame Files import. Original public data only. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { unzipSync } from 'fflate';
import { browserDeps, serve, withBrowser, ROOT } from './lib-browser.mjs';
const base = join(ROOT, '.cache/app-backlog/natal-browser'); await mkdir(base, { recursive: true });
const deps = await browserDeps(); if (!deps) throw new Error('Locked real Chromium required, no skipped natal acceptance.');
const extracted = await mkdtemp(join(base, 'extracted-'));
for (const [name, bytes] of Object.entries(unzipSync(await readFile(join(ROOT, 'cybervault.xdc'))))) {
  assert.ok(!name.startsWith('/') && !name.split('/').includes('..'));
  await mkdir(join(extracted, name, '..'), { recursive: true }); await writeFile(join(extracted, name), bytes);
}
const { server, port } = await serve(ROOT), origin = `http://127.0.0.1:${port}`;
async function click(frame, label, contains = false) {
  const handle = await frame.evaluateHandle((label, contains) => [...document.querySelectorAll('button')].find(node => contains ? node.textContent.includes(label) : node.textContent.trim() === label), label, contains);
  assert.ok(handle.asElement(), 'Missing actual button: ' + label); await handle.asElement().asLocator().click(); await handle.dispose();
}
async function download(dir, action, suffix) {
  const before = new Set(await readdir(dir)); await action();
  for (let n = 0; n < 300; n++) { const files = await readdir(dir), file = files.find(file => !before.has(file) && file.endsWith(suffix) && !files.includes(file + '.crdownload')); if (file) return readFile(join(dir, file)); await delay(25); }
  assert.fail('No completed actual download: ' + suffix);
}
try { await withBrowser(deps, async browser => {
  for (const mode of ['public', 'standalone']) await test(`Natal ${mode}: square responsive pixels, real PNG/JSON and consented inbox → persistent Files`, async () => {
    const context = await browser.createBrowserContext(), page = await context.newPage(), errors = [], external = [], missing = [], csp = [];
    const dir = await mkdtemp(join(base, 'downloads-')), session = await page.createCDPSession();
    await session.send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: context.id, downloadPath: dir });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error' && /Content Security Policy|Refused to /iu.test(msg.text())) csp.push(msg.text()); });
    page.on('response', response => { if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) missing.push(response.url()); });
    await page.setRequestInterception(true); page.on('request', request => { if (/^https?:/u.test(request.url()) && new URL(request.url()).origin !== origin) { external.push(request.url()); void request.abort(); } else void request.continue(); });
    try {
      await page.setViewport({ width: 1280, height: 1000 });
      await page.goto(origin + (mode === 'public' ? '/public/apps/cybervault/index.html' : extracted.slice(ROOT.length) + '/index.html'), { waitUntil: 'load' });
      await page.waitForSelector('#cybervault-workbench'); await click(page, 'Natal Chart');
      await page.waitForSelector('[data-natal-chart]');
      const maximize = await page.$eval('[data-natal-chart]', node => { const window = node.closest('div.absolute.flex.flex-col'); return !!window?.querySelector('button[title="Maximize"]'); });
      if (maximize) {
        const handle = await page.evaluateHandle(() => document.querySelector('[data-natal-chart]').closest('div.absolute.flex.flex-col').querySelector('button[title="Maximize"]'));
        await handle.asElement().asLocator().click(); await handle.dispose();
      }
      await page.$eval('[aria-label="Birth date"]', node => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(node, '2000-01-02'); node.dispatchEvent(new Event('input', { bubbles: true })); });
      await page.waitForFunction(() => document.querySelector('[data-natal-chart] canvas')?.width > 200);
      const jsonBytes = await download(dir, () => click(page, 'Download chart JSON'), '.json'), json = JSON.parse(jsonBytes);
      assert.equal(json.birthDate, '2000-01-02'); assert.match(json.warning, /NOT an astronomical ephemeris/u); assert.ok(json.placements.length >= 7);
      const png = await download(dir, () => click(page, 'Download chart PNG'), '.png');
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a'); assert.equal(png.readUInt32BE(16), png.readUInt32BE(20)); assert.ok(png.readUInt32BE(16) > 200);
      await click(page, 'Send chart to Files inbox'); await page.waitForFunction(() => document.querySelector('[data-natal-status]').textContent.includes('Queued PNG + JSON'));
      const queued = await page.evaluate(() => window.__cybervaultInbox.list()); assert.equal(queued.length, 1);
      assert.equal(await page.evaluate(() => JSON.stringify({ ...localStorage }).includes('2000-01-02')), false, 'queue alone cannot persist birth data');
      await click(page, 'Haiku Workbench');
      let frame = await (await page.waitForSelector('#cybervault-workbench')).contentFrame();
      await click(frame, 'Files', true); await frame.waitForSelector('#desktop-files-inbox');
      await click(frame, 'Import chart into Files'); await frame.waitForFunction(() => document.querySelector('#desktop-files-inbox').textContent.includes('Imported PNG + JSON'));
      assert.equal(await page.evaluate(() => window.__cybervaultInbox.list().length), 0);
      await frame.click('[data-vfs-path="/vault/natal"]');
      const jsonPath = queued[0].image.entries.find(entry => entry.path.endsWith('.json')).path;
      await frame.click('[data-vfs-path="' + jsonPath + '"]');
      assert.deepEqual(JSON.parse(await frame.$eval('[data-vfs-editor]', node => node.value)), json);
      const pngPath = jsonPath.replace(/\.json$/u, '.png'); await frame.click('[data-vfs-path="' + pngPath + '"]');
      await frame.waitForFunction(() => { const image = document.querySelector('img[alt="preview"]'); return image?.complete && image.naturalWidth > 200; });
      const restored = await download(dir, () => click(frame, '⤓ download'), '.png'); assert.deepEqual(restored, png);
      // Reloading the actual framed app drops its in-memory VFS; IDB must restore the explicit import.
      await frame.evaluate(() => location.reload()); await frame.waitForSelector('[data-vfs-path="/vault/natal"]');
      await frame.click('[data-vfs-path="/vault/natal"]'); await frame.waitForSelector('[data-vfs-path="' + jsonPath + '"]');
      await frame.click('[data-vfs-path="' + jsonPath + '"]'); assert.deepEqual(JSON.parse(await frame.$eval('[data-vfs-editor]', node => node.value)), json);
      await click(page, 'Natal Chart');
      for (const width of [1280, 390, 320]) {
        await page.setViewport({ width, height: 900 });
        await page.waitForFunction(() => { const canvas = document.querySelector('[data-natal-chart] canvas'), box = canvas?.getBoundingClientRect(); return box?.width > 200 && Math.abs(box.width - box.height) <= 1 && Math.abs(canvas.width - box.width) <= 2; });
        const metrics = await page.$eval('[data-natal-chart]', root => { const canvas = root.querySelector('canvas'), box = canvas.getBoundingClientRect(), pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data; let gold = 0; for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 150 && pixels[i + 1] > 80 && pixels[i + 2] < 180) gold++; return { width: box.width, height: box.height, overflow: root.scrollWidth > root.clientWidth + 1, gold }; });
        assert.ok(metrics.gold > 100); assert.equal(metrics.overflow, false); assert.ok(Math.abs(metrics.width - metrics.height) <= 1);
        await page.screenshot({ path: join(base, `natal-${mode}-${width}.png`), fullPage: true });
      }
    } finally { await context.close(); assert.deepEqual(errors, []); assert.deepEqual(external, []); assert.deepEqual(missing, []); assert.deepEqual(csp, []); }
  });
}); } finally { await new Promise(resolve => server.close(resolve)); }
