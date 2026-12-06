import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { parseExpressionAt } from 'acorn';
import { ACME_SOURCE, ACME_TOOL_REVIEW, inspectAcmeReview, readInertAcmeValue, verifyAcmeSource } from '../tools/utility-restoration/acme-review.mjs';

const root = new URL('../', import.meta.url), read = path => readFileSync(new URL(path, root));
const expression = text => parseExpressionAt(text, 0, { ecmaVersion: 'latest' });
const report = inspectAcmeReview();

test('ACME source and all six contiguous module regions are byte-pinned, not executed or silently repaired', () => {
  const bytes = read(ACME_SOURCE.file); verifyAcmeSource(bytes);
  assert.equal(bytes.length, 498003); assert.equal(createHash('sha256').update(bytes).digest('hex'), ACME_SOURCE.sha256);
  for (const invalid of [bytes.subarray(1), Buffer.concat([bytes, Buffer.from('\n')]), bytes.toString('utf8'), null]) assert.throws(() => verifyAcmeSource(invalid), /source length\/SHA-256/u);
  const changed = Buffer.from(bytes); changed[changed.length - 1] ^= 1; assert.throws(() => verifyAcmeSource(changed), /source length\/SHA-256/u);
  assert.equal(report.inlineModule.statements, 107); assert.equal(report.inlineModule.codeUnits, 357241); assert.equal(report.inlineModule.bytes, 357262);
  let end = 0, sum = 0;
  for (const region of report.inlineModule.regions) { assert.equal(region.start, end); end = region.end; sum += region.bytes; assert.match(region.sha256, /^[\da-f]{64}$/u); }
  assert.equal(end, report.inlineModule.codeUnits); assert.equal(sum, report.inlineModule.bytes);
});

test('every advertised row is mapped to its real dispatch or explicit manual-only state, never 23 implemented apps', () => {
  assert.deepEqual(report.coverage, { advertisedRows: 23, interactiveRoutes: 17, manualOnlyRows: 6, authoredRegistryAndRoutesReviewed: true, fullDependencySemanticAudit: false });
  assert.equal(new Set(report.tools.map(row => row.id)).size, 23);
  assert.deepEqual(report.tools.filter(row => !row.component).map(row => row.id), ['ablog', 'bigint', 'hgrep', 'leakfinder', 'mudecode', 'thumbnail_index']);
  assert.deepEqual(report.tools.filter(row => row.component).map(row => row.binding), ['$b', 'Wb', 'Fb', 'Ib', 'Pb', 'ep', 'tp', 'lp', 'ap', 'np', 'sp', 'ip', 'cp', 'rp', 'up', 'op', 'dp']);
  for (const row of report.tools) { assert.ok(row.finding.length > 30, row.id); assert.ok(row.next.length > 30, row.id); }
  assert.ok(Object.isFrozen(ACME_TOOL_REVIEW)); assert.ok(ACME_TOOL_REVIEW.every(Object.isFrozen));
  report.tools[0].id = 'modified-report'; assert.equal(ACME_TOOL_REVIEW[0].id, 'phoon'); report.tools[0].id = 'phoon';
});

test('literal-only registry reader handles Unicode, constant templates and null-prototype objects without JavaScript evaluation', () => {
  const data = readInertAcmeValue(expression('({id:"synthetic", name:`café / مرحبا`, children:[1,true,null,{ok:"yes"}]})'));
  assert.equal(Object.getPrototypeOf(data), null); assert.equal(data.name, 'café / مرحبا'); assert.equal(data.children[3].ok, 'yes');
  assert.equal(Object.getPrototypeOf(data.children[3]), null); assert.deepEqual(data.children.slice(0, 3), [1, true, null]);
  assert.equal(globalThis.acmeReviewExecuted, undefined);
});

test('executable/interpolated/computed/spread/getter/prototype/duplicate/deep registry expressions fail closed', () => {
  for (const text of [
    '(globalThis.acmeReviewExecuted=1)', '(()=>{globalThis.acmeReviewExecuted=1;return []})()',
    '({get id(){globalThis.acmeReviewExecuted=1;return "x"}})', '({id(){return "x"}})', '({["id"]:"x"})',
    '({...{id:"x"}})', '[...[]]', '[,1]', '({id:"a",id:"b"})', '({__proto__:{bad:true}})', '({constructor:"bad"})',
    '({prototype:"bad"})', '`hello ${globalThis.acmeReviewExecuted=1}`', '/abc/', '123n', 'Infinity', 'void 0',
    '['.repeat(26) + '0' + ']'.repeat(26),
  ]) assert.throws(() => readInertAcmeValue(expression(text)), /ACME registry/u, text);
  assert.equal(globalThis.acmeReviewExecuted, undefined); assert.equal({}.bad, undefined);
});

test('external fonts/beacon and library/version leads remain unexecuted/unverified, not licensed runtime acceptance', () => {
  assert.equal(report.external.length, 4); assert.equal(report.external.filter(row => row.rel === 'preconnect').length, 2);
  assert.ok(report.external.some(row => row.tag === 'script' && row.url.startsWith('https://static.cloudflareinsights.com/beacon.min.js/')));
  assert.ok(report.external.some(row => row.rel === 'stylesheet' && row.url.startsWith('https://fonts.googleapis.com/css2?')));
  assert.equal(report.styles.length, 2); assert.equal(report.styles[0].bytes, 40156);
  assert.equal(report.dependencyLeads.length, 3); assert.match(report.dependencyLeads[0].embeddedVersionLabel, /19\.2\.6/u);
  for (const lead of report.dependencyLeads) { assert.equal(lead.upstreamByteEqualityVerified, false); assert.equal(lead.completeNoticesVerified, false); }
  for (const [key, value] of Object.entries(report.acceptance)) assert.equal(value, key === 'staticReviewOnly', key);
  assert.ok(report.remainingGates.some(text => text.includes('actual Chromium')));
});

test('AST effects and authored findings distinguish fabricated services/Base64 security from real operations and unsafe markup', () => {
  const effects = name => report.authoredEffects.find(row => row.binding === name), tool = id => report.tools.find(row => row.id === id);
  assert.equal(effects('rp').dangerousMarkupSinks, 1); assert.equal(effects('up').dangerousMarkupSinks, 1);
  assert.equal(report.authoredEffects.reduce((n, row) => n + row.dangerousMarkupSinks, 0), 2);
  assert.equal(effects('rp').calls.filter(name => name === 'btoa').length, 2);
  assert.ok(effects('Fb').calls.includes('localStorage.setItem')); assert.ok(effects('vp').calls.includes('sessionStorage.getItem'));
  assert.ok(effects('lp').calls.includes('RegExp')); assert.ok(effects('ip').calls.includes('cancelAnimationFrame'));
  assert.equal(effects('op').calls.includes('fetch'), false); assert.ok(effects('op').calls.includes('window.setInterval'));
  assert.equal(tool('http_servers').disposition, 'fabricated-network-suboperation'); assert.equal(tool('securepage').disposition, 'unsafe-security-claim');
  assert.equal(tool('timedate').disposition, 'fabricated-suboperation'); assert.match(tool('postscript_hacks').finding, /SVG, not PostScript/u);
  assert.match(tool('text_manipulators').finding, /not binary bytes/u); assert.equal(tool('hgrep').disposition, 'manual-only');
});

test('independent inert-data palindrome comparison disproves the supplied executable-perfect-palindrome claim without compiling C', () => {
  assert.deepEqual(report.independentDataControl, { palindromicSampleCodeUnits: 112, firstMismatchIndex: 3, compiledOrExecuted: false });
  assert.match(report.tools.find(row => row.id === 'c_otto_c').finding, /no C compiler or execution/u);
  const source = read('tools/utility-restoration/acme-review.mjs').toString('utf8');
  assert.doesNotMatch(source, /(?:new\s+Function|\beval\s*\(|\bimport\s*\(|runScripts\s*:|resources\s*:)/u);
});

test('static CLI is deterministic under independent timezones and refuses executable modes or alternative source arguments', () => {
  let first;
  for (const TZ of ['UTC', 'Pacific/Honolulu', 'Europe/Berlin']) {
    const result = spawnSync(process.execPath, ['tools/utility-restoration/acme-review.mjs'], { cwd: root, env: { ...process.env, TZ }, encoding: 'utf8', timeout: 20000 });
    assert.equal(result.status, 0, result.stderr); assert.equal(result.error, undefined); assert.equal(JSON.parse(result.stdout).tools.length, 23);
    if (first) assert.equal(result.stdout, first); first = result.stdout;
  }
  for (const arg of ['--execute', '--repair', 'apps/acme_suite_quine.html']) {
    const result = spawnSync(process.execPath, ['tools/utility-restoration/acme-review.mjs', arg], { cwd: root, encoding: 'utf8', timeout: 20000 });
    assert.notEqual(result.status, 0); assert.match(result.stderr, /takes no arguments/u); assert.equal(result.stdout, '');
  }
});
