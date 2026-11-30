import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { fetchVerifiedCaseZip, CASE_ZIP_LIMITS } from "../js/casefiles-archive.js";
import { RAMROD } from "../js/krome-catalog.js";
import { zipSync, unzipSync } from "../vendor/fflate/browser.mjs";

const hash = (bytes, algorithm = "sha1") => createHash(algorithm).update(bytes).digest("hex");
const fixture = () => zipSync({
  "control.com": new Uint8Array([0xb8, 0, 0x4c, 0xcd, 0x21]),
  "READ.ME": new TextEncoder().encode("Original synthetic control. Never execute."),
  "RRR.DAT": new Uint8Array([1, 2, 3]),
});
const pin = bytes => ({ bytes: bytes.length, sha1: hash(bytes), fetchUrl: "https://archive.invalid/synthetic.zip" });

test("matching synthetic ZIP exposes only bounded static members and locally measured digests", async () => {
  const bytes = fixture(); let requests = 0;
  const record = await fetchVerifiedCaseZip(pin(bytes), { fetchImpl: async (url, options) => {
    requests++;
    assert.equal(url, pin(bytes).fetchUrl);
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "no-referrer");
    return new Response(bytes, { headers: { "content-length": String(bytes.length) } });
  } });
  assert.equal(requests, 1); assert.equal(record.verified, true);
  assert.equal(record.sha1, hash(bytes)); assert.equal(record.sha256, hash(bytes, "sha256"));
  assert.deepEqual(Object.keys(record.members), ["control.com", "READ.ME"]);
  assert.equal(record.members["RRR.DAT"], undefined, "game-data-like member is never inflated");
  assert.deepEqual(record.entries.find(row => row.name === "RRR.DAT"), { name: "RRR.DAT", bytes: 3, selected: false });
});

test("SHA-1 mismatch never invokes the ZIP parser or exposes members", async () => {
  const bytes = fixture(); let calls = 0;
  await assert.rejects(fetchVerifiedCaseZip({ ...pin(bytes), sha1: "0".repeat(40) }, {
    fetchImpl: async () => new Response(bytes), unzip: () => { calls++; throw new Error("must not reach unzip"); },
  }), /SHA-1 mismatch.*Nothing unpacked/u);
  assert.equal(calls, 0);
});

test("refused HTTP, wrong declared length and truncated bodies never reach the ZIP parser", async () => {
  const bytes = fixture(); let calls = 0;
  for (const response of [
    new Response("restricted", { status: 403 }),
    new Response(bytes, { headers: { "content-length": String(bytes.length + 1) } }),
    new Response(bytes.subarray(1)),
  ]) await assert.rejects(fetchVerifiedCaseZip(pin(bytes), { fetchImpl: async () => response, unzip: () => { calls++; } }), /refused|byte count|Content-Length/u);
  assert.equal(calls, 0);
});

test("oversized chunked replies are canceled at the pinned byte count before parsing", async () => {
  const bytes = fixture(); let canceled = false, parsed = false;
  const body = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(bytes.length + 1)); },
    cancel() { canceled = true; },
  });
  await assert.rejects(fetchVerifiedCaseZip(pin(bytes), { fetchImpl: async () => new Response(body), unzip: () => { parsed = true; } }), /stream exceeds/u);
  assert.equal(canceled, true); assert.equal(parsed, false);
});

test("invalid pins are refused before any network request and network work has an abort deadline", async () => {
  let called = false;
  await assert.rejects(fetchVerifiedCaseZip({ bytes: CASE_ZIP_LIMITS.archive + 1, sha1: "0".repeat(40) }, { fetchImpl: async () => { called = true; } }), /Invalid pinned/u);
  assert.equal(called, false);
  await assert.rejects(fetchVerifiedCaseZip(pin(fixture()), { timeoutMs: 10, fetchImpl: async (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(new Error("synthetic abort deadline")), { once: true });
  }) }), /abort deadline/u);
});

test("even hash-matching ZIPs retain entry, expansion and traversal refusal", async () => {
  const bytes = fixture();
  const options = { fetchImpl: async () => new Response(bytes) };
  await assert.rejects(fetchVerifiedCaseZip(pin(bytes), { ...options, unzip(_bytes, { filter }) {
    filter({ name: "huge.exe", originalSize: CASE_ZIP_LIMITS.expanded + 1 });
  } }), /expansion bound/u);
  for (const name of ["../control.exe", "/absolute.exe", "C:/control.exe", "path\\control.exe"]) {
    const hostile = zipSync({ [name]: new Uint8Array(1) });
    await assert.rejects(fetchVerifiedCaseZip(pin(hostile), { fetchImpl: async () => new Response(hostile) }), /ZIP name/u);
  }
  const many = zipSync(Object.fromEntries(Array.from({ length: 257 }, (_, i) => [`file-${i}.txt`, new Uint8Array(0)])));
  await assert.rejects(fetchVerifiedCaseZip(pin(many), { fetchImpl: async () => new Response(many) }), /entry/u);
});

test("canonical Ramrod recovery has no mirror/session fallback and all shipped controllers are current", () => {
  assert.match(RAMROD.shareware.fetchUrl, /\/msdos_Rodger_Ramrod_1996\/Rodger_Ramrod_1996\.zip$/u);
  const controller = readFileSync("js/casefiles.js", "utf8");
  const fetchBody = controller.slice(controller.indexOf("async function fetchRamrod()"), controller.indexOf("/* ---- kr0me corp panel"));
  assert.match(fetchBody, /fetchVerifiedCaseZip\(RAMROD\.shareware\)/u);
  assert.doesNotMatch(fetchBody, /exodos|player session|cdfwps\.rar|unzipSync/u);
  assert.match(controller, /if \(rec\?\.verified === true\)/u);
  for (const archive of ["casefiles.xdc", "sitek.xdc"]) {
    const files = unzipSync(readFileSync(archive));
    for (const file of ["js/casefiles.js", "js/casefiles-archive.js", "js/krome-catalog.js"]) {
      assert.deepEqual(Buffer.from(files[file]), readFileSync(file), `${archive}: stale ${file}`);
    }
  }
});

test("SITE-K shares one unchanged atlas while retaining both companions' local URLs", () => {
  const files = unzipSync(readFileSync("sitek.xdc"));
  const name = "san-gabriel-valley-field-atlas.djvu";
  assert.equal(Object.keys(files).filter(file => file.endsWith("/" + name)).length, 1);
  assert.deepEqual(Buffer.from(files["assets/sgv/" + name]), readFileSync("assets/sgv/" + name));
  for (const [app, script] of [["djvu-reader", "reader.js"], ["sgv-screensaver", "sgv-collection.js"]]) {
    const source = new TextDecoder().decode(files[`public/apps/${app}/${script}`]);
    assert.ok(source.includes(`../../../assets/sgv/${name}`), app);
    assert.equal(files[`public/apps/${app}/${name}`], undefined, "duplicate is absent only in the collection package");
  }
  const prefix = "public/apps/sgv-screensaver/dalton/";
  const manifest = JSON.parse(new TextDecoder().decode(files[prefix + "manifest.json"]));
  assert.equal(files[prefix + "usgs-3dep.tif"], undefined);
  assert.equal(manifest.sharedResources["usgs-3dep.tif"].path, "../../../../assets/sgv/dalton-dem/usgs-3dep.tif");
  assert.equal(hash(files["assets/sgv/dalton-dem/usgs-3dep.tif"], "sha256"), manifest.sharedResources["usgs-3dep.tif"].sha256);
  for (const [file, record] of Object.entries(manifest.files)) {
    assert.equal(files[prefix + file]?.length, record.bytes, file);
    assert.equal(hash(files[prefix + file], "sha256"), record.sha256, file);
  }
});

test("compressed standalone Ghidra assets round-trip to the exact upstream source bytes", () => {
  const html = readFileSync("casefiles-inlined.html", "utf8");
  const literal = html.match(/const __GHIDRA_ASSETS = (\{[\s\S]*?\n\});/u);
  assert.ok(literal, "standalone retains an embedded asset map");
  for (const [name, base64] of Object.entries(JSON.parse(literal[1]))) {
    assert.deepEqual(inflateRawSync(Buffer.from(base64, "base64")), readFileSync(`wasm/ghidra/${name}`), name);
  }
  assert.match(html, /function fetchVerifiedCaseZip/u);
});
