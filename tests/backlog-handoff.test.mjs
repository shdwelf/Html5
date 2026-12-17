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
  assert.deepEqual(queue.mergedCheckpoints.map(p => p.number), [269, 270, 271]); assert.equal(queue.precedingPullRequest.number, 271); assert.equal(queue.precedingPullRequest.state, 'MERGED');
  assert.equal(queue.precedingPullRequest.checksAtMerge.failed, 0); assert.equal(queue.precedingPullRequest.checksAtMerge.pending, 0); assert.equal(queue.precedingPullRequest.acceptsSubsequentEdits, false);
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

test('completion contract preserves dirty work and separate app/hardware workstreams without fake dispatch', () => {
  const contract = queue.executionContract;
  for (const key of ['preserveDirtyWorktree', 'readFreshBranchHeadAndStatus']) assert.equal(contract[key], true, key);
  for (const key of ['createOrSwitchBranch', 'reopenTerminalOriginalTasks', 'reaskSettledHardwareScope', 'statusOnlyRoundCountsAsImplementation', 'blockedMeansComplete', 'unattendedExternalTransactionsAuthorized']) assert.equal(contract[key], false, key);
  for (const field of ['task_id', 'current_branch', 'current_head', 'worktree_changes', 'implementation_or_new_evidence', 'commands', 'passed_failed_skipped_and_scope', 'remaining_gates', 'next_executable_tranche']) assert.ok(contract.checkpointFields.includes(field), field);
  assert.equal(queue.activeWorkstreams.length, 2);
  assert.equal(queue.activeWorkstreams.find(w => w.id === 'app-restoration').nextExecutableTask, queue.nextExecutableTask);
  assert.equal(queue.nextExecutableTask, 'dependency-bound-utilities-portals');
  const hardware = queue.activeWorkstreams.find(w => w.id === 'pi-hardware');
  assert.equal(hardware.nextExecutableTask, 'pi-hardware-price-shipping-eagle');
  assert.equal(backlog.activeContinuation.additionalResearchTask, hardware.nextExecutableTask);
  assert.ok(!backlog.nextTranche.some(t => t.id === hardware.nextExecutableTask), 'hardware entries do not become restored app identities');
  assert.equal(queue.copilotHandoff.localWorkingTreeHandoffOnly, false);
  const dispatch = queue.copilotHandoff.pullRequestComment, acknowledgement = queue.copilotHandoff.acknowledgement;
  assert.equal(dispatch.posted, true); assert.equal(dispatch.number, 269); assert.equal(dispatch.id, 7457906164);
  assert.equal(dispatch.url, 'https://github.com/shdwelf/Html5/pull/269#issuecomment-7457906164');
  assert.equal(acknowledgement.source, 'owner-provided Copilot reply'); assert.equal(acknowledgement.fixedBranchAndCoordinationHoldAcknowledged, true);
  for (const key of ['localCheckout', 'terminal', 'filesChanged', 'testsRun', 'implementationSessionStarted', 'localDirtyWorktreeIndependentlyInspected']) assert.equal(acknowledgement[key], false, key);
  assert.equal(queue.copilotHandoff.messageSentToLinkedChat, false);
  assert.equal(queue.copilotHandoff.repositoryTaskCreated, false);
  for (const field of ['repository', 'current_branch', 'current_head', 'dirty_worktree_preserved', 'selected_task_ids', 'test_plan_and_remaining_gates']) assert.ok(queue.copilotHandoff.acknowledgementRequired.includes(field), field);
});

test('hardware task retains all356 settled scope and incomplete research/CAD evidence without changing app counts', () => {
  const task = queue.tasks.find(t => t.id === 'pi-hardware-price-shipping-eagle');
  const scope = task.settledScope;
  const validation = JSON.parse(read(task.deliveredEvidence.validation));
  const price = JSON.parse(read('docs/catalogues/pi-price-evidence.json'));
  assert.equal(task.state, 'partially-researched-not-complete');
  assert.equal(task.kind, 'hardware-research-and-engineering-not-app-restoration');
  assert.equal(scope.catalogueEntries, 356);
  assert.equal(scope.families, 29);
  assert.equal(createHash('sha256').update(readFileSync(new URL('../docs/catalogues/pi-hardware-catalogue.csv', import.meta.url))).digest('hex'), scope.catalogueSha256);
  assert.equal(scope.quantityPerEntry, 1);
  assert.equal(scope.quantityPerEntry, price.quantity);
  assert.deepEqual(scope.comparisonGroups, ['new', 'used_refurbished']);
  assert.equal(scope.preserveActualOfferConditions, true);
  assert.equal(scope.sellerConsolidation, 'actual-seller-not-marketplace');
  const destinations = [{ city: 'Kingshill', state: 'VI', zip: '00850' }, { city: 'Frederiksted', state: 'VI', zip: '00840' }];
  assert.deepEqual(scope.destinations, destinations);
  assert.deepEqual(price.destinations.map(({city, state, zip}) => ({city, state, zip})), destinations);
  assert.deepEqual(scope.designFallbackOrder, ['GitHub', 'Archive.org']);
  for (const method of ['Dogpile', 'searx.space', 'baresearch.org', 'libresearch.space', 'utilibre.org', 'SearXNG']) assert.ok(scope.requestedMethods.includes(method), method);
  for (const file of Object.values(task.deliveredEvidence).filter(value => typeof value === 'string')) assert.ok(existsSync(new URL('../' + file, import.meta.url)), file);
  assert.equal(task.deliveredEvidence.rowAccountingIsCompleteResearch, false);
  assert.equal(task.deliveredEvidence.localIntegrityTestsAreFreshStockQuotesOrCadApproval, false);
  assert.equal(task.deliveredEvidence.readCurrentCountsFromValidation, true);
  const current = task.lastBoundedFollowup, plus = task.boundedFollowups[2], followup = task.boundedFollowups[1], historical = task.boundedFollowups[0];
  const pi23 = task.boundedFollowups.find(f => f.id === 'pi2-pi3-four-condition-and-shipping-input-followup');
  assert.equal(historical.row, 'PI0001'); assert.equal(historical.model, 'Pi 1 Model A');
  assert.equal(historical.newSourceIds.length, 7); assert.equal(historical.localValidation.pythonCases, 49);
  assert.deepEqual(task.boundedFollowups.at(-1), current);
  assert.deepEqual(followup.rows, ['PI0001', 'PI0002']);
  assert.deepEqual(followup.models, ['Pi 1 Model A', 'Pi 1 Model B']);
  assert.equal(followup.independentRetrievalTimestamp, null, 'reference labels do not invent retrieval timestamps');
  assert.equal(followup.newSourceIds.length, 8); assert.equal(followup.newCheckIds.length, 8);
  assert.deepEqual(followup.newOfferIds, ['O0303', 'O0304', 'O0305']);
  assert.equal(followup.localValidation.pythonCases, 55); assert.equal(followup.localValidation.policyNodeCases, 3);
  assert.equal(followup.preChronologyValidation.pythonCases, 52); assert.equal(followup.sourceChronology.perSourceReviewDateBasisValidated, true); assert.equal(followup.sourceChronology.realIndependentRetrievalTimestampAdded, false); assert.equal(followup.sourceChronology.dateConflictsCleared, false);
  assert.equal(current.designDispositionRowsBeforeAfter[1], validation.counts.rows_with_design_source_disposition);
  assert.equal(followup.designEvidence.archiveFallback, 'pending-not-queried-in-this-tranche-configured-network-restriction');
  assert.equal(followup.designEvidence.fullNativeDesignAdded, false); assert.equal(followup.designEvidence.blanketCircuitRightsApproved, false);
  assert.equal(followup.oldSourceOfferAndCheckFactsPreserved, true);
  for (const id of followup.newSourceIds) assert.ok(Object.hasOwn(price.sources, id), id);
  assert.deepEqual(price.checks.filter(c => followup.newCheckIds.includes(c.id)).map(c => c.source_id), followup.newSourceIds);
  assert.equal(current.sourceRecordsBeforeAfter[1], validation.counts.source_records);
  assert.equal(current.researchChecksBeforeAfter[1], validation.counts.research_checks);
  assert.equal(current.independentNewRowCoverageBeforeAfter[1], validation.counts.rows_with_independent_new_query);
  assert.equal(current.independentUsedRefurbishedGroupRowCoverageBeforeAfter[1], validation.counts.rows_with_independent_used_refurbished_query);
  for (const key of ['eligibleOffersAdded', 'validatedQuotesAdded', 'nativeDesignsAdded']) assert.equal(followup[key], 0, key);
  for (const key of ['nativeCadOpened', 'ercRun', 'drcRun']) assert.equal(followup.localValidation[key], false, key);
  assert.equal(followup.dateConflictsGloballyResolved, false);
  assert.deepEqual(plus.rows, ['PI0003', 'PI0004']); assert.equal(plus.newSourceIds.length, 15); assert.equal(plus.newCheckIds.length, 15);
  assert.deepEqual(plus.newOfferIds, ['O0306', 'O0307', 'O0308', 'O0309']); assert.equal(plus.localValidation.pythonCases, 57);
  assert.deepEqual(pi23.rows, ['PI0005', 'PI0006', 'PI0007', 'PI0008']);
  assert.equal(pi23.newSourceIds.length, 29); assert.equal(pi23.newCheckIds.length, 29);
  assert.deepEqual(pi23.newOfferIds, ['O0310', 'O0311', 'O0312', 'O0313', 'O0314']);
  assert.equal(pi23.localValidation.pythonCases, 63);
  assert.equal(pi23.localValidation.workbookSheets, 25, 'historical receipt is not rewritten when supplemental sheets are added');
  assert.ok(pi23.localValidation.workbookSheets < validation.workbook_sheets);
  assert.equal(pi23.localValidation.all36OutputContentsRetainedHashesAndManifestInputsMatch, true);
  assert.equal(pi23.independentRetrievalTimestamp, null);
  assert.equal(pi23.reviewDateBasis, 'reference-review-label');
  assert.equal(pi23.carrierEvidence.separateFromPriceSourceCount, true);
  assert.equal(pi23.carrierEvidence.sourceRecords, 8);
  assert.equal(pi23.carrierEvidence.conditionalReferences, validation.conditional_carrier_references);
  assert.equal(pi23.carrierEvidence.entryDestinationInputGaps, validation.shipping_input_gap_rows);
  assert.equal(pi23.carrierEvidence.measuredOuterPackages, 0);
  assert.equal(pi23.carrierEvidence.acceptedChargesAdded, false);
  assert.equal(pi23.carrierEvidence.categoryPackingModelOrUniversalTaxAssumptionsAdopted, false);
  for (const id of pi23.newSourceIds) assert.ok(Object.hasOwn(price.sources, id), id);
  assert.deepEqual(price.checks.filter(c => pi23.newCheckIds.includes(c.id)).map(c => c.source_id), pi23.newSourceIds);
  for (const key of ['eligibleOffersAdded','validatedQuotesAdded','nativeDesignsAdded']) assert.equal(pi23[key], 0);
  assert.equal(validation.counts.catalogue_entries, scope.catalogueEntries);
  for (const flag of ['complete_price_investigation', 'complete_designs_for_all_entries', 'erc_run', 'drc_run', 'manufacturing_approved']) assert.equal(validation[flag], false, flag);
  assert.equal(backlog.activeContinuation.wholeBacklogComplete, false);
  assert.ok(task.nextActions.length >= 5 && task.remainingGates.length >= 3);
});

test('Pi4/Pi5/Zero historical price tranche stays pinned while the newer component handoff matches current outputs', () => {
  const task = queue.tasks.find(t => t.id === 'pi-hardware-price-shipping-eagle');
  const current = task.lastBoundedFollowup;
  const price = JSON.parse(read('docs/catalogues/pi-price-evidence.json'));
  const validation = JSON.parse(read(task.deliveredEvidence.validation));
  const tranche = price.bounded_followups.find(f => f.id === current.id);
  assert.equal(current.id, 'pi4-pi5-zero-four-condition-and-source-followup');
  assert.deepEqual(current.rows, ['PI0009','PI0010','PI0011','PI0012','PI0013']);
  assert.deepEqual(current.models, ['Pi 4 Model B','Pi 5','Pi Zero','Pi Zero W','Pi Zero 2 W']);
  assert.deepEqual(current.newSourceIds, tranche.source_ids); assert.equal(current.newSourceIds.length, 48);
  assert.deepEqual(current.newCheckIds, tranche.check_ids); assert.equal(current.newCheckIds.length, 48);
  assert.deepEqual(current.newOfferIds, tranche.offer_ids); assert.equal(current.newOfferIds.length, 14);
  assert.deepEqual(current.refreshedOfferIds, tranche.refreshed_offer_ids); assert.equal(current.refreshedOfferIds.length, 6);
  assert.deepEqual(current.eligibleOfferIdsAdded, ['O0315','O0317','O0321']);
  assert.deepEqual(current.eligibleOfferIdsWithdrawn, ['O0167']);
  assert.equal(current.eligibleOffersAdded, 3); assert.equal(current.eligibleOffersWithdrawn, 1);
  assert.equal(current.netEligibleOfferChange, 2);
  assert.deepEqual(current.sourceRecordsBeforeAfter, [405,453]);
  assert.deepEqual(current.offerRecordsBeforeAfter, [314,328]);
  assert.deepEqual(current.researchChecksBeforeAfter, [325,373]);
  assert.deepEqual(current.sellersBeforeAfter, [91,101]);
  assert.deepEqual(current.eligibleOffersBeforeAfter, [40,42]);
  assert.deepEqual(tranche.after_counts, validation.counts);
  assert.equal(current.reviewReferenceDate, '2026-11-17');
  assert.equal(current.reviewDateBasis, 'recorded-source-review-date');
  assert.equal(current.independentRetrievalTimestamp, null);
  assert.equal(current.sourceChronology.previousOfferObservationsPreserved, true);
  assert.equal(current.sourceChronology.realIndependentRetrievalTimestampAdded, false);
  assert.equal(current.sourceChronology.prospectiveDeliveryAloneIsDateConflict, false);
  for (const id of current.refreshedOfferIds) {
    const offer = price.offers.find(o => o.id === id);
    assert.equal(offer.previous_observations.length, 1);
    assert.equal(offer.previous_observations[0].id, id);
  }
  for (const id of current.newSourceIds) {
    assert.equal(price.sources[id].review_date_basis, 'recorded-source-review-date');
    assert.equal(price.sources[id].independent_retrieval_timestamp, null);
  }
  assert.equal(current.designEvidence.archiveFallback, 'performed-after-bounded-github-searches-not-global-absence');
  assert.equal(current.designEvidence.newExternalSourceIds.length, 16);
  assert.match(current.designEvidence.zeroDocumentLabelCorrection, /008365-DS mechanical.*008366-DS reduced/u);
  assert.equal(current.designEvidence.fullNativeDesignAdded, false);
  assert.equal(current.designEvidence.blanketCircuitRightsApproved, false);
  assert.equal(current.carrierEvidence.sourceRecords, validation.carrier_reference_sources);
  assert.equal(current.carrierEvidence.sourceRecords, 13);
  assert.equal(current.carrierEvidence.sourceIdsAlsoInPriceLedger.length, 5);
  assert.equal(current.carrierEvidence.doNotSumSourceCounts, true);
  assert.equal(current.carrierEvidence.entryDestinationInputGaps, 712);
  for (const key of ['validatedQuotesAdded','nativeDesignsAdded']) assert.equal(current[key], 0);
  assert.equal(current.carrierEvidence.acceptedChargesAdded, false);
  assert.equal(current.localValidation.pythonCases, 76);
  assert.equal(current.localValidation.policyNodeCases, 3);
  assert.equal(current.localValidation.workbookSheets, 25);
  // Preserve the actual earlier price-checkpoint receipt; the new component
  // evidence legitimately regenerated the workbook/projections, not old stock.
  assert.equal(current.localValidation.outputManifestSha256, '758dfd99f22445973d508a74a7d32d1092d80a56aaca9128f18600f844b8fb9c');
  const latest = task.boundedHdlCheckpoint.localValidation;
  assert.equal(latest.previousPriceCheckpointOutputManifestSha256, current.localValidation.outputManifestSha256);
  assert.equal(latest.currentHardwareOutputManifestSha256, '9c85364113b1bd9c95b436110ee86aff04cb0159cd831607e38f1cf6cadd9cfb', 'retain the actual earlier bounded HDL hardware receipt');
  const component = task.componentResearchCheckpoint;
  assert.equal(component.localValidation.previousBoundedHdlHardwareOutputManifestSha256, latest.currentHardwareOutputManifestSha256);
  assert.equal(component.localValidation.currentHardwareOutputManifestSha256, createHash('sha256').update(read('docs/catalogues/pi-research/delivery-manifest.json')).digest('hex'));
  assert.equal(current.localValidation.all36OutputContentsRetainedHashesAndManifestInputsMatch, true);
  for (const key of ['failed','skipped']) assert.equal(current.localValidation[key], 0);
  for (const key of ['nativeCadOpened','ercRun','drcRun']) assert.equal(current.localValidation[key], false);
  assert.match(current.nextTranche, /PI0014-PI0016/u);
});

test('Copilot prompt and scoped guidance demand real completion work, maintained checks and evidence limits', () => {
  const scopedPath = '.github/instructions/pi-hardware-research.instructions.md';
  const prompt = read(queue.copilotHandoff.prompt).replace(/\s+/gu, ' ');
  const scoped = read(scopedPath).replace(/\s+/gu, ' ');
  const global = read('.github/copilot-instructions.md');
  assert.ok(queue.copilotHandoff.instructionFiles.includes(scopedPath));
  assert.ok(global.includes(scopedPath));
  assert.ok(prompt.includes(scopedPath));
  assert.match(prompt, /remote session cannot see uncommitted/iu);
  assert.match(prompt, /Do not declare the whole backlog complete/u);
  for (const marker of ['dependency-bound-utilities-portals', 'pi-hardware-price-shipping-eagle', '356 entries / 29 groups', 'Kingshill VI 00850', 'Frederiksted VI 00840', 'Unknown is not zero', 'GitHub followed by Archive.org', 'audit_eagle.py', 'UNTESTED', 'full recipient address/contact submissions', 'not autonomous web research']) {
    const normalized = marker.replace(/\s+/gu, ' ');
    assert.ok((prompt + ' ' + scoped).includes(normalized), marker);
  }
  for (const marker of ['tests/test_pi_research.py', 'tests/pi-research-policy.test.mjs', 'tools/pi-research/build.py', 'source IDs', 'mass-relabel historical stock', 'do not rerun']) {
    assert.ok((prompt + ' ' + scoped).toLowerCase().includes(marker.toLowerCase()), marker);
  }
  assert.match(read(scopedPath), /^---\napplyTo: ".*tools\/pi-research\/\*\*.*"\n---/u);
  assert.ok(read('docs/backlog/README.md').includes('two separate active workstreams'));
});

test('delivered dependency utility has pinned source/dependency and real local evidence without closing release gates', () => {
  const task = queue.tasks.find(t => t.id === queue.nextExecutableTask);
  const candidate = task.firstCandidate;
  const source = readFileSync(new URL('../' + candidate.source, import.meta.url));
  assert.ok(task.sources.includes(candidate.source));
  assert.equal(task.state, 'in-progress-local-utility-delivered');
  assert.equal(candidate.state, 'implemented-locally-release-blocked');
  assert.equal(source.byteLength, candidate.bytes);
  assert.equal(createHash('sha256').update(source).digest('hex'), candidate.sha256);
  assert.equal(candidate.staticInspectionOnly, false);
  assert.equal(candidate.initialHandoffWasStaticOnly, true);
  assert.equal(candidate.executedLocallyByRepositoryAgent, true);
  assert.equal(candidate.publicReleaseApproved, false);
  assert.equal(candidate.dependencyLead.originalCdnBytesVerified, false);
  assert.ok(source.toString('utf8').includes(`src="${candidate.dependencyLead.sourceAttributeUrl}"`));
  const localized = candidate.localizedDependency;
  const lock = JSON.parse(read('package-lock.json')).packages['node_modules/three-r128'];
  assert.equal(localized.licenseAndIntegrityVerified, true);
  assert.equal(localized.originalCdnByteEqualityClaimed, false);
  assert.equal(localized.npmIntegrity, lock.integrity);
  assert.equal(localized.version, lock.version);
  assert.equal(localized.sharedModernThreeUnchanged, '0.170.0');
  assert.equal(createHash('sha256').update(readFileSync(new URL('../node_modules/three-r128/build/three.min.js', import.meta.url))).digest('hex'), localized.fileSha256);
  assert.equal(candidate.localEvidence.unitCases, 17);
  assert.equal(candidate.localEvidence.browserCases, 15);
  assert.equal(candidate.localEvidence.failed, 0);
  assert.equal(candidate.localEvidence.skipped, 0);
  assert.equal(candidate.localEvidence.publicCatalogAdded, false);
  assert.equal(candidate.localEvidence.nativeAcceptance, false);
  assert.ok(candidate.remainingGates.some(s => s.includes('rights')));
  assert.ok(candidate.nextActions.some(s => s.includes('unsupported import')));
  assert.ok(read(queue.copilotHandoff.prompt).includes(candidate.sha256));
  const workflow = read('.github/workflows/backlog-app-restoration-review.yml');
  for (const marker of [candidate.source, candidate.alternate.source, 'tests/dice-ball-restoration*.mjs', candidate.localEvidence.unitCommand.replace('node --test ', ''), candidate.localEvidence.browserCommand, 'dice-ball-browser.log']) assert.ok(workflow.includes(marker), marker);
  const commands = queue.executionContract.preflightCommands;
  assert.deepEqual(commands.slice(0, 3), ['git status --short', 'git branch --show-current', 'git rev-parse HEAD']);
  assert.ok(commands.some(c => c.includes('--out .cache/')));
  assert.ok(commands.some(c => c.includes('tests/backlog-handoff.test.mjs') && c.includes('tests/pi-research-policy.test.mjs')));
  assert.match(queue.executionContract.capabilityRule, /read-only Copilot chat cannot/iu);
  assert.equal(queue.copilotHandoff.messageSentToLinkedChat, false);
  assert.ok(workflow.includes('tests/utility-downloads.test.mjs'));
  assert.ok(workflow.includes('tests/lib-utility-downloads.mjs'));
  for (const utility of ['gcw', 'cipher', 'dice-ball']) {
    const test = read(`tests/${utility}-restoration-browser.mjs`);
    assert.ok(test.includes('observeUtilityDownloads'));
    assert.match(test, /eventsEnabled:\s*true/u);
  }
});

test('delivered Quine keeps exact source/dependency pins, all real tools, independent local evidence and unclosed security/release gates', () => {
  const task = queue.tasks.find(t => t.id === queue.nextExecutableTask), quine = task.secondCandidate;
  assert.equal(quine.source, 'apps/quine_viewer (1).html');
  const source = readFileSync(new URL('../' + quine.source, import.meta.url));
  assert.equal(source.byteLength, quine.bytes); assert.equal(createHash('sha256').update(source).digest('hex'), quine.sha256);
  assert.equal(quine.state, 'implemented-locally-release-blocked'); assert.equal(quine.staticInspectionOnly, false);
  assert.equal(quine.executedLocally, true); assert.equal(quine.originalExecuted, false); assert.equal(quine.onlyOriginalSyntheticProjectsExecuted, true);
  assert.equal(quine.initialHandoffWasStaticOnly, true); assert.equal(quine.publicReleaseApproved, false);
  const localized = quine.localizedDependencies, lock = JSON.parse(read(localized.sourceLock)), packages = JSON.parse(read('package-lock.json')).packages;
  assert.equal(lock.schema, 'quine-dependency-lock/1'); assert.equal(lock.packages.length, localized.packages); assert.equal(lock.files.length, localized.hashedFiles);
  assert.equal(localized.completeNoticesReadAndEmbedded, true); assert.equal(localized.exactNpmIntegrityAndFileHashesVerified, true);
  assert.equal(localized.originalCdnByteEqualityClaimed, false); assert.equal(localized.independentSecurityAudit, false);
  for (const p of lock.packages) { assert.equal(packages[p.root].integrity, p.integrity, p.root); assert.equal(packages[p.root].version, p.version, p.root); }
  assert.equal(quine.localEvidence.unitCases, 25); assert.equal(quine.localEvidence.browserCases, 16);
  for (const key of ['failed', 'skipped']) assert.equal(quine.localEvidence[key], 0, key);
  for (const key of ['publicCatalogAdded', 'nativeAcceptance', 'originalUtilityExecuted']) assert.equal(quine.localEvidence[key], false, key);
  assert.equal(quine.limits.workerHardDeadlineMs, 8000); assert.equal(quine.limits.previewBestEffortWallMs, 15000);
  assert.equal(quine.limits.combinedInlinedCssMiB, 2);
  const regression = task.computationalCheckpointRegression; // Retain the scoped pre-UI aggregate, not evidence for later UI edits.
  assert.equal(regression.state, 'passed-local-working-tree-only'); assert.equal(regression.branch, queue.branch);
  assert.equal(task.previousLocalRegression.node.cases, quine.localEvidence.unitLogContainsCombinedCases, 'old Quine receipt is preserved as historical');
  assert.equal(regression.node.cases, 227); assert.equal(regression.node.includesI18nFoundationCases, 8); assert.equal(regression.node.includesAcmeStaticReviewCases, 8);
  assert.equal(regression.node.includesQuineUnitCases, quine.localEvidence.unitCases);
  assert.equal(regression.node.includesSharedDownloadObserverCases, task.firstCandidate.localEvidence.sharedDownloadObserver.unitCases);
  assert.ok(regression.node.command.includes(quine.localEvidence.unitCommand.replace('node --test ', '')));
  assert.equal(regression.chromium.suites.reduce((n, s) => n + s.tests, 0), regression.chromium.totalCases);
  assert.deepEqual(regression.chromium.suites.map(s => s.utility), ['gcw', 'cipher', 'dice-ball', 'quine', 'acme-core']);
  for (const suite of regression.chromium.suites) { assert.equal(suite.tests, suite.pass); assert.equal(suite.fail, 0); assert.equal(suite.skipped, 0); }
  assert.equal(regression.chromium.suites.find(s => s.utility === 'quine').tests, quine.localEvidence.browserCases);
  assert.equal(regression.hardwareIntegrity.cases, queue.tasks.find(t => t.id === 'pi-hardware-price-shipping-eagle').boundedFollowups[0].localValidation.pythonCases, 'historical computational receipt does not claim later hardware tests');
  assert.equal(regression.utilityBuilds.builds, regression.utilityBuilds.builtUtilities.length);
  assert.ok(regression.utilityBuilds.builtUtilities.includes('quine-viewer')); assert.equal(regression.utilityBuilds.freshnessChecks, 12);
  assert.equal(regression.packageChecks.commands, 6); assert.equal(regression.packageChecks.compiledApk, false);
  assert.equal(regression.packageChecks.publicApps, queue.sourceAccounting.publicApps);
  assert.equal(regression.packageChecks.networkApps, queue.sourceAccounting.networkApps);
  assert.equal(regression.packageChecks.privateApps, queue.sourceAccounting.privateAndroidApps);
  for (const scope of ['node', 'chromium', 'hardwareIntegrity']) for (const key of ['failed', 'skipped']) assert.equal(regression[scope][key], 0, `${scope}.${key}`);
  for (const key of ['remoteWorkflowDispatched', 'publicCatalogAdded', 'nativeAcceptance', 'wholeBacklogComplete']) assert.equal(regression[key], false, key);
  assert.ok(quine.localEvidence.freshnessCommandsVerified);
  assert.ok(quine.localEvidence.outputIdentity.bytes <= 16 * 1024 * 1024); assert.match(quine.localEvidence.outputIdentity.sha256, /^[\da-f]{64}$/u);
  assert.ok(quine.remainingGates.some(s => s.includes('rights'))); assert.ok(quine.remainingGates.some(s => s.includes('hostile-code CPU/memory')));
  assert.ok(quine.nextActions.some(s => s.includes('bound archive'))); assert.ok(quine.nextActions.some(s => s.includes('sandbox/CSP')));
  const workflow = read('.github/workflows/backlog-app-restoration-review.yml');
  for (const marker of [quine.source, 'tests/quine-restoration*.mjs', 'tests/lib-quine-fixtures.mjs', 'tests/fixtures/quine-independent-zip.json', 'tests/quine-restoration.test.mjs', quine.localEvidence.browserCommand, 'dice-ball quine-viewer acme-suite zip-viewer kryptos-vrml vincennes-viewer; do', 'quine-browser.log']) assert.ok(workflow.includes(marker), marker);
  const browser = read('tests/quine-restoration-browser.mjs'); assert.ok(browser.includes('observeUtilityDownloads')); assert.match(browser, /eventsEnabled:\s*true/u);
  const prompt = read(queue.copilotHandoff.prompt); assert.ok(prompt.includes(quine.source)); assert.ok(prompt.includes(quine.sha256));
  assert.equal(backlog.nextTranche.find(t => t.id === task.id).status, task.state); assert.equal(backlog.activeContinuation.wholeBacklogComplete, false);
});

test('retained ACME suite keeps its original source unexecuted and core/static evidence separate from local UI or release approval', () => {
  const task = queue.tasks.find(t => t.id === queue.nextExecutableTask), next = task.nextCandidate;
  assert.equal(next.source, 'apps/acme_suite_quine.html'); assert.ok(task.sources.includes(next.source));
  const source = readFileSync(new URL('../' + next.source, import.meta.url));
  assert.equal(source.byteLength, next.bytes); assert.equal(createHash('sha256').update(source).digest('hex'), next.sha256);
  assert.equal(next.state, 'implemented-locally-release-blocked'); assert.equal(next.originalInspectionOnly, true); assert.equal(next.originalExecutedLocally, false); assert.equal(next.authoredCoreExecutedLocally, true); assert.equal(next.adaptedSuiteUiExecutedLocally, true); assert.equal(next.publicReleaseApproved, false);
  assert.equal(next.initialStaticFindings.fullSourceReviewed, false); assert.equal(next.initialStaticFindings.cloudflareBeacon, true);
  assert.ok(read('.github/workflows/backlog-app-restoration-review.yml').includes(next.source));
  for (const text of ['Cloudflare', 'advertised 23-tool', 'ACME Labs']) assert.ok(read(queue.copilotHandoff.prompt).includes(text), text);
  assert.ok(next.nextActions.some(s => s.includes('complete immutable module'))); assert.ok(next.nextActions.some(s => s.includes('rights/security/native/public')));
  assert.equal(queue.releaseGate.wholeBacklogComplete, false); assert.equal(queue.copilotHandoff.messageSentToLinkedChat, false);
});


test('owner-priority multilingual tranche is real offline Dice UI only, with all shipped catalogs and unchanged payload/release boundaries', () => {
  const task = queue.tasks.find(t => t.id === queue.nextExecutableTask), candidate = task.firstCandidate, locale = candidate.interfaceLocalization;
  assert.deepEqual(locale.locales, ['en', 'de', 'es']); assert.equal(locale.keysPerLocale, 96);
  assert.equal(locale.foundationUnitCases, 8); assert.equal(locale.focusedUnitCases, candidate.localEvidence.unitCases + locale.foundationUnitCases);
  assert.equal(locale.browserCases, candidate.localEvidence.browserCases);
  for (const flag of ['networkRequired', 'persistentLocaleStorage', 'payloadsTranslated', 'libraryWideTranslation', 'independentLinguisticReview']) assert.equal(locale[flag], false, flag);
  for (const path of [locale.foundation, locale.messages, 'tests/utility-i18n.test.mjs']) assert.ok(task.sources.includes(path), path);
  assert.ok(locale.unchangedPayloads.includes('stable CSV schema/field values')); assert.ok(locale.unchangedPayloads.includes('original/custom oracle answers'));
  const workflow = read('.github/workflows/backlog-app-restoration-review.yml'); assert.ok(workflow.includes(locale.unitCommand.replace('node --test ', '')));
  assert.match(read(locale.foundation), /Runtime still falls/u); assert.match(read(locale.messages), /independently/u);
  assert.equal(candidate.previousLocalEvidence.unitCases, 16); assert.equal(candidate.previousLocalEvidence.browserCases, 11);
  assert.equal(task.previousLocalRegression.node.cases, 186); assert.equal(task.previousLocalRegression.chromium.totalCases, 46);
  assert.equal(task.multilingualCheckpointRegression.node.cases, 205); assert.equal(task.multilingualCheckpointRegression.chromium.totalCases, 50); assert.equal(task.computationalCheckpointRegression.chromium.totalCases, 55);
});

test('ACME authored-route inspector and computational checkpoint keep their historical static/core-only scope despite later retained-suite work', () => {
  const task = queue.tasks.find(t => t.id === queue.nextExecutableTask), review = task.nextCandidate.staticReview;
  assert.equal(review.advertisedRows, 23); assert.equal(review.interactiveRoutes, 17); assert.equal(review.manualOnlyRows, 6);
  assert.equal(review.unitCases, 8); assert.equal(review.moduleStatements, 107); assert.equal(review.pinnedContiguousModuleRegions, 6);
  assert.equal(review.authoredRegistryAndRoutesReviewed, true);
  for (const key of ['fullDependencySemanticAudit', 'originalExecuted', 'runtimeImplemented', 'dependencyIntegrityVerified', 'completeNoticesVerified', 'independentSecurityAudit']) assert.equal(review[key], false, key);
  for (const path of [review.inspector, review.guide, 'tests/acme-review.test.mjs']) { assert.ok(task.sources.includes(path), path); assert.ok(existsSync(new URL('../' + path, import.meta.url)), path); }
  for (const marker of ['Base64', 'HTTP', 'date_parse', 'palindrome', 'manual-only']) assert.ok(review.criticalFindings.some(text => text.includes(marker)), marker);
  assert.match(read(review.guide), /No supplied ACME bundle has been executed/u);
  const workflow = read('.github/workflows/backlog-app-restoration-review.yml'); assert.ok(workflow.includes('tests/acme-review.test.mjs'));
  assert.equal(task.nextCandidate.initialStaticFindings.fullSourceReviewed, false, 'historical initial triage stays historical, not rewritten as a full audit');
  const computation = task.nextCandidate.computationalCore;
  assert.equal(computation.unitCases, 22); assert.equal(computation.browserCases, 5); assert.deepEqual(computation.runtimeThirdPartyDependencies, []);
  assert.equal(computation.limits.factorTrials, 150000); assert.equal(computation.limits.parentWorkerDeadlineMs, 4000);
  for (const key of ['originalExecuted', 'adaptedSuiteUiExecuted', 'completeSuiteImplemented', 'newPublicApp', 'independentSecurityAudit', 'nativeAcceptance']) assert.equal(computation[key], false, key);
  for (const file of [computation.core, computation.worker, computation.protocol, computation.client, computation.guide]) { assert.ok(task.sources.includes(file)); assert.ok(existsSync(new URL('../' + file, import.meta.url))); }
  assert.ok(workflow.includes('tests/acme-core.test.mjs')); assert.ok(workflow.includes('node tests/acme-core-browser.mjs'));
  assert.equal(task.currentLocalRegression.node.includesAcmeCoreCases, 22);
  assert.equal(queue.copilotHandoff.checkpointCoordination.readOnlyContractStillApplies, true);
  assert.equal(queue.copilotHandoff.checkpointCoordination.i18nEditingReservationComplete, true);
  assert.equal(queue.releaseGate.wholeBacklogComplete, false);
});


test('complete retained ACME UI has exact source/full-notice and host locks, real files/browser controls, honest counts/refusals and the confirmed hardware-next order', () => {
  const task=queue.tasks.find(t=>t.id==='dependency-bound-utilities-portals'), next=task.nextCandidate, suite=next.retainedSuite;
  assert.equal(suite.state,'implemented-locally-release-blocked');assert.equal(next.adaptedSuiteUiExecutedLocally,true);assert.equal(next.originalExecutedLocally,false);
  assert.equal(suite.registryRows,23);assert.equal(suite.routes,17);assert.equal(suite.manualOnlyRows,6);assert.deepEqual(suite.retainedBindings,['Vb','Zb','Kb','Jb','fp','vp']);
  const dependencies=suite.dependencies,lock=JSON.parse(read(dependencies.sourceLock)),host=JSON.parse(read(dependencies.hostIdentityLock));
  assert.equal(lock.packages.length,9);assert.equal(lock.files.length,95);assert.equal(dependencies.packages,9);assert.equal(dependencies.hashedFiles,95);assert.equal(dependencies.fullNoticesEmbedded,true);assert.equal(dependencies.registrySriAndAvailableMembersCompared,true);
  for(const row of lock.files){const bytes=readFileSync(new URL('../'+row.path,import.meta.url));assert.equal(row.bytes,bytes.length,row.path);assert.equal(row.sha256,createHash('sha256').update(bytes).digest('hex'),row.path);}
  assert.equal(host.platform,'linux');assert.equal(host.arch,'x64');assert.equal(host.receipt.allRegularMembersMatch,true);assert.equal(host.receipt.regularMembers,3);assert.equal(host.receipt.lifecycleRun,false);assert.equal(host.package.version,'0.28.2');
  for(const path of [suite.guide,suite.builder,suite.runtime,suite.worker,suite.sourceReview,dependencies.sourceLock,dependencies.hostIdentityLock,dependencies.featherFullNotice,dependencies.acornContributors,'tests/acme-restoration.test.mjs','tests/acme-restoration-browser.mjs']){assert.ok(task.sources.includes(path),path);assert.ok(existsSync(new URL('../'+path,import.meta.url)),path);}
  assert.equal(suite.localEvidence.unitCases,19);assert.equal(suite.localEvidence.browserCases,21);for(const key of ['failed','skipped'])assert.equal(suite.localEvidence[key],0);
  const aggregate=task.currentLocalRegression, prior=task.retainedSuiteCheckpointRegression;
  assert.deepEqual([aggregate.node.cases,aggregate.chromium.totalCases,aggregate.hardwareIntegrity.cases],[247,76,55]);assert.deepEqual([prior.node.cases,prior.chromium.totalCases,prior.hardwareIntegrity.cases],[247,76,49]);
  assert.equal(aggregate.chromium.suites.reduce((n,row)=>n+row.tests,0),76);assert.equal(aggregate.utilityBuilds.builds,5);assert.equal(aggregate.utilityBuilds.freshnessChecks,15);
  for(const section of ['node','chromium','hardwareIntegrity'])for(const key of ['failed','skipped'])assert.equal(aggregate[section][key],0);for(const key of ['publicCatalogAdded','nativeAcceptance','wholeBacklogComplete'])assert.equal(aggregate[key],false);
  assert.equal(suite.limits.collectionJsonFileBytes,2097152);assert.equal(suite.limits.workerDeadlineMs,4000);assert.equal(suite.limits.canvasMaxMs,60000);
  for(const key of ['originalExecuted','publicCatalogAdded','nativeAcceptance'])assert.equal(suite.localEvidence[key],false);for(const key of ['wholeUpstreamPort','encryptionImplemented','actualServerOrHttpPingImplemented','manualOnlyRowsImplemented','newPublicApp'])assert.equal(suite[key],false);
  for(const key of ['originalDependencyEquality','fullNativeSourceAudit','independentSecurityAudit'])assert.equal(dependencies[key],false);
  const workflow=read('.github/workflows/backlog-app-restoration-review.yml');for(const marker of ['tests/acme-restoration*.mjs','tests/acme-restoration.test.mjs',suite.localEvidence.browserCommand,'quine-viewer acme-suite zip-viewer kryptos-vrml vincennes-viewer; do','acme-suite-browser.log'])assert.ok(workflow.includes(marker),marker);
  const browser=read('tests/acme-restoration-browser.mjs');assert.ok(browser.includes('observeUtilityDownloads'));assert.match(browser,/eventsEnabled:\s*true/u);assert.ok(browser.includes('2097153'));assert.ok(browser.includes('innerWidth'));assert.ok(browser.includes('3900'));
  assert.deepEqual(queue.currentOwnerSequence.confirmedOrder,['acme-ui-dependency-notices','acme-retained-suite-integration','pi-hardware-price-shipping-eagle','outstanding-independent-reviews-and-approvals']);assert.equal(queue.currentOwnerSequence.nextAfterLocalSuiteCheckpoint,'pi-hardware-price-shipping-eagle');
  assert.equal(queue.releaseGate.wholeBacklogComplete,false);assert.equal(suite.retainedFailures[0].passed,17);assert.equal(suite.retainedFailures[0].failed,3);assert.equal(suite.retainedFailures[1].failed,1);
});


test('new component checkpoint matches real all-entry projections without rewriting historical research or opening the schematic merge gate', () => {
  const task = queue.tasks.find(t => t.id === 'pi-hardware-price-shipping-eagle');
  const component = task.componentResearchCheckpoint;
  const validation = JSON.parse(read(task.deliveredEvidence.validation));
  const manifest = JSON.parse(read('docs/catalogues/pi-research/delivery-manifest.json'));
  const evidence = JSON.parse(read(component.evidence));
  assert.deepEqual(component.counts, validation.component_research);
  assert.equal(component.counts.catalogue_entries, 356); assert.equal(component.counts.groups, 29);
  assert.equal(component.counts.open_entries, 356);
  assert.equal(component.counts.complete_chip_sourcing, 0);
  assert.equal(component.counts.complete_procurement_boms, 0);
  assert.equal(component.counts.schematic_prerequisites_met, 0);
  assert.equal(component.counts.sources, evidence.sources.length);
  assert.equal(component.counts.technical_documents, evidence.papers.length);
  assert.equal(component.localValidation.hardwareGeneratedOutputs, manifest.files.length);
  assert.equal(component.localValidation.workbookSheets, validation.workbook_sheets);
  assert.equal(component.localValidation.hardwarePythonCases, 76);
  assert.equal(component.localValidation.componentPythonCases, 38);
  for (const key of ['remainingSchematicWorkStarted', 'pr274MergeConditionMet', 'procurementApproved', 'newNativePairs', 'ordersOrSellerContactOrConnectedUploads']) {
    assert.equal(component[key], key === 'newNativePairs' ? 0 : false, key);
  }
  assert.equal(component.labelIntakeIndependentlyAuditedPerBoard, false);
  assert.equal(component.localValidation.previousHdlEvidenceManifestSha256, 'aa880b0792289dacd85c89b2a8b7eb4d6684ff0e9be66bdb15a73b1790908fc7');
  assert.equal(component.localValidation.currentHdlEvidenceManifestSha256, createHash('sha256').update(read('tools/pi-hdl/generated/manifest.json')).digest('hex'));
  assert.equal(component.independentRetrievalTimestamp, null);
  assert.equal(queue.currentOwnerSequence.sourcingBeforeSchematics.pr274MergeConditionMet, false);
});
