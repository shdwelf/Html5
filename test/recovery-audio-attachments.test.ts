import { describe, expect, it } from "vitest";
import {
  encodeRecoveryAudioFile,
  MAX_RECOVERY_AUDIO_ATTACHMENTS,
  MAX_RECOVERY_AUDIO_BYTES,
  mergeRecoveryAudioAttachments,
  recoveryAudioBytes,
  validateRecoveryAudioAttachments,
} from "../src/lib/recoveryAudio";
import {
  parseRecoveryFileContents,
  readRecoveryFile,
  readRecoveryFileContents,
  recoveryPayload,
} from "../src/lib/recoveryVault";
import { encryptVaultFile, encryptVaultFileV3 } from "../src/lib/vaultfile";

const PASSWORD = "audio-attachment-test-password";

/** Structural test bytes only; no actual audio is embedded or redistributed. */
function syntheticOgg(size = 96): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set(new TextEncoder().encode("OggS"), 0);
  bytes.set(new TextEncoder().encode("OpusHead"), 28);
  bytes.set(new TextEncoder().encode("synthetic-not-a-recording"), 40);
  return bytes;
}

function asBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

function makeFile(bytes = syntheticOgg(), name = "sample.ogg"): File {
  return new File([bytes], name, { type: "audio/ogg" });
}

describe("bounded local audio attachments", () => {
  it("sniffs Ogg bytes, records optional provenance, and verifies the decoded bytes", async () => {
    const source = makeFile();
    const attachment = await encodeRecoveryAudioFile(source, {
      creator: "Test performer",
      sourceUrl: "https://example.org/sample.ogg",
      license: "CC BY 4.0",
    });
    expect(attachment.mediaType).toBe("audio/ogg");
    expect(attachment.name).toBe("sample.ogg");
    expect(attachment.sizeBytes).toBe(source.size);
    expect(attachment.id).toMatch(/^[a-f0-9]{64}$/u);
    expect(attachment.creator).toBe("Test performer");
    expect(recoveryAudioBytes(attachment)).toEqual(syntheticOgg());
    expect(validateRecoveryAudioAttachments([attachment])).toEqual([attachment]);
  });

  it("rejects spoofed MIME, unsupported signatures, unsafe provenance and malformed names", async () => {
    await expect(encodeRecoveryAudioFile(makeFile(syntheticOgg(), "sample.wav"))).rejects.toThrow(/extension/i);
    await expect(encodeRecoveryAudioFile(new File(["not audio"], "bad.ogg", { type: "audio/ogg" }))).rejects.toThrow(/signature/i);
    await expect(encodeRecoveryAudioFile(new File([syntheticOgg()], "bad.ogg", { type: "audio/mpeg" }))).rejects.toThrow(/MIME type/i);
    await expect(encodeRecoveryAudioFile(makeFile(), { sourceUrl: "javascript:alert(1)" })).rejects.toThrow(/HTTPS/i);
    await expect(encodeRecoveryAudioFile(makeFile(), { license: "L".repeat(121) })).rejects.toThrow(/license/i);
  });

  it("enforces per-file, collection-size, count, hash, shape, and canonical Base64 limits", async () => {
    await expect(encodeRecoveryAudioFile(makeFile(new Uint8Array(MAX_RECOVERY_AUDIO_BYTES + 1)))).rejects.toThrow(/4 MiB/i);
    const attachment = await encodeRecoveryAudioFile(makeFile());
    expect(() => validateRecoveryAudioAttachments(Array(MAX_RECOVERY_AUDIO_ATTACHMENTS + 1).fill(attachment))).toThrow(/at most 8/i);
    const badHash = { ...attachment, id: "0".repeat(64) };
    const payload = recoveryPayload([], [badHash]);
    const encrypted = await encryptVaultFileV3(payload, PASSWORD, { compression: "none", paritySeed: 31 });
    await expect(readRecoveryFileContents(encrypted.envelope, PASSWORD)).rejects.toThrow(/hash mismatch/i);
    expect(() => validateRecoveryAudioAttachments([{ ...attachment, dataBase64: "@@@@" }])).toThrow(/Invalid audio attachment/i);
    expect(() => validateRecoveryAudioAttachments([{ ...attachment, extra: true }])).toThrow(/Invalid audio attachment/i);
  });

  it("deduplicates identical attachments and refuses over-limit merges without mutation", async () => {
    const first = await encodeRecoveryAudioFile(makeFile());
    expect(mergeRecoveryAudioAttachments([], [first])).toEqual([first]);
    expect(mergeRecoveryAudioAttachments([first], [first])).toEqual([first]);
    const oversized = await encodeRecoveryAudioFile(makeFile(syntheticOgg(MAX_RECOVERY_AUDIO_BYTES - 64), "large.ogg"));
    expect(() => recoveryAudioBytes(oversized)).not.toThrow();
    expect(validateRecoveryAudioAttachments([oversized])).toEqual([oversized]);
    const input = [first];
    expect(() => mergeRecoveryAudioAttachments(input, [oversized])).toThrow(/4 MiB/i);
    expect(input).toEqual([first]);
  });

  it("round-trips an attachment through v3 envelope and parity, preserving exact bytes and provenance", async () => {
    const original = syntheticOgg();
    const attachment = await encodeRecoveryAudioFile(makeFile(original), {
      creator: "Local test attribution",
      sourceUrl: "https://example.org/source",
      license: "CC BY 4.0",
    });
    const payload = recoveryPayload([], [attachment]);
    expect(payload.schema).toBe("typed-recovery-vault/2");
    const bundle = await encryptVaultFileV3(payload, PASSWORD, {
      compression: "none",
      paritySeed: 0x20261117,
    });
    const fromEnvelope = await readRecoveryFileContents(bundle.envelope, PASSWORD);
    const fromParity = await readRecoveryFileContents(bundle.paritySidecar, PASSWORD);
    for (const decoded of [fromEnvelope, fromParity]) {
      expect(decoded.items).toEqual([]);
      expect(decoded.audioAttachments).toHaveLength(1);
      expect(decoded.audioAttachments[0].creator).toBe("Local test attribution");
      expect(recoveryAudioBytes(decoded.audioAttachments[0])).toEqual(original);
    }
    expect(parseRecoveryFileContents(payload).audioAttachments).toEqual([attachment]);
    await expect(readRecoveryFile(bundle.envelope, PASSWORD)).rejects.toThrow(/cannot discard audio/i);
  });

  it("retains old no-attachment schema and refuses an attachment-bearing v1/v2 path", async () => {
    const legacyCompatible = recoveryPayload([]);
    expect(legacyCompatible).toEqual({ schema: "typed-recovery-vault/1", items: [] });
    const attachment = await encodeRecoveryAudioFile(makeFile());
    const attachmentPayload = recoveryPayload([], [attachment]);
    expect(attachmentPayload.schema).toBe("typed-recovery-vault/2");
    const v1WithAudio = encryptVaultFile(attachmentPayload, PASSWORD);
    await expect(readRecoveryFileContents(v1WithAudio, PASSWORD)).rejects.toThrow(/require.*v3/i);
  });
});
