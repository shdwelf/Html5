import assert from "node:assert/strict";
import {
  link,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { createRecoveryServer } from "../tools/recovery-review/serve-local.mjs";
import {
  OUTPUT,
  readReviewFile,
  writeReviewFile,
} from "../tools/recovery-review/files.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (name) => readFile(join(root, name), "utf8");
async function sources(directory = "src") {
  const files = [];
  for (const entry of await readdir(join(root, directory), {
    withFileTypes: true,
  })) {
    const name = directory + "/" + entry.name;
    if (entry.isDirectory()) files.push(...(await sources(name)));
    else if (/\.(?:ts|tsx)$/u.test(name) && !/\.test\./u.test(name))
      files.push(name);
  }
  return files;
}

test("all active typed sources are free of CryptoJS imports/obsolete vault APIs and cookie writes", async () => {
  for (const file of await sources()) {
    const text = await read(file);
    assert.doesNotMatch(
      text,
      /(?:from\s+|require\s*\()["']crypto-js(?:["'/])|CryptoJS\.(?:AES|enc)|\b(?:saveVault|loadVault|exportEncryptedTxt|exportPlainTxt|setCookie|getCookie)\s*\(/u,
      file,
    );
    assert.doesNotMatch(text, /document\.cookie\s*=(?!=)/u, file);
    if (file !== "src/lib/legacyVault.ts")
      assert.doesNotMatch(
        text,
        /["']haiku_vault_v1["']|document\.cookie\b/u,
        file +
          ": historical vault access belongs only in the consented read-only adapter",
      );
  }
  for (const file of [
    "src/lib/wallet.ts",
    "src/lib/recoveryVault.ts",
    "src/lib/vaultfile.ts",
    "src/lib/vaultDecryptor.ts",
    "src/components/HaikuWallet.tsx",
    "src/pipe/PipeProvider.tsx",
  ]) {
    const text = await read(file);
    assert.doesNotMatch(
      text,
      /\b(?:localStorage|sessionStorage)\s*\.\s*(?:getItem|setItem|removeItem|clear)\s*\(|indexedDB\s*\./u,
      file,
    );
    assert.doesNotMatch(text, /\bMath\.random\s*\(/u, file);
  }
});

test("direct CryptoJS packages are removed, without pretending the still-gated Banano SDK was migrated", async () => {
  const pkg = JSON.parse(await read("package.json")),
    lock = JSON.parse(await read("package-lock.json"));
  for (const name of ["crypto-js", "@types/crypto-js"]) {
    assert.equal(Object.hasOwn(pkg.dependencies, name), false);
    assert.equal(Object.hasOwn(lock.packages[""].dependencies, name), false);
  }
  assert.equal(pkg.dependencies["bananocurrency-web"], "^1.3.4");
  assert.equal(
    lock.packages["node_modules/bananocurrency-web"].dependencies["crypto-js"],
    "3.1.9-1",
  );
  assert.ok(
    (await read("src/components/MonkeyMiner.tsx")).includes(
      "bananocurrency-web",
    ),
  );
  const queue = JSON.parse(await read("docs/backlog/queue.json"));
  assert.equal(
    queue.tasks.find((task) => task.id === "other-wallet-ens-banano-variants")
      .state,
    "security-review-required",
  );
});

test("bounded review server accepts preview hosts, forces the typed route and never serves the repository or other cache files", async () => {
  const server = createRecoveryServer();
  await new Promise((resolve) => server.listen(0, "0.0.0.0", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const home = await fetch(base + "/", {
      redirect: "manual",
      headers: { host: "4266-example.e2b.app" },
    });
    assert.equal(home.status, 302);
    assert.equal(
      home.headers.get("location"),
      "/bip39-haiku-workbench.html#codebase=suite",
    );
    assert.equal(home.headers.get("x-frame-options"), null);
    assert.equal(home.headers.get("cache-control"), "no-store");
    for (const path of [
      "/.git/config",
      "/package.json",
      "/src/lib/wallet.ts",
      "/.cache/ordered-utilities/recovery-typecheck.log",
      "/apps/index.html",
      "/vendor/7z-wasm/../../../package.json",
      "/%2e%2e%2fpackage.json",
    ]) {
      assert.equal((await fetch(base + path)).status, 404, path);
    }
    assert.equal(
      (await fetch(base + "/bip39-haiku-workbench.html", { method: "POST" }))
        .status,
      405,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("review file I/O refuses symlinks, hardlinks and arbitrary paths without disclosing or overwriting a sentinel", async () => {
  const parent = join(root, ".cache/recovery-review");
  await mkdir(parent, { recursive: true });
  const temporary = await mkdtemp(join(parent, "link-test-"));
  const sentinel = join(temporary, "synthetic-private-sentinel");
  await writeFile(sentinel, "SYNTHETIC SENTINEL MUST NOT CHANGE");
  await mkdir(OUTPUT, { recursive: true });
  const target = join(OUTPUT, "provenance.json"),
    backup = join(temporary, "provenance-before-test.json");
  let existed = false;
  try {
    await rename(target, backup);
    existed = true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  try {
    for (const make of [symlink, link]) {
      await make(sentinel, target);
      await assert.rejects(
        readReviewFile("provenance.json"),
        /Unsafe Recovery review output/,
      );
      await assert.rejects(
        writeReviewFile("provenance.json", Buffer.from("NEVER WRITE THIS")),
        /Unsafe Recovery review output/,
      );
      assert.equal(
        await readFile(sentinel, "utf8"),
        "SYNTHETIC SENTINEL MUST NOT CHANGE",
      );
      await unlink(target);
    }
    await assert.rejects(
      readReviewFile("../package.json"),
      /Unknown Recovery review output/,
    );
    await assert.rejects(
      writeReviewFile("arbitrary.html", Buffer.from("not allowed")),
      /Unknown Recovery review output/,
    );
  } finally {
    await rm(target, { force: true });
    if (existed) await rename(backup, target);
    await rm(temporary, { recursive: true, force: true });
  }
});
