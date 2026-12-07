/** Authored bounded suite/file adapters. No supplied function is executed here.
 * Browser demonstrations are not original Unix/X11 ports or security approval. */
import { createAcmeCore } from './acme-core.mjs';
const core = createAcmeCore();
export const SUITE_LIMITS = Object.freeze({ text: 65536, lines: 4096, textFileBytes: 262144, collectionFileBytes: 2 * 1024 * 1024, notes: 256, noteText: 120, vectorField: 128, selfBytes: 16 * 1024 * 1024 });
export function suiteText(value, maximum = SUITE_LIMITS.text) {
  if (typeof value !== 'string' || value.length > maximum) throw Error('Text exceeds its supported bound.');
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value)) throw Error('Control characters other than tab/CR/LF require a byte operation.');
  for (const c of value) { const point = c.codePointAt(0); if (point >= 0xd800 && point <= 0xdfff) throw Error('Unpaired surrogate refused; no lossy replacement.'); }
  if (value.split(/\r\n?|\n/u).length > SUITE_LIMITS.lines) throw Error('At most 4,096 text lines.');
  return value;
}
export function reverseParagraphs(value) {
  const text = suiteText(value).replace(/\r\n?/gu, '\n'), trailing = text.endsWith('\n');
  const body = trailing ? text.slice(0, -1) : text;
  // Two or more LF delimit paragraphs; delimiters normalize to exactly two LF.
  return body.split(/\n{2,}/u).reverse().join('\n\n') + (trailing ? '\n' : '');
}
export function meanMoon(date) {
  const civil = core.civil(date);
  if (civil.year < 1900 || civil.year > 2099) throw Error('The illustrative mean-lunation model is limited to 1900–2099.');
  const periodDays = 29.530588853;
  // A fixed reference new moon, not a live ephemeris. Always sample noon UTC.
  const days = civil.epochDay + 0.5 - Date.UTC(2000, 0, 6, 18, 14) / 86400000;
  const phase = ((days / periodDays) % 1 + 1) % 1;
  const names = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
  return { date, sample: date + 'T12:00:00Z', phase, illuminationPercent: (1 - Math.cos(phase * Math.PI * 2)) * 50, name: names[Math.round(phase * 8) % 8], periodDays, model: 'illustrative mean lunation, not an ephemeris' };
}
export function generateLyrics(pools, count, random = Math.random) {
  if (!/^[2-5]$/u.test(count) || !Array.isArray(pools) || pools.length !== 6 || pools.some(a => !Array.isArray(a) || !a.length || a.length > 16 || a.some(s => typeof s !== 'string' || s.length > 200))) throw Error('Use two to five verses and the six retained finite line pools.');
  const pick = a => { const r = random(); if (!Number.isFinite(r) || r < 0 || r >= 1) throw Error('Toy random source refused.'); return a[Math.floor(r * a.length)]; };
  const chorus = '[CHORUS]\n' + pools.slice(2).map(pick).join('\n') + '\n';
  let text = 'TITLE: Lonesome ACME Highway\nARTIST: The Unix Drifters\n\n';
  for (let i = 0; i < Number(count); i++) {
    text += `[VERSE ${i + 1}]\n${pick(pools[0])},\n${pick(pools[1])}.\n${pick(pools[0])},\n${pick(pools[1])}.\n\n`;
    if (i === 0 || i === Number(count) - 1) text += chorus + '\n';
  }
  return suiteText(text);
}
const keys = (value, expected) => value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join('|') === [...expected].sort().join('|');
const BUFFER_NAMES = Object.freeze(['scratch.txt', 'notes.md', 'script.sh']);
const INITIAL = '/* ACME local editor — plaintext session memory */\n\nThree independent buffers. Nothing is automatically saved.\nUse explicit UTF-8 files or a plaintext buffers JSON file.\n';
export function createAcmeSession() {
  let buffers = { 'scratch.txt': INITIAL, 'notes.md': '', 'script.sh': '' }, notes = Object.create(null);
  function setBuffer(name, text) { if (!BUFFER_NAMES.includes(name)) throw Error('Unknown buffer.'); buffers[name] = suiteText(text); }
  function setNote(date, text) {
    core.civil(date); suiteText(text, SUITE_LIMITS.noteText);
    if (/[\r\n]/u.test(text)) throw Error('Calendar notes are single-line text.');
    if (text && !Object.hasOwn(notes, date) && Object.keys(notes).length >= SUITE_LIMITS.notes) throw Error('At most 256 dated notes.');
    if (text) notes[date] = text; else delete notes[date];
  }
  function importBuffers(text) {
    suiteText(text, SUITE_LIMITS.collectionFileBytes); const value = JSON.parse(text);
    if (!keys(value, ['schema', 'buffers']) || value.schema !== 'acme-editor-buffers/1' || !keys(value.buffers, BUFFER_NAMES)) throw Error('Expected exactly the three named acme-editor-buffers/1 plaintext buffers.');
    const next = {};
    for (const name of BUFFER_NAMES) next[name] = suiteText(value.buffers[name]);
    buffers = next; // Atomic: no accepted prefix after a later failure.
  }
  function importNotes(text) {
    suiteText(text, SUITE_LIMITS.collectionFileBytes); const value = JSON.parse(text);
    if (!keys(value, ['schema', 'notes']) || value.schema !== 'acme-calendar-notes/1' || !Array.isArray(value.notes) || value.notes.length > SUITE_LIMITS.notes) throw Error('Expected bounded acme-calendar-notes/1 plaintext notes.');
    const next = Object.create(null);
    for (const row of value.notes) {
      if (!keys(row, ['date', 'text']) || typeof row.date !== 'string' || Object.hasOwn(next, row.date)) throw Error('Duplicate/invalid dated note.');
      core.civil(row.date); suiteText(row.text, SUITE_LIMITS.noteText);
      if (!row.text || /[\r\n]/u.test(row.text)) throw Error('Imported notes must be nonempty single-line text.');
      next[row.date] = row.text;
    }
    notes = next;
  }
  return Object.freeze({ bufferNames: BUFFER_NAMES, setBuffer, setNote, importBuffers, importNotes,
    getBuffer(name) { if (!BUFFER_NAMES.includes(name)) throw Error('Unknown buffer.'); return buffers[name]; },
    getNotes() { return { ...notes }; },
    exportBuffers() { return JSON.stringify({ schema: 'acme-editor-buffers/1', buffers: { ...buffers } }, null, 2) + '\n'; },
    exportNotes() { return JSON.stringify({ schema: 'acme-calendar-notes/1', notes: Object.keys(notes).sort().map(date => ({ date, text: notes[date] })) }, null, 2) + '\n'; },
    clear() { buffers = { 'scratch.txt': INITIAL, 'notes.md': '', 'script.sh': '' }; notes = Object.create(null); },
  });
}
export function serverConfig(kind, fields) {
  if (!['thttpd', 'mini_httpd'].includes(kind) || !keys(fields, ['port', 'root', 'cgi', 'throttleFile', 'chroot']) || typeof fields.chroot !== 'boolean') throw Error('Unsupported local configuration.');
  if (typeof fields.port !== 'string' || !/^[1-9][0-9]{0,4}$/u.test(fields.port) || Number(fields.port) < 1024 || Number(fields.port) > 65535) throw Error('Choose a nonprivileged integer port, 1024–65535.');
  const path = value => typeof value === 'string' && value.length <= 240 && /^\/(?:[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\/?)+$/u.test(value);
  if (!path(fields.root) || (fields.throttleFile !== '' && !path(fields.throttleFile))) throw Error('Use a bounded absolute ASCII path without spaces, comments or dot segments.');
  if (typeof fields.cgi !== 'string' || fields.cgi.length > 120 || (fields.cgi !== '' && !/^[A-Za-z0-9_.*?\/|-]+$/u.test(fields.cgi))) throw Error('CGI pattern contains unsupported characters.');
  if (kind === 'mini_httpd' && fields.throttleFile !== '') throw Error('mini_httpd does not accept the thttpd throttles-file option.');
  return `# ${kind}.conf — LOCAL TEXT ONLY; no server was started or tested.\n# Review filesystem, privileges, CGI, jail and installed-version syntax externally.\n# Loopback-only bind; this is not a deployment/security recommendation.\nhost=127.0.0.1\nport=${fields.port}\ndir=${fields.root}\n${fields.cgi ? 'cgipat=' + fields.cgi + '\n' : '# CGI pattern intentionally omitted.\n'}${fields.chroot ? 'chroot' : 'nochroot'}\nuser=nobody\n${fields.throttleFile ? 'throttles=' + fields.throttleFile + '\n' : ''}`;
}
const xmlEscape = text => String(text).replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
export function vectorArt(kind, first, second, hazard = 'crypto') {
  for (const text of [first, second]) { suiteText(text, SUITE_LIMITS.vectorField); if (/[\r\n\t]/u.test(text)) throw Error('Vector fields are single-line text.'); }
  if (!['nameplate', 'dot_crypto', 'disk', 'cd_cover'].includes(kind) || !['crypto', 'radioactive'].includes(hazard)) throw Error('Unsupported novelty SVG template; no PostScript or IDs are generated.');
  const sizes = { nameplate: [600, 250], dot_crypto: [400, 400], disk: [400, 420], cd_cover: [450, 450] }, [width, height] = sizes[kind];
  const shape = (tag, attrs) => ({ tag, attrs }), text = (value, x, y, size, fill = '#171717') => ({ tag: 'text', attrs: { x, y, 'text-anchor': 'middle', 'font-family': 'monospace', 'font-size': size, fill }, text: value });
  let elements;
  if (kind === 'nameplate') elements = [shape('rect', { width, height, fill: '#e5e5e5', stroke: '#171717', 'stroke-width': 8 }), shape('rect', { x: 20, y: 20, width: 560, height: 210, fill: 'none', stroke: '#171717', 'stroke-width': 3 }), text(first, 300, 110, 32), text(second, 300, 165, 20)];
  else if (kind === 'dot_crypto') elements = [shape('rect', { x: 65, y: 65, width: 270, height: 270, transform: 'rotate(45 200 200)', fill: hazard === 'crypto' ? '#f59e0b' : '#f87171', stroke: '#171717', 'stroke-width': 6 }), text(hazard === 'crypto' ? 'CRYPTO' : 'RADIOACTIVE', 200, 175, 28), text(first, 200, 220, 20), text(second, 200, 255, 16)];
  else if (kind === 'disk') elements = [shape('rect', { width, height, rx: 12, fill: '#262626' }), shape('rect', { x: 80, y: 0, width: 240, height: 120, fill: '#d4d4d4' }), shape('rect', { x: 40, y: 150, width: 320, height: 230, rx: 6, fill: '#f8fafc' }), shape('line', { x1: 40, y1: 190, x2: 360, y2: 190, stroke: '#3b82f6', 'stroke-width': 15 }), text(first, 200, 245, 22), text(second, 200, 290, 16)];
  else elements = [shape('rect', { width, height, fill: '#1e1e1e', stroke: '#525252', 'stroke-width': 4 }), shape('circle', { cx: 225, cy: 225, r: 180, fill: 'none', stroke: '#f59e0b', 'stroke-width': 2 }), text(first, 225, 205, 25, '#f59e0b'), text(second, 225, 260, 18, '#d4d4d4')];
  elements.push(text('NOVELTY / NOT CERTIFIED', width / 2, height - 15, 12, kind === 'cd_cover' ? '#d4d4d4' : '#92400e'));
  return { width, height, elements };
}
export function serializeVector(art) {
  // Only trees returned by vectorArt, never imported SVG/JSON trees, enter here.
  if (!art || ![400, 450, 600].includes(art.width) || ![250, 400, 420, 450].includes(art.height) || !Array.isArray(art.elements) || art.elements.length > 8) throw Error('Unsupported fixed SVG tree.');
  const allowed = new Set(['x', 'y', 'width', 'height', 'rx', 'cx', 'cy', 'r', 'x1', 'x2', 'y1', 'y2', 'fill', 'stroke', 'stroke-width', 'transform', 'text-anchor', 'font-family', 'font-size']);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${art.width}" height="${art.height}" viewBox="0 0 ${art.width} ${art.height}">` + art.elements.map(node => {
    if (!['rect', 'line', 'circle', 'text'].includes(node.tag) || !node.attrs || Object.entries(node.attrs).some(([k, v]) => !allowed.has(k) || !/^[A-Za-z0-9#()., -]+$/u.test(String(v)))) throw Error('Unsupported fixed SVG shape/attribute.');
    const attributes = Object.entries(node.attrs).map(([k, v]) => ' ' + k + '="' + xmlEscape(v) + '"').join('');
    if (node.tag === 'text') return '<text' + attributes + '>' + xmlEscape(suiteText(node.text, SUITE_LIMITS.vectorField)) + '</text>';
    if (Object.hasOwn(node, 'text')) throw Error('Unexpected shape text.');
    return '<' + node.tag + attributes + '/>';
  }).join('') + '</svg>\n';
}
