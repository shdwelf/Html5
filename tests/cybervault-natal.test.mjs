import assert from 'node:assert/strict';
import { test } from 'node:test';
import { webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { NATAL_HELPERS } from '../scripts/lib/cybervault-natal.mjs';
import { validateVfsImage } from '../apps/haiku-workbench/addons.mjs';
import { createWorkbenchFiles } from '../scripts/lib/haiku-workbench.mjs';
import { restoreCybervault } from '../scripts/build-backlog-apps.mjs';
import { readFileSync } from 'node:fs';
function queue() {
  const window = {}, downloads = [];
  const exportChart = runInNewContext(NATAL_HELPERS + '\n__natalExport', { window, structuredClone, Blob, Uint8Array, Date, crypto: webcrypto, btoa, Event, location: { origin: 'https://app.invalid' }, document: { querySelectorAll: () => [], createElement: () => ({ click() {} }) }, URL: { createObjectURL(blob) { downloads.push(blob); return 'blob:synthetic'; }, revokeObjectURL() {} }, setTimeout(callback) { callback(); return 0; } });
  return { window, downloads, exportChart };
}
const snapshot = { birthDate: '2000-01-02', warning: 'Illustrative public control, not an ephemeris.' };
const canvas = { width: 320, height: 320, toBlob(callback) { callback(new Blob(['original synthetic codec-control bytes'], { type: 'image/png' })); } };
test('natal queue is memory-only, independently cloned, validated and bounded even across concurrent encodes', async () => {
  const ui = queue(), results = await Promise.allSettled(Array.from({ length: 9 }, () => ui.exportChart('inbox', canvas, snapshot)));
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 8);
  assert.equal(ui.window.__cybervaultInbox.list().length, 8);
  const entries = ui.window.__cybervaultInbox.list();
  assert.equal(new Set(entries.map(entry => entry.id)).size, 8);
  for (const entry of entries) {
    const image = validateVfsImage(JSON.stringify(entry.image));
    assert.equal(image.entries.length, 2); assert.ok(image.entries.every(entry => entry.path.startsWith('/vault/natal/natal-2000-01-02-')));
  }
  entries[0].image.entries[0].data = 'changed caller copy';
  assert.notEqual(ui.window.__cybervaultInbox.list()[0].image.entries[0].data, 'changed caller copy');
  for (const entry of entries) ui.window.__cybervaultInbox.remove(entry.id);
  assert.equal(ui.window.__cybervaultInbox.list().length, 0);
});
test('natal refuses absent/non-square/oversized canvases and actually requests explicit JSON download', async () => {
  const ui = queue();
  for (const bad of [null, { ...canvas, width: 0 }, { ...canvas, height: 100 }]) await assert.rejects(ui.exportChart('png', bad, snapshot));
  await assert.rejects(ui.exportChart('inbox', { ...canvas, toBlob(callback) { callback(new Blob([new Uint8Array(1048577)])); } }, snapshot), /1 MiB/u);
  await ui.exportChart('json', canvas, snapshot);
  assert.equal(ui.downloads.length, 1); assert.deepEqual(JSON.parse(await ui.downloads[0].text()), snapshot);
  assert.equal(ui.window.__cybervaultInbox.list().length, 0);
});
test('guarded generated components contain the actual responsive renderer, export handlers AND mounted Files inbox', () => {
  const source = readFileSync(new URL('../apps/cybervault-1781736948866.html', import.meta.url), 'utf8'), html = restoreCybervault(source);
  for (const text of ['data-natal-chart', 'ResizeObserver', 'Download chart PNG', 'Send chart to Files inbox', 'NOT an astronomical ephemeris', 'aspectRatio:"1"', '__cybervaultInbox']) assert.ok(html.includes(text), text);
  const suite = createWorkbenchFiles().get('index.html');
  assert.ok(suite.includes('h.jsx(__ReviewedDesktopInbox,{onImport:L})'), 'helper must be MOUNTED, not just declared');
  assert.ok(suite.includes('gM(image,{overwrite:false})'));
});
