/**
 * gpub-core — a small, bounded, data-only Gempub (gpub) ebook reader core.
 *
 * A .gpub is a ZIP archive (application/gpub+zip) laid out per the Gempub spec
 * (https://codeberg.org/oppenlab/gempub):
 *   metadata.txt   — root, "key: value" lines (title, author, language,
 *                    gpubVersion, cover, index, charset, license, version)
 *   book/index.gmi — the index/table of contents in gemtext
 *   book/*.gmi     — chapter files in gemtext
 *   <cover>        — optional cover image named by metadata "cover"
 *
 * This module runs in Node (>=18) and in the browser: it uses global
 * DecompressionStream, Blob, TextDecoder/TextEncoder, and the bundled LZMA
 * decoder when reading method 14. It never touches the
 * network, storage, or the DOM, and it never executes any file content — every
 * byte is treated as inert data. All reads are bounded and CRC-verified.
 */

const MAX_LZMA_DICTIONARY_BYTES = 16 * 1024 * 1024;

export const GPUB_LIMITS = Object.freeze({
  zipBytes: 32 * 1024 * 1024,      // whole .gpub container
  entries: 8192,                   // ZIP member count (large omnibus editions have thousands of tiny chapters)
  fileBytes: 8 * 1024 * 1024,      // any single member
  expandedBytes: 64 * 1024 * 1024, // sum of inflated members
  ratio: 200,                      // anti zip-bomb expansion ratio
  textChars: 2 * 1024 * 1024,      // any single gemtext/metadata document
  tocEntries: 8192,
  images: 4096,                    // image members exposed for inline rendering
  bundleBooks: 64,                 // nested .gpub files in a user-selected ZIP bundle
  bundleExpandedBytes: 128 * 1024 * 1024 // total expanded content across a ZIP bundle
});

function fail(message) { throw new Error('gpub: ' + message); }

/* ─── CRC-32 (PNG/ZIP polynomial) ─── */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function inflateRaw(compressed, size) {
  if (typeof DecompressionStream !== 'function') fail('this environment needs native raw-DEFLATE DecompressionStream');
  const reader = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const out = new Uint8Array(size);
  let position = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (position + value.length > size) fail('member inflated beyond its declared size');
    out.set(value, position); position += value.length;
  }
  if (position !== size) fail('member inflated size mismatch');
  return out;
}

/** Inflate ZIP method 14 (LZMA SDK 9.4 framing) using the bundled decoder. */
async function inflateLzma(compressed, size) {
  if (compressed.length < 9) fail('truncated ZIP-LZMA member header');
  if (compressed[0] !== 9) fail('unsupported ZIP-LZMA encoder version');
  const propertyBytes = compressed[2] | (compressed[3] << 8);
  if (propertyBytes !== 5 || 4 + propertyBytes > compressed.length) fail('invalid ZIP-LZMA properties header');
  const props = compressed.subarray(4, 9);
  if (props[0] > 224) fail('invalid ZIP-LZMA properties');
  const dictionaryBytes = (props[1] + props[2] * 256 + props[3] * 65536 + props[4] * 16777216);
  if (dictionaryBytes > MAX_LZMA_DICTIONARY_BYTES) fail('ZIP-LZMA dictionary exceeds the 16 MiB bound');
  const root = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {});
  const lzma = root.LZMA;
  if (!lzma || typeof lzma.decompress !== 'function') fail('bundled ZIP-LZMA decoder is unavailable');

  // LZMA-JS consumes the standard 13-byte .lzma-alone header. ZIP method 14
  // carries the same five properties after a four-byte version/size prefix;
  // inject the declared ZIP uncompressed size and retain the raw LZMA stream.
  const stream = new Uint8Array(13 + compressed.length - 9);
  stream.set(props, 0);
  for (let i = 0; i < 8; i++) stream[5 + i] = i < 4 ? (size >>> (i * 8)) & 0xff : 0;
  stream.set(compressed.subarray(9), 13);
  let decoded;
  try {
    decoded = await new Promise((resolve, reject) => {
      lzma.decompress(stream, (value, error) => error ? reject(error) : resolve(value));
    });
  } catch (_) {
    fail('invalid ZIP-LZMA compressed data');
  }
  const out = decoded instanceof Uint8Array ? decoded : new Uint8Array(decoded || []);
  if (out.length !== size) fail('ZIP-LZMA inflated size mismatch');
  return out;
}

/**
 * Parse a bounded ZIP into a name -> Uint8Array map. Supports Store (0),
 * DEFLATE (8), and ZIP-LZMA (14); rejects encryption, ZIP64, and multi-disk
 * archives.
 */
export async function parseZip(bytes, limits = GPUB_LIMITS) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (data.length > limits.zipBytes) fail('container exceeds the 32 MiB bound');
  if (data.length < 22) fail('not a ZIP archive (too small)');
  const u16 = p => data[p] | (data[p + 1] << 8);
  const u32 = p => (data[p] | (data[p + 1] << 8) | (data[p + 2] << 16) | (data[p + 3] << 24)) >>> 0;

  // Locate the End Of Central Directory record by scanning back for its signature.
  let eocd = -1;
  const minEocd = Math.max(0, data.length - 22 - 0xffff);
  for (let p = data.length - 22; p >= minEocd; p--) {
    if (u32(p) === 0x06054b50) { eocd = p; break; }
  }
  if (eocd < 0) fail('ZIP end-of-central-directory not found');
  const count = u16(eocd + 10);
  const centralSize = u32(eocd + 12);
  const centralOffset = u32(eocd + 16);
  if (!count || count > limits.entries) fail('entry count bound');
  if (count === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) fail('ZIP64 not supported');
  if (centralOffset < 0 || centralOffset + centralSize > eocd) fail('central directory out of range');

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const files = new Map();
  let total = 0;
  let p = centralOffset;
  for (let i = 0; i < count; i++) {
    if (u32(p) !== 0x02014b50) fail('central directory signature mismatch');
    const flags = u16(p + 8), method = u16(p + 10);
    const crc = u32(p + 16), compressedSize = u32(p + 20), size = u32(p + 24);
    const nl = u16(p + 28), el = u16(p + 30), cl = u16(p + 32);
    const local = u32(p + 42);
    const name = decoder.decode(data.subarray(p + 46, p + 46 + nl));
    const advance = 46 + nl + el + cl;
    if (!(flags & 0x1) && (method === 0 || method === 8 || method === 14) && name.endsWith('/')) { p += advance; continue; } // directory entry
    if (flags & 0x1) fail('encrypted members are not supported');
    if (method !== 0 && method !== 8 && method !== 14) fail('unsupported compression method ' + method);
    if (size > limits.fileBytes) fail('member exceeds the 8 MiB bound');
    if ((total += size) > limits.expandedBytes) fail('archive exceeds the 64 MiB expanded bound');
    if (size > Math.max(1, compressedSize) * limits.ratio) fail('suspicious expansion ratio (zip bomb guard)');
    if (!name || name.includes('..') || name.startsWith('/') || name.includes('\\')) fail('unsafe member path: ' + name);

    // Read the local header to find the data offset, then the member bytes.
    if (u32(local) !== 0x04034b50) fail('local header signature mismatch for ' + name);
    const lnl = u16(local + 26), lel = u16(local + 28);
    const dataStart = local + 30 + lnl + lel;
    if (dataStart + compressedSize > centralOffset) fail('member data out of range for ' + name);
    const compressed = data.subarray(dataStart, dataStart + compressedSize);
    const body = method === 0 ? compressed.slice()
      : method === 8 ? await inflateRaw(compressed, size)
        : await inflateLzma(compressed, size);
    if (crc32(body) !== crc) fail('CRC-32 mismatch: ' + name);
    files.set(name, body);
    p += advance;
  }
  return files;
}

/* ─── metadata.txt ─── */
export function parseMetadata(text, limits = GPUB_LIMITS) {
  if (text.length > limits.textChars) fail('metadata exceeds the text bound');
  const meta = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key && !(key in meta)) meta[key] = value;
  }
  return meta;
}

/* ─── gemtext parsing ─── */
/**
 * Parse gemtext into a flat list of typed lines. Link targets are kept raw
 * (never resolved to a URL here); rendering escapes everything.
 */
export function parseGemtext(text, limits = GPUB_LIMITS) {
  if (text.length > limits.textChars) fail('document exceeds the text bound');
  const lines = [];
  let pre = false;
  for (const raw of text.split(/\r?\n/)) {
    if (raw.startsWith('```')) { pre = !pre; lines.push({ type: 'pre-toggle', alt: raw.slice(3).trim() }); continue; }
    if (pre) { lines.push({ type: 'pre', text: raw }); continue; }
    if (raw.startsWith('=>')) {
      const rest = raw.slice(2).trim();
      const sp = rest.search(/\s/);
      const target = sp < 0 ? rest : rest.slice(0, sp).trim();
      const label = sp < 0 ? target : rest.slice(sp + 1).trim();
      lines.push({ type: 'link', target, label: label || target });
    } else if (raw.startsWith('###')) lines.push({ type: 'h3', text: raw.slice(3).trim() });
    else if (raw.startsWith('##')) lines.push({ type: 'h2', text: raw.slice(2).trim() });
    else if (raw.startsWith('#')) lines.push({ type: 'h1', text: raw.slice(1).trim() });
    else if (raw.startsWith('*')) lines.push({ type: 'li', text: raw.slice(1).trim() });
    else if (raw.startsWith('>')) lines.push({ type: 'quote', text: raw.slice(1).trim() });
    else lines.push({ type: 'p', text: raw });
  }
  return lines;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * Render a parsed gemtext document to a safe HTML fragment. `linkHref` maps a
 * raw gemtext target to an internal href (or null to render a non-link);
 * `imageSrc` maps a link target to a caller-provided image URL (e.g. a blob:
 * URL for an archive member) for inline <figure><img> rendering. Everything
 * is escaped; only inert <p>/<h*>/<li>/<blockquote>/<pre>/<a>/<figure>/<img>
 * are produced. No inline event handlers, scripts, or external URLs are
 * emitted; image URLs come only from the caller's map, never from the book.
 */
export function renderGemtext(text, { linkHref = () => null, imageSrc = () => null } = {}) {
  const lines = Array.isArray(text) ? text : parseGemtext(text);
  let html = '';
  let inPre = false, inList = false;
  const closeList = () => { if (inList) { html += '</ul>'; inList = false; } };
  const closePre = () => { if (inPre) { html += '</pre>'; inPre = false; } };
  for (const line of lines) {
    if (line.type === 'pre-toggle') { closeList(); if (inPre) closePre(); else { html += '<pre>'; inPre = true; } continue; }
    if (inPre && line.type === 'pre') { html += escapeHtml(line.text) + '\n'; continue; }
    if (line.type === 'li') { closePre(); if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + escapeHtml(line.text) + '</li>'; continue; }
    closePre(); closeList();
    switch (line.type) {
      case 'h1': html += '<h1>' + escapeHtml(line.text) + '</h1>'; break;
      case 'h2': html += '<h2>' + escapeHtml(line.text) + '</h2>'; break;
      case 'h3': html += '<h3>' + escapeHtml(line.text) + '</h3>'; break;
      case 'quote': html += '<blockquote>' + escapeHtml(line.text) + '</blockquote>'; break;
      case 'link': {
        const src = imageSrc(line.target, line);
        const label = escapeHtml(line.label);
        if (src) {
          html += '<figure class="gmi-image"><img src="' + escapeHtml(src) + '" alt="' + label + '" loading="lazy">' +
            (line.label && line.label !== line.target ? '<figcaption>' + label + '</figcaption>' : '') + '</figure>';
          break;
        }
        const href = linkHref(line.target, line);
        html += '<p class="gmi-link">' + (href ? '<a href="' + escapeHtml(href) + '">' + label + '</a>' : '<span class="gmi-ext">' + label + '</span>') + '</p>';
        break;
      }
      default:
        if (line.text.trim()) html += '<p>' + escapeHtml(line.text) + '</p>';
    }
  }
  closePre(); closeList();
  return html;
}

/** Build the table of contents from the index gemtext. */
export function parseIndex(text, limits = GPUB_LIMITS) {
  const lines = parseGemtext(text, limits);
  const toc = [];
  for (const line of lines) {
    if (toc.length >= limits.tocEntries) break;
    if (line.type === 'link') toc.push({ kind: 'link', target: line.target, label: line.label });
    else if (line.type === 'h1' || line.type === 'h2' || line.type === 'h3') toc.push({ kind: 'header', level: line.type, text: line.text });
  }
  return toc;
}

/**
 * Parse a whole .gpub into a navigable book object. All member content stays
 * inert; the cover (if any) is returned as raw bytes for the caller to wrap in
 * an object/data URL.
 */
function parseGpubFiles(files, limits) {
  for (const body of files.values()) {
    if (body.length > limits.fileBytes) fail('member exceeds the 8 MiB bound');
  }
  const metaEntry = files.get('metadata.txt');
  if (!metaEntry) fail('metadata.txt not found at archive root');
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const metadata = parseMetadata(decoder.decode(metaEntry), limits);
  const indexPath = (metadata.index || 'book/index.gmi').replace(/^\/+/, '');
  const indexEntry = files.get(indexPath);
  if (!indexEntry) fail('index not found: ' + indexPath);
  const indexText = decoder.decode(indexEntry);
  const toc = parseIndex(indexText, limits);

  const chapters = [];
  const images = [];
  for (const [name, body] of files) {
    if (name.toLowerCase().endsWith('.gmi') && name !== indexPath) {
      chapters.push({ name, text: decoder.decode(body) });
    } else if (/\.(jpe?g|png|gif|webp|svg|avif)$/i.test(name)) {
      images.push({ name, bytes: body });
    }
  }
  if (images.length > limits.images) fail('image count bound');
  chapters.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

  let cover = null;
  if (metadata.cover) {
    const coverName = metadata.cover.replace(/^\/+/, '');
    const coverBytes = files.get(coverName);
    if (coverBytes) cover = { name: coverName, bytes: coverBytes };
  }

  return {
    metadata, indexPath, indexText, toc, chapters, images, cover,
    files: [...files.keys()],
    uncompressedBytes: [...files.values()].reduce((sum, body) => sum + body.length, 0),
    title: metadata.title || 'Untitled gpub',
    author: metadata.author || '',
    language: metadata.language || '',
    version: metadata.gpubversion || metadata.version || ''
  };
}

function parseBundleOuter(bytes, limits) {
  // A nested .gpub is itself a ZIP container and can be larger than the
  // per-member limit imposed on files inside an individual Gempub book.
  return parseZip(bytes, { ...limits, fileBytes: limits.zipBytes });
}

function nestedGpubMembers(members, limits) {
  const nested = [...members.entries()]
    .filter(([name]) => name.toLowerCase().endsWith('.gpub'))
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  if (nested.length > limits.bundleBooks) fail('ZIP bundle contains too many .gpub books');
  return nested;
}

async function parseNestedGpubMembers(nested, limits) {
  const books = [];
  let expanded = 0;
  for (const [name, body] of nested) {
    const book = await parseGpub(body, limits);
    expanded += book.uncompressedBytes;
    if (expanded > limits.bundleExpandedBytes) fail('ZIP bundle books exceed the total expanded-size bound');
    books.push({ name, book });
  }
  return books;
}

/** Parse a single .gpub container. */
export async function parseGpub(bytes, limits = GPUB_LIMITS) {
  return parseGpubFiles(await parseZip(bytes, limits), limits);
}

/**
 * Inspect any ZIP input by content: a root metadata.txt identifies a single
 * Gempub; otherwise nested .gpub members identify a bundle.
 */
export async function parseGpubInput(bytes, limits = GPUB_LIMITS) {
  const members = await parseBundleOuter(bytes, limits);
  if (members.has('metadata.txt')) return { kind: 'book', book: parseGpubFiles(members, limits) };
  const nested = nestedGpubMembers(members, limits);
  if (nested.length) return { kind: 'bundle', books: await parseNestedGpubMembers(nested, limits) };
  return { kind: 'book', book: parseGpubFiles(members, limits) };
}

/**
 * Parse a ZIP bundle containing one or more complete .gpub ZIP archives.
 * This is for user-selected collections such as xena-files.zip: each nested
 * book is still independently validated with the same Gempub ZIP limits.
 */
export async function parseGpubBundle(bytes, limits = GPUB_LIMITS) {
  const members = await parseBundleOuter(bytes, limits);
  return parseNestedGpubMembers(nestedGpubMembers(members, limits), limits);
}
