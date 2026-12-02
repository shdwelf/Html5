#!/usr/bin/env node
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, writeFile, readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { browserDeps, withBrowser } from './lib-browser.mjs';
import { createSignalLabServer } from '../tools/sdr/server.mjs';
import { createAppLibraryServer } from '../tools/serve-reviewed-apps.mjs';
import { kiwiFixture } from './fixtures-sdr.mjs';
import { decryptCapture } from '../apps/sdr-workbench/vault.mjs';
import { decodeIQ } from '../apps/sdr-workbench/dsp.mjs';

const evidenceRoot = resolve('.cache/sdr-workbench/browser');
await mkdir(evidenceRoot, { recursive: true });
// Every invocation and browser context gets fresh download paths. An earlier
// successful download must never make a later broken export test pass.
const output = await mkdtemp(join(evidenceRoot, 'run-'));
const startedAt = new Date().toISOString();
const files = [], scenarios = [], sessions = [], harnessErrors = [];
const expectedScenarios = 6;
const delay = ms => new Promise(r => setTimeout(r, ms));
let serial = 0, fixture, server, finished = false;
const errorRecord = error => ({ name: error.name, message: error.message, stack: String(error.stack).slice(0, 6000) });
async function record() {
  const status = !finished ? 'running' : harnessErrors.length === 0 && scenarios.length === expectedScenarios && scenarios.every(s => s.status === 'passed') ? 'passed' : 'failed';
  const receipt = { schema: 'signal-lab-browser-evidence/2', status, startedAt, runDirectory: output, expectedScenarios, scenarios, sessions, harnessErrors, files,
    scope: 'Real Chromium DSP/UI/downloads and local synthetic Kiwi fixture only. A failed/running receipt is not acceptance. Not public-receiver, RF, USB, QEMU or Ghidra acceptance.' };
  const data = JSON.stringify(receipt, null, 2) + '\n';
  await writeFile(join(output, 'receipt.json'), data);
  await writeFile(join(evidenceRoot, 'receipt.json'), data);
}
await record(); // Replace stale success before any test, including launch failures.

async function waitForDownload(dir, ext, before) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    const names = await readdir(dir);
    const file = names.find(n => !before.has(n) && n.endsWith(ext) && !n.endsWith('.crdownload'));
    if (file) return { path: join(dir, file), bytes: await readFile(join(dir, file)) };
    await delay(50);
  }
  throw new Error('No new completed ' + ext + ' download');
}
async function scenario(t, name, fn) {
  await t.test(name, async () => {
    const row = { name, status: 'running' }, start = Date.now();
    scenarios.push(row);
    try { await fn(); row.status = 'passed'; }
    catch (error) { row.status = 'failed'; row.error = errorRecord(error); throw error; }
    finally { row.durationMs = Date.now() - start; await record(); }
  });
}
async function uiState(page) {
  return page.evaluate(() => Object.fromEntries(['status', 'vault-status', 'session-label', 'metric-samples', 'receiver'].map(id => [id, document.getElementById(id)?.textContent.slice(0, 350)]))).catch(() => ({ unavailable: true }));
}

try {
  const deps = await browserDeps();
  if (!deps) throw new Error('Locked Chromium/puppeteer dev dependencies are required.');
  fixture = await kiwiFixture();
  server = createSignalLabServer(fixture);
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  await withBrowser(deps, async browser => {
    async function boot(url = origin + '/') {
      const context = await browser.createBrowserContext(), page = await context.newPage();
      const row = { id: ++serial, errors: [], external: [] }; sessions.push(row);
      const dir = join(output, 'session-' + serial); await mkdir(dir);
      const expectedOrigin = new URL(url).origin;
      page.on('pageerror', e => row.errors.push(e.message));
      page.on('request', r => { if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== expectedOrigin) row.external.push(r.url()); });
      try {
        await page.setViewport({ width: 1480, height: 1100 });
        const cdp = await page.createCDPSession();
        await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => document.getElementById('metric-peak').textContent.includes('dBFS') && !document.getElementById('metric-peak').textContent.includes('−−') && !document.getElementById('receiver').textContent.includes('Loading'));
      } catch (error) {
        row.ui = await uiState(page); row.bootError = errorRecord(error);
        await page.screenshot({ path: join(output, 'failure-session-' + row.id + '.png'), fullPage: true }).catch(() => {});
        await context.close(); throw error;
      }
      return { page, dir,
        async save(selector, ext) { const before = new Set(await readdir(dir)); await page.click(selector); return waitForDownload(dir, ext, before); },
        async close() {
          row.ui = await uiState(page);
          try { assert.deepEqual(row.errors, []); assert.deepEqual(row.external, []); }
          finally { await context.close(); }
        },
      };
    }
    async function field(p, id, value) {
      await p.$eval('#' + id, (n, v) => { n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); }, String(value));
    }
    await test('real Chromium: receive-only SDR workbench', { timeout: 180000 }, async t => {
      await scenario(t, 'startup is synthetic and passive, canvases draw measured samples, desktop/mobile layouts fit', async () => {
        const r = await boot(), p = r.page;
        try {
          assert.equal(fixture.connections, 0);
          assert.equal(await p.$eval('#session-label', n => n.textContent), 'SYNTHETIC DEMO');
          assert.match(await p.$eval('#metric-rate', n => n.textContent), /12/);
          const canvas = await p.evaluate(() => { const c = document.getElementById('spectrum'), a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let green = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 1] > a[i] + 25 && a[i + 1] > 110) green++; return green; });
          assert.ok(canvas > 100, 'FFT trace must be rendered, not an empty styled panel');
          await p.select('#scene', 'tones'); await p.click('#load-demo');
          await p.waitForFunction(() => document.getElementById('plot-source').textContent.includes('Two-tone'));
          await p.waitForFunction(() => Math.abs(parseFloat(document.getElementById('metric-peak').textContent) + 6.94) < .8);
          await p.click('#pause'); assert.equal(await p.$eval('#pause', n => n.getAttribute('aria-label')), 'Resume display'); await p.click('#pause');
          await delay(10000); await p.screenshot({ path: join(output, 'receiver-desktop.png'), fullPage: true });
          await p.setViewport({ width: 360, height: 900 });
          assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
          await p.screenshot({ path: join(output, 'receiver-mobile.png'), fullPage: true });
          await p.click('[data-tab="sources"]'); assert.equal(await p.$$eval('.source-card', n => n.length), 6);
          assert.match(await p.$eval('#panel-sources', n => n.textContent), /audio stream is not interchangeable/);
          assert.equal(fixture.connections, 0);
        } finally { await r.close(); }
      });
      await scenario(t, 'local CS16 import retains explicit rate/center, real CS8/SigMF downloads, offline replay and AM audio', async () => {
        const file = join(output, 'original-synthetic.cs16'), b = Buffer.alloc(32768);
        for (let i = 0; i < 8192; i++) { b.writeInt16LE(Math.round(16000 * Math.cos(i * Math.PI / 8)), i * 4); b.writeInt16LE(Math.round(16000 * Math.sin(i * Math.PI / 8)), i * 4 + 2); }
        await writeFile(file, b);
        const r = await boot(), p = r.page;
        try {
          await p.click('[data-input="file"]'); await p.select('#file-format', 'cs16le');
          await field(p, 'file-rate', 8192); await field(p, 'file-center', 7100.125); await (await p.$('#iq-file')).uploadFile(file);
          await p.waitForFunction(() => document.getElementById('status').textContent.includes('user-provided'));
          assert.equal(await p.$eval('#frequency', n => n.textContent), '7.100125');
          await p.setOfflineMode(true); await p.click('#capture'); await p.click('[data-tab="captures"]');
          const raw = await r.save('[data-action="raw"]', '.sigmf-data'), meta = await r.save('[data-action="meta"]', '.sigmf-meta'), m = JSON.parse(meta.bytes);
          assert.equal(raw.bytes.length, 16384); assert.equal(m.global['core:sample_rate'], 8192);
          assert.equal(m.captures[0]['core:frequency'], 7100125); assert.equal(m.annotations[0]['core:sample_count'], 8192);
          assert.equal(raw.bytes[0], 63); assert.equal(raw.bytes[1], 0);
          await p.click('[data-action="replay"]'); assert.match(await p.$eval('#session-label', n => n.textContent), /LOCAL/);
          await p.click('#audio'); await p.waitForFunction(() => document.getElementById('audio').textContent.includes('Stop'));
          await p.click('#audio'); assert.match(await p.$eval('#audio', n => n.textContent), /Enable/);
          files.push({ kind: 'local-iq-sigmf', data: raw.path, meta: meta.path, bytes: raw.bytes.length, sampleRate: m.global['core:sample_rate'], centerHz: m.captures[0]['core:frequency'] });
        } finally { await r.close(); }
      });
      await scenario(t, 'browser AES-GCM download authenticates in Node, rejects wrong password, and imports locally', async () => {
        const r = await boot(), p = r.page;
        try {
          await p.click('#capture'); await p.click('[data-tab="captures"]'); await field(p, 'passphrase', 'synthetic-browser-control');
          const vault = await r.save('[data-action="vault"]', '.sdriq');
          await p.waitForFunction(() => document.getElementById('vault-status').textContent.includes('Encrypted capture downloaded'));
          assert.equal(await p.$eval('#passphrase', n => n.value), '');
          const clear = await decryptCapture(vault.bytes, 'synthetic-browser-control');
          assert.equal(clear.metadata.global['core:sample_rate'], 12000); assert.equal(clear.bytes.length, 192000); assert.ok(decodeIQ(clear.bytes).length > 1000);
          await field(p, 'passphrase', 'wrong-browser-passphrase'); await (await p.$('#vault-file')).uploadFile(vault.path);
          await p.waitForFunction(() => document.getElementById('vault-status').textContent.includes('Authentication failed'));
          assert.equal(await p.$$eval('.capture-row', n => n.length), 1);
          await field(p, 'passphrase', 'synthetic-browser-control'); await (await p.$('#vault-file')).uploadFile(vault.path);
          await p.waitForFunction(() => document.getElementById('vault-status').textContent.includes('authenticated and opened'));
          assert.equal(await p.$$eval('.capture-row', n => n.length), 2); assert.equal(await p.$eval('#passphrase', n => n.value), '');
          await p.click('#clear-captures'); assert.equal(await p.$eval('#capture-tab-count', n => n.textContent), '0');
          assert.equal(await p.evaluate(() => localStorage.length), 0);
          files.push({ kind: 'authenticated-vault-roundtrip', path: vault.path, bytes: vault.bytes.length, scope: 'original synthetic samples; not radio-protocol decryption' });
        } finally { await r.close(); }
      });
      await scenario(t, 'capture memory is capped at six, malformed imports fail without replacing the current source', async () => {
        const r = await boot(), p = r.page;
        try {
          for (let i = 0; i < 7; i++) await p.click('#capture');
          assert.equal(await p.$eval('#capture-tab-count', n => n.textContent), '6'); assert.match(await p.$eval('#status', n => n.textContent), /Six memory/);
          const file = join(output, 'not-iq.cs8'); await writeFile(file, new Uint8Array([1, 2, 3]));
          const sourceBefore = await p.$eval('#plot-source', n => n.textContent);
          // The capacity error already set .error. Hold this synthetic File read
          // until that stale state is observed, then await the *new* parse outcome.
          // No production hook, arbitrary sleep or relaxed import assertion.
          await p.evaluate(() => {
            const read = File.prototype.arrayBuffer;
            File.prototype.arrayBuffer = function () {
              if (this.name !== 'not-iq.cs8') return read.call(this);
              File.prototype.arrayBuffer = read;
              return new Promise((resolve, reject) => {
                window.__signalLabReleaseBadRead = () => read.call(this).then(resolve, reject);
              });
            };
          });
          await p.click('[data-input="file"]'); await (await p.$('#iq-file')).uploadFile(file);
          await p.waitForFunction(() => typeof window.__signalLabReleaseBadRead === 'function');
          assert.match(await p.$eval('#status', n => n.textContent), /Six memory/);
          await p.evaluate(() => { window.__signalLabReleaseBadRead(); delete window.__signalLabReleaseBadRead; });
          await p.waitForFunction(() => document.getElementById('status').classList.contains('error') && document.getElementById('status').textContent.includes('incomplete') && document.getElementById('iq-file').value === '');
          assert.match(await p.$eval('#status', n => n.textContent), /incomplete/);
          assert.equal(await p.$eval('#session-label', n => n.textContent), 'SYNTHETIC DEMO');
          assert.equal(await p.$eval('#plot-source', n => n.textContent), sourceBefore);
          assert.equal(await p.$eval('#capture-tab-count', n => n.textContent), '6');
        } finally { await r.close(); }
      });
      await scenario(t, 'explicitly permitted Kiwi fixture negotiates real binary IQ through same-origin relay and releases the slot', async () => {
        const r = await boot(), p = r.page, before = fixture.connections;
        try {
          await p.click('[data-input="kiwi"]'); await p.click('#connect');
          assert.match(await p.$eval('#status', n => n.textContent), /Confirm receiver permission/); assert.equal(fixture.connections, before);
          await p.click('#consent'); await field(p, 'kiwi-frequency', 7100.125); await p.click('#connect');
          await p.waitForFunction(() => document.getElementById('session-label').textContent.includes('LIVE') && parseFloat(document.getElementById('metric-samples').textContent) > 0);
          assert.equal(fixture.connections, before + 1); assert.equal(await p.$eval('#frequency', n => n.textContent), '7.100125');
          await p.click('#capture'); await p.click('[data-tab="captures"]');
          const raw = await r.save('[data-action="raw"]', '.sigmf-data'), meta = await r.save('[data-action="meta"]', '.sigmf-meta'), m = JSON.parse(meta.bytes);
          assert.equal(m.global['core:sample_rate'], 12000); assert.equal(m.captures[0]['core:frequency'], 7100125);
          assert.equal(raw.bytes[0], 86); assert.equal(raw.bytes[1], 0);
          assert.match(m.global['core:description'], /Synthetic Kiwi protocol fixture/);
          await p.click('[data-tab="receiver"]'); await p.click('#connect'); await delay(150);
          assert.equal(fixture.closed, before + 1);
          files.push({ kind: 'same-origin-kiwi-relay-fixture', bytes: raw.bytes.length, scope: 'synthetic protocol fixture only; not live/public receiver acceptance' });
        } finally { await r.close(); }
      });
      await scenario(t, 'catalog/static copy works without a backend and reports live limitation explicitly', async () => {
        const staticServer = createAppLibraryServer(); staticServer.listen(0, '127.0.0.1'); await once(staticServer, 'listening'); let r;
        try {
          r = await boot(`http://127.0.0.1:${staticServer.address().port}/network-apps/sdr-workbench/index.html`);
          const p = r.page; await p.click('[data-input="kiwi"]'); assert.equal(await p.$eval('#connect', n => n.disabled), true);
          assert.match(await p.$eval('#live-note', n => n.textContent), /no live relay/);
          await p.click('[data-input="demo"]'); await p.click('#load-demo'); assert.match(await p.$eval('#status', n => n.textContent), /Synthetic/);
        } finally { if (r) await r.close(); await new Promise(r => staticServer.close(r)); }
      });
    });
  });
} catch (error) {
  harnessErrors.push(errorRecord(error)); throw error;
} finally {
  try { if (server) { server.stopReceivers(); await new Promise(r => server.close(r)); } if (fixture) await fixture.close(); }
  catch (error) { harnessErrors.push(errorRecord(error)); process.exitCode = 1; }
  finished = true; await record();
  if (scenarios.length !== expectedScenarios || scenarios.some(s => s.status !== 'passed')) process.exitCode = 1;
}
