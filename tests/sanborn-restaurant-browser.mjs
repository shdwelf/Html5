/** Real Chromium: full local manifest, renamed extracted XDCs, solid Blueprint,
 * missing/invalid source refusal, recovery and a truthful WebGL-only 2D fallback.
 * These are browser/package checks, not Android or actual messenger acceptance. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { unzipSync } from "../vendor/fflate/index.mjs";
import { buildSanbornRestaurant } from "../scripts/build-sanborn-restaurant-xdc.mjs";
import { parseSanbornManifest } from "../js/sanborn-restaurant-manifest.js";
import { restaurantFixture } from "./lib-sanborn-restaurant.mjs";
import { browserDeps, pngLitPixels, ROOT, serve, withBrowser } from "./lib-browser.mjs";

const deps = await browserDeps();
if (!deps) throw new Error("Pinned Chromium dependencies are required; no restaurant browser checks are skipped.");
const source = await readFile(path.join(ROOT, "sanborn-restaurant.wrl"), "utf8");
const meshCount = parseSanbornManifest(source).filter(row => row.kind === "BOX" || row.kind === "CYL").length;
const output = path.join(ROOT, ".cache/app-backlog/sanborn-restaurant/browser");
await mkdir(output, { recursive: true });
const { server, port } = await serve();
const origin = `http://127.0.0.1:${port}`;
const hash = value => createHash("sha256").update(value).digest("hex");
const frames = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const results = [];

async function boot(browser, url, { reply, noWebgl = false, html } = {}) {
  const page = await browser.newPage(), errors = [], external = [], requested = [];
  await page.setViewport({ width: 1500, height: 950 });
  page.on("pageerror", error => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on("request", request => {
    const target = new URL(request.url());
    if (target.origin !== new URL(url).origin && !["data:", "blob:"].includes(target.protocol)) {
      external.push(request.url()); return void request.abort();
    }
    if (target.pathname.toLowerCase().endsWith(".wrl")) {
      requested.push(decodeURIComponent(target.pathname));
      const response = typeof reply === "function" ? reply() : reply;
      if (response) return void request.respond(response);
    }
    if (html && request.isNavigationRequest()) return void request.respond({ status: 200, contentType: "text/html", body: html });
    void request.continue();
  });
  if (noWebgl) await page.evaluateOnNewDocument(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return /webgl/i.test(type) ? null : context.call(this, type, ...args);
    };
  });
  await page.goto(url, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => ["READY", "SOURCE ERROR", "2D FALLBACK"].includes(document.querySelector("#load-state")?.textContent), { timeout: 60000 });
  return { page, errors, external, requested };
}
async function assertFull(r) {
  assert.equal(await r.page.$eval("#load-state", node => node.textContent), "READY");
  assert.equal(await r.page.$eval("#object-count", node => Number(node.textContent)), meshCount);
  assert.equal(await r.page.evaluate(() => document.body.dataset.sceneSourceState), "loaded");
  assert.equal(await r.page.$eval("#sceneError", node => node.hidden), true);
  assert.equal(await r.page.$eval("#viewport", node => node.dataset.modelVisible), "true");
  assert.deepEqual(r.errors, []); assert.deepEqual(r.external, []);
}
async function closeServer(server) {
  // Chromium may leave a keep-alive or speculative socket open even after its
  // page is closed. No test work remains here: stop accepting, then release all
  // sockets so cleanup cannot hang and hide the following acceptance checks.
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}
async function extractedEdition(bytes, directory, action) {
  for (const [name, contents] of Object.entries(unzipSync(bytes))) {
    const destination = path.join(directory, name);
    await mkdir(path.dirname(destination), { recursive: true }); await writeFile(destination, contents);
  }
  const instance = await serve(directory);
  try { await action(`http://127.0.0.1:${instance.port}/index.html`); }
  finally { await closeServer(instance.server); }
}

try {
  await withBrowser(deps, async browser => {
    const r = await boot(browser, origin + "/sanborn-restaurant-4dwm.html"), page = r.page;
    try {
      const pixels = async () => { await frames(page); return (await page.$("#viewport")).screenshot(); };
      await test("canonical WebGL scene loads the complete real manifest and Live Light is a physical pointer target", async () => {
        await assertFull(r); assert.ok(meshCount > 40);
        assert.deepEqual(r.requested, ["/sanborn-restaurant.wrl"]);
        const state = await page.$eval("#light-btn", button => {
          const rect = button.getBoundingClientRect(), hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
          return { pressed: button.getAttribute("aria-pressed"), target: hit === button || button.contains(hit) };
        });
        assert.deepEqual(state, { pressed: "true", target: true });
        assert.equal(await page.$eval("#scene-source", node => node.textContent), "./sanborn-restaurant.wrl");
        await page.screenshot({ path: path.join(output, "viewport.png") });
        results.push({ id: "canonical-source", meshes: meshCount, passed: true });
      });
      await test("Live Light changes actual rendered pixels and keeps its layer and button in sync", async () => {
        const lit = hash(await pixels()); await page.click("#light-btn"); await frames(page);
        assert.equal(await page.$eval("#light-btn", node => node.getAttribute("aria-pressed")), "false");
        assert.equal(await page.$eval('[data-layer="livelight"]', node => node.checked), false);
        assert.equal(await page.$eval("#viewport", node => node.dataset.lightOn), "false");
        assert.notEqual(hash(await pixels()), lit); assert.deepEqual(r.errors, []);
        results.push({ id: "live-light", passed: true });
      });
      await test("Blueprint retains a solid cyan model with wiremesh off; linework-only is explicit and Viewport restores materials", async () => {
        await page.click('[data-mode="blueprint"]'); await frames(page);
        assert.equal(await page.$eval("#camera-readout", node => node.textContent), "PLAN");
        assert.equal(await page.$eval('[data-mode="blueprint"]', node => node.getAttribute("aria-pressed")), "true");
        assert.equal(await page.$eval("#viewport", node => node.dataset.materialStyle), "cyan-solid");
        assert.equal(await page.$eval("#viewport", node => node.dataset.modelVisible), "true");
        await page.click("#wire-btn");
        assert.equal(await page.$eval("#viewport", node => node.dataset.wireVisible), "false");
        const solid = await pixels();
        await page.screenshot({ path: path.join(output, "blueprint-solid.png") });
        await page.click('[data-layer="solid"]');
        assert.equal(await page.$eval("#viewport", node => node.dataset.modelVisible), "false");
        const empty = await pixels(); assert.notEqual(hash(solid), hash(empty));
        const solidPixels = pngLitPixels(solid, 80), emptyPixels = pngLitPixels(empty, 80);
        assert.ok(solidPixels.lit > emptyPixels.lit + 5000, "solid model contributes visible filled pixels with wiremesh disabled");
        await page.click("#wire-btn");
        assert.equal(await page.$eval("#viewport", node => node.dataset.wireVisible), "true");
        assert.equal(await page.$eval("#viewport", node => node.dataset.modelVisible), "false");
        assert.notEqual(hash(await pixels()), hash(empty));
        await page.screenshot({ path: path.join(output, "blueprint-linework-only.png") });
        await page.click('[data-layer="solid"]'); await page.click('[data-mode="viewport"]');
        assert.equal(await page.$eval("#viewport", node => node.dataset.modelVisible), "true");
        assert.equal(await page.$eval("#viewport", node => node.dataset.materialStyle), "original");
        assert.equal(await page.$eval("#camera-readout", node => node.textContent), "AXON");
        assert.deepEqual(r.errors, []); results.push({ id: "solid-blueprint-and-explicit-layers", passed: true });
      });
    } finally { await page.close(); }

    await test("staged app and actual extracted canonical XDC load the full model without external requests", async () => {
      const staged = await boot(browser, origin + "/public/apps/sanborn-restaurant-4dwm/index.html");
      try { await assertFull(staged); } finally { await staged.page.close(); }
      const fixture = await restaurantFixture();
      try {
        await extractedEdition(await readFile(path.join(ROOT, "sanborn-restaurant-4dwm.xdc")), path.join(fixture.root, "extracted-canonical"), async url => {
          const packed = await boot(browser, url);
          try { await assertFull(packed); } finally { await packed.page.close(); }
        });
      } finally { await fixture.dispose(); }
      results.push({ id: "actual-staged-and-xdc", passed: true });
    });

    await test("renamed display/WorldInfo titles and moved WRL paths boot from freshly built extracted packages", async () => {
      for (const scenePath of ["./sanborn-restaurant.wrl", "./scenes/Renamed Room.wrl"]) {
        const fixture = await restaurantFixture({ scenePath });
        try {
          const { bytes } = await buildSanbornRestaurant({ root: fixture.root });
          await extractedEdition(bytes, path.join(fixture.root, "extracted-renamed"), async url => {
            const edition = await boot(browser, url);
            try {
              await assertFull(edition); assert.equal(await edition.page.title(), "Renamed restaurant edition");
              assert.deepEqual(edition.requested, [scenePath.slice(1)]);
              assert.equal(await edition.page.$eval("#scene-source", node => node.textContent), scenePath);
              await edition.page.click("#source-btn");
              assert.match(await edition.page.$eval("#source-text", node => node.textContent), /Renamed Restaurant WorldInfo/u);
            } finally { await edition.page.close(); }
          });
        } finally { await fixture.dispose(); }
      }
      results.push({ id: "renamed-and-moved-wrl", editions: 2, passed: true });
    });

    await test("missing, HTML and manifest-free companions display SOURCE ERROR rather than the five-object demo", async () => {
      for (const reply of [{ status: 404, body: "missing synthetic file" }, { status: 200, body: "<html>wrong response</html>" }, { status: 200, body: '#VRML V2.0 utf8\nWorldInfo { title "No XDC rows" }\n' }]) {
        const broken = await boot(browser, origin + "/sanborn-restaurant-4dwm.html", { reply });
        try {
          assert.equal(await broken.page.$eval("#load-state", node => node.textContent), "SOURCE ERROR");
          assert.equal(await broken.page.$eval("#object-count", node => node.textContent), "0");
          assert.equal(await broken.page.evaluate(() => document.body.dataset.sceneSourceState), "error");
          assert.equal(await broken.page.$eval("#sceneError", node => node.hidden), false);
          assert.match(await broken.page.$eval("#sceneError", node => node.textContent), /No replacement demo/u);
          assert.equal(await broken.page.$eval("#fallbackCanvas", node => node.classList.contains("active")), false);
          assert.deepEqual(broken.errors, []); assert.deepEqual(broken.external, []);
        } finally { await broken.page.close(); }
      }
      results.push({ id: "missing-and-invalid-refused", cases: 3, passed: true });
    });

    await test("Retry Source recovers the full scene after restoring the missing companion", async () => {
      let missing = true;
      const recovered = await boot(browser, origin + "/sanborn-restaurant-4dwm.html", { reply: () => missing ? { status: 404, body: "synthetic missing companion" } : null });
      try {
        assert.equal(await recovered.page.$eval("#load-state", node => node.textContent), "SOURCE ERROR");
        missing = false;
        await Promise.all([recovered.page.waitForNavigation({ waitUntil: "load" }), recovered.page.click("#retry-source")]);
        await recovered.page.waitForFunction(() => document.querySelector("#load-state")?.textContent === "READY");
        await assertFull(recovered);
      } finally { await recovered.page.close(); }
      results.push({ id: "restored-source-retry", passed: true });
    });

    await test("WebGL failure alone retains the full-source 2D preview, not a replacement manifest", async () => {
      const fallback = await boot(browser, origin + "/sanborn-restaurant-4dwm.html", { noWebgl: true });
      try {
        assert.equal(await fallback.page.$eval("#load-state", node => node.textContent), "2D FALLBACK");
        assert.equal(await fallback.page.$eval("#object-count", node => Number(node.textContent)), meshCount);
        assert.equal(await fallback.page.evaluate(() => document.body.dataset.sceneSourceState), "loaded");
        assert.equal(await fallback.page.$eval("#sceneError", node => node.hidden), true);
        assert.match(await fallback.page.$eval("#webglFallback", node => node.textContent), /WebGL could not start/u);
        assert.equal(await fallback.page.$eval("#fallbackCanvas", node => node.classList.contains("active")), true);
        assert.deepEqual(fallback.errors, []); assert.deepEqual(fallback.external, []);
      } finally { await fallback.page.close(); }
      results.push({ id: "full-source-webgl-fallback", passed: true });
    });
  }, { protocolTimeout: 120000 });
  await writeFile(path.join(output, "results.json"), JSON.stringify({ scope: "Real local Chromium, no external requests; no Android or messenger-host claim.", results }, null, 2) + "\n");
} finally { await closeServer(server); }
