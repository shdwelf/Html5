import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { unzipSync } from '../vendor/fflate/index.mjs';
import { CASE_ZIP_LIMITS } from '../js/casefiles-archive.js';
import { RAMROD_CORE, RAMROD_ROOT, RAMROD_RAR_PIN, RAMROD_PRIVATE_LIMITS, RAMROD_DOSBOX_CONF, parseSevenListing, validateRamrodListing, planRamrodGame } from '../tools/document-workshop/ramrod-profile.mjs';
import { regularFile, validatePrivateOutput } from '../tools/document-workshop/build-ramrod-local.mjs';
import { packLocalZip } from '../tools/document-workshop/pack-local-zip.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const parent = path.join(ROOT, '.cache/document-workshop');
mkdirSync(parent, { recursive: true });
const temp = mkdtempSync(path.join(parent, 'ramrod-test-'));
const sha = data => createHash('sha256').update(data).digest('hex');
const row = (name, size = 4, folder = false) => ({ Path: name, Size: String(size), Folder: folder ? '+' : '-', Attributes: folder ? 'D' : 'A', Encrypted: '-', 'Split Before': '-', 'Split After': '-', CRC: '12345678' });
function fixture() {
  // ORIGINAL metadata-only model, not a copy of game bytes or archive contents.
  const sizes = { 'MAIN.EXE': 1007839, 'RRR2.DAT': 265609506 };
  return [
    ...RAMROD_CORE.map(name => row(RAMROD_ROOT + name, sizes[name] || 4)),
    ...Array.from({ length: 16 }, (_, i) => row(RAMROD_ROOT + `MUS${i}.DWM`)),
    ...['DOSBOX/DOSBox.exe', 'DOSBOX/SDL.dll', 'DOSBOX/SDL_net.dll', 'DOSBOX/dosbox.tar.gz', 'DOSBOX/stdout.txt', 'dosboxRRR.conf', 'dosboxRRR_single.conf', 'RRR00.PCX', 'RRR01.PCX', 'INSTALL.BAT'].map(name => row(RAMROD_ROOT + name)),
    row('cdfwps/Rodger Ramrod [1997]/host.bat'),
    ...['cdfwps', 'cdfwps/Rodger Ramrod [1997]', RAMROD_ROOT.slice(0, -1), RAMROD_ROOT + 'DOSBOX'].map(name => row(name, 0, true)),
  ];
}
function playerVM(Dos) {
  const elements = Object.fromEntries(['status', 'gate', 'boot', 'consent', 'dosbox', 'reset'].map(id => [id, { checked: false, disabled: id === 'boot', listeners: {}, classList: { add() {} }, addEventListener(type, fn) { this.listeners[type] = fn; } }]));
  const canvas = { focusCalls: 0, focus() { this.focusCalls++; } };
  elements.dosbox.querySelector = () => canvas;
  let reloads = 0;
  const window = { Dos, location: { reload() { reloads++; } } };
  vm.runInNewContext(readFileSync(path.join(ROOT, 'tools/document-workshop/ramrod-player/player.js'), 'utf8'), { window, document: { getElementById: id => elements[id] } });
  return { window, elements, canvas, reloads: () => reloads, click: id => elements[id].listeners.click(), consent() { elements.consent.checked = true; elements.consent.listeners.change(); } };
}
try {
  await test('RAR technical listing preserves empty final fields and refuses malformed/duplicate records', () => {
    const input = fixture().map(r => Object.entries({ ...r, 'Volume Index': '' }).map(([k,v]) => `${k} = ${v}`).join('\n')).join('\n\n') + '\n\n';
    const parsed = parseSevenListing(input);
    assert.equal(parsed.length, 38);
    assert.equal(parsed.at(-1)['Volume Index'], '');
    assert.deepEqual(planRamrodGame(parsed).summary, validateRamrodListing(fixture()));
    assert.throws(() => parseSevenListing(input.replace('Size = 4', 'Size = 4\nSize = 4')), /Duplicate/);
    assert.throws(() => parseSevenListing(input + '\nnot a record'), /Malformed/);
    assert.throws(() => parseSevenListing('banner\n' + input), /Missing/);
    assert.throws(() => parseSevenListing('x'.repeat(128 * 1024 + 1)), /bound/);
  });
  await test('private profile selects only 23 DOS/music files, never Windows wrappers, DLLs or old screenshots', () => {
    const plan = planRamrodGame(fixture());
    assert.equal(plan.files.length, 23);
    for (const name of RAMROD_CORE) assert.ok(plan.files.some(row => row.name === name));
    assert.ok(plan.files.every(row => RAMROD_CORE.includes(row.name) || row.name.endsWith('.DWM')));
    assert.ok(plan.files.every(row => !/DOSBOX|\.dll|\.PCX|INSTALL/i.test(row.name)));
    const missing = fixture(); missing[0].Path = RAMROD_ROOT + 'UNKNOWN.TXT';
    assert.throws(() => planRamrodGame(missing), /Missing required/);
    assert.throws(() => planRamrodGame(fixture().slice(1)), /count/);
  });
  await test('private RAR plan refuses traversals, controls, drive names, duplicates and type/encryption/split flags', () => {
    for (const name of ['../bad', '/cdfwps/file', 'cdfwps/../bad', 'cdfwps/a\\bad', 'cdfwps//bad', 'cdfwps/c:bad', 'cdfwps/./x', 'cdfwps/line\nbreak']) {
      assert.throws(() => validateRamrodListing([row(name)]), /Unsafe/);
    }
    const original = row('cdfwps/FILE');
    assert.throws(() => validateRamrodListing([original, row('cdfwps/file')]), /duplicate/);
    for (const [key,value] of [['Encrypted','+'], ['Split Before','+'], ['Split After','+'], ['Attributes','L'], ['Folder','?']]) {
      assert.throws(() => validateRamrodListing([{ ...original, [key]: value }]), /refused/);
    }
    assert.throws(() => validateRamrodListing([{ ...original, Attributes: 'D' }]), /refused/);
  });
  await test('private-only ceilings reject entry/member/expansion overflow without changing CASEFILES limits', () => {
    assert.throws(() => validateRamrodListing(Array.from({ length: 65 }, (_, i) => row(`cdfwps/a${i}`))), /entry bound/);
    assert.throws(() => validateRamrodListing([row('cdfwps/a', RAMROD_PRIVATE_LIMITS.member + 1)]), /member bound/);
    assert.throws(() => validateRamrodListing([row('cdfwps/a', 170 * 1024 ** 2), row('cdfwps/b', 170 * 1024 ** 2)]), /expansion bound/);
    for (const value of ['-1', 'NaN', '1.5', '1e8']) assert.throws(() => validateRamrodListing([{ ...row('cdfwps/a'), Size: value }]), /length/);
    assert.deepEqual(CASE_ZIP_LIMITS, { archive: 16 * 1024 ** 2, expanded: 64 * 1024 ** 2, member: 8 * 1024 ** 2, entries: 256, timeoutMs: 30000 });
  });
  await test('DOS configuration mounts the local RRR directory and its original batch, not host DOSBox', () => {
    assert.match(RAMROD_DOSBOX_CONF, /\[autoexec\]\n@echo off\nmount c \.\nc:\ncd RRR\nRRR\.BAT\n$/);
    assert.match(RAMROD_DOSBOX_CONF, /memsize=16/);
    assert.match(RAMROD_DOSBOX_CONF, /serial1=disabled/);
    assert.doesNotMatch(RAMROD_DOSBOX_CONF, /(?:https?:|DOSBox\.exe|curl|wget|ipx=true)/i);
  });
  await test('streamed ZIP preserves >1 MiB source, empty entries, CRCs, sorted order and fixed bytes', () => {
    const data = Buffer.alloc(2 * 1024 ** 2 + 7); for (let i = 0; i < data.length; i++) data[i] = i % 251;
    const file = path.join(temp, 'original.bin'); writeFileSync(file, data);
    const entries = [{ name: 'z/large.bin', path: file }, { name: 'a.txt', data: '123456789' }, { name: 'empty', data: '' }, { name: 'stored', data: new Uint8Array([1,2,3]), store: true }];
    const a = path.join(temp, 'a.zip'), b = path.join(temp, 'b.zip');
    const receipt = packLocalZip(a, entries); packLocalZip(b, entries.slice().reverse());
    assert.deepEqual(readFileSync(a), readFileSync(b));
    const bytes = readFileSync(a), extracted = unzipSync(bytes);
    assert.deepEqual(Buffer.from(extracted['z/large.bin']), data);
    assert.equal(extracted.empty.length, 0);
    assert.equal(receipt.members.find(row => row.name === 'a.txt').crc32, 'cbf43926');
    assert.equal(receipt.members.find(row => row.name === 'z/large.bin').sha256, sha(data));
    assert.equal(receipt.sha256, sha(bytes));
    assert.deepEqual(Object.keys(extracted), ['a.txt', 'empty', 'stored', 'z/large.bin']);
    const independent = spawnSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert z.read("a.txt")==b"123456789"', a], { encoding: 'utf8' });
    assert.equal(independent.status, 0, independent.stderr);
  });
  await test('ZIP metadata is byte-stable across independent UTC and Berlin timezones', () => {
    const module = new URL('../tools/document-workshop/pack-local-zip.mjs', import.meta.url).href;
    const outputs = ['UTC', 'Europe/Berlin'].map((zone, i) => {
      const file = path.join(temp, 'timezone-' + i + '.zip');
      const result = spawnSync(process.execPath, ['--input-type=module', '-e', `import {packLocalZip} from ${JSON.stringify(module)}; packLocalZip(process.argv[1], [{name:'original.txt',data:'timezone control'}]);`, file], { encoding: 'utf8', env: { ...process.env, TZ: zone } });
      assert.equal(result.status, 0, result.stderr);
      return readFileSync(file);
    });
    assert.deepEqual(outputs[0], outputs[1]);
  });
  await test('ZIP writer refuses unsafe names, duplicate sources, output overwrite, symlink input and byte overflow', () => {
    for (const name of ['/x', '../x', 'a//x', 'a/../x', 'C:x', 'a\\x', 'a\u0000b']) assert.throws(() => packLocalZip(path.join(temp, 'never.zip'), [{ name, data: 'x' }]), /Unsafe/);
    assert.ok(!existsSync(path.join(temp, 'never.zip')));
    assert.throws(() => packLocalZip(path.join(temp, 'never.zip'), [{ name: 'A', data: 'x' }, { name: 'a', data: 'y' }]), /duplicate/);
    assert.throws(() => packLocalZip(path.join(temp, 'never.zip'), [{ name: 'a', data: 'x', path: 'x' }]), /exactly one/);
    assert.throws(() => packLocalZip(path.join(temp, 'a.zip'), [{ name: 'a', data: 'x' }]), /EEXIST/);
    const link = path.join(temp, 'source-link'); symlinkSync(path.join(temp, 'original.bin'), link);
    assert.throws(() => packLocalZip(path.join(temp, 'symlink.zip'), [{ name: 'a', path: link }]), /Nonregular/);
    assert.throws(() => packLocalZip(path.join(temp, 'short.zip'), [{ name: 'a', data: Buffer.alloc(500), store: true }], { maxBytes: 64 }), /bound exceeded/);
  });
  await test('archive identity/output fences refuse bad bytes, paths and direct worker misuse before extraction', () => {
    const file = path.join(temp, 'not-game.rar'); writeFileSync(file, Buffer.alloc(5));
    assert.throws(() => regularFile(file, RAMROD_RAR_PIN.bytes), /pinned byte length/);
    assert.throws(() => regularFile(path.join(temp, 'source-link')), /regular local file/);
    assert.throws(() => validatePrivateOutput(path.join(ROOT, 'public/apps/ramrod')), /cache/);
    const existing = path.join(parent, 'ramrod-existing-' + process.pid);
    mkdirSync(existing);
    try { assert.throws(() => validatePrivateOutput(existing), /already exists/); } finally { rmSync(existing, { recursive: true }); }
    const script = path.join(ROOT, 'tools/document-workshop/build-ramrod-local.mjs');
    const destination = path.join(parent, 'ramrod-refusal-test-output');
    assert.ok(!existsSync(destination));
    for (const argv of [['--private-worker', ROOT], ['--authorized-local-rar', file, '--private-copy', '--output', destination]]) {
      const result = spawnSync(process.execPath, [script, ...argv], { encoding: 'utf8' });
      assert.equal(result.status, 1); assert.match(result.stderr, /REFUSED:/);
      assert.ok(!existsSync(destination));
    }
    truncateSync(file, RAMROD_RAR_PIN.bytes); // Sparse ORIGINAL zeros, not game content.
    const result = spawnSync(process.execPath, [script, '--authorized-local-rar', file, '--private-copy', '--output', destination], { encoding: 'utf8' });
    assert.equal(result.status, 1); assert.match(result.stderr, /SHA-256 mismatch/); assert.ok(!existsSync(destination));
  });
  await test('actual player handler needs explicit consent, uses v8 locally, and starts only once', () => {
    let calls = 0, options;
    const model = playerVM((container, value) => { calls++; options = value; assert.equal(container, model.elements.dosbox); return {}; });
    model.click('boot'); assert.equal(calls, 0);
    model.consent(); assert.equal(model.elements.boot.disabled, false);
    model.click('boot'); model.click('boot'); assert.equal(calls, 1);
    assert.equal(options.url, './roms/ramrod.jsdos'); assert.equal(options.pathPrefix, './js-dos/');
    assert.equal(options.autoStart, true); assert.equal(options.noCloud, true);
    assert.equal(model.elements.gate.hidden, true);
    const hooks = {};
    options.onEvent('ci-ready', { events: () => Object.fromEntries(['onFrameSize', 'onFrame', 'onStdout', 'onMessage', 'onExit'].map(key => [key, fn => { hooks[key] = fn; }])) });
    hooks.onFrameSize(640, 400); hooks.onFrame(); hooks.onStdout('ORIGINAL CONTROL');
    assert.equal(model.window.ramrodDiagnostics.ready, true); assert.equal(model.window.ramrodDiagnostics.frames, 1);
    assert.equal(model.window.ramrodDiagnostics.width, 640); assert.equal(model.canvas.focusCalls, 1);
    assert.match(model.elements.status.textContent, /not full-game acceptance/);
    hooks.onExit(); assert.equal(model.window.ramrodDiagnostics.exited, true);
  });
  await test('player failures are visible, diagnostic logs bounded, and reset reloads without a fake host', () => {
    const missing = playerVM(undefined); missing.consent(); missing.click('boot');
    assert.match(missing.elements.status.textContent, /unavailable/); assert.equal(missing.window.ramrodDiagnostics.ready, false);
    const throwing = playerVM(() => { throw Error('original failure'); }); throwing.consent(); throwing.click('boot');
    assert.deepEqual(Array.from(throwing.window.ramrodDiagnostics.errors), ['original failure']);
    let options, stopped = 0;
    const model = playerVM((_, o) => { options = o; return { stop() { stopped++; } }; }); model.consent(); model.click('boot');
    for (let i = 0; i < 100; i++) options.onEvent('original-event');
    assert.equal(model.window.ramrodDiagnostics.events.length, 64);
    options.onEvent('emu-error', '<bad>'); assert.match(model.elements.status.textContent, /No gameplay acceptance/);
    model.click('reset'); assert.equal(stopped, 1); assert.equal(model.reloads(), 1);
    assert.doesNotMatch(readFileSync(path.join(ROOT, 'tools/document-workshop/ramrod-player/webxdc.js'), 'utf8'), /window\.webxdc\s*=/);
  });
} finally { rmSync(temp, { recursive: true, force: true }); }
