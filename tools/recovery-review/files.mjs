/** Fixed ignored-output boundary shared by the builder and preview server. */
import { constants } from "node:fs";
import { lstat, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const OUTPUT = join(ROOT, ".cache/recovery-review/app");
export const ROUTE = "/bip39-haiku-workbench.html#codebase=suite";
export const REVIEW_FILES = Object.freeze([
  "bip39-haiku-workbench.html",
  "provenance.json",
  "vendor/7z-wasm/7zz.es6.js",
  "vendor/7z-wasm/7zz.wasm",
  "licenses/7z-wasm/THIRD_PARTY_NOTICES.md",
]);

async function safePath(name, create) {
  if (!REVIEW_FILES.includes(name))
    throw new Error("Unknown Recovery review output");
  const path = join(OUTPUT, name);
  let directory = ROOT;
  for (const part of relative(ROOT, dirname(path)).split(sep)) {
    directory = join(directory, part);
    try {
      const stat = await lstat(directory);
      if (stat.isSymbolicLink() || !stat.isDirectory())
        throw new Error("Unsafe Recovery review directory");
    } catch (error) {
      if (error.code !== "ENOENT" || !create) throw error;
      await mkdir(directory, { mode: 0o700 });
    }
  }
  try {
    const stat = await lstat(path);
    if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink !== 1)
      throw new Error("Unsafe Recovery review output file");
  } catch (error) {
    if (error.code !== "ENOENT" || !create) throw error;
  }
  return path;
}

export async function readReviewFile(name) {
  return readFile(await safePath(name, false), {
    flag: constants.O_RDONLY | constants.O_NOFOLLOW,
  });
}

export async function writeReviewFile(name, bytes) {
  return writeFile(await safePath(name, true), bytes, {
    mode: 0o600,
    flag:
      constants.O_WRONLY |
      constants.O_CREAT |
      constants.O_TRUNC |
      constants.O_NOFOLLOW,
  });
}
