import assert from 'node:assert/strict';
import { cpSync, linkSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { parse } from 'acorn';
import { CTF_SOURCE, ROOT, createLocalBuild, decodeLiteralDatabase, extractDatabase, renderStandalone, repairForExtraction, serializeInertData, sha256 } from '../tools/ctf-database/build-local.mjs';

const source = readFileSync(join(ROOT, CTF_SOURCE.file));
const minimal = '{cat:"Web",sub:"XSS",name:"Synthetic",ctf:"Synthetic",year:2026,diff:"Easy",tech:"Inert text",tools:"None",flag:"Not a real flag",sol:""}';
const records = extractDatabase(source);

test('all 439 actual supplied records survive source-specific repairs; original remains immutable', () => {
  assert.equal(source.length, 128737);
  assert.equal(sha256(source), '64dcf23d944b0360af1e787e74fbce627aa7e3e3d5ec0a6608b11e63833c03ee');
  assert.equal(source.toString().match(/^\{cat:/gmu).length, 439, 'independent raw record-header count');
  assert.equal(records.length, 439);
  assert.equal(sha256(JSON.stringify(records)), '6952af5dfefdfc6a2a34026d91499425e76b4c0fcac0e909c73be46cd8e9a540');
  assert.deepEqual([...new Set(records.map(row => row.cat))].sort(), ['A/D', 'Crypto', 'Forensics', 'Misc', 'OSINT', 'Pwn', 'Reverse', 'Web']);
  const babyrust = records.find(row => row.name === 'Babyrust');
  assert.match(babyrust.sol, /state\[j:j\+4\] = \[x0,x1,x2,x3\n\]; break/u);
  assert.match(babyrust.sol, /return state/u);
  assert.doesNotMatch(babyrust.sol, /Government Agriculture Network/u);
  assert.ok(records.some(row => row.name === 'Government Agriculture Network'), 'accidentally spliced records are not dropped');
  assert.equal(records[56].sol, ''); assert.equal(records[59].sol, '');
  assert.equal(sha256(readFileSync(join(ROOT, CTF_SOURCE.file))), CTF_SOURCE.sha256);
});
test('source drift fails closed before any patch or output generation', () => {
  for (const value of [Buffer.from(source.toString().replace('ENOWARS', 'CHANGED')), Buffer.from(source.subarray(1)), Buffer.concat([source, Buffer.from('\n')])]) assert.throws(() => repairForExtraction(value), /mismatch/u);
});
test('data-only decoder rejects executable, computed, inherited, duplicate and oversized input without execution', () => {
  assert.equal(decodeLiteralDatabase('[' + minimal + ']')[0].name, 'Synthetic');
  for (const literal of [
    '[' + minimal.replace('name:"Synthetic"', 'name:(globalThis.__ctfExecuted=true)') + ']',
    '[' + minimal.replace('sol:""', 'sol:`${globalThis.__ctfExecuted=true}`') + ']',
    '[' + minimal.replace('sol:""', 'sol:()=>{globalThis.__ctfExecuted=true}') + ']',
    '[' + minimal.replace('sol:""', 'get sol(){return "bad"}') + ']',
    '[' + minimal.replace('sol:""', '["sol"]:""') + ']',
    '[' + minimal.replace('sol:""', '__proto__:{}') + ']',
    '[' + minimal.replace('sol:""', 'sol:"",sol:"again"') + ']',
    '[' + minimal.replace('sol:""', '...{}') + ']',
    '[,' + minimal + ']', '[...[]]', '[];globalThis.__ctfExecuted=true',
    '[' + minimal.replace('year:2026', 'year:Infinity') + ']',
    '[' + minimal.replace('year:2026', 'year:1e999') + ']',
    '[' + minimal.replace('year:2026', 'year:100') + ']',
    '[' + minimal.replace('name:"Synthetic",', '') + ']',
    '[' + minimal.replace('sol:""', 'sol:' + JSON.stringify('x'.repeat(32769))) + ']',
    ' '.repeat(1024 * 1024 + 1),
  ]) assert.throws(() => decodeLiteralDatabase(literal));
  assert.equal(globalThis.__ctfExecuted, undefined);
});
test('HTML/raw-text terminators and line separators round-trip as inert JSON', () => {
  const dangerous = '</ScRiPt><img src="https://invalid.example/pixel" onerror="alert(1)">&\u2028\u2029<!--';
  const serialized = serializeInertData({ text: dangerous });
  assert.doesNotMatch(serialized, /[<>&\u2028\u2029]/u);
  assert.equal(JSON.parse(serialized).text, dangerous);
  const dom = new JSDOM(renderStandalone([{ ...records[0], name: dangerous, sol: dangerous }]));
  assert.equal(dom.window.document.scripts.length, 2, 'only inert JSON and authored runtime');
  assert.equal(dom.window.document.querySelector('img,iframe,script[src],link'), null);
  assert.equal(JSON.parse(dom.window.document.getElementById('ctf-data').textContent).records[0].sol, dangerous);
});
test('deterministic standalone has hash-restricted authored code, no imported runtime/analytics, and truthful provenance', () => {
  const first = createLocalBuild(), second = createLocalBuild();
  assert.deepEqual(first, second);
  const html = first.get('index.html'), dom = new JSDOM(html);
  const scripts = [...dom.window.document.scripts];
  parse(scripts[1].textContent, { ecmaVersion: 'latest' });
  assert.deepEqual(JSON.parse(scripts[0].textContent).records, records);
  const policy = dom.window.document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  assert.match(policy, /default-src 'none'; script-src 'sha256-/u);
  assert.match(policy, /connect-src 'none'/u);
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval|https?:/u);
  assert.doesNotMatch(scripts[1].textContent, /\.innerHTML|\b(?:eval|Function|fetch|WebSocket)\s*\(|localStorage|sessionStorage|document\.cookie/u);
  assert.equal(dom.window.document.querySelector('[onclick],iframe,script[src],img'), null);
  const receipt = JSON.parse(first.get('provenance.json'));
  assert.equal(receipt.dataset.records, 439);
  assert.equal(receipt.output.sha256, sha256(html));
  assert.equal(receipt.acceptance.publicCatalogAdded, false);
  assert.equal(receipt.acceptance.redistributionRightsVerified, false);
  assert.equal(receipt.acceptance.android, false);
});
test('CLI rejects arbitrary input/output/publication options', () => {
  for (const args of [['--out', 'public/apps/ctf-database'], ['--input', CTF_SOURCE.file], ['--check', '--check']]) {
    const result = spawnSync(process.execPath, ['tools/ctf-database/build-local.mjs', ...args], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /fixed ignored local output only/u);
  }
});
test('real CLI refuses linked output files/directories and check mode detects stale local bytes', () => {
  mkdirSync(join(ROOT, '.cache'), { recursive: true });
  const fixture = mkdtempSync(join(ROOT, '.cache/ctf-boundary-'));
  const run = (...args) => spawnSync(process.execPath, [join(fixture, 'tools/ctf-database/build-local.mjs'), ...args], { cwd: fixture, encoding: 'utf8' });
  try {
    cpSync(join(ROOT, 'tools/ctf-database'), join(fixture, 'tools/ctf-database'), { recursive: true });
    mkdirSync(join(fixture, 'apps')); writeFileSync(join(fixture, CTF_SOURCE.file), source);
    assert.equal(run().status, 0);
    const output = join(fixture, '.cache/ctf-database/index.html');
    assert.equal(statSync(output).mode & 0o777, 0o600);
    assert.equal(run('--check').status, 0);
    writeFileSync(output, 'STALE'); assert.equal(run('--check').status, 1);
    const sentinel = join(fixture, 'must-not-overwrite.txt'); writeFileSync(sentinel, 'UNCHANGED');
    for (const kind of ['symlink', 'dangling', 'hardlink']) {
      unlinkSync(output);
      if (kind === 'hardlink') linkSync(sentinel, output);
      else symlinkSync(kind === 'dangling' ? sentinel + '.missing' : sentinel, output);
      const result = run(); assert.equal(result.status, 1, kind); assert.match(result.stderr, /Unsafe CTF output/u);
      assert.equal(readFileSync(sentinel, 'utf8'), 'UNCHANGED');
    }
    unlinkSync(output);
    const directory = join(fixture, '.cache/ctf-database');
    renameSync(directory, directory + '.saved'); symlinkSync(directory + '.saved', directory);
    assert.match(run().stderr, /Unsafe CTF output directory/u);
    unlinkSync(directory); renameSync(directory + '.saved', directory);
    const cache = join(fixture, '.cache');
    renameSync(cache, cache + '.saved'); symlinkSync(cache + '.saved', cache);
    assert.match(run().stderr, /Unsafe CTF output directory/u);
  } finally { rmSync(fixture, { recursive: true, force: true }); }
});
