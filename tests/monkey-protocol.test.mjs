import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { traitsFromHash, traitsForAddress, addressPublicHex, categoryProbability, accessoryFromHex, itemProbability, filterProbability } from '../src/lib/monkey/protocol.ts';
import { ACCESSORIES, identifyAccessories } from '../src/lib/monkey/accessories.ts';
import { UPSTREAM_FILES } from '../src/lib/monkey/upstream-accessories.ts';
const fixture = JSON.parse(readFileSync(new URL('./fixtures/haiku-workbench/monkey-traits.json', import.meta.url)));
const accounts = JSON.parse(readFileSync(new URL('./fixtures/haiku-workbench/banano-vectors.json', import.meta.url))).vectors;
test('selector matches all 130 independent Python translations, including color cursor consumption and 0xfff fallback', () => {
  assert.equal(fixture.vectors.length, 130);
  for (const { hash, files } of fixture.vectors) assert.deepEqual(traitsFromHash(hash), files, hash);
  for (const category of Object.keys(UPSTREAM_FILES)) assert.equal(accessoryFromHex(category, 'fff'), UPSTREAM_FILES[category][0]);
});
test('all 68 metadata items are identified and every exact 12-bit interval agrees with its probability', () => {
  assert.equal(ACCESSORIES.length, 68);
  for (const [category, files] of Object.entries(UPSTREAM_FILES)) {
    assert.equal(identifyAccessories(files).length, files.length);
    const counts = new Map(files.map(name => [name, 0]));
    for (let i = 0; i < 4096; i++) { const picked = accessoryFromHex(category, i.toString(16).padStart(3, '0')); counts.set(picked, counts.get(picked) + 1); }
    for (const a of ACCESSORIES.filter(a => a.category === category)) { const name = files.find(name => name.includes(a.match)); assert.ok(name); assert.equal(itemProbability(category, a.match), categoryProbability(category) * counts.get(name) / 4096); }
  }
});
test('uses lowercase PUBLIC key plus configured source seed, not a hash of the address or private wallet seed', () => {
  for (const account of accounts) {
    assert.equal(addressPublicHex(account.address), account.publicKey.toLowerCase());
    const hash = createHash('sha256').update(account.publicKey.toLowerCase() + '1234567890').digest('hex');
    assert.deepEqual(traitsForAddress(account.address), traitsFromHash(hash));
    assert.throws(() => traitsForAddress(account.address.slice(0, -1) + (account.address.endsWith('1') ? '3' : '1')));
  }
  for (const value of ['', 'ban_test_address', null]) assert.throws(() => traitsForAddress(value));
  assert.throws(() => traitsFromHash('f'.repeat(63)));
  assert.throws(() => traitsForAddress(accounts[0].address, 'x'.repeat(257)));
});
test('same-category alternatives are mutually exclusive, so impossible All filters refuse rather than claim rarity', () => {
  const hats = ACCESSORIES.filter(a => a.category === 'hat').slice(0, 2);
  assert.equal(filterProbability(hats, 'all'), 0);
  assert.ok(Math.abs(filterProbability(hats, 'any') - hats.reduce((p, a) => p + itemProbability(a.category, a.match), 0)) < 1e-15);
  assert.equal(filterProbability([], 'any'), 0);
});
