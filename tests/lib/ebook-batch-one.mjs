// Headless batch: local ebook -> real-Chromium DjVu via the reader's OWN bundled modules,
// with the page-local BOOK_LIMITS input cap patched up for Drive-sized books (encoder unchanged).
// usage: node ebook-batch-one.mjs <input-ebook> <out-dir>
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { inspectDjvu } from '../../apps/postcard-forge/formats.js';
import { browserDeps, withBrowser, serve, ROOT } from '../lib-browser.mjs';

const [,, inPath, outDir, rangeArg, flagA, flagB] = process.argv;
assert.ok(inPath && outDir, 'usage: node ebook-batch-one.mjs <input-ebook> <out-dir> [--range=start:end] [--lowink] [--slices=N]');
const range = rangeArg?.startsWith('--range=') ? rangeArg.slice(8).split(':').map(Number) : null;
const countOnly = rangeArg === '--count-only';
const flags = [rangeArg, flagA, flagB].filter(Boolean);
const lowink = flags.includes('--lowink');
const slices = (flags.find(f => f.startsWith('--slices=')) || '').slice(9) || null;
await mkdir(outDir, { recursive: true });
const inputBytes = await readFile(inPath);
const deps = await browserDeps();
if (!deps) throw new Error('puppeteer-core + @sparticuz/chromium required');
const { server, port } = await serve(ROOT);
const origin = `http://127.0.0.1:${port}`;

let result;
try {
  await withBrowser(deps, async browser => {
    const p = await browser.newPage();
    const errors = [], external = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.setRequestInterception(true);
    p.on('request', r => {
      if (/^https?:/u.test(r.url()) && new URL(r.url()).origin !== origin) { external.push(r.url()); void r.abort(); }
      else void r.continue();
    });
    await p.goto(origin + '/public/apps/djvu-reader/index.html', { waitUntil: 'networkidle0' });
    await p.waitForSelector('#ebookFormats tr');
    const out = await p.evaluate(async ({ name, b64, range, countOnly, lowink, slices }) => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const core = await import("/.cache/ebook-batch/serve/core.js?v="+Date.now());
      const conv = await import("/.cache/ebook-batch/serve/convert.js?v="+Date.now());
      if (range) globalThis.__pageRange = range;
      if (countOnly) globalThis.__pageCountOnly = true;
      if (lowink) globalThis.__LOWINK = true;
      if (slices) globalThis.__SLICES = Number(slices);
      core.BOOK_LIMITS = Object.freeze({ ...core.BOOK_LIMITS, input: 256 * 1024 * 1024, text: 5_000_000, pages: 2000, expanded: 256 * 1024 * 1024 });
      const file = new File([bytes], name);
      const book = await core.readBook(file, {});
      const res = await conv.convertBook(book, {});
      globalThis.__djvu = res.bytes;
      return { pages: res.pages, byteLen: res.bytes.byteLength };
    }, { name: basename(inPath), b64: inputBytes.toString('base64'), range, countOnly, lowink, slices });
    const chunks = [];
    for (let off = 0; off < out.byteLen; off += 512 * 1024) {
      const part = await p.evaluate(async ({ off, len }) => {
        const u8 = new Uint8Array(globalThis.__djvu, off, Math.min(len, globalThis.__djvu.byteLength - off));
        let bin = '';
        for (let i = 0; i < u8.length; i += 16384) bin += String.fromCharCode(...u8.subarray(i, i + 16384));
        return btoa(bin);
      }, { off, len: 512 * 1024 });
      chunks.push(Buffer.from(part, 'base64'));
    }
    const djvu = Buffer.concat(chunks);
    let pages;
    if (djvu.length <= 10 * 1024 * 1024) {
      pages = inspectDjvu(djvu.buffer.slice(djvu.byteOffset, djvu.byteOffset + djvu.byteLength));
      assert.ok(pages.length >= 1 && pages[0].width > 0 && pages[0].height > 0, 'djvu geometry');
    } else {
      const hdr = djvu.subarray(0, 16).toString('latin1');
      assert.ok(hdr.startsWith('AT&TFORM') && hdr.slice(12, 15) === 'DJV', 'not a DjVu header');
      pages = Array.from({ length: out.pages }, () => ({ large: true }));
    }
    const stem = basename(inPath).replace(/\.[^.]+$/, '');
    const outFile = join(outDir, stem + (range ? `.pages${range[0]+1}-${range[1]}` : '') + '.djvu');
    await writeFile(outFile, djvu);
    result = { ok: true, file: outFile, bytes: djvu.length, pages: pages.length, errors, external };
  }, { protocolTimeout: 1800000 });
} catch (e) {
  result = { ok: false, error: String(e && e.message || e) };
} finally {
  await new Promise(r => server.close(r));
}
console.log(JSON.stringify(result));
if (!result.ok) process.exit(2);
