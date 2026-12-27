import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { browserDeps, serve, withBrowser } from './lib-browser.mjs';

const deps = await browserDeps();
assert.ok(deps, 'Pinned real-Chromium dependencies are required for this smoke test.');
const { server, port } = await serve();
const errors = [];
const requests = [];
const fileUrl = pathToFileURL(resolve('public/apps/sneakers-grasp-dossier/index.html')).href;
try {
  await withBrowser(deps, async browser => {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push(request.url()));
    await page.goto(`http://127.0.0.1:${port}/public/apps/sneakers-grasp-dossier/index.html`);
    assert.match(await page.title(), /Sneakers GRASP dossier/u);
    await page.click('#start');
    assert.match(await page.$eval('#record-title', element => element.textContent), /Martin Bishop/u);
    for (let record = 0; record < 7; record++) {
      await page.click('#space');
      await page.click('#next');
    }
    assert.match(await page.$eval('#record-title', element => element.textContent), /Abbott/u);
    await page.type('#password', 'necessary motto');
    await page.click('#submit');
    assert.match(await page.$eval('#access', element => element.textContent), /Access 2/u);
    const layout = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: innerWidth }));
    assert.ok(layout.width <= layout.viewport, `mobile layout overflows: ${JSON.stringify(layout)}`);
    assert.equal(await page.evaluate(() => localStorage.length), 0);

    const offline = await browser.newPage();
    offline.on('pageerror', error => errors.push(error.message));
    await offline.goto(fileUrl);
    await offline.click('#start');
    assert.match(await offline.$eval('#record-title', element => element.textContent), /Martin Bishop/u);
    assert.deepEqual(errors, []);
    assert.ok(requests.every(url => url.startsWith(`http://127.0.0.1:${port}/`)), 'HTTP app made a request outside the local origin');
    console.log('Sneakers dossier browser smoke: responsive HTTP route and offline file:// route pass; no external requests or runtime errors.');
  });
} finally {
  server.close();
}
