#!/usr/bin/env node
/** Browser app index and Android share one reviewed public inventory. */
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCatalog, NETWORK_APP_SOURCES } from "./build-html5-offline-launcher-assets.mjs";
import { buildNewsGlobe } from "./build-news-globe-network.mjs";
import { buildSdrWorkbench } from "./build-sdr-workbench.mjs";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export function browserCatalog(profile = "public") {
  const networkOnly = new Set(NETWORK_APP_SOURCES.map(app => app.slug));
  return { version: 1, profile, apps: buildCatalog(profile).map(({ slug, name, description }) => ({ slug, name, description, href: profile === "network" && networkOnly.has(slug) ? `../network-apps/${encodeURIComponent(slug)}/index.html` : `./${encodeURIComponent(slug)}/index.html` })) };
}
export function buildBrowserCatalog({ check = false } = {}) {
  buildSdrWorkbench({ check });
  buildNewsGlobe({ check });
  let publicCount = 0;
  for (const profile of ["public", "network"]) {
    const catalog = browserCatalog(profile), content = JSON.stringify(catalog, null, 2) + "\n";
    const output = join(ROOT, "public/apps", profile === "public" ? "catalog.json" : "network-catalog.json");
    if (check) {
      if (readFileSync(output, "utf8") !== content) throw new Error("Browser app catalog is stale; run npm run build:app-catalog.");
    } else writeFileSync(output, content);
    if (profile === "public") publicCount = catalog.apps.length;
  }
  // File-only live imports also get actual HTML entrypoints for browser use.
  // GodEye and News Globe already have complete app-local dependency trees.
  for (const source of NETWORK_APP_SOURCES.filter(app => !app.sourcePath.includes("public/network-apps/"))) {
    const output = join(ROOT, "public/network-apps", source.slug, "index.html");
    if (check) {
      if (readFileSync(output, "utf8") !== readFileSync(source.sourcePath, "utf8")) throw new Error("Network browser source is stale: " + source.slug);
    } else { mkdirSync(join(ROOT, "public/network-apps", source.slug), { recursive: true }); cpSync(source.sourcePath, output); }
  }
  return publicCount;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`Browser app catalog validated: ${buildBrowserCatalog({ check: process.argv.includes("--check") })} approved HTML entrypoints.`);
}
