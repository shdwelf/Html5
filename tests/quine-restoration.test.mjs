import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { test } from 'node:test';
import Babel from '@babel/standalone';
import * as html from 'parse5';
import postcss from 'postcss';
import valueParser from 'postcss-value-parser';
import { parse } from 'acorn';
import { JSDOM } from 'jsdom';
import { createQuineCore } from '../tools/utility-restoration/quine-core.mjs';
import { createQuineBuild, bundleQuineTools, verifyQuineDependencies, QUINE_SOURCE, quineProductTemplate } from '../tools/utility-restoration/quine.mjs';
import { createQuinePreviewRunner, makeQuineProduct } from '../tools/utility-restoration/quine-preview.mjs';
import { projectFrom, makeZip, reactFiles, classicFiles, pixel } from './lib-quine-fixtures.mjs';
const deps = { Babel, html, postcss, valueParser }, core = createQuineCore(deps), enc = new TextEncoder(), MiB = 1024 * 1024;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const bundles = bundleQuineTools(), dependency = verifyQuineDependencies(bundles), files = createQuineBuild();
const options = { entry: 'main.js', root: '', title: 'Original synthetic', inlineAssets: true, tailwind: false };
const compile = (sources, opts = {}) => core.compileProject(projectFrom(sources), { ...options, ...opts });
const runSynthetic = payload => { const context = vm.createContext({ QUINE_LIBRARIES: {} }); vm.runInContext(payload.scripts.join('\n'), context, { timeout: 1000 }); return context; };
const localOffset = zip => zip.readUInt32LE(zip.length - 6);
function patchBoth(zip, field, value) { zip = Buffer.from(zip); zip.writeUInt32LE(value >>> 0, field); const central = localOffset(zip); zip.writeUInt32LE(value >>> 0, central + (field === 14 ? 16 : field === 18 ? 20 : 24)); return zip; }

test('complete immutable source, deterministic local build, exact npm/source/license pins and all original tools retained', () => {
  const original = readFileSync(QUINE_SOURCE.file); assert.equal(original.length, QUINE_SOURCE.bytes); assert.equal(sha(original), QUINE_SOURCE.sha256);
  const document = new JSDOM(files.get('index.html')).window.document;
  for (const id of ['fileInput', 'fileList', 'showCompilerBtn', 'showDiagnosticsBtn', 'showStructureBtn', 'showExportBtn', 'showAuditBtn', 'showQuineBtn', 'quine-stop', 'quine-clear']) assert.ok(document.getElementById(id), id);
  assert.equal(document.querySelectorAll('script[src],iframe,base,form,object,embed').length, 0);
  assert.equal(document.scripts.length, 1);
  const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  const script = document.scripts[0].textContent, digest = createHash('sha256').update(script).digest('base64');
  assert.ok(policy.includes("'sha256-" + digest + "'")); assert.match(policy, /connect-src 'none'/u); assert.match(policy, /worker-src blob:/u); assert.match(policy, /script-src-attr 'none'/u);
  assert.doesNotMatch(script, /setAttribute\('sandbox', '[^']*allow-same-origin/u);
  const provenance = JSON.parse(files.get('provenance.json')); assert.equal(provenance.outputs['index.html'].sha256, sha(files.get('index.html')));
  assert.equal(provenance.acceptance.hostileCodeContainment, false); assert.equal(provenance.acceptance.nativeAcceptance, false); assert.equal(provenance.acceptance.publicCatalogAdded, false);
  for (const p of dependency.lock.packages) for (const license of p.licenses) assert.ok(document.body.textContent.includes(readFileSync(license, 'utf8')), license);
  assert.equal(files.get('index.html'), createQuineBuild().get('index.html')); document.defaultView.close();
});
test('dependency hash, package version, integrity and full-notice changes fail closed instead of a CDN fallback', () => {
  for (const mutate of [l => { l.files[0].sha256 = '0'.repeat(64); }, l => { l.packages[0].integrity += 'x'; }, l => { l.packages[0].version = '0.0.0'; }, l => { l.packages[0].licenses = []; }]) {
    const lock = structuredClone(dependency.lock); mutate(lock); assert.throws(() => verifyQuineDependencies(bundles, lock), /lock mismatch/u);
  }
});
test('native-zlib independent stored/deflated/data-descriptor ZIPs preserve UTF-8 names and binary bytes; Python validates writer controls', async () => {
  const members = { 'src/main.js': 'export const x=7;', 'images/π.bin': Buffer.from([0, 255, 0, 13, 10, 128]) };
  for (const option of [{ method: 0 }, { method: 8 }, { method: 8, descriptor: true }]) {
    const zip = makeZip(members, option), parsed = await core.parseZip(zip);
    assert.equal(parsed.entryCount, 2); for (const row of parsed.files) assert.deepEqual(Buffer.from(row.bytes), Buffer.from(members[row.name]));
    const py = spawnSync('python3', ['-c', 'import io,sys,zipfile,json;z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()));assert z.testzip() is None;print(json.dumps({n:list(z.read(n)) for n in z.namelist()}))'], { input: zip, encoding: 'utf8' });
    assert.equal(py.status, 0, py.stderr); for (const [name, bytes] of Object.entries(JSON.parse(py.stdout))) assert.deepEqual(Buffer.from(bytes), Buffer.from(members[name]));
  }
  assert.equal(core.crc32(enc.encode('123456789')), 0xcbf43926);
});
test('independently retained CPython zipfile fixture has fixed archive/member SHA-256 and real DEFLATE decode', async () => {
  const fixture = JSON.parse(readFileSync('tests/fixtures/quine-independent-zip.json'));
  const zip = Buffer.from(fixture.archiveBase64, 'base64'); assert.equal(zip.length, fixture.bytes); assert.equal(sha(zip), fixture.sha256);
  const parsed = await core.parseZip(zip); assert.equal(parsed.files.length, fixture.members.length);
  for (const expected of fixture.members) { const f = parsed.files.find(f => f.name === expected.name); assert.ok(f); assert.deepEqual(Buffer.from(f.bytes), Buffer.from(expected.bytesBase64, 'base64')); assert.equal(sha(f.bytes), expected.sha256); }
});
test('traversal, absolute/ambiguous/case/Unicode paths, duplicates and parent-file conflicts are refused', async () => {
  for (const name of ['../x.js', '/x.js', 'C:/x.js', 'a\\b.js', 'a/./b.js', 'a//b.js', 'a/%2e%2e/x', 'a?.js', 'NUL.txt', 'a./b', 'a /b', 'e\u0301.js', '\ud800.js', 'a\0b', '\u202ex.js', 'x/'.repeat(25) + 'a']) assert.throws(() => core.pathName(name), /path/u, JSON.stringify(name));
  for (const names of [['x', 'x'], ['x', 'X'], ['x', 'x/a'], ['A/B', 'a/b']]) await assert.rejects(core.parseZip(makeZip(names.map(name => ({ name, bytes: 'a' })))), /Duplicate|parent/u);
  assert.throws(() => core.checkPaths([{ name: 'x/', directory: true }, { name: 'x' }]), /Duplicate/u);
  assert.equal(core.pathName("file 'quoted' <text>.js"), "file 'quoted' <text>.js");
});
test('ZIP links/devices/alternate-name/Unix/ZIP64 metadata, encryption, multi-disk and unsupported methods are refused', async () => {
  for (const type of [0xa000, 0x1000, 0x2000, 0x6000, 0xc000]) for (const host of [0, 3]) await assert.rejects(core.parseZip(makeZip({ x: 'target' }, { host, attrs: (type << 16) >>> 0 })), /links|types/u);
  for (const id of [0x0001, 0x000d, 0x5855, 0x756e, 0x7075, 0x6375]) { const extra = Buffer.alloc(4); extra.writeUInt16LE(id); await assert.rejects(core.parseZip(makeZip([{ name: 'x', bytes: 'a', extra }])), /metadata/u); }
  await assert.rejects(core.parseZip(makeZip({ x: 'a' }, { flags: 0x801 })), /Encrypted/u);
  await assert.rejects(core.parseZip(makeZip({ x: 'a' }, { method: 99 })), /method/u);
  const zip = makeZip({ x: 'a' }); zip.writeUInt16LE(1, zip.length - 18); await assert.rejects(core.parseZip(zip), /Multi-disk/u);
  const legacy = makeZip({ 'π.txt': 'a' }, { flags: 0 }); await assert.rejects(core.parseZip(legacy), /non-ASCII/u);
});
test('ZIP bounds, local/central identity, descriptors, CRC, overlap, preambles and truncation are verified before acceptance', async () => {
  const valid = makeZip({ 'main.js': 'const value=42;' });
  for (const change of [
    z => z.subarray(0, z.length - 1), z => Buffer.concat([z, Buffer.from('junk')]),
    z => { z = Buffer.from(z); z[30] ^= 1; return z; },
    z => { z = Buffer.from(z); z[localOffset(z)] ^= 1; return z; },
    z => patchBoth(z, 14, 0),
    z => { z = Buffer.from(z); z.writeUInt32LE(1, localOffset(z) + 42); return z; },
    z => { z = Buffer.from(z); z.writeUInt16LE(0xffff, z.length - 12); return z; },
    z => { z = Buffer.from(z); z.writeUInt16LE(45, localOffset(z) + 6); return z; },
  ]) await assert.rejects(core.parseZip(change(valid)));
  const descriptor = makeZip({ x: 'hello' }, { descriptor: true }); descriptor[localOffset(descriptor) - 9] ^= 1; await assert.rejects(core.parseZip(descriptor), /descriptor/u);
  await assert.rejects(core.parseZip(makeZip({ x: 'abcdefg' }).subarray(0, 15)), /input/u);
});
test('declared expansion, ratio, file/entry limits and real inflated-byte mismatch cannot turn into success', async () => {
  const valid = makeZip({ x: 'uncompressed size must match every real byte' });
  await assert.rejects(core.parseZip(patchBoth(valid, 22, 2)), /beyond|size/u);
  await assert.rejects(core.parseZip(patchBoth(valid, 22, 100)), /size/u);
  await assert.rejects(core.parseZip(patchBoth(valid, 22, 4 * MiB + 1)), /bound/u);
  await assert.rejects(core.parseZip(makeZip({ x: Buffer.alloc(65536) })), /ratio|bound/u);
  await assert.rejects(core.parseZip(makeZip(Array.from({ length: 257 }, (_, i) => ({ name: String(i), bytes: '' })))), /bound/u);
  await assert.rejects(core.parseZip(Buffer.alloc(16 * MiB + 1)), /16 MiB/u);
});
test('data-reader cancellation/deadline controls are independent of the worker hard timer', async () => {
  const zip = makeZip({ x: 'hello' }); const abort = new AbortController(); abort.abort();
  await assert.rejects(core.parseZip(zip, { signal: abort.signal }), /Canceled/u);
  const timed = createQuineCore({ ...deps, now: () => 8000 }); await assert.rejects(timed.parseZip(zip, { deadline: 8000 }), /time bound/u);
  let checkpoints = 0; await assert.rejects(core.parseZip(zip, { signal: { get aborted() { return ++checkpoints >= 4; } } }), /Canceled/u);
});
test('loose binary files stay byte-exact, multiple archives stay separate, and invalid batches never mutate inputs', async () => {
  const input = [{ name: 'binary.png', bytes: new Uint8Array([0, 255, 1]) }, { name: 'one.zip', bytes: makeZip({ 'main.js': 'one' }) }, { name: 'two.zip', bytes: makeZip({ 'main.js': 'two' }) }];
  const before = input.map(i => sha(i.bytes)), projects = await core.loadInputs(input);
  assert.equal(projects.length, 3); assert.equal(core.boundedText(projects[0].files[0].bytes), 'one'); assert.equal(core.boundedText(projects[1].files[0].bytes), 'two'); assert.deepEqual([...projects[2].files[0].bytes], [0, 255, 1]);
  await assert.rejects(core.loadInputs([...input, { name: '../bad', bytes: enc.encode('bad') }]), /path/u); assert.deepEqual(input.map(i => sha(i.bytes)), before);
  await assert.rejects(core.loadInputs([{ name: 'big', bytes: new Uint8Array(4 * MiB + 1) }]), /4 MiB/u);
  assert.throws(() => core.boundedText(new Uint8Array([255])), /UTF-8/u); assert.throws(() => core.boundedText(enc.encode('x\0y')), /NUL/u);
});
test('structure detects nested roots/frameworks/entries as data; package scripts/config/unreachable code are never executed', () => {
  const project = projectFrom(reactFiles, 'counter.zip'), info = core.analyzeProject(project);
  assert.equal(info.root, 'demo/'); assert.deepEqual(info.frameworks, ['React', 'Vite', 'Tailwind', 'Lucide']); assert.equal(info.entries[0], 'demo/src/main.tsx');
  const payload = core.compileProject(project, { title: info.title, root: 'demo/', entry: 'demo/src/main.tsx', htmlEntry: 'demo/index.html', tailwind: true, lucide: true });
  assert.equal(payload.stats.modules, 11); assert.equal(payload.scripts.join('').includes('INERT_CONFIG_SENTINEL'), false); assert.equal(payload.scripts.join('').includes('UNREACHABLE_SOURCE_SENTINEL'), false);
  assert.ok(payload.stats.assetsInlined >= 2); assert.ok(payload.css.join('').includes('data:image/png;base64,'));
  for (const script of payload.scripts) parse(script, { ecmaVersion: 'latest', sourceType: 'script' });
});
test('relative/root URL resolution respects the selected root and refuses schemes/encoded traversal/ambiguous paths', () => {
  assert.equal(core.resolvePath('demo/src/main.js', '../img/a.png?v=2#icon', 'demo/'), 'demo/img/a.png');
  assert.equal(core.resolvePath('demo/src/main.js', '/src/other.js', 'demo/'), 'demo/src/other.js');
  for (const ref of ['../../escape', '%2e%2e/%2e%2e/escape', 'https://invalid.test/x', '//invalid.test/x', 'javascript:x', 'file:/x', '..\\x', '%2f..%2f..%2fx']) assert.throws(() => core.resolvePath('demo/src/main.js', ref, 'demo/'));
});
test('real AST module lowering preserves aliases/default/namespace/reexports, duplicate local names and string contents', () => {
  const payload = compile({ 'main.js': `import Def,{renamed} from './a';import * as NS from './b';const local='entry';globalThis.answer=[Def,renamed,NS.value,local,'import X from \\"./not-a-module\\"'];`, 'a.js': `const local=7;export default local;export {number as renamed} from './b';`, 'b.js': `const local=11;export const number=local;export const value=local+2;` });
  assert.deepEqual(Array.from(runSynthetic(payload).answer), [7, 11, 13, 'entry', 'import X from "./not-a-module"']);
  assert.equal(payload.stats.modules, 3);
});
test('CommonJS-lowered cycles are cached by module identity instead of concatenating global definitions', () => {
  const payload = compile({ 'main.js': `import{read}from'./b';import'./a';globalThis.answer=read();`, 'a.js': `import{read}from'./b';export const value=23;export const later=()=>read();`, 'b.js': `import{value}from'./a';export function read(){return value}` });
  assert.equal(runSynthetic(payload).answer, 23); assert.match(payload.warnings.join(' '), /CommonJS cycle/u);
});
test('JSON prototypes stay inert data, ?raw strings stay literal, and static dynamic imports get a real Promise module route', async () => {
  const payload = compile({ 'main.js': `import data from'./data.json';import raw from'./note.txt?raw';globalThis.answer=[data['__proto__'].x,raw];globalThis.future=import('./lazy').then(m=>m.n);`, 'data.json': '{"__proto__":{"x":3}}', 'note.txt': '<script>NOT EXECUTED</script>', 'lazy.js': 'export const n=29;' });
  const result = runSynthetic(payload); assert.deepEqual(Array.from(result.answer), [3, '<script>NOT EXECUTED</script>']); assert.equal(await result.future, 29); assert.equal({}.x, undefined);
});
test('Tailwind/TypeScript/optional library controls refuse unsupported dependencies rather than fabricate npm or CDN services', () => {
  assert.throws(() => compile({ 'main.js': `import x from '@private/scope';globalThis.answer=x` }), /Unsupported offline package/u);
  assert.throws(() => compile({ 'main.js': `import{Check}from'lucide-react';` }), /Enable.*Lucide/u);
  assert.throws(() => compile({ 'main.tsx': 'const x:number=3;' }, { entry: 'main.tsx', transpile: false }), /transpilation/u);
  for (const version of ['18.3.1', '19.3.0', '19.2.7', '^19.3.0', '~19.0.0', 'latest', 'workspace:*']) assert.throws(() => compile({ 'main.js': 'globalThis.answer=1;', 'package.json': JSON.stringify({ dependencies: { react: version } }) }), /range/u, version);
  for (const version of ['19.2.6', '^19.0.0', '^19.2.0', '~19.2.0', '19']) assert.equal(runSynthetic(compile({ 'main.js': 'globalThis.answer=1;', 'package.json': JSON.stringify({ dependencies: { react: version } }) })).answer, 1);
});
test('computed import/require, import.meta, top-level await/for-await, reserved bindings, ambiguous/missing sources fail explicitly', () => {
  for (const source of [`const x='./a';import(x);`, `require(globalThis.name);`, `globalThis.answer=import.meta.env;`, `await Promise.resolve();`, `for await(const x of []){}`, `const require=()=>1;`, `require.resolve('./a')`, `import './missing'`]) assert.throws(() => compile({ 'main.js': source }));
  assert.throws(() => compile({ 'main.js': `import './ambiguous'`, 'ambiguous.ts': '', 'ambiguous.js': '' }), /ambiguous/u);
  assert.throws(() => compile({ 'main.js': `import '../../outside'` }), /root/u);
  assert.throws(() => compile({ 'main.js': `import './x?not-real';`, x: 'a' }), /query/u);
});
test('recursive CSS imports, declaration/inline URLs and binary images are really inlined without corrupting bytes', () => {
  const payload = core.repairHtml(projectFrom(classicFiles), { entry: 'site/index.html', title: 'Classic', root: 'site/' });
  const doc = new JSDOM(payload.document).window.document;
  assert.equal(doc.querySelectorAll('script,link,style').length, 0); assert.equal(doc.querySelectorAll('[onclick]').length, 0);
  assert.ok(doc.querySelector('#classic-image').src.startsWith('data:image/png;base64,')); assert.deepEqual(Buffer.from(doc.querySelector('#classic-image').src.split(',')[1], 'base64'), pixel);
  assert.match(payload.css.join(''), /240, 245, 250/u); assert.match(payload.css.join(''), /data:image\/png;base64/u); assert.match(payload.scripts.join(''), /addEventListener\("click"/u); assert.equal(payload.stats.assetsInlined, 2);
  doc.defaultView.close();
});
test('missing/remote assets, disabled inlining, CSS Modules, cycles/plugins/import conditions and unsupported HTML features refuse output', () => {
  for (const css of ['@import "https://invalid.test/x.css";', '@import "./style.css";', '@plugin "x";', '@config "x";', '@source "x";', '@reference "x";', '@import "x.css" screen;', 'x{background:url(https://invalid.test/x.png)}', 'x{background:u\\72l(https://invalid.test/x.png)}', 'x{background:image-set("x.png" 1x)}']) assert.throws(() => compile({ 'main.js': `import './style.css';`, 'style.css': css }));
  assert.throws(() => compile({ 'main.js': `import styles from './a.module.css'`, 'a.module.css': '.x{}' }), /CSS Modules/u);
  assert.throws(() => compile({ 'main.js': `import pic from './x.png';`, 'x.png': pixel }, { inlineAssets: false }), /inlining is disabled/u);
  for (const content of ['<img src="missing.png">', '<img srcset="x.png 1x">', '<script async src="x.js"></script>', '<script type="module" src="x.js"></script>', '<script src="https://invalid.test/x.js"></script>']) assert.throws(() => core.repairHtml(projectFrom({ 'index.html': content }), { entry: 'index.html', title: 'Refusal' }));
});
test('HTML audit is real parsed inert metadata, including unquoted references, handlers, frames and module flags; not security approval', () => {
  const text = '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Test</title><iframe src="https://invalid.test/frame"></iframe><img src=https://invalid.test/pixel><script type=module>throw Error("never run")</script><button onclick="throw Error(\'never\')">x</button>';
  const report = core.auditHtml(text); assert.equal(report.external.length, 2); assert.equal(report.moduleScripts, 1); assert.equal(report.handlers, 1); assert.equal(report.activeFrames, 1);
  assert.match(report.warnings.join('\n'), /NOT a security audit/u); assert.equal(report.flags.includes('charset'), true); assert.equal(report.flags.includes('viewport'), true);
  const repaired = core.repairHtml(projectFrom({ 'index.html': '<meta http-equiv=refresh content="0;url=https://invalid.test"><base href="https://invalid.test"><iframe srcdoc="unsafe"></iframe><button data-quine-event-0=x onclick="this.textContent=\'ok\'">button</button>' }), { entry: 'index.html', title: 'No automatic navigation' });
  assert.doesNotMatch(repaired.document, /<iframe|<base|http-equiv|onclick/u); assert.match(repaired.document, /data-quine-event-0=""/u); assert.equal(repaired.warnings.some(w => /Suppressed/u.test(w)), true);
});
test('source/module/output/time bounds are fail-closed, not partial output or silently dropped sources', () => {
  assert.throws(() => compile({ 'main.js': ' '.repeat(MiB + 1) }), /1 MiB/u);
  const many = { 'main.js': Array.from({ length: 128 }, (_, i) => `import './m${i}';`).join('\n') }; for (let i = 0; i < 128; i++) many[`m${i}.js`] = 'export const n=1;'; assert.throws(() => compile(many), /128/u);
  const timed = createQuineCore({ ...deps, now: () => 9000 }); assert.throws(() => timed.compileProject(projectFrom({ 'main.js': '1' }), { ...options, deadline: 8000 }), /time bound/u);
  assert.throws(() => compile({ 'main.js': '1;' }, { title: 'x'.repeat(121) }), /Title/u);
});
test('standalone export safely encodes hostile title/code, contains full notices and is unstarted behind the exact opaque runner hash', () => {
  const payload = compile({ 'main.js': `globalThis.text='</script><img src=x onerror=parent.pwned=1>';` }, { title: '</title><script>OUTER_ATTACK</script>' });
  const template = quineProductTemplate(dependency.notices), output = makeQuineProduct(payload, bundles.kit, template), dom = new JSDOM(output), doc = dom.window.document;
  assert.equal(doc.querySelectorAll('script').length, 2); assert.equal(doc.querySelector('iframe'), null); assert.equal(doc.getElementById('product-start').disabled, true); assert.equal(doc.getElementById('product-consent').checked, false);
  assert.equal(doc.title, payload.title + ' — isolated offline export'); assert.equal(doc.querySelector('img'), null);
  const script = doc.scripts[1].textContent; assert.equal(createHash('sha256').update(script).digest('base64'), template.productHash); assert.ok(doc.querySelector('meta[http-equiv]').content.includes(template.productHash));
  assert.match(createQuinePreviewRunner.toString(), /setAttribute\('sandbox', 'allow-scripts'\)/u); assert.doesNotMatch(createQuinePreviewRunner.toString(), /setAttribute\('sandbox', '[^']*allow-same-origin|\.innerHTML|\.postMessage/u);
  assert.match(output, /hostile-code CPU\/memory\/network/u); dom.window.close();
});
test('asset amplification, aggregate transformed output and HTML script/style counts are bounded before a partial result', () => {
  // Deliberately synthetic declared image bytes; this is a size control, not a PNG decoder test.
  assert.throws(() => core.repairHtml(projectFrom({ 'index.html': '<img src="big.png">'.repeat(3), 'big.png': Buffer.alloc(4 * MiB) }), { entry: 'index.html', root: '' }), /Repeated inlined asset output exceeds 12 MiB/u);
  assert.throws(() => core.repairHtml(projectFrom({ 'index.html': '<style></style>'.repeat(257) }), { entry: 'index.html', root: '' }), /Stylesheet count exceeds 256/u);
  assert.throws(() => core.repairHtml(projectFrom({ 'index.html': '<style>.a{background:url(big.png)}</style>'.repeat(2), 'big.png': Buffer.alloc(768 * 1024) }), { entry: 'index.html', root: '' }), /Combined inlined CSS exceeds 2 MiB/u);
  assert.throws(() => core.repairHtml(projectFrom({ 'index.html': '<script>void 0;</script>'.repeat(257) }), { entry: 'index.html', root: '' }), /Classic HTML script count exceeds 256/u);
  assert.throws(() => compile({ 'main.js': 'void 0;', 'index.html': '<script>void 0;</script>'.repeat(256) + '<button onclick="void 0;">x</button>'.repeat(256) }, { htmlEntry: 'index.html' }), /Combined script\/stylesheet count/u);
  const raw = '\u0001'.repeat(512000);
  assert.throws(() => compile({ 'main.js': "import a from './a.txt?raw';import b from './b.txt?raw';globalThis.value=a+b;", 'a.txt': raw, 'b.txt': raw }), /Transformed module output exceeds 4 MiB/u);
});
test('exact authored preview runner enforces consent/encoding/counts, stops on refusal, and ignores captured stale wall timers', () => {
  const dom = new JSDOM('<!doctype html><div id="fixture"></div>'), timers = [], cleared = [], messages = [];
  const kit = { libraries: 'var QUINE_LIBRARIES={};', lucide: '', tailwind: '', limitBytes: 16 * MiB, previewMs: 60000 };
  const sandbox = vm.createContext({ document: dom.window.document, TextEncoder, btoa, kit,
    setTimeout(callback, ms) { timers.push({ callback, ms }); return timers.length; }, clearTimeout(id) { cleared.push(id); } });
  const runner = vm.runInContext('(' + createQuinePreviewRunner.toString() + ')(kit)', sandbox), container = dom.window.document.getElementById('fixture');
  const payload = { schema: 'quine-isolated-project/1', title: 'Original control', document: '<html><body><div id="root"></div></body></html>', scripts: ['void 0;'], css: [], warnings: [], tailwind: false, lucide: false };
  try {
    assert.throws(() => runner.start(container, payload), /Explicit.*consent/u); assert.equal(container.children.length, 0);
    const first = runner.start(container, payload, { consent: true, onStop: s => messages.push(s) }); assert.equal(first.getAttribute('sandbox'), 'allow-scripts'); assert.equal(timers[0].ms, 15000);
    assert.equal(first.getAttribute('referrerpolicy'), 'no-referrer'); assert.ok(first.srcdoc.includes('data:text/javascript;base64,'));
    const second = runner.start(container, payload, { consent: true, onStop: s => messages.push(s) }); assert.equal(first.isConnected, false);
    timers[0].callback(); assert.equal(second.isConnected, true, 'old captured callback must not stop a newer preview'); assert.deepEqual(messages, []);
    assert.throws(() => runner.start(container, { ...payload, schema: 'wrong' }, { consent: true }), /payload/u); assert.equal(second.isConnected, false); assert.equal(container.children.length, 0);
    runner.start(container, payload, { consent: true, onStop: s => messages.push(s) }); const last = timers.at(-1); last.callback(); last.callback();
    assert.equal(container.children.length, 0); assert.equal(messages.length, 1); assert.match(messages[0], /15-second/u); assert.ok(cleared.includes(1));
    assert.throws(() => runner.validate({ ...payload, scripts: Array(513).fill('') }), /payload/u);
    assert.throws(() => runner.validate({ ...payload, css: Array(257).fill('') }), /payload/u);
    sandbox.kit = { ...kit, libraries: 'x'.repeat(12 * MiB) };
    const oversized = vm.runInContext('(' + createQuinePreviewRunner.toString() + ')(kit)', sandbox);
    assert.throws(() => oversized.start(container, payload, { consent: true }), /Encoded preview document exceeds 16 MiB/u); assert.equal(container.children.length, 0);
  } finally { runner.stop(); dom.window.close(); }
});
test('escaped standalone source amplification is refused before serializing giant active markup', () => {
  const payload = { schema: 'quine-isolated-project/1', title: 'Size-only original control', document: '', scripts: ['<'.repeat(3 * MiB)], css: [], warnings: [] };
  assert.throws(() => makeQuineProduct(payload, { libraries: '', lucide: '', tailwind: '' }, quineProductTemplate('Synthetic notice')), /Escaped standalone product data exceeds 16 MiB/u);
});
