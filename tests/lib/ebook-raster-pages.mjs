// Export each rendered page of an ebook as a raster (PBM 1-bit / PGM gray / PPM color)
// for external DjVuLibre encoders (cjb2 / c44 / csepdjvu) + djvm assembly.
// usage: node ebook-raster-pages.mjs <input-ebook> <out-dir> [--range=a:b] [--mode=pbm|pgm|ppm] [--dpi=N]
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { browserDeps, withBrowser, serve, ROOT } from '../lib-browser.mjs';

const [,, inPath, outDir, ...rest] = process.argv;
assert.ok(inPath && outDir, 'usage: node ebook-raster-pages.mjs <input-ebook> <out-dir> [--range=a:b] [--mode=pbm|pgm|ppm] [--dpi=N]');
const range = (rest.find(a => a.startsWith('--range=')) || '').slice(8).split(':').filter(Boolean).map(Number);
const mode = (rest.find(a => a.startsWith('--mode=')) || '--mode=pbm').slice(7);
const dpi = Number((rest.find(a => a.startsWith('--dpi=')) || '--dpi=150').slice(6));
const asImages = rest.includes('--images'); // force image-page extraction (image-only EPUB)
const asHtml = rest.includes('--html');     // render each spine XHTML as laid-out HTML pages (fragmented inline images)
const rangeOpt = range.length === 2 ? range : null;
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
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.setRequestInterception(true);
    p.on('request', r => {
      if (/^https?:/u.test(r.url()) && new URL(r.url()).origin !== origin) { void r.abort(); }
      else void r.continue();
    });
    await p.goto(origin + '/public/apps/djvu-reader/index.html', { waitUntil: 'networkidle0' });
    await p.waitForSelector('#ebookFormats tr');
    const meta = await p.evaluate(async ({ name, b64, range, mode, asImages, asHtml, dpiScale }) => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const core = await import("/.cache/ebook-batch/serve/core.js?v="+Date.now());
      const conv = await import("/.cache/ebook-batch/serve/convert.js?v="+Date.now());
      globalThis.__PDFSCALE = dpiScale; // >1 renders PDF pages at higher resolution
      core.BOOK_LIMITS = Object.freeze({ ...core.BOOK_LIMITS, input: 256*1024*1024, text: 40_000_000, pages: 20000, expanded: 256*1024*1024 });
      const file = new File([bytes], name);
      let book;
      if (asHtml && /\.epub$/iu.test(name)) {
        // Rendered-HTML route: each spine XHTML is laid out (inline images at natural size),
        // then cut into 900x1350 page tiles. Reassembles fragmented-inline-image EPUBs.
        const html = await import("/.cache/ebook-batch/serve/html-pages.js?v="+Date.now());
        book = await html.readEpubAsHtmlPages(bytes, name);
      } else if (asImages && /\.epub$/iu.test(name)) {
        book = await core.readBook(new File([bytes], name.replace(/\.epub$/iu, '.epubimg')), {});
      } else {
        book = await core.readBook(file, {});
      }
      const all = conv.reflowBook(book);
      const slice = range ? all.slice(range[0], range[1]) : all;
      globalThis.__rasters = [];
      let W = 0, H = 0;
      for (let i = 0; i < slice.length; i++) {
        const c = await conv.drawPage(book, slice[i], range?range[0]+i:i, all.length, null);
        const ctx = c.getContext('2d', { willReadFrequently: true });
        const img = ctx.getImageData(0, 0, c.width, c.height);
        const w = c.width, h = c.height, d = img.data; W = w; H = h;
        let bits, magic;
        if (mode === 'ppm') {
          magic = 'P6';
          bits = new Uint8Array(w * h * 3);
          for (let j = 0, o = 0; j < w * h; j++, o += 3) { const k = j << 2; bits[o]=d[k]; bits[o+1]=d[k+1]; bits[o+2]=d[k+2]; }
        } else if (mode === 'pgm') {
          magic = 'P5';
          bits = new Uint8Array(w * h);
          for (let j = 0; j < w * h; j++) { const k = j << 2; bits[j] = (d[k]*77 + d[k+1]*151 + d[k+2]*28) >> 8; }
        } else { // pbm 1-bit
          magic = 'P4';
          const rowBytes = (w + 7) >> 3;
          bits = new Uint8Array(rowBytes * h);
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const k = (y * w + x) << 2;
            const lum = (d[k]*77 + d[k+1]*151 + d[k+2]*28) >> 8;
            if (lum < 200) bits[y*rowBytes + (x>>3)] |= (0x80 >> (x & 7));
          }
        }
        globalThis.__rasters.push({ w, h, bits, magic });
        c.width = c.height = 1;
      }
      return { count: slice.length, total: all.length, w: W, h: H };
    }, { name: basename(inPath), b64: inputBytes.toString("base64"), range: rangeOpt, mode, asImages, asHtml, dpiScale: dpi / 150 });
    const ext = mode === 'ppm' ? 'ppm' : mode === 'pgm' ? 'pgm' : 'pbm';
    for (let i = 0; i < meta.count; i++) {
      const { w, h, b64, magic } = await p.evaluate(async (i) => {
        const r = globalThis.__rasters[i];
        let bin = '';
        const u8 = r.bits;
        for (let j = 0; j < u8.length; j += 16384) bin += String.fromCharCode(...u8.subarray(j, j + 16384));
        return { w: r.w, h: r.h, magic: r.magic, b64: btoa(bin) };
      }, i);
      const bits = Buffer.from(b64, 'base64');
      const maxv = magic === 'P4' ? '' : '255\n';
      const header = Buffer.from(`${magic}\n${w} ${h}\n${maxv}`, 'latin1');
      const f = join(outDir, `page_${String(i + 1).padStart(5, '0')}.${ext}`);
      await writeFile(f, Buffer.concat([header, bits]));
    }
    result = { ok: true, pages: meta.count, total: meta.total, dir: outDir, mode, errors };
  }, { protocolTimeout: 1800000 });
} catch (e) {
  result = { ok: false, error: String(e && e.message || e) };
} finally {
  await new Promise(r => server.close(r));
}
console.log(JSON.stringify(result));
if (!result.ok) process.exit(2);
