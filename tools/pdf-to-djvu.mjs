// PDF -> DjVu converter for large scanned/image books that exceed the bundled
// PDF.js adapter's 6-megapixel decoded-image safety cap. Renders each page with
// Ghostscript (native, no pixel cap), downsamples to the DjVu page geometry
// with ImageMagick, classifies text vs photo, and encodes with cjb2/c44/djvm.
// Falls back to the bundled PDF.js browser path when ghostscript is absent.
//
// usage: node tools/pdf-to-djvu.mjs <input.pdf> <out.djvu>
// env:
//   EPUB2DJVU_TMP  work directory            (default /tmp/pdf2djvu)
//   CJB2 / C44 / DJVM  encoder binaries      (default: names resolved via PATH)
//   GS             ghostscript binary        (default gs)
//   PDF_DPI        render dpi before downsample (default 150)
//   PDF2DJVU_MAX_PAGES  safety cap           (default 20000)
//   HTML5_JS_FLAGS V8 flags for the browser fallback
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
const GS = process.env.GS || 'gs';
const DPI = Number(process.env.PDF_DPI) || 150;
const MAX_PAGES = Number(process.env.PDF2DJVU_MAX_PAGES) || 20000;
const DJV = `${TMP}/${SLUG}-pages`;
const WORK = `${TMP}/${SLUG}-work`;
await mkdir(DJV, { recursive: true });
await mkdir(WORK, { recursive: true });

const inputBytes = await readFile(PDF);
console.log(`INPUT ${basename(PDF)} bytes=${inputBytes.length}`);

async function have(cmd) { try { await run(cmd, ['--version']); return true; } catch { return false; } }

// Classify a downscaled page and encode it to a single-page DjVu.
async function encodePpm({ ppm, idx }) {
  const out = join(DJV, `page_${String(idx + 1).padStart(5, '0')}.djvu`);
  const sat = (await run('convert', [ppm, '-colorspace', 'HSL', '-channel', 'G', '-separate', '+channel', '-format', '%[fx:mean]', 'info:'])).stdout.trim();
  const ink = (await run('convert', [ppm, '-colorspace', 'Gray', '-format', '%[fx:1-mean]', 'info:'])).stdout.trim();
  const isText = (parseFloat(sat) < 0.02) && (parseFloat(ink) < 0.20);
  if (isText) {
    const pbm = join(WORK, `cur_${idx}.pbm`);
    await run('convert', [ppm, '-colorspace', 'Gray', '-threshold', '78%', pbm]);
    await run(BIN.cjb2, ['-lossy', pbm, out]);
    await unlink(pbm).catch(() => {});
  } else {
    await run(BIN.c44, ['-slice', '74+11', '-dpi', String(DPI), ppm, out]);
  }
  return isText;
}

let n = 0, textPages = 0, photoPages = 0, t0 = Date.now();

async function convertWithGhostscript() {
  // Page count via the pdfinfo convention encoded in the trailer, or gs's own.
  // Ghostscript renders a page range per invocation so memory stays bounded.
  const probe = await run('pdfinfo', [PDF]).catch(() => null);
  let count = 0;
  if (probe) {
    const m = /Pages:\s+(\d+)/.exec(probe.stdout);
    if (m) count = parseInt(m[1], 10);
  }
  if (!count) { console.log('NO_PAGES (pdfinfo could not read page count)'); process.exit(3); }
  if (count > MAX_PAGES) { console.log(`NO_PAGES (page count ${count} exceeds cap ${MAX_PAGES})`); process.exit(3); }
  console.log(`PAGES ${count} (ghostscript render @ ${DPI} dpi)`);
  for (let i = 0; i < count; i++) {
    const pageNo = i + 1;
    const raw = join(WORK, `raw_${i}.ppm`);
    const ppm = join(WORK, `cur_${i}.ppm`);
    // Render one page at full resolution, then fit it to the 900x1350 DjVu page
    // on a white field so all output pages share the same geometry.
    await run(GS, ['-dQUIET', '-dBATCH', '-dNOPAUSE', '-dSAFER', '-dFirstPage=' + pageNo, '-dLastPage=' + pageNo,
      '-sDEVICE=ppmraw', '-r' + DPI, '-dTextAlphaBits=4', '-dGraphicsAlphaBits=4', '-sOutputFile=' + raw, PDF]);
    await run('convert', [raw, '-resize', '760x1150', '-background', '#ffffff', '-gravity', 'center', '-extent', '900x1350', ppm]);
    const isText = await encodePpm({ ppm, idx: i });
    n++; if (isText) textPages++; else photoPages++;
    await unlink(raw).catch(() => {}); await unlink(ppm).catch(() => {});
    if (n % 20 === 0) console.log(`[enc] page ${n}/${count} ${isText ? 'cjb2' : 'c44'} elapsed=${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  return count;
}

async function convertWithBrowser() {
  console.log('ghostscript/pdfinfo unavailable; falling back to bundled PDF.js path (6 MP cap)');
  const inputB64 = inputBytes.toString('base64');
  const FETCH_MODE = inputBytes.length > 100 * 1024 * 1024;
  let serveDir = null;
  if (FETCH_MODE) { serveDir = join(ROOT, '.cache', 'epub-in'); await mkdir(serveDir, { recursive: true }); await writeFile(join(serveDir, 'book.pdf'), inputBytes); }
  const deps = await browserDeps();
  if (!deps) throw new Error('no browser deps (npm i puppeteer-core @sparticuz/chromium)');
  const { server, port } = await serve(ROOT);
  const origin = `http://127.0.0.1:${port}`;
  const SERVE_PREFIX = '/.cache/ebook-batch/serve';
  let count = 0;
  try {
    await withBrowser(deps, async browser => {
      const p = await browser.newPage();
      p.on('pageerror', e => console.log('PAGEERROR:', e.message));
      await p.setRequestInterception(true);
      p.on('request', r => { const u = r.url(); if (/^https?:/.test(u) && new URL(u).origin !== origin) void r.abort(); else void r.continue(); });
      await p.goto(origin + '/public/apps/djvu-reader/index.html', { waitUntil: 'networkidle0' });
      await p.waitForSelector('#ebookFormats tr');
      await p.exposeFunction('__rasterReady', async ({ w, h, b64, idx }) => {
        const bits = Buffer.from(b64, 'base64');
        const header = Buffer.from(`P6\n${w} ${h}\n255\n`, 'latin1');
        const ppm = join(WORK, `cur_${idx}.ppm`);
        await writeFile(ppm, Buffer.concat([header, bits]));
        const isText = await encodePpm({ ppm, idx });
        n++; if (isText) textPages++; else photoPages++;
        await unlink(ppm).catch(() => {});
        if (n % 25 === 0) console.log(`[enc] page ${n} ${isText ? 'cjb2' : 'c44'} elapsed=${((Date.now() - t0) / 1000).toFixed(0)}s`);
      });
      const meta = await p.evaluate(async ({ name, b64, prefix, fetchUrl, maxPages }) => {
        let bytes;
        if (fetchUrl) { const resp = await fetch(fetchUrl); if (!resp.ok) throw new Error('fetch ' + resp.status); bytes = new Uint8Array(await resp.arrayBuffer()); }
        else bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        const core = await import(prefix + '/core.js?v=' + Date.now());
        core.BOOK_LIMITS = Object.freeze({ ...core.BOOK_LIMITS, input: 256 * 1024 * 1024, pages: maxPages, pixels: 6_000_000 });
        const pdfmod = await import(prefix + '/pdf.js?v=' + Date.now());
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
      }, { name: basename(PDF), b64: FETCH_MODE ? '' : inputB64, prefix: SERVE_PREFIX, fetchUrl: FETCH_MODE ? '/.cache/epub-in/book.pdf' : null, maxPages: MAX_PAGES });
      count = meta.total;
    }, { protocolTimeout: 14400000 });
  } finally { await new Promise(r => server.close(r)); if (serveDir) await unlink(join(serveDir, 'book.pdf')).catch(() => {}); }
  return count;
}

let count = 0;
try {
  count = (await have(GS)) ? await convertWithGhostscript() : await convertWithBrowser();
} catch (e) { console.log('ERROR', String(e && e.message || e)); process.exitCode = 2; }

if (count <= 0) { console.log('NO_PAGES'); process.exit(3); }

const files = (await readdir(DJV)).filter(f => f.endsWith('.djvu')).sort();
const seq = [];
const missing = [];
for (let i = 1; i <= count; i++) { const f = `page_${String(i).padStart(5, '0')}.djvu`; if (files.includes(f)) seq.push(join(DJV, f)); else missing.push(i); }
if (missing.length) { console.log('MISSING_PAGES', missing.slice(0, 20).join(','), 'total', missing.length); process.exit(4); }
const CHUNK = 500;
const parts = [];
for (let i = 0; i < seq.length; i += CHUNK) { const part = join(WORK, `part_${String(parts.length).padStart(3, '0')}.djvu`); await run(BIN.djvm, ['-c', part, ...seq.slice(i, i + CHUNK)]); parts.push(part); }
if (parts.length === 1) { await run('cp', [parts[0], OUT]); } else { await run(BIN.djvm, ['-c', OUT, ...parts]); }
const sz = (await stat(OUT)).size;
console.log(`RESULT pages=${count} text=${textPages} photo=${photoPages} outBytes=${sz} ratio=${(inputBytes.length / sz).toFixed(2)}x elapsed=${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log('OUT=' + OUT);
