/** Real Chromium acceptance for the single original suite, nested Cybervault and portable clones.
 * Synthetic fixtures only. The separate save-transport test is NOT an Android/device result. */
import assert from 'node:assert/strict';
import { createHash, createDecipheriv, pbkdf2Sync } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { unzipSync } from '../vendor/fflate/index.mjs';
import { browserDeps, serve, withBrowser, ROOT } from './lib-browser.mjs';
const deps = await browserDeps(); if (!deps) throw new Error('Integrated suite requires the locked real Chromium; refusing to skip.');
const base = join(ROOT, '.cache/app-backlog/workbench-browser'), screens = join(ROOT, '.cache/app-backlog/browser/screenshots');
await mkdir(base, { recursive: true }); await mkdir(screens, { recursive: true });
const fixtures = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/haiku-workbench/banano-vectors.json'), 'utf8'));
const localAdapter = await readFile(join(ROOT, 'apps/html5-offline-launcher/app/src/main/assets/launcher/local-files.js'), 'utf8');
const { server, port } = await serve(ROOT), origin = `http://127.0.0.1:${port}`;
const suitePath = '/public/apps/haiku-workbench/index.html';
async function set(frame, selector, value) { await frame.$eval(selector, (node, text) => { const descriptor = Object.getOwnPropertyDescriptor(node.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value'); descriptor.set.call(node, text); node.dispatchEvent(new Event('input', { bubbles: true })); }, value); }
async function click(frame, text, { contains = false } = {}) {
  const handle = await frame.evaluateHandle((value, part) => [...document.querySelectorAll('button')].find((node) => part ? node.textContent.includes(value) : node.textContent.trim() === value), text, contains);
  const node = handle.asElement(); assert.ok(node, 'Missing original UI button: ' + text);
  // The original studio changes panel height after forging. Retain a trusted
  // pointer click, but wait for stable geometry rather than hitting stale pixels.
  await node.asLocator().click(); await handle.dispose();
}
async function tab(frame, label) { await click(frame, label, { contains: true }); await frame.waitForFunction((title) => [...document.querySelectorAll('[role=tab][aria-selected=true]')].some((node) => node.textContent.includes(title)), {}, label); }
async function downloaded(dir, action, suffix) {
  const before = new Map(await Promise.all((await readdir(dir)).map(async (name) => [name, (await stat(join(dir, name))).mtimeMs]))); await action();
  for (let i = 0; i < 600; i++) {
    const files = await readdir(dir);
    for (const name of files.filter((name) => name.endsWith(suffix) && !files.includes(name + '.crdownload'))) {
      const path = join(dir, name);
      // Chromium can overwrite an existing same-name download. Observe the
      // completed file's modification too, rather than waiting for a new name.
      if (!before.has(name) || (await stat(path)).mtimeMs > before.get(name)) { const bytes = await readFile(path); return { path, name, bytes, text: bytes.toString('utf8') }; }
    }
    await delay(25);
  }
  assert.fail('No completed actual Chromium download: ' + suffix);
}
async function imageLoaded(frame, selector) { await frame.waitForFunction((selector) => { const img = document.querySelector(selector); return img?.complete && img.naturalWidth > 0; }, {}, selector); }
async function frameOf(parent, selector) { return (await parent.waitForSelector(selector)).contentFrame(); }
async function unpack(name) {
  const entries = unzipSync(new Uint8Array(await readFile(join(ROOT, name + '.xdc')))), target = join(base, 'extracted', name);
  for (const [name, bytes] of Object.entries(entries)) { assert.ok(!name.startsWith('/') && !name.split('/').includes('..')); await mkdir(join(target, name, '..'), { recursive: true }); await writeFile(join(target, name), bytes); }
  return '/.cache/app-backlog/workbench-browser/extracted/' + name + '/index.html';
}
try {
  await withBrowser(deps, async (browser) => {
    async function boot(path, { nativeTransport = false } = {}) {
      const context = await browser.createBrowserContext(), page = await context.newPage(), errors = [], external = [], missing = [], csp = [];
      page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (message) => { if (message.type() === 'error' && /Content Security Policy|Refused to /i.test(message.text())) csp.push(message.text()); });
      page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) missing.push(r.url()); });
      await page.setRequestInterception(true); page.on('request', (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== origin) { external.push(r.url()); void r.abort(); } else void r.continue(); });
      page.on('dialog', (dialog) => void dialog.accept());
      if (nativeTransport) await page.evaluateOnNewDocument((script) => {
        if (window !== window.top) return;
        window.__saveRequests = []; let active;
        window.prompt = (kind, value) => {
          if (kind !== 'html5-local-file-v1') throw new Error('Unexpected native protocol.');
          const request = JSON.parse(value); window.__saveRequests.push(request);
          if (request.op === 'begin') { active = { ...request, chunks: [] }; return JSON.stringify({ status: 'ready', id: 'browser-transport-fixture' }); }
          if (request.op === 'chunk') { active.chunks.push(request.base64); return JSON.stringify({ status: 'chunk', seq: active.chunks.length }); }
          if (request.op === 'cancel') return JSON.stringify({ status: 'canceled' });
          window.__transportComplete = active;
          // Explicit browser-only protocol double. Real native write/read-back/hash
          // remains enforced by unchanged Java and its Android instrumentation.
          return JSON.stringify({ status: 'saved', bytes: active.size, sha256: 'a'.repeat(64) });
        };
        (0, eval)(script);
      }, localAdapter);
      const downloads = await mkdtemp(join(base, 'downloads-')), session = await page.createCDPSession();
      await session.send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: context.id, downloadPath: downloads });
      await page.setViewport({ width: 1440, height: 1050 });
      try { await page.goto(origin + path, { waitUntil: 'load' }); }
      catch (error) { await context.close(); throw new Error('Boot failed for ' + path + ': ' + error.message + '; errors=' + errors.join('|') + '; missing=' + missing.join('|')); }
      return { page, context, downloads, errors, external, missing, csp, async close() { await context.close(); assert.deepEqual(errors, [], 'No uncaught runtime errors'); assert.deepEqual(external, [], 'No external requests'); assert.deepEqual(missing, [], 'No missing portable assets'); assert.deepEqual(csp, [], 'No blocked required functionality'); } };
    }
    await test('original Art Studio forges fantasy cards and saves exact SVG/PNG/metadata/ZIP plus cross-tab Files', async () => {
      const ui = await boot(suitePath + '#tool=studio'), page = ui.page;
      try {
        assert.equal(await page.$$eval('[role=tab]', (nodes) => nodes.length), 14);
        await click(page, 'Arcane Seed Cards', { contains: true }); await imageLoaded(page, 'main img');
        assert.equal(await page.$eval('main textarea', (node) => node.value), 'public-arcana-study');
        const initial = await page.$eval('main img', (node) => node.src);
        await set(page, 'main textarea', 'synthetic browser art seed'); await click(page, 'Generate Card Art Set', { contains: true });
        await page.waitForFunction((initial) => document.querySelector('main img').src !== initial && [...document.querySelectorAll('button')].some((node) => node.textContent.includes('Generate Card Art Set') && !node.disabled), {}, initial);
        await page.waitForFunction(() => [...document.querySelectorAll('main img')].every((img) => img.complete && img.naturalWidth > 0));
        const svg = await downloaded(ui.downloads, () => click(page, 'SVG card'), '.svg'); assert.ok(svg.text.startsWith('<svg')); assert.match(svg.text, /Arcana|arcana|svg/);
        const png = await downloaded(ui.downloads, () => click(page, 'PNG 2×'), '.png'); assert.equal(png.bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
        assert.equal(png.bytes.readUInt32BE(16), 1488); assert.equal(png.bytes.readUInt32BE(20), 2078, '2× PNG preserves the original 744×1039 card, not a squashed square');
        await page.waitForFunction(() => document.querySelector('main').textContent.includes('PNG prepared for download'));
        const metadata = await downloaded(ui.downloads, () => click(page, 'metadata'), '.json'); assert.ok(JSON.parse(metadata.text)); assert.doesNotMatch(metadata.text, /synthetic browser art seed|"privateKey"|"mnemonic"/);
        const archive = await downloaded(ui.downloads, () => click(page, 'export card-set ZIP'), '.zip'); const files = unzipSync(new Uint8Array(archive.bytes)); assert.equal(Object.keys(files).filter((name) => name.endsWith('.svg')).length, 6); assert.deepEqual(Buffer.from(files['cards/0001.svg']), svg.bytes);
        await click(page, 'save selected card to Files'); await tab(page, 'Files'); await page.click('[data-vfs-path="/vault/cards"]'); await page.click('[data-vfs-path="/vault/cards/arcana-card-1.svg"]'); await imageLoaded(page, 'img[alt=preview]');
        const restored = await downloaded(ui.downloads, () => click(page, '⤓ download'), '.svg'); assert.deepEqual(restored.bytes, svg.bytes);
        await page.screenshot({ path: join(screens, 'original-cards-files.png'), fullPage: true });
      } finally { await ui.close(); }
    });
    await test('Art Studio Nocturne Bloom produces original geometric-flower card artwork without a game or value claim', async () => {
      const ui = await boot(suitePath + '#tool=studio'), page = ui.page;
      try {
        await click(page, 'Arcane Seed Cards', { contains: true }); await imageLoaded(page, 'main img');
        await click(page, 'Nocturne Bloom study', { contains: true });
        assert.equal(await page.$eval('main textarea', (node) => node.value), 'nocturne-bloom-art-studio-v1');
        assert.equal(await page.$$eval('main label', (labels) => labels.find((node) => node.textContent.includes('card title'))?.querySelector('input')?.value), 'Nocturne Bloom');
        const before = await page.$eval('main img', (node) => node.src);
        await click(page, 'Generate Card Art Set', { contains: true });
        await page.waitForFunction((source) => document.querySelector('main img')?.src !== source && document.querySelector('main img')?.alt === 'Nocturne Bloom', {}, before);
        await imageLoaded(page, 'main img');
        const svg = await downloaded(ui.downloads, () => click(page, 'SVG card'), '.svg');
        assert.match(svg.text, /<g aria-label="Original Art Studio Nocturne Bloom illustration"/);
        assert.match(svg.text, /translate\(468 382\)/); assert.match(svg.text, /Nocturne Bloom/);
        await (await page.$('main img')).screenshot({ path: join(ROOT, 'artifacts/nocturne-bloom-card-preview.png') });
        const metadata = JSON.parse((await downloaded(ui.downloads, () => click(page, 'metadata'), '.json')).text);
        assert.equal(metadata.name, 'Nocturne Bloom');
        assert.match(metadata.warning, /not an official or playable game card.*No collectible or monetary value is assigned/i);
      } finally { await ui.close(); }
    });
    await test('Ensō brush renders configurable artwork and a bounded forge completes with real SVG and metadata downloads', async () => {
      const ui = await boot(suitePath + '#tool=enso'), page = ui.page;
      try {
        await imageLoaded(page, 'img[alt="ensō"]'); const before = await page.$eval('img[alt="ensō"]', (node) => node.src);
        await set(page, 'main input:not([type])', '1234ABCD'); await page.waitForFunction((before) => document.querySelector('img[alt="ensō"]').src !== before, {}, before);
        const svg = await downloaded(ui.downloads, () => click(page, 'Export SVG'), '.svg'); assert.ok(svg.bytes.length > 1000); assert.ok(svg.text.includes('<svg'));
        await click(page, 'Forge Poetic Asset Collectible', { contains: true }); await page.waitForFunction(() => [...document.querySelectorAll('button')].some((button) => button.textContent === 'Export Meta JSON'), { timeout: 15000 });
        const metadata = await downloaded(ui.downloads, () => click(page, 'Export Meta JSON'), '.json'); assert.ok(JSON.parse(metadata.text));
        assert.match(await page.$eval('main', (node) => node.textContent), /32-bit collectible ID/);
        await page.screenshot({ path: join(screens, 'original-enso-forge.png'), fullPage: true });
      } finally { await ui.close(); }
    });
    await test('Fridge Magnets pointer-drag changes the poem; real .txt and Files saves agree exactly', async () => {
      const ui = await boot(suitePath + '#tool=magnets'), page = ui.page;
      try {
        await click(page, 'clear'); await set(page, 'input[placeholder="word or phrase"]', 'moon river wind'); await click(page, 'add');
        const tile = await page.$('main div.cursor-grab'), box = await tile.boundingBox(); assert.ok(box);
        const start = await tile.evaluate((node) => ({ left: node.style.left, top: node.style.top }));
        await page.mouse.move(box.x + 8, box.y + 6); await page.mouse.down(); await page.mouse.move(box.x + 90, box.y + 100, { steps: 8 }); await page.mouse.up();
        const end = await tile.evaluate((node) => ({ left: node.style.left, top: node.style.top })); assert.notDeepEqual(end, start);
        const poem = await downloaded(ui.downloads, () => click(page, 'save .txt'), '.txt'); assert.equal(poem.text.split(/\s+/).filter(Boolean).sort().join(' '), 'moon river wind');
        await click(page, 'save poem to Files'); await tab(page, 'Files'); await page.click('[data-vfs-path="/vault/poetry"]'); await page.click('[data-vfs-path="/vault/poetry/magnet-poem.txt"]');
        assert.equal(await page.$eval('[data-vfs-editor]', (node) => node.value), poem.text);
      } finally { await ui.close(); }
    });
    await test('Files actually uploads, edits, renames, backs up, erases and imports; hostile image cannot partially write', async () => {
      const ui = await boot(suitePath + '#tool=files'), page = ui.page, original = 'Synthetic Unicode poem — 春\n';
      const textPath = join(base, 'synthetic-poem.txt'); await writeFile(textPath, original);
      try {
        await page.waitForSelector('#vfs-upload'); await (await page.$('#vfs-upload')).uploadFile(textPath); await page.waitForSelector('[data-vfs-path="/vault/synthetic-poem.txt"]');
        await page.click('[data-vfs-path="/vault/synthetic-poem.txt"]'); assert.equal(await page.$eval('[data-vfs-editor]', (node) => node.value), original);
        await set(page, '[data-vfs-editor]', original + 'Edited locally.'); await click(page, 'save text edits'); await page.waitForFunction(() => document.getElementById('vfs-status')?.textContent.includes('Saved plaintext edits'));
        await set(page, '#vfs-rename', '../escape.txt'); await click(page, 'rename'); assert.match(await page.$eval('#vfs-status', (node) => node.textContent), /filename without slashes/);
        await set(page, '#vfs-rename', 'renamed-poem.txt'); await click(page, 'rename'); await page.waitForSelector('[data-vfs-path="/vault/renamed-poem.txt"]');
        const image = await downloaded(ui.downloads, () => click(page, '⤓ .hfs.json (plaintext)'), '.json'); const snapshot = JSON.parse(image.text); assert.ok(snapshot.entries.some((entry) => entry.path === '/vault/renamed-poem.txt'));
        const zip = await downloaded(ui.downloads, () => click(page, '⤓ vault.zip (plaintext)'), '.zip'); assert.equal(Buffer.from(unzipSync(new Uint8Array(zip.bytes))['vault/renamed-poem.txt']).toString(), original + 'Edited locally.');
        const hostile = join(base, 'synthetic-hostile.hfs.json'); await writeFile(hostile, JSON.stringify({ format: 'haiku-vfs', version: 1, entries: [{ path: '/vault/should-not-exist.txt', type: 'file', mime: 'text/plain', encoding: 'utf8', data: 'do not write' }, { path: '/../escape', type: 'dir' }] }));
        await (await page.$('#vfs-import')).uploadFile(hostile); await page.waitForFunction(() => document.getElementById('vfs-status')?.textContent.includes('Invalid, noncanonical')); assert.equal(await page.$('[data-vfs-path="/vault/should-not-exist.txt"]'), null);
        await click(page, 'erase filesystem'); await page.waitForFunction(() => document.getElementById('vfs-status')?.textContent.includes('Filesystem erased'));
        await (await page.$('#vfs-import')).uploadFile(image.path); await page.waitForFunction(() => document.getElementById('vfs-status')?.textContent.includes('Imported'));
        await page.click('[data-vfs-path="/vault"]'); await page.click('[data-vfs-path="/vault/renamed-poem.txt"]'); assert.equal(await page.$eval('[data-vfs-editor]', (node) => node.value), original + 'Edited locally.');
      } finally { await ui.close(); }
    });
    await test('existing Banano tab renders a pinned rare MonKey offline, mines real bounded accounts, selects winners and cancels without stale commits', async () => {
      const ui = await boot(suitePath + '#tool=banano'), page = ui.page;
      const fixture = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/haiku-workbench/monkey-winning.json'), 'utf8'));
      try {
        await page.waitForSelector('#monkey-start');
        await set(page, '#banano-seed', fixture.seed); await page.click('#banano-derive');
        await page.waitForFunction(() => document.querySelector('#monkey-preview-label').textContent.includes('Flamethrower'));
        assert.equal(await page.$eval('#banano-address', node => node.textContent), fixture.address);
        assert.ok(await page.$('#monkey-preview svg')); assert.match(await page.$eval('#banano-miner', node => node.textContent), /live-service matches are not verified/u);
        assert.ok(await page.$('#monkey-preview [data-offline-accessory="flamethrower"]'));
        const flamePixels = await page.$eval('#monkey-preview svg', async svg => {
          const image = new Image(); image.src = 'data:image/svg+xml;base64,' + btoa(new XMLSerializer().serializeToString(svg)); await image.decode();
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = 200;
          const context = canvas.getContext('2d'); context.drawImage(image, 0, 0, 200, 200);
          const pixels = context.getImageData(0, 104, 28, 40).data; let count = 0;
          for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 230 && pixels[i + 1] > 60 && pixels[i + 1] < 170 && pixels[i + 2] < 80) count++;
          return count;
        });
        assert.ok(flamePixels > 60, 'rare item must paint actual fire, not an absent emoji-font box');
        await page.screenshot({ path: join(screens, 'banano-monkey-offline-flamethrower.png'), fullPage: true });
        await page.select('#monkey-targets', 'joint', 'cigar', 'pipe', 'tongue', 'confused', 'meh', 'toothy', 'smile');
        await set(page, '#monkey-limit', '3'); await page.click('#monkey-start');
        await page.waitForFunction(() => document.getElementById('monkey-status').textContent.includes('Mining finished'));
        assert.equal(await page.$$eval('#monkey-results article', nodes => nodes.length), 3);
        assert.match(await page.$eval('#monkey-status', node => node.textContent), /3 candidate\(s\), 3 match/u);
        const address = await page.$eval('#monkey-results article p.z-mono', node => node.textContent);
        await page.click('#monkey-results article button'); assert.equal(await page.$eval('#banano-address', node => node.textContent), address);
        const winner = { schema: 1, seed: await page.$eval('#banano-seed', node => node.value), index: Number(await page.$eval('#banano-index', node => node.value)) };
        const password = 'synthetic mined winner roundtrip';
        await set(page, '#banano-password', password);
        const saved = await downloaded(ui.downloads, () => page.click('#banano-export'), '.bananovault');
        const magic = 'banano-lab-v1:', packet = Buffer.from(saved.text.trim().slice(magic.length), 'base64');
        const key = pbkdf2Sync(password, packet.subarray(1, 17), 600000, 32, 'sha256');
        const decipher = createDecipheriv('aes-256-gcm', key, packet.subarray(17, 29));
        decipher.setAAD(Buffer.from(magic)); decipher.setAuthTag(packet.subarray(-16));
        assert.deepEqual(JSON.parse(Buffer.concat([decipher.update(packet.subarray(29, -16)), decipher.final()])), winner);
        await page.click('#banano-clear'); await set(page, '#banano-password', password);
        await (await page.$('#banano-file')).uploadFile(saved.path);
        await page.waitForFunction(() => document.getElementById('banano-status').textContent.includes('Authenticated and re-derived'));
        assert.equal(await page.$eval('#banano-address', node => node.textContent), address);
        assert.ok(await page.$('#monkey-preview svg'));
        assert.equal(await page.$eval('#banano-password', node => node.value), '');
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['zen-theme-id']);
        await page.select('#monkey-targets', 'crown', 'jester'); await page.select('#monkey-mode', 'all');
        assert.equal(await page.$eval('#monkey-start', node => node.disabled), true);
        await page.select('#monkey-mode', 'any'); await page.select('#monkey-targets', 'flamethrower'); await set(page, '#monkey-limit', '20000');
        await page.click('#monkey-start'); await page.click('#monkey-stop');
        const stopped = await page.$eval('#monkey-status', node => node.textContent); await delay(120);
        assert.equal(await page.$eval('#monkey-status', node => node.textContent), stopped); assert.match(stopped, /stopped/u);
        await page.click('#banano-clear'); assert.equal(await page.$$eval('#monkey-results article', nodes => nodes.length), 0); assert.equal(await page.$('#monkey-preview svg'), null);
        await page.screenshot({ path: join(screens, 'banano-monkey-offline-miner.png'), fullPage: true });
      } finally { await ui.close(); }
    });
    await test('Cryptomonopoly is an actual replayable local game; tabs and mobile picker remain reachable', async () => {
      const ui = await boot(suitePath + '#tool=monopoly'), page = ui.page;
      try {
        const before = await page.$eval('main', (node) => node.textContent); await click(page, '🎲 roll'); await page.waitForFunction((before) => document.querySelector('main').textContent !== before, {}, before);
        await click(page, '↪️ pass'); await click(page, '⏭ end turn'); await page.waitForFunction(() => document.querySelector('main').textContent.includes('Bot-Satoshi'));
        await page.focus('[role=tab][aria-selected=true]'); await page.keyboard.press('End'); assert.match(await page.$eval('[role=tab][aria-selected=true]', (node) => node.textContent), /Banano Lab/);
        for (const width of [320, 390]) {
          await page.setViewport({ width, height: 844 }); await page.select('#suite-tool-picker', 'studio'); await click(page, 'Arcane Seed Cards', { contains: true }); await imageLoaded(page, 'main img');
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'mobile fantasy-card layout must not overflow at ' + width);
          await page.select('#suite-tool-picker', 'files'); await page.waitForSelector('#vfs-upload'); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
        }
        await page.screenshot({ path: join(screens, 'original-suite-mobile-files.png'), fullPage: true });
      } finally { await ui.close(); }
    });
    await test('Banano Lab real public-card and encrypted-file downloads, independent decoding, tamper refusal and file re-import', async () => {
      const ui = await boot(suitePath + '#tool=banano'), page = ui.page, password = 'synthetic Chromium Banano passphrase';
      try {
        await page.click('details summary'); await page.click('#banano-fixture'); assert.equal(await page.$eval('#banano-address', (node) => node.textContent), fixtures.published.seed0Address);
        const card = await downloaded(ui.downloads, () => page.click('#banano-card'), '.json'); assert.equal(JSON.parse(card.text).address, fixtures.published.seed0Address); assert.doesNotMatch(card.text, /seed|privateKey/);
        await set(page, '#banano-password', password); const saved = await downloaded(ui.downloads, () => page.click('#banano-export'), '.bananovault');
        const magic = 'banano-lab-v1:', packet = Buffer.from(saved.text.trim().slice(magic.length), 'base64'), key = pbkdf2Sync(password, packet.subarray(1, 17), 600000, 32, 'sha256'), decipher = createDecipheriv('aes-256-gcm', key, packet.subarray(17, 29));
        decipher.setAAD(Buffer.from(magic)); decipher.setAuthTag(packet.subarray(-16)); assert.deepEqual(JSON.parse(Buffer.concat([decipher.update(packet.subarray(29, -16)), decipher.final()])), { schema: 1, seed: '0'.repeat(64), index: 0 });
        await set(page, '#banano-password', 'incorrect password'); await (await page.$('#banano-file')).uploadFile(saved.path); await page.waitForFunction(() => document.getElementById('banano-status').textContent.includes('Import refused; session unchanged'));
        assert.equal(await page.$eval('#banano-address', (node) => node.textContent), fixtures.published.seed0Address);
        await page.click('#banano-clear'); await set(page, '#banano-password', password); await (await page.$('#banano-file')).uploadFile(saved.path); await page.waitForFunction(() => document.getElementById('banano-status').textContent.includes('Authenticated and re-derived'));
        assert.equal(await page.$eval('#banano-address', (node) => node.textContent), fixtures.published.seed0Address); assert.equal(await page.$eval('#banano-password', (node) => node.value), '');
        await tab(page, 'PIM'); assert.match(await page.$eval('main', (node) => node.textContent), /No peer, sent message, or delivery receipt is simulated/); assert.equal(await page.$('button[disabled=false]'), null);
        await tab(page, 'Banano Lab'); assert.equal(await page.$eval('#banano-seed', (node) => node.value), ''); assert.equal(await page.$eval('#banano-private-key', (node) => node.textContent), '');
      } finally { await ui.close(); }
    });
    await test('Cybervault boots into the original suite, same-window shortcuts really focus tools and work offline on mobile', async () => {
      const ui = await boot('/public/apps/cybervault/index.html'), page = ui.page;
      try {
        assert.equal(await page.$('#enter-local-desktop'), null); let frame = await frameOf(page, '#cybervault-workbench'); await frame.waitForSelector('main img'); await imageLoaded(frame, 'main img');
        assert.match(await frame.$eval('[role=tab][aria-selected=true]', (node) => node.textContent), /Art Studio/);
        await click(page, 'Banano Lab'); frame = await frameOf(page, '#cybervault-workbench'); await frame.waitForSelector('#banano-lab'); assert.equal(await page.$$eval('#cybervault-workbench', (nodes) => nodes.length), 1);
        await frame.click('details summary'); await frame.click('#banano-fixture'); assert.equal(await frame.$eval('#banano-address', (node) => node.textContent), fixtures.published.seed0Address);
        const card = await downloaded(ui.downloads, () => frame.click('#banano-card'), '.json'); assert.equal(JSON.parse(card.text).address, fixtures.published.seed0Address);
        await tab(frame, 'Haiku Research'); const research = await frameOf(frame, '#haiku-research-frame'); await research.waitForSelector('#public-vector'); await research.click('details.fixture summary'); await research.click('#public-vector'); await research.waitForFunction(() => !document.getElementById('candidate').hidden);
        await page.setViewport({ width: 390, height: 844 }); await page.waitForFunction(() => document.querySelector('#cybervault-workbench').clientWidth > 350); frame = await frameOf(page, '#cybervault-workbench'); await frame.select('#suite-tool-picker', 'studio'); await imageLoaded(frame, 'main img');
        assert.equal(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
        await page.screenshot({ path: join(screens, 'cybervault-original-suite-mobile.png'), fullPage: true });
      } finally { await ui.close(); }
    });
    await test('nested child Blobs reach the unchanged top save adapter with exact bytes; browser protocol double is not Android acceptance', async () => {
      const ui = await boot('/public/apps/cybervault/index.html', { nativeTransport: true }), page = ui.page;
      try {
        const suite = await frameOf(page, '#cybervault-workbench'); await tab(suite, 'Haiku Research'); const research = await frameOf(suite, '#haiku-research-frame'); await research.click('details.fixture summary'); await research.click('#public-vector'); await research.waitForFunction(() => !document.getElementById('candidate').hidden); await research.click('#keep');
        const password = 'synthetic nested transport passphrase'; await set(research, '#passphrase', password); await research.click('#export'); await page.waitForFunction(() => !!window.__transportComplete);
        const request = await page.evaluate(() => window.__transportComplete), bytes = Buffer.concat(request.chunks.map((part) => Buffer.from(part, 'base64')));
        assert.equal(request.name, 'poetic-research.haikuvault'); assert.equal(request.size, bytes.length); assert.ok(bytes.toString().startsWith('haiku-vault-v1.')); assert.doesNotMatch(bytes.toString(), /abandon/);
        assert.equal(await page.evaluate(() => window.__saveRequests.filter((item) => item.op === 'begin').length), 1);
        await page.evaluate(() => { window.__transportComplete = null; });
        await suite.evaluate(() => { const url = URL.createObjectURL(new Blob(['immediate revoke — exact synthetic bytes'])); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'synthetic.txt'; anchor.click(); URL.revokeObjectURL(url); });
        await page.waitForFunction(() => !!window.__transportComplete); const immediate = await page.evaluate(() => window.__transportComplete); assert.equal(Buffer.concat(immediate.chunks.map((part) => Buffer.from(part, 'base64'))).toString(), 'immediate revoke — exact synthetic bytes');
      } finally { await ui.close(); }
    });
    await test('actual Quine HTML and XDC downloads reboot with the integrated tools and no missing network resource', async () => {
      const ui = await boot(suitePath + '#tool=quine'), page = ui.page;
      try {
        const html = await downloaded(ui.downloads, () => click(page, 'download quine (.html)', { contains: true }), '.html'); assert.ok(html.text.includes('Banano Lab')); assert.ok(!html.text.includes('<script src="webxdc.js">'));
        // Reopen the completed file itself from an otherwise empty directory.
        const clone = '/.cache/app-backlog/workbench-browser/' + html.path.split('/').slice(-2).join('/');
        await page.goto(origin + clone + '#tool=banano', { waitUntil: 'networkidle0' }); await page.waitForSelector('#banano-lab');
        await tab(page, 'Quine'); const xdc = await downloaded(ui.downloads, () => click(page, 'download Webxdc (.xdc)', { contains: true }), '.xdc'); const files = unzipSync(new Uint8Array(xdc.bytes)); assert.ok(files['index.html'] && files['manifest.toml'] && files['icon.png']);
        const target = join(base, 'runtime-quine'); for (const [name, bytes] of Object.entries(files)) { await mkdir(join(target, name, '..'), { recursive: true }); await writeFile(join(target, name), bytes); }
        // Real hosts supply webxdc.js. An empty test stub cannot enable chat.
        await writeFile(join(target, 'webxdc.js'), '/* browser-only host slot; no simulated API */'); await page.goto(origin + '/.cache/app-backlog/workbench-browser/runtime-quine/index.html#tool=studio', { waitUntil: 'networkidle0' }); await click(page, 'Arcane Seed Cards', { contains: true }); await imageLoaded(page, 'main img');
      } finally { await ui.close(); }
    });
    await test('canonical/Cybervault and each legacy-filename XDC contain and run the SAME integrated suite after extraction', async () => {
      for (const name of ['haiku-workbench', 'cybervault', 'zen-wallet', 'bip39-haiku', 'haikuie']) {
        const path = await unpack(name), ui = await boot(path + '#tool=studio');
        try {
          const page = name === 'cybervault' ? await frameOf(ui.page, '#cybervault-workbench') : ui.page;
          await page.waitForSelector('[role=tab]'); assert.equal(await page.$$eval('[role=tab]', (nodes) => nodes.length), 14);
          await tab(page, 'Banano Lab'); await page.click('details summary'); await page.click('#banano-fixture'); assert.equal(await page.$eval('#banano-address', (node) => node.textContent), fixtures.published.seed0Address);
          const card = await downloaded(ui.downloads, () => page.click('#banano-card'), '.json'); assert.equal(JSON.parse(card.text).address, fixtures.published.seed0Address);
        } finally { await ui.close(); }
      }
      for (const name of ['zen-wallet', 'bip39-haiku', 'haikuie']) {
        const ui = await boot('/public/apps/' + name + '/index.html');
        try { await ui.page.waitForSelector('#haiku-research-frame'); assert.ok(ui.page.url().endsWith('/haiku-workbench/index.html#tool=research')); }
        finally { await ui.close(); }
      }
    });
  });
} finally { await new Promise((done) => server.close(done)); }
