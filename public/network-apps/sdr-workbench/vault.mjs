// Authenticated local capture envelope. Not radio-protocol decryption or Ghidra.
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
const MAGIC = enc.encode('SDRIQ01\n'), ITERATIONS = 250000, MAX = 4000000;
const b64 = a => btoa(String.fromCharCode(...a));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function password(value) { if (!globalThis.crypto?.subtle) throw new Error('Capture vaults require a secure HTTPS or localhost context.'); if (typeof value !== 'string' || value.length < 12 || value.length > 256) throw new Error('Use a passphrase of 12–256 characters. It is never saved.'); }
async function key(pass, salt, usages) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt }, base, { name: 'AES-GCM', length: 256 }, false, usages);
}
export async function encryptCapture(bytes, metadata, pass) {
  password(pass); if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > MAX) throw new Error('Capture must be 1 byte–4 MB.');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const header = enc.encode(JSON.stringify({ schema: 'sdr-iq-vault/1', cipher: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), bytes: bytes.length, metadata }));
  if (header.length > 4096) throw new Error('Capture metadata is too large.');
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: header, tagLength: 128 }, await key(pass, salt, ['encrypt']), bytes));
  const out = new Uint8Array(12 + header.length + cipher.length); out.set(MAGIC); new DataView(out.buffer).setUint32(8, header.length, true); out.set(header, 12); out.set(cipher, 12 + header.length); return out;
}
export async function decryptCapture(input, pass) {
  password(pass); const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < 44 || bytes.length > MAX + 4124 || MAGIC.some((v, i) => bytes[i] !== v)) throw new Error('Not a bounded SDR capture vault.');
  const length = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(8, true);
  if (length < 1 || length > 4096 || 12 + length + 16 >= bytes.length) throw new Error('Invalid vault header length.');
  const raw = bytes.subarray(12, 12 + length), h = JSON.parse(dec.decode(raw));
  if (Object.keys(h).sort().join(',') !== 'bytes,cipher,iterations,iv,kdf,metadata,salt,schema' || h.schema !== 'sdr-iq-vault/1' || h.cipher !== 'AES-256-GCM' || h.kdf !== 'PBKDF2-SHA256' || h.iterations !== ITERATIONS || !Number.isInteger(h.bytes) || h.bytes < 1 || h.bytes > MAX || bytes.length !== 12 + length + h.bytes + 16) throw new Error('Unsupported vault parameters.');
  const salt = unb64(h.salt), iv = unb64(h.iv); if (salt.length !== 16 || iv.length !== 12) throw new Error('Invalid vault salt/nonce.');
  try { const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: raw, tagLength: 128 }, await key(pass, salt, ['decrypt']), bytes.subarray(12 + length)); return { bytes: new Uint8Array(clear), metadata: h.metadata }; }
  catch { throw new Error('Authentication failed: wrong passphrase or modified capture.'); }
}
