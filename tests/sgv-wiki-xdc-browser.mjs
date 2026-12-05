// Actual classic XDC extracted into an otherwise empty directory; no repo asset
// fallback. This is separate from the 2026 executable JAR integration test.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { unzipSync } from '../vendor/fflate/index.mjs';
import { browserDeps, ROOT, serve, withBrowser } from './lib-browser.mjs';
import { assertEmbeddedEbook } from './lib-ebook-ui.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
test('actual classic wiki XDC renders all eight atlas pages and ships the refined canyon/local companions offline', { timeout: 90000 }, async t => {
  const deps = await browserDeps();
  assert.ok(deps, 'real Chromium dependencies are required');
  mkdirSync(path.join(ROOT, '.cache'), { recursive: true });
  const directory = mkdtempSync(path.join(ROOT, '.cache/sgv-xdc-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const archive = unzipSync(readFileSync(path.join(ROOT, 'wikiinajar.xdc')));
  for (const [name, bytes] of Object.entries(archive)) {
    assert.ok(!path.isAbsolute(name) && !name.split(/[\\/]/).includes('..'), 'safe archive path');
    const file = path.join(directory, name);
    mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, bytes);
  }
  for (const name of ['ebook/pdf.js','ebook/pdf-image-policy.js','ebook/pdfjs/pdf.worker.min.mjs','ebook/pdfjs/LOCAL_CHANGES.md','ebook/djvu.js','ebook/djvu-corresponding-source.zip','ebook/library-receipt.json']) {
    assert.ok(archive['djvu-reader/'+name], 'packaged PDF policy asset '+name);
    assert.equal(hash(archive['djvu-reader/'+name]),hash(readFileSync(path.join(ROOT,'public/apps/djvu-reader',name))),'current packaged PDF policy '+name);
  }
  const atlas = JSON.parse(readFileSync(path.join(ROOT, 'assets/sgv/atlas-manifest.json')));
  assert.equal(hash(archive['media/san-gabriel-valley-field-atlas.djvu']), atlas.sha256);
  for (const name of ['scene.json', 'azusa-canyon-gateway-morris.wrl', 'canyon.js']) {
    assert.equal(hash(archive['azusa-canyon/' + name]), hash(readFileSync(path.join(ROOT, 'public/apps/azusa-canyon', name))), 'current canyon ' + name);
  }
  const daltonManifest=JSON.parse(readFileSync(path.join(ROOT,'public/apps/sgv-screensaver/dalton/manifest.json')));
  for(const [name,entry] of Object.entries(daltonManifest.files)){
    assert.ok(archive['field-atlas/dalton/'+name], 'Dalton archive asset '+name);
    assert.equal(hash(archive['field-atlas/dalton/'+name]),entry.sha256,'current actual DEM companion '+name);
  }
  for (const name of ['valley-map.svg', 'canyon-map.svg']) assert.equal(hash(archive['media/' + name]), hash(readFileSync(path.join(ROOT, 'public/apps/sgv-screensaver', name))));
  const { server, port } = await serve(directory);
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const origin = `http://127.0.0.1:${port}`;
  await withBrowser(deps, async browser => {
    const page = await browser.newPage(), errors = [], bad = [], external = [];
    await page.setViewport({ width: 1380, height: 950 });
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => { if (response.status() >= 400) bad.push([response.status(), response.url()]); });
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== origin) { external.push(request.url()); void request.abort().catch(() => {}); }
      else if (request.url() === origin + '/favicon.ico') void request.respond({ status: 204 }).catch(() => {});
      else void request.continue().catch(() => {});
    });
    await page.goto(origin + '/index.html#/page/San%20Gabriel%20Valley%20Field%20Atlas', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('.wiki-djvu-page-label')?.textContent === 'Page 1 of 8');
    for (let number = 2; number <= 8; number++) {
      await page.click('button[aria-label="Next DjVu page"]');
      await page.waitForFunction(number => document.querySelector('.wiki-djvu-page-label').textContent === `Page ${number} of 8`, {}, number);
      assert.equal(await page.$eval('.wiki-djvu-canvas', canvas => canvas.width > 100 && canvas.height > 100), true);
    }
    assert.equal(await page.$eval('button[aria-label="Next DjVu page"]', button => button.disabled), true);
    await page.goto(origin + '/field-atlas/index.html', { waitUntil: 'load' });
    await page.waitForSelector('#mapsButton'); await page.click('#mapsButton');
    assert.equal(await page.$$eval('#maps .map-card', nodes => nodes.length), 2);
    await page.goto(origin + '/djvu-reader/index.html', { waitUntil: 'load' });
    await page.click('#atlasButton');
    await page.waitForFunction(() => document.getElementById('status').textContent === 'Page 1 of 8 rendered locally.');
    await assertEmbeddedEbook(page,{pdf:true,scan:true});
    await page.goto(origin + '/azusa-canyon/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => document.getElementById('status')?.textContent.startsWith('Local concept loaded'));
    await page.goto(origin+'/field-atlas/dalton/index.html',{waitUntil:'load'});
    await page.waitForFunction(()=>document.body.dataset.ready==='true'&&Number(document.body.dataset.frames)>2);
    assert.equal(await page.evaluate(()=>document.body.dataset.mode),'3d');
    assert.equal(await page.evaluate(()=>document.body.dataset.hashCheck),'sample SHA-256 verified');
    assert.equal(await page.evaluate(()=>document.body.dataset.vertices),'32960');
    await page.click('#nextEntry');assert.equal(await page.evaluate(()=>document.body.dataset.selected),'mail-box-bbs');
    assert.deepEqual(errors, []); assert.deepEqual(bad, [], 'no missing archived dependencies');
    assert.deepEqual(external, [], 'no network dependency while reading the extracted archive');
    await page.close();
  });
});
