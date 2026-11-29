import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const keyspace = read(".github/workflows/keyspace-review.yml");
const book = read(".github/workflows/book-publication-review.yml");
const runner = read("tools/run-browser-tests.mjs");

// Static fail-closed/publication contracts. These do not claim a remote CI run
// or replace the actual browser invocation exercised separately.
test("both scoped workflows use locked, required browser dependencies and least-privilege PR jobs", () => {
  for (const workflow of [keyspace, book]) {
    assert.match(workflow, /\n  pull_request:\n    paths:/);
    assert.match(workflow, /\n  workflow_dispatch:/);
    assert.match(workflow, /permissions:\n  contents: read/);
    assert.match(workflow, /timeout-minutes: \d+/);
    assert.match(workflow, /cancel-in-progress: true/);
    assert.match(workflow, /actions\/checkout@v5/);
    assert.match(workflow, /node-version: '22'/);
    assert.ok(workflow.includes("npm ci --ignore-scripts --no-audit --no-fund"));
    assert.ok(workflow.includes("await import('puppeteer-core'); await import('@sparticuz/chromium');"));
    assert.doesNotMatch(workflow, /continue-on-error|\|\|\s*true|pull_request_target|secrets\./);
    assert.ok(workflow.includes("tests/scoped-review-workflows.test.mjs"));
  }
});

test("Keyspace workflow checks the committed graph and runs strict pixels/offline checks with failure-preserving diagnostics", () => {
  for (const required of [
    "node tools/build_coins.mjs --check", "tests/coin-map.test.mjs", "tests/coin-workbench-dom.test.mjs",
    "--test-name-pattern='Keyspace' tests/webxdc-packages.test.mjs", "tests/04-lens-3d.mjs",
    "tests/11-wallet-coins.mjs", "tests/05-viewer-dom.mjs", "node tools/run-browser-tests.mjs --keyspace",
    "set -euo pipefail", "tee .cache/keyspace-coin-map/review.log", "if: ${{ always() }}", "retention-days: 7",
    "'sw.js'", "'sitek.xdc'", "'public/apps/keyspace/**'", "'js/**'",
  ]) assert.ok(keyspace.includes(required), required);
  assert.ok(keyspace.indexOf("tests/webxdc-packages.test.mjs\n") < keyspace.indexOf("node tools/run-browser-tests.mjs --keyspace"));
  assert.match(read("tests/keyspace-coin-map-browser.mjs"), /if \(!deps\) throw new Error/);
});

test("book/research workflow checks deterministic ZIP, bounded sources and privacy before real browser evidence", () => {
  for (const required of [
    "node tools/audit-wax-wallet.mjs --check", "node tools/build_greeran_book.mjs --check",
    "node tools/build-gusd-research-register.mjs --check", "tests/wax-wallet-book.test.mjs",
    "tests/gusd-research-guide.test.mjs", "tests/keybase-sasixp-review.test.mjs",
    "node tests/wax-wallet-book-browser.mjs", "node --test tests/greeran-book-intro-browser.test.mjs",
    "'tools/wikiinajar/public-corpus-policy.mjs'", "'docs/research/keybase-review/**'", "'docs/research/sasixp/**'",
  ]) assert.ok(book.includes(required), required);
  assert.ok(book.indexOf("node tools/build_greeran_book.mjs --check") < book.indexOf("node tests/wax-wallet-book-browser.mjs"));
  assert.match(read("tests/wax-wallet-book-browser.mjs"), /if \(!deps\) throw new Error/);
});

test("browser runner retains full sound/book suites, scopes Keyspace deliberately and rejects misspelled flags", () => {
  assert.ok(runner.includes('["tests/sound-apps-browser.mjs"]'));
  assert.ok(runner.includes('["tests/wax-wallet-book-browser.mjs"]'));
  assert.ok(runner.includes('["tests/openpgp-keybase-browser.mjs"]'));
  const set = runner.match(/const keyspaceSuites = new Set\(\[([^\]]+)\]\)/);
  assert.ok(set);
  const paths = [...set[1].matchAll(/"([^"]+)"/g)].map(([, path]) => path);
  assert.deepEqual(paths, ["tests/keyspace-coin-map-browser.mjs", "tests/07-browser.mjs", "tests/10-lens3d-wasm.mjs"]);
  assert.ok(runner.includes("!keyspaceOnly || keyspaceSuites.has(args[0])"));
  assert.ok(runner.includes("process.exitCode = status"));
  assert.ok(runner.includes('child.once("error", reject)'));
  const invalid = spawnSync(process.execPath, ["tools/run-browser-tests.mjs", "--keyspcae"], {
    cwd: root, encoding: "utf8", timeout: 15_000,
  });
  assert.equal(invalid.status, 1, invalid.stderr);
  assert.match(invalid.stderr, /Only --keyspace is supported/);
});
