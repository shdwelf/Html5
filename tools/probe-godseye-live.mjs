#!/usr/bin/env node
// EXPLICIT NETWORK PROBE, not a unit test. Never intercepts requests or supplies
// fixture/provider payloads. Only sanitized outcomes are saved; no track archive.
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createGodseyeServer } from './serve-godseye.mjs';
import { browserDeps, withBrowser } from '../tests/lib-browser.mjs';

const deps = await browserDeps();
if (!deps) throw new Error('Real Chromium dependencies are required. Run npm ci.');
const output = path.resolve('.cache/godseye-live-probe/result.json');
mkdirSync(path.dirname(output), { recursive: true });
const app = createGodseyeServer({ cacheDir: path.resolve('.cache/godseye-live-probe/relay') });
await new Promise(resolve => app.server.listen(0, '0.0.0.0', resolve));
const origin = `http://127.0.0.1:${app.server.address().port}`;
const report = {
  type: 'unmocked-runtime-attempt', referenceDate: '2026-11-17',
  runtimeWallClockUtc: new Date().toISOString(),
  clockNote: 'Runtime/provider wall clocks are reported verbatim, not a change to the session reference date or historical as-of proof.',
  mocking: false, requestInterception: false, transport: 'same-origin relay',
  ais: 'Not attempted: this probe never enables AIS or uses an account key.',
  startupProviderRequests: [], relayResponses: [], browserFailures: [],
  isolatedDirectBrowserProbes: [], states: {}, uncaughtErrors: [],
};
try {
  await withBrowser(deps, async browser => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    let consented = false;
    const responses = [];
    page.on('pageerror', error => report.uncaughtErrors.push(String(error.message).slice(0, 300)));
    page.on('request', request => {
      const url = new URL(request.url());
      if (!consented && (url.origin !== origin || url.pathname.startsWith('/api/godseye/'))) report.startupProviderRequests.push(url.origin + url.pathname);
    });
    page.on('requestfailed', request => report.browserFailures.push({ url: request.url(), error: request.failure()?.errorText }));
    page.on('response', response => {
      const url = new URL(response.url());
      if (url.origin !== origin || !url.pathname.startsWith('/api/godseye/') || url.pathname.endsWith('/release')) return;
      responses.push((async () => {
        let payload;
        try { payload = await response.json(); } catch { /* A status/error outcome is still evidence. */ }
        report.relayResponses.push({
          path: url.pathname + url.search, status: response.status(),
          provider: response.headers()['x-feed-provider'] || null,
          cache: response.headers()['x-feed-cache'] || null,
          fetchedAt: payload?.fetchedAt || null, sourceAt: payload?.sourceAt || null,
          error: typeof payload?.error === 'string' ? payload.error.slice(0, 400) : null,
          // Deliberately omit provider data, vessel sessions, credentials and request headers.
        });
      })());
    });
    await page.goto(origin + '/', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.getElementById('boot'), { timeout: 30000 });
    report.vectorEarthLoaded = await page.evaluate(() => !!window.__gevCountries?.features?.length && document.getElementById('srcChip').textContent === 'VECTOR EARTH');
    await page.screenshot({ path: path.join(path.dirname(output), 'disconnected.png') });
    await page.click('[data-layer="mil"]');
    consented = true;
    await page.click('#btnNetwork');
    try {
      await page.waitForFunction(() => ['sats', 'flights', 'mil', 'quakes'].every(key => {
        const text = document.getElementById('st-' + key)?.textContent;
        return text && !['REQUESTING', 'DISCONNECTED'].includes(text);
      }), { timeout: 70000 });
    } catch { report.settleTimeout = true; }
    report.states = await page.evaluate(() => Object.fromEntries(['sats', 'flights', 'mil', 'quakes', 'ships'].map(key => [key, {
      status: document.getElementById('st-' + key).textContent,
      count: document.getElementById('cnt-' + key).textContent,
      detail: document.getElementById('detail-' + key).textContent,
    }])));
    await Promise.all(responses);
    await page.screenshot({ path: path.join(path.dirname(output), 'relay-attempt.png') });
    await page.click('#btnNetwork');
    report.disconnectClearsContacts = await page.evaluate(() => ['sats', 'flights', 'mil', 'quakes', 'ships'].every(key => !document.getElementById('cnt-' + key).textContent));

    // Separate raw browser connectivity checks, NOT a fallback in the app.
    const urls = [
      'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',
      'https://api.adsb.lol/v2/lat/34.10/lon/-118.00/dist/250',
    ];
    report.isolatedDirectBrowserProbes = await page.evaluate(async urls => Promise.all(urls.map(async url => {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(20000), credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
        await response.body?.cancel();
        return { url, status: response.status, ok: response.ok, bodyValidated: false };
      } catch (error) { return { url, error: String(error), bodyValidated: false }; }
    })), urls);
    report.anyRelayHttp200 = report.relayResponses.some(result => result.status === 200);
    report.actualLiveAppSuccess = Object.values(report.states).some(layer => ['GP / SGP4', 'PARTIAL GP', 'SNAPSHOT', 'EMPTY'].includes(layer.status));
    await page.close();
  });
} finally {
  await app.close();
  writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify(report, null, 2));
console.log('Sanitized runtime probe saved to .cache/godseye-live-probe/result.json.');
if (report.uncaughtErrors.length || report.startupProviderRequests.length) process.exitCode = 1;
// Provider unavailability is an honest diagnostic result, not a green live test.
