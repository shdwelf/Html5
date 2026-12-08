import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import {
  ROOT, DIRECTORY, DOCUMENTS, buildArtifacts, checkArtifacts, renderMarkdown, sha256, validatePolicy,
} from '../tools/business-pack/build-banking-addendum.mjs';
import { PUBLIC_CORPUS_EXCLUDED_ASSETS, PUBLIC_CORPUS_EXCLUDED_SOURCES } from '../tools/wikiinajar/public-corpus-policy.mjs';

const read = path => readFileSync(join(ROOT, DIRECTORY, path), 'utf8');
const policy = JSON.parse(read('banking-policy.json'));
const registry = JSON.parse(read('sources.json'));
const clone = value => structuredClone(value);

test('ACH receipt replaces direct CHIPS for every entity, including both distinct nonprofits', () => {
  assert.doesNotThrow(() => validatePolicy(policy, registry));
  assert.deepEqual(policy.entities.map(e => e.id), ['cayman-company', 'us-manufacturing-corporation', 'hosting-llc', 'pcb-association-c6', 'chess-social-club-c7']);
  for (const key of ['direct_chips_participation_required', 'direct_epn_participation_required', 'clearing_house_ownership_required']) {
    const bad = clone(policy); bad.standard[key] = true;
    assert.throws(() => validatePolicy(bad, registry), /Unsupported bank requirement/u, key);
  }
  for (const entity of policy.entities) {
    const bad = clone(policy);
    bad.entities.find(e => e.id === entity.id).direct_chips_participation_required = true;
    assert.throws(() => validatePolicy(bad, registry), /hidden entity-specific exception/u, entity.id);
  }
  const merged = clone(policy); merged.entities.pop();
  assert.throws(() => validatePolicy(merged, registry), /five distinct entities/u);
});

test('authorized indirect ACH access is permitted, but wires, brands and receipt alone prove no other service', () => {
  for (const key of ['wire_instructions_alone_satisfy_ach', 'bank_brand_alone_satisfies_entity_or_product_match', 'ach_origination_inferred_from_receiving_capability']) {
    const bad = clone(policy); bad.standard[key] = true;
    assert.throws(() => validatePolicy(bad, registry), /Unsupported bank requirement/u, key);
  }
  const directOnly = clone(policy); directOnly.standard.documented_indirect_access_allowed = false;
  assert.throws(() => validatePolicy(directOnly, registry), /indirect access/u);
  const oneOperator = clone(policy); oneOperator.standard.permitted_operators = ['EPN'];
  assert.throws(() => validatePolicy(oneOperator, registry), /Both interoperable/u);
  assert.equal(policy.independent_gates.length, 8);
});

test('unassessed banks and incomplete draft pack cannot become false approvals', () => {
  for (const change of [p => { p.qualified_account_count = 1; }, p => { p.bank_assessments.push({ bank: 'synthetic false approval' }); }, p => { p.entities[0].assessment_status = 'approved'; }, p => { p.complete_business_pack = true; }, p => { p.standard.account_opening_or_payer_acceptance_guaranteed = true; }]) {
    const bad = clone(policy); change(bad);
    assert.throws(() => validatePolicy(bad, registry));
  }
});

test('personal retirement stays separate with no customer case data or established rejection cause', () => {
  assert.equal(policy.personal_retirement.separate_from_entity_banking, true);
  for (const key of ['case_data_included', 'bank_rejection_reason_verified', 'entity_accounts_are_personal_pension_workarounds']) {
    const bad = clone(policy); bad.personal_retirement[key] = true;
    assert.throws(() => validatePolicy(bad, registry), /personal retirement separate/u, key);
  }
  const privateData = clone(policy); privateData.personal_retirement.account_number = 'SYNTHETIC-NOT-AN-ACCOUNT';
  assert.throws(() => validatePolicy(privateData, registry), /private customer case data/u);
});

test('six reviewed official source scopes and one failed access attempt stay distinct and untimestamped', () => {
  const sources = validatePolicy(policy, registry);
  assert.equal(policy.source_ids.length, 6);
  assert.equal(policy.access_attempt_source_ids.length, 1);
  assert.equal(sources.get('CALPERS-DD').url, 'https://www.calpers.ca.gov/retirees/retirement-checks/direct-deposit');
  assert.match(sources.get('FED-ROUTING-LOOKUP').review_scope, /no directory content/u);
  const promoted = clone(registry);
  Object.assign(promoted.sources.find(s => s.id === 'FED-ROUTING-LOOKUP'), { status: 'primary-reviewed', chunks_reviewed: [0] });
  assert.throws(() => validatePolicy(policy, promoted), /access failure/u);
  const fabricated = clone(registry);
  fabricated.sources.find(s => s.id === 'CALPERS-DD').independent_retrieval_timestamp = '2026-11-17T00:00:00Z';
  assert.throws(() => validatePolicy(policy, fabricated), /invent an independent retrieval/u);
  const duplicate = clone(registry); duplicate.sources.push(clone(duplicate.sources[0]));
  assert.throws(() => validatePolicy(policy, duplicate), /unique/u);
});

test('drafts explain account checks, NACHA wording, no inferred bank fault and the separate foreign-transfer rule', () => {
  const banking = read(DOCUMENTS[0]);
  for (const marker of ['There is no CHIPS-only exception', 'No Cayman-booked account has been qualified', 'not merely domestic/international wire instructions', 'Outgoing', 'not adopted']) {
    assert.ok(banking.toLowerCase().includes(marker.toLowerCase()), marker);
  }
  const personal = read(DOCUMENTS[1]);
  for (const marker of ['belong to', 'NACHA', 'not state a direct-CHIPS', 'enrollment error may have no ACH return code', 'why any Washington bank was rejected', 'foreign onward-transfer', 'entity as a workaround', 'not sent', 'SSNs']) {
    const haystack = marker === 'SSNs' ? read('README.md') : personal;
    assert.ok(haystack.toLowerCase().includes(marker.toLowerCase()), marker);
  }
  assert.ok(personal.includes('[NOT_VERIFIED]'));
});

test('authored-subset print renderer escapes raw HTML and rejects active/non-HTTPS links', () => {
  const html = renderMarkdown('# <script>alert(1)</script>\n\n[bad](javascript:alert(2))\n\n[good](https://example.test/?x=%22%3E)\n\n<img src=x onerror=alert(3)>\n\n**<b>**\n\n| X | Y |\n| --- | --- |\n| <svg/onload=alert(4)> | `&` |');
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('&lt;img'));
  assert.ok(html.includes('&lt;svg'));
  assert.ok(html.includes('<strong>&lt;b&gt;</strong>'));
  assert.doesNotMatch(html, /<(?:script|img|svg)\b/iu);
  assert.doesNotMatch(html, /href="javascript:/iu);
  assert.equal((html.match(/<a /gu) ?? []).length, 1);
  assert.match(html, /rel="noreferrer noopener"/u);
  assert.throws(() => renderMarkdown('| A | B |\n| --- | --- |\n| only one |'), /column mismatch/u);
  assert.throws(() => renderMarkdown('```\nunclosed'), /Unclosed/u);
});

test('offline print, selected bibliography, ZIP and manifest rebuild deterministically with correct hashes', () => {
  const first = buildArtifacts(), second = buildArtifacts();
  assert.deepEqual([...first.keys()], ['banking-addendum.html', 'banking-sources.json', 'banking-addendum.zip', 'banking-delivery-manifest.json']);
  for (const [name, bytes] of first) assert.deepEqual(bytes, second.get(name), name);
  assert.deepEqual(checkArtifacts(first, join(ROOT, DIRECTORY)), []);
  const manifest = JSON.parse(first.get('banking-delivery-manifest.json'));
  assert.equal(manifest.complete_business_pack, false);
  assert.equal(manifest.bank_account_or_retirement_case_approved, false);
  for (const f of manifest.inputs) {
    const data = readFileSync(join(ROOT, f.path));
    assert.equal(f.sha256, sha256(data), f.path);
    assert.equal(f.bytes, data.length, f.path);
  }
  for (const f of manifest.files) {
    assert.equal(f.sha256, sha256(first.get(f.path)), f.path);
    assert.equal(f.bytes, first.get(f.path).length, f.path);
  }
  const subset = JSON.parse(first.get('banking-sources.json'));
  assert.equal(subset.sources.length, 7);
  assert.equal(subset.sources.filter(s => s.status === 'access-failed').length, 1);
});

test('ZIP members are explicit, portable, checksum-covered blank templates with working local links', () => {
  const files = buildArtifacts();
  const archive = unzipSync(files.get('banking-addendum.zip'));
  const manifest = JSON.parse(files.get('banking-delivery-manifest.json'));
  assert.deepEqual(Object.keys(archive).sort(), manifest.zip_members);
  assert.equal(Object.keys(archive).length, 7);
  assert.ok(Object.keys(archive).every(p => p.startsWith('banking-addendum/') && !p.includes('..') && !p.includes('\\')));
  const text = path => Buffer.from(archive[`banking-addendum/${path}`]).toString('utf8');
  for (const line of text('SHA256SUMS.txt').trim().split('\n')) {
    const [hash, name] = line.split('  ');
    assert.equal(hash, sha256(archive[`banking-addendum/${name}`]), name);
  }
  assert.equal(text('SHA256SUMS.txt').trim().split('\n').length, 6);
  for (const path of DOCUMENTS) assert.equal(text(path), read(path));
  for (const [, target] of text('README.md').matchAll(/\]\(([^)]+)\)/gu)) {
    assert.ok(archive[`banking-addendum/${target}`], target);
  }
});

test('freshness checks fail on missing or modified output without repairing it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'banking-addendum-check-'));
  try {
    const files = buildArtifacts();
    assert.equal(checkArtifacts(files, dir).length, 4);
    for (const [name, bytes] of files) writeFileSync(join(dir, name), bytes);
    writeFileSync(join(dir, 'banking-addendum.html'), 'SYNTHETIC TAMPER');
    assert.deepEqual(checkArtifacts(files, dir), ['banking-addendum.html:stale']);
    assert.equal(readFileSync(join(dir, 'banking-addendum.html'), 'utf8'), 'SYNTHETIC TAMPER');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('all business/banking drafts and companion artifacts stay out of public offline app corpora', () => {
  const walk = dir => readdirSync(join(ROOT, DIRECTORY, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${dir}${e.name}/`) : [`${DIRECTORY}/${dir}${e.name}`]);
  const assets = new Set(PUBLIC_CORPUS_EXCLUDED_ASSETS), markdown = new Set(PUBLIC_CORPUS_EXCLUDED_SOURCES);
  for (const path of walk('')) assert.ok((path.endsWith('.md') ? markdown : assets).has(path), path);
  assert.equal(assets.size, PUBLIC_CORPUS_EXCLUDED_ASSETS.length);
  assert.equal(markdown.size, PUBLIC_CORPUS_EXCLUDED_SOURCES.length);
});

test('printable HTML remains scriptless, form-free and self-contained', () => {
  const html = buildArtifacts().get('banking-addendum.html').toString('utf8');
  assert.doesNotMatch(html, /<(?:script|form|input|iframe|img|link)\b/iu);
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(html.includes('@media print'));
  assert.ok(html.includes('No nonprofit exception'));
  assert.ok(html.includes('0 qualified accounts'));
  assert.ok(html.includes('Not the complete formation pack'));
  assert.ok(html.includes('id="calpers"'));
});
