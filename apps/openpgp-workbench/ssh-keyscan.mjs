const ALGORITHM = /^(?:ssh-[A-Za-z0-9@._+-]+|ecdsa-sha2-[A-Za-z0-9@._+-]+|sk-ssh-[A-Za-z0-9@._+-]+)$/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
export const MAX_SSH_KEYSCAN_CHARS = 65_536;
export const MAX_SSH_KEYSCAN_LINES = 128;
export const MAX_SSH_KEY_BLOB_BYTES = 16_384;

function decodeBase64(text) {
  if (!BASE64.test(text) || text.length % 4 === 1) throw new Error("Malformed Base64 public key.");
  const padded = text + "=".repeat((4 - (text.length % 4)) % 4);
  let binary;
  try { binary = atob(padded); } catch { throw new Error("Malformed Base64 public key."); }
  if (!binary.length || binary.length > MAX_SSH_KEY_BLOB_BYTES) throw new Error("SSH public-key blob is empty or larger than 16 KiB.");
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  if (encodeBase64(bytes) !== text.replace(/=+$/, "")) throw new Error("Noncanonical Base64 public key.");
  return bytes;
}

function embeddedAlgorithm(blob) {
  if (blob.length < 8) throw new Error("Malformed SSH public-key wire format.");
  const length = new DataView(blob.buffer, blob.byteOffset, blob.byteLength).getUint32(0, false);
  if (length < 1 || length > 256 || length + 4 >= blob.length) throw new Error("Malformed SSH public-key wire format.");
  let name;
  try { name = new TextDecoder("utf-8", { fatal: true }).decode(blob.subarray(4, 4 + length)); }
  catch { throw new Error("Malformed SSH key type in public-key blob."); }
  return name;
}

function encodeBase64(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary).replace(/=+$/, "");
}

/** Parse OpenSSH .pub / ssh-keyscan lines and fingerprint the exact SSH key blob. */
export async function parseSshKeyscan(text, { subtle = globalThis.crypto?.subtle } = {}) {
  if (typeof text !== "string" || !text.length) throw new Error("Paste an OpenSSH public key or ssh-keyscan output.");
  if (text.length > MAX_SSH_KEYSCAN_CHARS) throw new Error("Input exceeds 64 KiB.");
  if (text.includes("\0")) throw new Error("NUL bytes are not allowed in key text.");
  if (!subtle?.digest) throw new Error("Web Crypto SHA-256 is unavailable. Open this page in a secure context.");
  const lines = text.split(/\r?\n/);
  if (lines.length > MAX_SSH_KEYSCAN_LINES) throw new Error("Input exceeds 128 lines.");
  const unique = new Map();
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const fields = line.split(/\s+/);
    let typeIndex = -1;
    for (let index = 0; index + 1 < fields.length; index++) {
      if (ALGORITHM.test(fields[index])) { typeIndex = index; break; }
    }
    if (typeIndex < 0) continue;
    const algorithm = fields[typeIndex];
    const blob = decodeBase64(fields[typeIndex + 1]);
    if (embeddedAlgorithm(blob) !== algorithm) throw new Error(`Key type label does not match the embedded key type for ${algorithm}.`);
    const digest = new Uint8Array(await subtle.digest("SHA-256", blob));
    const fingerprint = `SHA256:${encodeBase64(digest)}`;
    const host = typeIndex === 0 ? "" : fields[0].startsWith("@") && typeIndex >= 2 ? fields[1] : fields[0];
    if (!unique.has(fingerprint)) unique.set(fingerprint, Object.freeze({ host, algorithm, fingerprint, publicKey: `${algorithm} ${fields[typeIndex + 1]}` }));
  }
  if (!unique.size) throw new Error("No supported OpenSSH public-key lines were found. Private keys and fingerprints alone are not accepted.");
  return [...unique.values()];
}
