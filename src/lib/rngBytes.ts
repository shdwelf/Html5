/** Cryptographic randomness is mandatory for vault salts/IVs and record IDs. */
export function randomBytes(n: number): Uint8Array {
  if (!Number.isSafeInteger(n) || n < 1 || n > 65536) {
    throw new RangeError(
      "Random byte count must be an integer from 1 through 65536.",
    );
  }
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error(
      "Secure randomness is unavailable; encryption/generation is refused.",
    );
  }
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}
