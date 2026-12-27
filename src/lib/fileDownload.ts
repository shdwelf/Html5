/** Explicit caller-owned file export. Never serializes the document/session. */
function downloadObjectUrl(
  blob: Blob,
  filename: string,
  revokeDelayMs: number,
): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    // A synchronous revoke can cancel real browser/WebView downloads.
    const delay = Number.isFinite(revokeDelayMs)
      ? Math.min(5 * 60_000, Math.max(2000, revokeDelayMs))
      : 2000;
    window.setTimeout(() => URL.revokeObjectURL(url), delay);
  }
}

export function download(
  content: string,
  filename: string,
  type: string,
  revokeDelayMs = 2000,
): void {
  downloadObjectUrl(new Blob([content], { type }), filename, revokeDelayMs);
}

/** Explicit plaintext extraction for a locally decrypted attachment. */
export function downloadBlob(
  blob: Blob,
  filename: string,
  revokeDelayMs = 2000,
): void {
  downloadObjectUrl(blob, filename, revokeDelayMs);
}
