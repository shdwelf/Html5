import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { parse } from 'acorn';
import { createDiceBallCore } from '../tools/utility-restoration/dice-ball-core.mjs';
import { createDiceBuild, diceScript, DICE_SOURCE, DICE_ALTERNATE, DICE_THREE, loadDiceDependency, readDiceSource } from '../tools/utility-restoration/dice-ball.mjs';
import { hash, ROOT } from '../tools/utility-restoration/common.mjs';
const answers = readDiceSource().answers;
const make = (options = {}) => createDiceBallCore({ answers, now: () => 0, random: () => 0, ...options });
const ALL = [4, 6, 8, 10, 12, 20, 100];

// Independent RFC4180-style reader, not the application's serializer.
function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
    else if (!quoted && c === ',') { row.push(cell); cell = ''; }
    else if (!quoted && c === '\r' && text[i + 1] === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
    else cell += c;
  }
  assert.equal(quoted, false); assert.equal(cell, ''); assert.deepEqual(row, []); return rows;
}

test('complete 3D/CSS utility and distinct canvas variant remain hash-pinned without original edits', () => {
  for (const pin of [DICE_SOURCE, DICE_ALTERNATE]) {
    const bytes = readFileSync(join(ROOT, pin.file));
    assert.equal(bytes.length, pin.bytes); assert.equal(hash(bytes), pin.sha256);
  }
  const selected = readDiceSource(), alternate = readDiceSource(DICE_ALTERNATE);
  assert.deepEqual(selected.answers, alternate.answers);
  assert.equal(answers.standard.length, 18); assert.equal(answers.hacker.length, 9);
  assert.deepEqual([...selected.document.querySelector('#dice-type').options].map(n => Number(n.value)), ALL);
  const script = diceScript(selected);
  for (const feature of ['TetrahedronGeometry', 'BoxGeometry', 'OctahedronGeometry', 'CylinderGeometry', 'DodecahedronGeometry', 'IcosahedronGeometry', 'SphereGeometry', 'initFallback3D', 'animateCube', 'idleRotate']) assert.ok(script.includes(feature), feature);
  assert.throws(() => readDiceSource({ ...DICE_SOURCE, sha256: '0'.repeat(64) }), /mismatch/u);
});

test('compatible Three r128 has pinned original bytes, npm integrity and complete MIT notice, without replacing shared modern Three', () => {
  const { code, license } = loadDiceDependency();
  assert.equal(Buffer.byteLength(code), 603445); assert.equal(hash(code), DICE_THREE.sha256);
  assert.equal(hash(license), DICE_THREE.licenseSha256); assert.match(license, /Copyright © 2010-2021 three.js authors/u);
  assert.match(license, /THE SOFTWARE IS PROVIDED "AS IS"/u);
  assert.throws(() => loadDiceDependency({ ...DICE_THREE, sha256: '0'.repeat(64) }), /mismatch/u);
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.devDependencies.three, '0.170.0'); assert.equal(pkg.devDependencies['three-r128'], 'npm:three@0.128.0');
});

test('all seven dice agree with independently enumerated face counts, frequencies and expected values', () => {
  for (const n of ALL) {
    const core = make();
    const faces = Array.from({ length: n }, (_, i) => i + 1), odds = core.odds(n);
    assert.equal(odds.numerator, 1); assert.equal(odds.denominator, faces.length);
    assert.equal(odds.percent, 100 / faces.length);
    assert.equal(odds.expected, faces.reduce((a, b) => a + b, 0) / faces.length);
    for (let index = 0; index < n; index++) {
      const selected = make({ random: () => (index + 0.5) / n });
      const pending = selected.beginRoll(String(n));
      assert.equal(pending.result, faces[index]); assert.equal(selected.snapshot().count, 0);
      assert.equal(selected.finishRoll(pending.token).result, faces[index]);
    }
  }
});

test('random endpoints cover first/last faces; invalid random/clock sources cannot fabricate outcomes', () => {
  for (const n of ALL) {
    assert.equal(make({ random: () => 0 }).beginRoll(n).result, 1);
    assert.equal(make({ random: () => 1 - Number.EPSILON }).beginRoll(n).result, n);
  }
  for (const random of [() => NaN, () => -0.1, () => 1, () => Infinity, () => '0.5']) {
    const core = make({ random }); assert.throws(() => core.beginRoll(6), /Random source/u);
    assert.throws(() => core.beginBall(), /Random source/u); assert.equal(core.snapshot().pendingRoll, null); assert.equal(core.snapshot().history.length, 0);
  }
  for (const time of [NaN, Infinity, -1, 1.5, 8640000000000001]) {
    const core = make({ now: () => time }); assert.throws(() => core.beginRoll(6), /Clock/u); assert.equal(core.snapshot().pendingRoll, null);
  }
});

test('unsupported dice/modes/pools are refused without parseInt truncation or partial state changes', () => {
  const core = make(), before = core.snapshot();
  for (const n of ['', '06', '6junk', '6.0', ' 6', 3, 0, NaN, Infinity, {}, null]) assert.throws(() => core.beginRoll(n));
  for (const mode of ['other', '', '__proto__', null]) assert.throws(() => core.setMode(mode));
  assert.deepEqual(core.snapshot(), before);
  for (const invalid of [null, {}, { standard: [], hacker: ['x'] }, { standard: ['x'], hacker: [1] }]) assert.throws(() => make({ answers: invalid }), /pool/u);
});

test('pending rolls cannot double-submit or replay; mixed-die statistics are exact and explicitly separate from history', () => {
  let u = 0;
  const core = make({ random: () => u });
  const one = core.beginRoll(4); assert.equal(core.beginRoll(100), null);
  assert.equal(core.finishRoll({ token: one.token }), null); assert.equal(core.finishRoll(one.token + 1), null);
  core.finishRoll(one.token); assert.equal(core.finishRoll(one.token), null);
  u = 1 - Number.EPSILON; const two = core.beginRoll(20); core.finishRoll(two.token);
  assert.equal(core.snapshot().count, 2); assert.equal(core.snapshot().sum, 21); assert.equal(core.snapshot().average, 10.5);
  assert.deepEqual(core.snapshot().history.map(x => x.diceType), ['D20', 'D4']);
});

test('reset/stop generation boundaries reject an old completion without losing a newer pending operation', () => {
  const core = make(), old = core.beginRoll(6); core.resetStats();
  const next = core.beginRoll(8); assert.notEqual(next.token, old.token);
  assert.equal(core.finishRoll(old.token), null); assert.equal(core.snapshot().pendingRoll.token, next.token);
  core.finishRoll(next.token); assert.equal(core.snapshot().count, 1);
  const stopped = core.beginRoll(20); core.cancelAll(); assert.equal(core.finishRoll(stopped.token), null);
  assert.equal(core.snapshot().count, 1);
});

test('custom answers and both supplied oracle pools remain distinct, bounded and inert text', () => {
  const core = make(); core.addCustom('<img src=x onerror=alert(1)>,=2+3,one,one');
  assert.equal(core.pool().length, 21); assert.deepEqual(core.snapshot().custom, ['<img src=x onerror=alert(1)>', '=2+3', 'one']);
  core.setMode('hacker'); assert.equal(core.pool().length, 9); core.addCustom('separate');
  assert.deepEqual(core.snapshot().custom, ['separate']); core.setMode('standard');
  assert.deepEqual(core.snapshot().custom, ['<img src=x onerror=alert(1)>', '=2+3', 'one']);
  assert.equal(globalThis.pwned, undefined);
});

test('invalid custom batches are all-or-nothing; duplicate and removal rules cannot mutate another pool accidentally', () => {
  const core = make(); core.addCustom('valid');
  for (const value of ['', ', ,', 'x'.repeat(4097), 'short,' + 'x'.repeat(161), 'a\u0000b', Array.from({ length: 33 }, (_, i) => 'row' + i).join(',')]) {
    assert.throws(() => core.addCustom(value)); assert.deepEqual(core.snapshot().custom, ['valid']);
  }
  for (const index of [-1, 0.5, 99, '0']) assert.throws(() => core.removeCustom('standard', index));
  core.removeCustom('standard', 0); assert.deepEqual(core.snapshot().custom, []);
  core.addCustom(Array.from({ length: 32 }, (_, i) => 'row' + i).join(',')); assert.equal(core.snapshot().custom.length, 32);
  core.clearCustom(); assert.deepEqual(core.snapshot().custom, []);
});

test('oracle mode/custom mutations invalidate pending answers; old tokens cannot append history or settle a new answer', () => {
  const core = make(); let pending = core.beginBall(); assert.equal(core.beginBall(), null);
  core.setMode('hacker'); assert.equal(core.finishBall(pending.token), null);
  pending = core.beginBall(); core.addCustom('fixture'); assert.equal(core.finishBall(pending.token), null);
  pending = core.beginBall(); core.clearCustom(); assert.equal(core.finishBall(pending.token), null);
  core.addCustom('again'); pending = core.beginBall(); core.removeCustom('hacker', 0); assert.equal(core.finishBall(pending.token), null);
  const current = core.beginBall(); assert.equal(core.finishBall(pending.token), null); assert.equal(core.finishBall(current.token).mode, 'hacker');
  assert.equal(core.snapshot().history.length, 1);
});

test('Clear History cancels BOTH pending operations while retaining completed dice statistics; reset retains completed history', () => {
  const core = make(), done = core.beginRoll(6); core.finishRoll(done.token);
  const die = core.beginRoll(4), ball = core.beginBall(); core.clearHistory();
  assert.equal(core.finishRoll(die.token), null); assert.equal(core.finishBall(ball.token), null);
  assert.equal(core.snapshot().history.length, 0); assert.equal(core.snapshot().count, 1);
  const next = core.beginRoll(8); core.finishRoll(next.token); core.resetStats();
  assert.equal(core.snapshot().count, 0); assert.equal(core.snapshot().lastRoll, null); assert.equal(core.snapshot().history.length, 1);
});

test('history is newest-first/100-bounded and exposed snapshots/pools never grant mutation of internal state', () => {
  let time = 0; const core = make({ now: () => time++ });
  for (let i = 0; i < 105; i++) { const p = core.beginRoll(6); core.finishRoll(p.token); }
  const copy = core.snapshot(); assert.equal(copy.history.length, 100); assert.equal(copy.count, 105);
  assert.equal(copy.history[0].timestamp, '1970-01-01T00:00:00.104Z'); assert.equal(copy.history[99].timestamp, '1970-01-01T00:00:00.005Z');
  copy.history[0].result = 999; copy.history.length = 0; core.pool().length = 0;
  assert.equal(core.snapshot().history[0].result, 1); assert.equal(core.pool().length, 18);
});

test('CSV independently round-trips quotes, commas and newlines and neutralizes dangerous spreadsheet prefixes', () => {
  const value = 'quoted,"line"\nnext', core = make({ answers: { standard: [value], hacker: ['=2+3'] } });
  const p = core.beginBall(); core.finishBall(p.token);
  let rows = parseCsv(core.csv()); assert.equal(rows.length, 2); assert.equal(rows[1].length, 5); assert.equal(rows[1][4], value);
  core.setMode('hacker'); const formula = core.beginBall(); core.finishBall(formula.token);
  rows = parseCsv(core.csv()); assert.equal(rows[1][4], "'=2+3"); assert.equal(rows[1][0], '1970-01-01T00:00:00.000Z');
  for (const prefix of ['=', '+', '-', '@', ' \t=', '\tplain', '\rplain', '\nplain', '\uFEFF@']) {
    assert.ok(parseCsv(core.csvCell(prefix + 'payload') + '\r\n')[0][0].startsWith("'"), JSON.stringify(prefix));
  }
});

test('single-file build is deterministic, retains complete UI/notice and hash-CSP, and has no handlers or remote resource attributes', () => {
  const a = createDiceBuild(), b = createDiceBuild(); assert.deepEqual(a, b);
  const html = a.get('index.html'), document = new JSDOM(html).window.document;
  assert.equal(document.scripts.length, 2); assert.ok(html.length > 650000);
  assert.equal(document.querySelector('script[src],link,iframe,object,embed,form,[onclick],[onchange],[onerror]'), null);
  assert.equal(document.querySelectorAll('.panel').length, 3); assert.equal(document.querySelectorAll('#dice-type option').length, 7);
  const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  assert.match(csp, /connect-src 'none'/u); assert.doesNotMatch(csp, /unsafe-eval|script-src 'unsafe-inline'/u);
  for (const script of document.scripts) assert.ok(csp.includes("'sha256-" + createHash('sha256').update(script.textContent).digest('base64') + "'"));
  parse(document.scripts[1].textContent, { ecmaVersion: 'latest', sourceType: 'module' });
  assert.ok(document.querySelector('.dice-review pre').textContent.includes('The MIT License'));
  assert.ok(document.querySelector('.dice-review').textContent.includes('no verified physics'));
  const receipt = JSON.parse(a.get('provenance.json'));
  assert.equal(receipt.outputs['index.html'].sha256, hash(html)); assert.equal(receipt.originalAnswerPoolsEqual, true);
  assert.deepEqual(receipt.localization.locales, ['en', 'de', 'es']); assert.equal(receipt.localization.keys, 96);
  assert.equal(receipt.localization.networkRequired, false); assert.equal(receipt.localization.payloadTranslation, false);
  assert.deepEqual([...document.querySelectorAll('#dice-language option')].map(n => n.value), ['en', 'de', 'es']);
  assert.ok(Object.hasOwn(receipt.authoredInputs, 'i18n.mjs')); assert.ok(Object.hasOwn(receipt.authoredInputs, 'dice-ball-locales.mjs'));
  assert.equal(document.querySelector('#custom-input').dir, 'auto');
  for (const flag of ['publicCatalogAdded', 'redistributionRightsVerified', 'independentSecurityAudit', 'nativeAcceptance']) assert.equal(receipt.acceptance[flag], false, flag);
});

test('core errors expose stable translation keys/values without changing English diagnostics, RNG or export schemas', () => {
  const core = make();
  for (const [action, code, message, values] of [
    [() => core.sides('junk'), 'error.die', 'Choose a supported die', {}],
    [() => core.setMode('other'), 'error.mode', 'Unknown oracle mode', {}],
    [() => core.addCustom('x'.repeat(4097)), 'error.inputLimit', 'At most 4096 input characters', { limit: 4096 }],
    [() => core.addCustom('x'.repeat(161)), 'error.answerLimit', 'Use nonempty answers of at most 160 characters; no control bytes', { limit: 160 }],
    [() => core.addCustom(Array.from({ length: 33 }, (_, i) => 'a' + i).join(',')), 'error.customLimit', 'At most 32 custom answers per mode; nothing added', { limit: 32 }],
  ]) assert.throws(action, error => { assert.equal(error.code, code); assert.equal(error.message, message); assert.deepEqual(error.values, values); assert.ok(Object.isFrozen(error.values)); return true; });
  const pending = core.beginRoll(6); assert.equal(pending.result, 1); core.finishRoll(pending.token);
  assert.equal(parseCsv(core.csv())[0][0], 'Time (UTC; request time)'); assert.equal(parseCsv(core.csv())[1][1], 'Dice');
});

test('CLI is ignored-output only, deterministic across timezones, and rejects unrelated options/utility paths', () => {
  const cli = join(ROOT, 'tools/utility-restoration/build-local.mjs');
  const result = JSON.parse(execFileSync(process.execPath, [cli, 'dice-ball'], { cwd: ROOT, encoding: 'utf8' }));
  assert.equal(result.publicCatalogAdded, false); assert.equal(result.directory, join(ROOT, '.cache/utility-restoration/dice-ball'));
  for (const TZ of ['UTC', 'Pacific/Honolulu', 'Europe/Berlin']) execFileSync(process.execPath, [cli, 'dice-ball', '--check'], { cwd: ROOT, env: { ...process.env, TZ } });
  for (const args of [['../public'], ['dice-ball', '--out', 'public'], ['dice-ball', '--fetch'], ['__proto__']]) assert.notEqual(spawnSync(process.execPath, [cli, ...args], { cwd: ROOT }).status, 0);
  assert.equal(spawnSync('git', ['check-ignore', result.directory + '/index.html'], { cwd: ROOT }).status, 0);
});

test('local writer refuses stale and linked output bytes without following the link', () => {
  const cli = join(ROOT, 'tools/utility-restoration/build-local.mjs'), directory = join(ROOT, '.cache/utility-restoration/dice-ball');
  execFileSync(process.execPath, [cli, 'dice-ball'], { cwd: ROOT });
  const output = join(directory, 'index.html'), original = readFileSync(output), temp = mkdtempSync(join(directory, 'control-'));
  const target = join(temp, 'sentinel'); writeFileSync(target, 'SENTINEL');
  try {
    writeFileSync(output, 'stale'); assert.notEqual(spawnSync(process.execPath, [cli, 'dice-ball', '--check'], { cwd: ROOT }).status, 0);
    rmSync(output); symlinkSync(target, output);
    assert.notEqual(spawnSync(process.execPath, [cli, 'dice-ball'], { cwd: ROOT }).status, 0);
    assert.equal(readFileSync(target, 'utf8'), 'SENTINEL'); assert.equal(lstatSync(output).isSymbolicLink(), true);
  } finally { if (existsSync(output)) rmSync(output); writeFileSync(output, original, { mode: 0o600 }); rmSync(temp, { recursive: true }); }
});
