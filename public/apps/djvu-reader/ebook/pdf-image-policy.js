// SPDX-License-Identifier: Apache-2.0
// Local PDF.js worker policy. Source scans are not expanded into full-size RGBA.
// The normal 6 MP decoded-image ceiling remains; only JPX codec reduction and
// bounded, packed one-bit JBIG2 reduction may accept larger source dimensions.
export const PDF_IMAGE_LIMITS = Object.freeze({ pixels: 6_000_000, sourcePixels: 80_000_000, sourceEdge: 16_384 });
export const PDF_IMAGE_ERROR_CHANNEL = 'ebook-pdf-image-policy/1';

export function planPdfImage(width, height, { codec = 'other', components = 1, maxPixels = PDF_IMAGE_LIMITS.pixels } = {}) {
  if (![width, height, maxPixels].every(n => Number.isSafeInteger(n) && n > 0) || maxPixels > PDF_IMAGE_LIMITS.pixels ||
      Math.max(width, height) > PDF_IMAGE_LIMITS.sourceEdge || width * height > PDF_IMAGE_LIMITS.sourcePixels) {
    throw new Error('PDF image dimensions exceed the bounded scan policy. No partial output was saved.');
  }
  if (!Number.isInteger(components) || components < 1 || components > 4) throw new Error('Unsupported PDF image components.');
  if (width * height > maxPixels && !['jpx', 'jbig2'].includes(codec)) {
    throw new Error('PDF image exceeds 6 megapixels and has no bounded pre-decode reduction route. Export a smaller PDF first; no partial output was saved.');
  }
  let factor = 1, reducePower = 0;
  while (Math.ceil(width / factor) * Math.ceil(height / factor) > maxPixels) { factor *= 2; reducePower++; }
  return Object.freeze({ sourceWidth: width, sourceHeight: height, width: Math.ceil(width / factor), height: Math.ceil(height / factor), factor, reducePower });
}

// PDF/JBIG2 rows are byte-padded, MSB first. Average source bit coverage directly
// into the bounded gray mask: do not allocate sourceWidth*sourceHeight samples,
// and do not turn a 70 MP soft mask into a 280 MB RGBA intermediate.
export function reducePdfBiLevel(bytes, plan) {
  const { sourceWidth: width, sourceHeight: height } = plan;
  const checked = planPdfImage(width, height, { codec: 'jbig2', maxPixels: plan.width * plan.height });
  if (!plan.reducePower || ['width', 'height', 'factor', 'reducePower'].some(key => plan[key] !== checked[key])) throw new Error('Invalid packed PDF image reduction plan.');
  const stride = Math.ceil(width / 8);
  if (!(bytes instanceof Uint8Array || bytes instanceof Uint8ClampedArray) || bytes.length !== stride * height) throw new Error('Truncated or inconsistent packed PDF mask.');
  const output = new Uint8Array(plan.width * plan.height);
  for (let y = 0; y < plan.height; y++) {
    const y0 = y * plan.factor, y1 = Math.min(height, y0 + plan.factor);
    for (let x = 0; x < plan.width; x++) {
      const x0 = x * plan.factor, x1 = Math.min(width, x0 + plan.factor);
      let ones = 0;
      for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) ones += bytes[sy * stride + (sx >> 3)] >> (7 - (sx & 7)) & 1;
      output[y * plan.width + x] = Math.round(255 * ones / ((x1 - x0) * (y1 - y0)));
    }
  }
  return output;
}

// PDF.js may tolerate an image failure independently of stopAtErrors. A separate
// fixed-shape channel lets the converter refuse the entire book even then.
export function pdfImageFailure(message) {
  const text = String(message).slice(0, 350);
  if (typeof document === 'undefined' && typeof globalThis.postMessage === 'function') {
    globalThis.postMessage({ sourceName: PDF_IMAGE_ERROR_CHANNEL, targetName: 'ebook-pdf-input', message: text });
  }
  return new Error(text);
}
