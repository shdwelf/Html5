import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildGusdResearchRegister } from "../tools/build-gusd-research-register.mjs";
import { PUBLIC_CORPUS_EXCLUDED_ASSETS, PUBLIC_CORPUS_EXCLUDED_SOURCES } from "../tools/wikiinajar/public-corpus-policy.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const guidePath = "docs/glendora-unified-records-guide-2026-11-17.md";
const registerPath = "docs/research/gusd-2026-11-17/source-register.json";
const guide = readFileSync(join(root, guidePath), "utf8");
const register = JSON.parse(readFileSync(join(root, registerPath), "utf8"));

test("the restored register is a reproducible bounded projection of all 52 exact draft citations", () => {
  assert.deepEqual(buildGusdResearchRegister({ check: true }), register);
  const references = new Map([...guide.matchAll(/^\[(G\d{2})\]:\s+(https:\/\/\S+)\s+"([^"]+)"$/gm)].map(([, id, url, title]) => [id, { url, title }]));
  assert.equal(references.size, 52); assert.equal(register.sources.length, references.size);
  assert.equal(new Set(register.sources.map((source) => source.id)).size, references.size);
  for (const source of register.sources) {
    assert.deepEqual({ url: source.url, title: source.title }, references.get(source.id));
    assert.ok(source.kind && source.draftObservation && source.limit);
    assert.match(source.evidenceStatus, /not independently refetched/);
    assert.ok(!("retrievedAt" in source) && !("rawCapture" in source));
  }
  const cited = [...new Set([...guide.matchAll(/\[(G\d{2})\]/g)].map(([, id]) => id))];
  assert.deepEqual(cited.sort(), [...references.keys()].sort());
  assert.equal(register.provenance.sha256, createHash("sha256").update(guide).digest("hex"));
  assert.equal(register.provenance.acquisitionTimestamp, null);
  assert.match(register.provenance.limitation, /not the source pages/);
});

test("Wayback labels, reading failures, period boundaries and schedule uncertainties remain explicit", () => {
  const source = (id) => register.sources.find((item) => item.id === id);
  assert.equal(source("G18").resolvedCaptureAsLabeled, "20000413162606");
  assert.match(source("G25").limit, /omitted calendar year/);
  assert.match(source("G15").limit, /Not all years or linked PDFs/);
  assert.match(source("G44").draftObservation, /human-verification/);
  assert.match(source("G44").limit, /No challenge bypassed/);
  assert.match(source("G14").limit, /No meeting-content or absence/);
  assert.match(source("G49").limit, /Not freshly rechecked/);
  assert.match(source("G11").limit, /Not confirmation this is the next meeting/);
  assert.match(source("G23").limit, /Not the 2001 commencement/);
  assert.match(source("G51").limit, /not backdate/);
  assert.match(guide, /not a collection of authenticated raw web captures or evidence of a fresh retrieval/);
  assert.match(guide, /does not establish that it is the next meeting/);
  assert.match(guide, /No connected personal app was accessed/i);
});

test("the guide's local companion links and documentation index resolve without adding invented evidence", () => {
  assert.ok(readFileSync(join(root, "docs/README.md"), "utf8").includes(guidePath.slice("docs/".length)));
  for (const [, target] of guide.matchAll(/\]\(([^)]+)\)/g)) {
    if (/^[a-z]+:/i.test(target) || target.startsWith("#")) continue;
    const path = resolve(dirname(join(root, guidePath)), target.split("#")[0]);
    assert.ok(path.startsWith(root) && existsSync(path), target);
  }
  assert.deepEqual(readdirSync(dirname(join(root, registerPath))).sort(), ["source-register.json"], "do not manufacture an earlier raw-capture archive");
});

test("the real public-docs copier excludes both personal drafts and their companion evidence, not only Markdown", () => {
  assert.ok(PUBLIC_CORPUS_EXCLUDED_SOURCES.includes(guidePath));
  assert.ok(PUBLIC_CORPUS_EXCLUDED_ASSETS.includes(registerPath));
  assert.ok(PUBLIC_CORPUS_EXCLUDED_ASSETS.includes("docs/research/wax-ypfaw-wam/ypfaw.wam_transfers.csv"));
  const directory = mkdtempSync(join(tmpdir(), "public-research-boundary-"));
  try {
    execFileSync(process.execPath, ["tools/wikiinajar/copy-public-docs.mjs", directory], { cwd: root, stdio: "pipe" });
    for (const source of [...PUBLIC_CORPUS_EXCLUDED_SOURCES, ...PUBLIC_CORPUS_EXCLUDED_ASSETS].filter((path) => path.startsWith("docs/"))) {
      assert.equal(existsSync(join(directory, source.slice(5))), false, source);
    }
    assert.ok(existsSync(join(directory, "research/socal-survey-2026-11-17/datasheet-excerpts.json")), "the non-personal survey layer's sources remain available offline");
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
