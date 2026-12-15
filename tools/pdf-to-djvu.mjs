// Generic PDF -> DjVu streaming converter (render via bundled PDF.js ->
// classify sat/ink -> cjb2/c44 -> djvm bundle). Mirrors tools/epub-to-djvu.mjs
// but drives the repo's PDF input adapter directly. Runs locally and on a
// GitHub Actions runner (see .github/workflows/arena-epub-djvu.yml).
//
// usage: node tools/pdf-to-djvu.mjs <input.pdf> <out.djvu>
// env:
//   EPUB2DJVU_TMP  work directory            (default /tmp/pdf2djvu)
//   CJB2 / C44 / DJVM  encoder binaries      (default: names resolved via PATH)
//   SERVE_PREFIX   in-page module URL prefix (default /.cache/ebook-batch/serve)
//   HTML5_JS_FLAGS V8 flags for the browser  (e.g. --max-old-space-size=12288)
//   PDF2DJVU_MAX_PAGES  override the 64-page safety cap (default 20000)
import { browserDeps, withBrowser, serve, ROOT } from '../tests/lib-browser.mjs';
import { readFile, writeFile, mkdir, unlink, readdir, stat } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);

const [,, PDF, OUT] = process.argv;
if (!PDF || !OUT) { console.log('usage: node tools/pdf-to-djvu.mjs <input.pdf> <out.djvu>'); process.exit(64); }
const SLUG = basename(OUT, '.djvu').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 60);
const TMP = process.env.EPUB2DJVU_TMP || '/tmp/pdf2djvu';
const BIN = { cjb2: process.env.CJB2 || 'cjb2', c44: process.env.C44 || 'c44', djvm: process.env.DJVM || 'djvm' };
const SERVE_PREFIX = process.env.SERVE_PREFIX || '/.cache/ebook-batch/serve';
const DJV = `${TMP}/${SLUG}-pages`;
const WORK = `${TMP}/${SLUG}-work`;
await mkdir(DJV, { recursive: true });
await mkdir(WORK, { recursive: true });

const inputBytes = await readFile(PDF);
console.log(`INPUT ${basename(PDF)} bytes=${inputBytes.length}`);
const MAX_PAGES = Number(process.env.PDF2DJVU_MAX_PAGES) || 20000;
// Large inputs: base64-evaluate argument multiplies the file through CDP and
// can kill the connection. Serve same-origin and fetch() in the page instead.
const FETCH_MODE = inputBytes.length > 100 * 1024 * 1024 || process.env.EPUB_VIA_FETCH === '1';
let serveDir = null;
if (FETCH_MODE) {
  serveDir = join(ROOT, '.cache', 'epub-in');
  await mkdir(serveDir, { recursive: true });
  await writeFile(join(serveDir, 'book.pdf'), inputBytes);
  console.log('FETCH_MODE: serving input via same-origin HTTP');
}
const deps = await browserDeps();
if (!deps) throw new Error('no browser deps (npm i puppeteer-core @sparticuz/chromium)');
const { server, port } = await serve(ROOT);
const origin = `http://127.0.0.1:${port}`;
let n = 0, textPages = 0, photoPages = 0, t0 = Date.now();

async function encodePage({ w, h, b64, idx }) {
  n++;
  const out = join(DJV, `page_${String(idx + 1).padStart(5, '0')}.djvu`);
  const ppm = join(WORK, `cur_${idx}.ppm`);
  const bits = Buffer.from(b64, 'base64');
  const header = Buffer.from(`P6\n${w} ${h}\n255\n`, 'latin1');
  await writeFile(ppm, Buffer.concat([header, bits]));
  const sat = (await run('convert', [ppm, '-colorspace', 'HSL', '-channel', 'G', '-separate', '+channel', '-format', '%[fx:mean]', 'info:'])).stdout.trim();
  const ink = (await run('convert', [ppm, '-colorspace', 'Gray', '-format', '%[fx:1-mean]', 'info:'])).stdout.trim();
  const isText = (parseFloat(sat) < 0.02) && (parseFloat(ink) < 0.20);
  if (isText) {
    const pbm = join(WORK, `cur_${idx}.pbm`);
    await run('convert', [ppm, '-colorspace', 'Gray', '-threshold', '78%', pbm]);
    await run(BIN.cjb2, ['-lossy', pbm, out]);
    await unlink(pbm).catch(() => {});
    textPages++;
  } else {
    await run(BIN.c44, ['-slice', '74+11', '-dpi', '150', ppm, out]);
    photoPages++;
  }
  await unlink(ppm).catch(() => {});
  if (n % 25 === 0) console.log(`[enc] page ${n} (idx=${idx}) ${isText ? 'cjb2' : 'c44'} elapsed=${((Date.now() - t0) / 1000).toFixed(0)}s`);
}

let count = 0;
try {
  await withBrowser(deps, async browser => {
    const p = await browser.newPage();
    p.on('pageerror', e => console.log('PAGEERROR:', e.message));
    await p.setRequestInterception(true);
    p.on('request', r => { const u = r.url(); if (/^https?:/.test(u) && new URL(u).origin !== origin) void r.abort(); else void r.continue(); });
    await p.goto(origin + '/public/apps/djvu-reader/index.html', { waitUntil: 'networkidle0' });
    await p.waitForSelector('#ebookFormats tr');
    await p.exposeFunction('__rasterReady', encodePage);
    const meta = await p.evaluate(async ({ name, b64, prefix, fetchUrl, maxPages }) => {
      let bytes;
      if (fetchUrl) {
        const resp = await fetch(fetchUrl);
        if (!resp.ok) throw new Error('fetch ' + resp.status);
        bytes = new Uint8Array(await resp.arrayBuffer());
      } else {
        bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      }
      const core = await import(prefix + '/core.js?v=' + Date.now());
      core.BOOK_LIMITS = Object.freeze({ ...core.BOOK_LIMITS, input: 256 * 1024 * 1024, pages: maxPages, pixels: 6_000_000 });
      const pdfmod = await import(prefix + '/pdf.js?v=' + Date.now());
      // pdf.js applies the 64-page safety cap to its generic book input; the
      // batch runner raises it via BOOK_LIMITS and its own page budget.
      const book = await pdfmod.readPdf(bytes, name, {});
      const ship = async (rgba, w, h, idx) => {
        const bits = new Uint8Array(w * h * 3);
        for (let j = 0, o = 0; j < w * h; j++, o += 3) { const k = j << 2; bits[o] = rgba[k]; bits[o + 1] = rgba[k + 1]; bits[o + 2] = rgba[k + 2]; }
        let bin = ''; for (let j = 0; j < bits.length; j += 32768) bin += String.fromCharCode.apply(null, bits.subarray(j, j + 32768));
        await globalThis.__rasterReady({ w, h, b64: btoa(bin), idx });
      };
      for (let i = 0; i < book.pages; i++) {
        const c = document.createElement('canvas'); c.width = 900; c.height = 1350;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
        await pdfmod.drawPdfPage(book, i, ctx, {});
        const img = ctx.getImageData(0, 0, c.width, c.height);
        await ship(img.data, c.width, c.height, i);
        c.width = c.height = 1;
      }
      return { total: book.pages };
    }, { name: basename(PDF), b64: FETCH_MODE ? '' : inputBytes.toString('base64'), prefix: SERVE_PREFIX, fetchUrl: FETCH_MODE ? '/.cache/epub-in/book.pdf' : null, maxPages: MAX_PAGES });
    count = meta.total;
    console.log(`RENDER_DONE total=${count} encodeCalls=${n}`);
  }, { protocolTimeout: 14400000 });
} catch (e) { console.log('ERROR', String(e && e.message || e)); process.exitCode = 2; }
finally { await new Promise(r => server.close(r)); if (serveDir) await unlink(join(serveDir, 'book.pdf')).catch(() => {}); }

if (count <= 0) { console.log('NO_PAGES'); process.exit(3); }

const files = (await readdir(DJV)).filter(f => f.endsWith('.djvu')).sort();
const seq = [];
const missing = [];
for (let i = 1; i <= count; i++) {
  const f = `page_${String(i).padStart(5, '0')}.djvu`;
  if (files.includes(f)) seq.push(join(DJV, f)); else missing.push(i);
}
if (missing.length) { console.log('MISSING_PAGES', missing.slice(0, 20).join(','), 'total', missing.length); process.exit(4); }
const CHUNK = 500;
const parts = [];
for (let i = 0; i < seq.length; i += CHUNK) {
  const part = join(WORK, `part_${String(parts.length).padStart(3, '0')}.djvu`);
  await run(BIN.djvm, ['-c', part, ...seq.slice(i, i + CHUNK)]);
  parts.push(part);
}
if (parts.length === 1) { await run('cp', [parts[0], OUT]); } else { await run(BIN.djvm, ['-c', OUT, ...parts]); }
const sz = (await stat(OUT)).size;
console.log(`RESULT pages=${count} text=${textPages} photo=${photoPages} outBytes=${sz} ratio=${(inputBytes.length / sz).toFixed(2)}x elapsed=${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log('OUT=' + OUT);
