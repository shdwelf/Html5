#!/usr/bin/env node
/** Build the real maintained TypeScript workbench, not a test-only Recovery shell.
 * The cache deliberately omits the public catalog/Android/XDC deliveries. Vite's
 * canonical config, React entry, single-file plugin and CSS pipeline are used.
 */
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

import {
  ROOT,
  OUTPUT,
  ROUTE,
  readReviewFile,
  writeReviewFile,
} from "./files.mjs";
export { ROOT, OUTPUT, ROUTE } from "./files.mjs";
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

export async function buildRecoveryReview({ check = false } = {}) {
  const result = await build({
    root: ROOT,
    configFile: join(ROOT, "vite.config.ts"),
    publicDir: false,
    logLevel: "warn",
    build: {
      write: false,
      emptyOutDir: false,
      copyPublicDir: false,
      sourcemap: false,
    },
  });
  if (Array.isArray(result) || !result.output)
    throw new Error("Expected one canonical workbench build");
  const files = new Map(
    result.output.map((file) => [
      file.fileName,
      Buffer.from(file.type === "chunk" ? file.code : file.source),
    ]),
  );
  if (files.size !== 1 || !files.has("bip39-haiku-workbench.html"))
    throw new Error("Expected only the canonical single-file workbench entry");
  const codecPackage = JSON.parse(
    await readFile(join(ROOT, "node_modules/7z-wasm/package.json"), "utf8"),
  );
  if (codecPackage.name !== "7z-wasm" || codecPackage.version !== "1.2.0")
    throw new Error("Expected the existing exact 7z-wasm@1.2.0 codec");
  for (const name of ["7zz.es6.js", "7zz.wasm"])
    files.set(
      "vendor/7z-wasm/" + name,
      await readFile(join(ROOT, "node_modules/7z-wasm", name)),
    );
  files.set(
    "licenses/7z-wasm/THIRD_PARTY_NOTICES.md",
    await readFile(
      join(ROOT, "public/licenses/7z-wasm/THIRD_PARTY_NOTICES.md"),
    ),
  );
  const manifest = {
    schema: "typed-recovery-local-review/1",
    route: ROUTE,
    scope:
      "Local canonical typed-suite review only. No catalog/Android/rights/security-audit/release acceptance.",
    codec:
      "7z-wasm@1.2.0; v2 requires these separate local assets on a same-origin HTTP(S) host.",
    files: Object.fromEntries(
      [...files]
        .sort(([a], [b]) => a.localeCompare(b, "en"))
        .map(([name, bytes]) => [
          name,
          { bytes: bytes.length, sha256: sha(bytes) },
        ]),
    ),
  };
  files.set(
    "provenance.json",
    Buffer.from(JSON.stringify(manifest, null, 2) + "\n"),
  );
  for (const [name, bytes] of files) {
    if (check) {
      const old = await readReviewFile(name);
      if (!old.equals(bytes))
        throw new Error(`Stale local typed Recovery build: ${name}`);
    } else {
      await writeReviewFile(name, bytes);
    }
  }
  // No giant public-dir copy or unrelated generator runs. Unknown output files
  // are not silently removed; report them so checks cannot hide stale assets.
  async function list(dir, prefix = "") {
    const names = [];
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const name = prefix + entry.name;
      if (entry.isDirectory())
        names.push(...(await list(join(dir, entry.name), name + "/")));
      else names.push(name);
    }
    return names;
  }
  const extra = (await list(OUTPUT)).filter((name) => !files.has(name));
  if (extra.length)
    throw new Error(
      "Unexpected files in bounded local review output: " + extra.join(", "),
    );
  console.log(
    `${check ? "Checked" : "Built"} canonical TypeScript Recovery review: ${files.size} files; ${ROUTE}`,
  );
  return { directory: OUTPUT, manifest };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (
    process.argv.length > 3 ||
    process.argv.slice(2).some((arg) => arg !== "--check")
  )
    throw new Error(
      "Usage: node tools/recovery-review/build-local.mjs [--check]",
    );
  await buildRecoveryReview({ check: process.argv.includes("--check") });
}
