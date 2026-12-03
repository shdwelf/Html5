// Offline policy/packaging tests only. No publisher, feed or API is contacted.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { buildNewsGlobe, newsGlobeBundle } from '../scripts/build-news-globe-network.mjs';
import { godseyeBundle } from '../scripts/build-godseye-network.mjs';
import { buildCatalog, NETWORK_APP_SOURCES } from '../scripts/build-html5-offline-launcher-assets.mjs';
import { auditGodseyeNewsLinks, checkBundleLinks } from '../tools/check-godseye-news-links.mjs';
import { createNewsGlobeServer } from '../tools/serve-news-globe.mjs';
import { NEWS_FEED_LIMIT, NEWS_POLL_INTERVAL, reviewedFeedUrl, publicationTime, articleLocationFresh, displayPublication, restorePollingPolicy } from '../js/news-globe-policy.js';

const source = readFileSync(new URL('../apps/news-globe.html', import.meta.url), 'utf8');
const files = newsGlobeBundle(), text = name => files.get(name)?.toString('utf8');
const validatorSource = source.match(/  function validateFeedUrl\(raw\) \{[\s\S]*?\n  \}/)?.[0];
assert.ok(validatorSource);
const validateFeedUrl = new Function(`${validatorSource}; return validateFeedUrl;`)();
const NOW = Date.parse('2026-11-17T12:00:00Z');

test('News canonical HTML becomes a complete, deterministic, app-local directory, not a file-only import', () => {
  assert.equal(buildNewsGlobe({ check: true }).fileCount, files.size);
  const sourceEntry = NETWORK_APP_SOURCES.find(app => app.slug === 'news-globe');
  assert.ok(sourceEntry.sourcePath.endsWith('public/network-apps/news-globe'));
  for (const name of ['js/godseye-earth.js', 'js/news-globe-earth.js', 'js/news-globe-policy.js', 'js/godseye-network.js', 'vendor/three.module.min.js', 'vendor/OrbitControls.js', 'vendor/world/countries.geo.json', 'vendor/THREE_LICENSE', 'GODSEYE-LICENSE.txt']) assert.ok(files.has(name), name);
  const god = godseyeBundle();
  for (const name of ['js/godseye-earth.js', 'js/godseye-network.js', 'vendor/three.module.min.js', 'vendor/OrbitControls.js', 'vendor/world/countries.geo.json']) assert.deepEqual(files.get(name), god.get(name), `same shared implementation: ${name}`);
  assert.equal(text('index.html'), source.replaceAll("from '../js/", "from './js/").replaceAll('href="../NEWS-GLOBE.md"', 'href="./NEWS-GLOBE.md"'));
  for (const name of files.keys()) assert.doesNotMatch(name, /^(?:tools\/|tests\/|\.cache\/)|(?:^|\/)\.env/);
  assert.equal(buildCatalog('public').length, 106); assert.equal(buildCatalog('network').length, 110); assert.equal(buildCatalog('private').length, 2);
  assert.equal(buildCatalog('public').some(app => app.slug === 'news-globe'), false);
});

test('all local module, HTML, basemap and bibliography links in both staged apps resolve; broken targets/escapes fail', () => {
  const report = auditGodseyeNewsLinks();
  assert.equal(report.externalRequests, 0); assert.equal(report.providerHealthEstablished, false);
  for (const item of report.bundles) assert.ok(item.localTargetsChecked > 10);
  const missing = new Map(files); missing.delete('vendor/world/countries.geo.json');
  assert.throws(() => checkBundleLinks(missing), /broken\/escaping local link/);
  const escape = new Map(files); escape.set('js/bad.js', Buffer.from("import bad from '../../outside.js';"));
  assert.throws(() => checkBundleLinks(escape), /broken\/escaping/);
  for (const match of source.matchAll(/(?:from\s*|href=)['"](\.\.[^'"]+)['"]/g)) assert.equal(existsSync(new URL('../apps/' + match[1], import.meta.url)), true, `canonical authoring URL ${match[1]}`);
});

test('only the explicitly reviewed BBC HTTP feed is corrected; dynamic untrusted URLs retain the HTTPS/privacy guard', () => {
  assert.equal(validateFeedUrl(reviewedFeedUrl('http://feeds.bbci.co.uk/news/world/rss.xml')), 'https://feeds.bbci.co.uk/news/world/rss.xml');
  assert.equal(reviewedFeedUrl('http://unreviewed.example.org/rss'), 'http://unreviewed.example.org/rss');
  assert.equal(validateFeedUrl(reviewedFeedUrl('http://unreviewed.example.org/rss')), null);
  for (const value of ['javascript:alert(1)', 'https://user:pass@public.example.org/rss', 'https://127.0.0.1/rss', 'https://localhost/rss', 'https://[::1]/rss', 'https://host.internal/rss', 'https://host.test/rss', 'https://feeds.example.org:8080/rss']) assert.equal(validateFeedUrl(value), null, value);
  assert.equal(NEWS_FEED_LIMIT, 20); assert.equal(NEWS_POLL_INTERVAL, 6 * 3600_000);
  assert.doesNotMatch(source, /http:\/\/feeds\.bbci\.co\.uk|feeds\.reuters\.com/);
  assert.doesNotMatch(source, /<script\b[^>]*src=["']https?:|unpkg\.com|topojson|d3\.geo|api\.allorigins|corsproxy\.io/);
});

test('publisher times keep explicit timezone semantics; unknown/SQL-shaped/future values never become now', () => {
  assert.equal(publicationTime('2026-11-17T11:00:00Z', NOW), NOW - 3600_000);
  assert.equal(publicationTime('Tue, 17 Nov 2026 11:00:00 GMT', NOW), NOW - 3600_000);
  assert.equal(publicationTime('2026-11-17T12:00:00+01:00', NOW), NOW - 3600_000);
  for (const value of [undefined, null, '', 'bad', '2026-11-17 12:00:00', '2026-11-19T00:00:00Z']) assert.equal(publicationTime(value, NOW), null, String(value));
  assert.match(displayPublication(null, '2026-11-17 12:00:00'), /2026-11-17 12:00:00.*unverified/);
  assert.equal(displayPublication(null), 'Publication time unknown');
  assert.doesNotMatch(source, /Date\.parse\(it\.pubDate\)\s*\|\|\s*Date\.now/);
});

test('unknown-time cached article pins expire from original receipt; source times cannot be restamped by reload', () => {
  assert.equal(articleLocationFresh({ ts: null, receivedAt: NOW - 3600_000 }, NOW), true);
  assert.equal(articleLocationFresh({ ts: NOW - 3600_000, receivedAt: NOW }, NOW), true);
  for (const article of [
    { ts: null, receivedAt: NOW - 24 * 3600_000 },
    { ts: NOW - 25 * 3600_000, receivedAt: NOW },
    { ts: NOW + 6 * 60_000, receivedAt: NOW },
    { ts: null, receivedAt: NOW + 6 * 60_000 },
    { ts: null }, { ts: null, receivedAt: 'not a time' }, null,
  ]) assert.equal(articleLocationFresh(article, NOW), false);
  assert.match(source, /state\.events = state\.events\.filter\(event => articleLocationFresh\(event\)\)/);
  assert.match(source, /if \(!articleLocationFresh\(ev\)\) \{ addArticleCard\(ev\); return; \}/);
});

test('persistent cadence/Retry-After policy is bounded and independent from article cache/consent', () => {
  const next = [['https://news.example.org/rss', NOW + NEWS_POLL_INTERVAL], ['javascript:alert(1)', NOW], ['https://other.example.org/rss', 'not a timestamp'], [null, NOW]];
  const policy = restorePollingPolicy({ version: 1, next, holdUntil: NOW + 86400_000 }, validateFeedUrl);
  assert.deepEqual([...policy.next], [next[0]]); assert.equal(policy.holdUntil, NOW + 86400_000);
  assert.equal(restorePollingPolicy({ version: 1, next: [], holdUntil: 'bad' }, validateFeedUrl).holdUntil, 0);
  assert.equal(restorePollingPolicy(null, validateFeedUrl).next.size, 0);
  assert.match(source, /patch\(\{ pollingPolicy \}\)/, 'clear cache keeps provider policy');
  assert.match(source, /newsGate\.disable\(\)/); assert.match(source, /newsGate\.active\(epoch\)/);
  assert.doesNotMatch(source, /window\.location\.replace\(|navigator\.geolocation|nominatim\.openstreetmap\.org/);
  assert.match(source, /thumbnail: null/); assert.match(source, /enabled: false/);
});

test('the source receipt and bibliography preserve blob identity, reading scope and missing genuine-provider proof', () => {
  const receipt = JSON.parse(text('docs/research/godseye/link-review.json'));
  assert.equal(receipt.actualLiveAppSuccessEstablished, false); assert.equal(receipt.providerRuntimeProbeRepeated, false);
  assert.equal(receipt.bibliographicReferences.length, 19);
  assert.equal(receipt.reviewedBlobs[0].commit, '9ab2482cae9031a5a39635c887fcfc8ece7e130a');
  assert.equal(receipt.reviewedBlobs[0].bytes, 3171); assert.equal(receipt.reviewedBlobs[1].bytes, 1461877);
  const bibliography = readFileSync(new URL('../docs/source-check-bibliography.md', import.meta.url), 'utf8');
  for (const entry of receipt.bibliographicReferences) assert.ok(bibliography.includes(entry.url), entry.id);
  assert.match(text('GODSEYE-NEWS-SOURCE-REVIEW.md'), /not.*live app-feed/);
  assert.equal(JSON.parse(text('docs/research/godseye/runtime-checks.json')).unmockedRuntime.actualLiveAppSuccess, false);
});

test('News preview supports forwarded hosts, correct module MIME and only its reviewed bundle (no repo/API proxy)', async t => {
  const server = createNewsGlobeServer(); await new Promise(resolve => server.listen(0, '0.0.0.0', resolve));
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(base + '/', { headers: { Host: '4176-sandbox.e2b.app' } });
  assert.equal(response.status, 200); assert.match(await response.text(), /GodEye Earth/);
  assert.match((await fetch(base + '/js/godseye-earth.js')).headers.get('content-type'), /javascript/);
  for (const name of ['.env', '.git/config', 'tools/mobile-backlog/user-approvals.json', 'api/godseye/quakes', 'api/rss?url=https://example.org', '%2e%2e%2fpackage.json']) assert.equal((await fetch(base + '/' + name)).status, 404, name);
});
