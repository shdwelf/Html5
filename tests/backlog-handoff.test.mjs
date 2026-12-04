import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { auditAppSources } from '../scripts/audit-app-source-inventory.mjs';
import { PUBLIC_CORPUS_EXCLUDED_ASSETS, PUBLIC_CORPUS_EXCLUDED_SOURCES } from '../tools/wikiinajar/public-corpus-policy.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const queue = JSON.parse(read('docs/backlog/queue.json'));
const backlog = JSON.parse(read('docs/app-restoration-backlog.json'));
const baseline = JSON.parse(read('docs/backlog/baseline.json'));

test('active continuation preserves the immutable 30-done/one-declined original register', () => {
  const original = read(queue.originalRegister.file), register = JSON.parse(original);
  assert.equal(createHash('sha256').update(original).digest('hex'), queue.originalRegister.sha256);
  assert.equal(register.tasks.length, 31);
  assert.equal(register.tasks.filter(task => task.status === 'done').length, 30);
  assert.deepEqual(register.tasks.filter(task => task.status === 'declined').map(task => task.id), ['T9.3']);
  assert.equal(queue.originalRegister.reopenHistoricalStreams, false);
  assert.equal(queue.releaseGate.wholeBacklogComplete, false);
  for (const item of backlog.nextTranche) assert.ok(queue.tasks.some(task => task.id === item.id), item.id);
});
test('aggregate-only current source accounting agrees with the real auditor, not stale 193/173 counts', () => {
  const audit = auditAppSources(), counts = queue.sourceAccounting;
  assert.equal(counts.sources, audit.sources);
  assert.equal(counts.inventorySha256, audit.inventorySha256);
  for (const [key, count] of Object.entries(counts.pending)) assert.equal(count, audit.counts[key], key);
  assert.equal(Object.values(counts.pending).reduce((a, b) => a + b, 0), counts.pendingSourceArtifacts);
  assert.equal(backlog.sourceAccounting.pendingSourceArtifacts, counts.pendingSourceArtifacts);
  assert.equal(backlog.sourceAccounting.combinedVersionedArtifacts, audit.sources);
  assert.equal(counts.countsAreUniqueApps, false); assert.equal(counts.fullMixedPrivateInventoryPublished, false);
  for (const key of ['publicApps', 'networkApps', 'privateAndroidApps']) assert.equal(counts[key], audit[key]);
  assert.equal(backlog.catalogs.network, audit.networkApps);
  assert.equal(backlog.catalogs.public, audit.publicApps);
  assert.equal(backlog.catalogs.privateAndroid, audit.privateAndroidApps);
  assert.equal(Object.hasOwn(counts, 'entries'), false, 'never publish complete mixed/private inventory');
});
test('task instructions include actual implementations/tests and explicit owner gates, not disconnected completions', () => {
  assert.equal(queue.branch, 'arena/74f27a74-html5');
  const order=['gcwizard','cipher-suite','legacy-recovery-migration','dependency-bound-utilities-portals'];
  assert.equal(queue.nextExecutableTask,order.find(id=>queue.tasks.find(t=>t.id===id)?.state!=='implemented-locally-release-blocked'));
  for(const id of ['gcwizard','cipher-suite','legacy-recovery-migration']){const t=queue.tasks.find(t=>t.id===id);assert.equal(t.state,'implemented-locally-release-blocked');assert.equal(t.localEvidence.failed,0);assert.equal(t.localEvidence.skipped,0);assert.equal(t.localEvidence.publicCatalogAdded,false);assert.equal(t.localEvidence.nativeAcceptance,false);assert.ok(t.remainingGates.some(g=>/rights/u.test(g)));}
  assert.equal(new Set(queue.tasks.map(task => task.id)).size, queue.tasks.length);
  for (const task of queue.tasks) {
    assert.ok(task.id && task.state && (task.work || task.implementation));
    assert.ok((task.acceptance || task.remainingGates)?.length > 0, task.id);
    for (const file of task.sources) assert.ok(existsSync(new URL('../' + file, import.meta.url)), file);
  }
  const ctf = queue.tasks.find(task => task.id === 'ctf-database');
  assert.equal(ctf.state, 'implemented-locally-release-blocked');
  assert.equal(ctf.localEvidence.publicCatalogAdded, false);
  assert.equal(ctf.localEvidence.nativeAcceptance, false);
  assert.match(ctf.implementation, /439/u);
  assert.ok(ctf.remainingGates.some(gate => /rights/u.test(gate)));
  for (const gate of queue.blockedGates) {
    assert.ok(gate.requires && gate.acceptance);
    assert.ok(existsSync(new URL('../' + gate.reference, import.meta.url)), gate.id);
  }
  const prompt = read(queue.copilotHandoff.prompt);
  for (const text of ['GCWizard', 'cipher-suite', 'CryptoJS', '439', '100,000,000', 'Assisted', 'Autopilot', '21 actual WebView']) assert.ok(prompt.includes(text), text);
  assert.match(prompt, /Do not stop at an overview or another plan/u);
  assert.match(prompt, /Do not create,/u);
  for (const text of ['exactly ONE public certificate', 'independently verified full primary fingerprint', 'explicit matching profile', 'concatenated keyring', 'Keep ordinary builds recipient-free', 'Do not create a duplicate Android DjVu app', 'public/apps/djvu-reader']) assert.ok(prompt.includes(text), text);
  assert.ok(read('.github/copilot-instructions.md').includes(queue.copilotHandoff.prompt));
});
test('historical actual native/GEE/merge evidence never pretends to be current-head CI or Copilot dispatch', () => {
  assert.match(baseline.scope, /Historical completed work only/u);
  assert.equal(baseline.android.head_sha, 'bf49f98f6c1142d0ce6e40e973ca8de4f8fd6fc8');
  assert.equal(baseline.android.conclusion, 'success');
  assert.deepEqual(baseline.android['Android-WebView-results'].phases.map(row => row.passed), [8, 8, 3, 1, 1]);
  for (const phase of baseline.android['Android-WebView-results'].phases) {
    assert.equal(phase.exit, 0); assert.equal(phase.failed, 0); assert.equal(phase.skipped, 0);
  }
  assert.deepEqual(baseline.android['Android-smoke-gates'].gates, ['network-icons', 'volume-coinstall', 'webview'].map(gate => ({ gate, exit: 0 })));
  assert.equal(baseline.disposableGee.conclusion, 'success');
  assert.deepEqual(baseline.pullRequests.map(pr => pr.number), [263, 264, 265, 266]);
  assert.ok(baseline.pullRequests.every(pr => pr.state === 'MERGED' && pr.mergeCommit.oid));
  assert.equal(queue.releaseGate.acceptOldCiForNewHead, false);
  assert.equal(queue.copilotHandoff.messageSentToLinkedChat, false);
  assert.equal(queue.copilotHandoff.autopilotMode, 'not-observed-not-changed');
  assert.equal(queue.copilotHandoff.repositoryTaskCreated, false);
  assert.equal(baseline.copilotDispatch.started, false);
  for (const text of [read('docs/backlog/README.md'), read(queue.copilotHandoff.prompt), JSON.stringify(queue), JSON.stringify(baseline)]) assert.doesNotMatch(text, /github\.com\/copilot\/c\//iu, 'private conversation locator stays out of Git');
});
test('new operational handoff/evidence files are explicitly denied from public corpora and enforced by scoped CI', () => {
  assert.ok(PUBLIC_CORPUS_EXCLUDED_SOURCES.includes('docs/backlog/README.md'));
  assert.ok(PUBLIC_CORPUS_EXCLUDED_SOURCES.includes('docs/research/creative-suite/crypto-module-review.md'));
  for (const file of ['docs/backlog/queue.json', 'docs/backlog/baseline.json']) assert.ok(PUBLIC_CORPUS_EXCLUDED_ASSETS.includes(file), file);
  const workflow = read('.github/workflows/backlog-app-restoration-review.yml');
  for (const marker of ['docs/backlog/**', 'tools/ctf-database/**', 'tests/ctf-database*.mjs', 'tests/backlog-handoff.test.mjs', 'node tools/ctf-database/build-local.mjs --check', 'node tests/ctf-database-browser.mjs']) assert.ok(workflow.includes(marker), marker);
  const recoveryWorkflow = read('.github/workflows/typed-recovery-review.yml');
  for (const marker of ['src/**', 'tools/recovery-review/**', 'npx tsc --noEmit', 'npx vitest run --maxWorkers=2', 'node --test tests/recovery-migration-contract.test.mjs', 'node tests/recovery-wallet-browser.mjs', 'TZ=Pacific/Honolulu', 'TZ=Europe/Berlin', 'path: .cache/recovery-review/logs/*']) assert.ok(recoveryWorkflow.includes(marker), marker);
  assert.doesNotMatch(recoveryWorkflow, /path:.*(?:browser|downloads|app)\//u, 'only bounded text diagnostics may be uploaded');
  const native = read('scripts/test-html5-android-smoke.sh');
  for (const gate of ['network-icons', 'volume-coinstall', 'webview']) assert.ok(native.includes(gate), gate);
  assert.deepEqual(queue.releaseGate.nativeCases, [8, 8, 3, 1, 1]);
  assert.equal(queue.releaseGate.sourceApkByteLimit, 100000000);
});
