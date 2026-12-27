import assert from 'node:assert/strict';
import { createCipheriv, createDecipheriv, pbkdf2Sync, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { parse } from 'acorn';
import { buildSync } from 'esbuild';
import { JSDOM } from 'jsdom';
import { addressFromPublicKey, publicKeyFromAddress, publicKeyFromPrivateKey, deriveBanano, randomBananoSeed, validateIndex, encryptBananoVault, decryptBananoVault, BANANO_VAULT_MAGIC, BANANO_ITERATIONS, MAX_BANANO_FILE_BYTES } from '../apps/haiku-workbench/banano-core.mjs';
import { VFS_LIMITS, validateVfsName, validateVfsImage, validateVfsMerge, validateVfsUploads } from '../apps/haiku-workbench/addons.mjs';
import { createWorkbenchFiles, replaceOnce, repairSymbol, WORKBENCH_TABS } from '../scripts/lib/haiku-workbench.mjs';
const fixture = JSON.parse(readFileSync(new URL('./fixtures/haiku-workbench/banano-vectors.json', import.meta.url)));
const payload = { schema: 1, seed: '0'.repeat(64), index: 0 }, password = 'public synthetic passphrase only';
const image = (entries) => JSON.stringify({ format: 'haiku-vfs', version: 1, entries });
const file = (path, data = 'public synthetic text', encoding = 'utf8') => ({ path, type: 'file', data, encoding, mime: 'text/plain' });
const dir = (path) => ({ path, type: 'dir' });
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
async function until(fn) { for (let i = 0; i < 300; i++) { if (fn()) return; await pause(10); } assert.fail('Bounded UI operation did not settle.'); }

test('Banano derivation matches all six independently generated, pinned upstream cases including uint32 max', () => {
  assert.equal(fixture.upstream.commit, '2a41620da92c2c4e80e206a593f62e06dfac5bef');
  assert.equal(fixture.vectors.length, 6);
  for (const { seed, ...expected } of fixture.vectors) {
    assert.deepEqual(deriveBanano(seed, expected.index), expected);
    assert.equal(publicKeyFromPrivateKey(expected.privateKey), expected.publicKey);
    assert.equal(publicKeyFromAddress(expected.address), expected.publicKey);
    assert.equal(addressFromPublicKey(expected.publicKey), expected.address);
  }
});
test('published upstream address fixtures are separate from the generated vectors', () => {
  assert.equal(addressFromPublicKey(fixture.published.publicKey), fixture.published.address);
  assert.equal(publicKeyFromAddress(fixture.published.address), fixture.published.publicKey);
  assert.equal(deriveBanano(payload.seed).address, fixture.published.seed0Address);
});
test('Banano keys, noncanonical addresses, checksums and out-of-range/noninteger indices fail closed', () => {
  for (const value of ['', '0'.repeat(63), '0'.repeat(65), 'g'.repeat(64), ' ' + payload.seed, null]) assert.throws(() => deriveBanano(value));
  for (const value of [-1, 4294967296, 0.1, NaN, Infinity, '0', null]) assert.throws(() => validateIndex(value));
  for (const value of [fixture.published.address.replace(/^ban_/, 'nano_'), fixture.published.address.toUpperCase(), fixture.published.address.replace(/.$/, '1'), 'ban_4' + '1'.repeat(59), fixture.published.address + ' ']) assert.throws(() => publicKeyFromAddress(value));
  assert.equal(deriveBanano('abcdef0123456789'.repeat(4)).address, deriveBanano('ABCDEF0123456789'.repeat(4)).address);
});
test('throwaway Banano seeds are full-length random bytes and never use Math.random', () => {
  const first = randomBananoSeed(), second = randomBananoSeed();
  assert.match(first, /^[0-9A-F]{64}$/); assert.notEqual(first, second);
  assert.doesNotMatch(readFileSync(new URL('../apps/haiku-workbench/banano-core.mjs', import.meta.url), 'utf8'), /Math\.random|localStorage|fetch\(/);
});
function decode(text, pass = password) {
  const packet = Buffer.from(text.slice(BANANO_VAULT_MAGIC.length), 'base64');
  const key = pbkdf2Sync(pass, packet.subarray(1, 17), BANANO_ITERATIONS, 32, 'sha256');
  const decipher = createDecipheriv('aes-256-gcm', key, packet.subarray(17, 29));
  decipher.setAAD(Buffer.from(BANANO_VAULT_MAGIC)); decipher.setAuthTag(packet.subarray(-16));
  return { packet, value: JSON.parse(Buffer.concat([decipher.update(packet.subarray(29, -16)), decipher.final()]).toString()) };
}
function independentEnvelope(raw, { aad = BANANO_VAULT_MAGIC } = {}) {
  const salt = Buffer.alloc(16, 0x71), iv = Buffer.alloc(12, 0x35), key = pbkdf2Sync(password, salt, BANANO_ITERATIONS, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', key, iv); cipher.setAAD(Buffer.from(aad));
  const body = Buffer.concat([cipher.update(raw), cipher.final(), cipher.getAuthTag()]);
  return BANANO_VAULT_MAGIC + Buffer.concat([Buffer.of(1), salt, iv, body]).toString('base64');
}
test('Banano encrypted files independently decrypt with Node AES-GCM and have fresh salt and IV', async () => {
  const first = await encryptBananoVault(payload, password), second = await encryptBananoVault(payload, password);
  assert.notEqual(first, second); assert.ok(first.length < MAX_BANANO_FILE_BYTES); assert.doesNotMatch(first, /synthetic|seed|0000000000/);
  const a = decode(first), b = decode(second); assert.deepEqual(a.value, payload);
  assert.equal(a.packet[0], 1); assert.notDeepEqual(a.packet.subarray(1, 17), b.packet.subarray(1, 17)); assert.notDeepEqual(a.packet.subarray(17, 29), b.packet.subarray(17, 29));
  assert.deepEqual(await decryptBananoVault(first + '\n', password), payload);
  assert.deepEqual(await decryptBananoVault(independentEnvelope(JSON.stringify(payload)), password), payload);
});
test('Banano encryption refuses weak/blank passwords, unsupported payloads and injected metadata', async () => {
  for (const pass of ['', ' ', 'short', 'x'.repeat(1025), null]) await assert.rejects(encryptBananoVault(payload, pass));
  for (const value of [{ ...payload, schema: 2 }, { ...payload, index: -1 }, { ...payload, seed: '1' }, { ...payload, privateKey: 'untrusted' }, [], null]) await assert.rejects(encryptBananoVault(value, password));
});
test('Banano import refuses wrong passwords, altered header/salt/IV/ciphertext/tag, oversize and malformed packets', async () => {
  const value = await encryptBananoVault(payload, password), packet = Buffer.from(value.slice(BANANO_VAULT_MAGIC.length), 'base64');
  await assert.rejects(decryptBananoVault(value, 'incorrect password'), /Wrong passphrase/);
  for (const at of [0, 1, 17, 29, packet.length - 1]) { const bad = Buffer.from(packet); bad[at] ^= 1; await assert.rejects(decryptBananoVault(BANANO_VAULT_MAGIC + bad.toString('base64'), password)); }
  for (const value of [' '.repeat(MAX_BANANO_FILE_BYTES + 1), BANANO_VAULT_MAGIC + '!!!!', BANANO_VAULT_MAGIC + 'AQ==', 'banano-lab-v2:AAAA', '']) await assert.rejects(decryptBananoVault(value, password));
  await assert.rejects(decryptBananoVault(independentEnvelope(JSON.stringify(payload), { aad: 'wrong header' }), password));
});
test('authenticated but unsupported/malformed payloads still fail before replacement', async () => {
  for (const raw of [JSON.stringify({ ...payload, schema: 9 }), JSON.stringify({ ...payload, index: '0' }), JSON.stringify({ ...payload, extra: '<img>' }), '{', Buffer.from([0xff, 0x80]), 'null']) await assert.rejects(decryptBananoVault(independentEnvelope(raw), password), /invalid payload/);
});
test('VFS validates Unicode names and canonical paths without traversal, duplicates or file parents', () => {
  assert.equal(validateVfsName('poem — 春.txt'), 'poem — 春.txt');
  for (const name of ['', ' ', '..', '.', '../file', 'folder/file', 'bad\\name', 'line\nfile', ' a', 'a ', 'é'.repeat(101)]) assert.throws(() => validateVfsName(name));
  for (const entries of [[file('/a'), file('/a')], [file('/a'), file('/a/b')], [file('/../escape')], [dir('/a/')], [dir('//a')], [file('/')], [file('/a', 'AA?=', 'base64')], [{ ...file('/a'), mime: 'text/plain\ninjected' }]]) assert.throws(() => validateVfsImage(image(entries)));
  const actual = validateVfsImage(image([dir('/'), dir('/poems'), file('/poems/a.txt'), file('/empty.bin', '', 'base64')]));
  assert.equal(actual.entries[2].data, 'public synthetic text'); assert.equal(actual.entries[3].data, '');
});
test('VFS text/binary imports reject version, count, decoded per-file, combined and JSON-text overflows', () => {
  for (const text of ['{}', '{', JSON.stringify({ format: 'haiku-vfs', version: 2, entries: [] }), ' '.repeat(VFS_LIMITS.imageChars + 1), image(Array.from({ length: 257 }, (_, i) => dir('/d' + i))), image([file('/large', 'x'.repeat(VFS_LIMITS.fileBytes + 1))]), image([file('/unicode', '🌸'.repeat(VFS_LIMITS.fileBytes / 4 + 1))]), image(Array.from({ length: 5 }, (_, i) => file('/f' + i, Buffer.alloc(VFS_LIMITS.fileBytes).toString('base64'), 'base64')))]) assert.throws(() => validateVfsImage(text));
});
test('VFS merge preflights existing file/dir conflicts and implicit parent capacity before original writes', () => {
  const current = [{ path: '/', type: 'dir', bytes: 0 }, { path: '/vault', type: 'dir', bytes: 0 }, { path: '/vault/a', type: 'file', bytes: 1 }];
  assert.throws(() => validateVfsMerge(validateVfsImage(image([file('/vault/ok'), file('/vault/a/child')])), current), /parent is an existing file/);
  assert.throws(() => validateVfsMerge(validateVfsImage(image([dir('/vault/a')])), current), /replace a file/);
  assert.throws(() => validateVfsMerge(validateVfsImage(image([file('/new/a')])), Array.from({ length: 255 }, (_, i) => ({ path: '/d' + i, type: 'dir', bytes: 0 }))), /256 entries/);
  assert.throws(() => validateVfsMerge(validateVfsImage(image([file('/large')])), [{ path: '/existing', type: 'file', bytes: VFS_LIMITS.totalBytes }]), /4 MiB/);
  assert.doesNotThrow(() => validateVfsMerge(validateVfsImage(image([file('/vault/a'), file('/vault/other')])), current));
  assert.throws(() => validateVfsUploads([{ name: 'big', size: VFS_LIMITS.fileBytes + 1 }], { files: 0, dirs: 0, bytes: 0 }), /1 MiB/);
  assert.throws(() => validateVfsUploads([{ name: '../escape', size: 1 }], { files: 0, dirs: 0, bytes: 0 }));
});
test('guarded repairs reject absent/ambiguous signatures and retain the twelve original tabs plus two additions', () => {
  assert.throws(() => replaceOnce('same same', 'same', 'other'), /drift/); assert.throws(() => repairSymbol('const wrong=1;', 'target', () => ''), /drift/);
  const files = createWorkbenchFiles(); assert.equal(WORKBENCH_TABS.length, 14);
  assert.equal(JSON.parse(files.get('provenance.json')).originalTabs.length, 12);
  assert.match(files.get('index.html'), /suite-tool-picker/); assert.match(files.get('index.html'), /mountBanano/);
  assert.ok(files.get('research/index.html').includes('The former three branded copies are consolidated into this single research tab.'));
});
test('Art Studio Nocturne Bloom preset creates original geometric-flower artwork with no game or valuation claim', () => {
  const files = createWorkbenchFiles(), html = files.get('index.html'), provenance = JSON.parse(files.get('provenance.json'));
  for (const marker of ['data-art-studio-preset', 'nocturne-bloom-art-studio-v1', 'R("Nocturne Bloom")', 'Original Art Studio Nocturne Bloom illustration', 'translate(468 382)', 'not an official or playable game card', 'No collectible or monetary value is assigned']) assert.ok(html.toLowerCase().includes(marker.toLowerCase()), marker);
  assert.ok(provenance.repairs.some((entry) => entry.includes('Art Studio Nocturne Bloom preset')));
  assert.match(files.get('README.md'), /Nocturne Bloom study.*original in-app geometric-flower artwork.*not an official or playable game card/iu);
});

test('PNG rasterizer uses CPU backing, retains card aspect ratio, bounds work and releases Blobs/canvas on every path', async () => {
  const code = [...createWorkbenchFiles().get('index.html').matchAll(/<script type="module"[^>]*>([\s\S]*?)<\/script>/gu)].map((match) => match[1]).find((body) => body.includes('async function xh('));
  const symbol = parse(code, { ecmaVersion: 'latest', sourceType: 'module' }).body.find((node) => node.type === 'FunctionDeclaration' && node.id.name === 'xh');
  function raster({ decodeError = false, encodeError = false, noContext = false, timeout = false } = {}) {
    const events = []; let image;
    const canvas = { getContext(type, options) { events.push(['context', type, options.willReadFrequently]); return noContext ? null : { drawImage(...args) { events.push(['draw', ...args.slice(1)]); } }; }, toBlob(callback, mime) { events.push(['encode', mime]); queueMicrotask(() => callback(encodeError ? null : new Blob(['synthetic codec fixture'], { type: mime }))); } };
    const render = runInNewContext('(' + code.slice(symbol.start, symbol.end) + ')', {
      Blob, Image: class { constructor() { image = this; this.naturalWidth = 744; this.naturalHeight = 1039; } set src(url) { if (!timeout) queueMicrotask(() => decodeError ? this.onerror() : this.onload()); } },
      document: { createElement(tag) { events.push(['element', tag]); return canvas; } },
      URL: { createObjectURL(blob) { events.push(['create', blob.type]); return 'blob:synthetic'; }, revokeObjectURL(url) { events.push(['revoke', url]); } },
      setTimeout: timeout ? (callback) => { queueMicrotask(callback); return 0; } : setTimeout, clearTimeout,
    });
    return { render, events, canvas, lateLoad() { image.onload(); } };
  }
  const ok = raster(), png = await ok.render('<svg/>', 1488);
  assert.equal(png.type, 'image/png'); assert.ok(ok.events.some((entry) => JSON.stringify(entry) === '["context","2d",true]'));
  assert.ok(ok.events.some((entry) => JSON.stringify(entry) === '["draw",0,0,1488,2078]'));
  assert.equal(ok.canvas.width, 0); assert.equal(ok.canvas.height, 0); assert.deepEqual(ok.events.at(-1), ['revoke', 'blob:synthetic']);
  for (const [options, message] of [[{ decodeError: true }, /SVG decode failed/], [{ noContext: true }, /Canvas is unavailable/], [{ encodeError: true }, /PNG encoding failed/], [{ timeout: true }, /30 seconds/]]) {
    const broken = raster(options); await assert.rejects(broken.render('<svg/>', 1488), message); assert.deepEqual(broken.events.at(-1), ['revoke', 'blob:synthetic']);
    if (options.timeout) { broken.lateLoad(); await pause(0); assert.equal(broken.events.some(([event]) => event === 'element'), false, 'late decode cannot restart timed-out work'); }
  }
  for (const width of [0, 4097, 0.5, Infinity, NaN]) { const bad = raster(); await assert.rejects(bad.render('<svg/>', width), /width/); assert.equal(bad.events.length, 0); }
});
const panelBundle = buildSync({ entryPoints: [new URL('../apps/haiku-workbench/banano-panel.mjs', import.meta.url).pathname], bundle: true, write: false, format: 'iife', globalName: '__panel', platform: 'browser', target: 'es2022' }).outputFiles[0].text;
function panel() {
  const dom = new JSDOM('<div id="container"></div>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://app-haiku-workbench.invalid/index.html' }), w = dom.window, downloads = [];
  Object.assign(w, { TextEncoder, TextDecoder, Blob }); Object.defineProperty(w, 'crypto', { value: webcrypto });
  w.URL.createObjectURL = (blob) => { downloads.push(blob); return 'blob:https://app-haiku-workbench.invalid/' + downloads.length; }; w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = () => {}; w.eval(panelBundle + '\nglobalThis.__panel = __panel;'); const dispose = w.__panel.mount(w.document.getElementById('container'));
  const $ = (id) => w.document.getElementById('banano-' + id);
  return { w, $, downloads, set(id, value) { $(id).value = value; $(id).dispatchEvent(new w.Event('input', { bubbles: true })); }, file(text, delay = 0) { Object.defineProperty($('file'), 'files', { configurable: true, value: [{ size: Buffer.byteLength(text), text: async () => { await pause(delay); return text; } }] }); $('file').dispatchEvent(new w.Event('change')); }, close() { dispose(); w.close(); }, dispose };
}
test('Banano UI exposes real fixture, clears stale derivations, exports public-only card and disposes secrets', async () => {
  const ui = panel(); try {
    ui.$('fixture').click(); assert.equal(ui.$('address').textContent, fixture.published.seed0Address);
    ui.$('card').click(); const card = JSON.parse(await ui.downloads[0].text()); assert.equal(card.address, fixture.published.seed0Address); assert.deepEqual(Object.keys(card).sort(), ['address', 'index', 'publicKey', 'schema', 'type', 'warning']);
    ui.set('index', '01'); assert.equal(ui.$('result').hidden, true); ui.$('derive').click(); assert.match(ui.$('status').textContent, /refused/);
    ui.$('fixture').click(); ui.$('clear').click(); assert.equal(ui.$('private-key').textContent, ''); assert.equal(ui.$('seed').value, ''); assert.equal(ui.$('card').disabled, true);
    ui.$('fixture').click(); ui.dispose(); assert.equal(ui.w.document.getElementById('container').textContent, '');
  } finally { ui.w.close(); }
});
test('Banano UI authenticates before replacing and preserves a previous account on wrong-password input', async () => {
  const text = await encryptBananoVault({ ...payload, index: 1 }, password), ui = panel();
  try {
    ui.$('fixture').click(); ui.set('password', 'incorrect password'); ui.file(text); await until(() => ui.$('status').textContent.includes('Import refused; session unchanged'));
    assert.equal(ui.$('address').textContent, fixture.published.seed0Address);
    ui.set('password', password); ui.file(text); await until(() => ui.$('status').textContent.includes('Authenticated and re-derived'));
    assert.equal(ui.$('address').textContent, fixture.vectors[1].address); assert.equal(ui.$('password').value, '');
    assert.equal(ui.$('seed').type, 'password'); assert.equal(ui.$('private').open, false);
  } finally { ui.close(); }
});
test('Banano UI clear/input/unmount invalidate delayed import and export completions', async () => {
  const text = await encryptBananoVault({ ...payload, index: 1 }, password);
  for (const action of ['clear', 'edit', 'dispose']) {
    const ui = panel(); try {
      ui.$('fixture').click(); ui.set('password', password); ui.file(text, 40);
      if (action === 'clear') ui.$('clear').click(); else if (action === 'edit') ui.set('seed', 'f'.repeat(64)); else ui.dispose();
      await pause(150);
      if (action !== 'dispose') { assert.equal(ui.$('result').hidden, true); assert.equal(ui.$('private-key').textContent, ''); }
    } finally { ui.w.close(); }
  }
  const ui = panel(); try {
    ui.$('fixture').click(); ui.set('password', password); ui.$('export').click(); ui.$('clear').click(); await pause(650);
    assert.equal(ui.downloads.length, 0); assert.equal(ui.$('result').hidden, true); assert.match(ui.$('status').textContent, /Session cleared/);
  } finally { ui.close(); }
});
