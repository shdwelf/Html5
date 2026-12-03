// Real Chromium/SwiftShader, local complete bundle. Every external response is
// explicitly synthetic or denied. This is NOT a live news/provider health test.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync } from 'node:fs';
import { createNewsGlobeServer } from '../tools/serve-news-globe.mjs';
import { browserDeps, withBrowser, pngLitPixels } from './lib-browser.mjs';

const deps = await browserDeps();
if (!deps) throw new Error('Chromium dependencies required; run npm ci.');
const evidence = '.cache/godseye-news-review/browser';
mkdirSync(evidence, { recursive: true });
const server = createNewsGlobeServer();
await new Promise(resolve => server.listen(0, '0.0.0.0', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const OPML = '<?xml version="1.0"?><opml><body><outline title="SYNTHETIC BBC TEST" xmlUrl="http://feeds.bbci.co.uk/news/world/rss.xml"/><outline title="UNSAFE TEST" xmlUrl="http://127.0.0.1/private"/></body></opml>';
const fixture = () => ({ status: 'ok', items: [
  { guid: 'SYNTHETIC-BERLIN', title: 'SYNTHETIC ONLY · Berlin library opens', link: 'https://news.example.org/test', pubDate: new Date(Date.now() - 120000).toISOString(), thumbnail: 'https://tracking.example.org/do-not-request.png', description: '<img src="https://tracking.example.org/pixel"><script>window.injected=true</script>Library in Berlin' },
  { guid: 'SYNTHETIC-TIME', title: 'SYNTHETIC ONLY · London update', link: 'javascript:window.injected=true', pubDate: '2026-11-17 12:00:00', description: 'A timezone-free service publication string.' },
  { guid: 'SYNTHETIC-UNLOCATED', title: 'SYNTHETIC ONLY · no named location here', link: 'https://news.example.org/unlocated', description: 'No place match; must remain readable without a pin.' },
] });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const text = (page, selector) => page.$eval(selector, element => element.textContent);
let browser;
async function open({ viewport = { width: 1380, height: 900 }, noWebgl = false, mock, preload } = {}) {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  const errors = [], bad = [], external = [], local = [], routerErrors = [];
  await page.setViewport(viewport);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluateOnNewDocument((noWebgl, preload) => {
    if (preload) localStorage.setItem('news-globe', JSON.stringify(preload));
    if (noWebgl) {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) { return /webgl/.test(type) ? null : original.call(this, type, ...args); };
    }
  }, noWebgl, preload);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) bad.push([response.status(), response.url()]); });
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin === origin) {
      local.push(url.pathname);
      if (url.pathname === '/favicon.ico') { void request.respond({ status: 204 }); return; }
      void request.continue().catch(() => {}); return;
    }
    if (!/^https?:$/.test(url.protocol)) { void request.continue().catch(() => {}); return; }
    external.push(url.href);
    void Promise.resolve(mock ? mock(request, url) : request.abort()).catch(error => { routerErrors.push(error.message); return request.abort().catch(() => {}); });
  });
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('news-network-status')?.dataset.state === 'disconnected');
  return { page, external, local, async close() {
    try { assert.deepEqual(errors, [], 'no uncaught JS errors'); assert.deepEqual(bad, [], 'all local bundle URLs resolve'); assert.deepEqual(routerErrors, [], 'synthetic router did not hide an error'); }
    finally { await context.close(); }
  } };
}
async function respond(request, url, data = fixture()) {
  if (url.hostname === 'raw.githubusercontent.com') return request.respond({ status: 200, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: OPML });
  if (url.hostname === 'api.rss2json.com') {
    assert.equal(url.searchParams.get('rss_url'), 'https://feeds.bbci.co.uk/news/world/rss.xml', 'explicit BBC HTTPS correction; unsafe OPML entries excluded');
    return request.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(data) });
  }
  throw new Error('Unexpected external request: ' + url.origin + url.pathname);
}
try {
  await withBrowser(deps, async instance => {
    browser = instance;
    await test('News uses actual local shared Earth with zero startup network; consent stays visible at 320px', async () => {
      const r = await open(), p = r.page;
      try {
        await p.waitForSelector('#globe-stage[data-earth="ready"][data-basemap="local"]');
        assert.deepEqual(r.external, []);
        assert.ok(r.local.includes('/js/godseye-earth.js'));
        assert.ok(r.local.includes('/vendor/world/countries.geo.json'));
        await wait(150);
        const canvas = await p.$('#globe-stage canvas');
        const pixels = pngLitPixels(await canvas.screenshot());
        assert.ok(pixels?.lit > 10000, 'actual Three.js Earth/stars rendered');
        await p.screenshot({ path: evidence + '/news-earth-disconnected.png' });
        await p.setViewport({ width: 320, height: 844 });
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'no horizontal mobile overflow');
        assert.ok(await p.$eval('#news-network-status', element => element.getBoundingClientRect().height > 10), 'mobile does not hide consent in a removed sidebar');
        await p.screenshot({ path: evidence + '/news-earth-mobile.png', fullPage: true });
        assert.deepEqual(r.external, []);
      } finally { await r.close(); }
    });
    await test('synthetic RSS: HTTPS correction, source times, unlocated reading, fly-to and no tracking/remote geocoder', async () => {
      const r = await open({ mock: respond }), p = r.page;
      try {
        assert.equal(r.external.length, 0);
        await p.click('#btn-network');
        await p.waitForFunction(() => document.querySelectorAll('#articles .card').length === 3);
        assert.equal(await text(p, '#stat-events'), '2');
        assert.match(await text(p, '#articles'), /timezone\/time unverified/);
        assert.match(await text(p, '#articles'), /Location not inferred/);
        assert.equal(await p.evaluate(() => !!window.injected), false);
        const hrefs = await p.$$eval('#articles a', links => links.map(link => link.getAttribute('href')));
        assert.ok(hrefs.includes('#'));
        assert.equal(hrefs.some(href => href.startsWith('javascript:')), false);
        assert.equal(r.external.length, 2, 'only one pinned OPML and one RSS converter call');
        const sourceTime = await p.$$eval('#articles .card-meta', nodes => nodes.map(node => node.textContent));
        await p.click('#articles .card:last-child');
        await p.waitForSelector('#detail-backdrop.open');
        assert.match(await text(p, '#detail-place'), /Berlin/);
        assert.equal(await p.$eval('#detail-link', element => element.href), 'https://news.example.org/test');
        await p.click('#detail .secondary');
        await p.click('#btn-network');
        assert.match(await text(p, '#news-network-status'), /cached\/offline/);
        assert.deepEqual(await p.$$eval('#articles .card-meta', nodes => nodes.map(node => node.textContent)), sourceTime, 'disconnect preserves original publication times');
        await p.click('#btn-network');
        await wait(200);
        assert.equal(r.external.filter(url => url.includes('api.rss2json.com')).length, 1, 'reconnect cannot force another source request within six hours');
        await p.click('#btn-network');
        await p.reload({ waitUntil: 'load' });
        await p.waitForFunction(() => document.getElementById('news-network-status')?.dataset.state === 'disconnected');
        assert.equal(await p.$eval('#btn-network', element => element.getAttribute('aria-pressed')), 'false', 'consent is never restored');
        await p.click('#btn-network'); await wait(150);
        assert.equal(r.external.filter(url => url.includes('api.rss2json.com')).length, 1, 'cadence survives reload');
        await p.click('#btn-clear');
        assert.equal(await text(p, '#stat-events'), '0');
        assert.equal(await p.$$eval('#articles .card', elements => elements.length), 0);
      } finally { await r.close(); }
    });
    await test('old unknown-time cached articles stay readable but do not receive renewed map pins on reload', async () => {
      const receipt = Date.now() - 25 * 3600_000;
      const r = await open({ preload: { cachedArticlesAt: receipt, cachedArticles: [{
        id: 'SYNTHETIC-OLD-CACHE', title: 'SYNTHETIC ONLY · old Berlin snapshot',
        source: 'SYNTHETIC cache', description: 'Old receipt, unknown publisher timezone.',
        ts: null, publishedRaw: '2026-11-17 12:00:00', receivedAt: receipt,
        lat: 52.52, lon: 13.405, place: 'Berlin', source_geo: 'gazetteer',
        thumbnail: 'https://tracking.example.org/do-not-request.png', link: 'https://news.example.org/cached',
      }] } }), p = r.page;
      try {
        assert.equal(await p.$$eval('#articles .card', nodes => nodes.length), 1);
        assert.equal(await text(p, '#stat-events'), '0', 'cache restore does not reset the location-display age');
        assert.match(await text(p, '#articles'), /timezone\/time unverified/);
        await p.click('#articles .card');
        await p.waitForSelector('#detail-backdrop.open');
        assert.match(await text(p, '#detail-meta'), /Received:/);
        assert.ok(!(await text(p, '#detail-meta')).includes('Invalid Date'));
        assert.deepEqual(r.external, []);
      } finally { await r.close(); }
    });
    await test('disconnect during a pending RSS response cannot publish or resume polling', async () => {
      let pending;
      const r = await open({ mock: async (request, url) => {
        if (url.hostname === 'api.rss2json.com') { pending = request; return; }
        return respond(request, url);
      } }), p = r.page;
      try {
        await p.click('#btn-network');
        await p.waitForFunction(() => document.getElementById('stat-feeds').textContent === '1');
        for (let attempts = 0; !pending && attempts < 30; attempts++) await wait(10);
        assert.ok(pending);
        await p.click('#btn-network');
        await pending.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(fixture()) }).catch(() => {});
        await wait(150);
        assert.equal(await p.$$eval('#articles .card', nodes => nodes.length), 0);
        assert.match(await text(p, '#news-network-status'), /^Disconnected/);
      } finally { await r.close(); }
    });
    await test('rate-limit failures remain unavailable; WebGL failure retains consent and the readable article list', async () => {
      const r = await open({ noWebgl: true, mock: async (request, url) => {
        if (url.hostname === 'api.rss2json.com') return request.respond({ status: 429, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'Retry-After', 'retry-after': '86400' }, body: '{"status":"error","message":"SYNTHETIC rate limit"}' });
        return respond(request, url);
      } }), p = r.page;
      try {
        assert.equal(await p.$eval('#globe-stage', element => element.dataset.earth), 'unavailable');
        assert.deepEqual(r.external, []);
        await p.click('#btn-network');
        await p.waitForFunction(() => document.getElementById('news-network-status').dataset.state === 'unavailable');
        assert.equal(await p.$$eval('#articles .card', nodes => nodes.length), 0);
        const policy = await p.evaluate(() => JSON.parse(localStorage.getItem('news-globe')).pollingPolicy);
        assert.ok(policy.holdUntil - Date.now() > 23 * 3600000, 'Retry-After not shortened');
        await p.click('#btn-network'); await p.click('#btn-network'); await wait(150);
        assert.equal(r.external.filter(url => url.includes('api.rss2json.com')).length, 1);
      } finally { await r.close(); }
      const fallback = await open({ noWebgl: true, mock: respond });
      try { await fallback.page.click('#btn-network'); await fallback.page.waitForFunction(() => document.querySelectorAll('#articles .card').length === 3); }
      finally { await fallback.close(); }
    });
  });
} finally {
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
}
