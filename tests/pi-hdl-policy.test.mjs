// Repository handoff/CI wiring only. Actual HDL execution has separate Python controls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const queue = JSON.parse(read('docs/backlog/queue.json'));
const task = queue.tasks.find(t => t.id === 'pi-hardware-price-shipping-eagle');


test('latest owner order puts all-entry sourcing/documents/BOMs before schematic, HDL, NI, MATLAB and real GEE gates', () => {
  assert.deepEqual(queue.currentOwnerSequence.explicitEngineeringOrder, [
    'all-entry-chip-sourcing-whitepapers-and-boms', 'native-schematics', 'vlsi-vhdl', 'national-instruments', 'matlab', 'earthenterprise-bootable-qcow2-iso',
  ]);
  assert.equal(queue.currentOwnerSequence.engineeringOrderOverridesDefaultAppOrSkuQueue, true);
  assert.match(task.nextActions[0], /chip sourcing.*all356/u);
  assert.equal(queue.currentOwnerSequence.sourcingBeforeSchematics.complete, false);
  assert.equal(queue.currentOwnerSequence.sourcingBeforeSchematics.pr274MergeConditionMet, false);
  assert.match(read('docs/backlog/README.md'), /Latest owner engineering order/u);
  assert.equal(queue.releaseGate.wholeBacklogComplete, false);
});

test('bounded HDL evidence never closes whole-board, NC, tool-license or physical-manufacturing gates', () => {
  const record = task.boundedHdlCheckpoint;
  const source = JSON.parse(read('tools/pi-hdl/generated/source-map.json'));
  assert.equal(record.selectedLanes, source.lanes.length);
  assert.equal(record.manualManufacturerPinComparisons, source.pin_assignment_comparisons);
  assert.equal(record.explicitNetComparisons, source.pins_with_explicit_nets);
  assert.equal(record.bothWithoutExplicitNet, source.pins_without_explicit_nets);
  assert.equal(record.bomCadPlacements, source.bom_placements);
  assert.equal(record.noExplicitNetIsIntentionalNcApproval, false);
  assert.equal(record.nativePairsDelivered, 2);
  assert.equal(record.catalogueEntriesWithoutNativePairs, 354);
  for (const name of ['niVendorCompilePerformed', 'matlabExecuted', 'hdlCoderExecuted', 'fpgaBitstreamProduced',
    'pdkSelected', 'placedRouted', 'gdsiiProduced', 'nativeCadOpened', 'ercRun', 'drcRun', 'manufacturingApproved']) {
    assert.equal(record[name], false, name);
  }
  for (const path of [record.guide, record.manifest, record.ciWorkflow]) assert.ok(existsSync(new URL('../' + path, import.meta.url)));
  assert.equal(task.deliveredEvidence.rowAccountingIsCompleteResearch, false);
});

test('all authored generator/RTL/integration/control inputs and generated outputs retain current byte hashes', () => {
  const manifest = JSON.parse(read('tools/pi-hdl/generated/manifest.json'));
  for (const row of manifest.inputs) {
    const bytes = readFileSync(new URL('../' + row.path, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), row.sha256, row.path);
  }
  for (const row of manifest.generated) {
    const bytes = readFileSync(new URL('../tools/pi-hdl/' + row.path, import.meta.url));
    assert.equal(bytes.length, row.bytes, row.path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), row.sha256, row.path);
  }
});

test('HDL CI requires real Yosys and GHDL including faults, without silent skips or vendor/source uploads', () => {
  const workflow = read('.github/workflows/pi-hdl.yml');
  for (const marker of ['PI_HDL_REQUIRE_TOOLS: \'1\'', '--require-yosys --require-ghdl',
    'tests/test_pi_hdl_tools.py -v', 'tests/test_pi_hdl.py -v', 'build.py --check',
    '--require-hashes --only-binary=:all:', 'ghdl --version', 'actions/setup-node@v4',
    'node-version: \'22\'', "      - 'tests/pi-hdl-policy.test.mjs'", "      - 'docs/backlog/queue.json'"]) assert.ok(workflow.includes(marker), marker);
  // A trailing colon followed by space in --only-binary=:all: must be in a
  // block scalar, not an invalid YAML plain run value.
  assert.match(workflow, /name: Install hash-pinned WASM synthesis dependencies only\n\s+run: \|\n\s+python/u);
  assert.match(workflow, /permissions:\s*\n\s+contents: read/u);
  assert.doesNotMatch(workflow, /pull_request_target|actions\/upload-artifact|continue-on-error/u);
  assert.equal(task.boundedHdlCheckpoint.ciRequiresGhdlAndYosysWithoutSkips, true);
  assert.equal(task.boundedHdlCheckpoint.localValidation.ghdlSimulationRunLocally, false);
  assert.equal(task.boundedHdlCheckpoint.localValidation.missingGhdlClassSkips, 1);
});
