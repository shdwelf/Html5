/** Bounded, user-triggered archive recovery. Hash equality is identity evidence,
 * not permission, malware safety, proof of encryption or a decryption result.
 * Only the caller's fixed canonical URL is requested; no mirror/session bypass.
 */
import { unzipSync } from "../vendor/fflate/browser.mjs";

export const CASE_ZIP_LIMITS = Object.freeze({
  archive: 16 * 1024 * 1024, expanded: 64 * 1024 * 1024,
  member: 8 * 1024 * 1024, entries: 256, timeoutMs: 30000,
});

/** Shared structural limits, NOT archive identity verification. Only selected
 * static-code/text members are inflated; data/images/music stay metadata-only. */
export function inspectCaseZip(bytes, { unzip = unzipSync } = {}) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 4 || bytes.byteLength > CASE_ZIP_LIMITS.archive) {
    throw new Error("ZIP exceeds the 16 MiB archive bound or is empty");
  }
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
    const selected = originalSize <= CASE_ZIP_LIMITS.member && /\.(?:exe|com|sys|ovl|bat|txt|nfo|me)$/iu.test(name);
    entries.push({ name, bytes: originalSize, selected });
    return selected;
  } });
  if (!entries.length) throw new Error("ZIP contains no indexed entries");
  for (const row of entries) if (row.selected && members[row.name]?.byteLength !== row.bytes) throw new Error("ZIP member byte count mismatch");
  return { members, entries };
}

/** A local drop is never archive-verified. Refuse large/unsupported containers
 * BEFORE arrayBuffer allocation or raw-COM routing. No fetch, RAR extraction,
 * new decoder or silent increase of the established ZIP/member limits. */
export async function readLocalCaseInput(file, { unzip = unzipSync } = {}) {
  if (!Number.isSafeInteger(file?.size) || file.size < 1 || file.size > CASE_ZIP_LIMITS.archive) {
    throw new Error("Local input exceeds the 16 MiB archive / 8 MiB raw-file limits or is empty. RAR containers are not supported; select a bounded extracted executable for static analysis.");
  }
  const prefix = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (/\.rar$/iu.test(file.name) || (prefix[0] === 0x52 && prefix[1] === 0x61 && prefix[2] === 0x72 && prefix[3] === 0x21 && prefix[4] === 0x1a && prefix[5] === 0x07)) {
    throw new Error("RAR container not supported by CASEFILES. Nothing unpacked or sent to the decompiler. Use an authorized, separately extracted bounded EXE; Ghidra-WASM analyzes code, it does not run the game.");
  }
  const zip = prefix[0] === 0x50 && prefix[1] === 0x4b;
  if (/\.zip$/iu.test(file.name) && !zip) throw new Error("ZIP extension does not match its header; nothing opened");
  if (!zip && file.size > CASE_ZIP_LIMITS.member) throw new Error("Raw input exceeds the 8 MiB member bound; nothing opened");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength !== file.size) throw new Error("Local input length changed; nothing opened");
  return zip ? { kind: "zip", ...inspectCaseZip(bytes, { unzip }), verified: false }
    : { kind: "raw", bytes, verified: false };
}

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
    const { members, entries } = inspectCaseZip(bytes, { unzip });
    return { members, entries, verified: true, expected: source.sha1, sha1, sha256, src: source.fetchUrl };
  } finally { clearTimeout(timer); }
}
