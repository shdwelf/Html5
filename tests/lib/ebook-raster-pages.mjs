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
    // Streaming sink: the page calls this with one rendered raster at a time.
    // We write it to disk immediately so the tab never holds more than one page.
    const ext = mode === 'ppm' ? 'ppm' : mode === 'pgm' ? 'pgm' : 'pbm';
    let written = 0;
    await p.exposeFunction('__rasterReady', async ({ w, h, magic, b64 }) => {
      const bits = Buffer.from(b64, 'base64');
      const maxv = magic === 'P4' ? '' : '255\n';
      const header = Buffer.from(`${magic}\n${w} ${h}\n${maxv}`, 'latin1');
      const f = join(outDir, `page_${String(written + 1).padStart(5, '0')}.${ext}`);
      await writeFile(f, Buffer.concat([header, bits]));
      written++;
      if (written % 25 === 0) console.log(`[raster] ${written} pages written`); // progress on separate channel
    });
    const meta = await p.evaluate(async ({ name, b64, range, mode, asImages, asHtml, dpiScale }) => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const core = await import("/.cache/ebook-batch/serve/core.js?v="+Date.now());
      const conv = await import("/.cache/ebook-batch/serve/convert.js?v="+Date.now());
      globalThis.__PDFSCALE = dpiScale; // >1 renders PDF pages at higher resolution
      core.BOOK_LIMITS = Object.freeze({ ...core.BOOK_LIMITS, input: 256*1024*1024, text: 40_000_000, pages: 20000, expanded: 256*1024*1024 });
      const file = new File([bytes], name);

      // Convert one 900x1350 RGBA buffer to the requested raster mode and ship
      // the base64 to Node (which writes it straight to disk). Nothing persists.
      let shipIdx = 0;
      const ship = async (rgba, w, h) => {
        let bits, magic;
        if (mode === 'ppm') {
          magic = 'P6'; bits = new Uint8Array(w * h * 3);
          for (let j = 0, o = 0; j < w * h; j++, o += 3) { const k = j << 2; bits[o]=rgba[k]; bits[o+1]=rgba[k+1]; bits[o+2]=rgba[k+2]; }
        } else if (mode === 'pgm') {
          magic = 'P5'; bits = new Uint8Array(w * h);
          for (let j = 0, o = 0; j < w * h; j++, o++) { const k = j << 2; bits[o] = (rgba[k]*77 + rgba[k+1]*151 + rgba[k+2]*28) >> 8; }
        } else { // pbm 1-bit
          magic = 'P4';
          const rowBytes = (w + 7) >> 3; bits = new Uint8Array(rowBytes * h);
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const k = (y * w + x) << 2;
            const lum = (rgba[k]*77 + rgba[k+1]*151 + rgba[k+2]*28) >> 8;
            if (lum < 200) bits[y*rowBytes + (x>>3)] |= (0x80 >> (x & 7));
          }
        }
        let bin = '';
        for (let j = 0; j < bits.length; j += 32768) bin += String.fromCharCode.apply(null, bits.subarray(j, j + 32768));
        await globalThis.__rasterReady({ w, h, magic, b64: btoa(bin), idx: shipIdx++ });
      };

      if (asHtml && /\.epub$/iu.test(name)) {
        // STREAMING rendered-HTML route: html-pages hands us each laid-out page's
        // raw RGBA via onPage; we ship it to Node and never keep it. This is what
        // lets a 4700-page / 50MB EPUB render inside a ~4GB tab.
        const html = await import("/.cache/ebook-batch/serve/html-pages.js?v="+Date.now());
        const lo = range ? range[0] : 0, hi = range ? range[1] : Infinity;
        let gidx = 0; // global page index across the whole book (for --range filtering)
        const info = await html.readEpubAsHtmlPages(bytes, name, {
          onPage: async ({ rgba }) => {
            const my = gidx++;
            if (my >= lo && my < hi) await ship(rgba, 900, 1350);
          }
        });
        return { count: Math.max(0, Math.min(gidx, hi) - lo), total: gidx, w: 900, h: 1350, streamed: true };
      }

      let book;
      if (asImages && /\.epub$/iu.test(name)) {
        book = await core.readBook(new File([bytes], name.replace(/\.epub$/iu, '.epubimg')), {});
      } else {
        book = await core.readBook(file, {});
      }
      const all = conv.reflowBook(book);
      const slice = range ? all.slice(range[0], range[1]) : all;
      for (let i = 0; i < slice.length; i++) {
        const c = await conv.drawPage(book, slice[i], range?range[0]+i:i, all.length, null);
        const ctx = c.getContext('2d', { willReadFrequently: true });
        const img = ctx.getImageData(0, 0, c.width, c.height);
        await ship(img.data, c.width, c.height);
        c.width = c.height = 1;
      }
      return { count: slice.length, total: all.length, w: 900, h: 1350 };
    }, { name: basename(inPath), b64: inputBytes.toString("base64"), range: rangeOpt, mode, asImages, asHtml, dpiScale: dpi / 150 });
    result = { ok: true, pages: meta.count, total: meta.total, dir: outDir, mode, errors };
  }, { protocolTimeout: 7200000 });
} catch (e) {
  result = { ok: false, error: String(e && e.message || e) };
} finally {
  await new Promise(r => server.close(r));
}
console.log(JSON.stringify(result));
if (!result.ok) process.exit(2);
