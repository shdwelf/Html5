export const MAX_RECOVERY_AUDIO_ATTACHMENTS = 8;
export const MAX_RECOVERY_AUDIO_BYTES = 4 * 1024 * 1024;

export type RecoveryAudioMime =
  | "audio/flac"
  | "audio/mpeg"
  | "audio/ogg"
  | "audio/wav";

/** Audio bytes are data, never executed or played automatically by the vault. */
export interface RecoveryAudioAttachment {
  /** Lowercase SHA-256 of the decoded bytes; also the stable deduplication ID. */
  id: string;
  name: string;
  mediaType: RecoveryAudioMime;
  sizeBytes: number;
  dataBase64: string;
  creator?: string;
  sourceUrl?: string;
  license?: string;
}

export interface RecoveryAudioProvenance {
  creator?: string;
  sourceUrl?: string;
  license?: string;
}

const MIME_EXTENSIONS: Record<RecoveryAudioMime, readonly string[]> = {
  "audio/flac": ["flac"],
  "audio/mpeg": ["mp3"],
  "audio/ogg": ["ogg", "oga"],
  "audio/wav": ["wav"],
};
const MAX_NAME_CHARS = 160;
const MAX_PROVENANCE_CHARS = 512;
const MAX_SOURCE_URL_CHARS = 2048;
const B64_BYTES_PER_CHAR = 4 / 3;

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let out = "";
  for (let i = start; i < start + length && i < bytes.length; i++)
    out += String.fromCharCode(bytes[i]);
  return out;
}

function containsBytes(bytes: Uint8Array, signature: Uint8Array, limit: number): boolean {
  const end = Math.min(bytes.length - signature.length, limit);
  for (let i = 0; i <= end; i++) {
    let match = true;
    for (let j = 0; j < signature.length; j++) {
      if (bytes[i + j] !== signature[j]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

function isMpegFrame(bytes: Uint8Array, offset: number): boolean {
  if (offset + 4 > bytes.length) return false;
  const a = bytes[offset], b = bytes[offset + 1], c = bytes[offset + 2];
  const version = (b >> 3) & 0x03;
  const layer = (b >> 1) & 0x03;
  const bitrate = (c >> 4) & 0x0f;
  const sampleRate = (c >> 2) & 0x03;
  return (
    a === 0xff &&
    (b & 0xe0) === 0xe0 &&
    version !== 0x01 &&
    layer !== 0 &&
    bitrate !== 0 &&
    bitrate !== 0x0f &&
    sampleRate !== 0x03
  );
}

/** Lightweight container sniffing; never trusts an input filename or MIME label. */
function sniffAudioMime(bytes: Uint8Array): RecoveryAudioMime | null {
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WAVE")
    return "audio/wav";
  if (bytes.length >= 4 && ascii(bytes, 0, 4) === "fLaC") return "audio/flac";
  if (bytes.length >= 32 && ascii(bytes, 0, 4) === "OggS") {
    const codecSignatures = [
      Uint8Array.from([1, 0x76, 0x6f, 0x72, 0x62, 0x69, 0x73]), // Vorbis
      new TextEncoder().encode("OpusHead"),
      new TextEncoder().encode("Speex   "),
    ];
    if (codecSignatures.some((signature) => containsBytes(bytes, signature, 64 * 1024)))
      return "audio/ogg";
    return null;
  }
  if (bytes.length >= 4) {
    let start = 0;
    if (ascii(bytes, 0, 3) === "ID3" && bytes.length >= 10) {
      const tagSize =
        ((bytes[6] & 0x7f) << 21) |
        ((bytes[7] & 0x7f) << 14) |
        ((bytes[8] & 0x7f) << 7) |
        (bytes[9] & 0x7f);
      start = Math.min(bytes.length, 10 + tagSize + ((bytes[5] & 0x10) ? 10 : 0));
    }
    const end = Math.min(bytes.length - 4, start + 16 * 1024);
    for (let i = start; i <= end; i++)
      if (isMpegFrame(bytes, i)) return "audio/mpeg";
  }
  return null;
}

function safeFilename(value: unknown, mediaType: RecoveryAudioMime): string {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_NAME_CHARS)
    throw new Error("Audio attachment needs a bounded filename.");
  const leaf = value.split(/[\\/]/u).pop() ?? "";
  const safe = leaf.replace(/[<>:"|?*\u0000-\u001f\u007f]/gu, "_").trim();
  if (!safe || safe === "." || safe === "..")
    throw new Error("Audio attachment filename is not usable.");
  const extension = safe.split(".").pop()?.toLowerCase() ?? "";
  if (!MIME_EXTENSIONS[mediaType].includes(extension))
    throw new Error("Audio filename extension does not match the detected audio format.");
  return safe;
}

function checkedProvenance(value: Record<string, unknown>): RecoveryAudioProvenance {
  const result: RecoveryAudioProvenance = {};
  if (value.creator !== undefined) {
    if (
      typeof value.creator !== "string" ||
      value.creator.length > MAX_PROVENANCE_CHARS ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value.creator)
    ) throw new Error("Audio creator attribution is invalid or too long.");
    if (value.creator.trim()) result.creator = value.creator.trim();
  }
  if (value.license !== undefined) {
    if (
      typeof value.license !== "string" ||
      value.license.length > 120 ||
      /[\u0000-\u001f\u007f]/u.test(value.license)
    ) throw new Error("Audio license note is invalid or too long.");
    if (value.license.trim()) result.license = value.license.trim();
  }
  if (value.sourceUrl !== undefined) {
    if (
      typeof value.sourceUrl !== "string" ||
      value.sourceUrl.length > MAX_SOURCE_URL_CHARS
    ) throw new Error("Audio source URL is invalid or too long.");
    if (value.sourceUrl.trim()) {
      let url: URL;
      try { url = new URL(value.sourceUrl.trim()); }
      catch { throw new Error("Audio source URL must be a valid HTTPS URL."); }
      if (url.protocol !== "https:" || url.username || url.password)
        throw new Error("Audio source URL must be HTTPS and contain no credentials.");
      result.sourceUrl = url.href;
    }
  }
  return result;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x1000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    const part = bytes.subarray(offset, Math.min(bytes.length, offset + chunk));
    binary += String.fromCharCode(...part);
  }
  return btoa(binary);
}

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function isCanonicalBase64(value: string): boolean {
  if (!value.length || value.length % 4 !== 0) return false;
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (i >= value.length - padding) {
      if (code !== 61) return false;
    } else if (!(
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57) ||
      code === 43 || code === 47
    )) return false;
  }
  if (padding === 2) {
    const bits = BASE64_ALPHABET.indexOf(value[value.length - 3]);
    return bits >= 0 && (bits & 0x0f) === 0;
  }
  if (padding === 1) {
    const bits = BASE64_ALPHABET.indexOf(value[value.length - 2]);
    return bits >= 0 && (bits & 0x03) === 0;
  }
  return true;
}

export function recoveryAudioBytes(attachment: RecoveryAudioAttachment): Uint8Array {
  if (
    typeof attachment.dataBase64 !== "string" ||
    attachment.dataBase64.length === 0 ||
    attachment.dataBase64.length > Math.ceil(MAX_RECOVERY_AUDIO_BYTES * B64_BYTES_PER_CHAR) + 4 ||
    !isCanonicalBase64(attachment.dataBase64)
  ) throw new Error("Audio attachment data is not canonical bounded Base64.");
  const padding = attachment.dataBase64.endsWith("==") ? 2 : attachment.dataBase64.endsWith("=") ? 1 : 0;
  const decodedLength = attachment.dataBase64.length / 4 * 3 - padding;
  if (decodedLength < 1 || decodedLength > MAX_RECOVERY_AUDIO_BYTES)
    throw new Error("Audio attachment decoded size exceeds its limit.");
  const bytes = new Uint8Array(decodedLength);
  const chunkChars = 0x1000; // multiple of four; bound each browser atob allocation
  let outputOffset = 0;
  try {
    for (let offset = 0; offset < attachment.dataBase64.length; offset += chunkChars) {
      const chunk = attachment.dataBase64.slice(offset, Math.min(attachment.dataBase64.length, offset + chunkChars));
      const binary = atob(chunk);
      for (let i = 0; i < binary.length; i++) bytes[outputOffset++] = binary.charCodeAt(i);
    }
  } catch {
    bytes.fill(0);
    throw new Error("Audio attachment data is not valid Base64.");
  }
  if (outputOffset !== decodedLength) {
    bytes.fill(0);
    throw new Error("Audio attachment decoded length is invalid.");
  }
  return bytes;
}

export async function recoveryAudioSha256(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("WebCrypto SHA-256 is required for audio attachments.");
  const input = new Uint8Array(new ArrayBuffer(bytes.length));
  input.set(bytes);
  try {
    const digest = new Uint8Array(await subtle.digest("SHA-256", input.buffer));
    return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  } finally {
    input.fill(0);
  }
}

export async function encodeRecoveryAudioFile(
  file: File,
  provenance: RecoveryAudioProvenance = {},
): Promise<RecoveryAudioAttachment> {
  if (!(file instanceof Blob) || file.size < 1 || file.size > MAX_RECOVERY_AUDIO_BYTES)
    throw new Error("Each audio attachment must be between 1 byte and 4 MiB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    const mediaType = sniffAudioMime(bytes);
    if (!mediaType) throw new Error("Audio file signature is unsupported or invalid.");
    const name = safeFilename(file.name, mediaType);
    const declared = file.type.toLowerCase().split(";")[0].trim();
    const aliases: Record<string, RecoveryAudioMime> = {
      "application/ogg": "audio/ogg",
      "audio/x-flac": "audio/flac",
      "audio/x-wav": "audio/wav",
      "audio/wave": "audio/wav",
    };
    const normalized: string = aliases[declared] ?? declared;
    if (normalized && normalized !== "application/octet-stream" && normalized !== mediaType)
      throw new Error("Declared audio MIME type does not match the file signature.");
    const attribution = checkedProvenance(provenance as Record<string, unknown>);
    return {
      id: await recoveryAudioSha256(bytes),
      name,
      mediaType,
      sizeBytes: bytes.length,
      dataBase64: bytesToBase64(bytes),
      ...attribution,
    };
  } finally {
    bytes.fill(0);
  }
}

export function validateRecoveryAudioAttachments(value: unknown): RecoveryAudioAttachment[] {
  if (!Array.isArray(value) || value.length > MAX_RECOVERY_AUDIO_ATTACHMENTS)
    throw new Error(`Expected an array of at most ${MAX_RECOVERY_AUDIO_ATTACHMENTS} audio attachments.`);
  let totalBytes = 0;
  const seen = new Set<string>();
  return value.map((entry, index) => {
    const fail = () => new Error(`Invalid audio attachment ${index + 1}; no records or files were imported.`);
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw fail();
    const row = entry as Record<string, unknown>;
    const keys = Object.keys(row).sort().join(",");
    const baseKeys = "dataBase64,id,mediaType,name,sizeBytes";
    const allowed = new Set(["dataBase64", "id", "mediaType", "name", "sizeBytes", "creator", "sourceUrl", "license"]);
    if (Object.keys(row).some((key) => !allowed.has(key)) ||
        ![baseKeys, "creator,dataBase64,id,mediaType,name,sizeBytes", "dataBase64,id,license,mediaType,name,sizeBytes", "dataBase64,id,mediaType,name,sizeBytes,sourceUrl", "creator,dataBase64,id,license,mediaType,name,sizeBytes", "creator,dataBase64,id,mediaType,name,sizeBytes,sourceUrl", "dataBase64,id,license,mediaType,name,sizeBytes,sourceUrl", "creator,dataBase64,id,license,mediaType,name,sizeBytes,sourceUrl"].includes(keys))
      throw fail();
    if (
      typeof row.id !== "string" || !/^[a-f0-9]{64}$/u.test(row.id) || seen.has(row.id) ||
      typeof row.mediaType !== "string" || !Object.prototype.hasOwnProperty.call(MIME_EXTENSIONS, row.mediaType) ||
      !Number.isSafeInteger(row.sizeBytes) || Number(row.sizeBytes) < 1 || Number(row.sizeBytes) > MAX_RECOVERY_AUDIO_BYTES
    ) throw fail();
    let name: string;
    try { name = safeFilename(row.name, row.mediaType as RecoveryAudioMime); }
    catch { throw fail(); }
    let attribution: RecoveryAudioProvenance;
    try { attribution = checkedProvenance(row); }
    catch { throw fail(); }
    const attachment: RecoveryAudioAttachment = {
      id: row.id,
      name,
      mediaType: row.mediaType as RecoveryAudioMime,
      sizeBytes: Number(row.sizeBytes),
      dataBase64: typeof row.dataBase64 === "string" ? row.dataBase64 : "",
      ...attribution,
    };
    let bytes: Uint8Array;
    try { bytes = recoveryAudioBytes(attachment); }
    catch { throw fail(); }
    const signature = sniffAudioMime(bytes);
    const valid = bytes.length === attachment.sizeBytes && signature === attachment.mediaType;
    bytes.fill(0);
    if (!valid) throw fail();
    if (totalBytes + attachment.sizeBytes > MAX_RECOVERY_AUDIO_BYTES) throw fail();
    totalBytes += attachment.sizeBytes;
    seen.add(attachment.id);
    return attachment;
  });
}

export async function verifyRecoveryAudioAttachments(
  attachments: RecoveryAudioAttachment[],
): Promise<void> {
  for (const attachment of attachments) {
    const bytes = recoveryAudioBytes(attachment);
    try {
      if (await recoveryAudioSha256(bytes) !== attachment.id)
        throw new Error("Audio attachment hash mismatch; no records or files were imported.");
    } finally {
      bytes.fill(0);
    }
  }
}

export function mergeRecoveryAudioAttachments(
  current: RecoveryAudioAttachment[],
  incoming: RecoveryAudioAttachment[],
): RecoveryAudioAttachment[] {
  const before = validateRecoveryAudioAttachments(current);
  const fresh = validateRecoveryAudioAttachments(incoming);
  const byId = new Map(before.map((item) => [item.id, item]));
  const added: RecoveryAudioAttachment[] = [];
  for (const item of fresh) {
    const existing = byId.get(item.id);
    if (existing) {
      if (existing.dataBase64 !== item.dataBase64 || existing.sizeBytes !== item.sizeBytes)
        throw new Error("Audio attachment hash conflict; session unchanged.");
      continue;
    }
    byId.set(item.id, item);
    added.push(item);
  }
  if (before.length + added.length > MAX_RECOVERY_AUDIO_ATTACHMENTS ||
      [...byId.values()].reduce((sum, item) => sum + item.sizeBytes, 0) > MAX_RECOVERY_AUDIO_BYTES)
    throw new Error("Merged audio attachments exceed the 8-file / 4 MiB session limits; session unchanged.");
  return [...added, ...before];
}
