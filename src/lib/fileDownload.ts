/** Explicit caller-owned file export. Never serializes the document/session. */
export function download(
  content: string,
  filename: string,
  type: string,
): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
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
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}
