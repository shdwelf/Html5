import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { unzipSync } from "../vendor/fflate/index.mjs";
import { ROOT, browserDeps, pngLitPixels, serve, withBrowser } from "./lib-browser.mjs";

const deps = await browserDeps();
const skip = deps ? false : "Puppeteer/Chromium are not installed";
const sourceRoutes = [
  "/socal-subsurface.html", "/public/apps/socal-subsurface/index.html",
  "/socal-subsurface-inlined.html", "/public/apps/socal-subsurface-inlined/index.html",
];

async function typeValue(page, selector, value) {
  await page.$eval(selector, (el, text) => {
    el.value = text;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

async function boot(page, url, viewport = { width: 1440, height: 1000 }) {
  const errors = [], external = [], missing = [];
  const origin = new URL(url).origin;
  await page.setViewport(viewport);
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== origin) {
      external.push(req.url());
      req.abort();
    } else req.continue();
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400 && !/\/(?:favicon\.ico|socal-dem-grid\.js)$/.test(new URL(response.url()).pathname)) {
      missing.push(`${response.status()} ${response.url()}`);
    }
  });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#status")?.textContent.startsWith("ready"), { timeout: 20_000 });
  return { errors, external, missing };
}

async function checkRegister(page, url) {
  const observed = await boot(page, url);
  assert.equal(await page.$$eval("#surveyHits button", (els) => els.length), 22, url);
  assert.match(await page.$eval("#surveyCounts", (el) => el.textContent), /22 plotted.*22 sampled.*not exhaustive/);
  const snapshot = await page.$eval("#surveySnapshot", (el) => el.textContent);
  assert.match(snapshot, /Research reference 2026-11-17/);
  assert.match(snapshot, /Acquisition timestamp not independently retained/);
  assert.doesNotMatch(snapshot, /Excerpt snapshot recorded/);

  await page.select("#surveyAgency", "usgs");
  assert.equal(await page.$$eval("#surveyHits button", (els) => els.length), 4);
  await page.select("#surveyCondition", "not-found");
  assert.equal(await page.$$eval("#surveyHits button", (els) => els.length), 1);
  await page.click('[data-survey-pid="EW1864"]');
  let detail = await page.$eval("#detailBody", (el) => el.textContent);
  assert.match(detail, /WILSON PEAK · EW1864/);
  assert.match(detail, /U\.S\. Geological Survey/);
  assert.match(detail, /2007-06-08 · MARK NOT FOUND/);
  assert.match(detail, /SUPERSEDED NGVD 29/);
  assert.match(detail, /NOT glyph elevations/);
  const primary = await page.$eval('#detailBody a[href*="PidBox=EW1864"]', (el) => ({ href: el.href, rel: el.rel, target: el.target }));
  assert.equal(primary.href, "https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=EW1864");
  assert.equal(primary.target, "_blank");
  assert.match(primary.rel, /noopener/);
  assert.match(detail, /selected NGS lines/);
  assert.match(detail, /excerpt acquisitionNot independently timestamped/);
  assert.match(detail, /2026-11-29 · source-reported metadata; not an observation date/);

  await page.select("#surveyCondition", "all");
  await page.evaluate(() => {
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => { window.__surveyTestBlob = blob; return original(blob); };
  });
  await page.click("#surveyExport");
  const exported = JSON.parse(await page.evaluate(() => window.__surveyTestBlob.text()));
  assert.equal(exported.type, "datum-aware-survey-register");
  assert.equal(exported.records.length, 4);
  assert.ok(exported.records.every((row) => row.agencyFamily === "usgs"));
  assert.equal(exported.metadata.exportCount, 4);
  assert.equal(exported.metadata.filters.agency, "usgs");
  assert.equal(exported.metadata.referenceDate, "2026-11-17");
  assert.equal(exported.metadata.recordedOn, null);
  assert.equal(exported.metadata.acquisitionTimestamp, null);
  assert.equal(exported.metadata.sourceReportedDate, "2026-11-29");
  assert.equal(exported.metadata.historyCutoffDate, "2026-11-17");
  assert.ok(exported.records.every((row) => row.recordedOn === null && row.acquisitionTimestamp === null));
  assert.match(exported.coordinatePolicy, /no WGS 84/i);
  assert.ok(exported.records.every((row) => row.horizontalDatum.startsWith("NAD 83(")));
  assert.ok(exported.records.every((row) => row.sourceExcerpt.includes(row.pid)));

  // Hiding the plot must not destroy the searchable offline inventory.
  await page.click("#surveyEnabled");
  assert.match(await page.$eval("#surveyCounts", (el) => el.textContent), /^0 plotted/);
  assert.equal(await page.$eval("#overlay-survey", (el) => el.checked), false);
  assert.equal(await page.$$eval("#surveyHits button", (els) => els.length), 4);

  // Main PID search reveals an off/filtered-out mark and selects its dossier.
  await typeValue(page, "#searchBox", "EV3375");
  assert.equal(await page.$$eval("#searchResults button", (els) => els.length), 1);
  await page.click("#searchResults button");
  detail = await page.$eval("#detailBody", (el) => el.textContent);
  assert.match(detail, /EV3375/);
  assert.match(detail, /HD_HELD2/);
  assert.match(detail, /±10 m/);
  assert.match(detail, /READJUSTED/);
  assert.match(detail, /coordinate epochNot published/);
  assert.equal(await page.$eval("#surveyEnabled", (el) => el.checked), true);
  assert.equal(await page.$eval("#overlay-survey", (el) => el.checked), true);
  assert.equal(await page.$eval("#surveyAgency", (el) => el.value), "all");

  await typeValue(page, "#searchBox", "");
  await typeValue(page, "#surveyQuery", "nonexistent-local-control-xyz");
  assert.match(await page.$eval("#surveyHits", (el) => el.textContent), /does not establish/);
  assert.match(await page.$eval("#surveyCounts", (el) => el.textContent), /^0 plotted/);
  await page.click("#surveyReset");
  await page.select("#surveyPosition", "approximate");
  assert.equal(await page.$$eval("#surveyHits button", (els) => els.length), 9);
  await page.click("#surveyStart");
  assert.match(await page.$eval("#detailBody", (el) => el.textContent), /GLENDORA C 5 · EV3846/);
  assert.equal(await page.$eval("#surveyPosition", (el) => el.value), "all", "shortcut reveals a mark excluded by active filters");

  // Real THREE render and map picking, not just list selection. Hide panel
  // furniture, clear the dossier with a sky click, then click the projected
  // glyph center derived from its on-screen label (the label offset is 16px).
  await page.waitForFunction(() => [...document.querySelectorAll(".survey-label")].some((el) => el.textContent.includes("EV3846") && el.style.display !== "none"));
  await page.evaluate(() => {
    for (const el of document.querySelectorAll(".pip, .topbar, .statusbar")) el.style.visibility = "hidden";
  });
  await page.mouse.click(8, 8);
  assert.equal(await page.$eval("#status", (el) => el.textContent), "no selection");
  const target = await page.evaluate(() => {
    const el = [...document.querySelectorAll(".survey-label")].find((node) => node.textContent.includes("EV3846"));
    return { x: parseFloat(el.style.left), y: parseFloat(el.style.top) + 16 };
  });
  await page.mouse.click(target.x, target.y);
  assert.match(await page.$eval("#status", (el) => el.textContent), /selected · GLENDORA C 5 · EV3846/);
  const pixels = pngLitPixels(await page.screenshot({ type: "png" }));
  assert.ok(pixels && pixels.lit > 5000, "the actual WebGL stage renders");
  await page.evaluate(() => {
    for (const el of document.querySelectorAll(".pip, .topbar, .statusbar")) el.style.visibility = "";
    const slider = document.querySelector("#vertExag");
    slider.value = "12";
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  });
  assert.equal(await page.$eval("#vertExagVal", (el) => el.textContent), "12×");
  await page.click("#surveyStart");
  assert.match(await page.$eval("#detailBody", (el) => el.textContent), /791\.8 m/);
  assert.deepEqual(observed.errors, [], `${url}: runtime errors`);
  assert.deepEqual(observed.external, [], `${url}: no external requests even before interaction`);
  assert.deepEqual(observed.missing, [], `${url}: offline dependency closure`);
}

test("survey register, datum dossiers, export and actual glyph picking work offline in all source/staged/standalone and extracted XDC editions", { skip, timeout: 480_000 }, async () => {
  const temp = await mkdtemp(path.join(tmpdir(), "socal-survey-xdc-"));
  const servers = [];
  try {
    const main = await serve();
    servers.push(main.server);
    const routes = sourceRoutes.map((route) => `http://127.0.0.1:${main.port}${route}`);
    for (const name of ["socal-subsurface.xdc", "socal-subsurface-inlined.xdc"]) {
      const directory = path.join(temp, name);
      const zip = unzipSync(await readFile(path.join(ROOT, name)));
      for (const [rel, bytes] of Object.entries(zip)) {
        if (rel.endsWith("/")) continue;
        const filename = path.join(directory, rel);
        assert.ok(filename.startsWith(`${directory}${path.sep}`));
        await mkdir(path.dirname(filename), { recursive: true });
        await writeFile(filename, bytes);
      }
      const served = await serve(directory);
      servers.push(served.server);
      routes.push(`http://127.0.0.1:${served.port}/index.html`);
    }
    await withBrowser(deps, async (browser) => {
      for (const url of routes) {
        const page = await browser.newPage();
        console.log(`Checking survey edition ${url}`);
        await checkRegister(page, url);
        console.log(`Verified survey edition ${url}`);
        await page.close();
      }
    });
  } finally {
    for (const server of servers) await new Promise((resolve) => server.close(resolve));
    await rm(temp, { recursive: true, force: true });
  }
});

test("survey panel is reachable on mobile and does not rely on the desktop-only overlays panel", { skip, timeout: 45_000 }, async () => {
  const { server, port } = await serve();
  try {
    await withBrowser(deps, async (browser) => {
      const page = await browser.newPage();
      const observed = await boot(page, `http://127.0.0.1:${port}/socal-subsurface-inlined.html`, { width: 412, height: 915 });
      assert.equal(await page.$eval("#pipSurvey", (el) => el.hidden), true);
      await page.click("#btnSurvey");
      assert.equal(await page.$eval("#pipSurvey", (el) => el.hidden), false);
      const bounds = await page.$eval("#pipSurvey", (el) => {
        const rect = el.getBoundingClientRect();
        return { left: rect.left, right: rect.right, width: rect.width };
      });
      assert.ok(bounds.left >= 0 && bounds.right <= 412 && bounds.width > 250);
      await page.select("#surveyAgency", "usgs");
      assert.equal(await page.$$eval("#surveyHits button", (els) => els.length), 4);
      await page.click("#pipSurvey [data-min]");
      assert.equal(await page.$eval("#pipSurvey", (el) => el.classList.contains("min")), true);
      await page.click("#pipSurvey [data-min]");
      assert.equal(await page.$eval("#pipSurvey", (el) => el.classList.contains("min")), false);
      await page.click('[data-survey-pid="EW1864"]');
      assert.equal(await page.$eval("#pipSurvey", (el) => el.hidden), true, "selection exposes the dossier rather than leaving it under the register");
      assert.equal(await page.$eval("#btnSurvey", (el) => el.getAttribute("aria-pressed")), "false");
      assert.match(await page.$eval("#detailBody", (el) => el.textContent), /WILSON PEAK · EW1864/);
      assert.equal(await page.$eval("#detailBody .detail-title", (el) => {
        const rect = el.getBoundingClientRect();
        return Boolean(document.elementFromPoint(rect.left + 10, rect.top + 3)?.closest("#pipDetail"));
      }), true, "mobile dossier title is actually on top and visible");
      await page.click("#btnSurvey");
      assert.equal(await page.$eval("#pipSurvey", (el) => el.hidden), false);
      assert.equal(await page.$eval("#surveyAgency", (el) => el.value), "usgs", "reopening keeps the active register filters");
      await page.click("#btnSurvey");
      assert.equal(await page.$eval("#pipSurvey", (el) => el.hidden), true);
      assert.deepEqual(observed.errors, []);
      assert.deepEqual(observed.external, []);
      assert.deepEqual(observed.missing, []);
    });
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
