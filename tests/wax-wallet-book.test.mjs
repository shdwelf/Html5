import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { unzipSync } from '../vendor/fflate/index.mjs';
import { ACCOUNT, COLUMNS, INPUT_SHA256, auditTransfers, buildWaxWalletAudit, formatWax, legacyRamFee, parseTransfers, waxUnits } from '../tools/audit-wax-wallet.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = 'docs/research/wax-ypfaw-wam/';
const read = (path) => readFileSync(resolve(ROOT, path));
const json = (name) => JSON.parse(read(DIRECTORY + name));
const digest = (bytes, algorithm = 'sha256') => createHash(algorithm).update(bytes).digest('hex');
const csv = read(DIRECTORY + 'ypfaw.wam_transfers.csv').toString('utf8');
const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
const record = (cells) => cells.map(quote).join(',');
const header = record(COLUMNS);
const synthetic = (overrides = {}) => header + '\n' + record(Object.values({
  datetime: '2021-12-09T05:46:47.000', sender: ACCOUNT, receiver: 'wam', amount: '0.00000001', memo: '', ...overrides,
}));
const book = read('greeran-book.html').toString('utf8');

function localLinkExists(href, base = ROOT) {
  const path = decodeURIComponent(href.split('#')[0]);
  if (!path || /^[a-z]+:/iu.test(path)) return;
  const target = resolve(base, path);
  assert.ok(target.startsWith(ROOT), `local link remains inside the repository: ${href}`);
  assert.ok(existsSync(target), `local target exists: ${href}`);
}

test('the Greeran research log preserves the requested source-check sequence', () => {
  const research = read('docs/greeran-book-research-chronology.md').toString('utf8');
  const start = research.indexOf('### 2026-11-17 — ordered source pass (requested sequence)');
  assert.notEqual(start, -1);
  const end = research.indexOf('## Next research and implementation gates', start);
  const ordered = research.slice(start, end);
  const leads = [
    '1. **James Clum', '2. **Google Books', '3. **Lulu',
    '4. **Internet Archive — *Essence of Ninjutsu*',
    '5. **Internet Archive — koto score', '6. **Project Gutenberg',
    '7. **GitHub', '8. **Requested metasearch routes',
  ];
  const positions = leads.map((lead) => ordered.indexOf(lead));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
});

test('Chapter XVI keeps the newly supplied recollections explicitly attributed and unresolved', (t) => {
  const dom = new JSDOM(book);
  t.after(() => dom.window.close());
  const section = dom.window.document.querySelector('#open-questions .memory-source');
  assert.ok(section, 'the added source recollection remains inside the memory-tier chapter');
  const text = section.textContent;
  assert.match(section.parentElement.textContent, /Additional author-supplied recollection/u);
  for (const phrase of [
    'The summer before fall of 2001',
    'island Vista apparently the year before',
    'The avocado groves of the...',
    'CES 2005 sands expo hall las Vegas above',
    'Mrs. Vega my fifth grade teacher or Mrs.dial Janet dial',
    'asked her if she wanted to have six.',
    'Marty the secretary at the front desk',
  ]) assert.ok(text.includes(phrase), `memory wording retained: ${phrase}`);
  assert.ok(text.indexOf('The summer before fall of 2001') < text.indexOf('MD&M WEST'));
  assert.ok(text.indexOf('MD&M WEST') < text.indexOf('Sellers elementary school Mr. Swan'));
  assert.match(section.parentElement.textContent, /not independently verified/u);
  assert.match(section.parentElement.textContent, /No fragment is completed and no ambiguity is resolved/u);
});

test('the original attachment is retained as exactly 283 bytes with its supplied hash', () => {
  const bytes = read(DIRECTORY + 'ypfaw.wam_transfers.csv');
  assert.equal(bytes.length, 283);
  assert.equal(digest(bytes), INPUT_SHA256);
  assert.equal(INPUT_SHA256, '7e6d53caaa4d1411a09e3d630402bb8aec26698bd382758d1118779502f6f824');
  assert.equal(json('source-register.json').sources[0].sha256, INPUT_SHA256);
});

test('the parser retains original row order, clock strings, amounts and memos', () => {
  const rows = parseTransfers(csv);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map(({ row, datetime, amount, memo }) => [row, datetime, amount, memo]), [
    [1, '2021-12-09T05:46:47.000', '0.26810293', 'recover ram funds'],
    [2, '2021-12-09T05:46:46.500', '0.00134726', 'sell ram fee'],
    [3, '2021-12-09T05:46:46.500', '0.26945119', 'sell ram'],
  ]);
  for (const row of rows) assert.ok(!('transactionId' in row) && !row.datetime.endsWith('Z'));
});

test('the excerpt has a 100-base-unit positive delta, not a calculated current balance', () => {
  const result = auditTransfers(csv);
  assert.deepEqual(result.totals, {
    incomingWAX: '0.26945119', outgoingWAX: '0.26945019', netChangeWAX: '0.00000100', netChangeBaseUnits: '100',
  });
  assert.equal(result.ramRecovery.afterFeeWAX, '0.26810393');
  assert.equal(result.ramRecovery.expectedFeeWAX, '0.00134726');
  assert.equal(result.ramRecovery.roundedHalfPercentFeeMatches, true);
  assert.equal(result.uniqueTransactionCount, null, 'the CSV cannot identify transactions');
  assert.ok(!('currentBalance' in result) && !('openingBalance' in result));
  assert.match(result.basis, /not a full-history or current-balance/u);
  assert.match(result.limitations.join(' '), /ownership, consent, profit or loss/u);
});

test('eight-decimal arithmetic stays exact beyond Number.MAX_SAFE_INTEGER and at asset bounds', () => {
  assert.equal(waxUnits('90071992.54740993'), 9007199254740993n);
  assert.equal(formatWax(waxUnits('90071992.54740993')), '90071992.54740993');
  assert.equal(waxUnits('46116860184.27387903'), (1n << 62n) - 1n);
  assert.equal(formatWax(0n), '0.00000000');
  assert.equal(formatWax(-100n), '-0.00000100');
  assert.throws(() => formatWax(100), /integer base units/u);
  for (const value of ['0.00000000', '-0.00000001', '+0.00000001', '1', '1.0', '0.000000001', '01.00000000', '1e-8', 'NaN', 'Infinity', '0,00100000', ' 0.00000001', '46116860184.27387904']) {
    assert.throws(() => waxUnits(value), undefined, value);
  }
});

test('the historical half-percent fee uses ceiling, including exact divisibility', () => {
  assert.equal(legacyRamFee(26945119n), 134726n);
  assert.equal(legacyRamFee(200n), 1n);
  assert.equal(legacyRamFee(201n), 2n);
  for (let gross = 2n; gross < 1000n; gross++) {
    const fee = legacyRamFee(gross);
    assert.ok(fee * 200n >= gross && (fee - 1n) * 200n < gross);
  }
  assert.throws(() => legacyRamFee(1n));
  assert.throws(() => legacyRamFee(26945119));
});

test('quoted commas/quotes, CRLF and BOM are parsed without evaluating memo content', () => {
  const input = '\uFEFF' + synthetic({ memo: 'literal, "quoted" <script>not code</script>' }).replaceAll('\n', '\r\n') + '\r\n';
  assert.equal(parseTransfers(input)[0].memo, 'literal, "quoted" <script>not code</script>');
  assert.equal(parseTransfers(csv.replace(/\n$/u, ''))[2].amount, '0.26945119');
});

test('the bounded parser rejects changed schemas, broken quoting and oversized/control-bearing input', () => {
  const cases = [
    '', csv.replace('Datetime', 'Timestamp'), csv.replace('"Memo"', '"Memo","Extra"'),
    csv.replace('"recover ram funds"', '"recover ram funds'),
    csv.replace('"recover ram funds"', '"recover ram funds"x'),
    csv.replace('"recover ram funds"', 'bad"quote'),
    csv + '\n\n', csv.replaceAll('\n', '\r'), csv + '\0', 'x'.repeat(65537),
    synthetic({ memo: 'x'.repeat(257) }), synthetic({ memo: 'é'.repeat(129) }),
    synthetic({ memo: 'line\nfeed' }),
    header + '\n' + Array(1001).fill(record(['2021-12-09T05:46:47.000', 'a', 'b', '0.00000001', ''])).join('\n'),
  ];
  for (const input of cases) assert.throws(() => parseTransfers(input));
  assert.throws(() => parseTransfers(null));
});

test('calendar fields, timezone-free schema and account fields are validated without timezone conversion', () => {
  for (const datetime of ['2021-02-29T05:46:47.000', '2021-12-09T24:46:47.000', '2021-12-09T05:46:47.000Z', '2021-12-09T05:46:47.00', '2021-12-09T05:46:47.000+01:00']) {
    assert.throws(() => parseTransfers(synthetic({ datetime })), /datetime/u);
  }
  for (const sender of ['YPFAW.WAM', 'ypfaw6.wam', 'ypfaw.wam ', 'ypfaw/wam', 'invalid.']) {
    assert.throws(() => parseTransfers(synthetic({ sender })), /account/u);
  }
  assert.equal(parseTransfers(synthetic({ datetime: '2020-02-29T05:46:47.000' }))[0].datetime, '2020-02-29T05:46:47.000');
});

test('unrelated rows are rejected, self-transfers cancel and changed samples are not certified as the three-leg pattern', () => {
  assert.throws(() => auditTransfers(synthetic({ sender: 'alice', receiver: 'bob' })), /unrelated/u);
  assert.throws(() => auditTransfers(csv, 'INVALID'), /subject account/u);
  const self = auditTransfers(synthetic({ receiver: ACCOUNT }));
  assert.equal(self.totals.netChangeWAX, '0.00000000');
  assert.equal(self.totals.incomingWAX, '0.00000001');
  assert.equal(self.totals.outgoingWAX, '0.00000001');
  assert.equal(self.ramRecovery, null);
  assert.equal(auditTransfers(csv.replace('sell ram fee', 'unclassified fee')).ramRecovery, null);
  assert.equal(auditTransfers(csv.replace('0.00134726', '0.00134725')).ramRecovery.roundedHalfPercentFeeMatches, false);
});

test('the arithmetic receipt and dated evidence manifest reproduce exactly offline', () => {
  assert.deepEqual(buildWaxWalletAudit({ check: true }), json('audit.json'));
  const manifest = json('evidence-manifest.json');
  assert.equal(manifest.account, ACCOUNT);
  assert.equal(manifest.draftReferenceDate, '2026-11-17');
  assert.equal(manifest.acquisitionTimestamp, null);
  assert.ok(!('reviewDate' in manifest));
  assert.match(manifest.clockPolicy, /not authenticated acquisition timestamps/u);
  assert.match(manifest.clockPolicy, /does not establish a provider clock error/u);
  assert.equal(manifest.files.length, 9);
  assert.equal(new Set(manifest.files.map(({ path }) => path)).size, manifest.files.length);
  for (const entry of manifest.files) {
    assert.ok(entry.path.startsWith(DIRECTORY) || entry.path === 'docs/greeran-wax-wallet-source-review.md');
    assert.ok(!entry.path.includes('..') && !entry.path.includes('.cache'));
    const bytes = read(entry.path);
    assert.equal(bytes.length, entry.bytes, entry.path);
    assert.equal(digest(bytes), entry.sha256, entry.path);
  }
});

test('retained historical C++ and MIT notice match their Git blobs; the excerpt is exact', () => {
  const receipt = json('system-source-receipt.json');
  assert.equal(receipt.commit, '5bba8174ed74a5a6c2fbfc8bf350818bbaf0aee9');
  assert.equal(receipt.tree, 'e19ddb184589b6da3d2581c5361411c1b956fff9');
  for (const source of receipt.upstreamFiles) {
    const bytes = read(DIRECTORY + source.retainedPath);
    assert.equal(bytes.length, source.bytes);
    assert.equal(digest(bytes), source.sha256);
    assert.equal(digest(Buffer.concat([Buffer.from(`blob ${bytes.length}\0`), bytes]), 'sha1'), source.gitBlob);
  }
  assert.equal(receipt.upstreamFiles[0].sha256, '8e1b7a2105a55f5540a69c8bf78a9f29ffd02a33c0a02faeeb4be47787436a6b');
  const source = read(DIRECTORY + receipt.upstreamFiles[0].retainedPath).toString('utf8');
  const excerpt = read(DIRECTORY + receipt.retainedExcerpt.path);
  assert.equal(excerpt.toString('utf8'), source.split('\n').slice(110, 159).join('\n') + '\n');
  assert.equal(digest(excerpt), receipt.retainedExcerpt.sha256);
  assert.match(excerpt.toString('utf8'), /require_auth\( account \)/u);
  assert.match(excerpt.toString('utf8'), /\( tokens_out\.amount \+ 199 \) \/ 200/u);
  const license = read(DIRECTORY + 'system-contract-MIT-LICENSE.txt').toString('utf8');
  assert.match(license, /MIT License/u);
  assert.match(license, /Copyright \(c\) 2017-2019 block.one/u);
  assert.match(license, /The above copyright notice and this permission notice/u);
});

test('source levels, unauthenticated acquisition time and unavailable historical lookups remain explicit', () => {
  const register = json('source-register.json'), observations = json('observations.json');
  assert.equal(register.draftReferenceDate, '2026-11-17');
  assert.equal(register.acquisitionTimestamp, null);
  assert.ok(!('reviewDate' in register));
  assert.equal(register.sources.length, 13);
  const ids = new Set(register.sources.map(({ id }) => id));
  assert.equal(ids.size, 13);
  assert.match(register.timestampPolicy, /does not establish a provider clock error/u);
  assert.match(register.timestampPolicy, /No authenticated HTTP acquisition timestamp/u);
  assert.equal(register.sources.find(({ id }) => id === 'W02').inputUrl, 'http://wax.io');
  assert.match(register.sources.find(({ id }) => id === 'W13').status, /fetch failed/u);
  for (const source of register.sources) assert.ok(source.kind && source.limit && source.status);
  assert.equal(observations.explorer.ramSale.subjectAction.data.bytes, '806');
  assert.equal(observations.explorer.ramSale.blockNumber + 1, observations.explorer.recoveryTransfer.blockNumber);
  assert.equal(observations.accountStateSnapshot.reportedHeadBlockNumber, 468771649);
  assert.equal(observations.accountStateSnapshot.coreLiquidBalance, '0.00000100 WAX');
  assert.equal(observations.acquisitionTimestamp, null);
  assert.ok(!('clockAnomaly' in observations));
  assert.match(observations.timestampPolicy, /does not establish a provider clock error/u);
  assert.equal(observations.secondProviderHistoricalLookup.length, 2);
  for (const response of observations.secondProviderHistoricalLookup) assert.equal(response.actionsReturned, false);
  assert.match(observations.historicalLookupLimit, /not treated as proof/u);
  const visit = (value) => {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (key === 'source') assert.ok(ids.has(child), child);
      else visit(child);
    }
  };
  visit(observations);
});

test('Chapter XI preserves original rows, separates the tool shelf, and resolves its new citations/navigation', (t) => {
  const dom = new JSDOM(book); t.after(() => dom.window.close());
  const { document } = dom.window, section = document.getElementById('wax-wallet-file');
  assert.equal(section.closest('.page').id, 'html5-workshop');
  assert.ok(document.querySelector('.book-map a[href="#wax-wallet-file"]'));
  assert.match(section.textContent, /author-supplied attribution/u);
  assert.match(section.textContent, /Net change, not a balance/u);
  assert.match(section.textContent, /806-byte RAM sale/u);
  assert.match(section.textContent, /not an authenticated acquisition clock/u);
  assert.match(section.nextElementSibling.textContent, /separate from the wallet/u);
  assert.equal(section.querySelectorAll('script, iframe, form, input, button, img, audio, video').length, 0);
  const rows = [...section.querySelectorAll('tbody tr')];
  assert.equal(rows.length, 3);
  parseTransfers(csv).forEach((row, index) => {
    assert.equal(rows[index].querySelector('time').getAttribute('datetime'), row.datetime);
    assert.match(rows[index].textContent, new RegExp(row.memo));
    assert.ok(rows[index].textContent.includes(row.amount));
  });
  const ids = new Set();
  for (const cite of section.querySelectorAll('.cite')) {
    const id = cite.getAttribute('href').slice(1); ids.add(id);
    assert.equal(document.querySelectorAll(`[id="${id}"]`).length, 1);
  }
  assert.deepEqual([...ids].sort(), ['src-127', 'src-128', 'src-129', 'src-130', 'src-131']);
  assert.equal(document.querySelector('#wallet-timeline + p + ol').children.length, 3);
  for (const link of section.querySelectorAll('a')) localLinkExists(link.getAttribute('href'));
});

test('bibliography and report expose the same sources and local retained evidence without a blanket URL-verification claim', (t) => {
  const dom = new JSDOM(read('greeran-book-bibliography.html').toString('utf8')); t.after(() => dom.window.close());
  const section = dom.window.document.getElementById('wax-wallet-sources');
  assert.match(section.textContent, /draft reference 17 November 2026/u);
  assert.match(section.textContent, /not an authenticated acquisition timestamp/u);
  assert.doesNotMatch(dom.window.document.querySelector('.note').textContent, /All URLs verified/u);
  for (const link of section.querySelectorAll('a')) localLinkExists(link.getAttribute('href'));
  const reportPath = resolve(ROOT, 'docs/greeran-wax-wallet-source-review.md');
  const report = readFileSync(reportPath, 'utf8');
  assert.match(report, /not proof that this exact revision produced the deployed 2021 WASM/u);
  assert.match(report, /No wallet was connected/u);
  for (const [, target] of report.matchAll(/\]\(([^)]+)\)/gu)) localLinkExists(target, dirname(reportPath));
});

test('the inline edition and real ZIP Webxdc reproduce from source, including all bounded evidence at its linked paths', (t) => {
  execFileSync(process.execPath, ['tools/build_greeran_book.mjs', '--check'], { cwd: ROOT, stdio: 'pipe' });
  const canonical = new JSDOM(book), inlined = new JSDOM(read('greeran-book-inlined.html').toString('utf8'));
  t.after(() => { canonical.window.close(); inlined.window.close(); });
  assert.equal(inlined.window.document.querySelector('#wax-wallet-file').outerHTML, canonical.window.document.querySelector('#wax-wallet-file').outerHTML);
  const researchNotes = 'docs/greeran-book-research-chronology.md';
  assert.equal(canonical.window.document.querySelector(`.book-map a[href="./${researchNotes}"]`)?.textContent.trim(), '↳ Chronological research notes (working log)');
  localLinkExists(`./${researchNotes}`);
  const container = read('greeran-book.xdc');
  assert.equal(container.readUInt32LE(0), 0x04034b50, 'a real ZIP, not name+NUL+content');
  const entries = unzipSync(container);
  assert.match(Buffer.from(entries['manifest.toml']).toString(), /name = "The Greeran Book"/u);
  for (const path of ['index.html', 'greeran-book-inlined.html']) assert.ok(Buffer.from(entries[path]).equals(read('greeran-book-inlined.html')));
  for (const path of ['greeran-book-bibliography.html', 'docs/greeran-book-research-chronology.md', 'icon.png', 'LICENSE', ...json('evidence-manifest.json').files.map((entry) => entry.path), DIRECTORY + 'evidence-manifest.json', 'tools/audit-wax-wallet.mjs']) {
    assert.ok(entries[path] && Buffer.from(entries[path]).equals(read(path)), path);
  }
  assert.equal(Object.keys(entries).some((path) => path.startsWith('/') || path.split('/').includes('..')), false);
  assert.equal(Object.keys(entries).some((path) => path.includes('.cache') || path.includes('gusd-')), false, 'no unrelated personal research or local vault swept into the book');
  assert.match(Buffer.from(entries['PACKAGE-NOTES.txt']).toString(), /not all embedded/u);
});
