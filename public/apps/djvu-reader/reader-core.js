// Pure, bounded input/render policy shared by the UI, worker and tests.
export const MAX_FILE_BYTES = 64 * 1024 * 1024;
export const MAX_RENDER_EDGE = 2200;
export const MAX_RENDER_PIXELS = 4_000_000;
export const MAX_NATIVE_PIXELS = 80_000_000;

const ascii = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));
const u32 = (bytes, at) => new DataView(bytes.buffer, bytes.byteOffset + at, 4).getUint32(0, false);

export function inspectDjvu(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 16) throw new Error("Not a DjVu file: the header is missing.");
  if (bytes.byteLength > MAX_FILE_BYTES) throw new Error("This reader accepts files up to 64 MiB.");
  if (ascii(bytes, 0, 8) !== "AT&TFORM") throw new Error("Not a DjVu file: expected the AT&T FORM signature.");
  const kind = ascii(bytes, 12, 4);
  if (!["DJVU", "DJVM"].includes(kind)) throw new Error("Open a single-page or bundled multipage DjVu file (.djvu or .djv).");
  const end = 12 + u32(bytes, 8);
  if (end < 16 || end > bytes.byteLength) throw new Error("The DjVu file is truncated or has an invalid FORM length.");
  if (kind === "DJVM") {
    let directoryFound = false;
    for (let at = 16; at < end;) {
      if (at + 8 > end) throw new Error("The DjVu chunk header is truncated.");
      const length = u32(bytes, at + 4);
      if (at + 8 + length > end) throw new Error("The DjVu chunk is truncated.");
      if (ascii(bytes, at, 4) === "DIRM") {
        directoryFound = true;
        if (!length || !(bytes[at + 8] & 0x80)) {
          throw new Error("Indirect DjVu is not supported. Open a bundled document; this reader never fetches companion files.");
        }
      }
      at += 8 + length + (length % 2);
    }
    if (!directoryFound) throw new Error("The bundled DjVu directory is missing.");
  }
  return { kind, bytes: bytes.byteLength };
}

export function checkedPageIndex(value, count) {
  const index = Number(value);
  if (!Number.isInteger(index) || index < 0 || index >= count) throw new Error("Choose an existing page number.");
  return index;
}

export function renderPlan({ width72, height72, nativeDpi, fitWidth = 900, zoom = "fit" }) {
  if (![width72, height72, nativeDpi].every((n) => Number.isFinite(n) && n > 0)) throw new Error("The page has invalid dimensions.");
  if (width72 * height72 * (nativeDpi / 72) ** 2 > MAX_NATIVE_PIXELS) {
    throw new Error("This page exceeds the 80-megapixel native-size safety limit.");
  }
  if (zoom !== "fit" && ![0.5, 0.75, 1, 1.5, 2].includes(Number(zoom))) throw new Error("Unsupported zoom level.");
  const cssWidth = zoom === "fit" ? Math.max(100, Math.min(3000, Number(fitWidth) || 900)) : width72 * 96 / 72 * Number(zoom);
  const desiredDpi = cssWidth / width72 * 72;
  const desiredHeight = height72 * desiredDpi / 72;
  const ratio = Math.min(1, MAX_RENDER_EDGE / Math.max(cssWidth, desiredHeight), Math.sqrt(MAX_RENDER_PIXELS / (cssWidth * desiredHeight)));
  return { dpi: desiredDpi * ratio, cssWidth, capped: ratio < 1 };
}
