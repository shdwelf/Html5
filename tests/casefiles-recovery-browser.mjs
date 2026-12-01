/** Real controller/Chromium with intercepted ORIGINAL synthetic archive bytes.
 * No game download, native executable execution, emulator or third-party request.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { zipSync, unzipSync } from "../vendor/fflate/browser.mjs";
import { browserDeps, ROOT, serve, withBrowser } from "./lib-browser.mjs";
import { assertEmbeddedEbook } from "./lib-ebook-ui.mjs";

const deps = await browserDeps();
assert.ok(deps, "Pinned Chromium is required; no recovery checks are skipped");
const bytes = zipSync({ "control.com": new Uint8Array([0xb8, 0, 0x4c, 0xcd, 0x21]), "RRR.DAT": new Uint8Array([1, 2, 3]) });
const sha1 = createHash("sha1").update(bytes).digest("hex"), sha256 = createHash("sha256").update(bytes).digest("hex");
const syntheticMetadata = text => text.replaceAll('sha1: "40154b55114302155ea19ffeb63102e7959ed98f"', `sha1: "${sha1}"`).replaceAll("bytes: 8433873", `bytes: ${bytes.length}`);
const stop = server => new Promise((resolve, reject) => { server.close(error => error ? reject(error) : resolve()); server.closeAllConnections(); });
await mkdir(path.join(ROOT, ".cache/document-workshop"), { recursive: true });
const temporary = await mkdtemp(path.join(ROOT, ".cache/document-workshop/casefiles-xdc-"));
const local = await serve(ROOT);
let packed;
try {
  for (const [name, contents] of Object.entries(unzipSync(await readFile(path.join(ROOT, "casefiles.xdc"))))) {
    const target = path.join(temporary, name);
    await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, contents);
  }
  packed = await serve(temporary);
  for (const [edition, url] of [
    ["authored", `http://127.0.0.1:${local.port}/casefiles.html`],
    ["standalone", `http://127.0.0.1:${local.port}/casefiles-inlined.html`],
    ["actual extracted XDC", `http://127.0.0.1:${packed.port}/index.html`],
  ]) await test(`${edition}: real WASM boots; matching synthetic ZIP opens; mismatch/refusal clears all member actions`, { timeout: 90000 }, async () => {
    await withBrowser(deps, async browser => {
      const page = await browser.newPage(), errors = [], unexpected = [], archives = [];
      let mode = "match";
      page.on("pageerror", error => errors.push(error.message));
      await page.setRequestInterception(true);
      page.on("request", request => {
        void (async () => {
          const target = new URL(request.url());
          if (target.hostname === "archive.org") {
            archives.push(target.pathname);
            assert.equal(target.pathname, "/download/msdos_Rodger_Ramrod_1996/Rodger_Ramrod_1996.zip");
            const corrupt = new Uint8Array(bytes); corrupt[0] ^= 1;
            return request.respond({ status: mode === "refused" ? 403 : 200,
              headers: { "access-control-allow-origin": "*", "content-type": "application/zip" },
              body: Buffer.from(mode === "refused" ? "restricted synthetic response" : mode === "match" ? bytes : corrupt) });
          }
          if (target.origin !== new URL(url).origin && !["blob:", "data:"].includes(target.protocol)) {
            unexpected.push(request.url()); return request.abort();
          }
          if (target.pathname.endsWith("/js/krome-catalog.js")) return request.respond({ status: 200, contentType: "text/javascript", body: syntheticMetadata(await readFile(path.join(ROOT, "js/krome-catalog.js"), "utf8")) });
          if (target.href === url && edition === "standalone") return request.respond({ status: 200, contentType: "text/html", body: syntheticMetadata(await readFile(path.join(ROOT, "casefiles-inlined.html"), "utf8")) });
          if (target.pathname === "/favicon.ico") return request.respond({ status: 204 });
          return request.continue();
        })().catch(error => { errors.push(error.message); void request.abort().catch(() => {}); });
      });
      try {
        await page.goto(url, { waitUntil: "load" });
        await page.waitForFunction(() => document.getElementById("engineChip")?.textContent === "GHIDRA WASM · ready", { timeout: 45000 });
        await page.click('[data-case="ramrod"]');
        assert.match(await page.$eval("#casePanel", node => node.textContent), /access-restricted \/ stream-only/u);
        assert.match(await page.$eval("#ramrodFullReference", node => node.textContent), /uploader-described full game.*static decompiler.*No automatic RAR fetch/su);
        assert.equal(await page.$$eval("#ramrodFullListing tbody tr", nodes => nodes.length), 7);
        assert.equal(await page.$$eval("#ramrodFullListing button", nodes => nodes.length), 0, "listing rows are not recovered-member actions");
        const drop = async (data, name) => page.evaluate((data, name) => {
          const transfer = new DataTransfer();
          transfer.items.add(new File([new Uint8Array(data)], name));
          const input = document.getElementById("fileInput");
          input.files = transfer.files;
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }, data, name);
        const beforeRefusal = await page.$eval("#statLine", node => node.textContent);
        for (const name of ["synthetic.rar", "rar-renamed.bin"]) {
          await drop([82, 97, 114, 33, 26, 7, 1, 0], name);
          await page.waitForFunction(name => document.getElementById("engineLog").lastElementChild?.textContent.includes(`${name}: not opened`), {}, name);
          assert.match(await page.$eval("#engineLog .line:last-child", node => node.textContent), /RAR container not supported.*Nothing unpacked/u);
          assert.equal(await page.$eval("#statLine", node => node.textContent), beforeRefusal, "RAR never replaces the current artifact with raw COM analysis");
        }
        await drop([0xb8, 0, 0x4c, 0xcd, 0x21], "local-control.com");
        await page.waitForFunction(() => document.getElementById("engineLog").lastElementChild?.textContent.startsWith("loaded local-control.com"));
        assert.match(await page.$eval("#statLine", node => node.textContent), /local drop \(not hash-verified\)/u);
        await drop([...bytes], "local-control.zip");
        await page.waitForFunction(() => document.querySelector("#dossierBody > .case-block h3")?.textContent.startsWith("local-control.zip"));
        assert.equal(await page.$$eval("#dossierBody > .case-block:first-child .member-row", nodes => nodes.length), 1, "game data remains metadata-only in local ZIP too");
        assert.doesNotMatch(await page.$eval("#dossierBody > .case-block:first-child", node => node.textContent), /RRR\.DAT/u);
        await drop([...zipSync({ "assets.dat": new Uint8Array([1, 2, 3]) })], "assets-only.zip");
        await page.waitForFunction(() => document.querySelector("#dossierBody > .case-block h3")?.textContent.startsWith("assets-only.zip"));
        assert.equal(await page.$$eval("#dossierBody > .case-block:first-child .member-row", nodes => nodes.length), 0);
        assert.match(await page.$eval("#dossierBody > .case-block:first-child", node => node.textContent), /No bounded code\/text members selected.*nothing sent to static analysis/u);
        assert.equal(archives.length, 0, "listing display and local inputs never fetch the full RAR or any archive");
        await page.click('[data-case="ramrod"]');
        await page.click("#btnFetchRamrod");
        await page.waitForFunction(() => document.getElementById("ramrodStatus")?.textContent === "byte count + sha1 ✓ verified");
        assert.equal(await page.$$eval("#ramrodMembers .member-row", nodes => nodes.length), 1);
        assert.match(await page.$eval("#ramrodMembers", node => node.textContent), new RegExp(sha256, "u"));
        assert.equal(await page.$eval("#ramrodMembers .member-name", node => node.textContent), "control.com");
        await page.click('[data-case="krome"]'); await page.click('[data-case="ramrod"]');
        assert.equal(await page.$$eval("#ramrodMembers .member-row", nodes => nodes.length), 1, "verified session record survives case selection");
        mode = "mismatch";
        await page.click("#btnFetchRamrod");
        await page.waitForFunction(() => document.getElementById("ramrodStatus")?.textContent === "refused — no members opened");
        assert.match(await page.$eval("#ramrodMembers", node => node.textContent), /SHA-1 mismatch/u);
        assert.equal(await page.$$eval("#ramrodMembers .member-row", nodes => nodes.length), 0);
        assert.doesNotMatch(await page.$eval("#dossierBody", node => node.textContent), /Recovered members/u);
        await page.click('[data-case="krome"]'); await page.click('[data-case="ramrod"]');
        assert.equal(await page.$$eval("#ramrodMembers .member-row", nodes => nodes.length), 0, "mismatch cannot restore an old verified record");
        mode = "refused";
        await page.click("#btnFetchRamrod");
        await page.waitForFunction(() => document.getElementById("ramrodStatus")?.textContent === "refused — no members opened");
        assert.match(await page.$eval("#ramrodMembers", node => node.textContent), /HTTP 403/u);
        assert.equal(await page.$$eval("#ramrodMembers .member-row", nodes => nodes.length), 0);
        assert.equal(archives.length, 3, "one canonical request per click, never a mirror");
        assert.deepEqual(unexpected, []); assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  });
  await test("actual SITE-K renders shared atlas/terrain, converts a synthetic ebook and retains the exact GeoTIFF download", { timeout: 60000 }, async () => {
    const destination = path.join(temporary, "sitek");
    for (const [name, contents] of Object.entries(unzipSync(await readFile(path.join(ROOT, "sitek.xdc"))))) {
      if (name.endsWith("/")) continue;
      if (!name.startsWith("public/apps/djvu-reader/") && !name.startsWith("public/apps/sgv-screensaver/dalton/") && !["assets/sgv/san-gabriel-valley-field-atlas.djvu", "assets/sgv/dalton-dem/usgs-3dep.tif"].includes(name)) continue;
      const target = path.join(destination, name);
      await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, contents);
    }
    const collection = await serve(destination);
    try {
      await withBrowser(deps, async browser => {
        const page = await browser.newPage(), errors = [], external = [], bad = [];
        page.on("pageerror", error => errors.push(error.message));
        page.on("response", response => { if (response.status() >= 400) bad.push(response.url()); });
        await page.setRequestInterception(true);
        page.on("request", request => {
          const target = new URL(request.url());
          if (/^https?:/u.test(target.protocol) && target.port !== String(collection.port)) { external.push(request.url()); void request.abort(); }
          else if (target.pathname === "/favicon.ico") void request.respond({ status: 204 });
          else void request.continue();
        });
        await page.goto(`http://127.0.0.1:${collection.port}/public/apps/djvu-reader/index.html`, { waitUntil: "load" });
        await page.click("#atlasButton");
        await page.waitForFunction(() => document.getElementById("status").textContent === "Page 1 of 8 rendered locally.");
        await assertEmbeddedEbook(page);
        await page.goto(`http://127.0.0.1:${collection.port}/public/apps/sgv-screensaver/dalton/index.html`, { waitUntil: "load" });
        await page.waitForFunction(() => document.body.dataset.ready === "true" && Number(document.body.dataset.frames) > 2);
        assert.equal(await page.evaluate(() => document.body.dataset.hashCheck), "sample SHA-256 verified");
        assert.equal(await page.evaluate(() => document.body.dataset.mode), "3d");
        const tiff = await page.$eval('a[href$="usgs-3dep.tif"]', node => node.href);
        assert.match(tiff, /\/assets\/sgv\/dalton-dem\/usgs-3dep\.tif$/u);
        const response = await fetch(tiff); assert.equal(response.status, 200);
        assert.equal(createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex"), "7d789e4d8425961ef83c661ab1ef0ccab6276373fdded0a2f4a43fcfffc8a9e2");
        assert.deepEqual(errors, []); assert.deepEqual(external, []); assert.deepEqual(bad, []);
      });
    } finally { await stop(collection.server); }
  });
} finally {
  if (packed) await stop(packed.server);
  await stop(local.server);
  await rm(temporary, { recursive: true, force: true });
}
