/** Editorial guardrails and generated-file consistency, not independent source corroboration. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { build, inline, renderReport, validate } from '../docs/research/sellers-cookbooks-2026-11-17/build.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'docs/research/sellers-cookbooks-2026-11-17');
const json = async (name) => JSON.parse(await readFile(join(DIR, name), 'utf8'));
const [sources, recipeData, searches, receipt, html, sampler] = await Promise.all([
  json('source-register.json'), json('recipe-register.json'), json('search-log.json'), json('mirror-receipt.json'), readFile(join(DIR, 'index.html'), 'utf8'), readFile(join(DIR, 'recipe-sampler.md'), 'utf8'),
]);
const byId = new Map(recipeData.recipes.map((r) => [r.id, r]));
const ingredient = (id, part) => byId.get(id).ingredients.find((x) => x.item.toLowerCase().includes(part));

test('all evidence references resolve and the packet has ten non-Sellers working cards', () => {
  assert.equal(validate(sources, recipeData, searches, receipt), true);
  assert.equal(recipeData.recipes.length, 10);
  assert.equal(recipeData.recipes.filter((r) => r.work_id === 'W01').length, 5);
  assert.equal(recipeData.recipes.filter((r) => r.work_id === 'W02').length, 2);
  assert.equal(recipeData.recipes.filter((r) => r.work_id === 'W03').length, 3);
});

test('Sellers holdings, recipe and family assertions remain explicitly unverified', () => {
  const school = sources.sellers_cookbook;
  assert.equal(school.school_identity, 'Margaret R. Sellers Elementary School, Glendora, California');
  for (const key of ['title', 'publication_year', 'edition', 'sponsoring_body']) assert.equal(school[key], null);
  for (const key of ['holding_institution_confirmed', 'digitized_copy_identified', 'recipe_page_verified', 'hewitt_contribution_verified']) assert.equal(school[key], false);
  const pta = sources.works.find((w) => w.id === 'W04');
  assert.equal(pta.recipe_material_reproduced, false);
  assert.match(pta.family_connection, /unverified/u);
  assert.ok(recipeData.recipes.every((r) => r.work_id !== 'W04'));
});

test('source editions and publication/digitization dates are not conflated', () => {
  const federation = sources.works.find((w) => w.id === 'W01');
  assert.equal(federation.exact_year_established, false);
  assert.match(federation.publication_date_display, /1910.*1911/u);
  const mexican = sources.works.find((w) => w.id === 'W02');
  assert.match(mexican.publication_date_display, /1914/u);
  assert.match(mexican.digitization_date_display, /2012/u);
  assert.match(sources.works.find((w) => w.id === 'W03').edition_consulted, /revision date is not established/u);
  assert.match(byId.get('R10').contributor_credit, /Joshua Cowell.*Manteca/u);
  assert.match(byId.get('R10').editorial_notes.join(' '), /not the San Gabriel Valley/u);
});

test('the selected home-version fractions and omitted chill step cannot silently regress', () => {
  assert.equal(ingredient('R08', 'dry long-grain brown rice').quantity, '1/8 cup');
  assert.equal(ingredient('R09', 'chickpeas').quantity, '2 1/3 cups');
  assert.match(ingredient('R09', 'chickpeas').item, /WITH.*liquid/u);
  assert.equal(ingredient('R10', 'red onion').quantity, '1/3 cup');
  assert.equal(ingredient('R10', 'granola').quantity, '3/4 cup');
  assert.equal(ingredient('R10', 'dry red quinoa').quantity, '1 tablespoon');
  assert.equal(byId.get('R10').yield, '6 half-cup servings, as published');
  assert.match(byId.get('R09').procedure_summary.join(' '), /40–45 minutes/u);
  assert.match(byId.get('R08').procedure_summary.join(' '), /165 °F internally for 15 seconds/u);
  for (const recipe of recipeData.recipes) for (const x of recipe.ingredients) assert.doesNotMatch(x.quantity, /\b[VLKO]\b/u);
});

test('historical omissions, hazardous adjacent advice and image-collation limits are visible', () => {
  assert.equal(byId.get('R01').yield, 'Not specified');
  assert.equal(ingredient('R01', 'vinegar').quantity, '1 small cup');
  assert.ok(byId.get('R04').ingredients.every((x) => x.quantity === 'not specified'));
  assert.match(byId.get('R05').editorial_notes.join(' '), /not visually certified/u);
  assert.match(byId.get('R05').procedure_summary.join(' '), /does not give an oven temperature/u);
  assert.match(byId.get('R07').editorial_notes.join(' '), /asbestos.*Do not carry/u);
  assert.equal(receipt.visual_page_collation, false);
  assert.equal(receipt.direct_gutenberg_fetch_succeeded, false);
  assert.equal(receipt.files.length, 4);
  for (const file of receipt.files) {
    assert.match(file.sha256, /^[a-f0-9]{64}$/u);
    assert.ok(file.bytes > 0);
    assert.ok(file.url.includes(receipt.commit));
  }
});

test('metasearch outcomes distinguish access gates, summarized history and genuine readable witnesses', () => {
  for (const service of ['searx.space', 'baresearch.org', 'libresearch.space', 'search.utilibre.org']) assert.ok(searches.queries.some((q) => q.service === service));
  const library = searches.queries.find((q) => q.id === 'Q12');
  assert.match(library.evidence_level, /not a negative holdings result/u);
  assert.match(searches.scope_note, /not.*exhaustive/u);
  assert.ok(sources.sources.every((s) => !s.url.includes('/shdwelf/Html5/pull/')));
});

test('generated reader and sampler are current; check mode does not rewrite the inherited book', async () => {
  const book = join(ROOT, 'greeran-book.html');
  const digest = async () => createHash('sha256').update(await readFile(book)).digest('hex');
  const before = await digest();
  const result = await build({ check: true });
  assert.deepEqual(result, { recipes: 10, sources: 28, queries: 18, outputs: ['index.html', 'recipe-sampler.md'] });
  assert.equal(await digest(), before);
  for (const recipe of recipeData.recipes) {
    assert.ok(html.includes(`id="${recipe.id}"`));
    assert.ok(sampler.includes(`## ${recipe.id} — ${recipe.title}`));
    assert.ok(html.includes(recipe.contributor_credit.replace(/&/gu, '&amp;')));
  }
});

test('standalone reader has no automatic external resources and every internal anchor resolves', () => {
  assert.doesNotMatch(html, /<(?:script|img|iframe|link|form|video|audio)\b/iu);
  assert.match(html, /default-src 'none'/u);
  assert.doesNotMatch(html, /url\(\s*['"]?https?:/iu);
  const ids = [...html.matchAll(/\bid="([^"]+)"/gu)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'IDs must be unique');
  for (const [, id] of html.matchAll(/href="#([^"]+)"/gu)) assert.ok(ids.includes(id), `Broken anchor ${id}`);
});

test('the small Markdown renderer escapes raw HTML, rejects active links, and preserves supported evidence tables', () => {
  assert.equal(inline('<script>'), '&lt;script&gt;');
  assert.throws(() => inline('[unsafe](javascript:alert)'), /Unsafe link/u);
  const rendered = renderReport('# Packet\n\n## Evidence\n\n| Source | Status |\n| --- | --- |\n| `S01` | **unverified** |\n\n> Context, not a memory.');
  assert.ok(rendered.includes('id="evidence"'));
  assert.ok(rendered.includes('<th scope="col">Source</th>'));
  assert.ok(rendered.includes('<strong>unverified</strong>'));
  assert.ok(rendered.includes('<blockquote>'));
});
