import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserDeps, serve, withBrowser } from './lib-browser.mjs';

test('public catalog finds and opens the owner-approved resume offline at a mobile viewport', { timeout: 90000 }, async t => {
  const deps = await browserDeps();
  assert.ok(deps, 'Chromium dependencies are required');
  const { server, port } = await serve();
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const origin = `http://127.0.0.1:${port}`;
  await withBrowser(deps, async browser => {
    const page = await browser.newPage(), errors = [], external = [], failed = [];
    await page.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 1 });
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (/^https?:/i.test(request.url()) && new URL(request.url()).origin !== origin) {
        external.push(request.url()); void request.abort().catch(() => {});
      } else if (new URL(request.url()).pathname === '/favicon.ico') void request.respond({ status: 204 }).catch(() => {});
      else void request.continue().catch(() => {});
    });
    page.on('response', response => { if (response.status() >= 400) failed.push([response.status(), response.url()]); });
    await page.setRequestInterception(true);
    await page.goto(`${origin}/public/apps/index.html`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#app-count')?.textContent === '108 of 108 approved apps');
    await page.click('#app-search');
    await page.type('#app-search', 'Steven Greeran');
    await page.waitForFunction(() => document.querySelectorAll('#app-list .card').length === 1 && /Support Resume/.test(document.querySelector('#app-list .card')?.textContent));
    assert.equal(await page.$eval('#app-list a', node => node.getAttribute('href')), './steven-greeran-resume/index.html');
    await page.click('#app-list a');
    await page.waitForFunction(() => document.querySelector('h1')?.textContent === 'Steven Greeran');
    assert.match(await page.$eval('.headline', node => node.textContent), /computer support and repair-bench operations/i);
    assert.ok(await page.$('a[href="mailto:Greeransteven@googlemail.com"]'));
    assert.ok(await page.$('a[href="tel:+17198961884"]'));
    assert.match(await page.$eval('#short-term-title', node => node.parentElement.textContent), /paper manufacturer[\s\S]*Japanese printing press[\s\S]*proxy apartments[\s\S]*lighting store/i);
    assert.match(await page.$eval('#community-title', node => node.parentElement.textContent), /My Brother’s Table[\s\S]*paulandjills\.com/i);
    assert.deepEqual(external, [], 'external links are not fetched while viewing the resume');
    assert.deepEqual(failed, [], 'public catalog and resume assets load locally');
    assert.deepEqual(errors, []);
    await page.emulateMediaType('print');
    assert.equal(await page.$eval('.topbar', node => getComputedStyle(node).display), 'none');
    assert.equal(await page.$eval('.print', node => getComputedStyle(node).display), 'none');
    await page.close();
  });
});
