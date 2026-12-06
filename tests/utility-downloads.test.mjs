import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../tools/utility-restoration/common.mjs';
import { observeUtilityDownloads } from './lib-utility-downloads.mjs';
const parent = join(ROOT, '.cache/ordered-utilities/download-observer-controls');
await mkdir(parent, { recursive: true });
async function fixture(options) {
  const directory = await mkdtemp(join(parent, 'run-')), cdp = new EventEmitter();
  const observer = observeUtilityDownloads(cdp, directory, options);
  return { cdp, directory, observer, async close() { observer.dispose(); await rm(directory, { recursive: true }); } };
}
const begin = (cdp, name = 'fixture.html') => cdp.emit('Browser.downloadWillBegin', { guid: 'fixture', suggestedFilename: name });
const complete = (cdp, total) => cdp.emit('Browser.downloadProgress', { guid: 'fixture', state: 'completed', totalBytes: total, receivedBytes: total });

test('filename and partial bytes never satisfy a saved-file gate before actual completion and exact received bytes', async () => {
  const r = await fixture();
  try {
    begin(r.cdp); await writeFile(join(r.directory, 'fixture.html'), 'partial');
    let settled = false; const pending = r.observer.saved(new Set(), '.html').then(value => { settled = true; return value; });
    await new Promise(resolve => setTimeout(resolve, 60)); assert.equal(settled, false);
    const full = '<!doctype html>COMPLETE 🌍'; await writeFile(join(r.directory, 'fixture.html'), full);
    await new Promise(resolve => setTimeout(resolve, 35)); assert.equal(settled, false, 'a stable full-size file without completed event is insufficient');
    complete(r.cdp, Buffer.byteLength(full)); assert.equal((await pending).text, full);
  } finally { await r.close(); }
});

test('canceled and traversal-style suggested downloads fail explicitly without reading another path', async () => {
  const canceled = await fixture();
  try {
    begin(canceled.cdp); canceled.cdp.emit('Browser.downloadProgress', { guid: 'fixture', state: 'canceled' });
    await assert.rejects(canceled.observer.saved(new Set(), '.html'), /canceled/u);
  } finally { await canceled.close(); }
  const unsafe = await fixture();
  try { begin(unsafe.cdp, '../fixture.html'); await assert.rejects(unsafe.observer.saved(new Set(), '.html'), /Unsafe download filename/u); }
  finally { await unsafe.close(); }
});

test('a completed event cannot certify truncated on-disk bytes and the original bounded wait still refuses', async () => {
  const r = await fixture({ timeoutMs: 100 });
  try {
    begin(r.cdp); await writeFile(join(r.directory, 'fixture.html'), 'short'); complete(r.cdp, 100);
    await assert.rejects(r.observer.saved(new Set(), '.html'), /Chromium-completed exact-byte/u);
    assert.equal(r.cdp.listenerCount('Browser.downloadProgress'), 1); r.observer.dispose();
    assert.equal(r.cdp.listenerCount('Browser.downloadProgress'), 0);
  } finally { await r.close(); }
});
