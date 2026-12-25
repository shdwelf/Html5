import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const TAXONOMY = JSON.parse(
  readFileSync(join(ROOT, 'tools/gpub-reader/library-taxonomy.json'), 'utf8'));
const DOC = readFileSync(join(ROOT, 'docs/library-taxonomy.md'), 'utf8');

test('taxonomy ranks are the five biological ranks', () => {
  assert.deepEqual(TAXONOMY.ranks, ['kingdom', 'phylum', 'order', 'genus', 'species']);
});

test('every item carries all five ranks and a file', () => {
  assert.ok(TAXONOMY.items.length >= 38, 'library covers 38 works');
  for (const it of TAXONOMY.items) {
    for (const rank of TAXONOMY.ranks) assert.ok(it[rank], `${it.title} missing ${rank}`);
    assert.ok(it.file.endsWith('.gpub'), `${it.title} file`);
    assert.ok(Number.isInteger(it.chapters) && it.chapters >= 1, `${it.title} chapters`);
  }
});

test('species names are unique', () => {
  const species = TAXONOMY.items.map((it) => it.species);
  assert.equal(new Set(species).size, species.length);
});

test('rendered doc lists every work exactly once, in sorted order', () => {
  const key = (it) => [it.kingdom, it.phylum, it.order, it.genus, it.species].join(' / ');
  const sorted = [...TAXONOMY.items].sort((a, b) => key(a).localeCompare(key(b)));
  let lastIndex = -1;
  for (const it of sorted) {
    const row = `| ${it.kingdom} | ${it.phylum} | ${it.order} | ${it.genus} | ${it.species} |`;
    const first = DOC.indexOf(row);
    assert.notEqual(first, -1, `row missing for ${it.species}`);
    assert.equal(DOC.indexOf(row, first + 1), -1, `row duplicated for ${it.species}`);
    assert.ok(first > lastIndex, `row out of sorted order for ${it.species}`);
    lastIndex = first;
  }
});

test('doc is generated (re-render after JSON edits)', () => {
  assert.match(DOC, /Generated from `tools\/gpub-reader\/library-taxonomy\.json`/);
  assert.match(DOC, /render-taxonomy\.mjs/);
});
