#!/usr/bin/env node
/** Build the standalone HTML5 calculator-port app from its C-generated JS core. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APP = join(ROOT, "apps/four-corners-calculator");
const check = process.argv.includes("--check");
const read = (path) => readFileSync(join(ROOT, path));

function replaceOnce(source, before, after, label) {
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`Expected exactly one ${label}; found ${count}.`);
  return source.replace(before, after);
}

let html = read("four-corners-calc.html").toString("utf8");
html = replaceOnce(
  html,
  "<title>FOUR CORNERS · calculator port</title>",
  '<title>FOUR CORNERS Calculator Port</title>\n  <meta name="description" content="An offline HTML5 rendering of the Four Corners integer-only calculator port, built from the shared C core transpiled to JavaScript.">',
  "calculator page title",
);
html = replaceOnce(
  html,
  `    <nav class="links">\n      <a href="./four-corners.html">3D ORIGINAL</a>\n      <a href="./socal-calc.html">SOCAL BENCH</a>\n      <a href="./calc.html">SITE-K PORT</a>\n    </nav>`,
  "",
  "source-page navigation", 
);

const generatedCore = read("js/four-corners-core.js");
if (!generatedCore.includes(Buffer.from("FOUR CORNERS core — generated from four-corners-calc/core"))) {
  throw new Error("Generated core is missing or not from the reviewed C transpilation. Run `make -C four-corners-calc test` first.");
}
const outputs = new Map([
  ["index.html", Buffer.from(html)],
  ["manifest.toml", Buffer.from('name = "FOUR CORNERS Calculator Port"\ndescription = "Offline browser rendering of the integer-only TI calculator port, driven by the C core transpiled to JavaScript."\n')],
  ["css/four-corners-calc.css", read("css/four-corners-calc.css")],
  ["js/four-corners-calc.js", read("js/four-corners-calc.js")],
  ["js/four-corners-core.js", generatedCore],
  ["four-corners-calc/devices.json", read("four-corners-calc/devices.json")],
  ["webxdc.js", read("public/apps/four-corners/webxdc.js")],
  ["icon.png", read("public/apps/four-corners/icon.png")],
]);

let stale = [];
for (const [relative, content] of outputs) {
  const destination = join(APP, relative);
  if (check) {
    try {
      if (!readFileSync(destination).equals(content)) stale.push(relative);
    } catch {
      stale.push(relative);
    }
  } else {
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, content);
  }
}
if (check && stale.length) throw new Error(`Four Corners calculator app is stale (${stale.join(", ")}); run npm run build:four-corners-calculator.`);
console.log(`${check ? "Verified" : "Built"} FOUR CORNERS Calculator Port (${outputs.size} local assets).`);
