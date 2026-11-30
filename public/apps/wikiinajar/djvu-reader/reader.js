import { checkedPageIndex, MAX_FILE_BYTES } from "./reader-core.js";
import { initEbookDesk } from './ebook/desk.js';
let ebookDesk = null;

const $ = (id) => document.getElementById(id);
let worker = null, generation = 0, requestId = 0, watchdog = null;
let activeRequest = 0, pageIndex = 0, pageCount = 0, busy = false, fileName = "", fileSize = 0;
const canvas = $("pageCanvas");

function status(text, state = "idle") {
  $("status").textContent = text;
  $("status").dataset.state = state;
}
function controls() {
  $("previousButton").disabled = busy || !pageCount || pageIndex <= 0;
  $("nextButton").disabled = busy || !pageCount || pageIndex >= pageCount - 1;
  for (const id of ["pageNumber", "goButton", "zoomSelect"]) $(id).disabled = busy || !pageCount;
  $("exportButton").disabled = busy || canvas.hidden;
  $("clearButton").disabled = !worker && !fileName && !busy;
  $("pageNumber").max = String(pageCount || 1);
  $("pageNumber").value = String(pageIndex + 1);
  $("pageCount").textContent = `/ ${pageCount || "—"}`;
}
function reset() {
  generation += 1;
  clearTimeout(watchdog);
  worker?.terminate();
  worker = null;
  activeRequest = 0;
  pageIndex = 0; pageCount = 0; busy = false; fileName = ""; fileSize = 0;
  canvas.width = 1; canvas.height = 1; canvas.hidden = true; canvas.style.width = "";
  $("emptyState").hidden = false;
  $("fileName").textContent = "No document open";
  $("fileMeta").textContent = "Single-page & bundled multipage DjVu";
  $("rasterMeta").textContent = "";
  $("fileInput").value = "";
  $("zoomSelect").value = "fit";
  controls();
}
function fail(message) {
  reset();
  status(message, "error");
}
function send(message, transfer = []) {
  const id = ++requestId;
  activeRequest = id; busy = true; controls();
  clearTimeout(watchdog);
  watchdog = setTimeout(() => fail("Decoding stopped after 30 seconds. Try a smaller or simpler document."), 30_000);
  worker.postMessage({ ...message, id }, transfer);
}
function render(index = pageIndex) {
  if (!worker || busy || !pageCount) return;
  try { checkedPageIndex(index, pageCount); } catch (error) { status(error.message, "error"); controls(); return; }
  status(`Rendering page ${index + 1}…`, "busy");
  send({ type: "render", index, zoom: $("zoomSelect").value, fitWidth: Math.max(100, $("viewport").clientWidth - 48) });
}
function acceptMessage({ data }) {
  if (data.id !== activeRequest) return;
  clearTimeout(watchdog);
  busy = false;
  if (data.type === "error") { fail(`Could not read this document: ${data.message}`); return; }
  if (data.type === "opened") {
    pageCount = data.pageCount;
    $("fileMeta").textContent = `${(fileSize / 1024).toFixed(1)} KiB · ${pageCount} page${pageCount === 1 ? "" : "s"} · ${data.kind === "DJVM" ? "bundled multipage" : "single page"}`;
    render(0);
    return;
  }
  if (data.type !== "rendered") { fail("The decoder returned an unexpected response."); return; }
  try {
    canvas.width = data.width; canvas.height = data.height;
    canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data.buffer), data.width, data.height), 0, 0);
    canvas.style.width = `${Math.round(data.cssWidth)}px`;
    canvas.hidden = false; $("emptyState").hidden = true;
    pageIndex = data.index;
    canvas.setAttribute("aria-label", `Rendered DjVu page ${pageIndex + 1} of ${pageCount}`);
    $("rasterMeta").textContent = `${data.width} × ${data.height}px${data.capped ? " · resolution capped" : ""}`;
    status(`Page ${pageIndex + 1} of ${pageCount} rendered locally.`, "ready");
    controls();
  } catch { fail("This browser could not display the decoded page."); }
}
async function openFile(file) {
  ebookDesk?.cancel();
  reset();
  if (!file) { status("No file selected."); return; }
  if (!file.size || file.size > MAX_FILE_BYTES) { status("Choose a nonempty DjVu file no larger than 64 MiB.", "error"); return; }
  const run = generation;
  fileName = file.name; fileSize = file.size; busy = true;
  $("fileName").textContent = fileName;
  $("fileMeta").textContent = "Reading selected local bytes…";
  status("Opening local document…", "busy"); controls();
  try {
    const buffer = await file.arrayBuffer();
    if (run !== generation) return;
    worker = new Worker(new URL("./decoder.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = acceptMessage;
    worker.onerror = (event) => { event.preventDefault(); fail("The local decoder stopped. This scan may be unsupported, damaged or too large for this device."); };
    send({ type: "open", buffer }, [buffer]);
  } catch (error) {
    if (run === generation) fail(`Could not open the local file: ${String(error?.message || "read failed").slice(0, 200)}`);
  }
}

$("fileInput").addEventListener("change", (event) => openFile(event.target.files[0]));
$("clearButton").addEventListener("click", () => { ebookDesk?.clear(); reset(); status("Document closed; local decoder terminated."); });
$("previousButton").addEventListener("click", () => render(pageIndex - 1));
$("nextButton").addEventListener("click", () => render(pageIndex + 1));
$("pageForm").addEventListener("submit", (event) => { event.preventDefault(); render(Number($("pageNumber").value) - 1); });
$("zoomSelect").addEventListener("change", () => render());
$("viewport").addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || busy) return;
  if (event.key === "PageDown" && pageIndex + 1 < pageCount) { event.preventDefault(); render(pageIndex + 1); }
  if (event.key === "PageUp" && pageIndex > 0) { event.preventDefault(); render(pageIndex - 1); }
});
async function openBundled(name) {
  reset();
  const run = generation;
  busy = true; controls(); status("Opening bundled local document…", "busy");
  try {
    const response = await fetch(new URL(`./${name}`, import.meta.url));
    if (!response.ok) throw new Error("The packaged document is unavailable.");
    const blob = await response.blob();
    if (run !== generation) return;
    await openFile(new File([blob], name, { type: "image/vnd.djvu" }));
  } catch (error) { if (run === generation) fail(error.message); }
}
$("demoButton").addEventListener("click", () => openBundled("sample.djvu"));
$("atlasButton").addEventListener("click", () => openBundled("../media/san-gabriel-valley-field-atlas.djvu"));
$("exportButton").addEventListener("click", () => {
  const run = generation;
  const name = `${fileName.replace(/\.(djvu|djv)$/i, "") || "scan"}-page-${pageIndex + 1}.png`;
  canvas.toBlob((blob) => {
    if (!blob || run !== generation) return;
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }, "image/png");
});
const dropZone = $("dropZone");
for (const type of ["dragenter", "dragover"]) dropZone.addEventListener(type, (event) => { event.preventDefault(); dropZone.classList.add("dragging"); });
for (const type of ["dragleave", "drop"]) dropZone.addEventListener(type, (event) => { event.preventDefault(); dropZone.classList.remove("dragging"); });
dropZone.addEventListener("drop", (event) => {
  const files = event.dataTransfer.files;
  if (files.length !== 1) { status("Drop one DjVu file at a time.", "error"); return; }
  openFile(files[0]);
});
// Prevent the browser replacing the library with a dropped document outside the target.
for (const type of ["dragover", "drop"]) document.addEventListener(type, (event) => event.preventDefault());
ebookDesk = initEbookDesk({openFile, closeDocument:reset});
window.addEventListener("pagehide", () => { ebookDesk?.clear(); reset(); });
controls();
