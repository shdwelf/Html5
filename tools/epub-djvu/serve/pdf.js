// Local PDF input adapter. PDF.js remains a separate Apache-2.0 distribution;
// its hash-locked worker image-policy changes are recorded in pdfjs/LOCAL_CHANGES.md.
// The separately running DjVu encoder retains its GPL-2.0-only source/notices.
import { BOOK_LIMITS } from '/.cache/ebook-batch/serve/core.js';
import { PDF_IMAGE_ERROR_CHANNEL, PDF_IMAGE_LIMITS } from '/public/apps/djvu-reader/ebook/pdf-image-policy.js';
const aborted = signal => { if (signal?.aborted) throw new DOMException('Conversion cancelled.', 'AbortError'); };
export async function readPdf(bytes, name, { signal } = {}) {
  if (new TextDecoder('latin1').decode(bytes.subarray(0, 8)).slice(0, 5) !== '%PDF-') throw new Error('Missing PDF signature.');
  aborted(signal);
  const pdfjs = await import('/public/apps/djvu-reader/ebook/pdfjs/pdf.min.mjs');
  aborted(signal);
  if (PDF_IMAGE_LIMITS.pixels !== BOOK_LIMITS.pixels) throw new Error('PDF image safety policy mismatch.');
  let port, pdfWorker, loading, releasePromise, imageError, rejectImage, rejectAbort, timer;
  let forcedClose = false;
  const abortFailure = new Promise((resolve, reject) => { rejectAbort = reject; });
  void abortFailure.catch(() => {});
  const imageFailure = new Promise((resolve, reject) => { rejectImage = reject; });
  // Images need not be requested during initial parsing. Latch a late failure
  // without an unhandled rejection; every page render also races this promise.
  void imageFailure.catch(() => {});
  const failImage = message => { if (!imageError) { imageError = new Error(message); rejectImage(imageError); } };
  const observe = ({ data }) => {
    if (data?.sourceName === PDF_IMAGE_ERROR_CHANNEL && data.targetName === 'ebook-pdf-input' && typeof data.message === 'string') failImage(data.message.slice(0, 350));
  };
  const workerError = event => { event.preventDefault(); failImage('The local PDF image decoder stopped. No partial output was saved.'); };
  const abort = () => { forcedClose = true; rejectAbort(new DOMException('Conversion cancelled.', 'AbortError')); void release().catch(() => {}); };
  const release = () => releasePromise ||= (async () => {
    signal?.removeEventListener('abort', abort);
    port?.removeEventListener('message', observe); port?.removeEventListener('error', workerError);
    try {
      const closing = loading?.destroy();
      // An in-flight codec fetch can prevent PDF.js's graceful Terminate ACK.
      // Cancel/failure owns this dedicated port: stop the real worker now, do
      // not wait for the very work being cancelled or fabricate its ACK.
      if (forcedClose || imageError) { void closing?.catch(() => {}); return; }
      await closing;
    } finally { pdfWorker?.destroy(); port?.terminate(); }
  })();
  try {
    // Own the actual worker port so image omissions cannot be mistaken for a
    // successful render, even when upstream's tolerant image path catches them.
    port = new Worker(new URL('/public/apps/djvu-reader/ebook/pdfjs/pdf.worker.min.mjs', import.meta.url), { type: 'module' });
    port.addEventListener('message', observe); port.addEventListener('error', workerError);
    pdfWorker = new pdfjs.PDFWorker({ port });
    loading = pdfjs.getDocument({ data: bytes, worker: pdfWorker, cMapUrl: new URL('/public/apps/djvu-reader/ebook/pdfjs/cmaps/', import.meta.url).href, cMapPacked: true, standardFontDataUrl: new URL('/public/apps/djvu-reader/ebook/pdfjs/standard_fonts/', import.meta.url).href, wasmUrl: new URL('/public/apps/djvu-reader/ebook/pdfjs/wasm/', import.meta.url).href, isEvalSupported: false, enableXfa: false, useSystemFonts: false, disableFontFace: true, disableAutoFetch: true, disableStream: true, disableRange: true, stopAtErrors: true, maxImageSize: BOOK_LIMITS.pixels, canvasMaxAreaInBytes: BOOK_LIMITS.pixels * 4 });
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    // No password UI or DRM removal, including empty-user-password encryption.
    const pdf = await Promise.race([loading.promise, imageFailure, abortFailure, new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error('PDF parse exceeded 30 seconds.')), 30000); })]);
    clearTimeout(timer); aborted(signal);
    if (pdf.numPages < 1 || pdf.numPages > BOOK_LIMITS.pages) throw new Error('PDF needs 1–64 pages.');
    if (await pdf.getPermissions() !== null) throw new Error('Encrypted/password-protected PDFs are not supported.');
    return { kind: 'pdf', title: name.slice(0, 200), pdf, pages: pdf.numPages, signal, release, cancel: abort,
      raceImages: promise => Promise.race([promise, imageFailure, abortFailure]),
      assertImages: () => { if (imageError) throw imageError; },
      warning: 'PDF pages rasterized locally with bundled PDF.js; large JPEG 2000/one-bit scans are reduced before gray/RGBA expansion. Page aspect is fitted within 900×1350; no OCR, selectable text, links, annotations, actions or original DPI metadata retained.' };
  } catch (error) {
    clearTimeout(timer); forcedClose = true; await release();
    if (signal?.aborted) throw new DOMException('Conversion cancelled.', 'AbortError');
    throw new Error('PDF input refused. ' + String(error?.message || error).slice(0, 350));
  }
}
export async function drawPdfPage(book, index, context, { signal } = {}) {
  aborted(signal); book.assertImages();
  const page = await book.raceImages(book.pdf.getPage(index + 1)), base = page.getViewport({ scale: 1 });
  if (!Number.isFinite(base.width) || !Number.isFinite(base.height) || base.width <= 0 || base.height <= 0 || Math.max(base.width, base.height) > 100000) throw new Error('Invalid/oversized PDF page dimensions.');
  const Z = Math.max(0.25, Math.min(3, Number(globalThis.__PDFSCALE) || 1));
  const viewport = page.getViewport({ scale: Z * Math.min(760 / base.width, 1150 / base.height) });
  const canvas = document.createElement('canvas'); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
  let render, complete = false;
  const abort = () => render?.cancel();
  try {
    aborted(signal);
    render = page.render({ canvasContext: canvas.getContext('2d', { willReadFrequently: true }), viewport, annotationMode: 0, background: '#ffffff' });
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) render.cancel();
    await book.raceImages(render.promise); aborted(signal); book.assertImages();
    complete = true;
  const W = context.canvas.width, H = context.canvas.height, Z = W / 900;
  context.drawImage(canvas, (W - canvas.width) / 2, 105 * Z + (H - 210 * Z - canvas.height) / 2);
  } finally {
    signal?.removeEventListener('abort', abort);
    if (render && !complete) { render.cancel(); await render.promise.catch(() => {}); }
    canvas.width = canvas.height = 1; page.cleanup();
  }
}
