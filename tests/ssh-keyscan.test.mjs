import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import { test } from "node:test";
import { parseSshKeyscan, MAX_SSH_KEYSCAN_CHARS, MAX_SSH_KEYSCAN_LINES } from "../apps/openpgp-workbench/ssh-keyscan.mjs";

const ed25519 = "AAAAC3NzaC1lZDI1NTE5AAAAIAABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4f";
const blob = Buffer.from(ed25519, "base64");
const expected = `SHA256:${createHash("sha256").update(blob).digest("base64").replace(/=+$/, "")}`;
const digest = (algorithm, bytes) => webcrypto.subtle.digest(algorithm, bytes);

test("fingerprints the exact SSH wire blob from ssh-keyscan output (not its text spelling)", async () => {
  assert.equal(expected, "SHA256:ZkAslGjFiUHdGf/WUL8rQvkib4PTvQatUV0OUQSncCA");
  const [key] = await parseSshKeyscan(`# scan metadata\nexample.invalid ssh-ed25519 ${ed25519} fixture\n`, { subtle: { digest } });
  assert.equal(key.host, "example.invalid");
  assert.equal(key.algorithm, "ssh-ed25519");
  assert.equal(key.fingerprint, expected);
  assert.equal(key.publicKey, `ssh-ed25519 ${ed25519}`);
});

test("accepts a plain .pub line and known_hosts-style host field without connecting", async () => {
  const [plain] = await parseSshKeyscan(`ssh-ed25519 ${ed25519} comment`, { subtle: { digest } });
  const [known] = await parseSshKeyscan(`[example.invalid]:2222 ssh-ed25519 ${ed25519}`, { subtle: { digest } });
  const [revoked] = await parseSshKeyscan(`@revoked host.example ssh-ed25519 ${ed25519}`, { subtle: { digest } });
  assert.equal(plain.host, "");
  assert.equal(known.host, "[example.invalid]:2222");
  assert.equal(revoked.host, "host.example");
  assert.equal(plain.fingerprint, known.fingerprint);
});

test("skips scan comments and status lines, deduplicates equal public blobs", async () => {
  const result = await parseSshKeyscan(`# example.invalid:22 SSH-2.0-test\nconnect failed\nexample.invalid ssh-ed25519 ${ed25519}\nother.invalid ssh-ed25519 ${ed25519}`, { subtle: { digest } });
  assert.equal(result.length, 1);
  assert.equal(result[0].host, "example.invalid");
});

test("rejects type/blob mismatch, malformed base64, private armor and fingerprint-only input", async () => {
  for (const value of [
    `host ssh-rsa ${ed25519}`,
    "host ssh-ed25519 !!!!",
    "-----BEGIN OPENSSH PRIVATE KEY-----",
    `SHA256:${"A".repeat(43)}`,
    "host ssh-ed25519 AAAA",
  ]) await assert.rejects(parseSshKeyscan(value, { subtle: { digest } }));
});

test("enforces bounded local input and line counts", async () => {
  await assert.rejects(parseSshKeyscan("x".repeat(MAX_SSH_KEYSCAN_CHARS + 1), { subtle: { digest } }), /64 KiB/);
  await assert.rejects(parseSshKeyscan(Array(MAX_SSH_KEYSCAN_LINES + 1).fill("# comment").join("\n"), { subtle: { digest } }), /128 lines/);
  await assert.rejects(parseSshKeyscan("host ssh-ed25519 AAAA\0", { subtle: { digest } }), /NUL/);
});

test("fails closed without Web Crypto SHA-256", async () => {
  await assert.rejects(parseSshKeyscan(`host ssh-ed25519 ${ed25519}`, { subtle: null }), /Web Crypto SHA-256/);
});
