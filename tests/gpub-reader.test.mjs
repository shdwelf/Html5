import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { crc32, parseGpub, parseGpubBundle, parseGpubInput, parseMetadata, parseGemtext, renderGemtext, parseIndex, GPUB_LIMITS } from '../tools/gpub-reader/gpub-core.mjs';

vm.runInThisContext(readFileSync(new URL('../tools/gpub-reader/vendor/lzma-d.js', import.meta.url), 'utf8'));

/** Minimal ZIP writer for fixtures (stored + deflate). */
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
    lh.writeUInt16LE(method, 8); lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(compressed.length, 18); lh.writeUInt32LE(body.length, 22);
    lh.writeUInt16LE(nameB.length, 26); lh.writeUInt16LE(0, 28);
    localParts.push(lh, Buffer.from(nameB), compressed);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0, 8); ch.writeUInt16LE(method, 10); ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(compressed.length, 20); ch.writeUInt32LE(body.length, 24);
    ch.writeUInt16LE(nameB.length, 28); ch.writeUInt16LE(0, 30); ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34); ch.writeUInt16LE(0, 36); ch.writeUInt32LE(0, 38); ch.writeUInt32LE(offset, 42);
    centralParts.push(ch, Buffer.from(nameB));
    offset += 30 + nameB.length + compressed.length;
  }
  const central = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(central.length, 12); eocd.writeUInt32LE(offset, 16); eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, central, eocd]);
}

function sampleGpub() {
  return buildZip([
    { name: 'metadata.txt', text: 'title: Test Book\nauthor: A. Writer\nlanguage: en\ngpubVersion: 1.0.0\nindex: book/index.gmi\ncharset: UTF-8\n', deflate: false },
    { name: 'book/index.gmi', text: '# Test Book\n## Part One\n=> book/ch1.gmi Chapter One\n=> book/ch2.gmi Chapter Two\n### Appendix\n' },
    { name: 'book/ch1.gmi', text: '# Chapter One\nHello *world*.\n> a quote\n* item one\n```\npre <not-a-tag>\n```\n' },
    { name: 'book/ch2.gmi', text: '# Chapter Two\nSecond chapter with a <script>alert(1)</script> attempt.\n' }
  ]);
}

describe('gpub-core', () => {
  it('parses metadata.txt key/value pairs', () => {
    const m = parseMetadata('title: T\nauthor: A\ngpubVersion: 1.0.0\n# comment\n');
    assert.equal(m.title, 'T');
    assert.equal(m.author, 'A');
    assert.equal(m.gpubversion, '1.0.0');
  });

  it('parses a full .gpub: metadata, TOC, sorted chapters', async () => {
    const book = await parseGpub(sampleGpub());
    assert.equal(book.title, 'Test Book');
    assert.equal(book.author, 'A. Writer');
    assert.equal(book.language, 'en');
    assert.equal(book.indexPath, 'book/index.gmi');
    const links = book.toc.filter(t => t.kind === 'link');
    assert.equal(links.length, 2);
    assert.equal(links[0].target, 'book/ch1.gmi');
    assert.equal(links[0].label, 'Chapter One');
    assert.ok(book.toc.some(t => t.kind === 'header' && t.text === 'Appendix'));
    assert.deepEqual(book.chapters.map(c => c.name), ['book/ch1.gmi', 'book/ch2.gmi']);
  });

  it('parses gemtext line types and preformatted blocks', () => {
    const lines = parseGemtext('# H\n## H2\n### H3\n> q\n* i\n=> t label\nplain\n```\ncode\n```\n');
    const types = lines.map(l => l.type);
    // trailing newline produces a final empty 'p' line; the renderer skips empty paragraphs.
    assert.deepEqual(types, ['h1', 'h2', 'h3', 'quote', 'li', 'link', 'p', 'pre-toggle', 'pre', 'pre-toggle', 'p']);
    assert.equal(lines[5].target, 't');
    assert.equal(lines[5].label, 'label');
  });

  it('renders safe HTML and escapes markup/script in content', () => {
    const html = renderGemtext('# Title\nHello <b>bold</b> <script>x</script>\n=> book/ch1.gmi Go\n', { linkHref: t => '#c:' + t });
    assert.match(html, /<h1>Title<\/h1>/);
    assert.match(html, /&lt;script&gt;/);
    assert.ok(!html.includes('<script>'), 'no live script emitted');
    assert.ok(!html.includes('<b>bold</b>'), 'markup is escaped');
    assert.match(html, /href="#c:book\/ch1.gmi"/);
    assert.ok(!/on\w+=/.test(html), 'no inline event handlers');
  });

  it('renders links with a null href as non-link spans (external targets stay inert)', () => {
    const html = renderGemtext('=> https://example.invalid/x External\n', { linkHref: () => null });
    assert.ok(!html.includes('<a href'), 'external target not turned into a link');
    assert.match(html, /gmi-ext/);
  });

  it('parses a ZIP bundle containing independently valid Gempub books', async () => {
    const first = buildZip([
      { name: 'metadata.txt', text: 'title: First Book\nindex: book/index.gmi\n', deflate: false },
      { name: 'book/index.gmi', text: '# First\n' }
    ]);
    const second = buildZip([
      { name: 'metadata.txt', text: 'title: Second Book\nindex: book/index.gmi\n', deflate: false },
      { name: 'book/index.gmi', text: '# Second\n' }
    ]);
    const bundle = buildZip([
      { name: 'books/first.gpub', bytes: first },
      { name: 'books/second.gpub', bytes: second }
    ]);
    const books = await parseGpubBundle(bundle);
    assert.deepEqual(books.map(item => item.name), ['books/first.gpub', 'books/second.gpub']);
    assert.deepEqual(books.map(item => item.book.title), ['First Book', 'Second Book']);
    assert.ok(books.every(item => item.book.uncompressedBytes > 0));
    const inspected = await parseGpubInput(bundle);
    assert.equal(inspected.kind, 'bundle');
    assert.deepEqual(inspected.books.map(item => item.book.title), ['First Book', 'Second Book']);
    const single = await parseGpubInput(first);
    assert.equal(single.kind, 'book');
    assert.equal(single.book.title, 'First Book');
  });

  it('reads ZIP method 14 LZMA Gempub members with CRC verification', async () => {
    const fixture = new Uint8Array(readFileSync(new URL('./fixtures/minimal-lzma.gpub', import.meta.url)));
    const book = await parseGpub(fixture);
    assert.equal(book.title, 'LZMA Fixture');
    assert.equal(book.author, 'Codec Test');
    assert.equal(book.chapters.length, 1);
    assert.match(book.chapters[0].text, /ZIP-LZMA works/);
    const bundle = buildZip([{ name: 'nested/book.gpub', bytes: fixture }]);
    const nested = await parseGpubInput(bundle);
    assert.equal(nested.kind, 'bundle');
    assert.equal(nested.books[0].book.title, 'LZMA Fixture');
  });

  it('rejects LZMA properties that exceed decoder and dictionary bounds', async () => {
    const fixture = new Uint8Array(readFileSync(new URL('./fixtures/minimal-lzma.gpub', import.meta.url)));
    const nameLength = fixture[26] | (fixture[27] << 8);
    const extraLength = fixture[28] | (fixture[29] << 8);
    const compressedStart = 30 + nameLength + extraLength;
    const invalidProperties = fixture.slice();
    invalidProperties[compressedStart + 4] = 255;
    await assert.rejects(() => parseGpub(invalidProperties), /invalid ZIP-LZMA properties/);
    const oversizedDictionary = fixture.slice();
    oversizedDictionary.fill(0xff, compressedStart + 5, compressedStart + 9);
    await assert.rejects(() => parseGpub(oversizedDictionary), /dictionary exceeds the 16 MiB bound/);
  });

  it('returns no books for an ordinary ZIP without nested .gpub files', async () => {
    const ordinaryZip = buildZip([{ name: 'notes.txt', text: 'not a Gempub book' }]);
    assert.deepEqual(await parseGpubBundle(ordinaryZip), []);
  });

  it('rejects an archive missing metadata.txt', async () => {
    const bad = buildZip([{ name: 'book/index.gmi', text: '# x\n' }]);
    await assert.rejects(() => parseGpub(bad), /metadata\.txt/);
  });

  it('rejects an archive whose index path is absent', async () => {
    const bad = buildZip([
      { name: 'metadata.txt', text: 'title: T\nindex: book/index.gmi\n', deflate: false }
    ]);
    await assert.rejects(() => parseGpub(bad), /index not found/);
  });

  it('rejects a non-ZIP input', async () => {
    await assert.rejects(() => parseGpub(new TextEncoder().encode('not a zip at all, definitely')), /ZIP|too small|end-of-central/);
  });

  it('enforces bounds and CRC integrity', async () => {
    // Corrupt a CRC: build a valid zip, then flip a central-directory CRC byte.
    const zip = sampleGpub();
    // Find a central dir CRC field and corrupt it.
    const sig = Buffer.from([0x50, 0x4b, 0x01, 0x02]);
    const idx = zip.indexOf(sig);
    assert.ok(idx > 0);
    zip[idx + 16] ^= 0xff; // corrupt CRC low byte
    await assert.rejects(() => parseGpub(zip), /CRC-32 mismatch/);
  });
});

describe('gpub-core v2: images, large books, reading order inputs', () => {
  it('accepts archives beyond the old 512-entry bound (large omnibus editions)', async () => {
    const entries = [{ name: 'metadata.txt', text: 'title: Big\nindex: book/index.gmi\n', deflate: false }];
    let indexText = '# Big\n';
    for (let i = 0; i < 1300; i++) {
      const name = 'book/ch' + String(i).padStart(4, '0') + '.gmi';
      entries.push({ name, text: '# Chapter ' + i + '\nBody ' + i + '\n' });
      indexText += '=> ch' + String(i).padStart(4, '0') + '.gmi Chapter ' + i + '\n';
    }
    entries.push({ name: 'book/index.gmi', text: indexText });
    const book = await parseGpub(buildZip(entries));
    assert.equal(book.chapters.length, 1300);
    assert.equal(book.toc.filter(t => t.kind === 'link').length, 1300);
  });

  it('exposes image members and files list for inline rendering', async () => {
    const zip = buildZip([
      { name: 'metadata.txt', text: 'title: Pics\nindex: book/index.gmi\ncover: cover_image.jpg\n', deflate: false },
      { name: 'book/index.gmi', text: '# Pics\n=> book/pages.gmi Pages\n' },
      { name: 'book/pages.gmi', text: '# Pages\n=> book/images/p1.jpg Photo one\n' },
      { name: 'cover_image.jpg', text: '\xff\xd8cover-bytes', deflate: false },
      { name: 'book/images/p1.jpg', text: '\xff\xd8photo-bytes', deflate: false }
    ]);
    const book = await parseGpub(zip);
    assert.equal(book.images.length, 2, 'cover + inline image are image members');
    assert.ok(book.files.includes('book/images/p1.jpg'));
    assert.deepEqual(book.cover.bytes.length, 15); // UTF-8: \xff \xd8 expand to 2 bytes each
  });

  it('renders image links as inert <figure><img> only via caller-provided URLs', () => {
    const html = renderGemtext('=> book/images/p1.jpg "Photo <one>', {
      imageSrc: t => (t === 'book/images/p1.jpg' ? 'blob:safe-url' : null),
      linkHref: () => null
    });
    assert.match(html, /<figure class="gmi-image"><img src="blob:safe-url"/);
    assert.match(html, /alt="&quot;Photo &lt;one&gt;"/, 'alt text escaped');
    assert.ok(!/<script/.test(html));
    // A book-provided URL is never passed through: unknown target stays inert.
    const inert = renderGemtext('=> https://evil.example/x.jpg Click', {
      imageSrc: () => null, linkHref: () => null
    });
    assert.match(inert, /gmi-ext/);
    assert.ok(!/<img/.test(inert));
  });
});
