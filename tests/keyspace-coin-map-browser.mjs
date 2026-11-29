/** Real Three.js pixels/picking, local public-vector derivation and packaged parity. */
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { inflateSync } from "node:zlib";
import { unzipSync } from "fflate";
import { buildCoinMap, coinMapCameraDistance } from "../js/coin-map.js";
import { researchedNetworks } from "../js/coin-research.js";
import { browserDeps, serve, withBrowser, ROOT } from "./lib-browser.mjs";

const deps = await browserDeps();
if (!deps) throw new Error("Keyspace visual validation needs the locked Chromium harness; refusing a silent skip.");
const load = async (path) => JSON.parse(await readFile(join(ROOT, path), "utf8"));
const coins = (await load("config/coins-top500.json")).assets;
const networks = researchedNetworks(coins, await load("config/token-networks.json"), await load("config/chain-research.json"));
const model = buildCoinMap(coins, networks);
const supported = coins.filter((coin) => coin.derive).length;
const unsupported = coins.length - supported;
const vector = "abandon ".repeat(11) + "about"; // public BIP-39 test vector only
const directory = await mkdtemp(join(tmpdir(), "keyspace-visual-package-"));
const screenshots = join(ROOT, ".cache/keyspace-coin-map/browser");
await mkdir(screenshots, { recursive: true });
const files = unzipSync(await readFile(join(ROOT, "keyspace.xdc")));
for (const [path, bytes] of Object.entries(files)) {
  if (path.endsWith("/")) continue;
  assert.ok(!path.startsWith("/") && !path.split("/").includes(".."));
  const target = join(directory, path);
  await mkdir(join(target, ".."), { recursive: true }); await writeFile(target, bytes);
}
const rootServer = await serve();
const packageServer = await serve(directory);
const editions = [
  { name: "canonical", origin: `http://127.0.0.1:${rootServer.port}`, path: "/keyspace.html", base: "/" },
  { name: "staged", origin: `http://127.0.0.1:${rootServer.port}`, path: "/public/apps/keyspace/index.html", base: "/public/apps/keyspace/" },
  { name: "extracted-xdc", origin: `http://127.0.0.1:${packageServer.port}`, path: "/index.html", base: "/" },
];

// Decode the composited PNG. A live WebGL context and text counters alone do
// not prove any of the asset points actually made it to the screen.
function coloredPixels(png) {
  let offset = 8, width, height, bpp; const chunks = [];
  while (offset + 8 < png.length) {
    const length = png.readUInt32BE(offset), type = png.toString("ascii", offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      assert.equal(data[12], 0); bpp = data[9] === 6 ? 4 : data[9] === 2 ? 3 : 0;
    } else if (type === "IDAT") chunks.push(data);
    offset += 12 + length;
  }
  assert.ok(bpp && width && height);
  const stride = width * bpp, raw = inflateSync(Buffer.concat(chunks)), decoded = Buffer.alloc(height * stride);
  const paeth = (a, b, c) => { const p = a + b - c, x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c); return x <= y && x <= z ? a : y <= z ? b : c; };
  const result = { pending: 0, derived: 0, unsupported: 0 };
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x, a = x >= bpp ? decoded[index - bpp] : 0;
      const b = y ? decoded[index - stride] : 0, c = y && x >= bpp ? decoded[index - stride - bpp] : 0;
      decoded[index] = (line[x] + (filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : filter === 4 ? paeth(a, b, c) : 0)) & 255;
    }
    // Exclude the CSS keyboard-focus outline; it is intentionally cyan and
    // must not be mistaken for thousands of unfiltered WebGL asset pixels.
    if (y < 4 || y >= height - 4) continue;
    for (let x = 4 * bpp; x < stride - 4 * bpp; x += bpp) {
      const index = y * stride + x, r = decoded[index], g = decoded[index + 1], b = decoded[index + 2];
      if (g > 100 && b > 140 && b > g * 1.04 && r < g * 0.7) result.pending++;
      if (g > 120 && g > b * 1.2 && r < g * 0.6) result.derived++;
      if (r > 120 && r > g * 1.15 && b < g * 0.6) result.unsupported++;
    }
  }
  return result;
}

async function boot(browser, edition, width = 1400, height = 1000) {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  const errors = [], external = [];
  await page.setViewport({ width, height, hasTouch: width < 860, isMobile: width < 860 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== edition.origin) {
      external.push(request.url()); void request.abort();
    } else void request.continue();
  });
  await page.goto(edition.origin + edition.path, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction((count) => document.getElementById("stage").dataset.coinMapTotal === String(count) && /Checksum valid/.test(document.getElementById("status").textContent), { timeout: 60000 }, coins.length);
  // The same camera math as the app, projected by real Three.js. The following
  // pointer/touch event must actually pick that point and update the real UI.
  async function point(id) {
    const position = model.nodes.find((node) => node.id === id).position;
    const rect = await page.$eval("#stage", (element) => { const r = element.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; });
    return page.evaluate(async ({ position, rect, distance, base }) => {
      const THREE = await import(base + "vendor/three.module.min.js");
      const camera = new THREE.PerspectiveCamera(55, rect.width / rect.height, 0.05, 80);
      camera.position.set(0, 0, distance); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
      const p = new THREE.Vector3(...position).project(camera);
      return { x: rect.left + (p.x + 1) * rect.width / 2, y: rect.top + (1 - p.y) * rect.height / 2 };
    }, { position, rect, distance: coinMapCameraDistance(model, Math.floor(rect.width) / Math.floor(rect.height)), base: edition.base });
  }
  return { page, point, async close() {
    try { assert.deepEqual(errors, [], "no runtime exceptions"); assert.deepEqual(external, [], "no automatic public-address, RPC or metadata requests"); }
    finally { await context.close(); }
  } };
}
async function pixels(page) { return coloredPixels(await (await page.$("#stage")).screenshot()); }
async function applyVector(page) {
  await page.evaluate((phrase) => {
    const input = document.getElementById("phrase"); input.value = phrase; input.dispatchEvent(new Event("input", { bubbles: true }));
    document.getElementById("apply").click();
  }, vector);
  await page.waitForFunction(() => document.getElementById("hex").textContent === "0".repeat(32) && /Checksum valid/.test(document.getElementById("status").textContent));
}

try {
  await withBrowser(deps, async (browser) => {
    for (const edition of editions) {
      await test(`${edition.name}: all assets really rasterise, receive-address results recolor them offline, and clear removes stale leaves`, { timeout: 180000 }, async () => {
        const ui = await boot(browser, edition), { page } = ui;
        try {
          assert.equal(await page.$eval("#formSel", (select) => select.value), "constellation");
          const initial = await pixels(page);
          assert.ok(initial.pending > supported * 15 && initial.unsupported > unsupported * 10, JSON.stringify(initial));
          assert.equal(initial.derived, 0, "registry support must never pretend to be an actual derived leaf");
          const target = await ui.point("eth-ethereum");
          await page.mouse.click(target.x, target.y);
          await page.waitForFunction(() => document.getElementById("topCoin").value === "eth-ethereum");
          await page.focus("#stage"); await page.keyboard.press("ArrowRight");
          assert.equal(await page.$eval("#topCoin", (el) => el.value), "usdt-tether");
          await page.$eval("#topCoinGroup", (el) => { el.value = "unsupported"; el.dispatchEvent(new Event("change", { bubbles: true })); });
          assert.equal(await page.$eval("#stage", (el) => Number(el.dataset.coinMapVisible)), unsupported);
          const unsupportedRaster = await pixels(page);
          assert.equal(unsupportedRaster.pending, 0); assert.ok(unsupportedRaster.unsupported > unsupported * 10);
          await page.$eval("#topCoinSearch", (el) => { el.value = "no-such-asset-fixture"; el.dispatchEvent(new Event("input", { bubbles: true })); });
          assert.equal(await page.$eval("#stage", (el) => el.dataset.coinMapVisible), "0");
          assert.deepEqual(await pixels(page), { pending: 0, derived: 0, unsupported: 0 });
          await page.evaluate(() => {
            document.getElementById("topCoinGroup").value = "all";
            const search = document.getElementById("topCoinSearch"); search.value = ""; search.dispatchEvent(new Event("input", { bubbles: true }));
          });
          await applyVector(page);
          await page.setOfflineMode(true);
          await page.click("#coinMapDerive");
          await page.waitForFunction((count) => Number(document.getElementById("stage").dataset.coinMapDerived) === count, { timeout: 90000 }, supported);
          assert.match(await page.$eval("#coinInvestigationStatus", (el) => el.textContent), /All holdings UNQUERIED/);
          const derivedRaster = await pixels(page);
          assert.equal(derivedRaster.pending, 0);
          assert.ok(derivedRaster.derived > supported * 20 && derivedRaster.unsupported > unsupported * 10, JSON.stringify(derivedRaster));
          const eth = await ui.point("eth-ethereum"); await page.mouse.click(eth.x, eth.y);
          await page.waitForFunction(() => document.getElementById("topCoinAddress").textContent === "0x9858EfFD232B4033E47d90003D41EC34EcaEda94");
          assert.match(await page.$eval("#coinMapSelection", (el) => el.textContent), /0x9858EfFD232B4033E47d90003D41EC34EcaEda94/);
          assert.equal(await page.$eval("#querySelectedCoin", (el) => el.disabled), true, "map inspection is not lookup consent");
          await page.screenshot({ path: join(screenshots, `${edition.name}-derived-desktop.png`) });
          await page.click("#coinMapClear");
          assert.equal(await page.$eval("#stage", (el) => el.dataset.coinMapDerived), "0");
          assert.equal(await page.$$eval("#coinInvestigationRows tr", (rows) => rows.length), 0);
          assert.equal(await page.$eval("#topCoinOutput", (el) => el.hidden), true);
          assert.doesNotMatch(await page.$eval("#coinMapSelection", (el) => el.textContent), /0x9858/);
          assert.equal((await pixels(page)).derived, 0);
          // Invalidate a queued local sweep before its first public result.
          await page.evaluate(() => {
            document.getElementById("coinMapDerive").click();
            const input = document.getElementById("walletPass"); input.value = "synthetic-test-only"; input.dispatchEvent(new Event("input", { bubbles: true }));
          });
          await page.waitForFunction(() => !document.getElementById("coinMapDerive").disabled);
          assert.equal(await page.$eval("#stage", (el) => el.dataset.coinMapDerived), "0");
          assert.equal(await page.$$eval("#coinInvestigationRows tr", (rows) => rows.length), 0);
        } finally { await ui.close(); }
      });
    }
    await test("the service-worker edition reloads and derives with Chromium fully offline, not just a warm document or missing-module fallback", { timeout: 120000 }, async () => {
      const ui = await boot(browser, editions[0]), { page } = ui;
      try {
        await page.evaluate(async () => {
          await caches.open("sitek-html5-v49");
          await caches.open("synthetic-book-keep");
          await navigator.serviceWorker.register("/sw.js");
          await navigator.serviceWorker.ready;
        });
        await page.waitForFunction(() => navigator.serviceWorker.controller);
        const cached = await page.evaluate(async () => ({
          names: await caches.keys(),
          model: await (await caches.match("/js/coin-map.js"))?.text(),
          layer: await (await caches.match("/js/coin-map-3d.js"))?.text(),
        }));
        assert.equal(cached.names.includes("sitek-html5-v49"), false);
        assert.ok(cached.names.includes("synthetic-book-keep"), "do not delete another app's cache during an upgrade");
        assert.equal(cached.model, await readFile(join(ROOT, "js/coin-map.js"), "utf8"));
        assert.equal(cached.layer, await readFile(join(ROOT, "js/coin-map-3d.js"), "utf8"));
        await page.setOfflineMode(true);
        await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
        await page.waitForFunction((count) => Number(document.getElementById("stage").dataset.coinMapTotal) === count && /Checksum valid/.test(document.getElementById("status").textContent), { timeout: 60000 }, coins.length);
        assert.equal(await page.evaluate(() => navigator.onLine), false);
        await applyVector(page);
        await page.click("#coinMapDerive");
        await page.waitForFunction((count) => Number(document.getElementById("stage").dataset.coinMapDerived) === count, { timeout: 90000 }, supported);
        const raster = await pixels(page);
        assert.equal(raster.pending, 0); assert.ok(raster.derived > supported * 20);
        await page.click("#coinMapClear");
        assert.equal(await page.$eval("#stage", (el) => el.dataset.coinMapDerived), "0");
      } finally { await ui.close(); }
    });
    for (const [width, height] of [[390, 844], [320, 844], [320, 568], [844, 390]]) {
      await test(`${width}×${height} touch viewport: the full map is unobscured, selectable, and the control sheet reopens without hiding it permanently`, { timeout: 90000 }, async () => {
        const ui = await boot(browser, editions[1], width, height), { page } = ui;
        try {
          const layout = await page.evaluate(() => {
            const rect = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
            return { stage: rect("stage"), hud: rect("coinMapHud"), sheet: rect("sheet"), width: innerWidth, overflow: document.documentElement.scrollWidth > innerWidth };
          });
          assert.equal(layout.overflow, false, JSON.stringify(layout));
          assert.ok((layout.stage.bottom <= layout.hud.top || layout.stage.right <= layout.hud.left) && layout.hud.bottom <= layout.sheet.top + 1, JSON.stringify(layout));
          assert.ok(layout.stage.height >= (height < 600 ? 120 : 300) && layout.stage.right <= width, JSON.stringify(layout));
          for (const id of ["coinMapPrev", "coinMapNext", "coinMapInspect", "coinMapDerive", "coinMapClear"]) {
            assert.equal(await page.$eval("#" + id, (button) => {
              const r = button.getBoundingClientRect();
              const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              return hit === button && r.height >= 44 && r.top >= 0 && r.bottom <= innerHeight;
            }), true, `${id} must remain a reachable touch target, not disappear under the sheet or HUD scroll clipping`);
          }
          const initial = await pixels(page);
          assert.ok(initial.pending > supported * 15 && initial.unsupported > unsupported * 10, JSON.stringify(initial));
          const target = await ui.point("eth-ethereum"); await page.touchscreen.tap(target.x, target.y);
          await page.waitForFunction(() => document.getElementById("topCoin").value === "eth-ethereum");
          await page.click("#coinMapInspect");
          assert.equal(await page.$eval("#sheetToggle", (el) => el.getAttribute("aria-expanded")), "true");
          await page.click("#showCoinMap");
          assert.equal(await page.$eval("#sheetToggle", (el) => el.getAttribute("aria-expanded")), "false");
          await page.screenshot({ path: join(screenshots, `staged-${width}-${height}.png`) });
        } finally { await ui.close(); }
      });
    }
  }, { protocolTimeout: 180000 });
} finally {
  await Promise.all([new Promise((resolve) => rootServer.server.close(resolve)), new Promise((resolve) => packageServer.server.close(resolve))]);
  await rm(directory, { recursive: true, force: true });
}
