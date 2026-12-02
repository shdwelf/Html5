// Local PDF input adapter. PDF.js remains a separate Apache-2.0 distribution;
// the separately running DjVu encoder retains its GPL-2.0-only source/notices.
import { BOOK_LIMITS } from './core.js';
const aborted = signal => { if (signal?.aborted) throw new DOMException('Conversion cancelled.', 'AbortError'); };
export async function readPdf(bytes, name, { signal } = {}) {
  if (new TextDecoder('latin1').decode(bytes.subarray(0, 8)).slice(0, 5) !== '%PDF-') throw new Error('Missing PDF signature.');
  aborted(signal);
  const pdfjs = await import('./pdfjs/pdf.min.mjs');
  aborted(signal);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  const loading = pdfjs.getDocument({ data: bytes, cMapUrl: new URL('./pdfjs/cmaps/', import.meta.url).href, cMapPacked: true, standardFontDataUrl: new URL('./pdfjs/standard_fonts/', import.meta.url).href, wasmUrl: new URL('./pdfjs/wasm/', import.meta.url).href, isEvalSupported: false, enableXfa: false, useSystemFonts: false, disableFontFace: true, disableAutoFetch: true, disableStream: true, disableRange: true, stopAtErrors: true, maxImageSize: BOOK_LIMITS.pixels, canvasMaxAreaInBytes: 24 * 1024 * 1024 });
  let closed = false;
  const release = async () => { if (!closed) { closed = true; await loading.destroy(); } };
  const abort = () => { void release(); };
  signal?.addEventListener('abort', abort, { once: true });
  // No password UI and no DRM removal. Even encrypted PDFs with an empty user
  // password are refused once the parser reports their encryption dictionary.
  // With no onPassword handler, PDF.js rejects a password challenge; no prompt or key is collected.
  let timer;
  try {
    const pdf = await Promise.race([loading.promise, new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error('PDF parse exceeded 30 seconds.')), 30000); })]);
    clearTimeout(timer);
    aborted(signal);
    if (pdf.numPages < 1 || pdf.numPages > BOOK_LIMITS.pages) throw new Error('PDF needs 1–64 pages.');
    if (await pdf.getPermissions() !== null) throw new Error('Encrypted/password-protected PDFs are not supported.');
    return { kind: 'pdf', title: name.slice(0, 200), pdf, pages: pdf.numPages, signal, release: async () => { signal?.removeEventListener('abort', abort); await release(); }, warning: 'PDF pages rasterized locally with bundled PDF.js. Page aspect is fitted within 900×1350; no OCR, selectable text, links, annotations, actions or original DPI metadata retained.' };
  } catch (error) {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort); await release();
    if (signal?.aborted) throw new DOMException('Conversion cancelled.', 'AbortError');
    throw new Error('PDF input refused. ' + String(error?.message || error).slice(0, 350));
  }
}
export async function drawPdfPage(book, index, context, { signal } = {}) {
  aborted(signal);
  const page = await book.pdf.getPage(index + 1), base = page.getViewport({ scale: 1 });
  if (!Number.isFinite(base.width) || !Number.isFinite(base.height) || base.width <= 0 || base.height <= 0 || Math.max(base.width, base.height) > 100000) throw new Error('Invalid/oversized PDF page dimensions.');
  const viewport = page.getViewport({ scale: Math.min(760 / base.width, 1150 / base.height) });
  const canvas = document.createElement('canvas'); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
  let render;
  const abort = () => render?.cancel();
  try {
    aborted(signal);
    render = page.render({ canvasContext: canvas.getContext('2d', { willReadFrequently: true }), viewport, annotationMode: 0, background: '#ffffff' });
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) render.cancel();
    await render.promise; aborted(signal);
    context.drawImage(canvas, (900 - canvas.width) / 2, 105 + (1150 - canvas.height) / 2);
  } finally { signal?.removeEventListener('abort', abort); canvas.width = canvas.height = 1; page.cleanup(); }
}
