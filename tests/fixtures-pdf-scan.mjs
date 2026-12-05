// ORIGINAL synthetic PDF image streams; never read a user document in CI.
import { readFileSync } from 'node:fs';
const utf8 = value => Buffer.from(value, 'utf8');
const asset = name => readFileSync(new URL('./fixtures/pdf-scan/' + name, import.meta.url));
function stream(dictionary, bytes) {
  return Buffer.concat([utf8(`<< ${dictionary} /Length ${bytes.length} >>\nstream\n`), bytes, utf8('\nendstream')]);
}
function pdf(objects) {
  const parts = [utf8('%PDF-1.7\n')], offsets = [0]; let size = parts[0].length;
  for (const [i, object] of objects.entries()) {
    offsets.push(size);
    const bytes = Buffer.concat([utf8(`${i + 1} 0 obj\n`), typeof object === 'string' ? utf8(object) : object, utf8('\nendobj\n')]);
    parts.push(bytes); size += bytes.length;
  }
  parts.push(utf8(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.slice(1).map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${size}\n%%EOF\n`));
  return Buffer.concat(parts);
}
export function scanPdfFixture({ corrupt = false, oversized = false } = {}) {
  return pdf([
    '<< /Type /Catalog /Pages 2 0 R /OpenAction << /S /JavaScript /JS (globalThis.__ebookScript=1) >> >>',
    '<< /Type /Pages /Kids [6 0 R 7 0 R] /Count 2 >>',
    stream(`/Type /XObject /Subtype /Image /Width ${oversized ? 16385 : 3073} /Height 2305 /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /JPXDecode /SMask 4 0 R`, corrupt ? utf8('not a JPEG 2000 image') : asset('corners.jp2')),
    stream('/Type /XObject /Subtype /Image /Width 3073 /Height 2305 /BitsPerComponent 1 /ColorSpace /DeviceGray /Filter /JBIG2Decode', asset('window-mask.jb2')),
    stream('', utf8('q 1 .5 .1 rg 0 0 600 450 re f Q\nq 600 0 0 450 0 0 cm /Scan Do Q\n')),
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 450] /Resources << /XObject << /Scan 3 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 450] /Rotate 90 /Resources << /XObject << /Scan 3 0 R >> >> /Contents 5 0 R >>',
  ]);
}
// Page 1 is valid vector content; page 2's valid, compressed one-bit image has
// no enabled native reduction route. A partially encoded book must be discarded.
export function partialPdfFixture() {
  let remaining = Math.ceil(3073 / 8) * 2305;
  const runs = [];
  while (remaining) { const n = Math.min(128, remaining); runs.push(n === 1 ? 0 : 257 - n, 0); remaining -= n; }
  runs.push(128);
  return pdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [5 0 R 6 0 R] /Count 2 >>',
    stream('/Type /XObject /Subtype /Image /Width 3073 /Height 2305 /BitsPerComponent 1 /ColorSpace /DeviceGray /Filter /RunLengthDecode', new Uint8Array(runs)),
    stream('', utf8('q .1 .3 .7 rg 50 50 200 180 re f Q\n')),
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 450] /Resources << >> /Contents 4 0 R >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 450] /Resources << /XObject << /Scan 3 0 R >> >> /Contents 7 0 R >>',
    stream('', utf8('q 600 0 0 450 0 0 cm /Scan Do Q\n')),
  ]);
}
