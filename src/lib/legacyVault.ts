// READ ONLY compatibility with the former CryptoJS passphrase AES format.
// This is unauthenticated AES-CBC/EVP_BytesToKey-MD5, NOT a new export format.
import { cbc } from "@noble/ciphers/aes.js";
import { md5 } from "@noble/hashes/legacy.js";

export const LEGACY_VAULT_STORE_KEY = "haiku_vault_v1";
export const LEGACY_MAX_FILE_BYTES = 2 * 1024 * 1024;
export const LEGACY_DEFAULT_KEY = "default-vault-key";
export const LEGACY_WARNING =
  "Old CryptoJS/CBC backups are unauthenticated and may use a public Ensō ID, an empty password or a known default key. Validation cannot authenticate them. Review only synthetic/test data and explicitly re-export with a new independent password. Existing backups are never deleted or overwritten.";
export type LegacyKeyMode = "password" | "default-key" | "empty-password";
export interface LegacyReadOptions {
  consent: boolean;
  keyMode?: LegacyKeyMode;
}

function requireConsent(consent: boolean): void {
  if (consent !== true)
    throw new Error("Explicit legacy migration consent is required.");
}

/** Read ONE old browser backup only after a separate deliberate user action. */
export function readLegacyBrowserBackup(
  source: "localStorage" | "cookie",
  consent: boolean,
): string {
  requireConsent(consent);
  let value: string | null = null;
  if (source === "localStorage") {
    value = localStorage.getItem(LEGACY_VAULT_STORE_KEY);
  } else if (source === "cookie") {
    const entry = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(LEGACY_VAULT_STORE_KEY + "="));
    if (entry) {
      try {
        value = decodeURIComponent(
          entry.slice(LEGACY_VAULT_STORE_KEY.length + 1),
        );
      } catch {
        throw new Error(
          "The old cookie is malformed or truncated. Use an original file backup.",
        );
      }
    }
  } else {
    throw new Error("Unknown legacy backup source.");
  }
  if (!value)
    throw new Error("No backup was found in the selected old browser store.");
  if (value.length > LEGACY_MAX_FILE_BYTES)
    throw new Error("Legacy backup exceeds the size limit.");
  return value;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

/**
 * Decode a raw old ciphertext, or the exact old encrypted-TXT header + body.
 * Caller MUST validate the ENTIRE returned payload before replacing any state.
 * No guessing of passwords, fallback trials, persistence, downloads or writes.
 */
export function decryptLegacyVault(
  source: string,
  password: string,
  options: LegacyReadOptions,
): unknown {
  requireConsent(options.consent);
  if (typeof source !== "string" || source.length > LEGACY_MAX_FILE_BYTES)
    throw new Error("Legacy file exceeds the size limit.");
  if (typeof password !== "string" || password.length > 1024)
    throw new Error("Invalid legacy password length.");
  const mode = options.keyMode ?? "password";
  if (!["password", "default-key", "empty-password"].includes(mode))
    throw new Error("Unknown legacy key mode.");
  if (mode === "password" && !password.length)
    throw new Error(
      "Enter the original legacy password or explicitly select its historical weak-key mode.",
    );
  const selectedPassword =
    mode === "default-key"
      ? LEGACY_DEFAULT_KEY
      : mode === "empty-password"
        ? ""
        : password;
  const header =
    /^# Haiku Wallet vault — AES-256 encrypted\. Decrypt with your Ensō ID \/ password\.\r?\n/u;
  const body = source
    .trim()
    .replace(header, "")
    .replace(/[\t\r\n ]/gu, "");
  if (!body.length || body.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/u.test(body))
    throw new Error("Not a canonical old CryptoJS backup.");
  let packed: Uint8Array;
  try {
    const binary = atob(body);
    if (btoa(binary) !== body) throw new Error();
    packed = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    throw new Error("Not a canonical old CryptoJS backup.");
  }
  const marker = [83, 97, 108, 116, 101, 100, 95, 95]; // Salted__
  if (
    packed.length < 32 ||
    (packed.length - 16) % 16 ||
    !marker.every((byte, i) => packed[i] === byte)
  )
    throw new Error("Expected a salted OpenSSL/CryptoJS AES-CBC backup.");
  const salt = packed.slice(8, 16),
    pass = new TextEncoder().encode(selectedPassword);
  let previous: Uint8Array = new Uint8Array(0),
    derived: Uint8Array = new Uint8Array(0),
    plain: Uint8Array | undefined;
  try {
    // CryptoJS's historical default passphrase KDF: D_i = MD5(D_(i-1)|P|S).
    while (derived.length < 48) {
      const block = concat(previous, pass, salt);
      const nextDigest = md5(block);
      previous.fill(0);
      previous = nextDigest;
      block.fill(0);
      const next = concat(derived, previous);
      derived.fill(0);
      derived = next;
    }
    plain = cbc(derived.subarray(0, 32), derived.subarray(32, 48)).decrypt(
      packed.subarray(16),
    );
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(plain));
  } catch {
    throw new Error(
      "Old backup could not be decoded; wrong legacy password, damaged file or invalid JSON. CBC authenticity is not established.",
    );
  } finally {
    pass.fill(0);
    derived.fill(0);
    previous.fill(0);
    plain?.fill(0);
  }
}
