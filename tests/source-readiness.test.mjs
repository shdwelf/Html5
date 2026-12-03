// Static source-accounting controls only. No search engine, archive, GitHub,
// device, provider or virtual machine is contacted by these tests.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const review = JSON.parse(read('docs/research/metasearch-readiness/review.json'));
const phone = JSON.parse(read('tools/mobile-backlog/readiness-sources.json'));
const bibliography = read('docs/source-check-bibliography.md');
const source = read('docs/metasearch-archive-readiness-review.md');

test('the new source supplement accounts for all 49 distinct locators without changing the historical bibliography corpus', () => {
  assert.equal(review.schema, 'metasearch-archive-readiness-review/1');
  assert.equal(review.referenceDate, '2026-11-17');
  assert.equal(review.bibliographicReferences.length, 49);
  const urls = new Set(review.bibliographicReferences.map(row => row.url));
  assert.equal(urls.size, 49);
  assert.equal(new Set(review.bibliographicReferences.map(row => row.id)).size, 49);
  for (const row of review.bibliographicReferences) {
    assert.match(row.id, /^MR-\d{2}$/);
    assert.ok(source.includes(row.url), row.id + ' source locator');
    assert.ok(bibliography.includes(row.url), row.id + ' normalized bibliography locator');
    assert.ok(row.scope.length > 20, row.id + ' explicit evidence scope');
    assert.equal(new URL(row.url).protocol, 'https:', 'no malformed search wrappers promoted as sources');
  }
  // The machine receipts may not silently introduce unindexed source locators.
  for (const text of [JSON.stringify(review), JSON.stringify(phone)]) {
    for (const url of text.match(/https?:\/\/[^\s"\\]+/g) || []) assert.ok(urls.has(url), url);
  }
  const checker = read('tools/check-source-check-bibliography.mjs');
  assert.match(checker, /EXPECTED_UNIQUE_LITERAL_URLS = 118/);
  assert.match(checker, /GODSEYE-NEWS-SOURCE-REVIEW\.md', expectedUrls: 19/);
  assert.match(checker, /metasearch-archive-readiness-review\.md', expectedUrls: 49/);
  assert.match(source, /not the current uncommitted implementations/);
});

test('SearXNG doc identities and local repository baseline blobs retain bounded reading/clock scopes', () => {
  assert.equal(review.searxng.files.length, 3);
  assert.match(review.searxng.commit, /^[a-f0-9]{40}$/);
  assert.match(review.searxng.scope, /not the running public instance/);
  assert.equal(review.repository.reviewedBaselineBlobs.length, 11);
  assert.equal(review.repository.localAuditCommit, '4bf2c44736924535f5f8e71ef0ab452990ca41cb');
  for (const row of [...review.searxng.files, ...review.repository.reviewedBaselineBlobs]) {
    assert.match(row.sha256, /^[a-f0-9]{64}$/);
    assert.ok(Number.isSafeInteger(row.bytes) && row.bytes > 0);
    assert.ok(row.url.includes(row.commit || review.searxng.commit));
    assert.ok(row.scope || row.readingScope);
  }
  assert.match(review.dateCaveat, /No historical-as-of/);
  assert.match(review.repository.scope, /not represented as an immutable\/full audit/);
  assert.equal(review.repository.observedMain, 'be3bb8b62cfa83687e6e5d797be85ef5de32d11d');
});

test('source listings, shared family names and contributed firmware metadata never become variant/restore/VM acceptance', () => {
  assert.equal(phone.requestedModel, 'SM-A037U1');
  assert.equal(phone.officialKernelSource.listingObserved, true);
  assert.equal(phone.officialKernelSource.archiveDownloaded, false);
  assert.equal(phone.officialKernelSource.archiveSHA256Verified, false);
  assert.equal(phone.officialKernelSource.completeVariantDeviceVendorKernelChainVerified, false);
  const stock = phone.stockFirmwareArchiveLead;
  assert.equal(stock.archiveReportedBytes, 4337675874);
  assert.equal(stock.archiveReportedFileCount, 6);
  for (const name of ['payloadDownloaded', 'localPayloadSHA256Computed', 'samsungSignatureVerified', 'zipContentsInspected', 'carrierCscMatchVerified', 'rollbackCompatibilityVerified', 'restorationTested']) assert.equal(stock[name], false, name);
  for (const row of phone.candidateDecisions) assert.equal(row.requestedVariantApproved, false);
  assert.ok(Object.values(phone.technicalResult).every(value => value === false));
  const dsl = review.archiveCrossChecks.dsl;
  assert.equal(dsl.archiveReportedBytes, 1223892992);
  assert.equal(dsl.matchesExistingAcquisitionPin, true);
  for (const name of ['newPayloadDownloaded', 'guestInstalled', 'independentDiskBoot', 'persistenceVerified']) assert.equal(dsl[name], false, name);
  assert.equal(review.archiveCrossChecks.buscadorOsintQuery.authenticatedVmIdentified, false);
  assert.match(source, /Network unlock and FRP support do not meet this gate/);
});
