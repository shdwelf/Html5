// Offline consistency/refusal controls only, not fresh searches or a map/license test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  PUBLIC_CORPUS_EXCLUDED_ASSETS,
  PUBLIC_CORPUS_EXCLUDED_SOURCES,
} from '../tools/wikiinajar/public-corpus-policy.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const register = JSON.parse(read('docs/research/thomas-guide/source-register.json'));
const guide = read('docs/thomas-guide-street-atlas-review.md');

function uniqueIds(rows) {
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length);
}

test('target is an indexed Thomas Guide, not a terrain or OSM-poster substitution', () => {
  assert.equal(register.schema, 'thomas-guide-source-review/1');
  assert.deepEqual(register.target.requiredFeatures, [
    'detailed-local-streets', 'street-name-index', 'page-and-grid-references',
  ]);
  assert.equal(register.target.terrainkIsProperName, true);
  assert.equal(register.target.exactCoverageAndEditionSelectedByOwner, null);
  assert.match(register.dateBasis, /not-an-independent-retrieval-timestamp/u);
  assert.equal(register.independentRetrievalTimestamp, null);
  assert.match(guide, /Not a terrain render, Terraink poster/u);
});

test('all requested metasearch routes retain exact attempts and failures, not global absence claims', () => {
  uniqueIds(register.methodAttempts);
  for (const method of ['Dogpile', 'searx.space', 'BareSearch HTML', 'LibreSearch HTML',
    'Utilibre Search HTML', 'DuckDuckGo standard', 'GitHub README search',
    'Archive.org software query', 'Hotline public-web discovery']) {
    assert.ok(register.methodAttempts.some(row => row.method === method), method);
  }
  for (const row of register.methodAttempts) {
    assert.ok(row.outcome.length > 0 && row.limit.length > 0, row.id);
    if (row.url !== null) assert.match(row.url, /^https:\/\//u);
  }
  const byId = Object.fromEntries(register.methodAttempts.map(row => [row.id, row]));
  assert.equal(byId.M01.outcome, 'page-reached-results-temporarily-unavailable');
  assert.equal(byId.M07.outcome, 'returned-no-results');
  assert.equal(byId.M12.outcome, 'relevant-archive-book-and-digital-edition-results');
  assert.match(byId.M15.limit, /No tracker\/server connection/u);
});

test('edition year differs from catalogue publication year and restricted scans stay restricted', () => {
  uniqueIds(register.items);
  const expectations = [['TG-LAOC-1990', 1989, '1990'], ['TG-LA-1992', 1991, '1992'], ['TG-SB-1991', 1990, '1991']];
  for (const [id, year, caption] of expectations) {
    const row = register.items.find(item => item.id === id);
    assert.equal(row.kind, 'scanned-book');
    assert.equal(row.cataloguePublicationYear, year);
    assert.ok(row.captionEdition.includes(caption));
    assert.equal(row.access, 'restricted-lending-preview');
    assert.deepEqual(row.chunksReviewed, [0, 1]);
    assert.equal(row.totalChunksReturned, 2);
    assert.ok(row.qualityLimits.some(limit => /foldout/iu.test(limit)));
    assert.ok(guide.includes(row.url));
  }
});

test('visible software listings, physical holdings and retail books are not acquired or cleared vector data', () => {
  assert.equal(register.items.filter(row => row.kind === 'legacy-software-listing').length, 3);
  for (const row of register.items) {
    assert.equal(row.officialSvgEstablished, false, row.id);
    assert.equal(row.reusePermissionEstablished, false, row.id);
    assert.equal(row.payloadDownloaded, false, row.id);
    assert.ok(row.chunksReviewed.every(i => Number.isInteger(i) && i >= 0 && i < row.totalChunksReturned));
  }
  const print = register.items.find(row => row.id === 'TG-LAOC-57-PUBLISHER');
  assert.ok(print.captionEdition.includes('URL says56th'));
  assert.equal(print.stockQuantityVerified, false);
  assert.match(guide, /No official Thomas Guide SVG/u);
  assert.deepEqual(readdirSync(new URL('../docs/research/thomas-guide/', import.meta.url)), ['source-register.json']);
});

test('selected Terraink identities are documentary metadata, never a tested export or full license clearance', () => {
  const source = register.terrainkSourceReview;
  assert.equal(source.repository, 'yousifamanuel/terraink');
  assert.match(source.commit, /^[a-f0-9]{40}$/u);
  assert.match(source.rootTree, /^[a-f0-9]{40}$/u);
  assert.ok(guide.includes('/blob/' + source.commit + '/README.md'));
  assert.deepEqual(source.files.map(row => row.path), ['README.md', 'LICENSE', 'TRADEMARK.md']);
  for (const file of source.files) {
    assert.match(file.gitBlobSha1, /^[a-f0-9]{40}$/u);
    assert.match(file.sha256, /^[a-f0-9]{64}$/u);
    assert.ok(Number.isSafeInteger(file.bytes) && file.bytes > 0);
  }
  for (const key of ['executed', 'svgExportTested', 'allDependenciesReviewed']) assert.equal(source[key], false);
  assert.match(source.externalInstructionsNotFollowed, /No upstream PR, branch change/u);
});

test('supporting license excerpts and encyclopedia counts never imply a complete payload or reuse grant', () => {
  uniqueIds(register.supportingSources);
  const restrictions = register.supportingSources.find(row => row.id === 'TG-DE-RESTRICTIONS-EXCERPT');
  assert.match(restrictions.finding, /not the complete authenticated license/u);
  assert.match(restrictions.externalActionsNotTaken, /no purchase/u);
  assert.equal(register.otherEncyclopediaDiscovery.queries.length, 4);
  for (const row of register.otherEncyclopediaDiscovery.queries) {
    assert.ok(row.rowsReturned <= row.numFound);
    assert.ok(row.examples.length <= row.rowsReturned);
    assert.equal(new URL(row.url).origin, 'https://archive.org');
    assert.equal(new URL(row.url).searchParams.get('q'), row.query);
  }
  assert.equal(register.otherEncyclopediaDiscovery.payloadsDownloaded, 0);
  assert.equal(register.otherEncyclopediaDiscovery.complete, false);
});

test('unfinished acceptance and public offline-corpus exclusions remain explicit', () => {
  assert.equal(register.acceptance.targetIdentityResolved, true);
  for (const [key, value] of Object.entries(register.acceptance)) {
    if (key !== 'targetIdentityResolved') assert.equal(value, false, key);
  }
  assert.ok(PUBLIC_CORPUS_EXCLUDED_ASSETS.includes('docs/research/thomas-guide/source-register.json'));
  assert.ok(PUBLIC_CORPUS_EXCLUDED_SOURCES.includes('docs/thomas-guide-street-atlas-review.md'));
  assert.equal(new Set(PUBLIC_CORPUS_EXCLUDED_ASSETS).size, PUBLIC_CORPUS_EXCLUDED_ASSETS.length);
  assert.equal(new Set(PUBLIC_CORPUS_EXCLUDED_SOURCES).size, PUBLIC_CORPUS_EXCLUDED_SOURCES.length);
});
