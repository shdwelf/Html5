import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { readFile, rm, symlink, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { unzipSync } from "../vendor/fflate/index.mjs";
import { lightIntensity, normalizeSanbornScenePath, parseSanbornManifest } from "../js/sanborn-restaurant-manifest.js";
import { buildSanbornRestaurant } from "../scripts/build-sanborn-restaurant-xdc.mjs";
import { restaurantFixture } from "./lib-sanborn-restaurant.mjs";

const source = readFileSync("sanborn-restaurant.wrl", "utf8");
const html = readFileSync("sanborn-restaurant-4dwm.html", "utf8");

test("Sanborn XDC comment prefix is normalized and the source manifest produces scene objects", () => {
  const minimal = parseSanbornManifest("# XDC_BOX demo 0 1 0 2 2 2 #aabbcc display none Demo box\n# VRML note");
  assert.equal(minimal.length, 1, "the XDC_ marker must not be mistaken for the geometry kind");
  assert.equal(minimal[0].kind, "BOX");
  assert.equal(minimal[0].id, "demo");
  assert.deepEqual(minimal[0].pos, [0, 1, 0]);

  const rows = parseSanbornManifest(source);
  assert.ok(rows.length > 50, `expected a substantive scene manifest, got ${rows.length} rows`);
  assert.ok(rows.some((row) => row.kind === "BOX" && row.id === "cashier-base"));
  assert.equal(rows.filter((row) => row.kind === "POINTLIGHT").length, 3);
  const lights = rows.filter((row) => row.kind === "POINTLIGHT");
  assert.deepEqual(lights.map((row) => row.id), ["service-glow", "kitchen-glow", "bar-glow"]);
  assert.ok(lights.every((row) => row.intensity > 0 && row.distance > 0 && row.layer === "livelight"));
  assert.equal(lightIntensity(lights[0], true), 2.3);
  assert.equal(lightIntensity(lights[0], false), 0);
  assert.equal(lightIntensity({ intensity: Number.NaN }, true), 0);
});

test("Sanborn viewer reflects live-light state and explains the VRML/XDC rendering boundary", () => {
  assert.match(html, /parseSanbornManifest\(sourceText\)/);
  assert.match(html, /setLight\(liveLight,false\)/);
  assert.match(html, /class="tool active" id="light-btn"/);
  assert.match(html, /data-layer="livelight" checked/);
  assert.match(html, /not a full parser/i);
  assert.match(html, /not a general VRML97 parser/i);
  assert.match(html, /new THREE\.WebGLRenderer[\s\S]{0,300}catch\(error\)/);
  assert.match(html, /TOP-DOWN XDC PREVIEW/);
  assert.match(html, /WebGL could not start; showing a top-down XDC preview/);
});

test("Sanborn Webxdc and offline app include the local parser dependency", () => {
  assert.ok(existsSync("public/apps/sanborn-restaurant-4dwm/js/sanborn-restaurant-manifest.js"),
    "run npm run build:4dwm or node scripts/build-sanborn-restaurant-xdc.mjs");
  const appParser = readFileSync("public/apps/sanborn-restaurant-4dwm/js/sanborn-restaurant-manifest.js", "utf8");
  assert.equal(appParser, readFileSync("js/sanborn-restaurant-manifest.js", "utf8"));
  const inlineModule = '<script type="module">\nimport * as THREE from "./vendor/three.module.min.js";';
  assert.ok(html.includes(inlineModule), "canonical source has the expected module insertion point");
  const expectedHtml = html.replace(
    inlineModule,
    '<script type="module" src="./js/4dwm-window-manager.js"></script>\n' + inlineModule,
  );
  const stagedHtml = readFileSync("public/apps/sanborn-restaurant-4dwm/index.html", "utf8");
  assert.equal(stagedHtml, expectedHtml, "the only staged HTML change is the local 4Dwm module hook");
  const archive = unzipSync(new Uint8Array(readFileSync("sanborn-restaurant-4dwm.xdc")));
  assert.ok(archive["js/sanborn-restaurant-manifest.js"]);
  assert.equal(new TextDecoder().decode(archive["index.html"]), stagedHtml, "the XDC carries the staged page");
  assert.equal(new TextDecoder().decode(archive["js/sanborn-restaurant-manifest.js"]), appParser);
});

test("restaurant display names and WRL WorldInfo titles are independent of mesh manifest parsing", () => {
  const renamed = source.replace(/WorldInfo \{ title "[^"]*"/u, 'WorldInfo { title "A different restaurant"');
  assert.deepEqual(parseSanbornManifest(renamed), parseSanbornManifest(source));
  assert.match(html, /<meta name="restaurant-scene" content="\.\/sanborn-restaurant\.wrl">/u);
  assert.match(html, /normalizeSanbornScenePath\(config\[0\]\.content\)/u);
  assert.doesNotMatch(html, /fetch\("\.\/sanborn-restaurant\.wrl"\)|const FALLBACK\s*=|sourceText=FALLBACK/u);
  assert.match(html, /SOURCE ERROR/u); assert.match(html, /no demo substituted/u);
  assert.match(html, /new THREE\.MeshBasicMaterial/u); assert.match(html, /data-layer="solid" checked/u);
  assert.doesNotMatch(html, /model\.visible=!blueprintMode/u);
});

test("scene references accept renamed/nested local WRL assets but refuse URLs, traversal and ambiguous encodings", () => {
  for (const [input, expected] of [["sanborn-restaurant.wrl", "./sanborn-restaurant.wrl"], ["./scenes/Renamed Room.wrl", "./scenes/Renamed Room.wrl"], ["models/Café.WRL", "./models/Café.WRL"]]) assert.equal(normalizeSanbornScenePath(input), expected);
  for (const input of [null, "", "../outside.wrl", "./../outside.wrl", "/outside.wrl", "//example.com/a.wrl", "https://example.com/a.wrl", "data:a.wrl", "models//a.wrl", "models/./a.wrl", "a\\b.wrl", "a.wrl?remote", "a.wrl#part", "%2e%2e/a.wrl", "a%252fb.wrl", "a\nb.wrl", "a.html", "a/ b.wrl", "a".repeat(513) + ".wrl"]) assert.throws(() => normalizeSanbornScenePath(input), undefined, String(input));
});

test("the canonical package is deterministic and --check rejects changed staged bytes", async () => {
  const { files, bytes } = await buildSanbornRestaurant({ check: true });
  const archive = unzipSync(bytes);
  assert.deepEqual(Object.keys(archive).sort(), [...files.keys()].sort());
  for (const [name, expected] of files) assert.deepEqual(Buffer.from(archive[name]), expected, name);
  assert.deepEqual(bytes, (await buildSanbornRestaurant({ check: true })).bytes);
  const fixture = await restaurantFixture();
  try {
    await buildSanbornRestaurant({ root: fixture.root });
    await writeFile(path.join(fixture.root, "public/apps/sanborn-restaurant-4dwm/index.html"), "stale synthetic page");
    await assert.rejects(buildSanbornRestaurant({ root: fixture.root, check: true }), /Stale restaurant asset/u);
  } finally { await fixture.dispose(); }
});

test("renaming and moving the WRL uses the same meta path in loader and rebuilt XDC without requiring the old filename", async () => {
  const fixture = await restaurantFixture();
  try {
    const result = await buildSanbornRestaurant({ root: fixture.root });
    await buildSanbornRestaurant({ root: fixture.root, check: true });
    const archive = unzipSync(result.bytes);
    assert.equal(result.scenePath, "./scenes/Renamed Room.wrl");
    assert.equal(archive["sanborn-restaurant.wrl"], undefined);
    assert.ok(archive["scenes/Renamed Room.wrl"]);
    assert.match(Buffer.from(archive["index.html"]).toString(), /content="\.\/scenes\/Renamed Room\.wrl"/u);
    assert.equal(existsSync(path.join(fixture.root, "sanborn-restaurant.wrl")), false);
    assert.deepEqual(parseSanbornManifest(Buffer.from(archive["scenes/Renamed Room.wrl"]).toString()), parseSanbornManifest(source));
  } finally { await fixture.dispose(); }
});

test("missing, empty, invalid or escaping scene inputs fail before erasing the last good app/archive", async () => {
  const fixture = await restaurantFixture();
  try {
    const { bytes } = await buildSanbornRestaurant({ root: fixture.root });
    const sceneFile = path.join(fixture.root, fixture.scenePath), archiveFile = path.join(fixture.root, "sanborn-restaurant-4dwm.xdc");
    const pageFile = path.join(fixture.root, "public/apps/sanborn-restaurant-4dwm/index.html"), page = await readFile(pageFile);
    for (const invalid of ["", "<html>not a WRL</html>", "#VRML V2.0 utf8\nWorldInfo { title \"No manifest\" }\n", "x".repeat(2 * 1024 * 1024 + 1)]) {
      await writeFile(sceneFile, invalid);
      await assert.rejects(buildSanbornRestaurant({ root: fixture.root }), /bounded VRML97 companion/u);
      assert.deepEqual(await readFile(archiveFile), bytes); assert.deepEqual(await readFile(pageFile), page);
    }
    await rm(sceneFile);
    await assert.rejects(buildSanbornRestaurant({ root: fixture.root }), /ENOENT/u);
    await symlink(new URL("../sanborn-restaurant.wrl", import.meta.url), sceneFile);
    await assert.rejects(buildSanbornRestaurant({ root: fixture.root }), /inside the source root/u);
    assert.deepEqual(await readFile(archiveFile), bytes); assert.deepEqual(await readFile(pageFile), page);
    const sourcePage = path.join(fixture.root, "sanborn-restaurant-4dwm.html"), original = await readFile(sourcePage, "utf8");
    for (const invalid of [original.replace('name="restaurant-scene"', 'name="missing-scene"'), original.replace("</head>", '<meta name="restaurant-scene" content="./another.wrl"></head>')]) {
      await writeFile(sourcePage, invalid);
      await assert.rejects(buildSanbornRestaurant({ root: fixture.root }), /Exactly one/u);
    }
  } finally { await fixture.dispose(); }
});

test("canonical ZIP bytes do not depend on the builder timezone", () => {
  for (const TZ of ["UTC", "Europe/Berlin", "Pacific/Honolulu"]) {
    const result = spawnSync(process.execPath, ["scripts/build-sanborn-restaurant-xdc.mjs", "--check"], { encoding: "utf8", timeout: 20000, env: { ...process.env, TZ } });
    assert.equal(result.status, 0, TZ + ": " + result.stderr);
  }
});
