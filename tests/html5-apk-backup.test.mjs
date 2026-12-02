import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, truncate, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { APK_LIMIT_BYTES, APK_PROFILES, DROPBOX_APK_LIMIT_BYTES, verifyApkBackup, verifyApkProfiles } from "../scripts/verify-html5-apk-backup.mjs";

async function fixture(t, content) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "html5-apk-backup-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const apkPath = path.join(directory, "app-public-debug.apk");
  await writeFile(apkPath, content);
  const digest = createHash("sha256").update(content).digest("hex");
  await writeFile(`${apkPath}.sha256`, `${digest}  ${apkPath}\n`);
  return apkPath;
}

async function profilesFixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "html5-apk-profiles-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = {};
  for (const profile of ["public", "volume2", "network", "private"]) {
    const label = `apps/html5-offline-launcher/app/build/outputs/apk/${profile}/debug/app-${profile}-debug.apk`;
    const apkPath = path.join(root, label);
    await mkdir(path.dirname(apkPath), { recursive: true });
    const content = `synthetic ${profile} APK fixture`;
    const digest = createHash("sha256").update(content).digest("hex");
    await writeFile(apkPath, content);
    await writeFile(`${apkPath}.sha256`, `${digest}  ${label}\n`);
    paths[profile] = apkPath;
  }
  return { root, paths };
}

test("APK backup verification accepts a matching checksum under the project cap", async (t) => {
  const apkPath = await fixture(t, Buffer.from("synthetic APK fixture"));
  const result = await verifyApkBackup(apkPath);
  assert.equal(result.bytes, Buffer.byteLength("synthetic APK fixture"));
  assert.match(result.sha256, /^[a-f0-9]{64}$/);
});

test("APK backup verification matches the repository-relative sha256sum label used by CI", async (t) => {
  const apkPath = await fixture(t, Buffer.from("synthetic APK fixture"));
  const label = "apps/html5-offline-launcher/app/build/outputs/apk/public/debug/app-public-debug.apk";
  const digest = createHash("sha256").update("synthetic APK fixture").digest("hex");
  await writeFile(`${apkPath}.sha256`, `${digest}  ${label}\n`);
  assert.equal((await verifyApkBackup(apkPath, { checksumLabel: label })).sha256, digest);
});

test("APK backup cap is inclusive at the exact byte limit", async (t) => {
  const apkPath = await fixture(t, Buffer.from("12345"));
  assert.equal((await verifyApkBackup(apkPath, { maxBytes: 5 })).bytes, 5);
  await assert.rejects(verifyApkBackup(apkPath, { maxBytes: 4 }), /exceeds the 4-byte per-APK limit/);
});

test("the project per-APK cap is 100 decimal megabytes for exactly four profiles", () => {
  assert.equal(APK_LIMIT_BYTES, 100_000_000);
  assert.equal(DROPBOX_APK_LIMIT_BYTES, APK_LIMIT_BYTES);
  assert.deepEqual(APK_PROFILES, ["public", "volume2", "network", "private"]);
  assert.ok(Object.isFrozen(APK_PROFILES));
});

test("callers cannot disable or raise the APK cap", async (t) => {
  const apkPath = await fixture(t, Buffer.from("synthetic APK fixture"));
  for (const maxBytes of [0, -1, NaN, Infinity, 1.5, "100000000", 100_000_001]) {
    await assert.rejects(verifyApkBackup(apkPath, { maxBytes }), /positive integer no greater than 100000000/);
  }
});

test("an APK at exactly the production 100,000,000-byte cap is accepted", async (t) => {
  const apkPath = await fixture(t, Buffer.alloc(0));
  await truncate(apkPath, 100_000_000); // sparse all-zero synthetic file
  const digest = createHash("sha256");
  const megabyte = Buffer.alloc(1_000_000);
  for (let block = 0; block < 100; block += 1) digest.update(megabyte);
  await writeFile(`${apkPath}.sha256`, `${digest.digest("hex")}  ${apkPath}\n`);
  assert.equal((await verifyApkBackup(apkPath)).bytes, 100_000_000);
});

test("a production-cap-plus-one APK is refused before hashing or reading a sidecar", async (t) => {
  const apkPath = await fixture(t, Buffer.from("synthetic APK fixture"));
  await truncate(apkPath, 100_000_001); // sparse synthetic file, not a payload
  await rm(`${apkPath}.sha256`);
  await assert.rejects(verifyApkBackup(apkPath), /exceeds the 100000000-byte per-APK limit/);
});

test("APK backup verification rejects stale checksum sidecars", async (t) => {
  const apkPath = await fixture(t, Buffer.from("synthetic APK fixture"));
  await writeFile(`${apkPath}.sha256`, `${"0".repeat(64)}  ${apkPath}\n`);
  await assert.rejects(verifyApkBackup(apkPath), /sidecar is missing, malformed, stale/);
});

test("APK backup verification rejects sidecars that name another file", async (t) => {
  const apkPath = await fixture(t, Buffer.from("synthetic APK fixture"));
  const digest = createHash("sha256").update("synthetic APK fixture").digest("hex");
  await writeFile(`${apkPath}.sha256`, `${digest}  another.apk\n`);
  await assert.rejects(verifyApkBackup(apkPath), /sidecar is missing, malformed, stale/);
});

test("empty inputs and directories are not accepted as compiled APKs", async (t) => {
  const apkPath = await fixture(t, Buffer.alloc(0));
  await assert.rejects(verifyApkBackup(apkPath), /non-empty regular file/);
  await assert.rejects(verifyApkBackup(path.dirname(apkPath)), /non-empty regular file/);
});

test("all-profile gate checks all four APK bytes and repository-relative sidecars", async (t) => {
  const { root } = await profilesFixture(t);
  const results = await verifyApkProfiles(root);
  assert.deepEqual(results.map((result) => result.profile), ["public", "volume2", "network", "private"]);
  assert.ok(results.every((result) => result.bytes > 0 && /^[a-f0-9]{64}$/.test(result.sha256)));
});

for (const profile of ["public", "volume2", "network", "private"]) {
  test(`all-profile gate refuses an oversized ${profile} APK, including recipient builds`, async (t) => {
    const { root, paths } = await profilesFixture(t);
    await truncate(paths[profile], 100_000_001);
    await assert.rejects(verifyApkProfiles(root), /exceeds the 100000000-byte per-APK limit/);
  });
  test(`all-profile gate fails closed if the ${profile} APK is missing`, async (t) => {
    const { root, paths } = await profilesFixture(t);
    await rm(paths[profile]);
    await assert.rejects(verifyApkProfiles(root), { code: "ENOENT" });
  });
  test(`all-profile gate fails closed if the ${profile} sidecar is missing or stale`, async (t) => {
    const { root, paths } = await profilesFixture(t);
    const sidecar = `${paths[profile]}.sha256`;
    await writeFile(sidecar, `${"0".repeat(64)}  wrong.apk\n`);
    await assert.rejects(verifyApkProfiles(root), /sidecar is missing, malformed, stale/);
    await rm(sidecar);
    await assert.rejects(verifyApkProfiles(root), { code: "ENOENT" });
  });
}
