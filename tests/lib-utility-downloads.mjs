import assert from 'node:assert/strict';
import { lstat, readFile, readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';

/** Real CDP completion + exact received bytes, never filename existence alone. */
export function observeUtilityDownloads(cdp, directory, { timeoutMs = 5000 } = {}) {
  const downloads = new Map();
  let disposed = false;
  const begin = event => {
    const name = event.suggestedFilename;
    downloads.set(event.guid, { name, state: 'inProgress', unsafe: typeof name !== 'string' || name !== basename(name) || /[\\/\u0000]/u.test(name) });
  };
  const progress = event => {
    const row = downloads.get(event.guid);
    if (row) Object.assign(row, { state: event.state, total: event.totalBytes, received: event.receivedBytes });
  };
  cdp.on('Browser.downloadWillBegin', begin);
  cdp.on('Browser.downloadProgress', progress);
  return {
    async saved(before, suffix) {
      const start = performance.now();
      while (performance.now() - start < timeoutMs) {
        if (disposed) throw Error('Download observer disposed before completion');
        const names = await readdir(directory);
        for (const [guid, row] of downloads) {
          if (row.unsafe) throw Error('Unsafe download filename refused');
          if (!row.name.endsWith(suffix) || before.has(row.name)) continue;
          if (row.state === 'canceled') throw Error('Chromium download canceled: ' + row.name);
          if (row.state !== 'completed' || !Number.isSafeInteger(row.total) || row.total <= 0 || row.received !== row.total || !names.includes(row.name)) continue;
          const path = join(directory, row.name), stat = await lstat(path);
          if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink !== 1) throw Error('Unsafe downloaded file refused');
          if (stat.size !== row.total) continue;
          const bytes = await readFile(path);
          if (bytes.length !== row.received) continue;
          downloads.delete(guid);
          return { path, text: bytes.toString('utf8') };
        }
        await new Promise(resolve => setTimeout(resolve, 25));
      }
      assert.fail('No Chromium-completed exact-byte download ' + suffix);
    },
    dispose() {
      disposed = true;
      cdp.off('Browser.downloadWillBegin', begin);
      cdp.off('Browser.downloadProgress', progress);
      downloads.clear();
    },
  };
}
