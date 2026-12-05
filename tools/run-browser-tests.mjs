#!/usr/bin/env node
/** Run the core Blink/SwiftShader suites and fail loudly when browser deps are missing. */
import { spawn } from "node:child_process";
import { serve, browserDeps } from "../tests/lib-browser.mjs";

const keyspaceOnly = process.argv.includes("--keyspace");
if (process.argv.slice(2).some((arg) => arg !== "--keyspace")) throw new Error("Only --keyspace is supported as a scoped browser-suite option.");

if (!(await browserDeps())) {
  console.error("Browser tests require the locked dev dependencies. Run npm ci, then npm run test:browser.");
  process.exit(1);
}
const { server, port } = await serve();
try {
  const suites = [
    ["tests/keyspace-coin-map-browser.mjs"],
    ["tests/sound-apps-browser.mjs"],
    ["tests/backlog-apps-browser.mjs"],
    ["tests/haiku-workbench-browser.mjs"],
    ["tests/cybervault-natal-browser.mjs"],
    ["tests/sanborn-restaurant-browser.mjs"],
    ["tests/casefiles-recovery-browser.mjs"],
    ["tests/ebook-converter-browser.mjs"],
    ["tests/ebook-converter-pdf-browser.mjs"],
    ["tests/postcard-forge-browser.mjs"],
    ["tests/07-browser.mjs", `http://127.0.0.1:${port}/keyspace.html`],
    ["tests/10-lens3d-wasm.mjs"],
    ["tests/openpgp-workbench-browser.mjs"],
    ["tests/openpgp-message-browser.mjs"],
    ["tests/torrent-atlas-browser.mjs"],
    ["tests/sdr-workbench-browser.mjs"],
    ["tests/armstrong-madison-browser.mjs"],
    ["tests/wax-wallet-book-browser.mjs"],
    ["tests/dalton-terrain-browser.mjs"],
    ["tests/sgv-atlas-browser.mjs"],
    ["tests/news-globe-browser.mjs"],
    ["tests/sgv-wiki-xdc-browser.mjs"],
    ["--test", "tests/radar-scope-browser.mjs"],
    ["--test", "tests/vpn-analysis-tools-browser.mjs"],
    ["tests/openpgp-keybase-browser.mjs"],
    ["tests/openpgp-recovery-browser.mjs"],
    ["--test", "tests/subsurface-viewers-browser.test.mjs"],
  ];
  const keyspaceSuites = new Set(["tests/keyspace-coin-map-browser.mjs", "tests/07-browser.mjs", "tests/10-lens3d-wasm.mjs"]);
  for (const args of suites.filter((args) => !keyspaceOnly || keyspaceSuites.has(args[0]))) {
    console.log(`\n$ node ${args.join(" ")}`);
    const status = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, args, { stdio: "inherit" });
      child.once("error", reject);
      child.once("exit", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
    });
    if (status !== 0) {
      process.exitCode = status;
      break;
    }
  }
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
