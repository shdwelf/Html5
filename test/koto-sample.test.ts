import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createKotoSampleWav } from "../src/lib/kotoSample";
import { encodeRecoveryAudioFile, recoveryAudioBytes } from "../src/lib/recoveryAudio";

describe("original playable koto-style Vault demo", () => {
  it("creates a deterministic, decodable PCM WAV and passes it through the real attachment validator", async () => {
    const first = createKotoSampleWav(), second = createKotoSampleWav();
    expect(first).toEqual(second);
    expect(Buffer.from(first)).toEqual(readFileSync(resolve(process.cwd(), "artifacts/koto-vault-demo.wav")), "the user-facing WAV artifact stays byte-identical to the Vault's built-in sample");
    expect(new TextDecoder().decode(first.subarray(0, 4))).toBe("RIFF");
    expect(new TextDecoder().decode(first.subarray(8, 12))).toBe("WAVE");
    expect(new TextDecoder().decode(first.subarray(36, 40))).toBe("data");
    const view = new DataView(first.buffer, first.byteOffset, first.byteLength);
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(22_050);
    expect(view.getUint16(34, true)).toBe(16);
    const duration = (first.byteLength - 44) / 2 / 22_050;
    expect(duration).toBeGreaterThan(8);
    expect(duration).toBeLessThan(16);
    expect(Math.max(...first.subarray(44, 2044))).toBeGreaterThan(0);

    const attachment = await encodeRecoveryAudioFile(new File([first], "koto-style-vault-demo.wav", { type: "audio/wav" }), {
      creator: "Original procedural synthesis by the Html5 project",
      license: "MIT (repository); synthetic audio, no third-party recording",
    });
    expect(attachment.mediaType).toBe("audio/wav");
    expect(attachment.creator).toContain("procedural synthesis");
    expect(recoveryAudioBytes(attachment)).toEqual(first);
  });
});
