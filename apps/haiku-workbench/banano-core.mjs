/** Banano legacy seed/index derivation only. Not ordinary SHA-512 Ed25519, signing, or a custody wallet. */
import { ed25519 } from '@noble/curves/ed25519.js';
import { eddsa } from '@noble/curves/abstract/edwards.js';
import { blake2b } from '@noble/hashes/blake2.js';
import { bytesToHex, concatBytes, hexToBytes } from '@noble/hashes/utils.js';

export const ALPHABET = '13456789abcdefghijkmnopqrstuwxyz';
export const MAX_INDEX = 0xffffffff;
export const BANANO_VAULT_MAGIC = 'banano-lab-v1:';
export const BANANO_ITERATIONS = 600000;
export const MAX_BANANO_FILE_BYTES = 16384;
const encoder = new TextEncoder();
// Banano's variant hashes the 32-byte account secret with Blake2b-512 before
// the usual Edwards scalar pruning. A default Ed25519/SHA-512 API is incompatible.
const bananoEdwards = eddsa(ed25519.Point, blake2b, {
  adjustScalarBytes(bytes) { bytes[0] &= 248; bytes[31] &= 63; bytes[31] |= 64; return bytes; },
});
function hex32(value, label) {
  if (typeof value !== 'string' || !/^[a-fA-F0-9]{64}$/u.test(value)) throw new Error(`${label} must be exactly 64 hexadecimal characters.`);
  return value.toUpperCase();
}
export function validateIndex(index) {
  if (!Number.isInteger(index) || index < 0 || index > MAX_INDEX) throw new Error('Account index must be an integer from 0 through 4294967295.');
  return index;
}
function encodeBase32(bytes, count) {
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  let text = '';
  for (let i = 0; i < count; i++) { text = ALPHABET[Number(value & 31n)] + text; value >>= 5n; }
  if (value !== 0n) throw new Error('Address encoding overflow.');
  return text;
}
export function addressFromPublicKey(publicKey) {
  const bytes = hexToBytes(hex32(publicKey, 'Public key'));
  const checksum = blake2b(bytes, { dkLen: 5 }).reverse();
  return 'ban_' + encodeBase32(bytes, 52) + encodeBase32(checksum, 8);
}
export function publicKeyFromAddress(address) {
  if (typeof address !== 'string' || !/^ban_[13][13456789abcdefghijkmnopqrstuwxyz]{59}$/u.test(address)) throw new Error('Malformed Banano address.');
  let number = 0n;
  for (const character of address.slice(4, 56)) number = (number << 5n) | BigInt(ALPHABET.indexOf(character));
  const key = number.toString(16).padStart(64, '0').toUpperCase();
  if (addressFromPublicKey(key) !== address) throw new Error('Banano address checksum mismatch.');
  return key;
}
export function publicKeyFromPrivateKey(privateKey) {
  const bytes = hexToBytes(hex32(privateKey, 'Account private key'));
  try { return bytesToHex(bananoEdwards.getPublicKey(bytes)).toUpperCase(); }
  finally { bytes.fill(0); }
}
export function deriveBanano(seed, index = 0) {
  const normalizedSeed = hex32(seed, 'Legacy Banano seed'); validateIndex(index);
  const seedBytes = hexToBytes(normalizedSeed), indexBytes = new Uint8Array(4);
  new DataView(indexBytes.buffer).setUint32(0, index, false);
  const material = concatBytes(seedBytes, indexBytes), privateBytes = blake2b(material, { dkLen: 32 });
  try {
    const privateKey = bytesToHex(privateBytes).toUpperCase();
    const publicKey = bytesToHex(bananoEdwards.getPublicKey(privateBytes)).toUpperCase();
    return { index, privateKey, publicKey, address: addressFromPublicKey(publicKey) };
  } finally { seedBytes.fill(0); material.fill(0); privateBytes.fill(0); }
}
export function randomBananoSeed() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  try { return bytesToHex(bytes).toUpperCase(); } finally { bytes.fill(0); }
}
function validatePayload(value) {
  if (!value || value.schema !== 1 || Object.keys(value).sort().join(',') !== 'index,schema,seed') throw new Error('Unsupported Banano vault payload.');
  return { schema: 1, seed: hex32(value.seed, 'Legacy Banano seed'), index: validateIndex(value.index) };
}
function passwordBytes(password, exporting) {
  if (typeof password !== 'string' || !password.trim() || password.length > 1024 || (exporting && password.length < 12)) throw new Error('Use a nonblank passphrase; new exports require at least 12 characters (maximum 1024).');
  return encoder.encode(password);
}
async function encryptionKey(password, salt, usage, exporting) {
  const bytes = passwordBytes(password, exporting);
  try {
    const key = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: BANANO_ITERATIONS, hash: 'SHA-256' }, key, { name: 'AES-GCM', length: 256 }, false, [usage]);
  } finally { bytes.fill(0); }
}
export async function encryptBananoVault(value, password) {
  const payload = validatePayload(value), salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await encryptionKey(password, salt, 'encrypt', true), plain = encoder.encode(JSON.stringify(payload));
  try {
    const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(BANANO_VAULT_MAGIC), tagLength: 128 }, key, plain));
    return BANANO_VAULT_MAGIC + btoa(String.fromCharCode(...concatBytes(Uint8Array.of(1), salt, iv, encrypted)));
  } finally { plain.fill(0); }
}
export async function decryptBananoVault(text, password) {
  if (typeof text !== 'string' || text.length > MAX_BANANO_FILE_BYTES || !text.trim().startsWith(BANANO_VAULT_MAGIC)) throw new Error('Not a supported Banano Lab file (16 KiB maximum).');
  const encoded = text.trim().slice(BANANO_VAULT_MAGIC.length);
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u.test(encoded)) throw new Error('Malformed Banano file encoding.');
  const packet = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  if (packet.length < 46 || packet[0] !== 1) throw new Error('Unsupported or truncated Banano envelope.');
  const key = await encryptionKey(password, packet.slice(1, 17), 'decrypt', false);
  let plain;
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: packet.slice(17, 29), additionalData: encoder.encode(BANANO_VAULT_MAGIC), tagLength: 128 }, key, packet.slice(29)));
    return validatePayload(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plain)));
  } catch { throw new Error('Wrong passphrase, damaged file or invalid payload; current session is unchanged.'); }
  finally { plain?.fill(0); }
}
