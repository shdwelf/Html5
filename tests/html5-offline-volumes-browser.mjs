/** Real catalog UI for both volume documents; native co-install acceptance is separate. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { catalogDocument } from '../scripts/build-html5-offline-launcher-assets.mjs';
import { browserDeps, withBrowser, ROOT } from './lib-browser.mjs';
const deps = await browserDeps();
if (!deps) throw new Error('Both offline catalogs require actual locked Chromium; no skipped gate.');
const uiRoot = join(ROOT, 'apps/html5-offline-launcher/app/src/main/assets/launcher');
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png' };
await withBrowser(deps, async browser => {
  for (const [profile, number, count, slug] of [['volume1', 1, 40, 'sneakers-grasp-dossier'], ['volume2', 2, 68, 'country-viewer']]) {
    await test(`${profile}: correct title/count/search, independent-data warning and actual packaged app link`, async () => {
      const context = await browser.createBrowserContext(), page = await context.newPage(), errors = [], unexpected = [];
      const catalog = catalogDocument(profile), hosts = new Map(catalog.apps.map(app => [app.host, app.slug]));
      page.on('pageerror', error => errors.push(error.message));
      await page.setRequestInterception(true);
      page.on('request', async request => {
        const url = new URL(request.url());
        if (!['http:', 'https:'].includes(url.protocol)) { await request.continue(); return; }
        try {
          assert.equal(url.protocol, 'https:');
          if (url.hostname === 'catalog.invalid' && url.pathname === '/catalog.json') { await request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(catalog) }); return; }
          assert.ok(!url.pathname.includes('..'));
          let root;
          if (url.hostname === 'catalog.invalid') root = uiRoot;
          else if (hosts.has(url.hostname)) root = join(ROOT, 'public/apps', hosts.get(url.hostname));
          else throw new Error('Non-packaged host');
          const file = join(root, url.pathname), body = await readFile(file);
          await request.respond({ status: 200, contentType: types[file.split('.').pop()] ?? 'application/octet-stream', body });
        } catch (error) { unexpected.push(url.href + ': ' + error.message); await request.abort(); }
      });
      try {
        await page.setViewport({ width: 390, height: 844 });
        await page.goto('https://catalog.invalid/index.html');
        await page.waitForFunction(expected => document.getElementById('app-count').textContent === String(expected), {}, count);
        assert.equal(await page.title(), `HTML5 Offline Library · Volume ${number}`);
        assert.equal(await page.$eval('#library-title', node => node.textContent), catalog.title);
        assert.equal(await page.$eval('#volume-note', node => node.hidden), false);
        assert.match(await page.$eval('#volume-note', node => node.textContent), /Saved data is not automatically shared or migrated/u);
        assert.equal(await page.$$eval('.app-card', nodes => nodes.length), count);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'catalog fits phone width');
        await page.type('#search', 'NO SUCH APP AT ALL'); assert.equal(await page.$eval('#empty-state', node => node.hidden), false);
        await page.click('#clear-search'); assert.equal(await page.$$eval('.app-card', nodes => nodes.length), count);
        await page.type('#search', slug); assert.equal(await page.$$eval('.app-card', nodes => nodes.length), 1);
        const host = catalog.apps.find(app => app.slug === slug).host;
        assert.equal(await page.$eval('.app-card', node => node.href), `https://${host}/index.html`);
        await page.click('.app-card');
        await page.waitForFunction(expected => location.href === expected && document.readyState === 'complete', {}, `https://${host}/index.html`);
        assert.ok((await page.title()).length > 3);
        assert.deepEqual(errors, []); assert.deepEqual(unexpected, []);
      } finally { await context.close(); }
    });
  }
  await test('volume1: the Black Box opens the dossier across reviewed synthetic app origins', async () => {
    const context = await browser.createBrowserContext(), page = await context.newPage(), errors = [], unexpected = [];
    const catalog = catalogDocument('volume1'), hosts = new Map(catalog.apps.map(app => [app.host, app.slug]));
    page.on('pageerror', error => errors.push(error.message));
    await page.setRequestInterception(true);
    page.on('request', async request => {
      const url = new URL(request.url());
      if (!['http:', 'https:'].includes(url.protocol)) { await request.continue(); return; }
      try {
        assert.equal(url.protocol, 'https:');
        if (url.hostname === 'catalog.invalid' && url.pathname === '/catalog.json') { await request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(catalog) }); return; }
        assert.ok(!url.pathname.includes('..'));
        const slug = hosts.get(url.hostname);
        assert.ok(slug, 'destination host is part of the packaged volume catalog');
        const file = join(ROOT, 'public/apps', slug, url.pathname === '/' ? 'index.html' : url.pathname);
        await request.respond({ status: 200, contentType: types[file.split('.').pop()] ?? 'application/octet-stream', body: await readFile(file) });
      } catch (error) { unexpected.push(url.href + ': ' + error.message); await request.abort(); }
    });
    try {
      await page.goto('https://app-cyberchef.invalid/black-box.html');
      await page.waitForSelector('#dossierLink');
      assert.equal(await page.$eval('#dossierLink', node => node.href), 'https://app-sneakers-grasp-dossier.invalid/index.html');
      await page.click('#dossierLink');
      await page.waitForFunction(() => location.href === 'https://app-sneakers-grasp-dossier.invalid/index.html' && document.readyState === 'complete');
      assert.equal(await page.$eval('h1', node => node.textContent), 'Character dossier');
      assert.deepEqual(errors, []); assert.deepEqual(unexpected, []);
    } finally { await context.close(); }
  });
});
