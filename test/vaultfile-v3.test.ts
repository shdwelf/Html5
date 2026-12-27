import { createCipheriv, createDecipheriv, pbkdf2Sync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  decryptVaultFileV3,
  encryptVaultFileV3,
  PBKDF2_V3_ITERATIONS,
  repairVaultFileV3Parity,
  VAULT_FILE_V3_MAGIC,
  VAULT_FILE_V3_PARITY_MAGIC,
} from "../src/lib/vaultfile";

const PASSWORD = "vault-v3-independent-test-password";
const VALUE = { format: "hv3", records: ["alpha", "beta"] };
const SALT = Uint8Array.from({ length: 16 }, (_, index) => index + 1);
const IV = Uint8Array.from({ length: 12 }, (_, index) => index + 33);

function expectedV3Envelope(): string {
  const json = Buffer.from(JSON.stringify(VALUE, null, 2), "utf8");
  const frame = Buffer.alloc(9 + json.length);
  frame.set([0x48, 0x56, 0x33, 0x00], 0);
  frame[4] = 0;
  frame.writeUInt32BE(json.length, 5);
  json.copy(frame, 9);
  const key = pbkdf2Sync(PASSWORD, SALT, PBKDF2_V3_ITERATIONS, 32, "sha256");
  const cipher = createCipheriv("aes-256-gcm", key, IV);
  const encrypted = Buffer.concat([cipher.update(frame), cipher.final(), cipher.getAuthTag()]);
  return VAULT_FILE_V3_MAGIC + Buffer.concat([SALT, IV, encrypted]).toString("base64");
}

function decryptFrame(blob: string): Buffer {
  const packed = Buffer.from(blob.slice(VAULT_FILE_V3_MAGIC.length), "base64");
  const key = pbkdf2Sync(PASSWORD, packed.subarray(0, 16), PBKDF2_V3_ITERATIONS, 32, "sha256");
  const decipher = createDecipheriv("aes-256-gcm", key, packed.subarray(16, 28));
  decipher.setAuthTag(packed.subarray(-16));
  return Buffer.concat([decipher.update(packed.subarray(28, -16)), decipher.final()]);
}

function omitParityPackets(sidecar: string, omitted: Set<number>): string {
  const bytes = Buffer.from(sidecar.slice(VAULT_FILE_V3_PARITY_MAGIC.length), "base64");
  const records: Buffer[] = [];
  let offset = 56;
  while (offset < bytes.length) {
    const packetId = bytes.readUInt32BE(offset);
    const recordEnd = offset + 8 + bytes.readUInt32BE(offset + 4);
    if (recordEnd > bytes.length) throw new Error("Truncated test fixture packet.");
    if (!omitted.has(packetId)) records.push(bytes.subarray(offset, recordEnd));
    offset = recordEnd;
  }
  return VAULT_FILE_V3_PARITY_MAGIC + Buffer.concat([bytes.subarray(0, 56), ...records]).toString("base64");
}

describe("Haiku Vault v3 encrypted envelope and separate LT sidecar", () => {
  it("matches independent AES-GCM framing and reconstructs the exact envelope", async () => {
    const expected = expectedV3Envelope();
    const result = await encryptVaultFileV3(VALUE, PASSWORD, {
      compression: "none",
      salt: SALT,
      iv: IV,
      paritySeed: 0x20261117,
    });
    expect(result.envelope).toBe(expected);
    expect(result.envelope).toMatch(/^haiku-vault-v3\./);
    expect(result.paritySidecar).toMatch(/^haiku-vault-v3-parity\./);
    expect(decryptFrame(result.envelope).subarray(0, 4)).toEqual(Buffer.from([0x48, 0x56, 0x33, 0x00]));
    expect(await decryptVaultFileV3(result.envelope, PASSWORD)).toEqual(VALUE);
    expect(repairVaultFileV3Parity(result.paritySidecar)).toBe(result.envelope);
    expect(await decryptVaultFileV3(repairVaultFileV3Parity(result.paritySidecar), PASSWORD)).toEqual(VALUE);
  });

  it("rejects wrong passwords, envelope tampering, and sidecars not bound to the envelope", async () => {
    const result = await encryptVaultFileV3({ secret: "not in sidecar metadata" }, PASSWORD, {
      compression: "none", paritySeed: 7,
    });
    await expect(decryptVaultFileV3(result.envelope, "wrong password longer")).rejects.toThrow(/authentication failed/i);
    const changed = result.envelope.slice(0, -1) + (result.envelope.endsWith("A") ? "B" : "A");
    await expect(decryptVaultFileV3(changed, PASSWORD)).rejects.toThrow();

    const sidecarPrefix = VAULT_FILE_V3_PARITY_MAGIC;
    const damagedBytes = Buffer.from(result.paritySidecar.slice(sidecarPrefix.length), "base64");
    damagedBytes[70] ^= 0x01; // first systematic packet payload; its packet digest must fail closed
    const damagedPacketSidecar = sidecarPrefix + damagedBytes.toString("base64");
    expect(repairVaultFileV3Parity(damagedPacketSidecar)).toBe(result.envelope);
    damagedBytes[8] ^= 0x01; // change the envelope binding hash, not a recoverable packet
    const detachedSidecar = sidecarPrefix + damagedBytes.toString("base64");
    expect(() => repairVaultFileV3Parity(detachedSidecar)).toThrow(/SHA-256/i);
  });

  it("recovers a damaged source packet in a multi-block envelope using the LT equations", async () => {
    const value = { payload: "abcdef0123456789-".repeat(6000) };
    const result = await encryptVaultFileV3(value, PASSWORD, {
      compression: "none", paritySeed: 0x12345678,
    });
    const bytes = Buffer.from(result.paritySidecar.slice(VAULT_FILE_V3_PARITY_MAGIC.length), "base64");
    expect(bytes.readUInt32BE(48)).toBeGreaterThan(1);
    bytes[70] ^= 0x20; // corrupt packet 0's source payload; per-record digest marks it erased
    const damaged = VAULT_FILE_V3_PARITY_MAGIC + bytes.toString("base64");
    const recovered = repairVaultFileV3Parity(damaged);
    expect(recovered).toBe(result.envelope);
    expect(await decryptVaultFileV3(recovered, PASSWORD)).toEqual(value);
  });

  it("reconstructs after 25% of sidecar packets are omitted", async () => {
    const value = { payload: "abcdef0123456789-".repeat(22000) };
    const result = await encryptVaultFileV3(value, PASSWORD, {
      compression: "none", paritySeed: 0x12345678,
    });
    const bytes = Buffer.from(result.paritySidecar.slice(VAULT_FILE_V3_PARITY_MAGIC.length), "base64");
    const blockCount = bytes.readUInt32BE(48);
    const packetCount = bytes.readUInt32BE(52);
    expect(packetCount).toBeGreaterThanOrEqual(12);
    expect(packetCount % 4).toBe(0);
    // Lose one systematic source record and enough redundant records to reach
    // exactly 25% loss, while preserving parity equations that cover source 0.
    const omitted = new Set([0]);
    let offset = 56;
    while (offset < bytes.length && omitted.size < packetCount / 4) {
      const packetId = bytes.readUInt32BE(offset);
      const recordEnd = offset + 8 + bytes.readUInt32BE(offset + 4);
      const degree = bytes.readUInt16BE(offset + 8);
      const indices = Array.from({ length: degree }, (_, index) => bytes.readUInt32BE(offset + 10 + index * 4));
      if (packetId >= blockCount && !indices.includes(0)) omitted.add(packetId);
      offset = recordEnd;
    }
    expect(omitted.size).toBe(packetCount / 4);
    const partial = omitParityPackets(result.paritySidecar, omitted);
    const recovered = repairVaultFileV3Parity(partial);
    expect(recovered).toBe(result.envelope);
    expect(await decryptVaultFileV3(recovered, PASSWORD)).toEqual(value);
  });

  it("uses its own authenticated version-3 frame and does not dispatch v1/v2", async () => {
    const result = await encryptVaultFileV3({ body: "larger data ".repeat(200) }, PASSWORD, {
      compression: "lzma2", paritySeed: 123,
    });
    const frame = decryptFrame(result.envelope);
    expect(frame.subarray(0, 4)).toEqual(Buffer.from([0x48, 0x56, 0x33, 0x00]));
    expect(frame[4]).toBe(1);
    expect(await decryptVaultFileV3(result.envelope, PASSWORD)).toEqual({ body: "larger data ".repeat(200) });
    await expect(decryptVaultFileV3("haiku-vault-v2.not-v3", PASSWORD)).rejects.toThrow(/haiku-vault-v3/i);
  });

  it("refuses malformed sidecar markers and oversized/parity-invalid settings", async () => {
    expect(() => repairVaultFileV3Parity("not-a-sidecar")).toThrow(/parity sidecar/i);
    const valid = await encryptVaultFileV3({ ok: true }, PASSWORD, { compression: "none", paritySeed: 1 });
    expect(() => repairVaultFileV3Parity(VAULT_FILE_V3_PARITY_MAGIC + "AAAA")).toThrow();
    await expect(encryptVaultFileV3({}, PASSWORD, { compression: "none", paritySeed: -1 })).rejects.toThrow(/unsigned 32-bit/i);
    await expect(encryptVaultFileV3({}, "123456789012345", { compression: "none" })).rejects.toThrow(/16 characters/i);
    await expect(decryptVaultFileV3(valid.envelope, "short")).rejects.toThrow(/16 characters/i);
  });

  it("fails closed with an actionable error when WebCrypto PBKDF2 is unavailable", async () => {
    const valid = await encryptVaultFileV3({ secret: true }, PASSWORD, { compression: "none" });
    const original = Object.getOwnPropertyDescriptor(globalThis, "crypto");
    try {
      Object.defineProperty(globalThis, "crypto", { configurable: true, value: undefined });
      await expect(decryptVaultFileV3(valid.envelope, PASSWORD)).rejects.toThrow(/WebCrypto PBKDF2 is required/i);
    } finally {
      if (original) Object.defineProperty(globalThis, "crypto", original);
    }
  });
});
