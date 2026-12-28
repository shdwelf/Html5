import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserDeps, serve, withBrowser } from './lib-browser.mjs';

test('public catalog finds, opens, and executes the owner RC4 resume workstation offline at a mobile viewport', { timeout: 90000 }, async t => {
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

    // 1. Verify ACME RC4 Workstation boots
    await page.waitForFunction(() => document.body.innerText.includes('ACME Cryptographic Decryption Engine'));
    assert.ok(await page.evaluate(() => document.body.innerText.includes('RC4 CRYPTO GATE ACTIVE')));

    // 2. Click Decrypt RC4 Stream
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Decrypt RC4 Stream'));
      if (btn) btn.click();
    });

    // 3. Wait for RC4 PRGA stream decryption to complete
    await page.waitForFunction(() => {
      const header = document.querySelector('header');
      return header && header.innerText.includes('DECRYPTED');
    }, { timeout: 15000 });

    // 4. Navigate to Tab 2: Verified Portfolio & Resume
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Portfolio & Resume'));
      if (btn) btn.click();
    });
    await page.waitForFunction(() => document.querySelector('main')?.innerText.includes('Steven Greeran'));

    const mainText = await page.$eval('main', el => el.innerText);
    assert.ok(mainText.includes('Steven Greeran'));
    assert.ok(mainText.includes('Customer Support & Computer-Repair Operations Specialist'));
    assert.ok(mainText.includes('Greeransteven@googlemail.com'));
    assert.ok(mainText.includes('(719) 896-1884'));
    assert.ok(mainText.includes('Fredriksted, Saint Croix, US Virgin Islands'));
    assert.ok(mainText.includes('Clerk · Registrar of Voters'));
    assert.ok(mainText.includes('Computer Shop Manager'));
    assert.ok(mainText.includes('My Brother’s Table'));

    assert.deepEqual(external, [], 'external links are not fetched while viewing the resume');
    assert.deepEqual(failed, [], 'public catalog and resume assets load locally');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
