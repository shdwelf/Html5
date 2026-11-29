import init, { WasmDocument } from "./vendor/djvu-rs/djvu_rs.js";
import { checkedPageIndex, inspectDjvu, MAX_RENDER_EDGE, MAX_RENDER_PIXELS, renderPlan } from "./reader-core.js";

let documentHandle = null;
let pageCount = 0;
const ready = init();

self.onmessage = async ({ data }) => {
  const { id, type } = data;
  try {
    await ready;
    if (type === "open") {
      const bytes = new Uint8Array(data.buffer);
      const info = inspectDjvu(bytes);
      documentHandle?.free();
      documentHandle = WasmDocument.from_bytes(bytes);
      pageCount = documentHandle.page_count();
      if (!pageCount || pageCount > 100_000) throw new Error("The document has an unsupported page count.");
      self.postMessage({ id, type: "opened", pageCount, kind: info.kind });
      return;
    }
    if (type !== "render" || !documentHandle) throw new Error("Open a document first.");
    const index = checkedPageIndex(data.index, pageCount);
    const page = documentHandle.page(index);
    try {
      const width72 = page.width_at(72), height72 = page.height_at(72), nativeDpi = page.dpi();
      const plan = renderPlan({ width72, height72, nativeDpi, fitWidth: data.fitWidth, zoom: data.zoom });
      const width = page.width_at(plan.dpi), height = page.height_at(plan.dpi);
      if (!width || !height || width > MAX_RENDER_EDGE + 1 || height > MAX_RENDER_EDGE + 1 || width * height > MAX_RENDER_PIXELS + 5000) {
        throw new Error("The requested raster exceeds the rendering safety limit.");
      }
      const pixels = page.render(plan.dpi);
      if (pixels.length !== width * height * 4) throw new Error("The decoder returned an invalid raster.");
      // Transfer only the rendered page, never an entire book or its metadata to a service.
      const output = new Uint8ClampedArray(pixels);
      self.postMessage({ id, type: "rendered", index, width, height, nativeDpi, cssWidth: plan.cssWidth, capped: plan.capped, buffer: output.buffer }, [output.buffer]);
    } finally {
      page.free();
    }
  } catch (error) {
    self.postMessage({ id, type: "error", message: String(error?.message || "Unable to decode this DjVu file.").slice(0, 400) });
  }
};
