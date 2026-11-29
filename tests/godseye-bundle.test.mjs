// Offline bundle/provenance checks, NOT a provider availability test.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { unzipSync } from '../vendor/fflate/index.mjs';
import { buildGodseye, godseyeBundle } from '../scripts/build-godseye-network.mjs';

const bundle = godseyeBundle();
const text = name => bundle.get(name)?.toString('utf8');

test('GodEye staged app and deterministic XDC have exactly the same complete reviewed inventory', () => {
  const result = buildGodseye({ check: true, xdc: true });
  assert.equal(result.fileCount, bundle.size);
  const archive = unzipSync(readFileSync(new URL('../godseye.xdc', import.meta.url)));
  assert.deepEqual(Object.keys(archive).sort(), [...bundle.keys()].sort());
  for (const [rel, bytes] of bundle) assert.deepEqual(Buffer.from(archive[rel]), bytes, rel);
  for (const rel of ['js/godseye-feeds.js', 'vendor/satellite-v6/satellite.es.js', 'vendor/satellite-v6/PROVENANCE.json', 'GODSEYE-SOURCE-REVIEW.md', 'GODSEYE-LICENSE.txt']) assert.ok(bundle.has(rel), rel);
  for (const rel of bundle.keys()) assert.ok(!/^(?:tools\/|tests\/|\.cache\/|vendor\/satellite\/)|(?:^|\/)\.env/.test(rel), rel);
});

test('every relative browser script import and HTML asset/audit link resolves inside the one-app bundle', () => {
  function resolves(from, specifier) {
    if (!specifier.startsWith('.')) return;
    const relative = path.posix.normalize(path.posix.join(path.posix.dirname(from), specifier.split(/[?#]/)[0]));
    assert.ok(!relative.startsWith('../') && bundle.has(relative), `${from} -> ${specifier}`);
  }
  for (const [rel, bytes] of bundle) {
    const content = bytes.toString('utf8');
    if (rel.endsWith('.js')) {
      for (const match of content.matchAll(/\b(?:import|export)\s+[^'";]*?\bfrom\s*['"]([^'"]+)['"]/g)) resolves(rel, match[1]);
      for (const match of content.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) resolves(rel, match[1]);
    }
    if (rel === 'index.html') for (const match of content.matchAll(/\b(?:src|href)="([^"]+)"/g)) resolves(rel, match[1]);
  }
  assert.match(text('index.html'), /value="relay" selected/);
  assert.doesNotMatch(text('index.html'), /id="optImagery"[^>]*checked/);
  assert.match(text('manifest.toml'), /no simulated contacts/);
  assert.doesNotMatch(text('manifest.toml'), /shipping.*simulated|TLE/);
});

test('upstream receipt is commit-pinned and preserves the complete code-only license boundary', () => {
  const review = JSON.parse(text('docs/research/godseye/source-review.json'));
  assert.equal(review.referenceDate, '2026-11-17');
  assert.equal(review.upstream.commit, 'd146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05');
  assert.match(review.upstream.archiveSha256, /^[a-f\d]{64}$/);
  assert.equal(review.reviewedFiles.length, 11);
  for (const file of review.reviewedFiles) {
    assert.ok(file.url.includes('/blob/' + review.upstream.commit + '/'));
    assert.match(file.sha256, /^[a-f\d]{64}$/); assert.ok(file.bytes > 0 && file.readingScope);
  }
  assert.match(text('GODSEYE-LICENSE.txt'), /Copyright \(c\) 2026 Bilawal Sidhu/);
  assert.match(text('GODSEYE-LICENSE.txt'), /MIT LICENSE ABOVE COVERS THE SOURCE\s+CODE ONLY/);
  assert.match(text('GODSEYE-SOURCE-REVIEW.md'), /not\*\* midnight UTC|\*\*not\*\* midnight UTC|not midnight UTC/);
});

test('runtime record never presents fixture/tool results or unavailable AIS as live app success', () => {
  const record = JSON.parse(text('docs/research/godseye/runtime-checks.json'));
  assert.equal(record.version, 1);
  assert.equal(record.deterministic.mode.includes('synthetic'), true);
  assert.equal(record.chromiumFixtures.syntheticProviderResponses, true);
  assert.equal(record.unmockedRuntime.mocking, false);
  assert.equal(record.unmockedRuntime.requestInterception, false);
  assert.equal(record.unmockedRuntime.actualLiveAppSuccess, false);
  assert.equal(record.unmockedRuntime.anyRelayHttp200, false);
  assert.equal(record.liveAis.verified, false);
  assert.ok(record.toolRetrieval.isAppTransport === false);
  assert.equal(JSON.stringify(record).includes('"data":'), false, 'no observation snapshots/keys are bundled as diagnostic evidence');
});
