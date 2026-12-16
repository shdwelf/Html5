# Local changes to PDF.js 5.4.624 (Apache-2.0)

Only pdf.worker.min.mjs is locally rebuilt, not the main module/fonts/codecs.
Upstream preferred source: pdfjs-dist@5.4.624/legacy/build/pdf.worker.mjs
SHA-256: 913e24da1c2a5cc0c3fd595c83eaee15694438001b68ba8cadd4f583af53a15e
Exact hash-checked build transform: scripts/lib/pdfjs-image-policy.mjs
Policy source: ../pdf-image-policy.js (Apache-2.0)

Revision 1: retain the 6,000,000-pixel decoded-image limit. Only
JPEG 2000/OpenJPEG native reduction and packed one-bit JBIG2 coverage reduction
can accept source scans up to 80,000,000 pixels / 16,384 per edge. Do not allocate
full-size gray/RGBA soft masks. Refuse other oversized images, invalid dimensions,
unsupported component counts, corrupt/failed images or unavailable large-mask
WASM decoding. Await image decodes and report failures on a fixed local worker
channel so the converter cannot save a partially omitted book as success.

No DRM/password bypass, OCR, extra network service, physical-device performance
or malicious-document security certification. Existing input/page/time/output
bounds remain. The exact upstream LICENSE and codec/font notices are retained.
