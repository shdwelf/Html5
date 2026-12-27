import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { unzipSync } from '../vendor/fflate/index.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

test('portable Survival Wiki XDC is reproducible and records the staged image, PDF, and manual-text decisions', () => {
  execFileSync(process.execPath, ['scripts/build-survival-wiki-xdc.mjs'], { cwd: new URL('..', import.meta.url), stdio: 'pipe' });
  const first = read('survival-wiki.xdc');
  execFileSync(process.execPath, ['scripts/build-survival-wiki-xdc.mjs'], { cwd: new URL('..', import.meta.url), stdio: 'pipe' });
  const second = read('survival-wiki.xdc');
  assert.equal(hash(first), hash(second), 'fixed timestamps and ordered inputs produce identical archives');
  const archive = unzipSync(first);
  const paths = Object.keys(archive);
  assert.ok(paths.includes('index.html') && paths.includes('manifest.toml') && paths.includes('offline-data.js'));
  assert.ok(paths.includes('UPSTREAM-LICENSE.txt') && paths.includes('CREDITS.md') && paths.includes('SAFETY-NOTICE.md') && paths.includes('provenance.json'));
  assert.ok(paths.every(name => !name.startsWith('/') && !name.split('/').includes('..')));
  assert.ok(paths.every(name => !/\.(?:jpe?g|png|gz)$/i.test(name)), 'source images are embedded in the local data script and source gzip archives are excluded');
  assert.deepEqual(paths.filter(name => /\.pdf$/i.test(name)), ['library/field-guide.pdf']);
  assert.ok(paths.every(name => !/^library\/(?:field-guide|fm21-76)\/(?:\d{4}\.txt|fm21-76\.pdf)$/.test(name)), 'extracted manual parts and disputed FM 21-76 scan are withheld');
  const offline = Buffer.from(archive['offline-data.js']).toString();
  const contents = JSON.parse(offline.match(/^window\.OFFLINE=(\{.*\});window\.OFFLINE_IMG=/s)[1]);
  const imageMap = JSON.parse(offline.match(/window\.OFFLINE_IMG=(\{.*\});$/s)[1]);
  const imagePaths = Object.keys(imageMap).sort();
  assert.equal(imagePaths.length, 22);
  assert.deepEqual(imagePaths, [
    '/wiki/img/cpr.jpg', '/wiki/img/debris_hut.jpg', '/wiki/img/fire_lays.jpg',
    '/wiki/img/fire_materials.jpg', '/wiki/img/fire_triangle.jpg', '/wiki/img/ground_signals.jpg',
    '/wiki/img/hand_sunset.jpg', '/wiki/img/ice_1101.jpg', '/wiki/img/lean_to.jpg',
    '/wiki/img/north_star.jpg', '/wiki/img/ors_recipe.jpg', '/wiki/img/rule_of_threes.jpg',
    '/wiki/img/shadow_stick.jpg', '/wiki/img/signal_mirror.jpg', '/wiki/img/solar_still.jpg',
    '/wiki/img/sos_morse.jpg', '/wiki/img/southern_cross.jpg', '/wiki/img/tarp_shelter.jpg',
    '/wiki/img/tick_removal.jpg', '/wiki/img/tourniquet.jpg', '/wiki/img/watch_method.jpg',
    '/wiki/img/water_filter.jpg',
  ].sort());
  for (const [name, url] of Object.entries(imageMap)) {
    assert.match(url, /^data:image\/jpeg;base64,/);
    const jpg = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    assert.ok(jpg.length > 100);
    assert.equal(jpg[0], 0xff); assert.equal(jpg[1], 0xd8);
    assert.equal(jpg.at(-2), 0xff); assert.equal(jpg.at(-1), 0xd9);
  }
  assert.equal(Object.keys(contents).filter(name => name.startsWith('/wiki/articles/')).length, 118);
  const fieldGuideTextPaths = Object.keys(contents).filter(name => /^\/library\/field-guide\/\d{4}\.txt$/.test(name));
  assert.equal(fieldGuideTextPaths.length, 10);
  for (const textPath of fieldGuideTextPaths) {
    const sourcePath = `apps/survival-wiki/upstream/sdcard${textPath}`;
    assert.equal(contents[textPath], read(sourcePath).toString('utf8'));
  }
  assert.ok(contents['/library/field-guide/0001.txt'].includes('FIRST STEPS'));
  assert.equal(Object.keys(contents).some(name => name.startsWith('/library/fm21-76/')), false);
  assert.ok(contents['/wiki/search.json']);
  assert.equal(contents['/library/catalog.tsv'], undefined);
  const provenance = JSON.parse(Buffer.from(archive['provenance.json']).toString());
  assert.equal(provenance.extractedTextParts, 10);
  assert.equal(provenance.includedFieldGuideTextParts, 10);
  assert.equal(provenance.excludedManualTextParts, 62);
  assert.equal(provenance.includedImageFiles, 22);
  assert.equal(provenance.excludedImageFiles, 0);
  assert.equal(provenance.includedPdfFiles, 1);
  assert.equal(provenance.excludedPdfFiles, 1);
  assert.equal(provenance.pdfs[0].sha256, hash(archive['library/field-guide.pdf']));
  assert.equal(provenance.pdfs[0].bytes, archive['library/field-guide.pdf'].length);
  assert.equal(hash(archive['library/field-guide.pdf']), hash(read('apps/survival-wiki/upstream/sdcard/library/field-guide/field-guide.pdf')));
  assert.match(provenance.excludedPdfs[0].reason, /conflicting with the source catalog/u);
  assert.match(Buffer.from(archive['CREDITS.md']).toString(), /41ce99ade2e6c3778623083d9e0f374f32d50379/u);
  assert.match(Buffer.from(archive['UPSTREAM-LICENSE.txt']).toString(), /MIT License/u);
  const html = Buffer.from(archive['index.html']).toString();
  assert.doesNotMatch(html, /fetch\('\/api\/status'/u);
  assert.match(html, /UNVERIFIED FIELD REFERENCE/u);
  assert.doesNotMatch(html, /Illustration omitted from this portable edition/u);
  assert.match(html, /Open or download the Field Guide PDF/u);
  assert.match(html, /contradicting the catalog public-domain label/u);
});
