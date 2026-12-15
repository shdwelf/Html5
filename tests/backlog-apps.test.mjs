import assert from 'node:assert/strict';
import { createHash, createDecipheriv, pbkdf2Sync, randomBytes, webcrypto } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { entropyToMnemonic as independentMnemonic, validateMnemonic as independentValidate } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { unzipSync } from '../vendor/fflate/index.mjs';
import { CYBERVAULT_COMPANIONS, createCybervaultCompanionFiles, isGeneratedCybervaultOutput } from '../scripts/lib/cybervault-companions.mjs';
import { RESTORED_APPS, LEGACY_WALLET_ALIASES, buildBacklogApps, createBacklogBuild, restoreCybervault } from '../scripts/build-backlog-apps.mjs';
import { buildCatalog, REVIEWED_PUBLIC_APP_SLUGS, verifyReviewedPublicApps } from '../scripts/build-html5-offline-launcher-assets.mjs';
import { auditAppSources } from '../scripts/audit-app-source-inventory.mjs';
import { DEMO, LIMITS, address, parseIPv4, parseIPv6, parseTopology, sameSubnet, subnet, validateTopology } from '../apps/network-topology/core.mjs';
import { ITERATIONS, MAX_FILE_BYTES, VAULT_MAGIC, decryptVault, encryptVault, mineHaiku, mnemonicFromEntropy, poemFor, validateMnemonic, validateRecords } from '../apps/poetic-wallet/core.mjs';
const read = (path) => readFileSync(new URL('../' + path, import.meta.url));
const sha = (value) => createHash('sha256').update(value).digest('hex');
const vector = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const payload = { schema: 1, records: [{ mnemonic: vector }] };
const passphrase = 'synthetic public test passphrase';
const clone = (value) => structuredClone(value);

test('Cybervault preparation includes its generated companion receipt', () => {
  assert.equal(isGeneratedCybervaultOutput('public/apps/cybervault/companions.json'), true);
  assert.equal(isGeneratedCybervaultOutput('public/apps/cybervault/provenance.json'), true);
  assert.equal(isGeneratedCybervaultOutput('public/apps/cybervault/companions/cyberchef/index.html'), true);
  assert.equal(isGeneratedCybervaultOutput('cybervault.xdc'), true);
  assert.equal(isGeneratedCybervaultOutput('public/apps/cybervault/README.md'), false);
});

test('four unique restorations have immutable original receipts and deterministic complete archives', () => {
  assert.equal(RESTORED_APPS.length, 4);
  const first = createBacklogBuild(), second = createBacklogBuild();
  assert.deepEqual([...first], [...second]); assert.equal(buildBacklogApps({ check: true }).apps, 4);
  for (const app of RESTORED_APPS) {
    assert.equal(sha(read(app.source)), app.sha256, 'never rewrite the user-supplied imported source');
    const zip = unzipSync(read(`${app.slug}.xdc`));
    assert.ok(zip['index.html'] && zip['manifest.toml'] && zip['provenance.json'] && zip['README.md']);
    for (const [name, bytes] of Object.entries(zip)) assert.deepEqual(Buffer.from(bytes), read(`public/apps/${app.slug}/${name}`));
    const receipt = JSON.parse(Buffer.from(zip['provenance.json']).toString()); assert.equal(receipt.sourceSha256, app.sha256);
    for (const [name, info] of Object.entries(receipt.outputs)) { assert.equal(zip[name].length, info.bytes); assert.equal(sha(zip[name]), info.sha256); }
  }
});
test('old branded URLs are explicit unlisted aliases; legacy XDCs are complete portable copies, not broken redirects', () => {
  assert.equal(LEGACY_WALLET_ALIASES.length, 3);
  const canonical = unzipSync(read('haiku-workbench.xdc'));
  for (const alias of LEGACY_WALLET_ALIASES) {
    assert.equal(sha(read(alias.source)), alias.sha256);
    assert.equal(buildCatalog().some((app) => app.slug === alias.slug), false);
    const receipt = JSON.parse(read(`public/apps/${alias.slug}/provenance.json`));
    assert.equal(receipt.disposition, 'compatibility-alias-not-unique-app'); assert.equal(receipt.canonicalSlug, 'haiku-workbench');
    const zip = unzipSync(read(`${alias.slug}.xdc`)); for (const [name, bytes] of Object.entries(canonical)) assert.deepEqual(zip[name], bytes);
    assert.ok(zip['LEGACY-ALIAS.txt']);
  }
});
test('archives and output receipts do not depend on the builder timezone', () => {
  for (const TZ of ['Pacific/Auckland', 'America/Los_Angeles']) assert.match(execFileSync(process.execPath, ['scripts/build-backlog-apps.mjs', '--check'], { encoding: 'utf8', env: { ...process.env, TZ } }), /"apps":4/u);
});
test('public packaging verifies exact approved identities, not merely another app-count constant', () => {
  const catalog = buildCatalog(), network = buildCatalog('network');
  assert.equal(catalog.length, 106); assert.equal(network.length, 110);
  const publicSlugs = new Set(catalog.map((app) => app.slug));
  assert.deepEqual(network.filter((app) => !publicSlugs.has(app.slug)).map((app) => app.slug).sort(), ['ads-b-radar-scope', 'godseye', 'news-globe', 'sdr-workbench']);
  assert.deepEqual(catalog.map((app) => app.slug).sort(), [...REVIEWED_PUBLIC_APP_SLUGS].sort());
  assert.throws(() => verifyReviewedPublicApps(catalog.slice(1)), /identities/u);
  assert.throws(() => verifyReviewedPublicApps([{ slug: 'unreviewed-same-count-substitution' }, ...catalog.slice(1)]), /identities/u);
  assert.throws(() => verifyReviewedPublicApps([catalog[1], ...catalog.slice(1)]), /identities/u);
  for (const app of RESTORED_APPS) for (const profile of ['public', 'network']) assert.equal(buildCatalog(profile).find((row) => row.slug === app.slug)?.hasRemoteResources, false);
  assert.deepEqual(buildCatalog('private').map((app) => app.slug).sort(), ['helios-observatory', 'prime-viewer']);
});
test('source inventory includes the exact root suite and distinguishes aliases/duplicates from restored apps', () => {
  const report = auditAppSources();
  for (const app of RESTORED_APPS) assert.equal(report.entries.find((entry) => entry.source === app.source)?.disposition, 'bundled-reviewed-replacement');
  assert.equal(report.entries.find((entry) => entry.source === 'apps/dna_dashboard.html')?.disposition, 'private-review-required');
  assert.equal(report.entries.find((entry) => entry.source === 'apps/bip39-standalone.html')?.disposition, 'security-review-required');
  assert.ok(report.counts['unbuilt-placeholder'] > 0); assert.ok(report.counts['dependency-review-required'] > 0);
});
test('IPv4 arithmetic covers /0 and the /31 and /32 boundary conventions without overflow', () => {
  assert.equal(parseIPv4('255.255.255.255'), 4294967295n);
  const all = subnet('203.0.113.40/0'); assert.equal(all.network, '0.0.0.0'); assert.equal(all.last, '255.255.255.255'); assert.equal(all.addresses, '4294967296'); assert.equal(all.mask, '0.0.0.0');
  const pair = subnet('192.0.2.3/31'); assert.equal(pair.network, '192.0.2.2'); assert.equal(pair.usable, '2'); assert.equal(pair.broadcast, null);
  const host = subnet('192.0.2.3/32'); assert.equal(host.firstHost, '192.0.2.3'); assert.equal(host.lastHost, '192.0.2.3'); assert.equal(host.usable, '1');
  assert.equal(sameSubnet('192.0.2.23/24', '192.0.2.1'), true); assert.equal(sameSubnet('192.0.2.23/24', '192.0.3.1'), false);
});
test('IPv6 compression, embedded IPv4 and huge exact prefixes have no IPv4 broadcast fiction', () => {
  assert.equal(address('2001:0DB8:0000:0000:0001:0000:0000:0001').canonical, '2001:db8::1:0:0:1');
  assert.equal(address('::ffff:192.0.2.1').canonical, '::ffff:c000:201'); assert.equal(parseIPv6('::'), 0n);
  assert.equal(subnet('2001:db8::1/64').addresses, '18446744073709551616'); assert.equal(subnet('::/0').addresses, (1n << 128n).toString());
  assert.equal(subnet('2001:db8::1/128').usable, '1'); assert.equal(subnet('::/0').broadcast, null);
  assert.equal(sameSubnet('2001:db8::1/64', '2001:db8::2'), true); assert.equal(sameSubnet('2001:db8::1/64', '2001:db9::2'), false); assert.equal(sameSubnet('::/0', '192.0.2.1'), false);
});
test('noncanonical and malformed IPs, prefixes and injection text fail closed', () => {
  for (const input of ['192.168.001.1', '1.2.3', '256.1.1.1', '-1.0.0.1', '1e2.0.0.1', '0x7f.0.0.1', ' 192.0.2.1', '<img>']) assert.throws(() => parseIPv4(input));
  for (const input of ['2001::db8::1', ':::1', ':1', '1:2:3:4:5:6:7', '1:2:3:4:5:6:7:8:9', 'fe80::1%eth0', '2001:gggg::1', '[::1]']) assert.throws(() => parseIPv6(input));
  for (const input of ['192.0.2.1', '192.0.2.1/33', '::1/129', '192.0.2.1/-1', '::1/064', '::1/64/4']) assert.throws(() => subnet(input));
});
test('topology validation is canonical and bounded, preserving declared evidence instead of inventing edges', () => {
  assert.deepEqual(parseTopology(JSON.stringify(DEMO)), validateTopology(DEMO));
  const value = validateTopology(DEMO); assert.equal(value.synthetic, true); assert.equal(value.observedAt, null);
  for (const mutate of [
    (x) => { x.extra = 'unexpected'; }, (x) => { x.hosts.push(clone(x.hosts[0])); },
    (x) => { x.edges[0].to = '192.0.2.99'; }, (x) => { x.edges[0].to = x.edges[0].from; },
    (x) => { x.edges[0].kind = 'verified-physical-link'; }, (x) => { x.hosts[0].ports[0].state = 'definitely-open-from-fetch'; },
    (x) => { x.hosts[0].ports[0].port = 65536; }, (x) => { x.hosts[0].ports.push(clone(x.hosts[0].ports[0])); },
    (x) => { x.observedAt = '2026-02-30T12:00:00Z'; }, (x) => { x.hosts = Array(257).fill(x.hosts[0]); },
  ]) { const bad = clone(DEMO); mutate(bad); assert.throws(() => validateTopology(bad)); }
  const duplicateV6 = { schema: 1, source: 'test', hosts: [{ address: '::1', ports: [] }, { address: '0:0:0:0:0:0:0:1', ports: [] }], edges: [] }; assert.throws(() => validateTopology(duplicateV6), /Duplicate/u);
  assert.throws(() => parseTopology(' '.repeat(LIMITS.bytes + 1)), /2 MiB/u);
});
test('Nmap XML import is read-only, strips script/credential-like fields and never infers physical links', () => {
  const dom = new JSDOM('');
  try {
    const xml = '<nmaprun args="DO NOT RETAIN"><host><status state="up"/><address addr="192.0.2.9" addrtype="ipv4"/><address addr="00:11:22:33:44:55" addrtype="mac"/><hostnames><hostname name="&lt;img src=x onerror=alert(1)&gt;"/></hostnames><ports><port protocol="tcp" portid="443"><state state="open"/><service name="https"/><script id="credentials" output="DO NOT RETAIN"/></port></ports></host><runstats><finished time="0"/></runstats></nmaprun>';
    const imported = parseTopology(xml, dom.window.DOMParser); assert.equal(imported.hosts.length, 1); assert.equal(imported.edges.length, 0); assert.equal(imported.observedAt, '1970-01-01T00:00:00.000Z');
    assert.equal(imported.hosts[0].label, '<img src=x onerror=alert(1)>'); assert.doesNotMatch(JSON.stringify(imported), /DO NOT RETAIN|00:11|credentials/u);
    for (const bad of ['<!DOCTYPE nmaprun [<!ENTITY x SYSTEM "file:///etc/passwd">]><nmaprun/>', '<nmaprun><host>', '<other/>']) assert.throws(() => parseTopology(bad, dom.window.DOMParser));
  } finally { dom.window.close(); }
});
test('mnemonic generation matches independent @scure BIP-39 vectors and uses only the standard 12-word ladder', async () => {
  assert.equal(await mnemonicFromEntropy(new Uint8Array(16)), vector);
  for (const bytes of [new Uint8Array(16).fill(255), randomBytes(16), randomBytes(16)]) {
    const generated = await mnemonicFromEntropy(bytes); assert.equal(generated, independentMnemonic(bytes, wordlist)); assert.equal(independentValidate(generated, wordlist), true); assert.equal(await validateMnemonic(generated), generated);
  }
  await assert.rejects(mnemonicFromEntropy(new Uint8Array(8))); await assert.rejects(validateMnemonic(vector.replace(/about$/u, 'abandon')), /checksum/u);
  await assert.rejects(validateMnemonic('z '.repeat(12))); await assert.rejects(validateMnemonic(vector + ' abandon'));
});
test('poetic structure is a declared heuristic and mining has strict bounds and immediate cancellation', async () => {
  assert.equal(poemFor(vector), null);
  const abort = new AbortController(); abort.abort(); await assert.rejects(mineHaiku({ signal: abort.signal }), { name: 'AbortError' });
  await assert.rejects(mineHaiku({ maxAttempts: 10001 })); await assert.rejects(mineHaiku({ maxMillis: 5001 }));
  const result = await mineHaiku({ maxAttempts: 1 }); assert.ok(result.attempts <= 1); if (result.found) assert.equal(independentValidate(result.mnemonic, wordlist), true);
});
test('wallet records reject hostile metadata, unsupported lengths, duplicates and partial corrupt imports', async () => {
  assert.deepEqual(await validateRecords(payload), payload);
  for (const bad of [{ ...payload, html: '<script>' }, { schema: 1, records: [{ mnemonic: vector, html: '<img>' }] }, { schema: 1, records: Array(21).fill(payload.records[0]) }, { schema: 1, records: [payload.records[0], payload.records[0]] }, { schema: 1, records: [{ mnemonic: vector }, { mnemonic: 'wrong' }] }]) await assert.rejects(validateRecords(bad));
});
test('encrypted downloads use fresh salt/IV and are independently decoded with node:crypto, not just self-roundtripped', async () => {
  const first = await encryptVault(payload, passphrase), second = await encryptVault(payload, passphrase); assert.notEqual(first, second); assert.ok(first.startsWith(VAULT_MAGIC)); assert.doesNotMatch(first, /abandon|passphrase/u);
  const packet = Buffer.from(first.slice(VAULT_MAGIC.length), 'base64'), key = pbkdf2Sync(passphrase, packet.subarray(1, 17), ITERATIONS, 32, 'sha256');
  const decoder = createDecipheriv('aes-256-gcm', key, packet.subarray(17, 29)); decoder.setAuthTag(packet.subarray(-16));
  const raw = Buffer.concat([decoder.update(packet.subarray(29, -16)), decoder.final()]); assert.deepEqual(JSON.parse(raw), payload);
  assert.deepEqual(await decryptVault(first, passphrase), payload);
});
test('wrong passwords, tampered/oversized/versioned envelopes and blank/default export passwords fail closed', async () => {
  const value = await encryptVault(payload, passphrase); await assert.rejects(decryptVault(value, 'incorrect password'), /Wrong passphrase/u);
  const packet = Buffer.from(value.slice(VAULT_MAGIC.length), 'base64'); packet[packet.length - 1] ^= 1; await assert.rejects(decryptVault(VAULT_MAGIC + packet.toString('base64'), passphrase));
  packet[0] = 9; await assert.rejects(decryptVault(VAULT_MAGIC + packet.toString('base64'), passphrase), /envelope/u);
  for (const input of ['', ' ', 'short']) await assert.rejects(encryptVault(payload, input));
  for (const input of [' '.repeat(MAX_FILE_BYTES + 1), VAULT_MAGIC + '!!!!', JSON.stringify({ iterations: 1, salt: '', iv: '', ciphertext: '' })]) await assert.rejects(decryptVault(input, passphrase));
});
async function legacyEnvelope(mode, value) {
  const salt = new Uint8Array(16).fill(7), iv = new Uint8Array(12).fill(9);
  const key = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const aes = await webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt, hash: 'SHA-256', iterations: mode === 'haikuie' ? 100000 : 125000 }, key, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const data = Buffer.from(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(value)));
  return JSON.stringify(mode === 'haikuie' ? { s: Buffer.from(salt).toString('base64'), i: Buffer.from(iv).toString('base64'), c: data.toString('base64') } : { cipher: 'AES-256-GCM', salt: Buffer.from(salt).toString('base64'), iv: Buffer.from(iv).toString('base64'), ciphertext: data.toString('base64') });
}
test('two fixed legacy Zen/Haikuie envelopes migrate only authenticated, checksum-validated records', async () => {
  for (const mode of ['zen', 'haikuie']) {
    const value = await legacyEnvelope(mode, JSON.stringify([{ seed: vector, haiku: '<img src=x onerror=alert(1)>', timestamp: 'untrusted metadata' }])); assert.deepEqual(await decryptVault(value, passphrase), payload);
    await assert.rejects(decryptVault(value, 'wrong password'));
  }
  const text = `=== ZEN WALLET SECURE AES-256 BACKUP ===\n\nSeed Mnemonic: ${vector}\n`; assert.deepEqual(await decryptVault(await legacyEnvelope('zen', text), passphrase), payload);
  await assert.rejects(decryptVault(await legacyEnvelope('haikuie', JSON.stringify([{ seed: vector.replace(/about$/u, 'abandon') }])), passphrase), /checksum/u);
});
test('new tools deny connections and never write/read secret cookies or browser storage', () => {
  for (const path of ['apps/network-topology/app.mjs', 'apps/network-topology/core.mjs', 'apps/poetic-wallet/app.mjs', 'apps/poetic-wallet/core.mjs']) assert.doesNotMatch(read(path).toString(), /\b(?:fetch|XMLHttpRequest|WebSocket|RTCPeerConnection|localStorage|sessionStorage|indexedDB)\b|document\.cookie|Math\.random/u);
  for (const app of RESTORED_APPS) assert.match(read(`public/apps/${app.slug}/index.html`).toString(), /connect-src 'none'/u);
});
test('Cybervault removes active fake auth/finance/network/AI components instead of merely disclaiming random results', () => {
  const html = read('public/apps/cybervault/index.html').toString(); assert.match(html, /enter-local-desktop/u); assert.match(html, /data-restoration-gate/u);
  assert.doesNotMatch(html, /Simulating YubiKey|Query Balance|cryptoMarket.*?price:g\.price\*|localStorage\.|document\.documentElement\.outerHTML/u);
  assert.match(html, /No node has been contacted and no balance is known/u); assert.match(html, /not authentication, encryption, a wallet/u);
  assert.match(html, /External URL importing is disabled/u); assert.doesNotMatch(html, /Add to Store from GitHub Action/u);
  assert.throws(() => restoreCybervault(read('apps/cybervault-1781736948866.html').toString().replace('Vpe=()=>', 'changedComponent=()=>')), /drift/u);
});

test('scoped CI requires the real browser and retains recipient, private-upload and complete-device gates', () => {
  const scoped = read('.github/workflows/backlog-app-restoration-review.yml').toString(), android = read('.github/workflows/html5-offline-launcher-build.yml').toString();
  for (const marker of ['npm ci --ignore-scripts', 'node scripts/build-backlog-apps.mjs --check', 'node tests/backlog-apps-browser.mjs', 'tests/backlog-apps.test.mjs', 'config/public-app-inventory.json']) assert.ok(scoped.includes(marker), marker);
  assert.equal((android.match(/- 'config\/public-app-inventory\.json'/gu) ?? []).length, 2);
  for (const marker of ['node scripts/validate-html5-recipient-inputs.mjs', 'report-html5-android-runner.py --require-complete', 'Upload encrypted APKs only', 'Verify private APK allowlist and reduced permissions', 'Verify network APK permission and app inventory']) assert.ok(android.includes(marker), marker);
  const artifact = scoped.split('name: Retain synthetic public-fixture diagnostics only')[1];
  assert.ok(artifact.includes('screenshots/*.png')); assert.ok(!artifact.includes('path: .cache/app-backlog/\n'));
  assert.match(read('tools/run-browser-tests.mjs').toString(), /tests\/backlog-apps-browser\.mjs/u);
});
test('public preview accepts preview hostnames but denies private/dot paths, POST and symlink escapes', async (t) => {
  const { createAppLibraryServer } = await import('../tools/serve-reviewed-apps.mjs');
  const { mkdtemp, mkdir, writeFile, symlink, rm } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const root = await mkdtemp(new URL('../.cache/preview-policy-', import.meta.url).pathname);
  await mkdir(join(root, 'public/apps'), { recursive: true }); await writeFile(join(root, 'public/apps/index.html'), '<h1>Fixture library</h1>'); await writeFile(join(root, 'outside.txt'), 'synthetic private boundary fixture'); await symlink(join(root, 'outside.txt'), join(root, 'public/escape.txt'));
  const server = createAppLibraryServer(join(root, 'public')); await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(async () => { await new Promise((done) => server.close(done)); await rm(root, { recursive: true, force: true }); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const page = await fetch(origin + '/apps/index.html', { headers: { Host: '4230-example.e2b.app' } }); assert.equal(page.status, 200); assert.match(await page.text(), /Fixture library/u);
  for (const path of ['/.git/config', '/apps/.env', '/%2e%2e/outside.txt', '/escape.txt', '/apps/no-index/']) { const response = await fetch(origin + path); assert.equal(response.status, 404); assert.doesNotMatch(await response.text(), /synthetic private boundary fixture/u); }
  assert.equal((await fetch(origin + '/apps/index.html', { method: 'POST' })).status, 405);
  const head = await fetch(origin + '/apps/index.html', { method: 'HEAD' }); assert.equal(head.status, 200); assert.equal(await head.text(), '');
});

test('restoration backlog distinguishes four unique apps, three aliases and unperformed device/security acceptance', async () => {
  const backlog = JSON.parse(read('docs/app-restoration-backlog.json'));
  assert.deepEqual(backlog.deliveredApps.map((row) => row.slug).sort(), RESTORED_APPS.map((row) => row.slug).sort());
  assert.equal(backlog.sourceAccounting.remainingTriage.reduce((sum, row) => sum + row.count, 0), backlog.sourceAccounting.pendingSourceArtifacts);
  assert.equal(backlog.sourceAccounting.countsAreUniqueApps, false);
  assert.equal(backlog.sourceAccounting.fullMixedPrivateInventoryPublished, false);
  assert.equal(backlog.catalogs.privateAllowlistChanged, false);
  assert.equal(backlog.validation.physicalDeviceForThisBatch, 'not-run');
  assert.equal(backlog.validation.walletSecurityAudit, 'not-performed');
  const { PUBLIC_CORPUS_EXCLUDED_ASSETS, PUBLIC_CORPUS_EXCLUDED_SOURCES } = await import('../tools/wikiinajar/public-corpus-policy.mjs');
  assert.ok(PUBLIC_CORPUS_EXCLUDED_ASSETS.includes('docs/app-restoration-backlog.json'));
  assert.ok(PUBLIC_CORPUS_EXCLUDED_SOURCES.includes('docs/app-restoration-backlog.md'));
});
test('Android keeps fresh restored runtime bytes and requires the new real picker case in both profiles', () => {
  const gradle = read('apps/html5-offline-launcher/app/build.gradle').toString();
  assert.ok(gradle.includes("inputs.file(new File(repoRoot, 'config/public-app-inventory.json'))"));
  const workflow = read('.github/workflows/html5-offline-launcher-build.yml').toString();
  const binding = workflow.split('name: Verify synthetic recovery harness is confined to test APKs')[1]?.split('name: Encrypt all four APK profiles')[0];
  assert.ok(binding.includes('if profile != "private" and profile != "volume2":'));
  for (const app of RESTORED_APPS) assert.ok(binding.includes(`"${app.slug}"`), app.slug + ' fresh APK byte binding');
  const smoke = read('apps/html5-offline-launcher/app/src/androidTest/java/org/arena/html5launcher/LocalFileExportSmokeTest.java').toString();
  for (const marker of ['restoredAppsUseRealSubnetMathAndNativeEncryptedFileRoundTrips', 'app-netscope.invalid', 'app-network-topology.invalid', 'app-cybervault.invalid', '"haiku-workbench", "cybervault"', 'WebViewTestInput.tapFramedElement(instrumentation, web, frames, "vault-file")', 'banano-research.bananovault', 'Authenticated and re-derived one account.', 'pickerTrusted', 'read-back verified', 'Authenticated and validated 1 records.']) assert.ok(smoke.includes(marker), marker);
  assert.equal((smoke.match(/@Test\b/gu) ?? []).length, 8);
  const runner = read('scripts/test-html5-android-webview.sh').toString();
  for (const marker of ['run_tests public-local-files', 'run_tests network-local-files', 'org.arena.html5launcher.LocalFileExportSmokeTest']) assert.ok(runner.includes(marker));
});

// A link/gate saying a tool exists is not an integrated application.
test('Cybervault contains all seven complete local apps, including codec corresponding source, in its real portable archive', () => {
  const archive = unzipSync(read('cybervault.xdc'));
  const receipt = JSON.parse(Buffer.from(archive['companions.json']).toString());
  assert.equal(receipt.offline, true); assert.equal(receipt.apps.length, 7);
  assert.deepEqual(receipt.apps.map(app => app.slug), CYBERVAULT_COMPANIONS.map(app => app.slug));
  const expected = createCybervaultCompanionFiles();
  for (const [name, bytes] of expected) assert.deepEqual(Buffer.from(archive[name]), bytes, name + ' exact canonical bytes');
  assert.ok(archive['companions/djvu-reader/ebook/djvu-corresponding-source.zip']);
  assert.ok(archive['companions/postcard-forge/vendor/djvujs/src/DjVuWorker.js']);
  assert.ok(archive['companions/postcard-forge/LICENSE']);
  assert.ok(archive['companions/wikiinajar/docs.json']);
  const html = Buffer.from(archive['index.html']).toString();
  for (const app of CYBERVAULT_COMPANIONS) assert.ok(html.includes('./companions/' + app.slug + '/index.html'));
  assert.doesNotMatch(html, /Open maintained local tool|try externally|requires the full app library|not bundled inside this standalone archive/iu);
  assert.ok(!Object.keys(archive).some(name => /cdfwps|ramrod-local-player|recipient-public|dna_dashboard/iu.test(name)), 'no private archive/owner key/family source');
});
