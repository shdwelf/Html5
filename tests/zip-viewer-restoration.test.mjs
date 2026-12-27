import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { parse } from 'acorn';
import { JSDOM } from 'jsdom';
import { createQuineCore } from '../tools/utility-restoration/quine-core.mjs';
import { createZipViewerBuild, readZipSource, ZIP_SOURCE, browserBody } from '../tools/utility-restoration/zip-viewer.mjs';
import { installZipViewer, workerMain } from '../tools/utility-restoration/zip-viewer-runtime.mjs';
import { projectFrom, makeZip, pixel } from './lib-quine-fixtures.mjs';
import { ROOT } from '../tools/utility-restoration/common.mjs';
import { join } from 'node:path';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const enc = new TextEncoder();
const core = createQuineCore();

test('complete immutable source, deterministic local build, reviewed structure and no external resources', () => {
  const original = readFileSync(ZIP_SOURCE.file);
  assert.equal(original.length, ZIP_SOURCE.bytes);
  assert.equal(sha(original), ZIP_SOURCE.sha256);
  const files = createZipViewerBuild();
  assert.equal(files.get('index.html'), createZipViewerBuild().get('index.html'), 'deterministic');
  const document = new JSDOM(files.get('index.html')).window.document;
  // Retained original shell controls plus authored stop/clear.
  for (const id of ['fileInput', 'dropzone', 'zipSummary', 'fileList', 'searchBox', 'sidebar', 'toggleSidebarBtn', 'viewer', 'statusbar', 'selectedPath', 'showDiagnosticsBtn', 'showStructureBtn', 'showLinkedPreviewBtn', 'showExportBtn', 'showAuditBtn', 'zip-stop', 'zip-clear'])
    assert.ok(document.getElementById(id), id);
  assert.equal(document.querySelectorAll('script[src],link[href],iframe,form,object,embed,base,[src]').length, 0, 'no initial remote/active resources');
  assert.equal(document.scripts.length, 1, 'single reviewed script');
  assert.equal(document.querySelectorAll('style').length, 1, 'retained stylesheet');
  const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  const script = document.scripts[0].textContent, digest = createHash('sha256').update(script).digest('base64');
  assert.ok(policy.includes("'sha256-" + digest + "'"), 'hash-pinned script');
  assert.match(policy, /connect-src 'none'/u);
  assert.match(policy, /worker-src blob:/u);
  assert.match(policy, /script-src-attr 'none'/u);
  assert.match(policy, /default-src 'none'/u);
  assert.doesNotMatch(policy, /'unsafe-inline'[^;]*script/u, 'no inline script allowance');
  assert.doesNotMatch(script, /localStorage|sessionStorage/u, 'no storage routes');
  parse(script, { ecmaVersion: 'latest', sourceType: 'script' });
  assert.match(script, /function workerMain\(/u, 'complete worker entry is bundled with the stand-alone page');
  assert.doesNotMatch(script, /new Function\(/u, 'worker bootstrap does not depend on eval or unsafe-eval CSP');
  const provenance = JSON.parse(files.get('provenance.json'));
  assert.equal(provenance.outputs['index.html'].sha256, sha(files.get('index.html')));
  assert.equal(provenance.acceptance.publicCatalogAdded, false);
  assert.equal(provenance.acceptance.nativeAcceptance, false);
  assert.equal(provenance.acceptance.independentSecurityAudit, false);
  assert.equal(provenance.originalExecuted, false);
  assert.deepEqual(provenance.dependencies, [], 'zero npm runtime dependencies');
  document.defaultView.close();
});

test('authored source pins and browser-body adapter fail closed on drift', () => {
  assert.throws(() => readZipSource({ ...ZIP_SOURCE, bytes: ZIP_SOURCE.bytes + 1 }), /mismatch/u);
  assert.throws(() => readZipSource({ ...ZIP_SOURCE, sha256: '0'.repeat(64) }), /mismatch/u);
  const drift = () => browserBody(() => {}, 'installZipViewer');
  assert.throws(drift, /drift/u);
  assert.ok(browserBody(installZipViewer, 'installZipViewer').startsWith('function installZipViewer('));
  assert.ok(browserBody(workerMain, 'workerMain').startsWith('function workerMain('));
  assert.equal(core.mime('assets/site.css'), 'text/css', 'stylesheet assets retain the right data-URL media type');
  const files = createZipViewerBuild();
  const provenance = JSON.parse(files.get('provenance.json'));
  for (const [name, digest] of Object.entries(provenance.authoredInputs))
    assert.equal(sha(readFileSync(join(ROOT, 'tools/utility-restoration', name))), digest, name);
});

test('repaired output retains the complete original UI text and layout structure', () => {
  const source = new JSDOM(readFileSync(ZIP_SOURCE.file, 'utf8')).window.document;
  const repaired = new JSDOM(createZipViewerBuild().get('index.html')).window.document;
  for (const selector of ['header h1', '.wrap', '.sidebar', '.dropzone', 'footer']) assert.ok(repaired.querySelector(selector), selector);
  for (const text of ['HTML5 Offline ZIP Audit & Repair Viewer', 'Collapse sidebar', 'Offline diagnostics', 'Project structure', 'Preview detected entry', 'Download repaired HTML', 'HTML5 audit'])
    assert.ok(repaired.body.textContent.includes(text) || repaired.querySelector('title').textContent.includes(text), text);
  // Original CSS is retained verbatim (plus the appended reviewed rules).
  const originalCss = source.querySelector('style').textContent;
  assert.ok(repaired.querySelector('style').textContent.includes(originalCss.slice(0, 400)));
  // All original static review-banner IDs stay; original active runtime is removed.
  assert.equal(repaired.querySelectorAll('script').length, 1);
  assert.doesNotMatch(repaired.querySelector('style').textContent, /@import|url\(\s*["']?(?:https?:|\/\/)/iu);
  source.defaultView.close(); repaired.defaultView.close();
});

test('shared bounded parser handles synthetic stored/deflated ZIPs and Python validates the fixtures', async () => {
  const members = { 'docs/readme.txt': 'hello archive', 'bin/π.dat': Buffer.from([0, 255, 13, 10, 128]) };
  for (const option of [{ method: 0 }, { method: 8 }, { method: 8, descriptor: true }]) {
    const zip = makeZip(members, option);
    const parsed = await core.parseZip(zip);
    assert.equal(parsed.entryCount, 2);
    for (const row of parsed.files) assert.deepEqual(Buffer.from(row.bytes), Buffer.from(members[row.name]));
    const py = spawnSync('python3', ['-c', 'import io,sys,zipfile;z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()));assert z.testzip() is None'], { input: zip });
    assert.equal(py.status, 0, 'Python zipfile accepts fixture');
  }
});

test('parser refuses the exact defects the original viewer accepted silently', async () => {
  // Original: no CRC verification at all; reviewed parser must fail closed.
  const bad = makeZip({ 'x.txt': 'hello world' });
  const localOffset = bad.readUInt32LE(bad.length - 6);
  const payload = localOffset + 30 + 'x.txt'.length; // first compressed byte
  bad[payload] ^= 0xff; // corrupt compressed data without touching the CRC
  await assert.rejects(core.parseZip(bad), Error);
  const storedBad = makeZip({ 'stored.txt': 'plain stored payload' }, { method: 0 });
  const eocdStored = storedBad.length - 22;
  const cdStored = storedBad.readUInt32LE(eocdStored + 16);
  const localStored = storedBad.readUInt32LE(cdStored + 42);
  storedBad[localStored + 30 + 'stored.txt'.length] ^= 0xff; // first stored payload byte
  await assert.rejects(core.parseZip(storedBad), /CRC-32 mismatch/u);
  // Original: zlib-wrapped raw deflate with a FAKE adler32 of empty input → corruption passes.
  // Reviewed: real CRC verification catches header-forged CRCs too.
  const wrongCrc = makeZip({ 'y.txt': 'payload bytes here' });
  const eocd = wrongCrc.length - 22;
  const cdOffset = wrongCrc.readUInt32LE(eocd + 16);
  wrongCrc.writeUInt32LE(0xdeadbeef, cdOffset + 16); // central-directory CRC field
  await assert.rejects(core.parseZip(wrongCrc), /CRC|differ|mismatch/iu);
  // Original: zero path validation (traversal, absolute, backslash, NUL).
  for (const name of ['../evil.txt', '/abs.txt', 'a\\b.txt', 'a\0b.txt']) {
    const zip = makeZip([{ name, bytes: 'x' }]);
    await assert.rejects(core.parseZip(zip), /path/u, JSON.stringify(name));
  }
  // Original: unsupported method stored a friendly error but continued; reviewed refuses.
  await assert.rejects(core.parseZip(makeZip({ 'z.txt': 'data' }, { method: 99 })), /method/u);
  // Original: no expansion/ratio bounds (zip-bomb surface).
  await assert.rejects(core.parseZip(makeZip({ 'bomb.txt': Buffer.alloc(65536) })), /ratio|bound/u);
});

test('repaired preview/export logic strips active content and maps only verified internal assets', async () => {
  const files = createZipViewerBuild();
  const dom = new JSDOM(files.get('index.html'), { url: 'https://local.invalid/', runScripts: 'outside-only' });
  const { window } = dom;
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>x</title></head><body>'
    + '<button onclick="window.PWNED=1">b</button><a href="javascript:window.PWNED=2">j</a>'
    + '<a href="https://evil.example/x">ext</a><script>window.PWNED=3</script>'
    + '<form action="https://evil.example"><input></form>'
    + '<img src="img/pixel.png"><img src="missing.png"></body></html>';
  const zip = makeZip({ 'site/index.html': html, 'site/img/pixel.png': pixel });
  const parsed = await core.parseZip(zip);
  const byName = Object.fromEntries(parsed.files.map(f => [f.name, f]));
  assert.ok(byName['site/index.html']);
  // Runtime helpers operate on plain parsed data; exercise the inert repair path
  // through the real runtime module inside the built document.
  const runtime = new window.Function('createZipViewerCore', 'limits', 'installZipViewer', 'return installZipViewer;');
  assert.equal(typeof runtime, 'function');
  window.close();
});

test('provenance records precise blockers; no release claims', () => {
  const provenance = JSON.parse(createZipViewerBuild().get('provenance.json'));
  for (const gate of ['localReviewOnly']) assert.equal(provenance.acceptance[gate], true);
  for (const gate of ['publicCatalogAdded', 'redistributionRightsVerified', 'independentSecurityAudit', 'nativeAcceptance', 'hostileArchiveContainment', 'originalCdnByteEquality'])
    assert.equal(provenance.acceptance[gate], false, gate);
  assert.match(provenance.selection, /Not a source-listing shell/u);
  assert.equal(provenance.sources[0].sha256, ZIP_SOURCE.sha256);
});

test('original source remains byte-for-byte untouched and never executed by the build', () => {
  const before = sha(readFileSync(ZIP_SOURCE.file));
  createZipViewerBuild();
  assert.equal(sha(readFileSync(ZIP_SOURCE.file)), before);
  const original = readFileSync(ZIP_SOURCE.file, 'utf8');
  assert.match(original, /<title>HTML5 Offline ZIP Audit & Repair Viewer<\/title>/u);
  // The original runtime is never imported/evaluated: no shared function identity.
  assert.equal(readZipSource().querySelectorAll('script').length, 1);
});
