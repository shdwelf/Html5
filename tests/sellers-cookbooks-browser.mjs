/** Real Chromium checks for the local research reader; no remote source verification. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { browserDeps, ROOT, withBrowser } from './lib-browser.mjs';

const deps = await browserDeps();
if (!deps) throw new Error('The research reader browser check requires the pinned Puppeteer/Chromium dependencies; refusing a silent skip.');
const cache = join(ROOT, '.cache/sellers-cookbooks/browser');
await mkdir(cache, { recursive: true });
const target = pathToFileURL(join(ROOT, 'docs/research/sellers-cookbooks-2026-11-17/index.html')).href;
const results = [];

await withBrowser(deps, async (browser) => {
  for (const width of [1280, 390, 320]) {
    await test(`standalone research reader works offline at ${width}px without overflow or remote requests`, async () => {
      const context = await browser.createBrowserContext();
      const page = await context.newPage(), external = [], errors = [];
      try {
        await page.setViewport({ width, height: 960 });
        await page.setOfflineMode(true);
        await page.setRequestInterception(true);
        page.on('request', (request) => {
          if (/^https?:/u.test(request.url())) { external.push(request.url()); void request.abort(); }
          else void request.continue();
        });
        page.on('pageerror', (error) => errors.push(error.message));
        await page.goto(target, { waitUntil: 'load' });
        assert.equal(await page.evaluate(() => navigator.onLine), false);
        const layout = await page.evaluate(() => {
          const ids = [...document.querySelectorAll('[id]')].map((x) => x.id);
          return {
            width: innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
            title: document.querySelector('h1').textContent,
            cards: document.querySelectorAll('.recipe-card').length,
            sourceNotes: document.querySelectorAll('.sources>li').length,
            missingAnchors: [...document.querySelectorAll('a[href^="#"]')].map((a) => a.hash.slice(1)).filter((id) => !ids.includes(id)),
            unknownStatus: document.querySelector('.status-banner').innerText,
          };
        });
        assert.ok(layout.scrollWidth <= width + 1, JSON.stringify(layout));
        assert.equal(layout.cards, 10);
        assert.equal(layout.sourceNotes, 28);
        assert.deepEqual(layout.missingAnchors, []);
        assert.match(layout.unknownStatus, /not yet identified/u);
        await page.screenshot({ path: join(cache, `reader-${width}.png`) });
        await page.click('.recipe-index a[href="#R10"]');
        assert.equal(await page.evaluate(() => location.hash), '#R10');
        const card = await page.$eval('#R10', (node) => ({
          left: node.getBoundingClientRect().left,
          right: node.getBoundingClientRect().right,
          text: node.innerText,
          visible: node.getBoundingClientRect().top >= 0 && node.getBoundingClientRect().top < innerHeight,
        }));
        assert.ok(card.left >= 0 && card.right <= width + 1);
        assert.ok(card.visible, 'Recipe anchor must bring the card into view');
        assert.match(card.text, /Joshua Cowell Elementary School/u);
        assert.match(card.text, /1\/3 cup/u);
        assert.match(card.text, /3\/4 cup/u);
        assert.match(card.text, /not the San Gabriel Valley/u);
        await page.focus('#R10 .card-links a[href="#S25"]');
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(() => location.hash), '#S25');
        assert.deepEqual(external, [], 'Opening and navigating the reader must not fetch any external source');
        assert.deepEqual(errors, []);
        results.push({ width, mode: 'file URL / browser offline', ...layout, remoteRequests: external.length, runtimeErrors: errors.length });
      } finally { await context.close(); }
    });
  }
  await test('print layout preserves all ten cards and the full source notes', async () => {
    const page = await browser.newPage();
    try {
      await page.setViewport({ width: 794, height: 1123 });
      await page.setOfflineMode(true);
      await page.goto(target, { waitUntil: 'load' });
      await page.emulateMediaType('print');
      const print = await page.evaluate(() => ({
        rail: getComputedStyle(document.querySelector('.rail')).display,
        cards: [...document.querySelectorAll('.recipe-card')].filter((x) => getComputedStyle(x).display !== 'none').length,
        sources: [...document.querySelectorAll('.sources>li')].filter((x) => getComputedStyle(x).display !== 'none').length,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      assert.equal(print.rail, 'none');
      assert.equal(print.cards, 10);
      assert.equal(print.sources, 28);
      assert.ok(print.scrollWidth <= 795, JSON.stringify(print));
      results.push({ mode: 'Chromium print CSS at 794px (not a physical print test)', ...print });
    } finally { await page.close(); }
  });
});
await writeFile(join(cache, 'results.json'), JSON.stringify({ scope: 'Rendering and editorial guardrails only; does not authenticate remote recipe sources or establish rights.', results }, null, 2) + '\n');
