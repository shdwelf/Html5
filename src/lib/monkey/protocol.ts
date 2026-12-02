/* Appditto MIT code adapted from the pinned Go sources; see UPSTREAM-LICENSE.txt.
 * Reproduces source-default selection, including byte thresholds, filename order,
 * truncated 12-bit intervals, 0xfff fallback and variable color-byte consumption.
 * The live service can configure a DIFFERENT MONKEY_SEED or vanity override.
 * This does not certify live-service parity or grant artwork redistribution. */
import { sha256 } from '@noble/hashes/sha2.js';
import { blake2b } from '@noble/hashes/blake2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { UPSTREAM_FILES } from './upstream-accessories.ts';
import type { Category } from './accessories.ts';
export const SOURCE_DEFAULT_SERVICE_SEED = '1234567890';
const ALPHABET = '13456789abcdefghijkmnopqrstuwxyz';
export const CATEGORY_SEQUENCE: Category[] = ['glasses', 'hat', 'misc', 'shirt_and_pants', 'shoes', 'tail', 'mouth'];
const CHANCES: Record<Category, number> = { glasses: .25, hat: .35, misc: .3, shirt_and_pants: .25, shoes: .22, tail: .2, mouth: 1 };
const weight = (name: string) => Number(name.match(/\[w-([\d.]+)\]/u)?.[1]);
const pools = Object.fromEntries(CATEGORY_SEQUENCE.map(category => {
  const files: readonly string[] = UPSTREAM_FILES[category];
  const total = files.reduce((n, file) => n + weight(file), 0);
  let start = 0;
  return [category, files.map((file, index) => {
    const span = Math.max(1, Math.trunc(weight(file) / total * 4095));
    const end = index === files.length - 1 ? 4095 : start + span;
    const item = { file, start, end, slots: end - start + (index === 0 ? 1 : 0) };
    start += span;
    return item;
  })];
})) as Record<Category, { file: string; start: number; end: number; slots: number }[]>;
export function categoryProbability(category: Category): number {
  return category === 'mouth' ? 1 : (Math.trunc(255 * CHANCES[category]) + 1) / 256;
}
export function itemProbability(category: Category, match: string): number {
  const item = pools[category].find(item => item.file.toLowerCase().includes(match.toLowerCase()));
  if (!item) throw new Error('Unknown upstream accessory metadata: ' + match);
  return categoryProbability(category) * item.slots / 4096;
}
export function accessoryFromHex(category: Category, hex: string): string {
  if (!/^[a-f\d]{3}$/iu.test(hex)) throw new Error('Accessory selection needs exactly three hex characters.');
  const target = parseInt(hex, 16), pool = pools[category];
  return (pool.find(item => target >= item.start && target < item.end) ?? pool[0]).file;
}
export function traitsFromHash(value: string): string[] {
  if (!/^[a-f\d]{64}$/iu.test(value)) throw new Error('Trait hash must be 64 hex characters.');
  const hash = value.toLowerCase() + value[4] + value[2] + value[0] + value[19] + value[23];
  let cursor = 12;
  const present = CATEGORY_SEQUENCE.slice(0, -1).map(category => {
    const yes = parseInt(hash.slice(cursor, cursor + 2), 16) <= Math.trunc(255 * CHANCES[category]);
    cursor += 2; return yes;
  });
  const result: string[] = [];
  for (const [index, category] of CATEGORY_SEQUENCE.entries()) {
    if (category !== 'mouth' && !present[index]) continue;
    const file = accessoryFromHex(category, hash.slice(cursor, cursor + 3));
    result.push(file);
    if (file.includes('[colorable-random]')) cursor += 6;
    cursor += 3;
  }
  return result;
}
/** Decode and checksum-verify a PUBLIC address. No key/seed generation here. */
export function addressPublicHex(address: string): string {
  if (!/^ban_[13][13456789abcdefghijkmnopqrstuwxyz]{59}$/u.test(address)) throw new Error('Malformed Banano address.');
  let n = 0n;
  for (const c of address.slice(4, 56)) n = (n << 5n) | BigInt(ALPHABET.indexOf(c));
  const key = Uint8Array.from(n.toString(16).padStart(64, '0').match(/../gu)!, b => parseInt(b, 16));
  let check = 0n;
  for (const byte of blake2b(key, { dkLen: 5 }).reverse()) check = (check << 8n) | BigInt(byte);
  let suffix = '';
  for (let i = 0; i < 8; i++) { suffix = ALPHABET[Number(check & 31n)] + suffix; check >>= 5n; }
  if (suffix !== address.slice(56)) throw new Error('Banano address checksum mismatch.');
  return bytesToHex(key);
}
export function traitsForAddress(address: string, serviceSeed = SOURCE_DEFAULT_SERVICE_SEED): string[] {
  if (typeof serviceSeed !== 'string' || serviceSeed.length > 256) throw new Error('Service seed is limited to 256 characters.');
  const hex = bytesToHex(sha256(new TextEncoder().encode(addressPublicHex(address) + serviceSeed)));
  return traitsFromHash(hex);
}
/** Mutually exclusive alternatives within a category, independent hash slices across categories. */
export function filterProbability(items: { category: Category; match: string }[], mode: 'any' | 'all'): number {
  if (!items.length) return 0;
  const groups = new Map<Category, number>();
  for (const item of items) groups.set(item.category, (groups.get(item.category) ?? 0) + itemProbability(item.category, item.match));
  if (mode === 'all') return groups.size !== items.length ? 0 : [...groups.values()].reduce((n, p) => n * p, 1);
  return 1 - [...groups.values()].reduce((n, p) => n * (1 - p), 1);
}
