// SPDX-License-Identifier: GPL-2.0-only
// Bounded text derivatives, NOT ports of Calibre/LibreOffice/Kindle DRM.
import { BOOK_LIMITS, unpackBook, normalizeText, markupText } from './core.js';
const utf8 = bytes => new TextDecoder('utf-8', { fatal: true }).decode(bytes);
function xml(bytes) {
  const text = utf8(bytes);
  if (/<!DOCTYPE|<!ENTITY/iu.test(text)) throw new Error('DTDs/entities are refused.');
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Malformed document XML.');
  return doc;
}
function documentText(doc, paragraphName, wordName) {
  const paragraphs = [...doc.getElementsByTagNameNS('*', paragraphName)];
  const text = paragraphs.map(paragraph => {
    if (!wordName) return paragraph.textContent;
    let result = '';
    const visit = node => {
      if (node.nodeType !== 1) return;
      if (node.localName === wordName) result += node.textContent;
      else if (node.localName === 'tab') result += '\t';
      else if (node.localName === 'br' || node.localName === 'line-break') result += '\n';
      else for (const child of node.children) visit(child);
    };
    visit(paragraph); return result;
  }).join('\n');
  return normalizeText(text);
}
export function readOffice(bytes, kind) {
  // OLE/CFB encrypted DOCX does not have a valid ZIP directory and is refused.
  const files = unpackBook(bytes);
  if (kind === 'docx') {
    if (!files['[Content_Types].xml'] || !files['word/document.xml']) throw new Error('Missing DOCX package/document XML.');
    return { text: documentText(xml(files['word/document.xml']), 'p', 't'), warning: 'DOCX body text only. Tables flattened; tracked-change semantics, fields, images, equations, macros, footnotes, styles and pagination are not retained.' };
  }
  if (!files.mimetype || utf8(files.mimetype).trim() !== 'application/vnd.oasis.opendocument.text' || !files['content.xml']) throw new Error('Missing ODT mimetype/content XML.');
  if (files['META-INF/manifest.xml'] && /encryption-data/iu.test(utf8(files['META-INF/manifest.xml']))) throw new Error('Encrypted ODT is unsupported.');
  const doc = xml(files['content.xml']);
  // ODT headings and paragraphs are emitted in document order, never live HTML.
  const parts = [];
  const visit = node => { if (node.nodeType !== 1) return; if (['p', 'h'].includes(node.localName)) parts.push(node.textContent); else for (const child of node.children) visit(child); };
  const body = doc.getElementsByTagNameNS('*', 'text')[0]; if (!body) throw new Error('Missing ODT text body.'); visit(body);
  return { text: normalizeText(parts.join('\n')), warning: 'ODT body text only. Images, formulas, layout, list numbering, annotations and styles are not retained.' };
}
/** Plain RTF text: bounded group stack, skipped destinations, Unicode escapes. No objects/fields loaded. */
export function readRtf(bytes) {
  if (bytes.length > BOOK_LIMITS.entry) throw new Error('RTF text input limit is 8 MiB.');
  const source = new TextDecoder('windows-1252').decode(bytes);
  if (!/^\{\\rtf1\b/u.test(source)) throw new Error('Missing RTF1 signature.');
  const stack = [], hidden = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'objdata', 'field', 'fldinst', 'fldrslt', 'header', 'footer', 'filetbl', 'datastore', 'themedata', 'xmlopen', 'xmlattrname', 'xmlattrvalue', 'listtable', 'listoverridetable']);
  let state = { skip: false, uc: 1 }, text = '', fallback = 0, ended = false;
  const emit = value => { if (!state.skip) { if (fallback) fallback--; else { text += value; if (text.length > BOOK_LIMITS.text) throw new Error('RTF exceeds 300,000 output characters.'); } } };
  for (let at = 0; at < source.length;) {
    const c = source[at++];
    if (c === '{') { if (ended || stack.length >= 128) throw new Error('RTF group depth/trailing data refused.'); stack.push(state); state = { ...state }; continue; }
    if (c === '}') { if (!stack.length) throw new Error('Unbalanced RTF.'); state = stack.pop(); if (!stack.length) ended = true; continue; }
    if (ended) { if (!/\s/u.test(c)) throw new Error('Unexpected trailing RTF data.'); continue; }
    if (c === '\r' || c === '\n') continue;
    if (c !== '\\') { emit(c); continue; }
    const control = source[at++];
    if (!control) throw new Error('Truncated RTF escape.');
    if (['\\', '{', '}'].includes(control)) { emit(control); continue; }
    if (control === '*') { state.skip = true; continue; }
    if (control === "'") { const hex = source.slice(at, at + 2); if (!/^[\da-f]{2}$/iu.test(hex)) throw new Error('Invalid RTF hex escape.'); emit(new TextDecoder('windows-1252').decode(Uint8Array.of(parseInt(hex, 16)))); at += 2; continue; }
    if (!/[a-z]/iu.test(control)) { if (control === '~') emit(' '); if (control === '_') emit('-'); continue; }
    at--;
    const match = /^([a-z]+)(-?\d+)? ?/iu.exec(source.slice(at));
    if (!match || match[0].length > 80) throw new Error('Invalid RTF control word.'); at += match[0].length;
    const word = match[1].toLowerCase(), value = match[2] === undefined ? null : Number(match[2]);
    if (hidden.has(word)) state.skip = true;
    else if (word === 'bin') { if (!Number.isSafeInteger(value) || value < 0 || at + value > source.length) throw new Error('Invalid RTF binary length.'); at += value; }
    else if (word === 'uc') { if (!Number.isInteger(value) || value < 0 || value > 16) throw new Error('Invalid RTF Unicode fallback.'); state.uc = value; }
    else if (word === 'u') { if (!Number.isInteger(value) || value < -32768 || value > 65535) throw new Error('Invalid RTF Unicode escape.'); if (!state.skip) { text += String.fromCharCode(value & 65535); fallback = state.uc; } }
    else if (['par', 'line', 'page'].includes(word)) emit('\n');
    else if (word === 'tab') emit('\t');
    else if (word === 'ansicpg' && value !== 1252) throw new Error('Only Windows-1252 RTF byte escapes are supported; use Unicode or an authorized export.');
  }
  if (stack.length || !ended) throw new Error('Unbalanced/truncated RTF.');
  return { text: normalizeText(text), warning: 'RTF plain text derivative only; tables, fields, drawings, objects, fonts, styles and pagination are omitted. Embedded objects are not executed.' };
}
/** PalmDOC LZ77, exact backreferences with overlapping-copy semantics and output cap. */
export function palmDocInflate(input, limit = BOOK_LIMITS.entry) {
  const output = new Uint8Array(Math.min(limit, BOOK_LIMITS.entry)); let used = 0;
  const add = byte => { if (used >= output.length) throw new Error('PalmDOC record expansion limit exceeded.'); output[used++] = byte; };
  for (let at = 0; at < input.length;) {
    const byte = input[at++];
    if (byte >= 1 && byte <= 8) { if (at + byte > input.length) throw new Error('Truncated PalmDOC literal.'); for (let n = 0; n < byte; n++) add(input[at++]); }
    else if (byte <= 0x7f) add(byte);
    else if (byte >= 0xc0) { add(32); add(byte ^ 0x80); }
    else { if (at >= input.length) throw new Error('Truncated PalmDOC backreference.'); const pair = (byte << 8) | input[at++], distance = (pair & 0x3fff) >>> 3, length = (pair & 7) + 3; if (!distance || distance > used) throw new Error('Invalid PalmDOC backreference.'); for (let n = 0; n < length; n++) add(output[used - distance]); }
  }
  return output.slice(0, used);
}
export function readPalmBook(bytes) {
  if (bytes.length < 96) throw new Error('Truncated Palm database.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), type = new TextDecoder('ascii').decode(bytes.subarray(60, 68)), count = view.getUint16(76);
  if (!['BOOKMOBI', 'TEXtREAd'].includes(type)) throw new Error('Not a MOBI/PalmDOC ebook. PRC/PDB are container families, not necessarily books.');
  if (count < 2 || count > BOOK_LIMITS.entries || 78 + count * 8 > bytes.length) throw new Error('Palm record count/directory limit exceeded.');
  const offsets = Array.from({ length: count }, (_, i) => view.getUint32(78 + i * 8));
  if (offsets.some((value, i) => value < 78 + count * 8 || value >= bytes.length || i && value <= offsets[i - 1])) throw new Error('Invalid/overlapping Palm record offsets.');
  const record = i => bytes.subarray(offsets[i], offsets[i + 1] ?? bytes.length), header = record(0);
  if (header.length < 16) throw new Error('Truncated PalmDOC header.');
  const h = new DataView(header.buffer, header.byteOffset, header.byteLength), compression = h.getUint16(0), length = h.getUint32(4), records = h.getUint16(8);
  if (h.getUint16(12)) throw new Error('Encrypted/DRM-protected Palm/MOBI books are refused.');
  if (![1, 2].includes(compression)) throw new Error('Only uncompressed/PalmDOC MOBI text is implemented. HUFF/CDIC needs a separately verified decoder; no conversion performed.');
  if (!length || length > BOOK_LIMITS.entry || records < 1 || records >= count) throw new Error('Palm text size/record count limit exceeded.');
  let encoding = 'windows-1252', title = new TextDecoder('windows-1252').decode(bytes.subarray(0, 32)).replace(/\0.*$/u, '');
  if (type === 'BOOKMOBI') {
    if (header.length < 132 || new TextDecoder('ascii').decode(header.subarray(16, 20)) !== 'MOBI' || h.getUint32(20) < 116 || h.getUint32(20) + 16 > header.length) throw new Error('Invalid MOBI header.');
    if (h.getUint32(36) >= 8) throw new Error('KF8/AZW3 is not MOBI6. Its skeleton/fragment decoder is not bundled; use an authorized EPUB/PDF export.');
    const codepage = h.getUint32(28); if (![1252, 65001].includes(codepage)) throw new Error('Unsupported MOBI text encoding.'); encoding = codepage === 65001 ? 'utf-8' : 'windows-1252';
    if (h.getUint32(20) >= 228 && h.getUint32(240) !== 0) throw new Error('MOBI trailing-data flags are not yet supported.');
    const start = h.getUint32(84), size = h.getUint32(88); if (size > 2000 || start + size > header.length) throw new Error('Invalid MOBI title bounds.');
    if (size) title = new TextDecoder(encoding, { fatal: true }).decode(header.subarray(start, start + size));
  }
  const parts = []; let expanded = 0;
  for (let i = 1; i <= records; i++) { const data = compression === 1 ? record(i) : palmDocInflate(record(i), Math.min(BOOK_LIMITS.entry, length - expanded)); expanded += data.length; if (expanded > length || expanded > BOOK_LIMITS.entry) throw new Error('Palm text expansion exceeds declared length.'); parts.push(data); }
  if (expanded !== length) throw new Error('Palm text length disagrees with records.');
  const data = new Uint8Array(expanded); let at = 0; for (const part of parts) { data.set(part, at); at += part.length; }
  const text = new TextDecoder(encoding, { fatal: true }).decode(data);
  return { title: title.slice(0, 200), text: type === 'BOOKMOBI' ? markupText(text) : normalizeText(text), warning: 'DRM-free MOBI6/PalmDOC text only (raw or PalmDOC compression). Images, original layout, indexes and links omitted. Not KF8, KFX, HUFF/CDIC or an arbitrary PDB decoder.' };
}
export function readTextArchive(bytes, kind) {
  const files = unpackBook(bytes), pattern = kind === 'txtz' ? /\.(?:txt|md|markdown)$/iu : /\.(?:html?|xhtml)$/iu;
  const names = Object.keys(files).filter(name => pattern.test(name)).sort();
  if (names.length !== 1) throw new Error('HTMLZ/TXTZ browser route requires exactly one text document; ambiguous multi-document ordering is refused.');
  const text = utf8(files[names[0]]);
  return { text: kind === 'txtz' ? normalizeText(text) : markupText(text), warning: 'Single-document HTMLZ/TXTZ text only. Embedded images, CSS and archive metadata are not retained.' };
}
