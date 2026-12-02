import { createHash } from "node:crypto";
import { traitsFromHash } from "../src/lib/monkey/protocol";
import { identifyAccessories } from "../src/lib/monkey/accessories";
import { addressFromPublicKey } from "../apps/haiku-workbench/banano-core.mjs";
import { describe, expect, it } from "vitest";
import { accessoriesFor, monkeySvg } from "../src/lib/monkey/generate";
import { ACCESSORIES, probability, oneInN, rarityTier } from "../src/lib/monkey/accessories";

const N = 100000;
const counts: Record<string, number> = {};
for (let i = 0; i < N; i++) {
  for (const a of identifyAccessories(traitsFromHash(createHash("sha256").update("synthetic trait hash " + i).digest("hex")))) counts[a.id] = (counts[a.id] ?? 0) + 1;
}

describe("offline MonKey sampling", () => {
  it("is deterministic per address", () => {
    const a = accessoriesFor(addressFromPublicKey("00".repeat(32))).map((x) => x.id);
    const b = accessoriesFor(addressFromPublicKey("00".repeat(32))).map((x) => x.id);
    expect(a).toEqual(b);
    expect(monkeySvg(addressFromPublicKey("00".repeat(32)))).toBe(monkeySvg(addressFromPublicKey("00".repeat(32))));
  });

  it("differs across addresses", () => {
    const svgs = new Set([0,1,2,3,4,5].map((i) => monkeySvg(addressFromPublicKey(createHash("sha256").update("synthetic " + i).digest("hex")))));
    expect(svgs.size).toBeGreaterThan(1);
  });

  it("matches the published probability for every catalog accessory", () => {
    const bad: string[] = [];
    for (const a of ACCESSORIES) {
      const expected = probability(a);
      const observed = (counts[a.id] ?? 0) / N;
      // 4-sigma binomial tolerance, floored for very rare items
      const sigma = Math.sqrt((expected * (1 - expected)) / N);
      const tol = Math.max(4 * sigma, expected * 0.06);
      if (Math.abs(observed - expected) > tol) {
        bad.push(`${a.id}: expected ${expected.toExponential(2)} got ${observed.toExponential(2)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("keeps the flamethrower the rarest item in the catalog", () => {
    const flame = ACCESSORIES.find((a) => a.id === "flamethrower")!;
    // Discrete Go: 14/4096 item slots × 77/256 category presence, about 1 in 973.
    expect(oneInN(flame)).toBe(973);
    expect(rarityTier(probability(flame)).label).toBe("Epic");

    // Nothing in the catalog is rarer.
    const rarest = ACCESSORIES.reduce((a, b) => (probability(a) <= probability(b) ? a : b));
    expect(rarest.id).toBe("flamethrower");

    // And it really is that rare when mined.
    const observed = (counts["flamethrower"] ?? 0) / N;
    expect(observed).toBeGreaterThan(probability(flame) * 0.5);
    expect(observed).toBeLessThan(probability(flame) * 1.5);
  });
});
