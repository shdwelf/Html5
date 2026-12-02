import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { deduplicateNetworkIcons } from '../scripts/lib/html5-network-icons.mjs';
import { buildCatalog } from '../scripts/build-html5-offline-launcher-assets.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
test('Android icon instrumentation keeps the exact staged network inventory and the new SDR app origin', () => {
  // Fast source contract only. The unchanged mandatory emulator lane must
  // compile and execute the actual test; this is not an Android test pass.
  const source = readFileSync(join(ROOT, 'apps/html5-offline-launcher/app/src/androidTest/java/org/arena/html5launcher/NetworkIconSmokeTest.java'), 'utf8');
  const expectation = source.match(/assertEquals\((\d+), apps\.length\(\)\);/u);
  assert.ok(expectation, 'do not remove the exact inventory assertion');
  assert.equal(Number(expectation[1]), 110);
  assert.equal(Number(expectation[1]), buildCatalog('network').length);
  assert.match(source, /assertEquals\("app-sdr-workbench\.invalid", sdrHost\)/u);
  assert.match(source, /sdrPage\.getStatusCode\(\)/u);
  assert.match(source, /sdrPage\.getMimeType\(\)/u);
  assert.match(source, /contains\("Signal Lab"\)/u);
});
test('only identical large top-level network PNG icons are aliased, preserving every logical byte', () => {
  const root = mkdtempSync(join(tmpdir(), 'network-icon-alias-'));
  try {
    mkdirSync(join(root, 'launcher'));
    const large = Buffer.alloc(70000, 0x5a), other = Buffer.alloc(70000, 0x6b), small = Buffer.from('small icon');
    const sources = {
      'apps/Georgia-subsurface/icon.png': large, 'apps/alabama-subsurface/icon.png': large,
      'apps/beta/icon.png': other, 'apps/gamma/icon.png': small, 'apps/delta/icon.png': small,
      'apps/beta/index.html': large, 'apps/gamma/index.html': large,
      'apps/beta/vendor/icon.png': large, 'apps/gamma/vendor/icon.png': large,
      'apps/beta/LICENSE.txt': large, 'apps/gamma/LICENSE.txt': large,
    };
    for (const [path, bytes] of Object.entries(sources)) {
      mkdirSync(join(root, path, '..'), { recursive: true }); writeFileSync(join(root, path), bytes);
    }
    assert.deepEqual(deduplicateNetworkIcons(root), { aliases: 1, savedBytes: large.length });
    const manifest = JSON.parse(readFileSync(join(root, 'launcher/icon-aliases.json')));
    assert.deepEqual(manifest, { schema: 1, aliases: { 'apps/alabama-subsurface/icon.png': 'apps/Georgia-subsurface/icon.png' } });
    assert.equal(existsSync(join(root, 'apps/alabama-subsurface/icon.png')), false);
    for (const [logical, bytes] of Object.entries(sources)) {
      assert.deepEqual(readFileSync(join(root, manifest.aliases[logical] ?? logical)), bytes, logical);
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('network icon checker refuses lost, modified, extra, chained or noncanonical aliases', () => {
  const result = spawnSync('python3', ['tests/html5-network-icons.py'], { cwd: ROOT, encoding: 'utf8', timeout: 30000 });
  assert.equal(result.status, 0, result.stderr + result.stdout);
});

test('actual Java icon resolver is limited to same-byte icon storage paths in reviewed app roots', t => {
  const javac = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin/javac') : 'javac';
  const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin/java') : 'java';
  const available = spawnSync(javac, ['-version'], { encoding: 'utf8' });
  if (available.error?.code === 'ENOENT') {
    if (process.env.CI) assert.fail('CI must execute the Java resolver controls with its configured JDK');
    return t.skip('direct local invocation without JDK; required in Android CI');
  }
  const dir = mkdtempSync(join(tmpdir(), 'network-icon-java-'));
  try {
    const compile = spawnSync(javac, ['--release', '17', '-d', dir,
      'apps/html5-offline-launcher/app/src/main/java/org/arena/html5launcher/PackagedIconAliases.java',
      'tests/fixtures/PackagedIconAliasesTest.java'], { cwd: ROOT, encoding: 'utf8', timeout: 30000 });
    assert.equal(compile.status, 0, compile.stderr);
    const run = spawnSync(java, ['-cp', dir, 'org.arena.html5launcher.PackagedIconAliasesTest'], { encoding: 'utf8', timeout: 15000 });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /icon resolver controls passed/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
