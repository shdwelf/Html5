import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { readFileSync } from 'node:fs';
import { crc32 } from '../tools/gpub-reader/gpub-core.mjs';
import { buildGpubReader } from '../tools/gpub-reader/build-gpub-reader.mjs';
import { JSDOM } from 'jsdom';

function buildZip(entries) {
  const enc = new TextEncoder();
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const { name, text, bytes, deflate = true } of entries) {
    const nameB = enc.encode(name);
    const body = bytes ? new Uint8Array(bytes) : enc.encode(text);
    const crc = crc32(body);
    const compressed = deflate ? zlib.deflateRawSync(body) : body;
    const method = deflate ? 8 : 0;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0, 6);
    lh.writeUInt16LE(method, 8); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(compressed.length, 18); lh.writeUInt32LE(body.length, 22);
    lh.writeUInt16LE(nameB.length, 26);
    localParts.push(lh, Buffer.from(nameB), compressed);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(method, 10); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(compressed.length, 20); ch.writeUInt32LE(body.length, 24);
    ch.writeUInt16LE(nameB.length, 28); ch.writeUInt32LE(offset, 42);
    centralParts.push(ch, Buffer.from(nameB));
    offset += 30 + nameB.length + compressed.length;
  }
  const central = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(central.length, 12); eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, central, eocd]);
}

function sampleGpub(title = 'Demo Book') {
  return buildZip([
    { name: 'metadata.txt', text: `title: ${title}\nauthor: T. Author\nlanguage: en\ngpubVersion: 1.0.0\nindex: book/index.gmi\n`, deflate: false },
    { name: 'book/index.gmi', text: `# ${title}\n=> book/one.gmi One\n=> book/two.gmi Two\n=> https://example.invalid/ext External (inert)\n` },
    { name: 'book/one.gmi', text: '# One\nFirst <script>alert(1)</script> chapter.\n' },
    { name: 'book/two.gmi', text: '# Two\nSecond chapter.\n' }
  ]);
}

async function boot(gpubBytes, fileName = 'demo.gpub') {
  const { html, csp } = buildGpubReader();
  assert.match(csp, /script-src 'sha256-/);
  assert.match(csp, /connect-src 'none'/);
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://local.test/' });
  const win = dom.window;
  win.DecompressionStream = DecompressionStream; win.Blob = Blob; win.ReadableStream = ReadableStream;
  await new Promise(r => setTimeout(r, 30));
  const file = new win.File([gpubBytes], fileName, { type: fileName.endsWith('.zip') ? 'application/zip' : 'application/gpub+zip' });
  const ev = new win.Event('drop', { bubbles: true, cancelable: true });
  ev.dataTransfer = { files: [file] };
  win.document.dispatchEvent(ev);
  await new Promise(r => setTimeout(r, 150));
  return { dom, win, doc: win.document };
}

describe('gpub-reader built app (jsdom)', () => {
  it('builds a single offline HTML with strict CSP and no external resources', () => {
    const { html, csp } = buildGpubReader();
    assert.ok(!/src="http|href="http(?!.*codeberg)/.test(html.replace('https://codeberg.org/oppenlab/gempub', '')), 'no external resource refs');
    assert.match(csp, /default-src 'none'/);
    assert.match(csp, /connect-src 'none'/);
    assert.match(csp, /worker-src 'none'/);
    assert.ok(!/<[a-zA-Z][^>]*?\son[a-zA-Z]+\s*=/.test(html.split('<script>')[0]), 'no inline event-handler attributes in markup');
  });

  it('opens a dropped .gpub, renders TOC + index, and hides the picker', async () => {
    const { doc } = await boot(sampleGpub());
    assert.equal(doc.getElementById('picker').hidden, true);
    assert.equal(doc.getElementById('reader').hidden, false);
    assert.match(doc.getElementById('status').textContent, /Demo Book/);
    const links = doc.querySelectorAll('#toc .toc-link');
    assert.equal(links.length, 2, 'two internal chapter links; external index link stays inert');
    assert.match(doc.getElementById('meta').textContent, /T\. Author/);
    assert.match(doc.getElementById('view').textContent, /Demo Book/);
  });

  it('opens a ZIP-LZMA-compressed Gempub offline', async () => {
    const fixture = new Uint8Array(readFileSync(new URL('./fixtures/minimal-lzma.gpub', import.meta.url)));
    const { doc } = await boot(fixture, 'lzma.gpub');
    assert.equal(doc.getElementById('reader').hidden, false);
    assert.match(doc.getElementById('status').textContent, /LZMA Fixture/);
    assert.match(doc.getElementById('view').textContent, /LZMA Fixture/);
    doc.querySelector('#toc .toc-link').click();
    await new Promise(r => setTimeout(r, 30));
    assert.match(doc.getElementById('view').textContent, /ZIP-LZMA works/);
  });

  it('lists Gempub books found inside a ZIP bundle and opens the selected book', async () => {
    const bundle = buildZip([
      { name: 'asv.gpub', bytes: sampleGpub('American Standard Version') },
      { name: 'kjv.gpub', bytes: sampleGpub('King James Version') }
    ]);
    const { doc } = await boot(bundle, 'collection.data');
    assert.equal(doc.getElementById('bundlePicker').hidden, false);
    assert.equal(doc.querySelectorAll('#bundleList button').length, 2);
    assert.match(doc.getElementById('status').textContent, /Found 2 Gempub books/);
    doc.querySelectorAll('#bundleList button')[1].click();
    await new Promise(r => setTimeout(r, 30));
    assert.equal(doc.getElementById('bundlePicker').hidden, true);
    assert.equal(doc.getElementById('reader').hidden, false);
    assert.match(doc.getElementById('meta').textContent, /King James Version/);
  });

  it('navigates chapters and escapes embedded markup (no live script)', async () => {
    const { doc } = await boot(sampleGpub());
    const first = doc.querySelector('#toc .toc-link');
    first.click();
    await new Promise(r => setTimeout(r, 30));
    assert.match(doc.getElementById('topLink').textContent, /book\/one\.gmi/);
    const view = doc.getElementById('view');
    assert.equal(view.querySelectorAll('script').length, 0, 'no live script element rendered');
    assert.match(view.textContent, /alert\(1\)/, 'script text shown as inert text');
    // one.gmi is chapter index 0: prev disabled, next enabled.
    assert.equal(doc.getElementById('prev').disabled, true);
    assert.equal(doc.getElementById('next').disabled, false);
    doc.getElementById('next').click();
    await new Promise(r => setTimeout(r, 30));
    assert.match(doc.getElementById('topLink').textContent, /book\/two\.gmi/);
    assert.equal(doc.getElementById('prev').disabled, false, 'prev enabled on second chapter');
    assert.equal(doc.getElementById('next').disabled, true, 'next disabled on last chapter');
  });

  it('surfaces an inert error for a corrupt/invalid file', async () => {
    const { doc } = await boot(new TextEncoder().encode('definitely not a zip'));
    assert.equal(doc.getElementById('reader').hidden, true, 'reader stays hidden on failure');
    assert.match(doc.getElementById('status').textContent, /Could not open/);
  });
});
