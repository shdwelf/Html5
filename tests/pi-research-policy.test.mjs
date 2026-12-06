import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PUBLIC_CORPUS_EXCLUDED_ASSETS, PUBLIC_CORPUS_EXCLUDED_SOURCES } from '../tools/wikiinajar/public-corpus-policy.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const manifest = JSON.parse(read('docs/catalogues/pi-research/delivery-manifest.json'));

test('hardware price/design operational evidence and native CAD stay out of offline app corpora', () => {
  const assets = new Set(PUBLIC_CORPUS_EXCLUDED_ASSETS);
  const markdown = new Set(PUBLIC_CORPUS_EXCLUDED_SOURCES);
  for (const name of ['pi-price-evidence.json', 'pi-design-evidence.json', 'pi-eagle-source-lock.json']) {
    assert.ok(assets.has(`docs/catalogues/${name}`), name);
  }
  for (const entry of [...manifest.files, { path: 'delivery-manifest.json' }]) {
    const path = `docs/catalogues/pi-research/${entry.path}`;
    assert.ok((path.endsWith('.md') ? markdown : assets).has(path), path);
  }
  assert.equal(assets.size, PUBLIC_CORPUS_EXCLUDED_ASSETS.length, 'asset exclusions unique');
  assert.equal(markdown.size, PUBLIC_CORPUS_EXCLUDED_SOURCES.length, 'Markdown exclusions unique');
  assert.ok(!markdown.has('docs/pi-computers-catalogue.md'), 'public-safe name register is not the operational research report');
});

test('hardware Copilot instructions bind the settled all-row scope without claiming completion or dispatch', () => {
  const queue = JSON.parse(read('docs/backlog/queue.json'));
  const task = queue.tasks.find(t => t.id === 'pi-hardware-price-shipping-eagle');
  const scope = task.settledScope;
  const instructions = read('.github/instructions/pi-hardware-research.instructions.md');
  const prompt = read('.github/prompts/complete-backlog.prompt.md');
  assert.equal(scope.catalogueEntries, 356);
  assert.equal(scope.families, 29);
  assert.equal(scope.quantityPerEntry, 1);
  assert.deepEqual(scope.comparisonGroups, ['new', 'used_refurbished']);
  assert.deepEqual(scope.destinations.map(({ city, zip }) => [city, zip]), [['Kingshill', '00850'], ['Frederiksted', '00840']]);
  assert.deepEqual(scope.designFallbackOrder, ['GitHub', 'Archive.org']);
  assert.equal(task.deliveredEvidence.rowAccountingIsCompleteResearch, false);
  assert.equal(task.deliveredEvidence.localIntegrityTestsAreFreshStockQuotesOrCadApproval, false);
  assert.equal(queue.releaseGate.wholeBacklogComplete, false);
  assert.equal(queue.copilotHandoff.messageSentToLinkedChat, false);
  assert.equal(queue.copilotHandoff.repositoryTaskCreated, false);
  for (const path of ['tools/pi-research/**', 'docs/catalogues/pi-research/**', 'tests/test_pi_research.py']) assert.ok(instructions.includes(path), path);
  const normalized = instructions.replace(/\s+/gu, ' ');
  for (const marker of ['Unknown is not zero', 'UNTESTED', 'No orders/payments', 'never mass-relabel historical stock', 'not autonomous web research', 'never execute downloaded']) {
    assert.ok(normalized.toLowerCase().includes(marker.toLowerCase()), marker);
  }
  assert.ok(prompt.includes('.github/instructions/pi-hardware-research.instructions.md'));
});

test('Copilot hardware guidance changes trigger read-only integrity CI without uploading sources', () => {
  const workflow = read('.github/workflows/pi-hardware-research.yml');
  for (const path of ['.github/copilot-instructions.md', '.github/instructions/pi-hardware-research.instructions.md', '.github/prompts/complete-backlog.prompt.md', 'docs/backlog/queue.json', 'tests/pi-research-policy.test.mjs']) assert.ok(workflow.includes(path), path);
  assert.ok(read('.github/workflows/backlog-app-restoration-review.yml').includes('.github/instructions/pi-hardware-research.instructions.md'));
  assert.match(workflow, /permissions:\s*\n\s+contents: read/u);
  assert.doesNotMatch(workflow, /pull_request_target|actions\/upload-artifact/u);
  assert.ok(workflow.includes('python tools/pi-research/build.py --check'));
  assert.ok(workflow.includes('python -W error::ResourceWarning tests/test_pi_research.py -v'));
  assert.ok(workflow.includes('node --test tests/pi-research-policy.test.mjs'));
});
