#!/usr/bin/env node
/** Build/check the offline Webxdc for the source-readable restaurant study. */
import { mkdir, readFile, readdir, realpath, rm, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { zipSync } from "../vendor/fflate/index.mjs";
import { normalizeSanbornScenePath, parseSanbornManifest } from "../js/sanborn-restaurant-manifest.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// ZIP stores local wall-clock fields: fixed components, not the build time/TZ.
const mtime = new Date(2026, 9, 2, 0, 0, 0);
const manifest = `name = "Sanborn Restaurant Study — 4Dwm VRML Viewer"
orientation = "landscape"
source_code_url = "https://github.com/shdwelf/Html5"
`;
const webxdc = `// Offline Webxdc compatibility shim. The study has no network or server dependency.\nwindow.webxdc = window.webxdc || {\n  sendUpdate() {},\n  setUpdateListener() {},\n};\n`;

async function localFile(root, relative) {
  const file = await realpath(path.join(root, relative));
  if (!file.startsWith(root + path.sep) || !(await stat(file)).isFile()) {
    throw new Error("Restaurant input must be a local file inside the source root: " + relative);
  }
  return readFile(file);
}

async function stagedNames(directory, prefix = "") {
  const names = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = prefix + entry.name;
    if (entry.isSymbolicLink()) throw new Error("Symlink in staged restaurant app: " + name);
    if (entry.isDirectory()) names.push(...await stagedNames(path.join(directory, entry.name), name + "/"));
    else if (entry.isFile()) names.push(name);
    else throw new Error("Unsupported staged restaurant entry: " + name);
  }
  return names.sort();
}

export async function buildSanbornRestaurant({ root = ROOT, check = false } = {}) {
  root = await realpath(root);
  const app = path.join(root, "public/apps/sanborn-restaurant-4dwm");
  const out = path.join(root, "sanborn-restaurant-4dwm.xdc");
  let html = (await localFile(root, "sanborn-restaurant-4dwm.html")).toString("utf8");
  const sources = [...html.matchAll(/<meta\s+name="restaurant-scene"\s+content="([^"]*)"\s*\/?\s*>/gu)];
  if (sources.length !== 1) throw new Error("Exactly one restaurant-scene meta tag is required.");
  const scenePath = normalizeSanbornScenePath(sources[0][1]);
  const scene = await localFile(root, scenePath.slice(2));
  if (scene.length > 2 * 1024 * 1024 || !/^\uFEFF?#VRML V2\.0 utf8(?:\r?\n|$)/u.test(scene.toString("utf8")) || !parseSanbornManifest(scene.toString("utf8")).some(row => row.kind === "BOX" || row.kind === "CYL")) {
    throw new Error("Scene must be a bounded VRML97 companion with XDC mesh manifest rows: " + scenePath);
  }
  const inlineModule = '<script type="module">\nimport * as THREE from "./vendor/three.module.min.js";';
  if (html.split(inlineModule).length !== 2) throw new Error("Sanborn viewer module insertion point is missing or ambiguous.");
  html = html.replace(inlineModule, '<script type="module" src="./js/4dwm-window-manager.js"></script>\n' + inlineModule);
  const files = new Map([
    ["index.html", Buffer.from(html)],
    [scenePath.slice(2), scene],
    ["research-source-check.md", await localFile(root, "research/jim-sanborn-source-check.md")],
    ["manifest.toml", Buffer.from(manifest)],
    ["webxdc.js", Buffer.from(webxdc)],
    ["js/4dwm-window-manager.js", await localFile(root, "public/apps/_shared/4dwm-window-manager.js")],
    ["js/sanborn-restaurant-manifest.js", await localFile(root, "js/sanborn-restaurant-manifest.js")],
    ["vendor/OrbitControls.js", await localFile(root, "vendor/OrbitControls.js")],
    ["vendor/three.module.min.js", await localFile(root, "vendor/three.module.min.js")],
  ]);
  const archive = Object.fromEntries([...files].map(([name, bytes]) => [name, [new Uint8Array(bytes), { level: 9, mtime }]]));
  const bytes = Buffer.from(zipSync(archive, { level: 9, mtime }));
  // Validate and collect every input before touching the previous deliverable.
  if (check) {
    for (const [name, expected] of files) {
      if (!(await readFile(path.join(app, name))).equals(expected)) throw new Error("Stale restaurant asset: " + name);
    }
    if (JSON.stringify(await stagedNames(app)) !== JSON.stringify([...files.keys()].sort())) throw new Error("Unexpected/missing restaurant app assets.");
    if (!(await readFile(out)).equals(bytes)) throw new Error("Stale restaurant Webxdc archive.");
  } else {
    await rm(app, { recursive: true, force: true });
    for (const [name, contents] of files) {
      await mkdir(path.dirname(path.join(app, name)), { recursive: true });
      await writeFile(path.join(app, name), contents);
    }
    await writeFile(out, bytes);
  }
  return { files, bytes, scenePath, sha256: createHash("sha256").update(bytes).digest("hex") };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.slice(2).some(arg => arg !== "--check")) throw new Error("Only --check is supported.");
  const result = await buildSanbornRestaurant({ check: process.argv.includes("--check") });
  console.log(`${process.argv.includes("--check") ? "verified" : "wrote"} sanborn-restaurant-4dwm.xdc (${result.bytes.length.toLocaleString("en-US")} bytes)`);
  console.log(`source ${result.scenePath}; entries ${result.files.size}; sha256 ${result.sha256}`);
}
