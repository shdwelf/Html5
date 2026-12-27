#!/usr/bin/env node
/** Mandatory real Chromium / built canonical TypeScript Recovery acceptance.
 * PUBLIC synthetic BIP-39/CBC/GCM fixtures only. Never scans/accounts/signs.
 * Native file downloads and reopened hash-CSP HTML are not mocked. Delays at
 * File.text/module/WebCrypto boundaries exercise races without fake crypto.
 */
import assert from "node:assert/strict";
import { createDecipheriv, pbkdf2Sync } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import SevenZip from "7z-wasm";
import { browserDeps, withBrowser } from "./lib-browser.mjs";
import {
  referenceAddress,
  referenceMnemonicValid,
  referenceLegacyEncrypt,
  referenceV1Decrypt,
  referenceV1Encrypt,
  referenceV2Encrypt,
  referenceV2Frame,
} from "./lib-recovery-reference.mjs";
import {
  buildRecoveryReview,
  OUTPUT,
  ROOT,
  ROUTE,
} from "../tools/recovery-review/build-local.mjs";
import { createRecoveryServer } from "../tools/recovery-review/serve-local.mjs";

const deps = await browserDeps();
assert.ok(
  deps,
  "Locked real Chromium dependencies are required, never skip Recovery acceptance",
);
await buildRecoveryReview();
const fixture = JSON.parse(
  await readFile(join(ROOT, "tests/fixtures/recovery-legacy.json"), "utf8"),
);
const rows = fixture.payload,
  pass = fixture.gcm.password;
const browserRoot = join(ROOT, ".cache/recovery-review/browser");
await mkdir(browserRoot, { recursive: true });
const work = await mkdtemp(join(browserRoot, "run-"));
const server = createRecoveryServer();
await new Promise((resolve) => server.listen(0, "0.0.0.0", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const filename = async (name, text) => {
  const path = join(work, name);
  await writeFile(path, text);
  return path;
};
const good = await filename("independent-v1.haikuvault", fixture.gcm.v1);
const first = await filename(
  "first-array-v1.haikuvault",
  referenceV1Encrypt([rows[0]], pass),
);
const second = await filename(
  "second-array-v1.haikuvault",
  referenceV1Encrypt([rows[1]], pass),
);
const rawV2 = await filename("independent-v2.haikuvault", fixture.gcm.v2Raw);
function referenceV3Frame(blob) {
  const prefix = "haiku-vault-v3.";
  assert.ok(blob.startsWith(prefix));
  const packed = Buffer.from(blob.slice(prefix.length), "base64");
  const key = pbkdf2Sync(pass, packed.subarray(0, 16), 600_000, 32, "sha256");
  const decipher = createDecipheriv("aes-256-gcm", key, packed.subarray(16, 28));
  decipher.setAuthTag(packed.subarray(-16));
  const frame = Buffer.concat([
    decipher.update(packed.subarray(28, -16)),
    decipher.final(),
  ]);
  assert.deepEqual(frame.subarray(0, 4), Buffer.from([0x48, 0x56, 0x33, 0x00]));
  return {
    codec: frame[4],
    originalBytes: frame.readUInt32BE(5),
    payload: frame.subarray(9),
  };
}
const oversized = await filename(
  "oversized-recovery.txt",
  "x".repeat(2 * 1024 * 1024 + 1),
);
let boots = 0;

async function click(page, label, scope = "") {
  const handle = await page.evaluateHandle(
    (label, scope) =>
      [...document.querySelectorAll(`${scope ? scope + " " : ""}button`)].find(
        (node) => node.textContent.trim() === label,
      ),
    label,
    scope,
  );
  const element = handle.asElement();
  assert.ok(element, "Missing actual button: " + label);
  await element.click();
  await handle.dispose();
}
async function navigate(page, label) {
  const menu = await page.$('[aria-label="Open menu"]');
  if (menu) await menu.click();
  const handle = await page.evaluateHandle(
    (label) =>
      [...document.querySelectorAll('nav[aria-label="Tools"] button')].find(
        (node) => node.textContent.endsWith(label),
      ),
    label,
  );
  const element = handle.asElement();
  assert.ok(element, "Missing actual tool: " + label);
  await element.click();
  await handle.dispose();
}
async function set(page, selector, value) {
  await page.$eval(
    selector,
    (node, value) => {
      const prototype =
        node instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : node instanceof HTMLSelectElement
            ? HTMLSelectElement.prototype
            : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, "value").set.call(node, value);
      node.dispatchEvent(new Event("input", { bubbles: true }));
      node.dispatchEvent(new Event("change", { bubbles: true }));
    },
    value,
  );
}
async function passwords(page, value = pass, confirmation = value) {
  await set(page, '[aria-label="Vault password"]', value);
  await set(page, '[aria-label="Confirm vault password"]', confirmation);
}
async function add(page, index = 0) {
  await set(page, '[aria-label="Add test mnemonic"]', rows[index].mnemonic);
  await page.click("[data-recovery-add-phrase]");
  await page.waitForSelector("[data-recovery-record]");
}
async function upload(page, path, legacy = false) {
  await (
    await page.$(
      legacy ? "[data-recovery-import-legacy]" : "[data-recovery-import]",
    )
  ).uploadFile(path);
}
async function status(page, fragment) {
  await page.waitForFunction(
    (fragment) =>
      document
        .querySelector("[data-recovery-status]")
        ?.textContent.includes(fragment),
    {},
    fragment,
  );
}
async function count(page) {
  return page.$$eval("[data-recovery-record]", (nodes) => nodes.length);
}
async function snapshot(page) {
  return page.$$eval("[data-recovery-record]", (nodes) =>
    nodes.map((node) => node.getAttribute("data-recovery-record")),
  );
}
async function saved(directory, before, extension) {
  for (let index = 0; index < 200; index++) {
    for (const name of await readdir(directory)) {
      if (
        !before.has(name) &&
        name.endsWith(extension) &&
        !name.endsWith(".crdownload")
      ) {
        const path = join(directory, name),
          bytes = await readFile(path);
        if (bytes.length) return { path, bytes, text: bytes.toString("utf8") };
      }
    }
    await delay(50);
  }
  assert.fail(
    "No actual completed " +
      extension +
      " download: " +
      (await readdir(directory)).join(", "),
  );
}
async function download(ui, action, extension) {
  const before = new Set(await readdir(ui.directory));
  await action();
  return saved(ui.directory, before, extension);
}
async function pendingRead(page) {
  await page.evaluate(() => {
    const original = File.prototype.text;
    window.__reads = [];
    window.__release = [];
    File.prototype.text = function () {
      const file = this,
        id = window.__reads.length;
      window.__reads.push(file.name);
      return new Promise((resolve) => {
        window.__release[id] = () => original.call(file).then(resolve);
      });
    };
    window.__restoreText = () => {
      File.prototype.text = original;
    };
  });
}

try {
  await withBrowser(deps, async (browser) => {
    async function boot({ url = origin + ROUTE, phone = false, route } = {}) {
      const context = await browser.createBrowserContext(),
        page = await context.newPage();
      const directory = join(work, `downloads-${++boots}`);
      await mkdir(directory, { recursive: true });
      await page.setViewport({
        width: phone ? 320 : 1440,
        height: phone ? 780 : 1000,
        deviceScaleFactor: phone ? 2 : 1,
      });
      page.setDefaultTimeout(15000);
      const errors = [],
        external = [],
        requests = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.setRequestInterception(true);
      page.on("request", (request) => {
        const target = request.url();
        requests.push(target);
        if (route?.(request)) return;
        if (
          target.startsWith(origin + "/") ||
          /^(?:file:|data:|blob:|about:)/u.test(target)
        )
          void request.continue();
        else {
          external.push(target);
          void request.abort();
        }
      });
      await page.evaluateOnNewDocument(
        (fixture, isFile) => {
          window.__storage = [];
          window.__rng12 = 0;
          const old = Storage.prototype.setItem;
          if (!isFile) {
            old.call(
              localStorage,
              "haiku_vault_v1",
              fixture.legacy[2].ciphertext,
            );
            old.call(
              localStorage,
              "bhw.pipes.v1",
              "synthetic old inbox remains untouched",
            );
            old.call(
              localStorage,
              "bhw.pipeQueue.v1",
              "synthetic old queue remains untouched",
            );
            document.cookie =
              "haiku_vault_v1=" +
              encodeURIComponent(fixture.legacy[0].ciphertext) +
              "; path=/";
          }
          for (const method of ["getItem", "setItem", "removeItem", "clear"]) {
            const real = Storage.prototype[method];
            Storage.prototype[method] = function (...args) {
              window.__storage.push({ method, args });
              return real.apply(this, args);
            };
          }
          const descriptor = Object.getOwnPropertyDescriptor(
            Document.prototype,
            "cookie",
          );
          Object.defineProperty(document, "cookie", {
            configurable: true,
            get() {
              window.__storage.push({ method: "cookie-get", args: [] });
              return descriptor.get.call(this);
            },
            set(value) {
              window.__storage.push({ method: "cookie-set", args: [value] });
              descriptor.set.call(this, value);
            },
          });
          const open = indexedDB.open.bind(indexedDB);
          indexedDB.open = (...args) => {
            window.__storage.push({ method: "indexedDB.open", args });
            return open(...args);
          };
          const random = crypto.getRandomValues.bind(crypto);
          crypto.getRandomValues = (bytes) => {
            if (bytes.length === 12) window.__rng12++;
            return random(bytes);
          };
        },
        fixture,
        url.startsWith("file:"),
      );
      const cdp = await page.createCDPSession();
      await cdp.send("Page.setDownloadBehavior", {
        behavior: "allow",
        downloadPath: directory,
      });
      await page.goto(url, { waitUntil: "load" });
      if (url.includes("codebase=suite")) {
        await navigate(page, "Haiku Wallet");
        await page.waitForSelector("[data-recovery-root]");
      }
      return {
        context,
        page,
        directory,
        errors,
        external,
        requests,
        async close() {
          await context.close();
          assert.deepEqual(errors, [], "No unhandled browser exceptions");
          assert.deepEqual(
            external,
            [],
            "No external requests in reviewed flows",
          );
        },
      };
    }

    await test("built typed route has memory-only records/pipes, deliberate plaintext consent and untouched old backups", async () => {
      const ui = await boot(),
        p = ui.page;
      try {
        assert.equal(await count(p), 0);
        const startup = await p.evaluate(() => window.__storage);
        assert.ok(
          !startup.some((event) =>
            ["haiku_vault_v1", "bhw.pipes.v1", "bhw.pipeQueue.v1"].includes(
              event.args[0],
            ),
          ),
        );
        assert.ok(
          !startup.some((event) => /cookie|indexedDB/u.test(event.method)),
        );
        await add(p);
        await passwords(p);
        assert.equal(
          await p.$eval("[data-recovery-plaintext]", (node) => node.disabled),
          true,
        );
        await p.click('[aria-label="Consent to plaintext export"]');
        const plain = await download(
          ui,
          () => p.click("[data-recovery-plaintext]"),
          ".txt",
        );
        assert.match(plain.text, /^# PLAINTEXT Recovery export/u);
        assert.ok(plain.text.includes(rows[0].mnemonic));
        assert.ok(plain.text.includes(rows[0].address));
        assert.match(
          await p.$eval("main", (node) => node.textContent),
          /Public art ID \(not a vault password\)/u,
        );
        await p.click(
          '[data-recovery-record] button[title="Save to Pipe Inbox"]',
        );
        await navigate(p, "Inspector");
        assert.ok(
          await p.$eval('[aria-label="Show Pipe Inbox"]', (node) => {
            const box = node.getBoundingClientRect();
            return node.contains(
              document.elementFromPoint(
                box.x + box.width / 2,
                box.y + box.height / 2,
              ),
            );
          }),
          "Codebase switcher must not cover the real inbox toggle",
        );
        await p.click('[aria-label="Show Pipe Inbox"]');
        const inbox = await p.waitForSelector('aside[aria-label="Pipe Inbox"]');
        assert.ok(inbox);
        await click(p, "→ Inspector", 'aside[aria-label="Pipe Inbox"]');
        await p.waitForFunction(
          (expected) =>
            document.querySelector('[aria-label="Mnemonic phrase"]').value ===
            expected,
          {},
          rows[0].mnemonic,
        );
        await p.click('[aria-label="Hide Pipe Inbox"]');
        await navigate(p, "Haiku Wallet");
        assert.equal(await count(p), 0);
        assert.equal(
          await p.$eval('[aria-label="Vault password"]', (node) => node.value),
          "",
        );
        const events = await p.evaluate(() => window.__storage);
        const writes = events.filter((event) => event.method === "setItem");
        const preferences = new Set([
          "bhw.nav.expanded",
          "bhw.inbox.docked",
          "bhw.wallet.forge",
          "bhw.wallet.collection",
          "bhw.insp.validity",
          "bhw.insp.haiku",
          "bhw.insp.derived",
          "bhw.insp.explorer",
        ]);
        assert.ok(writes.length > 0);
        assert.ok(
          writes.every(
            (event) =>
              preferences.has(event.args[0]) &&
              ["true", "false"].includes(event.args[1]),
          ),
          "Only known boolean layout preferences may be written",
        );
        assert.ok(
          !events.some((event) => /cookie|indexedDB/u.test(event.method)),
        );
        assert.deepEqual(
          await p.evaluate(() => [
            localStorage.getItem("haiku_vault_v1"),
            localStorage.getItem("bhw.pipes.v1"),
            localStorage.getItem("bhw.pipeQueue.v1"),
          ]),
          [
            fixture.legacy[2].ciphertext,
            "synthetic old inbox remains untouched",
            "synthetic old queue remains untouched",
          ],
        );
        await p.reload({ waitUntil: "load" });
        await navigate(p, "Haiku Wallet");
        assert.equal(await count(p), 0);
        await p.click('[aria-label="Show Pipe Inbox"]');
        assert.ok(
          (
            await p.$eval(
              'aside[aria-label="Pipe Inbox"]',
              (node) => node.textContent,
            )
          ).includes("Inbox is empty"),
        );
      } finally {
        await ui.close();
      }
    });

    await test("actual new TXT/v1 downloads independently authenticate and re-import, with fresh salt/IV and no default key", async () => {
      const ui = await boot(),
        p = ui.page;
      try {
        await add(p);
        await p.click('[data-recovery-export="txt"]');
        await status(p, "Export refused");
        assert.deepEqual(await readdir(ui.directory), []);
        await passwords(p, "default-vault-key");
        await p.click('[data-recovery-export="txt"]');
        await status(p, "known historical default");
        assert.deepEqual(await readdir(ui.directory), []);
        await passwords(p);
        const txt = await download(
          ui,
          () => p.click('[data-recovery-export="txt"]'),
          ".txt",
        );
        const v1 = await download(
          ui,
          () => p.click('[data-recovery-export="v1"]'),
          ".haikuvault",
        );
        const a = referenceV1Decrypt(txt.text, pass),
          b = referenceV1Decrypt(v1.text, pass);
        assert.deepEqual(a, b);
        assert.equal(a.schema, "typed-recovery-vault/1");
        assert.equal(a.items.length, 1);
        assert.equal(a.items[0].mnemonic, rows[0].mnemonic);
        assert.equal(a.items[0].address, referenceAddress(rows[0].mnemonic));
        assert.notEqual(txt.text, v1.text);
        const packed = (value) =>
          Buffer.from(value.slice("haiku-vault-v1.".length), "base64");
        assert.notDeepEqual(
          packed(txt.text).subarray(1, 17),
          packed(v1.text).subarray(1, 17),
        );
        assert.notDeepEqual(
          packed(txt.text).subarray(17, 29),
          packed(v1.text).subarray(17, 29),
        );
        await p.click("[data-recovery-clear]");
        await passwords(p);
        await upload(p, txt.path);
        await status(p, "1 new records imported");
        assert.equal(await count(p), 1);
        await upload(p, v1.path);
        await status(p, "0 new records imported");
        assert.equal(await count(p), 1);
        await upload(p, second);
        await status(p, "1 new records imported");
        assert.equal(await count(p), 2);
      } finally {
        await ui.close();
      }
    });

    await test("real browser audio attachment is validated locally, protected in v3 + parity, and extracted only on explicit download", async () => {
      const ui = await boot(),
        p = ui.page;
      try {
        const audio = Buffer.alloc(96);
        audio.write("OggS", 0, "ascii");
        audio.write("OpusHead", 28, "ascii");
        audio.write("synthetic browser fixture", 48, "ascii");
        const audioPath = await filename("synthetic-koto-test.ogg", audio);
        await set(p, '[aria-label="Audio creator credit"]', "Synthetic test attribution");
        await set(p, '[aria-label="Audio source URL"]', "https://example.org/synthetic-audio-fixture");
        await set(p, '[aria-label="Audio license note"]', "Test-only synthetic bytes");
        await (await p.$("[data-recovery-audio-import]")).uploadFile(audioPath);
        await status(p, "validated and held in session memory");
        assert.equal(await p.$eval('[data-recovery-export="v1"]', (node) => node.disabled), true);
        assert.equal(await p.$eval('[data-recovery-export="v2"]', (node) => node.disabled), true);
        await passwords(p);
        const beforeV3 = new Set(await readdir(ui.directory));
        await p.click('[data-recovery-export="v3"]');
        const envelope = await saved(ui.directory, beforeV3, ".haikuvault");
        const sidecar = await saved(ui.directory, beforeV3, ".haikuvault-parity");
        assert.ok(envelope.text.startsWith("haiku-vault-v3."));
        assert.ok(sidecar.text.startsWith("haiku-vault-v3-parity."));
        await p.click("[data-recovery-clear]");
        await passwords(p);
        await upload(p, sidecar.path);
        await status(p, "1 new audio attachments imported into memory");
        const attached = await p.$eval('[data-recovery-audio]', (node) => node.textContent);
        assert.match(attached, /Synthetic test attribution/u);
        assert.match(attached, /Test-only synthetic bytes/u);
        const plaintext = await download(
          ui,
          () => click(p, "Download plaintext"),
          ".ogg",
        );
        assert.deepEqual(plaintext.bytes, audio, "Extracted bytes must match the exact source bytes");
        assert.deepEqual(
          await p.evaluate(() => window.__storage.filter((event) =>
            event.method === "setItem" && /audio|attachment|vault/i.test(String(event.args[0]))
          )),
          [],
          "Audio and attachment bytes never enter browser storage",
        );
      } finally {
        await ui.close();
      }
    });

    await test("built-in original koto-style demo is real playable WAV audio and never autoplays", async () => {
      const ui = await boot(), p = ui.page;
      try {
        await p.click("[data-recovery-koto-sample]");
        await status(p, "validated and held in session memory");
        await p.waitForSelector("audio[data-recovery-audio-player]");
        await p.waitForFunction(() => {
          const player = document.querySelector("audio[data-recovery-audio-player]");
          return player instanceof HTMLAudioElement && player.readyState >= 1 && Number.isFinite(player.duration) && player.duration > 8;
        });
        const beforePlay = await p.$eval("audio[data-recovery-audio-player]", audio => ({ duration: audio.duration, paused: audio.paused, controls: audio.controls, autoplay: audio.autoplay }));
        assert.ok(beforePlay.duration > 8 && beforePlay.duration < 16);
        assert.equal(beforePlay.paused, true, "user must explicitly start audio");
        assert.equal(beforePlay.controls, true);
        assert.equal(beforePlay.autoplay, false);
        const metadata = await p.$eval("[data-recovery-audio]", node => node.textContent);
        assert.match(metadata, /Original procedural synthesis/u);
        assert.match(metadata, /synthetic audio, no third-party recording/u);
        await p.click("[data-recovery-audio-play]");
        await p.waitForFunction(() => {
          const player = document.querySelector("audio[data-recovery-audio-player]");
          return player instanceof HTMLAudioElement && !player.paused && player.currentTime > 0.12;
        });
        await p.$eval("audio[data-recovery-audio-player]", audio => audio.pause());
        assert.deepEqual(ui.external, [], "built-in media is generated locally; no recording or remote fetch");
      } finally {
        await ui.close();
      }
    });

    await test("wrong/tampered/oversized/authenticated-invalid input cannot partially alter a live collection", async () => {
      const ui = await boot(),
        p = ui.page;
      try {
        await add(p);
        await passwords(p);
        const before = await snapshot(p);
        const invalid = structuredClone(rows);
        invalid[1].address = rows[0].address;
        const tamperedBytes = Buffer.from(
          fixture.gcm.v1.slice("haiku-vault-v1.".length),
          "base64",
        );
        tamperedBytes[tamperedBytes.length - 1] ^= 1;
        const bad = [
          ["wrong-v1.txt", referenceV1Encrypt(rows, "wrong explicit password")],
          ["wrong-v2.txt", referenceV2Encrypt(rows, "wrong explicit password")],
          [
            "tampered.txt",
            "haiku-vault-v1." + tamperedBytes.toString("base64"),
          ],
          ["schema-v1.txt", referenceV1Encrypt(invalid, pass)],
          ["schema-v2.txt", referenceV2Encrypt(invalid, pass)],
          [
            "wrong-schema.txt",
            referenceV1Encrypt({ schema: "not-recovery", items: rows }, pass),
          ],
          [
            "invalid-json.txt",
            referenceV1Encrypt(null, pass, Buffer.from('{"incomplete":')),
          ],
          ["CBC-not-GCM.txt", fixture.legacy[0].ciphertext],
        ];
        for (const [name, text] of bad) {
          await upload(p, await filename(name, text));
          await status(p, "Import refused; session unchanged");
          assert.deepEqual(await snapshot(p), before, name);
        }
        await upload(p, oversized);
        await status(p, "2 MiB size limit");
        assert.deepEqual(await snapshot(p), before);
        assert.deepEqual(await readdir(ui.directory), []);
        assert.ok(
          !ui.requests.some((url) => url.includes("/vendor/7z-wasm/")),
          "invalid authentication/schema never needs a codec",
        );
      } finally {
        await ui.close();
      }
    });

    await test("real local WASM v2/LZMA2 download authenticates independently, extracts with a second 7z instance and reimports", async () => {
      const ui = await boot(),
        p = ui.page;
      try {
        await passwords(p);
        await upload(p, good);
        await status(p, "2 new records imported");
        const file = await download(
          ui,
          () => p.click('[data-recovery-export="v2"]'),
          ".haikuvault",
        );
        const frame = referenceV2Frame(file.text, pass);
        assert.equal(frame.codec, 1);
        assert.deepEqual(
          frame.payload.subarray(0, 6),
          Buffer.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]),
        );
        const seven = await SevenZip({ print: () => {}, printErr: () => {} });
        seven.FS.mkdir("/review");
        seven.FS.mkdir("/review/out");
        seven.FS.writeFile("/review/vault.7z", frame.payload);
        seven.callMain(["x", "-y", "-o/review/out", "/review/vault.7z"]);
        const plain = Buffer.from(
          seven.FS.readFile("/review/out/payload.json"),
        );
        assert.equal(plain.length, frame.originalBytes);
        assert.deepEqual(JSON.parse(plain), {
          schema: "typed-recovery-vault/1",
          items: rows,
        });
        assert.ok(ui.requests.some((url) => url.endsWith("/7zz.es6.js")));
        assert.ok(ui.requests.some((url) => url.endsWith("/7zz.wasm")));
        await p.click("[data-recovery-clear]");
        await passwords(p);
        await upload(p, file.path);
        await status(p, "2 new records imported");
        assert.equal(await count(p), 2);
        await p.click("[data-recovery-clear]");
        await passwords(p);
        await upload(p, rawV2);
        await status(p, "2 new records imported");
        assert.equal(await count(p), 2);
      } finally {
        await ui.close();
      }
    });

    await test("real v3 envelope and external LT sidecar decrypt independently and the sidecar imports after packet recovery", async () => {
      const ui = await boot(),
        p = ui.page;
      try {
        await add(p);
        await passwords(p);
        const before = new Set(await readdir(ui.directory));
        await p.click('[data-recovery-export="v3"]');
        const envelope = await saved(ui.directory, before, ".haikuvault");
        const parity = await saved(ui.directory, before, ".haikuvault-parity");
        const frame = referenceV3Frame(envelope.text);
        assert.equal(frame.codec, 1);
        const seven = await SevenZip({ print: () => {}, printErr: () => {} });
        seven.FS.mkdir("/v3-review");
        seven.FS.mkdir("/v3-review/out");
        seven.FS.writeFile("/v3-review/vault.7z", frame.payload);
        seven.callMain(["x", "-y", "-o/v3-review/out", "/v3-review/vault.7z"]);
        const plain = Buffer.from(seven.FS.readFile("/v3-review/out/payload.json"));
        assert.equal(plain.length, frame.originalBytes);
        const decoded = JSON.parse(plain);
        assert.equal(decoded.schema, "typed-recovery-vault/1");
        assert.equal(decoded.items.length, 1);
        assert.equal(decoded.items[0].mnemonic, rows[0].mnemonic);
        assert.equal(decoded.items[0].address, referenceAddress(rows[0].mnemonic));
        assert.ok(parity.text.startsWith("haiku-vault-v3-parity."));
        await p.click("[data-recovery-clear]");
        await passwords(p);
        await upload(p, parity.path);
        await status(p, "1 new records imported");
        assert.equal(await count(p), 1);
      } finally {
        await ui.close();
      }
    });

    await test("explicit legacy TXT/raw modes and selected-only browser migration preserve originals and require deliberate GCM re-export", async () => {
      const ui = await boot(),
        p = ui.page;
      try {
        await p.$eval("[data-recovery-legacy]", (node) => {
          node.open = true;
        });
        assert.equal(
          await p.$eval(
            '[data-recovery-read-legacy="localStorage"]',
            (node) => node.disabled,
          ),
          true,
        );
        for (const [index, vector] of fixture.legacy.entries()) {
          await p.click("[data-recovery-clear]");
          await p.click(
            '[aria-label="Consent to unauthenticated legacy migration"]',
          );
          await p.select('[aria-label="Legacy key mode"]', vector.keyMode);
          await set(p, '[aria-label="Legacy password"]', vector.password);
          const header =
            index % 2
              ? "# Haiku Wallet vault — AES-256 encrypted. Decrypt with your Ensō ID / password.\n"
              : "";
          const file = await filename(
            `legacy-${index}.txt`,
            header + vector.ciphertext,
          );
          await upload(p, file, true);
          await status(
            p,
            "UNAUTHENTICATED legacy data validated: 2 new records",
          );
          assert.equal(await count(p), 2);
          assert.deepEqual(await readdir(ui.directory), []);
        }
        const forged = structuredClone(rows);
        forged[1].address = rows[0].address;
        const forgedFile = await filename(
          "legacy-schema-invalid.txt",
          referenceLegacyEncrypt(forged, "legacy input password"),
        );
        await set(p, '[aria-label="Legacy password"]', "legacy input password");
        await p.select('[aria-label="Legacy key mode"]', "password");
        const before = await snapshot(p);
        await upload(p, forgedFile, true);
        await status(p, "Address/path mismatch");
        assert.deepEqual(await snapshot(p), before);
        await p.click("[data-recovery-clear]");
        await p.click(
          '[aria-label="Consent to unauthenticated legacy migration"]',
        );
        await p.select('[aria-label="Legacy key mode"]', "default-key");
        await p.click('[data-recovery-read-legacy="localStorage"]');
        await status(p, "2 new records");
        await p.click("[data-recovery-clear]");
        await p.click(
          '[aria-label="Consent to unauthenticated legacy migration"]',
        );
        await set(
          p,
          '[aria-label="Legacy password"]',
          fixture.legacy[0].password,
        );
        await p.click('[data-recovery-read-legacy="cookie"]');
        await status(p, "2 new records");
        await passwords(p);
        const migrated = await download(
          ui,
          () => p.click('[data-recovery-export="v1"]'),
          ".haikuvault",
        );
        assert.deepEqual(referenceV1Decrypt(migrated.text, pass).items, rows);
        const events = await p.evaluate(() => window.__storage);
        assert.equal(
          events.filter(
            (event) =>
              event.method === "getItem" && event.args[0] === "haiku_vault_v1",
          ).length,
          1,
        );
        assert.equal(
          events.filter((event) => event.method === "cookie-get").length,
          1,
        );
        assert.ok(
          !events.some(
            (event) =>
              event.method === "cookie-set" ||
              ["removeItem", "clear"].includes(event.method) ||
              (event.method === "setItem" &&
                event.args[0] === "haiku_vault_v1"),
          ),
        );
        assert.equal(
          await p.evaluate(() => localStorage.getItem("haiku_vault_v1")),
          fixture.legacy[2].ciphertext,
        );
      } finally {
        await ui.close();
      }
    });

    await test("actual File.text completions cannot repopulate Clear, input change, navigation, restart or a newer import", async () => {
      const ui = await boot(),
        p = ui.page;
      try {
        for (const mode of [
          "clear",
          "password",
          "navigate",
          "new-import",
          "restart",
        ]) {
          await p.click("[data-recovery-clear]");
          await passwords(p);
          await pendingRead(p);
          await upload(p, first);
          await p.waitForFunction(() => window.__reads.length === 1);
          if (mode === "clear") await p.click("[data-recovery-clear]");
          if (mode === "password")
            await set(
              p,
              '[aria-label="Vault password"]',
              "new explicit password",
            );
          if (mode === "navigate") await navigate(p, "Inspector");
          if (mode === "new-import") {
            await p.evaluate(() => window.__restoreText());
            await upload(p, second);
            await status(p, "1 new records");
          }
          if (mode === "restart") {
            await p.evaluate(() => {
              const real = requestAnimationFrame;
              window.__restoreFrames = () => {
                window.requestAnimationFrame = real;
              };
              window.requestAnimationFrame = () => 90001;
            });
            await click(p, "Forge wallet");
            await click(p, "Stop");
            await p.evaluate(() => window.__restoreFrames());
          }
          const actionState = mode === "navigate" ? null : await snapshot(p);
          await p.evaluate(() => window.__release[0]());
          await delay(100);
          await p.evaluate(() => window.__restoreText());
          if (mode === "navigate") await navigate(p, "Haiku Wallet");
          if (mode === "navigate") assert.equal(await count(p), 0, mode);
          else
            assert.deepEqual(
              await snapshot(p),
              actionState,
              "Late read changed action state: " + mode,
            );
          if (mode === "restart")
            assert.ok(
              (await count(p)) <= 1,
              "A one-record generation cannot create more than one record",
            );
          if (mode === "new-import")
            assert.ok(
              (
                await p.$eval(
                  "[data-recovery-record]",
                  (node) => node.textContent,
                )
              ).includes(rows[1].address),
            );
        }
        assert.deepEqual(await readdir(ui.directory), []);
      } finally {
        await ui.close();
      }
    });

    await test("real pending 7z-module/encryption work cannot download after Clear, unmount or a newer import", async () => {
      for (const mode of ["clear", "navigate", "new-import"]) {
        let held;
        const ui = await boot({
            route(request) {
              if (request.url().endsWith("/7zz.es6.js")) {
                held = request;
                return true;
              }
              return false;
            },
          }),
          p = ui.page;
        try {
          await add(p);
          await passwords(p);
          const beforeIv = await p.evaluate(() => window.__rng12);
          await p.click('[data-recovery-export="v2"]');
          for (let index = 0; index < 100 && !held; index++) await delay(25);
          assert.ok(held, "Real codec module request must be pending");
          if (mode === "clear") await p.click("[data-recovery-clear]");
          if (mode === "navigate") await navigate(p, "Inspector");
          if (mode === "new-import") {
            await upload(p, second);
            await status(p, "1 new records");
          }
          await held.respond({
            status: 200,
            contentType: "text/javascript",
            body: await readFile(join(OUTPUT, "vendor/7z-wasm/7zz.es6.js")),
          });
          await p.waitForFunction(
            (before) => window.__rng12 > before,
            {},
            beforeIv,
          );
          await delay(100);
          assert.deepEqual(
            await readdir(ui.directory),
            [],
            "Stale real encryption produced no file: " + mode,
          );
          if (mode === "navigate") {
            await navigate(p, "Haiku Wallet");
            assert.equal(await count(p), 0);
          }
          if (mode === "clear") assert.equal(await count(p), 0);
          if (mode === "new-import") assert.equal(await count(p), 2);
        } finally {
          if (held && !held.isInterceptResolutionHandled()) await held.abort();
          await ui.close();
        }
      }
    });

    await test("actual bounded mining scheduling refuses unavailable CSPRNG and never commits a cancelled/restarted frame", async () => {
      const ui = await boot(),
        p = ui.page;
      try {
        await p.evaluate(() => {
          const real = crypto.getRandomValues.bind(crypto);
          window.__restoreRandom = () => {
            crypto.getRandomValues = real;
          };
          crypto.getRandomValues = () => {
            throw Error("synthetic secure RNG denial");
          };
        });
        await click(p, "Forge wallet");
        await status(p, "Generation refused: synthetic secure RNG denial");
        assert.equal(await count(p), 0);
        await p.evaluate(() => {
          window.__restoreRandom();
          window.__frames = [];
          const original = requestAnimationFrame;
          window.__restoreFrames = () => {
            window.requestAnimationFrame = original;
          };
          window.requestAnimationFrame = (callback) => {
            window.__frames.push(callback);
            return 90000 + window.__frames.length;
          };
        });
        await click(p, "Forge wallet");
        await click(p, "Stop");
        await click(p, "Forge wallet");
        await p.click("[data-recovery-clear]");
        await p.evaluate(() => {
          for (const callback of window.__frames) callback(performance.now());
          window.__restoreFrames();
        });
        await delay(80);
        assert.equal(await count(p), 0);
        assert.deepEqual(await readdir(ui.directory), []);
        // Positive path uses the genuine browser CSPRNG and real miner, not a
        // manufactured successful row. The production cooperative bounds stay on.
        await p.click('[aria-label="Require grammar for mining"]');
        await click(p, "Forge wallet");
        await status(p, "Bounded educational batch ended");
        assert.equal(
          await count(p),
          1,
          "A normal bounded educational batch must produce its one real record",
        );
        await passwords(p);
        const forged = await download(
          ui,
          () => p.click('[data-recovery-export="v1"]'),
          ".haikuvault",
        );
        const record = referenceV1Decrypt(forged.text, pass).items[0];
        assert.ok(referenceMnemonicValid(record.mnemonic));
        assert.equal(
          record.address,
          referenceAddress(record.mnemonic, record.path),
        );
        assert.deepEqual(record.counts, [5, 7, 5]);
        assert.equal(record.lines.join(" "), record.mnemonic);
        assert.match(record.id, /^HK[A-F0-9]{16}$/u);
      } finally {
        await ui.close();
      }
    });

    let decryptor;
    await test("downloaded BLANK production-bundled decryptor boots as file:// and authenticates/saves real v1 plaintext offline", async () => {
      const source = await boot();
      try {
        await add(source.page);
        await passwords(source.page);
        decryptor = await download(
          source,
          () => source.page.click("[data-recovery-decryptor]"),
          ".html",
        );
        assert.ok(!decryptor.text.includes(rows[0].mnemonic));
        assert.ok(!decryptor.text.includes(pass));
        assert.ok(!decryptor.text.includes("data-recovery-record"));
        assert.match(decryptor.text, /script-src 'sha256-/u);
        assert.match(decryptor.text, /connect-src 'none'/u);
        assert.ok(!decryptor.text.includes("default-vault-key"));
      } finally {
        await source.close();
      }
      const ui = await boot({ url: pathToFileURL(decryptor.path).href }),
        p = ui.page;
      try {
        await (await p.$("#file")).uploadFile(good);
        await p.waitForFunction(() =>
          document.getElementById("status").textContent.includes("File loaded"),
        );
        await set(p, "#pass", pass);
        await p.click("#go");
        await p.waitForFunction(() =>
          document
            .getElementById("status")
            .textContent.includes("Authenticated v1 JSON"),
        );
        assert.deepEqual(
          JSON.parse(await p.$eval("#out", (node) => node.value)),
          { schema: "typed-recovery-vault/1", items: rows },
        );
        const plain = await download(ui, () => p.click("#save"), ".json");
        assert.deepEqual(JSON.parse(plain.text), {
          schema: "typed-recovery-vault/1",
          items: rows,
        });
        await p.click("#clear");
        assert.equal(await p.$eval("#out", (node) => node.value), "");
        assert.equal(await p.$eval("#pass", (node) => node.value), "");
        assert.equal(await p.$eval("#save", (node) => node.hidden), true);
        assert.deepEqual(await p.evaluate(() => window.__storage), []);
      } finally {
        await ui.close();
      }
    });

    await test("reopened standalone page refuses wrong passwords, tampered/invalid data, v2 and old CBC without default trials", async () => {
      assert.ok(decryptor, "Prior real decryptor download required");
      const ui = await boot({ url: pathToFileURL(decryptor.path).href }),
        p = ui.page;
      try {
        await (await p.$("#file")).uploadFile(good);
        await p.waitForFunction(() =>
          document.getElementById("status").textContent.includes("File loaded"),
        );
        for (const password of ["", "wrong explicit password"]) {
          await set(p, "#pass", password);
          await p.click("#go");
          await p.waitForFunction(() =>
            document
              .getElementById("status")
              .textContent.includes("Decryption refused"),
          );
          assert.equal(await p.$eval("#out", (node) => node.value), "");
          assert.equal(await p.$eval("#save", (node) => node.hidden), true);
        }
        const tampered = Buffer.from(
          fixture.gcm.v1.slice("haiku-vault-v1.".length),
          "base64",
        );
        tampered[tampered.length - 1] ^= 1;
        const refused = [
          [
            "standalone-tampered.txt",
            "haiku-vault-v1." + tampered.toString("base64"),
          ],
          [
            "standalone-invalid-json.txt",
            referenceV1Encrypt(null, pass, Buffer.from('{"incomplete":')),
          ],
          [
            "standalone-invalid-utf8.txt",
            referenceV1Encrypt(null, pass, Buffer.from([0xff, 0xfe])),
          ],
        ];
        for (const [name, text] of refused) {
          await (await p.$("#file")).uploadFile(await filename(name, text));
          await p.waitForFunction(() =>
            document
              .getElementById("status")
              .textContent.includes("File loaded"),
          );
          await set(p, "#pass", pass);
          await p.click("#go");
          await p.waitForFunction(() =>
            document
              .getElementById("status")
              .textContent.includes("Decryption refused"),
          );
          assert.equal(await p.$eval("#out", (node) => node.value), "");
        }
        for (const file of [
          rawV2,
          await filename("standalone-CBC.txt", fixture.legacy[2].ciphertext),
        ]) {
          await (await p.$("#file")).uploadFile(file);
          await p.waitForFunction(() =>
            document
              .getElementById("status")
              .textContent.includes("prefixed v1 files only"),
          );
          assert.equal(await p.$eval("#out", (node) => node.value), "");
        }
        assert.deepEqual(await p.evaluate(() => window.__storage), []);
      } finally {
        await ui.close();
      }
    });

    await test("standalone real file-read and native PBKDF2 completion cannot restore cleared/changed/newer plaintext", async () => {
      assert.ok(decryptor, "Prior real decryptor download required");
      const ui = await boot({ url: pathToFileURL(decryptor.path).href }),
        p = ui.page;
      try {
        await pendingRead(p);
        await (await p.$("#file")).uploadFile(good);
        await p.waitForFunction(() => window.__reads.length === 1);
        await p.click("#clear");
        await p.evaluate(() => window.__release[0]());
        await delay(60);
        await p.evaluate(() => window.__restoreText());
        await set(p, "#pass", pass);
        await p.click("#go");
        await p.waitForFunction(() =>
          document
            .getElementById("status")
            .textContent.includes("Load a v1 vault file first"),
        );
        assert.equal(await p.$eval("#out", (node) => node.value), "");
        await p.evaluate(() => {
          const original = SubtleCrypto.prototype.deriveKey;
          window.__nativeResults = [];
          window.__nativeRelease = [];
          SubtleCrypto.prototype.deriveKey = async function (...args) {
            const key = await original.apply(this, args),
              index = window.__nativeResults.length;
            window.__nativeResults.push(true);
            return new Promise((resolve) => {
              window.__nativeRelease[index] = () => resolve(key);
            });
          };
          window.__restoreDerive = () => {
            SubtleCrypto.prototype.deriveKey = original;
          };
        });
        for (const [index, mode] of [
          "clear",
          "password",
          "new-file",
        ].entries()) {
          await (await p.$("#file")).uploadFile(good);
          await p.waitForFunction(() =>
            document
              .getElementById("status")
              .textContent.includes("File loaded"),
          );
          await set(p, "#pass", pass);
          await p.click("#go");
          await p.waitForFunction(
            (index) => window.__nativeResults.length === index + 1,
            {},
            index,
          );
          if (mode === "clear") await p.click("#clear");
          if (mode === "password")
            await set(p, "#pass", "different explicit password");
          if (mode === "new-file") {
            await (await p.$("#file")).uploadFile(second);
            await p.waitForFunction(() =>
              document
                .getElementById("status")
                .textContent.includes("File loaded"),
            );
          }
          await p.evaluate((index) => window.__nativeRelease[index](), index);
          await delay(80);
          assert.equal(await p.$eval("#out", (node) => node.value), "", mode);
          assert.equal(
            await p.$eval("#save", (node) => node.hidden),
            true,
            mode,
          );
        }
        await p.evaluate(() => window.__restoreDerive());
        await set(p, "#pass", pass);
        await p.click("#go");
        await p.waitForFunction(() =>
          document
            .getElementById("status")
            .textContent.includes("Authenticated v1 JSON"),
        );
        assert.deepEqual(
          JSON.parse(await p.$eval("#out", (node) => node.value)),
          [rows[1]],
          "Newest selected file wins after genuine WebCrypto delays",
        );
        assert.deepEqual(await p.evaluate(() => window.__storage), []);
      } finally {
        await ui.close();
      }
    });

    await test("320px DPR2 typed file:// v1 exchange and standalone layout work without a network connection", async () => {
      const ui = await boot({
          url:
            pathToFileURL(join(OUTPUT, "bip39-haiku-workbench.html")).href +
            "#codebase=suite",
          phone: true,
        }),
        p = ui.page;
      try {
        await add(p);
        await passwords(p);
        const file = await download(
          ui,
          () => p.click('[data-recovery-export="v1"]'),
          ".haikuvault",
        );
        assert.equal(
          referenceV1Decrypt(file.text, pass).items[0].mnemonic,
          rows[0].mnemonic,
        );
        await p.click("[data-recovery-clear]");
        await passwords(p);
        await upload(p, file.path);
        await status(p, "1 new records");
        assert.equal(await count(p), 1);
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          "Typed Recovery must not cause page-width overflow at 320px",
        );
        await p.screenshot({
          path: join(work, "typed-320px.png"),
          fullPage: true,
        });
      } finally {
        await ui.close();
      }
      const standalone = await boot({
        url: pathToFileURL(decryptor.path).href,
        phone: true,
      });
      try {
        assert.ok(
          await standalone.page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
        await standalone.page.screenshot({
          path: join(work, "standalone-320px.png"),
          fullPage: true,
        });
      } finally {
        await standalone.close();
      }
    });
  });
} finally {
  await new Promise((resolve) => server.close(resolve));
}
