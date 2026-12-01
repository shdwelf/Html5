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
import { RAMROD_CORE, RAMROD_ROOT, RAMROD_RAR_PIN, RAMROD_PRIVATE_LIMITS, RAMROD_DOSBOX_CONF, RAMROD_DOS_ONLY_CONF, parseSevenListing, validateRamrodListing, planRamrodGame, planRamrodArchive } from '../tools/document-workshop/ramrod-profile.mjs';
import { regularFile, validatePrivateOutput, verifyExtractedPlan, parseBuildArgs } from '../tools/document-workshop/build-ramrod-local.mjs';
import { packLocalZip } from '../tools/document-workshop/pack-local-zip.mjs';
import { controlRow as row, ramrodMetadataFixture as fixture, HOST_WRAPPER } from './fixtures-ramrod.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const parent = path.join(ROOT, '.cache/document-workshop');
mkdirSync(parent, { recursive: true });
const temp = mkdtempSync(path.join(parent, 'ramrod-test-'));
const sha = data => createHash('sha256').update(data).digest('hex');
function playerVM(Dos, fetch = async () => { throw Error('Unexpected inventory request'); }) {
  const elements = Object.fromEntries(['status', 'gate', 'boot', 'consent', 'dosbox', 'reset', 'inventoryButton', 'inventoryStatus', 'inventoryText'].map(id => [id, {
    checked: false, disabled: id === 'boot', textContent: '', listeners: {}, captures: {}, classList: { add() {} },
    addEventListener(type, fn, capture) { this.listeners[type] = fn; this.captures[type] = capture; },
  }]));
  const canvas = { focusCalls: 0, focus() { this.focusCalls++; } };
  elements.dosbox.querySelector = () => canvas;
  let reloads = 0; const timers = [];
  const window = { Dos, location: { reload() { reloads++; } } };
  vm.runInNewContext(readFileSync(path.join(ROOT, 'tools/document-workshop/ramrod-player/player.js'), 'utf8'), {
    window, document: { getElementById: id => elements[id] }, fetch, setTimeout: fn => timers.push(fn),
  });
  return { window, elements, canvas, timers, reloads: () => reloads, click: id => elements[id].listeners.click(), consent() { elements.consent.checked = true; elements.consent.listeners.change(); } };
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
  await test('explicit legacy dos-only profile still selects 23 DOS/music files, never host programs', () => {
    const plan = planRamrodArchive(fixture(), { contents: 'dos-only' });
    assert.equal(plan.files.length, 23);
    for (const name of RAMROD_CORE) assert.ok(plan.files.some(row => row.name === name));
    assert.ok(plan.files.every(row => RAMROD_CORE.includes(row.name) || row.name.endsWith('.DWM')));
    assert.ok(plan.files.every(row => !/DOSBOX|\.dll|\.PCX|INSTALL/i.test(row.name)));
    const missing = fixture(); missing[0].Path = RAMROD_ROOT + 'UNKNOWN.TXT';
    assert.throws(() => planRamrodGame(missing), /Missing required/);
    assert.throws(() => planRamrodGame(fixture().slice(1)), /count/);
  });
  await test('default all-files plan preserves all 34 source paths and four explicit directories, including the outer wrapper', () => {
    const rows = fixture(), before = JSON.stringify(rows), plan = planRamrodArchive(rows);
    assert.equal(plan.contents, 'all-files'); assert.equal(plan.files.length, 34); assert.equal(plan.directories.length, 4);
    assert.deepEqual(plan.files.map(f => f.name).sort(), rows.filter(r => r.Folder === '-').map(r => r.Path).sort());
    assert.deepEqual(plan.directories, rows.filter(r => r.Folder === '+').map(r => r.Path + '/').sort());
    assert.ok(plan.files.some(f => f.name === HOST_WRAPPER));
    for (const name of ['INSTALL.BAT', 'DOSBOX/DOSBox.exe', 'DOSBOX/SDL.dll', 'DOSBOX/SDL_net.dll', 'DOSBOX/dosbox-0.74.tar.gz', 'DOSBOX/stdout.txt', 'RRR00.PCX', 'RRR01.PCX', 'dosboxRRR.conf', 'dosboxRRR_single.conf']) {
      assert.ok(plan.files.some(f => f.name === RAMROD_ROOT + name), name + ' missing');
    }
    assert.ok(plan.files.every(f => f.name === f.source && f.crc32 === '12345678'));
    assert.equal(plan.config, RAMROD_DOSBOX_CONF); assert.equal(JSON.stringify(rows), before);
    assert.equal(planRamrodArchive(rows, { contents: 'dos-only' }).config, RAMROD_DOS_ONLY_CONF);
    assert.throws(() => planRamrodArchive(rows, { contents: 'just-call-it-complete' }), /Contents/);
  });
  await test('full-tree extraction verification rejects extra/missing/differently-sized or linked files and directories', () => {
    const root = path.join(temp, 'inventory'); mkdirSync(root);
    const name = 'cdfwps/Spaced [1997]/empty/', file = name + 'original.bin';
    mkdirSync(path.join(root, name), { recursive: true }); writeFileSync(path.join(root, file), '1234');
    const plan = { directories: ['cdfwps/', 'cdfwps/Spaced [1997]/', name], files: [{ name: file, bytes: 4 }] };
    verifyExtractedPlan(root, plan);
    writeFileSync(path.join(root, 'extra'), 'x'); assert.throws(() => verifyExtractedPlan(root, plan), /inventory/); rmSync(path.join(root, 'extra'));
    assert.throws(() => verifyExtractedPlan(root, { ...plan, directories: plan.directories.slice(0, 2) }), /inventory/);
    writeFileSync(path.join(root, file), 'longer'); assert.throws(() => verifyExtractedPlan(root, plan), /byte length/);
    rmSync(path.join(root, file)); symlinkSync(path.join(temp, 'absent'), path.join(root, file));
    assert.throws(() => verifyExtractedPlan(root, plan), /Symlink/);
    rmSync(path.join(root, file)); assert.throws(() => verifyExtractedPlan(root, plan), /inventory/);
  });
  await test('private CLI defaults to all-files and refuses ambiguous/duplicate/unknown options', () => {
    const base = ['--authorized-local-rar', 'local.rar', '--private-copy', '--output', 'private-output'];
    assert.deepEqual(parseBuildArgs(base), { contents: 'all-files', privateCopy: true, input: 'local.rar', output: 'private-output' });
    assert.equal(parseBuildArgs([...base, '--contents', 'dos-only']).contents, 'dos-only');
    for (const args of [[], base.filter(v => v !== '--private-copy'), [...base, '--contents', 'some-files'], [...base, '--contents'], [...base, '--output', 'other'], [...base, '--private-copy'], [...base, '--unknown', 'x'], [...base, 'toString', 'x'], [...base, '__proto__', 'x']]) {
      assert.throws(() => parseBuildArgs(args));
    }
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
    for (const crc of ['', '1234567', 'xyzxyzxy', '123456789']) assert.throws(() => validateRamrodListing([{ ...original, CRC: crc }]), /CRC/);
    assert.throws(() => validateRamrodListing([original, row('cdfwps/FILE/child')]), /parent conflict/);
  });
  await test('private-only ceilings reject entry/member/expansion overflow without changing CASEFILES limits', () => {
    assert.throws(() => validateRamrodListing(Array.from({ length: 65 }, (_, i) => row(`cdfwps/a${i}`))), /entry bound/);
    assert.throws(() => validateRamrodListing([row('cdfwps/a', RAMROD_PRIVATE_LIMITS.member + 1)]), /member bound/);
    assert.throws(() => validateRamrodListing([row('cdfwps/a', 170 * 1024 ** 2), row('cdfwps/b', 170 * 1024 ** 2)]), /expansion bound/);
    for (const value of ['-1', 'NaN', '1.5', '1e8']) assert.throws(() => validateRamrodListing([{ ...row('cdfwps/a'), Size: value }]), /length/);
    assert.deepEqual(CASE_ZIP_LIMITS, { archive: 16 * 1024 ** 2, expanded: 64 * 1024 ** 2, member: 8 * 1024 ** 2, entries: 256, timeoutMs: 30000 });
  });
  await test('DOS configuration mounts the local RRR directory and its original batch, not host DOSBox', () => {
    assert.ok(RAMROD_DOSBOX_CONF.endsWith('[autoexec]\n@echo off\nmount c "./cdfwps/Rodger Ramrod [1997]/RRR"\nc:\nRRR.BAT\n'));
    assert.ok(RAMROD_DOS_ONLY_CONF.endsWith('[autoexec]\n@echo off\nmount c .\nc:\ncd RRR\nRRR.BAT\n'));
    assert.doesNotMatch(RAMROD_DOSBOX_CONF, /(?:INSTALL|dosboxRRR|Rodger Ramrod\.bat|cd RRR)/i);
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
  await test('ZIP preserves spaced full paths and explicit empty directory records with independent Unix/DOS attributes', () => {
    const file = path.join(temp, 'directories.zip');
    const entries = [{ name: 'cdfwps/', directory: true }, { name: 'cdfwps/Spaced [1997]/', directory: true },
      { name: 'cdfwps/Spaced [1997]/empty/', directory: true }, { name: 'cdfwps/Spaced [1997]/outer.bat', data: 'INERT ORIGINAL CONTROL' }];
    const receipt = packLocalZip(file, entries);
    const bytes = unzipSync(readFileSync(file));
    assert.deepEqual(Object.keys(bytes), entries.map(e => e.name).sort());
    assert.ok(receipt.members.filter(m => m.directory).every(m => m.bytes === 0 && m.crc32 === '00000000' && m.sha256 === sha('')));
    const proof = spawnSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; dirs=[i for i in z.infolist() if i.is_dir()]; assert len(dirs)==3; assert all(i.create_system==3 and (i.external_attr>>16)&0o170000==0o040000 and i.external_attr&0x10 and i.file_size==0 for i in dirs); assert all(i.date_time==(2000,1,1,0,0,0) for i in z.infolist())', file], { encoding: 'utf8' });
    assert.equal(proof.status, 0, proof.stderr);
  });
  await test('ZIP metadata is byte-stable across independent UTC and Berlin timezones', () => {
    const module = new URL('../tools/document-workshop/pack-local-zip.mjs', import.meta.url).href;
    const outputs = ['UTC', 'Europe/Berlin'].map((zone, i) => {
      const file = path.join(temp, 'timezone-' + i + '.zip');
      const result = spawnSync(process.execPath, ['--input-type=module', '-e', `import {packLocalZip} from ${JSON.stringify(module)}; packLocalZip(process.argv[1], [{name:'Spaced [1997]/',directory:true},{name:'Spaced [1997]/original.txt',data:'timezone control'}]);`, file], { encoding: 'utf8', env: { ...process.env, TZ: zone } });
      assert.equal(result.status, 0, result.stderr);
      return readFileSync(file);
    });
    assert.deepEqual(outputs[0], outputs[1]);
  });
  await test('ZIP writer refuses unsafe names, duplicate sources, output overwrite, symlink input and byte overflow', () => {
    for (const name of ['/x', '../x', 'a//x', 'a/../x', 'C:x', 'a\\x', 'a\u0000b']) assert.throws(() => packLocalZip(path.join(temp, 'never.zip'), [{ name, data: 'x' }]), /Unsafe/);
    assert.ok(!existsSync(path.join(temp, 'never.zip')));
    for (const entries of [[{ name: 'x', directory: true }], [{ name: 'x/', directory: true, data: '' }], [{ name: 'x/', directory: 'yes' }], [{ name: 'x', data: '' }, { name: 'x/', directory: true }], [{ name: 'x', data: '' }, { name: 'x/y', data: '' }]]) {
      assert.throws(() => packLocalZip(path.join(temp, 'never.zip'), entries));
    }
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
    const dangling = path.join(parent, 'ramrod-dangling-' + process.pid);
    symlinkSync(path.join(temp, 'absent-target'), dangling);
    try { assert.throws(() => validatePrivateOutput(dangling), /already exists/); } finally { rmSync(dangling); }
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
    assert.equal(model.timers.length, 1); model.timers[0]();
    for (const type of ['pointerdown', 'keydown']) {
      assert.equal(model.elements.dosbox.captures[type], true); model.elements.dosbox.listeners[type]();
    }
    assert.equal(model.canvas.focusCalls, 4);
    assert.match(model.elements.status.textContent, /not full-game acceptance/);
    hooks.onExit(); assert.equal(model.window.ramrodDiagnostics.exited, true);
  });
  await test('inventory is explicit local-only text, reports original paths/hashes without starting the game', async () => {
    let calls = 0, fetches = 0;
    const member = { source: 'cdfwps/Spaced [1997]/<inert>.bat', directory: false, bytes: 4, sha256: sha('test') };
    const model = playerVM(() => { calls++; }, async (url, options) => {
      fetches++; assert.equal(url, './provenance.json'); assert.equal(options.credentials, 'omit');
      return { ok: true, headers: { get: () => null }, text: async () => JSON.stringify({ contents: 'all-files', preservation: { members: [member, { ...member, directory: true, bytes: 0 }] } }) };
    });
    assert.equal(fetches, 0); await model.click('inventoryButton'); assert.equal(fetches, 1); assert.equal(calls, 0);
    assert.equal(model.window.ramrodDiagnostics.started, false);
    assert.match(model.elements.inventoryStatus.textContent, /all-files: 1 files \+ 1 directories/);
    assert.match(model.elements.inventoryText.textContent, /<inert>\.bat/);
    assert.match(model.elements.inventoryText.textContent, new RegExp(member.sha256));
  });
  await test('inventory refuses oversized/malformed/unavailable receipts visibly without booting', async () => {
    for (const [header, raw, ok = true] of [['131073', ''], [null, 'x'.repeat(131073)], [null, '{}'], [null, '{'], [null, '', false], [null, JSON.stringify({ contents: 'all-files', preservation: { members: [{}] } })]]) {
      const model = playerVM(() => { throw Error('Must not boot'); }, async () => ({ ok, headers: { get: () => header }, text: async () => raw }));
      await model.click('inventoryButton'); assert.match(model.elements.inventoryStatus.textContent, /Could not read inventory/);
      assert.equal(model.elements.inventoryText.textContent, ''); assert.equal(model.window.ramrodDiagnostics.started, false);
    }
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
