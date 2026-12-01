/** Mandatory real WASM + trusted browser keyboard control, ORIGINAL synthetic
 * COM only. No game archive/Drive/magnet/external request and no target acceptance. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { stageRamrodShell } from '../tools/document-workshop/build-ramrod-local.mjs';
import { packLocalZip } from '../tools/document-workshop/pack-local-zip.mjs';
import { RAMROD_DOSBOX_CONF } from '../tools/document-workshop/ramrod-profile.mjs';
import { browserDeps, ROOT, serve, withBrowser, pngLitPixels } from './lib-browser.mjs';

const deps = await browserDeps();
assert.ok(deps, 'Pinned Chromium is required; do not skip the local player control');
const base = path.join(ROOT, '.cache/document-workshop');
await mkdir(base, { recursive: true });
const work = await mkdtemp(path.join(base, 'ramrod-control-'));
let host;
function originalControl() {
  // Hand-authored 8086 COM: video mode 3, DOS text output, wait for K via BIOS,
  // acknowledge via DOS stdout, then exit. No bundled third-party game content.
  const code = [0xb8,3,0,0xcd,0x10,0xba,0,0,0xb4,9,0xcd,0x21,
    0xb4,0,0xcd,0x16,0x3c,0x6b,0x74,4,0x3c,0x4b,0x75,0xf4,
    0xba,0,0,0xb4,9,0xcd,0x21,0xb8,0,0x4c,0xcd,0x21];
  const ready = new TextEncoder().encode('ORIGINAL WASM CONTROL READY\r\nPress K for keyboard proof.\r\n$');
  const accepted = new TextEncoder().encode('CONTROL KEYBOARD ACCEPTED\r\n$');
  const put16 = (offset, value) => { code[offset] = value & 255; code[offset + 1] = value >> 8; };
  put16(6, 0x100 + code.length); put16(25, 0x100 + code.length + ready.length);
  return Uint8Array.from([...code, ...ready, ...accepted]);
}
try {
  const app = path.join(work, 'player'); stageRamrodShell(app);
  await mkdir(path.join(app, 'roms'));
  packLocalZip(path.join(app, 'roms/ramrod.jsdos'), [
    { name: '.jsdos/dosbox.conf', data: RAMROD_DOSBOX_CONF },
    { name: 'RRR/RRR.BAT', data: '@echo off\nCONTROL.COM\n' },
    { name: 'RRR/CONTROL.COM', data: originalControl() },
  ]);
  host = await serve(app);
  const origin = `http://127.0.0.1:${host.port}`;
  await test('same private shell: actual DOSBox-WASM executes original COM, renders, receives K, and resets', { timeout: 90000 }, async () => {
    await withBrowser(deps, async browser => {
      const page = await browser.newPage(), errors = [], external = [], requests = [];
      await page.setViewport({ width: 960, height: 850 });
      await page.setRequestInterception(true);
      page.on('request', request => {
        const url = new URL(request.url());
        if (url.origin === origin || ['blob:', 'data:'].includes(url.protocol)) {
          if (url.origin === origin) requests.push(url.pathname);
          void request.continue();
        } else { external.push(url.origin + url.pathname); void request.abort(); }
      });
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(origin, { waitUntil: 'networkidle0' });
      assert.equal(await page.$eval('#boot', el => el.disabled), true);
      assert.equal(requests.some(name => name.endsWith('.jsdos')), false, 'no game/control bundle before explicit consent');
      await page.click('#consent'); await page.click('#boot');
      await page.waitForFunction(() => window.ramrodDiagnostics.ready && window.ramrodDiagnostics.stdout.join('').includes('ORIGINAL WASM CONTROL READY'), { timeout: 60000 });
      const canvas = await page.$('#dosbox canvas'); assert.ok(canvas);
      let pixels;
      const paintDeadline = Date.now() + 10000;
      do {
        // The worker's stdout can precede browser presentation. Do not certify
        // a clear frame or require another emulator event for a static image.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        pixels = pngLitPixels(Buffer.from(await canvas.screenshot()));
        if (pixels && pixels.lit > 1000) break;
        assert.ok(Date.now() < paintDeadline, 'real composited DOS text, not an empty canvas (10-second paint bound)');
      } while (true);
      await canvas.click(); await page.keyboard.press('k');
      await page.waitForFunction(() => window.ramrodDiagnostics.stdout.join('').includes('CONTROL KEYBOARD ACCEPTED'), { timeout: 15000 });
      const diagnostic = await page.evaluate(() => window.ramrodDiagnostics);
      assert.deepEqual(diagnostic.errors, []); assert.ok(diagnostic.frames > 0);
      for (const asset of ['/roms/ramrod.jsdos', '/js-dos/wdosbox.wasm', '/js-dos/wlibzip.wasm']) assert.ok(requests.includes(asset), 'missing actual local asset ' + asset);
      assert.deepEqual(errors, []); assert.deepEqual(external, []);
      await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#reset')]);
      assert.equal(await page.evaluate(() => window.ramrodDiagnostics.started), false);
      assert.equal(await page.$eval('#boot', el => el.disabled), true);
      console.log(JSON.stringify({ scope: 'ORIGINAL synthetic COM only; not Ramrod gameplay', controlSha256: createHash('sha256').update(originalControl()).digest('hex'), rendered: pixels, frames: diagnostic.frames, keyboardAccepted: true, reset: true, externalRequests: external.length }));
    });
  });
} finally {
  if (host) await new Promise((resolve, reject) => { host.server.close(error => error ? reject(error) : resolve()); host.server.closeAllConnections(); });
  await rm(work, { recursive: true, force: true });
}
