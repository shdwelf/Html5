import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateOfflineVolumes } from '../scripts/lib/html5-offline-volumes.mjs';
import { buildCatalog, catalogDocument, OFFLINE_VOLUMES, REVIEWED_PUBLIC_APP_SLUGS } from '../scripts/build-html5-offline-launcher-assets.mjs';
import { browserCatalog } from '../scripts/build-html5-browser-catalog.mjs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const manifest = JSON.parse(read('config/html5-offline-volumes.json'));

test('approved offline volumes contain exactly 40 tools/reference and 68 maps, with no dropped or duplicate app', () => {
  assert.deepEqual(OFFLINE_VOLUMES.map(v => v.slugs.length), [40, 68]);
  assert.deepEqual(OFFLINE_VOLUMES.flatMap(v => v.slugs).sort(), [...REVIEWED_PUBLIC_APP_SLUGS].sort());
  assert.equal(new Set(OFFLINE_VOLUMES.flatMap(v => v.slugs)).size, 108);
  assert.ok(OFFLINE_VOLUMES[0].slugs.includes('cybervault'));
  assert.ok(OFFLINE_VOLUMES[0].slugs.includes('sneakers-grasp-dossier'));
  assert.ok(OFFLINE_VOLUMES[0].slugs.includes('headline-harry'));
  assert.ok(OFFLINE_VOLUMES[1].slugs.includes('country-viewer'));
  assert.ok(Object.isFrozen(OFFLINE_VOLUMES) && OFFLINE_VOLUMES.every(v => Object.isFrozen(v.slugs)));
});
test('volume validation refuses missing, unknown, duplicate, reordered and changed installation identities', () => {
  for (const change of [
    m => { m.schema = 2; }, m => { m.volumes.pop(); }, m => { m.volumes.reverse(); },
    m => { m.volumes[1].applicationId = m.volumes[0].applicationId; },
    m => { m.volumes[1].androidFlavor = 'public'; }, m => { m.volumes[0].title = 'Full library'; },
    m => { m.volumes[0].slugs.pop(); }, m => { m.volumes[0].slugs = []; },
    m => { m.volumes[1].slugs[0] = m.volumes[0].slugs[0]; },
    m => { m.volumes[0].slugs[0] = '../private-data'; },
  ]) { const input = structuredClone(manifest); change(input); assert.throws(() => validateOfflineVolumes(input, REVIEWED_PUBLIC_APP_SLUGS)); }
  assert.throws(() => validateOfflineVolumes(manifest, [...REVIEWED_PUBLIC_APP_SLUGS, REVIEWED_PUBLIC_APP_SLUGS[0]]));
});
test('each offline volume preserves canonical synthetic origins; complete browser/network and private catalogs remain unchanged', () => {
  const complete = buildCatalog(), bySlug = new Map(complete.map(app => [app.slug, app]));
  for (const volume of OFFLINE_VOLUMES) {
    const catalog = catalogDocument(volume.profile);
    assert.equal(catalog.profile, volume.profile); assert.equal(catalog.networkEnabled, false);
    assert.equal(catalog.title, volume.title); assert.equal(catalog.volume.applicationId, volume.applicationId);
    assert.equal(catalog.apps.length, volume.slugs.length);
    for (const app of catalog.apps) assert.deepEqual(app, bySlug.get(app.slug));
  }
  assert.equal(complete.length, 108); assert.equal(browserCatalog().apps.length, 108);
  assert.equal(browserCatalog('network').apps.length, 112); assert.equal(buildCatalog('network').length, 112);
  assert.deepEqual(buildCatalog('private').map(app => app.slug).sort(), ['helios-observatory', 'prime-viewer']);
});
test('Gradle source profiles, IDs, labels, permissions and all-four export paths agree with the split', () => {
  const gradle = read('apps/html5-offline-launcher/app/build.gradle');
  assert.ok(gradle.includes("sourceProfiles = [public: 'volume1', private: 'private', network: 'network', volume2: 'volume2']"));
  assert.ok(gradle.includes("applicationIdSuffix '.volume2'"));
  assert.ok(gradle.includes('100000000L'));
  const native = read('apps/html5-offline-launcher/app/src/volume2/AndroidManifest.xml');
  for (const permission of ['INTERNET', 'RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS']) assert.match(native, new RegExp('android.permission.' + permission + '" tools:node="remove"'));
  assert.match(native, /Volume 2/u);
  const workflow = read('.github/workflows/html5-offline-launcher-build.yml');
  for (const marker of [':app:assembleVolume2Debug', ':app:assembleVolume2DebugAndroidTest', 'verify-html5-volume-apks.py', 'script: bash ../../scripts/test-html5-android-smoke.sh', 'html5-offline-launcher-volume2-debug-apk', 'public volume2 network private', 'tests/html5-volume-apks.py']) assert.ok(workflow.includes(marker), marker);
  const smoke = read('scripts/test-html5-android-smoke.sh');
  assert.match(smoke, /run_gate volume-coinstall test-html5-volume-coinstall.sh/u);
  assert.match(smoke, /run_gate webview test-html5-android-webview.sh/u);
  assert.match(read('scripts/test-html5-android-webview.sh'), /run_tests public-local-files 3m/u, 'existing deadline is retained');
  assert.match(workflow, /report-html5-android-runner.py --require-complete/u, 'all 21 existing native cases remain required');
  const coinstall = read('scripts/test-html5-volume-coinstall.sh');
  assert.match(coinstall, /org.arena.html5launcher.volume2/u);
  for (const method of ['independentPackageContainsOnlyOfflineVolumeTwo', 'volumeCatalogSearchAndPackagedMapEntrypointOpen']) assert.ok(coinstall.includes(method));
});
