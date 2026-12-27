#!/usr/bin/env node
/** Build an offline XDC edition from the ESP32 CYD SD-card reference. */
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync, unzipSync } from '../vendor/fflate/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT, 'apps/survival-wiki/upstream');
const SD = path.join(SOURCE, 'sdcard');
const XDC = path.join(ROOT, 'survival-wiki.xdc');
const MTIME = new Date('2026-11-17T00:00:00.000Z');
const sha256 = value => createHash('sha256').update(value).digest('hex');
const text = p => readFileSync(p, 'utf8');

const articlesDir = path.join(SD, 'wiki/articles');
const articleFiles = readdirSync(articlesDir).filter(name => name.endsWith('.md')).sort();
if (articleFiles.length !== 118) throw new Error(`Expected 118 source articles, found ${articleFiles.length}`);
const imageDir = path.join(SD, 'wiki/img');
const imageFiles = readdirSync(imageDir).filter(name => /\.jpe?g$/i.test(name)).sort();
if (imageFiles.length !== 22) throw new Error(`Expected 22 source illustrations, found ${imageFiles.length}`);
const referencedImages = new Set();
for (const name of articleFiles) {
  const article = text(path.join(articlesDir, name));
  for (const match of article.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const ref = match[1];
    if (ref.startsWith('img/')) referencedImages.add(`/wiki/${ref}`);
  }
}
const expectedImagePaths = imageFiles.map(name => `/wiki/img/${name}`);
if (JSON.stringify([...referencedImages].sort()) !== JSON.stringify(expectedImagePaths)) {
  throw new Error('Article image references differ from the 22 inspected source illustrations.');
}
const offlineImages = Object.fromEntries(imageFiles.map(name => {
  const bytes = readFileSync(path.join(imageDir, name));
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) throw new Error(`Invalid JPEG source: ${name}`);
  return [`/wiki/img/${name}`, `data:image/jpeg;base64,${bytes.toString('base64')}`];
}));
const fieldGuidePdfPath = path.join(SD, 'library/field-guide/field-guide.pdf');
const fieldGuidePdf = readFileSync(fieldGuidePdfPath);
if (!fieldGuidePdf.subarray(0, 8).toString('latin1').startsWith('%PDF-1.') || !fieldGuidePdf.subarray(-1024).toString('latin1').includes('%%EOF')) {
  throw new Error('Field Guide PDF failed basic header/EOF integrity checks.');
}
const fieldGuidePdfSha256 = sha256(fieldGuidePdf);
const data = Object.create(null);
function addText(url, content) { data[url] = content; }
addText('/wiki/categories.tsv', text(path.join(SD, 'wiki/categories.tsv')));
addText('/wiki/catalog.tsv', text(path.join(SD, 'wiki/catalog.tsv')));
addText('/wiki/search.json', gunzipSync(readFileSync(path.join(SD, 'wiki/search.json.gz'))).toString('utf8'));
const fieldGuideTextDir = path.join(SD, 'library/field-guide');
const fieldGuideTextFiles = readdirSync(fieldGuideTextDir).filter(name => /^\d{4}\.txt$/.test(name)).sort();
if (fieldGuideTextFiles.length !== 10) throw new Error(`Expected 10 Field Guide text parts, found ${fieldGuideTextFiles.length}`);
for (const name of fieldGuideTextFiles) addText(`/library/field-guide/${name}`, text(path.join(fieldGuideTextDir, name)));
const legacyManualPartCount = readdirSync(path.join(SD, 'library/fm21-76')).filter(name => /^\d{4}\.txt$/.test(name)).length;
if (legacyManualPartCount !== 62) throw new Error(`Expected 62 legacy manual text parts, found ${legacyManualPartCount}`);
for (const name of articleFiles) addText(`/wiki/articles/${name}`, text(path.join(articlesDir, name)));
const sourceHash = sha256(Buffer.from(text(path.join(SD, 'web/index.html'))));
let html = text(path.join(SD, 'web/index.html'));
const replacements = [
  [/\s*<link rel="manifest"[^>]*>/, ''],
  [/\s*<link rel="icon"[^>]*>/, ''],
  [/\s*<link rel="apple-touch-icon"[^>]*>/, ''],
  [/<title>Survival Wiki<\/title>/, '<title>Survival Wiki · Offline Field Reference</title>'],
  [/function loadBooks\(\)\{[\s\S]*?\n\}\nfunction cat\(/, `function loadBooks(){return Promise.resolve([{id:'field-guide',title:'Survival Wiki Field Guide (text)',parts:10,source:'Text extracted from the printed Field Guide PDF; not independently safety-reviewed.'}]);}
function cat(`],
  [/function library\(\)\{[\s\S]*?\n\}\nfunction book\(/, `function library(){
  setCrumbs([['Home','#/'],['Library']]);
  document.title='Library - Survival Wiki';
  view.innerHTML='<h1>Library</h1><p class="lede">Offline documents</p><article class="art"><h2>Survival Wiki Field Guide</h2><p>An 85-page print edition of the community guides, with illustrations. The guidance has not been independently safety-reviewed and may be incomplete or outdated. Do not use it instead of current local emergency guidance or trained professional care.</p><p><a class="btn" href="./library/field-guide.pdf">Open or download the Field Guide PDF (about 836 KB)</a></p><p><a class="btn" href="#/book/field-guide/1">Read extracted text (10 parts)</a></p><h2>FM 21-76 scan</h2><p>Not included: the supplied scan itself says reproduction was not permitted by the U.S. Department of the Army, contradicting the catalog public-domain label. Its 62 extracted text parts are also withheld. Rights have not been resolved.</p></article>';
}
function book(`],
  [/function about\(\)\{[\s\S]*?\n\}\n\nfunction imgSrc/, `function about(){
  setCrumbs([['Home','#/'],['About']]);
  document.title='About - Survival Wiki';
  view.innerHTML='<article class="art"><h1>About this offline edition</h1><p class="lede">118 US-oriented community guides, bundled for local reading.</p>'+
    '<p>This portable edition does not connect to an ESP32 board. Mesh chat, maps, GPS, phone tools, and live device status are not included.</p>'+
    '<p>Content is a US-oriented community field reference, not professional medical, emergency, legal, or radio advice. It has not been independently safety-reviewed. Consult current local authorities and trained professionals; contact your local emergency number when needed. Do not delay emergency care to use this app.</p>'+
    '<p>The 22 source illustrations are bundled by request; their individual source and redistribution terms have not been independently verified. The generated 85-page Field Guide PDF and its 10 extracted text parts are included. The 62 extracted FM 21-76 text parts and separate scan are withheld because the scan imprint conflicts with the catalog public-domain label. Read the included CREDITS.md and SAFETY-NOTICE.md.</p></article>';
}

function imgSrc`],
];
for (const [pattern, replacement] of replacements) {
  if (!pattern.test(html)) throw new Error(`Expected upstream source fragment not found: ${pattern}`);
  html = html.replace(pattern, replacement);
}
if (!html.includes('function about(){') || html.includes("fetch('/api/status'")) throw new Error('Server-dependent status endpoint remains in the offline edition.');
html = html.replace('</head>', `<style>
.offline-review-banner{margin:0;padding:.8rem 1rem;background:#7f210f;color:#fff;font-weight:750;border-bottom:3px solid #e2580b}
.tools,a[href="/mesh"],a[href="/map"],a[href="/tools"]{display:none!important}
</style></head>`);
html = html.replace('<main id="view">', '<aside class="offline-review-banner" role="note">UNVERIFIED FIELD REFERENCE · US-oriented · Not medical or emergency-care guidance. Check current local authorities and seek professional help; do not delay emergency services.</aside>\n<main id="view">');
html = html.replace('<script>\n(function(){', '<script src="./offline-data.js"></script>\n<script>\n(function(){');
if (!html.includes('<script src="./offline-data.js"></script>')) throw new Error('Could not inject the local data script.');

const manifest = `name = "Survival Wiki · Offline Field Reference"
description = "118 US-oriented community survival guides, packaged for offline reading. Not professionally safety-reviewed; consult local authorities and trained professionals. Board-only mesh, maps and tools are not included."
source_code_url = "https://github.com/shdwelf/Html5"
`;
const credits = `# Survival Wiki · portable edition credits\n\nThis app adapts the SD-card web reference from [everyday3d/esp32-cyd-survival-wiki](https://github.com/everyday3d/esp32-cyd-survival-wiki), pinned to commit \`41ce99ade2e6c3778623083d9e0f374f32d50379\`. The upstream project identifies Everyday3D / BoxerDawg 3D and licenses its software and associated documentation under the included MIT license. The 118 Markdown guides, their category/catalog/search text are carried with that notice.\n\nThe generated Survival Wiki Field Guide PDF is included by request. It is an 85-page ReportLab file dated 2026-10-18 and embeds 22 illustrations. The guide's advice was not independently safety-reviewed; per-image rights are not independently documented. Inclusion is not a separate rights clearance. The source catalog labels the 1992 US Army FM 21-76 public domain, but the supplied 233-page scan has a contradictory reproduction notice on its opening pages. That scan is withheld until the conflict is resolved. Ten text parts extracted from the generated Field Guide are included with the PDF. The 62 text parts extracted from the FM 21-76 scan remain withheld pending rights resolution and a separate review of the dated 1992 recommendations.\n\nThe 22 source JPEG illustrations are included in local offline data at the user's explicit direction. The upstream software MIT notice does not establish individual image authorship or redistribution terms, and no independent rights clearance was performed. Inclusion is not rights clearance.\n\nChanges for this portable edition: source pages, search data, and 22 referenced illustrations are embedded in \`offline-data.js\`; the generated Field Guide PDF and its 10 text parts are included under \`library/\`; server-dependent status is removed; board-only routes are hidden; a persistent safety notice remains.\n`;
const safety = `# Safety and scope notice\n\nThis is an unverified, US-oriented community reference, not medical advice, emergency instructions, legal advice, or radio-regulatory guidance. The text was not independently checked against current clinical or civil-authority guidance. It includes first-aid, child-care, poisoning, radio, water-treatment, weather, and other consequential material; users must not treat inclusion as validation. Follow current local emergency guidance, call your local emergency number when appropriate, and seek trained professional help. Never delay emergency care to consult this offline archive. US-specific numbers, units, and radio rules may not apply elsewhere.\n\nThe original ESP32 CYD device offers server-backed mesh/map/tools features and live status. Those capabilities are not present here. The 22 JPEGs, generated Field Guide PDF, and its 10 extracted text parts are bundled by request while per-image source/licensing terms remain unverified; inclusion is not a rights opinion. The FM 21-76 scan and its 62 extracted text parts are withheld pending resolution of the contradictory reproduction statement and separate safety review.\n`;
const provenance = {
  schema: 1,
  source: 'https://github.com/everyday3d/esp32-cyd-survival-wiki',
  sourceCommit: '41ce99ade2e6c3778623083d9e0f374f32d50379',
  sourceWebIndexSha256: sourceHash,
  articles: articleFiles.length,
  extractedTextParts: fieldGuideTextFiles.length,
  includedFieldGuideTextParts: fieldGuideTextFiles.length,
  excludedManualTextParts: legacyManualPartCount,
  includedImageFiles: imageFiles.length,
  excludedImageFiles: 0,
  includedPdfFiles: 1,
  excludedPdfFiles: 1,
  pdfs: [{ path: 'library/field-guide.pdf', sha256: fieldGuidePdfSha256, bytes: fieldGuidePdf.length, pages: 85, title: 'Survival Wiki Field Guide (all articles)', embeddedIllustrationOperations: 22 }],
  textExtracts: [{ includedDirectory: 'library/field-guide', includedParts: fieldGuideTextFiles.length, excludedLegacyDirectory: 'library/fm21-76', excludedLegacyParts: legacyManualPartCount }],
  excludedPdfs: [{ sourcePath: 'library/fm21-76/fm21-76.pdf', sha256: '8498a427a6338156fa0b7c0ad4aeaeba6ff57106d6cc652efd0df643a688a481', bytes: 3023620, pages: 233, reason: 'The scanned PDF itself says reproduction was not permitted by the U.S. Department of the Army, conflicting with the source catalog’s public-domain label.' }],
  assetRightsNote: "Source illustrations and generated guide PDF included by request; individual image redistribution terms were not independently established. See CREDITS.md.",
  externalNetworkResources: 0,
};
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="20" fill="#1c2a22"/><path d="M20 69 48 19l28 50H20Z" fill="none" stroke="#ff7a2e" stroke-width="6" stroke-linejoin="round"/><path d="M34 55h28M48 33v36" stroke="#e6ece2" stroke-width="4" stroke-linecap="round"/><circle cx="48" cy="48" r="39" fill="none" stroke="#e6ece2" stroke-width="2"/></svg>`;
const outputs = new Map([
  ['index.html', Buffer.from(html)],
  ['offline-data.js', Buffer.from(`window.OFFLINE=${JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')};window.OFFLINE_IMG=${JSON.stringify(offlineImages).replace(/</g, '\\u003c')};`) ],
  ['library/field-guide.pdf', Buffer.from(fieldGuidePdf)],
  ['manifest.toml', Buffer.from(manifest)],
  ['icon.svg', Buffer.from(icon)],
  ['CREDITS.md', Buffer.from(credits)],
  ['SAFETY-NOTICE.md', Buffer.from(safety)],
  ['provenance.json', Buffer.from(JSON.stringify(provenance, null, 2) + '\n')],
  ['UPSTREAM-LICENSE.txt', Buffer.from(text(path.join(SOURCE, 'LICENSE')))],
]);
const archiveInput = Object.fromEntries([...outputs].map(([name, bytes]) => [name, [new Uint8Array(bytes), { level: 9, mtime: MTIME }]]));
const archiveBytes = zipSync(archiveInput, { level: 9, mtime: MTIME });
const archive = unzipSync(archiveBytes);
for (const [name, bytes] of outputs) if (!Buffer.from(archive[name]).equals(bytes)) throw new Error(`Archive round-trip mismatch: ${name}`);
writeFileSync(XDC, archiveBytes);
console.log(`Survival Wiki XDC manual-text phase: ${archiveBytes.length.toLocaleString('en-US')} bytes; ${articleFiles.length} guides, ${imageFiles.length} embedded illustrations, 1 Field Guide PDF and 10 associated text parts included; disputed FM 21-76 scan and 62 derived text parts withheld.`);
if (!archive['index.html'] || !archive['manifest.toml'] || !archive['offline-data.js']) throw new Error('Invalid Survival Wiki XDC.');
