// SPDX-License-Identifier: Apache-2.0
// Narrow, hash-locked changes to the pinned PDF.js worker, not to npm's source.
import { createHash } from 'node:crypto';
import { transformSync } from 'esbuild';
export const PDFJS_WORKER_SOURCE_SHA256 = '913e24da1c2a5cc0c3fd595c83eaee15694438001b68ba8cadd4f583af53a15e';
export const PDFJS_IMAGE_POLICY_REVISION = 1;
const helper = `
import { PDF_IMAGE_LIMITS, planPdfImage, reducePdfBiLevel, pdfImageFailure } from "../pdf-image-policy.js";
function ebookCheckedImagePlan(image) {
  const dict = image.dict, width = dict.get("W", "Width"), height = dict.get("H", "Height");
  const stencil = dict.get("IM", "ImageMask");
  const codec = !stencil && image instanceof JpxStream ? "jpx" : !stencil && image instanceof Jbig2Stream ? "jbig2" : "other";
  try {
    if (codec === "jbig2" && ![undefined, 1].includes(dict.get("BPC", "BitsPerComponent"))) throw new Error("Invalid one-bit PDF scan.");
    return planPdfImage(width, height, { codec });
  } catch (error) { throw pdfImageFailure(error.message); }
}
`;
const changes = [
  [
`    if (!(w && typeof w === "number") || !(h && typeof h === "number")) {
      warn("Image dimensions are missing, or not numbers.");
      return;
    }
    if (maxImageSize !== -1 && w * h > maxImageSize) {
      const msg = "Image exceeded maximum allowed size and was removed.";
      if (!ignoreErrors) {
        throw new Error(msg);
      }
      warn(msg);
      return;
    }`,
`    // Local policy: keep the 6 MP decoded ceiling, never silently omit an image.
    ebookCheckedImagePlan(image);`
  ],
  [
`    this.image = image;
    const dict = image.dict;`,
`    this.image = image;
    ebookCheckedImagePlan(image); // Also check nested soft masks before allocation.
    const dict = image.dict;`
  ],
  [
`        const reducePower = ImageResizer.getReducePowerForJPX(image.width, image.height, image.numComps);`,
`        const scanPlan = planPdfImage(image.width, image.height, { codec: "jpx", components: image.numComps });
        const reducePower = Math.max(scanPlan.reducePower, ImageResizer.getReducePowerForJPX(image.width, image.height, image.numComps));`
  ],
  [
`      case "JBIG2Decode":
        image.bitsPerComponent = 1;
        image.numComps = 1;
        break;`,
`      case "JBIG2Decode": {
        const plan = ebookCheckedImagePlan(image);
        if (plan.reducePower) {
          image.ebookBitmapPlan = plan;
          image.width = plan.width;
          image.height = plan.height;
        }
        image.bitsPerComponent = plan.reducePower ? 8 : 1;
        image.numComps = 1;
        break;
      }`
  ],
  [
`      this.buffer = await JBig2WasmImage.decode(bytes, this.dict.get("Width"), this.dict.get("Height"), globals);
    } catch {
      warn("Jbig2Stream: Falling back to JS JBIG2 decoder.");`,
`      this.buffer = await JBig2WasmImage.decode(bytes, this.dict.get("Width"), this.dict.get("Height"), globals);
      if (this.ebookBitmapPlan) this.buffer = reducePdfBiLevel(this.buffer, this.ebookBitmapPlan);
    } catch (error) {
      if (this.ebookBitmapPlan) throw pdfImageFailure("The bounded one-bit PDF decoder failed. No partial output was saved.");
      warn("Jbig2Stream: Falling back to JS JBIG2 decoder.");`
  ],
  [
`    PDFImage.buildImage({
      xref: this.xref,`,
`    // Await each decode: bounded scan buffers must not accumulate in parallel.
    await PDFImage.buildImage({
      xref: this.xref,`
  ],
  [
`      return this._sendImgData(objId, null, cacheGlobally);
    });
    if (cacheKey) {`,
`      this._sendImgData(objId, null, cacheGlobally);
      throw pdfImageFailure("An embedded PDF image could not be decoded. No partial output was saved.");
    });
    if (cacheKey) {`
  ],
];
export function patchedPdfWorker(source) {
  if (createHash('sha256').update(source).digest('hex') !== PDFJS_WORKER_SOURCE_SHA256) throw new Error('Review the exact PDF.js worker source before applying the image policy.');
  let text = source.toString('utf8');
  for (const [before, after] of changes) {
    if (text.split(before).length !== 2) throw new Error('PDF.js image-policy patch no longer matches exactly once.');
    text = text.replace(before, after);
  }
  return Buffer.from(transformSync(helper + text, { loader: 'js', format: 'esm', target: 'es2022', minify: true, legalComments: 'inline', banner: '/*! PDF.js 5.4.624 (Apache-2.0), locally modified: bounded image policy v1. See LOCAL_CHANGES.md and ../pdf-image-policy.js. */' }).code);
}
export const PDFJS_IMAGE_POLICY_NOTICE = `# Local changes to PDF.js 5.4.624 (Apache-2.0)

Only pdf.worker.min.mjs is locally rebuilt, not the main module/fonts/codecs.
Upstream preferred source: pdfjs-dist@5.4.624/legacy/build/pdf.worker.mjs
SHA-256: ${PDFJS_WORKER_SOURCE_SHA256}
Exact hash-checked build transform: scripts/lib/pdfjs-image-policy.mjs
Policy source: ../pdf-image-policy.js (Apache-2.0)

Revision ${PDFJS_IMAGE_POLICY_REVISION}: retain the 6,000,000-pixel decoded-image limit. Only
JPEG 2000/OpenJPEG native reduction and packed one-bit JBIG2 coverage reduction
can accept source scans up to 80,000,000 pixels / 16,384 per edge. Do not allocate
full-size gray/RGBA soft masks. Refuse other oversized images, invalid dimensions,
unsupported component counts, corrupt/failed images or unavailable large-mask
WASM decoding. Await image decodes and report failures on a fixed local worker
channel so the converter cannot save a partially omitted book as success.

No DRM/password bypass, OCR, extra network service, physical-device performance
or malicious-document security certification. Existing input/page/time/output
bounds remain. The exact upstream LICENSE and codec/font notices are retained.
`;
