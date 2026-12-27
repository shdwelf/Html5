import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { unzipSync } from '../vendor/fflate/index.mjs';
import { browserDeps, ROOT, serve, withBrowser } from './lib-browser.mjs';

test('portable Survival Wiki XDC reads and searches locally with no board routes or network requests', { timeout: 90000 }, async t => {
  const deps = await browserDeps();
  assert.ok(deps, 'Chromium dependencies are required');
  const directory = mkdtempSync(path.join(ROOT, '.cache/survival-wiki-xdc-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const archive = unzipSync(readFileSync(path.join(ROOT, 'survival-wiki.xdc')));
  for (const [name, bytes] of Object.entries(archive)) {
    assert.ok(!path.isAbsolute(name) && !name.split(/[\\/]/).includes('..'), 'safe archive entry');
    const target = path.join(directory, name);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, bytes);
  }
  const { server, port } = await serve(directory);
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const origin = `http://127.0.0.1:${port}`;
  await withBrowser(deps, async browser => {
    const page = await browser.newPage(), errors = [], failed = [], external = [], requests = [];
    await page.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 1 });
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      requests.push(request.url());
      if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== origin) {
        external.push(request.url()); void request.abort().catch(() => {});
      } else if (request.url() === origin + '/favicon.ico') void request.respond({ status: 204 }).catch(() => {});
      else void request.continue().catch(() => {});
    });
    page.on('response', response => { if (response.status() >= 400) failed.push([response.status(), response.url()]); });
    await page.setRequestInterception(true);
    await page.goto(origin + '/index.html#/', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('#view .cats li').length >= 10);
    assert.match(await page.$eval('.offline-review-banner', node => node.textContent), /not medical or emergency-care guidance/i);
    assert.equal(await page.$eval('#status', node => node.textContent), '118 articles, offline');
    await page.click('#view .urgent a[href="#/a/severe-bleeding"]');
    await page.waitForFunction(() => document.querySelector('#view article h1')?.textContent === 'Severe Bleeding');
    assert.match(await page.$eval('#view', node => node.textContent), /Direct pressure/);
    assert.equal(await page.$eval('#view img', node => node.getAttribute('alt')), 'Tourniquet placement');
    await page.waitForFunction(() => {
      const image = document.querySelector('#view img');
      return image && image.complete && image.naturalWidth > 0;
    });
    assert.match(await page.$eval('#view img', node => node.src), /^data:image\/jpeg;base64,/);
    assert.equal(await page.$$eval('#view img', nodes => nodes.length), 1);
    await page.goto(origin + '/index.html#/search/snakebite', { waitUntil: 'load' });
    await page.waitForFunction(() => [...document.querySelectorAll('#view .list a')].some(a => /Snakebite/i.test(a.textContent)));
    await page.click('#view .list a[href="#/a/snakebite"]');
    await page.waitForFunction(() => document.querySelector('#view article h1')?.textContent === 'Snakebite');
    assert.match(await page.$eval('#view', node => node.textContent), /Do not/);
    await page.goto(origin + '/index.html#/library', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#view h1')?.textContent === 'Library');
    assert.match(await page.$eval('#view', node => node.textContent), /85-page print edition/);
    assert.match(await page.$eval('#view', node => node.textContent), /62 extracted text parts are also withheld/i);
    assert.match(await page.$eval('#view', node => node.textContent), /rights have not been resolved/i);
    const pdfLink = await page.$eval('#view a[href="./library/field-guide.pdf"]', node => ({ text: node.textContent, href: node.href }));
    assert.match(pdfLink.text, /Open or download the Field Guide PDF/);
    const pdfResponse = await page.evaluate(async url => {
      const response = await fetch(url);
      const bytes = new Uint8Array(await response.arrayBuffer());
      return { status: response.status, byteLength: bytes.length, signature: String.fromCharCode(...bytes.slice(0, 8)) };
    }, pdfLink.href);
    assert.equal(pdfResponse.status, 200);
    assert.ok(pdfResponse.byteLength > 800000);
    assert.ok(pdfResponse.signature.startsWith('%PDF-1.'));
    await page.click('#view a[href="#/book/field-guide/1"]');
    await page.waitForFunction(() => document.querySelector('#view h1')?.textContent === 'Survival Wiki Field Guide (text)');
    assert.match(await page.$eval('#view .book-text', node => node.textContent), /FIRST STEPS/);
    assert.match(await page.$eval('#view .lede', node => node.textContent), /Part 1 of 10/);
    await page.click('#view .book-actions a[href="#/book/field-guide/2"]');
    await page.waitForFunction(() => document.querySelector('#view .lede')?.textContent.includes('Part 2 of 10'));
    assert.match(await page.$eval('#view .book-text', node => node.textContent), /MOOSE AND OTHER LARGE PLANT-EATERS/);
    await page.goto(origin + '/index.html#/about', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#view h1')?.textContent === 'About this offline edition');
    assert.match(await page.$eval('#view', node => node.textContent), /Mesh chat, maps, GPS/);
    assert.equal(await page.$$eval('a[href="/mesh"],a[href="/map"],a[href="/tools"]', nodes => nodes.filter(node => getComputedStyle(node).display !== 'none').length), 0);
    assert.deepEqual(external, []);
    assert.deepEqual(failed, [], 'no broken same-origin server routes or missing resources');
    assert.ok(!requests.some(url => /\/api\/status|\/(?:mesh|map|tools)(?:\/|$)/.test(new URL(url).pathname)), 'no board-dependent endpoint is requested');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
