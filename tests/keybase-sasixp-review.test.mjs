import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PUBLIC_CORPUS_EXCLUDED_ASSETS, PUBLIC_CORPUS_EXCLUDED_SOURCES } from "../tools/wikiinajar/public-corpus-policy.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const load = (path) => JSON.parse(readFileSync(resolve(root, path), "utf8"));
const keybasePath = "docs/research/keybase-review/source-register.json";
const sasiPath = "docs/research/sasixp/source-register.json";
const keybase = load(keybasePath), sasi = load(sasiPath);

// These are local evidence/publication contracts, not a network test or a
// certificate that an external vendor's statements are true or still current.
test("bounded public reviews bind their local reports without inventing a web-capture receipt", () => {
  for (const register of [keybase, sasi]) {
    const bytes = readFileSync(resolve(root, register.report.path));
    assert.equal(register.report.bytes, bytes.length);
    assert.equal(register.report.sha256, createHash("sha256").update(bytes).digest("hex"));
    assert.equal(register.provenance.acquisitionTimestamp, null);
    assert.equal(register.provenance.rawCaptureInRepository, false);
    assert.match(register.provenance.referenceDateMeaning, /not a certified/i);
    assert.ok(register.provenance.limitation);
    assert.equal(new Set(register.sources.map((source) => source.id)).size, register.sources.length);
    for (const source of register.sources) {
      assert.match(source.url, /^https?:\/\//);
      assert.ok(source.observation);
      assert.equal(source.acquisitionTimestamp, null);
      assert.equal(source.rawCaptureInRepository, false);
      if (source.readChunks) {
        assert.ok(source.limit);
        assert.ok(source.readChunks.length > 0);
        assert.ok(source.readChunks.every((chunk) => Number.isInteger(chunk) && chunk >= 0));
      }
    }
  }
});

test("Keybase claims remain pinned source observations, not authenticated website, secret export or APK evidence", () => {
  assert.equal(keybase.sources.length, 22);
  assert.deepEqual(keybase.sources.map((source) => source.id), Array.from({ length: 22 }, (_, i) => `K${String(i + 1).padStart(2, "0")}`));
  const pinned = keybase.sources.filter((source) => source.gitBlob);
  assert.equal(pinned.length, 15);
  assert.match(keybase.upstream.commit, /^[0-9a-f]{40}$/);
  for (const source of pinned) {
    assert.equal(source.url, `https://github.com/${keybase.upstream.repository}/blob/${keybase.upstream.commit}/${source.path}`);
    assert.match(source.sha256, /^[0-9a-f]{64}$/);
    assert.match(source.gitBlob, /^[0-9a-f]{40}$/);
    assert.ok(Number.isInteger(source.bytes) && source.bytes > 0);
  }
  for (const [name, performed] of Object.entries(keybase.scope)) {
    assert.equal(performed, ["publicDocsRead", "publicSourceInspected"].includes(name), name);
  }
  const source = (id) => keybase.sources.find((entry) => entry.id === id);
  assert.match(source("K04").limit, /Historical UI/);
  assert.match(source("K03").observation, /Lockdown blocks website access/);
  assert.match(source("K05").limit, /Not a secret-key download/);
  assert.match(source("K07").observation, /Encrypted defaults/);
  assert.match(source("K15").observation, /debug signing/);
  assert.match(keybase.upstream.reportedCommitTimeMeaning, /not a local acquisition timestamp/);
  assert.ok(keybase.localBoundaries[0].paths.every((path) => existsSync(resolve(root, path))));
});

test("SASIxp preserves component and district-adoption limits without records, installer or license access", () => {
  assert.equal(sasi.sources.length, 6);
  for (const [name, performed] of Object.entries(sasi.scope)) {
    assert.equal(performed, name === "publicDocsRead", name);
  }
  const source = (id) => sasi.sources.find((entry) => entry.id === id);
  assert.match(source("S02").limit, /component facts are not universal/);
  assert.deepEqual(source("S02").readChunks, [0, 1, 2]);
  assert.match(source("S03").limit, /do not prove Pearson core support or EOL/);
  assert.match(source("S04").observation, /collectively/);
  assert.ok(sasi.boundedSearches.some((entry) => /Glendora/.test(entry.query) && /not evidence of non-use/.test(entry.finding)));
  assert.ok(sasi.failedOrUnverified.every((entry) => /fetch-failed/.test(entry.status)));
  assert.ok(sasi.unresolved.includes("GUSD adoption or migration"));
});

test("research reports have resolving local links and stay out of public manual corpora with their registers", () => {
  const index = readFileSync(resolve(root, "docs/README.md"), "utf8");
  for (const [register, path] of [[keybase, keybasePath], [sasi, sasiPath]]) {
    assert.ok(index.includes(register.report.path.slice(5)));
    assert.ok(PUBLIC_CORPUS_EXCLUDED_SOURCES.includes(register.report.path));
    assert.ok(PUBLIC_CORPUS_EXCLUDED_ASSETS.includes(path));
    assert.deepEqual(readdirSync(dirname(resolve(root, path))).sort(), ["source-register.json"], "no invented raw captures, vendor source or school records");
    const report = readFileSync(resolve(root, register.report.path), "utf8");
    for (const [, href] of report.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^[a-z]+:/i.test(href) || href.startsWith("#")) continue;
      const target = resolve(dirname(resolve(root, register.report.path)), href.split("#")[0]);
      assert.ok(target.startsWith(root) && existsSync(target), href);
    }
  }
});
