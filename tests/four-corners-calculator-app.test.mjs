import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const APP = join(ROOT, "apps/four-corners-calculator");
const read = (path) => readFileSync(join(ROOT, path));
const appRead = (path) => readFileSync(join(APP, path));

test("standalone calculator app is an exact local package around the generated C-to-JS core", () => {
  const html = appRead("index.html").toString("utf8");
  assert.match(html, /FOUR CORNERS Calculator Port/);
  assert.match(html, /type="module" src="\.\/js\/four-corners-calc\.js"/);
  assert.match(html, /<script src="\.\/webxdc\.js"><\/script>/);
  assert.match(html, /FOUR CORNERS · calculator port/);
  assert.doesNotMatch(html, /<nav class="links">/);
  assert.doesNotMatch(html, /<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)=["']https?:\/\//i);
  assert.deepEqual(appRead("css/four-corners-calc.css"), read("css/four-corners-calc.css"));
  assert.deepEqual(appRead("js/four-corners-calc.js"), read("js/four-corners-calc.js"));
  assert.deepEqual(appRead("js/four-corners-core.js"), read("js/four-corners-core.js"));
  assert.deepEqual(appRead("four-corners-calc/devices.json"), read("four-corners-calc/devices.json"));
  assert.deepEqual(appRead("webxdc.js"), read("public/apps/four-corners/webxdc.js"));
});

test("the app package describes its scope honestly and contains all three calculator profiles", () => {
  const manifest = appRead("manifest.toml").toString("utf8");
  const devices = JSON.parse(appRead("four-corners-calc/devices.json").toString("utf8"));
  const core = appRead("js/four-corners-core.js").toString("utf8");
  assert.match(manifest, /FOUR CORNERS Calculator Port/);
  assert.deepEqual(devices.devices.map((device) => device.id), ["ti83", "ti89", "ti92"]);
  assert.match(core, /generated from four-corners-calc\/core by c2js\.py/);
  assert.match(core, /fcorner_render/);
});
