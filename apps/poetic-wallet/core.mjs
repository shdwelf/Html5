/** Research-only BIP-39 haiku and bounded authenticated file exchange. No storage or network. */
import { WORDLIST } from '../../js/bip39-en.js';
export const VAULT_MAGIC = 'haiku-vault-v1.';
export const ITERATIONS = 120000; // Existing repository v1 format; not a new KDF/security claim.
export const MAX_RECORDS = 20;
export const MAX_FILE_BYTES = 65536;
const INDEX = new Map(WORDLIST.map((word, index) => [word, index]));
const awkward = new Set(['the','a','an','and','or','but','if','of','with','at','by','for','to','from','in','on','as','is','are']);
function cryptoApi() {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) throw new Error('WebCrypto in a secure context is required; there is no weak/random fallback.');
  return globalThis.crypto;
}
function passwordCheck(password, encrypt = false) {
  if (typeof password !== 'string' || !password.trim() || password.length > 1024 || (encrypt && password.length < 12)) throw new Error(encrypt ? 'Use a nonblank export passphrase of at least 12 characters (maximum 1,024).' : 'Supply the original nonblank passphrase (maximum 1,024 characters).');
}
function base64(bytes) { let value = ''; for (const byte of bytes) value += String.fromCharCode(byte); return btoa(value); }
function unbase64(value, maximum = MAX_FILE_BYTES) {
  if (typeof value !== 'string' || value.length > Math.ceil(maximum / 3) * 4 || value.length % 4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u.test(value)) throw new Error('Invalid or oversized Base64.');
  const out = Uint8Array.from(atob(value), (letter) => letter.charCodeAt(0));
  if (out.length > maximum || base64(out) !== value) throw new Error('Noncanonical Base64.');
  return out;
}
export async function mnemonicFromEntropy(entropy) {
  if (!(entropy instanceof Uint8Array) || entropy.length !== 16) throw new Error('This research tool generates only standard 12-word / 128-bit BIP-39 mnemonics.');
  const digest = new Uint8Array(await cryptoApi().subtle.digest('SHA-256', entropy));
  const bits = [...entropy].map((byte) => byte.toString(2).padStart(8, '0')).join('') + digest[0].toString(2).padStart(8, '0').slice(0, 4);
  return Array.from({ length: 12 }, (_, index) => WORDLIST[parseInt(bits.slice(index * 11, index * 11 + 11), 2)]).join(' ');
}
export async function validateMnemonic(value) {
  if (typeof value !== 'string' || value.length > 240) throw new Error('Invalid mnemonic field.');
  const words = value.normalize('NFKD').trim().toLowerCase().split(/\s+/u);
  if (words.length !== 12 || words.some((word) => !INDEX.has(word))) throw new Error('Expected 12 words from the bundled canonical BIP-39 English list.');
  const bits = words.map((word) => INDEX.get(word).toString(2).padStart(11, '0')).join('');
  const entropy = Uint8Array.from({ length: 16 }, (_, index) => parseInt(bits.slice(index * 8, index * 8 + 8), 2));
  const canonical = await mnemonicFromEntropy(entropy); entropy.fill(0);
  if (canonical !== words.join(' ')) throw new Error('BIP-39 checksum mismatch.');
  return canonical;
}
export function syllables(word) {
  if (word.length <= 3) return 1;
  const value = word.toLowerCase().replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/u, '').replace(/^y/u, '');
  return Math.max(1, value.match(/[aeiouy]{1,2}/gu)?.length ?? 1);
}
export function poemFor(mnemonic, grammar = false) {
  const words = mnemonic.split(' '), counts = words.map(syllables), lines = [];
  let start = 0;
  for (const target of [5, 7, 5]) {
    let sum = 0, end = start;
    while (end < words.length && sum < target) sum += counts[end++];
    if (sum !== target || end === start || (grammar && awkward.has(words[end - 1]))) return null;
    lines.push(words.slice(start, end).join(' ')); start = end;
  }
  return start === words.length ? lines : null;
}
function aborted(signal) { if (signal?.aborted) throw new DOMException('Mining cancelled.', 'AbortError'); }
export async function mineHaiku({ signal, grammar = false, maxAttempts = 10000, maxMillis = 5000, onProgress = () => {} } = {}) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10000 || !Number.isFinite(maxMillis) || maxMillis < 1 || maxMillis > 5000) throw new Error('Mining is bounded to 10,000 attempts / 5 seconds per run.');
  const start = performance.now();
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    aborted(signal); if (performance.now() - start >= maxMillis) return { found: false, attempts: attempt - 1 };
    const entropy = cryptoApi().getRandomValues(new Uint8Array(16));
    const mnemonic = await mnemonicFromEntropy(entropy); entropy.fill(0); aborted(signal);
    const lines = poemFor(mnemonic, grammar);
    if (lines) return { found: true, mnemonic, lines, attempts: attempt };
    if (attempt % 32 === 0) { onProgress(attempt); await new Promise((resolve) => setTimeout(resolve, 0)); }
  }
  return { found: false, attempts: maxAttempts };
}
export async function validateRecords(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || payload.schema !== 1 || Object.keys(payload).some((key) => !['schema', 'records'].includes(key)) || !Array.isArray(payload.records) || payload.records.length > MAX_RECORDS) throw new Error('Expected a schema-1 wallet payload with at most 20 records.');
  const records = [], seen = new Set();
  for (const row of payload.records) {
    if (!row || typeof row !== 'object' || Array.isArray(row) || Object.keys(row).some((key) => key !== 'mnemonic')) throw new Error('Invalid wallet record fields.');
    const mnemonic = await validateMnemonic(row.mnemonic);
    if (seen.has(mnemonic)) throw new Error('Duplicate mnemonic in import.'); seen.add(mnemonic);
    records.push({ mnemonic });
  }
  return { schema: 1, records };
}
async function keyFor(password, salt, iterations) {
  const api = cryptoApi(), encoded = new TextEncoder().encode(password);
  const material = await api.subtle.importKey('raw', encoded, 'PBKDF2', false, ['deriveKey']); encoded.fill(0);
  return api.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptVault(payload, password) {
  passwordCheck(password, true);
  const clean = await validateRecords(payload), api = cryptoApi(), salt = api.getRandomValues(new Uint8Array(16)), iv = api.getRandomValues(new Uint8Array(12));
  const key = await keyFor(password, salt, ITERATIONS), plaintext = new TextEncoder().encode(JSON.stringify(clean, null, 2));
  try {
    const encrypted = new Uint8Array(await api.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext));
    const packet = new Uint8Array(29 + encrypted.length); packet[0] = 1; packet.set(salt, 1); packet.set(iv, 17); packet.set(encrypted, 29);
    return VAULT_MAGIC + base64(packet);
  } finally { plaintext.fill(0); }
}
function legacyPayload(plaintext) {
  let value;
  try { value = JSON.parse(plaintext); } catch {
    // Earlier TXT exports were encrypted free text rather than JSON arrays.
    if (!/^=== (?:ZEN WALLET SECURE AES-256 BACKUP|ENCRYPTED BIP-39 HAIKU WALLETS) ===\r?\n/u.test(plaintext)) throw new Error('Unsupported legacy backup payload.');
    const seedLines = plaintext.split(/\r?\n/u).filter((line) => /^(?:Seed Mnemonic|Seed):/u.test(line));
    if (!seedLines.length || seedLines.length > MAX_RECORDS || seedLines.some((line) => !/^(?:Seed Mnemonic|Seed): [a-z]+(?: [a-z]+){11}$/u.test(line))) throw new Error('Invalid legacy seed records.');
    return { schema: 1, records: seedLines.map((line) => ({ mnemonic: line.slice(line.indexOf(':') + 2) })) };
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_RECORDS) throw new Error('Too many legacy records.');
    return { schema: 1, records: value.map((row) => {
      if (!row || typeof row !== 'object' || Array.isArray(row) || Object.keys(row).some((key) => !['seed', 'haiku', 'date', 'timestamp'].includes(key))) throw new Error('Invalid legacy record fields.');
      return { mnemonic: row.seed };
    }) };
  }
  return value;
}
export async function decryptVault(value, password) {
  passwordCheck(password);
  if (typeof value !== 'string' || new TextEncoder().encode(value).length > MAX_FILE_BYTES) throw new Error('Vault imports are limited to 64 KiB.');
  const input = value.trim(); let salt, iv, ciphertext, iterations = ITERATIONS, legacy = false;
  if (input.startsWith(VAULT_MAGIC)) {
    const packet = unbase64(input.slice(VAULT_MAGIC.length));
    if (packet.length < 45 || packet[0] !== 1) throw new Error('Invalid haiku-vault-v1 envelope.');
    salt = packet.slice(1, 17); iv = packet.slice(17, 29); ciphertext = packet.slice(29);
  } else {
    const row = JSON.parse(input), fields = Object.keys(row ?? {}).sort().join(','); legacy = true;
    if (fields === 'c,i,s') { salt = unbase64(row.s, 16); iv = unbase64(row.i, 12); ciphertext = unbase64(row.c); iterations = 100000; }
    else if (fields === 'cipher,ciphertext,iv,salt' && row.cipher === 'AES-256-GCM') { salt = unbase64(row.salt, 16); iv = unbase64(row.iv, 12); ciphertext = unbase64(row.ciphertext); iterations = 125000; }
    else throw new Error('Unsupported vault format. No cookie is read or changed.');
  }
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) throw new Error('Invalid vault salt, IV or ciphertext size.');
  const key = await keyFor(password, salt, iterations); let plaintext;
  try { plaintext = new Uint8Array(await cryptoApi().subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext)); }
  catch { throw new Error('Wrong passphrase or damaged vault. Existing session records are unchanged.'); }
  try {
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(plaintext);
    return await validateRecords(legacy ? legacyPayload(decoded) : JSON.parse(decoded));
  } finally { plaintext.fill(0); }
}
