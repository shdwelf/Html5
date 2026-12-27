#!/usr/bin/env node
/**
 * Regenerate the independent inline book and a real, deterministic Webxdc ZIP.
 * The former name+NUL+content container was not a ZIP and could not be installed
 * as Webxdc. Retain the canonical book; never hand-edit either output.
 *
 *   node tools/build_greeran_book.mjs
 *   node tools/build_greeran_book.mjs --check
 *
 * No network, wallet access, source execution or unpublished local-vault export.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from '../vendor/fflate/index.mjs';
import { buildWaxWalletAudit } from './audit-wax-wallet.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const checkOnly = process.argv.includes('--check');
// This is fixed ZIP metadata for reproducibility, not an acquisition clock.
const mtime = new Date('2026-11-17T00:00:00Z');

const book = read('greeran-book.html').toString('utf8');
const css = read('css/greeran-book.css').toString('utf8');
const js = read('js/greeran-book.js').toString('utf8');
const LINK = '  <link rel="stylesheet" href="./css/greeran-book.css" />';
const SCRIPT = '  <script src="./js/greeran-book.js"></script>';
for (const tag of [LINK, SCRIPT]) {
  if (book.split(tag).length !== 2) throw new Error(`Expected one canonical inline target: ${tag.trim()}`);
}
const inlined = book
  .replace(LINK, `  <style>\n${css}\n</style>`)
  .replace(SCRIPT, `  <script>\n${js}\n</script>`);

// Refuse to distribute changed attachment bytes or stale evidence identities.
buildWaxWalletAudit({ check: true });
const manifest = JSON.parse(read('docs/research/wax-ypfaw-wam/evidence-manifest.json'));
const evidence = [...manifest.files.map(({ path }) => path), 'docs/research/wax-ypfaw-wam/evidence-manifest.json', 'tools/audit-wax-wallet.mjs'];
const payload = {
  'index.html': Buffer.from(inlined),
  // The canonical bibliography links back to this name, so keep an exact alias.
  'greeran-book-inlined.html': Buffer.from(inlined),
  'greeran-book-bibliography.html': read('greeran-book-bibliography.html'),
  'docs/greeran-book-research-chronology.md': read('docs/greeran-book-research-chronology.md'),
  'manifest.toml': Buffer.from('name = "The Greeran Book"\nsource_code_url = "https://github.com/shdwelf/Html5"\n'),
  'icon.png': read('icon.png'),
  'LICENSE': read('LICENSE'),
  'PACKAGE-NOTES.txt': Buffer.from('The Greeran Book\n\nThis ZIP contains the inline book, bibliography, chronological research notes, and retained WAX wallet report/evidence at their original relative paths. The notes are a working research log, not approved memoir prose. No browser-local draft-vault data, connected-app data, wallet keys or signing capability is exported.\n\nExternal sources and the older linked site exhibits/resources still require the full repository or an explicit online visit. They are not all embedded here. Source acquisition times, provider truth and a physical Webxdc host are not authenticated by this package.\n'),
};
for (const path of evidence) {
  if ((!path.startsWith('docs/') && path !== 'tools/audit-wax-wallet.mjs') || path.includes('..') || Object.hasOwn(payload, path)) {
    throw new Error(`Unexpected or duplicate retained evidence path: ${path}`);
  }
  payload[path] = read(path);
}
const entries = Object.fromEntries(Object.keys(payload).sort().map((path) => [path, [payload[path], { level: 9, mtime }]]));
const xdc = Buffer.from(zipSync(entries, { level: 9, mtime }));
const targets = [['greeran-book-inlined.html', Buffer.from(inlined)], ['greeran-book.xdc', xdc]];
let drift = 0;
for (const [path, want] of targets) {
  const have = read(path);
  if (have.equals(want)) console.log(`up to date  ${path} (${want.length} bytes; sha256 ${sha256(want)})`);
  else if (checkOnly) { console.error(`STALE       ${path} (${have.length} bytes; expected ${want.length})`); drift++; }
  else { writeFileSync(join(root, path), want); console.log(`wrote       ${path} (${want.length} bytes; sha256 ${sha256(want)})`); }
}
if (checkOnly && drift) throw new Error(`${drift} stale book artifacts; run node tools/build_greeran_book.mjs`);
