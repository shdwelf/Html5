/** Mandatory real WASM + trusted browser keyboard controls, ORIGINAL synthetic
 * COM/data only. No archive/Drive/magnet/game download and no target acceptance. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { stageRamrodShell } from '../tools/document-workshop/build-ramrod-local.mjs';
import { packLocalZip } from '../tools/document-workshop/pack-local-zip.mjs';
import { RAMROD_ROOT, RAMROD_DOSBOX_CONF, RAMROD_DOS_ONLY_CONF } from '../tools/document-workshop/ramrod-profile.mjs';
import { ramrodMetadataFixture } from './fixtures-ramrod.mjs';
import { browserDeps, ROOT, serve, withBrowser, pngLitPixels } from './lib-browser.mjs';

const deps = await browserDeps();
assert.ok(deps, 'Pinned Chromium is required; do not skip the local player controls');
const base = path.join(ROOT, '.cache/document-workshop');
await mkdir(base, { recursive: true });
const work = await mkdtemp(path.join(base, 'ramrod-control-'));
const hosts = [];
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
async function stageControl(contents) {
  const app = path.join(work, contents); stageRamrodShell(app);
  await mkdir(path.join(app, 'roms'));
  const allFiles = contents === 'all-files', root = allFiles ? RAMROD_ROOT : 'RRR/';
  const rows = ramrodMetadataFixture();
  const originals = allFiles ? rows.map(row => row.Folder === '+' ? { name: row.Path + '/', directory: true } : {
    name: row.Path, data: row.Path === RAMROD_ROOT + 'RRR.BAT' ? '@echo off\nCONTROL.COM\n' :
      row.Path.endsWith('.bat') || row.Path.endsWith('INSTALL.BAT') ? '@echo WRONG_INERT_FILE_EXECUTED\n' :
      row.Path.endsWith('.conf') ? '[autoexec]\necho WRONG_INERT_FILE_EXECUTED\n' : 'ORIGINAL SYNTHETIC INERT DATA ONLY: ' + row.Path,
  }) : [{ name: root + 'RRR.BAT', data: '@echo off\nCONTROL.COM\n' }];
  const bundle = packLocalZip(path.join(app, 'roms/ramrod.jsdos'), [
    ...originals, { name: '.jsdos/', directory: true },
    { name: '.jsdos/dosbox.conf', data: allFiles ? RAMROD_DOSBOX_CONF : RAMROD_DOS_ONLY_CONF },
    { name: root + 'CONTROL.COM', data: originalControl() },
  ]);
  await writeFile(path.join(app, 'provenance.json'), JSON.stringify({
    schema: 'ORIGINAL-synthetic-control-inventory/1', contents,
    preservation: { members: bundle.members.filter(member => originals.some(e => e.name === member.name)).map(member => ({ ...member, source: member.name.replace(/\/$/u, '') })) },
    scope: 'Synthetic test files, NOT supplied game bytes or an actual game-conversion receipt',
  }));
  const host = await serve(app); hosts.push(host); return `http://127.0.0.1:${host.port}`;
}
try {
  const allOrigin = await stageControl('all-files'), legacyOrigin = await stageControl('dos-only');
  for (const profile of [
    { label: 'all-files desktop', origin: allOrigin, viewport: { width: 960, height: 850 }, inventory: '34 files + 4 directories' },
    // Explicit 2x-density phone-size simulation, not a physical-device result.
    { label: 'all-files mobile-size DPR2', origin: allOrigin, viewport: { width: 390, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, inventory: '34 files + 4 directories' },
    { label: 'explicit legacy dos-only', origin: legacyOrigin, viewport: { width: 960, height: 850 }, inventory: '1 files + 0 directories' },
  ]) {
    await test(profile.label + ': local inventory, actual DOSBox-WASM/COM/render/keyboard/reset', { timeout: 90000 }, async () => {
      await withBrowser(deps, async browser => {
        const page = await browser.newPage(), errors = [], external = [], requests = [];
        await page.setViewport(profile.viewport);
        await page.setRequestInterception(true);
        page.on('request', request => {
          const url = new URL(request.url());
          if (url.origin === profile.origin || ['blob:', 'data:'].includes(url.protocol)) {
            if (url.origin === profile.origin) requests.push(url.pathname);
            void request.continue();
          } else { external.push(url.origin + url.pathname); void request.abort(); }
        });
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(profile.origin, { waitUntil: 'networkidle0' });
        assert.equal(await page.$eval('#boot', el => el.disabled), true);
        assert.equal(requests.includes('/provenance.json'), false, 'inventory read is explicit');
        await page.click('summary'); await page.click('#inventoryButton');
        await page.waitForFunction(text => document.getElementById('inventoryStatus').textContent.includes(text), {}, profile.inventory);
        assert.equal(requests.some(name => name.endsWith('.jsdos')), false, 'no control bundle before consent, including inventory reads');
        assert.equal(await page.evaluate(() => window.ramrodDiagnostics.started), false);
        if (profile.origin === allOrigin) assert.match(await page.$eval('#inventoryText', el => el.textContent), /Rodger Ramrod \[1997\]\/Rodger Ramrod\.bat/);
        await page.click('summary'); await page.click('#consent'); await page.click('#boot');
        await page.waitForFunction(() => window.ramrodDiagnostics.ready && window.ramrodDiagnostics.stdout.join('').includes('ORIGINAL WASM CONTROL READY'), { timeout: 60000 });
        const canvas = await page.$('#dosbox canvas'); assert.ok(canvas);
        const rect = await canvas.boundingBox();
        assert.ok(rect && rect.width > 100 && rect.height > 100 && rect.y >= 0 && rect.y + rect.height <= profile.viewport.height + 1, 'canvas fits the viewport, not a clipped fixed-height blank area');
        let pixels;
        const paintDeadline = Date.now() + 10000;
        do {
          // Worker stdout can precede browser presentation. Same >1000-pixel
          // gate; do not certify an empty image or wait forever for a frame.
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          pixels = pngLitPixels(Buffer.from(await canvas.screenshot()));
          if (pixels && pixels.lit > 1000) break;
          if (Date.now() >= paintDeadline) console.log(JSON.stringify({ profile: profile.label, failedPaint: pixels, rect }));
          assert.ok(Date.now() < paintDeadline, 'real composited DOS text, not an empty canvas (10-second paint bound)');
        } while (true);
        await canvas.click(); await page.keyboard.press('k');
        await page.waitForFunction(() => window.ramrodDiagnostics.stdout.join('').includes('CONTROL KEYBOARD ACCEPTED'), { timeout: 15000 });
        const diagnostic = await page.evaluate(() => window.ramrodDiagnostics);
        assert.deepEqual(diagnostic.errors, []); assert.ok(diagnostic.frames > 0);
        assert.doesNotMatch(diagnostic.stdout.join(''), /WRONG_INERT_FILE_EXECUTED/);
        for (const asset of ['/roms/ramrod.jsdos', '/js-dos/wdosbox.wasm', '/js-dos/wlibzip.wasm']) assert.ok(requests.includes(asset), 'missing actual local asset ' + asset);
        assert.ok(!requests.some(name => /(?:\/DOSBOX\/|\/INSTALL\.BAT$|\.(?:PCX|dll|bat)$)/i.test(name)), 'inert archive members are not host URL requests');
        assert.deepEqual(errors, []); assert.deepEqual(external, []);
        await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#reset')]);
        assert.equal(await page.evaluate(() => window.ramrodDiagnostics.started), false);
        assert.equal(await page.$eval('#boot', el => el.disabled), true);
        console.log(JSON.stringify({ profile: profile.label, scope: 'ORIGINAL synthetic COM/data only; not Ramrod gameplay or a physical device', controlSha256: createHash('sha256').update(originalControl()).digest('hex'), rendered: pixels, frames: diagnostic.frames, keyboardAccepted: true, reset: true, inertWrappersNotStarted: true, externalRequests: external.length }));
      });
    });
  }
} finally {
  for (const host of hosts) await new Promise((resolve, reject) => { host.server.close(error => error ? reject(error) : resolve()); host.server.closeAllConnections(); });
  await rm(work, { recursive: true, force: true });
}
