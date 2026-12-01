#!/usr/bin/env node
/** Explicit PRIVATE initial-runtime probe. Never used in CI, downloads nothing,
 * emits no game screenshots/audio/text transcript and does not certify levels.
 * --allow-adult-test is required to continue past the original content warning. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createReadStream, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAMROD_RAR_PIN } from './ramrod-profile.mjs';
import { regularFile, validatePrivateOutput } from './build-ramrod-local.mjs';
import { browserDeps, withBrowser, pngLitPixels } from '../../tests/lib-browser.mjs';

const args = process.argv.slice(2);
if (args.length !== 5 || args[0] !== '--authorized-private-player' || args[2] !== '--allow-adult-test' || args[3] !== '--output') {
  console.error('Usage: node tools/document-workshop/smoke-ramrod-local.mjs --authorized-private-player .cache/document-workshop/ramrod-NAME/player --allow-adult-test --output .cache/document-workshop/ramrod-smoke-NAME\nOperator must be eligible for the original adult-content warning. No screenshots are retained or full-game acceptance claimed.');
  process.exit(1);
}
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const app = path.resolve(args[1]);
const cache = path.join(ROOT, '.cache/document-workshop');
assert.equal(path.dirname(path.dirname(app)), cache);
assert.equal(path.basename(app), 'player');
assert.equal(realpathSync(app), app);
assert.ok(lstatSync(app).isDirectory());
const output = validatePrivateOutput(args[4]);
const provenance = JSON.parse(readFileSync(regularFile(path.join(app, 'provenance.json')), 'utf8'));
assert.equal(provenance.source.sha256, RAMROD_RAR_PIN.sha256);
assert.equal(provenance.schema, 'private-ramrod-conversion/2');
assert.ok(['all-files', 'dos-only'].includes(provenance.contents));
if (provenance.contents === 'all-files') {
  assert.equal(provenance.preservation.files, 34); assert.equal(provenance.preservation.directories, 4);
  assert.deepEqual(provenance.excluded, []); assert.equal(provenance.preservation.originalPaths, true);
}
assert.equal(provenance.startup.windowsWrapperExecuted, false);
assert.equal(provenance.startup.originalInstallerExecuted, false);
const bundle = regularFile(path.join(app, 'roms/ramrod.jsdos'), provenance.bundle.bytes);
const hash = async file => { const digest = createHash('sha256'); for await (const part of createReadStream(file)) digest.update(part); return digest.digest('hex'); };
assert.equal(await hash(bundle), provenance.bundle.sha256, 'Actual local bundle identity differs');
const deps = await browserDeps(); assert.ok(deps, 'Pinned browser dependencies required');
mkdirSync(output, { mode: 0o700 });
const requests = [], external = [], errors = [], consoleErrors = [];
const receipt = { schema: 'private-ramrod-initial-runtime/2', contents: provenance.contents, preservedOriginalFiles: provenance.preservation.files, preservedOriginalDirectories: provenance.preservation.directories, sourceSha256: provenance.source.sha256, bundleSha256: provenance.bundle.sha256, scope: 'Initial banner/content-gate keyboard responses and first graphical frames only; NOT all-level gameplay, complete edition, real Webxdc host, physical device/audio or a security acceptance', allLevelsAccepted: false, steps: [] };
const server = createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
  let name;
  try { name = decodeURIComponent(new URL(req.url, 'http://local').pathname); } catch { res.writeHead(400).end(); return; }
  if (name === '/') name = '/index.html';
  if (name.split('/').some(part => part === '..' || part.startsWith('.')) || name.includes('\\')) { res.writeHead(404).end(); return; }
  const file = path.resolve(app, '.' + name);
  if (!file.startsWith(app + '/') || !existsSync(file) || realpathSync(file) !== file || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  const type = ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' })[path.extname(file)] || 'application/octet-stream';
  res.writeHead(200, { 'content-type': type, 'content-length': statSync(file).size, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res);
});
await new Promise(resolve => server.listen(0, '0.0.0.0', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
try {
  await withBrowser(deps, async browser => {
    const page = await browser.newPage(); await page.setViewport({ width: 1024, height: 880 });
    await page.setRequestInterception(true);
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.origin === origin || ['blob:', 'data:'].includes(url.protocol)) {
        if (url.origin === origin) requests.push(url.pathname);
        void request.continue();
      } else { external.push(url.origin + url.pathname); void request.abort(); }
    });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 300)); });
    await page.goto(origin, { waitUntil: 'networkidle0' });
    assert.ok(await page.$eval('#boot', el => el.disabled));
    assert.ok(!requests.some(name => name.endsWith('.jsdos')));
    await page.click('summary'); await page.click('#inventoryButton');
    await page.waitForFunction(expected => document.getElementById('inventoryStatus').textContent.includes(expected), {}, provenance.preservation.files + ' files + ' + provenance.preservation.directories + ' directories');
    assert.ok(!requests.some(name => name.endsWith('.jsdos')), 'Reading inventory must not start the game');
    receipt.steps.push({ localInventoryReadWithoutExecution: true, originalFiles: provenance.preservation.files, originalDirectories: provenance.preservation.directories });
    await page.click('summary');
    await page.click('#consent'); await page.click('#boot');
    await page.waitForFunction(() => window.ramrodDiagnostics.ready && window.ramrodDiagnostics.stdout.join('').includes('Press any key to start'), { timeout: 90000 });
    receipt.steps.push({ initialDosBanner: true, bannerObserved: await page.evaluate(() => window.ramrodDiagnostics.stdout.find(text => text.startsWith('RRR Ver:'))?.trim()) });
    // Bounded operator-read pauses reproduce the interactive launch sequence;
    // they are not pass criteria or an all-level/fast-input compatibility claim.
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 6000)));
    await page.click('#dosbox canvas'); await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.ramrodDiagnostics.stdout.join('').includes('(Y) COMPLY'), { timeout: 20000 });
    receipt.steps.push({ originalContentWarningReachedByKeyboard: true });
    // Do not infer DOS input readiness from a stdout callback or cursor-frame
    // idleness. Preserve the observed operator-paced sequence. Earlier fast
    // capture/idle probes failed; this does not establish their root cause.
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 7000)));
    const frameAtWarning = await page.evaluate(() => window.ramrodDiagnostics.frames);
    receipt.frameAtWarning = frameAtWarning;
    await page.keyboard.press('y');
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 7000)));
    await page.waitForFunction(frame => window.ramrodDiagnostics.frames >= frame + 3, { timeout: 45000 }, frameAtWarning);
    const canvas = await page.$('#dosbox canvas'); assert.ok(canvas);
    // Only a hash/pixel count survives; never publish target imagery/transcript.
    let image, pixels, attempts = 0;
    const deadline = Date.now() + 20000;
    do {
      image = Buffer.from(await canvas.screenshot());
      pixels = pngLitPixels(image); attempts++;
      receipt.lastFrameObservation = { pixels, attempts, frames: await page.evaluate(() => window.ramrodDiagnostics.frames) };
      if (pixels && pixels.lit > pixels.total / 2) break;
      assert.ok(Date.now() < deadline, 'Initial graphics did not meet the unchanged painted-pixel gate within 20 seconds');
      // Browser compositing can finish after the emulator's final static
      // frame; requiring another emulator event would strand a valid image.
      // Recheck composited pixels under the same 20-second/50%-painted gate.
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 250)));
    } while (true);
    const diagnostic = await page.evaluate(() => window.ramrodDiagnostics);
    assert.equal(diagnostic.exited, false); assert.deepEqual(diagnostic.errors, []);
    assert.deepEqual(errors, []); assert.deepEqual(consoleErrors, []); assert.deepEqual(external, []);
    receipt.steps.push({ firstGraphicalFrame: true, pixels, screenshotRetained: false, captureAttempts: attempts, screenshotSha256: createHash('sha256').update(image).digest('hex'), frames: diagnostic.frames, dimensions: [diagnostic.width, diagnostic.height] });
    receipt.runtimeMessages = { count: diagnostic.messages.length, note: 'DOSBox debug messages use an error tag even for successful command parsing and device setup. Not reclassified as browser failures or hidden.' };
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#reset')]);
    assert.equal(await page.evaluate(() => window.ramrodDiagnostics.started), false);
    receipt.steps.push({ stopResetReturnedToUnstartedGate: true });
    receipt.requests = [...new Set(requests)].sort();
    receipt.externalRequests = external; receipt.browserErrors = errors; receipt.consoleErrors = consoleErrors;
    receipt.passed = true;
  }, { protocolTimeout: 120000 });
} catch (error) {
  receipt.passed = false; receipt.failure = error.message;
  process.exitCode = 1;
} finally {
  await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
  receipt.requests = [...new Set(requests)].sort();
  receipt.externalRequests = external; receipt.browserErrors = errors; receipt.consoleErrors = consoleErrors;
  writeFileSync(path.join(output, 'initial-runtime.json'), JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  console.log(JSON.stringify(receipt, null, 2));
}
