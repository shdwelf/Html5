#!/usr/bin/env node
/** Optional independent protocol check. No SDK is installed or shipped at runtime.
 * node tools/check-banano-reference.mjs --fetch
 * Downloads ONLY these pinned public files through gh into ignored .cache, verifies
 * all hashes before executing them, then cross-checks the committed synthetic fixtures.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deriveBanano, addressFromPublicKey, publicKeyFromAddress } from '../apps/haiku-workbench/banano-core.mjs';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), target = join(ROOT, '.cache/app-backlog/banano-upstream-reference');
const fixture = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/haiku-workbench/banano-vectors.json')));
const repository = 'BananoCoin/bananojs', commit = '2a41620da92c2c4e80e206a593f62e06dfac5bef';
const hashes = {
  'app/scripts/banano-util.js': '8130bf30a46deb862a8dbac161b0e5dd2a219c263ee5950b39f303d019511e8a',
  'libraries/tweetnacl/nacl.js': 'a1cbeeb78ee2ecd2f3ab9a3e2c71d8c0160e8aa4df46e8cf5010b2668d823fe4',
  'libraries/blake2b/blake2b.js': 'c6f6e245cde1141df56107288e0858e8ccbf9622ab003e16d4be170a64dc1cbf',
  'libraries/blake2b/blake2b-util.js': '2257a25ed78cf0b9c7e1b0cf3131a0ad7b8b89c2314023a7df665bc17990ff43',
  'test/unit/banano-test.json': '05badc92251fe3b91030fdbc4136daebfe3783b1c1baba313c0debcf06cec412',
};
const fetch = process.argv.slice(2).includes('--fetch');
if (process.argv.slice(2).some((arg) => arg !== '--fetch')) throw new Error('Only --fetch is supported.');
assert.equal(fixture.upstream.commit, commit);
for (const [name, digest] of Object.entries(hashes)) {
  const path = join(target, name);
  if (!existsSync(path)) {
    if (!fetch) throw new Error('Pinned reference not cached. Run node tools/check-banano-reference.mjs --fetch (GitHub read access).');
    const response = JSON.parse(execFileSync('gh', ['api', `repos/${repository}/contents/${name}?ref=${commit}`], { encoding: 'utf8', maxBuffer: 2 * 1024 * 1024 }));
    const bytes = Buffer.from(response.content, 'base64'); assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, 'Downloaded reference hash: ' + name);
    mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, bytes);
  }
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), digest, 'Cached reference hash: ' + name);
}
writeFileSync(join(target, 'package.json'), '{"type":"commonjs"}\n');
const require = createRequire(import.meta.url), reference = require(join(target, 'app/scripts/banano-util.js'));
for (const vector of fixture.vectors) {
  const privateKey = reference.getPrivateKey(vector.seed, vector.index), publicKey = await reference.getPublicKey(privateKey), address = reference.getAccount(publicKey, 'ban_');
  assert.deepEqual({ seed: vector.seed, index: vector.index, privateKey, publicKey, address }, vector, 'Independent upstream case at index ' + vector.index);
  const { seed, ...expected } = vector; assert.deepEqual(deriveBanano(seed, vector.index), expected); assert.equal(publicKeyFromAddress(address), publicKey);
}
const published = JSON.parse(readFileSync(join(target, 'test/unit/banano-test.json')));
assert.equal(published.accountPublicKey, fixture.published.publicKey);
assert.equal(published.bananoAccount, fixture.published.address);
assert.equal(addressFromPublicKey(published.accountPublicKey), published.bananoAccount);
assert.equal(reference.getAccount(await reference.getPublicKey(reference.getPrivateKey('0'.repeat(64), 0)), 'ban_'), fixture.published.seed0Address);
console.log('PASS: six derivations/roundtrips + two published address fixtures; independent pinned Banano upstream, not noble self-comparison. No signing/custody/CMVP assurance.');
