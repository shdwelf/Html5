/** Bounded, user-triggered archive recovery. Hash equality is identity evidence,
 * not permission, malware safety, proof of encryption or a decryption result.
 * Only the caller's fixed canonical URL is requested; no mirror/session bypass.
 */
import { unzipSync } from "../vendor/fflate/browser.mjs";

export const CASE_ZIP_LIMITS = Object.freeze({
  archive: 16 * 1024 * 1024, expanded: 64 * 1024 * 1024,
  member: 8 * 1024 * 1024, entries: 256, timeoutMs: 30000,
});

export async function fetchVerifiedCaseZip(source, {
  fetchImpl = globalThis.fetch, unzip = unzipSync, timeoutMs = CASE_ZIP_LIMITS.timeoutMs,
} = {}) {
  if (!Number.isSafeInteger(source.bytes) || source.bytes < 1 || source.bytes > CASE_ZIP_LIMITS.archive ||
      !/^[a-f0-9]{40}$/u.test(source.sha1) || !Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > CASE_ZIP_LIMITS.timeoutMs) {
    throw new Error("Invalid pinned archive metadata/bounds");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(source.fetchUrl, {
      signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer",
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} — archive request refused; no alternate copy or player-session bypass attempted`);
    const length = response.headers.get("content-length");
    if (length !== null && (!/^\d+$/u.test(length) || Number(length) !== source.bytes)) {
      await response.body?.cancel();
      throw new Error("Archive Content-Length differs from pinned byte count");
    }
    if (!response.body) throw new Error("Archive response has no readable body");
    const reader = response.body.getReader(), chunks = [];
    let total = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > source.bytes) {
          await reader.cancel();
          throw new Error("Archive stream exceeds pinned byte count");
        }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    if (total !== source.bytes) throw new Error("Archive byte count differs from pinned metadata");
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const hexDigest = async algorithm => [...new Uint8Array(await crypto.subtle.digest(algorithm, bytes))]
      .map(byte => byte.toString(16).padStart(2, "0")).join("");
    const sha1 = await hexDigest("SHA-1"), sha256 = await hexDigest("SHA-256");
    // CRITICAL: no ZIP parser, allocation, recovery record or member action on a
    // mismatch. SHA-256 is locally measured, not a rightsholder signature.
    if (sha1 !== source.sha1) throw new Error(`SHA-1 mismatch — got ${sha1}, expected ${source.sha1}; SHA-256 ${sha256}. Nothing unpacked.`);
    const entries = [], names = new Set();
    let expanded = 0;
    const members = unzip(bytes, { filter(file) {
      const { name, originalSize } = file;
      expanded += originalSize;
      const key = name.replace(/\/$/u, "").toLowerCase();
      if (entries.length >= CASE_ZIP_LIMITS.entries || !Number.isSafeInteger(originalSize) || originalSize < 0 || expanded > CASE_ZIP_LIMITS.expanded ||
          !name || /[\u0000-\u001f\\]/u.test(name) || name.startsWith("/") || /^[a-z]:/iu.test(name) || name.split("/").includes("..") || names.has(key)) {
        throw new Error("ZIP name, entry or expansion bound exceeded");
      }
      names.add(key);
      // RRR.DAT, music and other assets remain metadata-only. This is not an
      // arbitrary archive extractor; only bounded static-code/text candidates.
      const selected = originalSize <= CASE_ZIP_LIMITS.member && /\.(?:exe|com|sys|ovl|bat|txt|nfo|me)$/iu.test(name);
      entries.push({ name, bytes: originalSize, selected });
      return selected;
    } });
    if (!entries.length) throw new Error("ZIP contains no indexed entries");
    for (const row of entries) if (row.selected && members[row.name]?.byteLength !== row.bytes) throw new Error("ZIP member byte count mismatch");
    return { members, entries, verified: true, expected: source.sha1, sha1, sha256, src: source.fetchUrl };
  } finally { clearTimeout(timer); }
}
