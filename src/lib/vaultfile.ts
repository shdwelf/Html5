// Encrypted vault file exchange + standalone offline decryptor.
//
// Format (version 1), also understood by the generated decryptor page:
//
//   haiku-vault-v1.<base64( 0x01 | salt(16) | iv(12) | ciphertext+tag )>
//
// V1/v2 key: PBKDF2-HMAC-SHA256, 120,000 iterations; v3 has its own
// fixed 600,000-iteration PBKDF2 profile. All derive 32 bytes for AES-256-GCM.
// Passwords must be explicit and independent of public art IDs. Salt and IV
// are freshly generated for every new file. V1/v2 use @noble; v3 derives with
// asynchronous native WebCrypto. The emitted standalone decryptor supports v1.

import { gcm } from "@noble/ciphers/aes.js";
import { pbkdf2 } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { randomBytes } from "./rngBytes";
import { download } from "./fileDownload";
import { vaultDecryptorRuntime } from "./vaultDecryptor";

export const VAULT_FILE_MAGIC = "haiku-vault-v1.";
export const VAULT_FILE_V2_MAGIC = "haiku-vault-v2.";
export const VAULT_FILE_V3_MAGIC = "haiku-vault-v3.";
export const VAULT_FILE_V3_PARITY_MAGIC = "haiku-vault-v3-parity.";
export const PBKDF2_ITERATIONS = 120_000; // v1/v2 compatibility
// OWASP Password Storage Cheat Sheet recommends 600,000 PBKDF2-HMAC-SHA256 iterations.
// https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
export const PBKDF2_V3_ITERATIONS = 600_000;
export const MAX_VAULT_JSON_BYTES = 16 * 1024 * 1024;
export const MAX_VAULT_PASSWORD_CHARACTERS = 1024;

/** Required explicit password; never normalize its bytes or try fallback keys. */
export function requireVaultPassword(
  password: string,
  forEncryption = false,
): void {
  if (
    typeof password !== "string" ||
    !password.trim() ||
    password.length > MAX_VAULT_PASSWORD_CHARACTERS
  ) {
    throw new Error(
      "An explicit nonempty vault password of at most 1024 characters is required.",
    );
  }
  if (forEncryption && password.trim().toLowerCase() === "default-vault-key") {
    throw new Error(
      "The known historical default key is forbidden for new encryption.",
    );
  }
}

const V2_FRAME_MAGIC = new Uint8Array([0x48, 0x56, 0x32, 0x00]);
const V3_FRAME_MAGIC = new Uint8Array([0x48, 0x56, 0x33, 0x00]);
const V2_FRAME_HEADER_BYTES = 9;
const V3_PARITY_BLOCK_BYTES = 64 * 1024;
const V3_PARITY_HEADER_BYTES = 56;
const V3_PARITY_MAX_BYTES = 96 * 1024 * 1024;
const V3_PARITY_MAX_BLOCKS = 1024;
const V3_PARITY_MAX_PACKETS = 2048;
const V3_PARITY_C = 0.1;
const V3_PARITY_DELTA = 0.5;
const V2_CODEC_NONE = 0;
const V2_CODEC_7Z_LZMA2 = 1;
const V2_MAX_JSON_BYTES = MAX_VAULT_JSON_BYTES;
const V2_MAX_ARCHIVE_BYTES = 32 * 1024 * 1024;
let sevenZipPromise: Promise<import("7z-wasm").SevenZipModule> | null = null;
let sevenZipOutput: string[] = [];
let sevenZipRunId = 0;

export type VaultFileV2Compression = "none" | "lzma2" | "auto";

export interface VaultFileV2Options {
  /** `auto` keeps the LZMA2 archive only when it is smaller than the JSON. */
  compression?: VaultFileV2Compression;
  /** 7z/LZMA2 effort 0..9, default 5. Even level 0 is an LZMA2 7z member. */
  lzma2Level?: number;
  /** Optional 7z Delta prefilter stride 1..256, applied before LZMA2. */
  deltaDistance?: number;
  /** Deterministic test hooks; omit both in production to use fresh randomness. */
  salt?: Uint8Array;
  iv?: Uint8Array;
}

export interface VaultFileV3Options extends VaultFileV2Options {
  /** Deterministic test hook only; production uses four secure random bytes. */
  paritySeed?: number;
}

export interface VaultFileV3Bundle {
  /** Independent AES-GCM authenticated v3 envelope. */
  envelope: string;
  /** Separate, bounded systematic-LT recovery sidecar for the envelope bytes. */
  paritySidecar: string;
}

function deriveKey(password: string, salt: Uint8Array): Uint8Array {
  requireVaultPassword(password);
  const bytes = new TextEncoder().encode(password);
  try {
    return pbkdf2(sha256, bytes, salt, { c: PBKDF2_ITERATIONS, dkLen: 32 });
  } finally {
    bytes.fill(0);
  }
}

function requireV3Password(password: string, forEncryption = false): void {
  requireVaultPassword(password, forEncryption);
  if (password.length < 16)
    throw new Error("A v3 vault password of at least 16 characters is required.");
}

async function deriveV3Key(password: string, salt: Uint8Array): Promise<Uint8Array> {
  requireV3Password(password);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle)
    throw new Error("WebCrypto PBKDF2 is required for v3 vault files; use a secure browser context.");
  const bytes = new TextEncoder().encode(password);
  const saltBytes = new Uint8Array(new ArrayBuffer(salt.length));
  saltBytes.set(salt);
  try {
    const material = await subtle.importKey("raw", bytes, "PBKDF2", false, ["deriveBits"]);
    const derived = await subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: saltBytes.buffer, iterations: PBKDF2_V3_ITERATIONS },
      material,
      256,
    );
    return new Uint8Array(derived);
  } finally {
    bytes.fill(0);
    saltBytes.fill(0);
  }
}

function toB64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromB64(b64: string): Uint8Array {
  if (!b64.length || b64.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/u.test(b64))
    throw new Error("Canonical padded Base64 required.");
  const bin = atob(b64);
  if (btoa(bin) !== b64) throw new Error("Noncanonical Base64.");
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function jsonBytes(value: unknown): Uint8Array {
  const serialized = JSON.stringify(value, null, 2);
  if (serialized === undefined)
    throw new TypeError("Vault payload is not JSON-serialisable.");
  if (serialized.length > MAX_VAULT_JSON_BYTES)
    throw new Error("JSON payload exceeds the size limit.");
  const bytes = new TextEncoder().encode(serialized);
  if (bytes.length > MAX_VAULT_JSON_BYTES)
    throw new Error("JSON payload exceeds the size limit.");
  return bytes;
}

/** Encrypt bounded JSON in the interoperable v1 layout; fresh mandatory CSPRNG. */
export function encryptVaultFile(value: unknown, password: string): string {
  requireVaultPassword(password, true);
  const plaintext = jsonBytes(value);
  let key: Uint8Array | undefined;
  try {
    const salt = randomBytes(16),
      iv = randomBytes(12);
    key = deriveKey(password, salt);
    const ct = gcm(key, iv).encrypt(plaintext);
    const packed = new Uint8Array(29 + ct.length);
    packed[0] = 1;
    packed.set(salt, 1);
    packed.set(iv, 17);
    packed.set(ct, 29);
    return VAULT_FILE_MAGIC + toB64(packed);
  } finally {
    key?.fill(0);
    plaintext.fill(0);
  }
}

/** Authenticate v1 before fatal UTF-8/JSON decoding. Bare v1 bodies stay readable. */
export function decryptVaultFile(blob: string, password: string): unknown {
  requireVaultPassword(password);
  const maxBody = Math.ceil((29 + 16 + MAX_VAULT_JSON_BYTES) / 3) * 4;
  if (
    typeof blob !== "string" ||
    blob.length > maxBody + VAULT_FILE_MAGIC.length + 2
  )
    throw new Error("Vault file exceeds the v1 size limit.");
  const trimmed = blob.trim();
  const body = trimmed.startsWith(VAULT_FILE_MAGIC)
    ? trimmed.slice(VAULT_FILE_MAGIC.length)
    : trimmed;
  if (body.length > maxBody)
    throw new Error("Vault file exceeds the v1 size limit.");
  let packed: Uint8Array;
  try {
    packed = fromB64(body);
  } catch {
    throw new Error("Not a canonical haiku-vault-v1 file.");
  }
  if (packed[0] !== 1 || packed.length < 46)
    throw new Error("Not a haiku-vault-v1 file.");
  const key = deriveKey(password, packed.slice(1, 17));
  let plain: Uint8Array | undefined;
  try {
    plain = gcm(key, packed.slice(17, 29)).decrypt(packed.slice(29));
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(plain));
  } finally {
    key.fill(0);
    plain?.fill(0);
  }
}

async function loadSevenZip(): Promise<import("7z-wasm").SevenZipModule> {
  if (!sevenZipPromise) {
    sevenZipPromise = (async () => {
      const nodeProcess = (
        globalThis as { process?: { versions?: { node?: string } } }
      ).process;
      const nodePackage = ["7z", "-wasm"].join("");
      const module = nodeProcess?.versions?.node
        ? await import(/* @vite-ignore */ nodePackage)
        : await import(
            /* @vite-ignore */ new URL(
              "./vendor/7z-wasm/7zz.es6.js",
              document.baseURI,
            ).href
          );
      return module.default({
        print: (line: string) => sevenZipOutput.push(line),
        printErr: () => {},
      });
    })();
  }
  return sevenZipPromise;
}

function runSevenZip(
  sevenZip: import("7z-wasm").SevenZipModule,
  args: string[],
): string[] {
  const output: string[] = [];
  const previousOutput = sevenZipOutput;
  sevenZipOutput = output;
  try {
    sevenZip.callMain(args);
  } finally {
    sevenZipOutput = previousOutput;
  }
  return output;
}

function removeSevenZipTree(
  fs: import("7z-wasm").FileSystem,
  path: string,
): void {
  let entries: string[];
  try {
    entries = fs.readdir(path);
  } catch {
    return;
  }
  for (const name of entries) {
    if (name === "." || name === "..") continue;
    const child = `${path}/${name}`;
    const stat = fs.lstat(child);
    if (fs.isDir(stat.mode) && !fs.isLink(stat.mode))
      removeSevenZipTree(fs, child);
    else fs.unlink(child);
  }
  fs.rmdir(path);
}

function validateSevenZipMemberListing(
  output: string[],
  expectedBytes: number,
): void {
  const text = output.join("\n").trim();
  const records = text
    .split(/\n\s*\n/)
    .map((record) => record.trim())
    .filter(Boolean);
  if (records.length !== 1) {
    throw new Error(
      "Invalid 7z/LZMA2 payload; the archive must list exactly one member.",
    );
  }
  const fields = new Map<string, string>();
  for (const line of records[0].split(/\r?\n/)) {
    const separator = line.indexOf(" = ");
    if (separator <= 0) throw new Error("Invalid 7z/LZMA2 member listing.");
    const key = line.slice(0, separator);
    if (fields.has(key)) throw new Error("Invalid 7z/LZMA2 member listing.");
    fields.set(key, line.slice(separator + 3));
  }
  const memberSize = Number(fields.get("Size"));
  const method = fields.get("Method") ?? "";
  // Only the standard 7z LZMA2 coder, optionally preceded by a Delta filter,
  // belongs to codec 1. A different 7z method needs a new authenticated codec
  // ID and a reader/version plan, not a silent substitution in existing v2.
  const chain = /^LZMA2(?::[0-9]+[kmg]?)?(?: Delta:(\d{1,3}))?$/.exec(method);
  const delta = Number(chain?.[1]);
  if (
    !chain ||
    (chain[1] !== undefined && (delta < 1 || delta > 256)) ||
    fields.get("Path") !== "payload.json" ||
    fields.get("Folder") === "+" ||
    fields.has("Symbolic Link") ||
    fields.has("Hard Link") ||
    !Number.isSafeInteger(memberSize) ||
    memberSize !== expectedBytes ||
    memberSize > V2_MAX_JSON_BYTES
  ) {
    throw new Error(
      "Invalid 7z/LZMA2 payload; expected one bounded regular payload.json member.",
    );
  }
}

async function compressJsonWithLzma2(
  json: Uint8Array,
  level: number,
  deltaDistance?: number,
): Promise<Uint8Array> {
  const sevenZip = await loadSevenZip();
  const runRoot = `/hv2-compress-${sevenZipRunId++}`;
  const inputPath = `${runRoot}/payload.json`;
  const archivePath = `${runRoot}/payload.7z`;
  const fs = sevenZip.FS;
  fs.mkdir(runRoot);
  try {
    fs.writeFile(inputPath, json);
    runSevenZip(sevenZip, [
      "a",
      "-t7z",
      "-m0=LZMA2",
      // 7z's coder order is decoder-first: LZMA2 then optional Delta.
      ...(deltaDistance === undefined ? [] : [`-m1=Delta:${deltaDistance}`]),
      `-mx=${level}`,
      "-md=8m",
      "-mmt=1",
      "-mtc=off",
      "-mta=off",
      "-mtm=off",
      "-bd",
      "-bso0",
      "-bsp0",
      "-bse0",
      archivePath,
      inputPath,
    ]);
    const archive = fs.readFile(archivePath);
    if (archive.byteLength > V2_MAX_ARCHIVE_BYTES) {
      throw new Error("LZMA2 archive exceeds the v2 size limit.");
    }
    return new Uint8Array(archive);
  } finally {
    removeSevenZipTree(fs, runRoot);
  }
}

async function decompressJsonWithLzma2(
  archive: Uint8Array,
  expectedBytes: number,
): Promise<Uint8Array> {
  if (archive.byteLength > V2_MAX_ARCHIVE_BYTES) {
    throw new Error("LZMA2 archive exceeds the v2 size limit.");
  }
  const sevenZip = await loadSevenZip();
  const runRoot = `/hv2-decompress-${sevenZipRunId++}`;
  const archivePath = `${runRoot}/payload.7z`;
  const outputDir = `${runRoot}/out`;
  const outputPath = `${outputDir}/payload.json`;
  const fs = sevenZip.FS;
  fs.mkdir(runRoot);
  fs.mkdir(outputDir);
  try {
    fs.writeFile(archivePath, archive);
    const listing = runSevenZip(sevenZip, [
      "l",
      "-slt",
      "-ba",
      "-sccUTF-8",
      "-bd",
      "-bso1",
      "-bsp0",
      "-bse0",
      archivePath,
    ]);
    validateSevenZipMemberListing(listing, expectedBytes);
    runSevenZip(sevenZip, [
      "x",
      "-y",
      "-bd",
      "-bso0",
      "-bsp0",
      "-bse0",
      `-o${outputDir}`,
      archivePath,
    ]);
    const extracted = fs
      .readdir(outputDir)
      .filter((name) => name !== "." && name !== "..");
    if (extracted.length !== 1 || extracted[0] !== "payload.json") {
      throw new Error(
        "Invalid 7z/LZMA2 payload; the archive must contain only payload.json.",
      );
    }
    const lstat = fs.lstat(outputPath);
    if (fs.isLink(lstat.mode) || !fs.isFile(lstat.mode)) {
      throw new Error("The v2 LZMA2 payload must be a regular file.");
    }
    const stat = fs.stat(outputPath);
    if (stat.size !== expectedBytes || stat.size > V2_MAX_JSON_BYTES) {
      throw new Error(
        "The v2 LZMA2 payload length does not match its authenticated header.",
      );
    }
    return new Uint8Array(fs.readFile(outputPath));
  } finally {
    removeSevenZipTree(fs, runRoot);
  }
}

function makeV2Frame(
  codec: number,
  originalBytes: number,
  payload: Uint8Array,
): Uint8Array {
  const frame = new Uint8Array(V2_FRAME_HEADER_BYTES + payload.length);
  frame.set(V2_FRAME_MAGIC, 0);
  frame[4] = codec;
  new DataView(frame.buffer).setUint32(5, originalBytes, false);
  frame.set(payload, V2_FRAME_HEADER_BYTES);
  return frame;
}

/** Encrypt JSON into the opt-in v2 envelope; v1 remains unchanged and readable. */
export async function encryptVaultFileV2(
  value: unknown,
  password: string,
  options: VaultFileV2Options = {},
): Promise<string> {
  requireVaultPassword(password, true);
  const mode = options.compression ?? "auto";
  if (!["none", "lzma2", "auto"].includes(mode))
    throw new Error("Unsupported v2 compression mode.");
  const level = options.lzma2Level ?? 5;
  const deltaDistance = options.deltaDistance;
  if (!Number.isInteger(level) || level < 0 || level > 9) {
    throw new RangeError("v2 LZMA2 level must be an integer from 0 through 9.");
  }
  if (
    deltaDistance !== undefined &&
    (!Number.isInteger(deltaDistance) ||
      deltaDistance < 1 ||
      deltaDistance > 256)
  ) {
    throw new RangeError(
      "v2 Delta distance must be an integer from 1 through 256.",
    );
  }
  if (
    mode === "none" &&
    (options.lzma2Level !== undefined || deltaDistance !== undefined)
  ) {
    throw new Error("v2 raw JSON mode cannot use LZMA2 or Delta options.");
  }

  const json = jsonBytes(value);
  let key: Uint8Array | undefined,
    frame: Uint8Array | undefined,
    archive: Uint8Array | undefined;
  try {
    let codec = V2_CODEC_NONE;
    let payload = json;
    if (mode !== "none") {
      archive = await compressJsonWithLzma2(json, level, deltaDistance);
      if (mode === "lzma2" || archive.byteLength < json.byteLength) {
        codec = V2_CODEC_7Z_LZMA2;
        payload = archive;
      }
    }
    const salt = options.salt ? new Uint8Array(options.salt) : randomBytes(16);
    const iv = options.iv ? new Uint8Array(options.iv) : randomBytes(12);
    if (salt.length !== 16 || iv.length !== 12)
      throw new Error("Invalid v2 salt or IV length.");
    key = deriveKey(password, salt);
    frame = makeV2Frame(codec, json.byteLength, payload);
    const ciphertext = gcm(key, iv).encrypt(frame);
    const packed = new Uint8Array(salt.length + iv.length + ciphertext.length);
    packed.set(salt, 0);
    packed.set(iv, salt.length);
    packed.set(ciphertext, salt.length + iv.length);
    return VAULT_FILE_V2_MAGIC + toB64(packed);
  } finally {
    key?.fill(0);
    frame?.fill(0);
    json.fill(0);
    archive?.fill(0);
  }
}

/** Decrypt and authenticate a v2 file, then unpack its optional 7z/LZMA2 frame. */
export async function decryptVaultFileV2(
  blob: string,
  password: string,
): Promise<unknown> {
  requireVaultPassword(password);
  if (
    typeof blob !== "string" ||
    blob.length >
      Math.ceil(
        (16 + 12 + 16 + V2_FRAME_HEADER_BYTES + V2_MAX_ARCHIVE_BYTES) / 3,
      ) *
        4 +
        VAULT_FILE_V2_MAGIC.length +
        2
  )
    throw new Error("Vault file exceeds the v2 size limit.");
  const trimmed = blob.trim();
  if (!trimmed.startsWith(VAULT_FILE_V2_MAGIC))
    throw new Error("Not a haiku-vault-v2 file.");
  const body = trimmed.slice(VAULT_FILE_V2_MAGIC.length);
  const maxPacked = 16 + 12 + 16 + V2_FRAME_HEADER_BYTES + V2_MAX_ARCHIVE_BYTES;
  if (body.length > Math.ceil(maxPacked / 3) * 4)
    throw new Error("Vault file exceeds the v2 size limit.");
  let packed: Uint8Array;
  try {
    packed = fromB64(body);
  } catch {
    throw new Error("Vault body is not valid Base64.");
  }
  if (packed.length < 16 + 12 + 16 + V2_FRAME_HEADER_BYTES) {
    throw new Error("Vault body is too short for v2.");
  }
  const salt = packed.slice(0, 16);
  const iv = packed.slice(16, 28);
  const ciphertext = packed.slice(28);
  let frame: Uint8Array;
  try {
    const key = deriveKey(password, salt);
    try {
      frame = gcm(key, iv).decrypt(ciphertext);
    } finally {
      key.fill(0);
    }
  } catch {
    throw new Error(
      "Vault authentication failed (wrong password or tampered data).",
    );
  }
  let payload: Uint8Array | undefined, json: Uint8Array | undefined;
  try {
    if (
      frame.length < V2_FRAME_HEADER_BYTES ||
      !V2_FRAME_MAGIC.every((byte, index) => frame[index] === byte)
    ) {
      throw new Error("Authenticated v2 frame header is invalid.");
    }
    const codec = frame[4];
    const expectedBytes = new DataView(
      frame.buffer,
      frame.byteOffset,
      frame.byteLength,
    ).getUint32(5, false);
    if (expectedBytes > V2_MAX_JSON_BYTES)
      throw new Error("JSON payload exceeds the v2 size limit.");
    payload = frame.slice(V2_FRAME_HEADER_BYTES);
    if (codec === V2_CODEC_NONE) {
      if (payload.byteLength !== expectedBytes)
        throw new Error("The v2 payload length does not match its header.");
      json = payload;
    } else if (codec === V2_CODEC_7Z_LZMA2) {
      json = await decompressJsonWithLzma2(payload, expectedBytes);
    } else {
      throw new Error(`Unsupported v2 compression codec ${codec}.`);
    }
    try {
      return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(json));
    } catch {
      throw new Error("Decrypted v2 payload is not valid JSON.");
    }
  } finally {
    frame.fill(0);
    payload?.fill(0);
    json?.fill(0);
  }
}

function makeV3Frame(codec: number, originalLength: number, payload: Uint8Array): Uint8Array {
  if (originalLength > 0xffffffff) throw new Error("Vault payload length is not representable.");
  const frame = new Uint8Array(V2_FRAME_HEADER_BYTES + payload.length);
  frame.set(V3_FRAME_MAGIC, 0);
  frame[4] = codec;
  new DataView(frame.buffer).setUint32(5, originalLength, false);
  frame.set(payload, V2_FRAME_HEADER_BYTES);
  return frame;
}

function v3RobustSolitonCdf(blockCount: number): number[] {
  const R = Math.max(1, V3_PARITY_C * Math.log(blockCount / V3_PARITY_DELTA) * Math.sqrt(blockCount));
  const pivot = Math.max(1, Math.floor(blockCount / R));
  const weights = new Array<number>(blockCount);
  weights[0] = 1 / blockCount;
  for (let degree = 2; degree <= blockCount; degree++)
    weights[degree - 1] = 1 / (degree * (degree - 1));
  for (let index = 0; index < Math.min(pivot - 1, blockCount); index++)
    weights[index] += R / ((index + 1) * blockCount);
  if (pivot - 1 < blockCount)
    weights[pivot - 1] += Math.max(0, (R * Math.log(R / V3_PARITY_DELTA)) / blockCount);
  const total = weights.reduce((sum, value) => sum + value, 0);
  let cumulative = 0;
  return weights.map((weight) => (cumulative = Math.min(1, cumulative + weight / total)));
}

function createV3ParitySidecar(envelope: string, seed?: number): string {
  const source = new TextEncoder().encode(envelope);
  const blockCount = Math.ceil(source.length / V3_PARITY_BLOCK_BYTES);
  if (blockCount < 1 || blockCount > V3_PARITY_MAX_BLOCKS)
    throw new Error("Vault v3 envelope exceeds the LT parity block limit.");
  const extraPackets = Math.max(8, blockCount);
  const packetCount = blockCount + extraPackets;
  const minimumBytes = V3_PARITY_HEADER_BYTES + packetCount * (V3_PARITY_BLOCK_BYTES + 42);
  if (packetCount > V3_PARITY_MAX_PACKETS || minimumBytes > V3_PARITY_MAX_BYTES)
    throw new Error("Vault v3 LT sidecar would exceed its size limits.");
  let packetSeed: number;
  if (seed === undefined) {
    const random = randomBytes(4);
    packetSeed = new DataView(random.buffer, random.byteOffset, random.byteLength).getUint32(0, false);
    random.fill(0);
  } else {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
      throw new RangeError("The deterministic LT seed must be an unsigned 32-bit integer.");
    packetSeed = seed;
  }

  const blocks: Uint8Array[] = [];
  for (let index = 0; index < blockCount; index++) {
    const block = new Uint8Array(V3_PARITY_BLOCK_BYTES);
    block.set(source.subarray(index * V3_PARITY_BLOCK_BYTES, Math.min(source.length, (index + 1) * V3_PARITY_BLOCK_BYTES)));
    blocks.push(block);
  }
  const packets: Array<{ indices: number[]; payload: Uint8Array }> = [];
  for (let index = 0; index < blockCount; index++)
    packets.push({ indices: [index], payload: new Uint8Array(blocks[index]) });

  let state = packetSeed | 0;
  const nextRandom = () => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return state / 2147483647;
  };
  const cdf = v3RobustSolitonCdf(blockCount);
  for (let packet = 0; packet < extraPackets; packet++) {
    const sample = nextRandom();
    let degree = cdf.findIndex((value) => sample <= value) + 1;
    if (degree <= 0) degree = blockCount;
    degree = Math.min(degree, blockCount);
    const chosen = new Set<number>();
    while (chosen.size < degree)
      chosen.add(Math.min(blockCount - 1, Math.floor(nextRandom() * blockCount)));
    const indices = Array.from(chosen).sort((a, b) => a - b);
    const payload = new Uint8Array(V3_PARITY_BLOCK_BYTES);
    for (const sourceIndex of indices) {
      const sourceBlock = blocks[sourceIndex];
      for (let offset = 0; offset < payload.length; offset++) payload[offset] ^= sourceBlock[offset];
    }
    packets.push({ indices, payload });
  }

  const expectedBytes = V3_PARITY_HEADER_BYTES + packets.reduce(
    (sum, packet) => sum + 8 + 2 + packet.indices.length * 4 + V3_PARITY_BLOCK_BYTES + 32,
    0,
  );
  if (expectedBytes > V3_PARITY_MAX_BYTES)
    throw new Error("Vault v3 LT sidecar would exceed its size limits.");
  const sidecar = new Uint8Array(expectedBytes);
  sidecar.set([0x48, 0x56, 0x33, 0x50, 1, 0, 0, 0], 0); // "HV3P", format 1, reserved zeroes
  sidecar.set(sha256(source), 8);
  const view = new DataView(sidecar.buffer);
  view.setUint32(40, source.length, false);
  view.setUint32(44, V3_PARITY_BLOCK_BYTES, false);
  view.setUint32(48, blockCount, false);
  view.setUint32(52, packetCount, false);
  let offset = V3_PARITY_HEADER_BYTES;
  for (let packetId = 0; packetId < packets.length; packetId++) {
    const packet = packets[packetId];
    const bodyLength = 2 + packet.indices.length * 4 + V3_PARITY_BLOCK_BYTES;
    view.setUint32(offset, packetId, false);
    view.setUint32(offset + 4, bodyLength + 32, false);
    offset += 8;
    const bodyStart = offset;
    view.setUint16(offset, packet.indices.length, false);
    offset += 2;
    for (const index of packet.indices) {
      view.setUint32(offset, index, false);
      offset += 4;
    }
    sidecar.set(packet.payload, offset);
    offset += V3_PARITY_BLOCK_BYTES;
    sidecar.set(sha256(sidecar.subarray(bodyStart, offset)), offset);
    offset += 32;
  }
  if (offset !== sidecar.length) throw new Error("Internal v3 parity sidecar length mismatch.");
  for (const block of blocks) block.fill(0);
  for (const packet of packets) packet.payload.fill(0);
  source.fill(0);
  const encoded = toB64(sidecar);
  sidecar.fill(0);
  return VAULT_FILE_V3_PARITY_MAGIC + encoded;
}

function decodeV3ParitySidecar(sidecarText: string): string {
  if (typeof sidecarText !== "string" || !sidecarText.startsWith(VAULT_FILE_V3_PARITY_MAGIC))
    throw new Error("Not a haiku-vault-v3 parity sidecar.");
  const body = sidecarText.slice(VAULT_FILE_V3_PARITY_MAGIC.length);
  const maxB64 = Math.ceil(V3_PARITY_MAX_BYTES / 3) * 4;
  if (body.length > maxB64) throw new Error("Vault v3 parity sidecar exceeds the size limit.");
  let bytes: Uint8Array;
  try { bytes = fromB64(body); } catch { throw new Error("Vault v3 parity sidecar is not canonical Base64."); }
  try {
    if (bytes.length < V3_PARITY_HEADER_BYTES ||
      bytes[0] !== 0x48 || bytes[1] !== 0x56 || bytes[2] !== 0x33 || bytes[3] !== 0x50 ||
      bytes[4] !== 1 || bytes[5] !== 0 || bytes[6] !== 0 || bytes[7] !== 0)
      throw new Error("Unsupported v3 parity sidecar header.");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const originalLength = view.getUint32(40, false);
    const blockSize = view.getUint32(44, false);
    const blockCount = view.getUint32(48, false);
    const packetCount = view.getUint32(52, false);
    const expectedBlocks = Math.ceil(originalLength / V3_PARITY_BLOCK_BYTES);
    const expectedExtras = Math.max(8, blockCount);
    if (!originalLength || blockSize !== V3_PARITY_BLOCK_BYTES || blockCount !== expectedBlocks ||
      blockCount < 1 || blockCount > V3_PARITY_MAX_BLOCKS || packetCount !== blockCount + expectedExtras ||
      packetCount > V3_PARITY_MAX_PACKETS)
      throw new Error("Invalid v3 parity sidecar dimensions.");

    const packets: Array<{ indices: number[]; degree: number; payload: Uint8Array }> = [];
    let offset = V3_PARITY_HEADER_BYTES;
    let previousPacketId = -1;
    while (offset < bytes.length) {
      if (offset + 8 > bytes.length) break; // incomplete final record header is an erasure
      const packetId = view.getUint32(offset, false);
      const recordLength = view.getUint32(offset + 4, false);
      offset += 8;
      if (packetId <= previousPacketId || packetId >= packetCount)
        throw new Error("Invalid or duplicate v3 parity packet ID.");
      previousPacketId = packetId;
      if (recordLength > bytes.length - offset) break; // incomplete final packet is an erasure
      if (recordLength < 2 + blockSize + 32)
        throw new Error("Invalid v3 parity record length.");
      const bodyStart = offset;
      const bodyEnd = offset + recordLength - 32;
      const digest = sha256(bytes.subarray(bodyStart, bodyEnd));
      let digestDifference = 0;
      for (let index = 0; index < digest.length; index++)
        digestDifference |= digest[index] ^ bytes[bodyEnd + index];
      if (digestDifference !== 0) {
        offset += recordLength; // damaged packet; skip it and let LT recover the erasure
        continue;
      }
      const degree = view.getUint16(offset, false);
      offset += 2;
      if (degree < 1 || degree > blockCount || recordLength !== 2 + degree * 4 + blockSize + 32)
        throw new Error("Invalid v3 parity packet dimensions.");
      const indices: number[] = [];
      let previous = -1;
      for (let item = 0; item < degree; item++) {
        const index = view.getUint32(offset, false);
        offset += 4;
        if (index >= blockCount || index <= previous) throw new Error("Invalid v3 parity source index.");
        indices.push(index);
        previous = index;
      }
      packets.push({ indices, degree, payload: bytes.subarray(offset, offset + blockSize) });
      offset = bodyEnd + 32;
    }

    const adjacent: number[][] = Array.from({ length: blockCount }, () => []);
    const remaining = packets.map((packet) => new Set(packet.indices));
    for (let packetIndex = 0; packetIndex < packets.length; packetIndex++) {
      for (const sourceIndex of packets[packetIndex].indices)
        adjacent[sourceIndex].push(packetIndex);
    }
    const recovered: Array<Uint8Array | null> = Array(blockCount).fill(null);
    const queue: number[] = [];
    packets.forEach((packet, index) => { if (packet.degree === 1) queue.push(index); });
    let cursor = 0;
    while (cursor < queue.length) {
      const packetIndex = queue[cursor++];
      const packet = packets[packetIndex];
      if (remaining[packetIndex].size !== 1) continue;
      const sourceIndex = remaining[packetIndex].values().next().value as number;
      const known = recovered[sourceIndex];
      if (known) {
        for (let offset = 0; offset < blockSize; offset++)
          if (known[offset] !== packet.payload[offset]) throw new Error("Conflicting v3 parity equations.");
        continue;
      }
      const decoded = new Uint8Array(packet.payload);
      recovered[sourceIndex] = decoded;
      for (const affectedIndex of adjacent[sourceIndex]) {
        if (!remaining[affectedIndex].delete(sourceIndex)) continue;
        const affected = packets[affectedIndex];
        for (let offset = 0; offset < blockSize; offset++) affected.payload[offset] ^= decoded[offset];
        if (remaining[affectedIndex].size === 1) queue.push(affectedIndex);
      }
    }
    if (recovered.some((block) => block === null))
      throw new Error("LT sidecar did not recover every encrypted envelope block.");
    const envelopeBytes = new Uint8Array(originalLength);
    recovered.forEach((block, index) => {
      if (block) envelopeBytes.set(block.subarray(0, Math.min(blockSize, originalLength - index * blockSize)), index * blockSize);
    });
    const digest = sha256(envelopeBytes);
    for (let index = 0; index < digest.length; index++)
      if (digest[index] !== bytes[8 + index]) throw new Error("Recovered v3 envelope does not match the sidecar SHA-256.");
    return new TextDecoder("utf-8", { fatal: true }).decode(envelopeBytes);
  } finally {
    bytes.fill(0);
  }
}

/** Create a new, separately versioned v3 envelope and its external LT sidecar. */
export async function encryptVaultFileV3(
  value: unknown,
  password: string,
  options: VaultFileV3Options = {},
): Promise<VaultFileV3Bundle> {
  requireV3Password(password, true);
  const mode = options.compression ?? "auto";
  if (!["none", "lzma2", "auto"].includes(mode)) throw new Error("Unsupported v3 compression mode.");
  const level = options.lzma2Level ?? 5;
  const deltaDistance = options.deltaDistance;
  if (!Number.isInteger(level) || level < 0 || level > 9)
    throw new RangeError("v3 LZMA2 level must be an integer from 0 through 9.");
  if (deltaDistance !== undefined && (!Number.isInteger(deltaDistance) || deltaDistance < 1 || deltaDistance > 256))
    throw new RangeError("v3 Delta distance must be an integer from 1 through 256.");
  if (mode === "none" && (options.lzma2Level !== undefined || deltaDistance !== undefined))
    throw new Error("v3 raw JSON mode cannot use LZMA2 or Delta options.");

  const json = jsonBytes(value);
  let key: Uint8Array | undefined, frame: Uint8Array | undefined, archive: Uint8Array | undefined;
  try {
    let codec = V2_CODEC_NONE;
    let payload = json;
    if (mode !== "none") {
      archive = await compressJsonWithLzma2(json, level, deltaDistance);
      if (mode === "lzma2" || archive.byteLength < json.byteLength) {
        codec = V2_CODEC_7Z_LZMA2;
        payload = archive;
      }
    }
    const salt = options.salt ? new Uint8Array(options.salt) : randomBytes(16);
    const iv = options.iv ? new Uint8Array(options.iv) : randomBytes(12);
    if (salt.length !== 16 || iv.length !== 12) throw new Error("Invalid v3 salt or IV length.");
    key = await deriveV3Key(password, salt);
    frame = makeV3Frame(codec, json.byteLength, payload);
    const ciphertext = gcm(key, iv).encrypt(frame);
    const packed = new Uint8Array(salt.length + iv.length + ciphertext.length);
    packed.set(salt, 0);
    packed.set(iv, salt.length);
    packed.set(ciphertext, salt.length + iv.length);
    const envelope = VAULT_FILE_V3_MAGIC + toB64(packed);
    packed.fill(0);
    ciphertext.fill(0);
    const paritySidecar = createV3ParitySidecar(envelope, options.paritySeed);
    return { envelope, paritySidecar };
  } finally {
    key?.fill(0);
    frame?.fill(0);
    json.fill(0);
    archive?.fill(0);
  }
}

/** Authenticate v3 independently; never dispatch a v1/v2 body through this reader. */
export async function decryptVaultFileV3(blob: string, password: string): Promise<unknown> {
  requireV3Password(password);
  if (!globalThis.crypto?.subtle)
    throw new Error("WebCrypto PBKDF2 is required for v3 vault files; use a secure browser context.");
  const maxPacked = 16 + 12 + 16 + V2_FRAME_HEADER_BYTES + V2_MAX_ARCHIVE_BYTES;
  if (typeof blob !== "string" || blob.length > Math.ceil(maxPacked / 3) * 4 + VAULT_FILE_V3_MAGIC.length + 2)
    throw new Error("Vault file exceeds the v3 size limit.");
  const trimmed = blob.trim();
  if (!trimmed.startsWith(VAULT_FILE_V3_MAGIC)) throw new Error("Not a haiku-vault-v3 file.");
  let packed: Uint8Array;
  try { packed = fromB64(trimmed.slice(VAULT_FILE_V3_MAGIC.length)); }
  catch { throw new Error("Vault v3 body is not canonical Base64."); }
  if (packed.length < 16 + 12 + 16 + V2_FRAME_HEADER_BYTES || packed.length > maxPacked)
    throw new Error("Vault v3 body has an invalid length.");
  const salt = packed.slice(0, 16), iv = packed.slice(16, 28), ciphertext = packed.slice(28);
  let frame: Uint8Array;
  try {
    const key = await deriveV3Key(password, salt);
    try { frame = gcm(key, iv).decrypt(ciphertext); }
    finally { key.fill(0); }
  } catch {
    packed.fill(0);
    throw new Error("Vault authentication failed (wrong password or tampered v3 data).");
  }
  let payload: Uint8Array | undefined, json: Uint8Array | undefined;
  try {
    if (frame.length < V2_FRAME_HEADER_BYTES || !V3_FRAME_MAGIC.every((byte, index) => frame[index] === byte))
      throw new Error("Authenticated v3 frame header is invalid.");
    const codec = frame[4];
    const expectedBytes = new DataView(frame.buffer, frame.byteOffset, frame.byteLength).getUint32(5, false);
    if (expectedBytes > V2_MAX_JSON_BYTES) throw new Error("JSON payload exceeds the v3 size limit.");
    payload = frame.slice(V2_FRAME_HEADER_BYTES);
    if (codec === V2_CODEC_NONE) {
      if (payload.byteLength !== expectedBytes) throw new Error("The v3 payload length does not match its header.");
      json = payload;
    } else if (codec === V2_CODEC_7Z_LZMA2) {
      json = await decompressJsonWithLzma2(payload, expectedBytes);
    } else throw new Error(`Unsupported v3 compression codec ${codec}.`);
    try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(json)); }
    catch { throw new Error("Decrypted v3 payload is not valid JSON."); }
  } finally {
    packed.fill(0);
    frame.fill(0);
    payload?.fill(0);
    json?.fill(0);
  }
}

/** Recover the exact encrypted v3 envelope text from a complete LT sidecar. */
export function repairVaultFileV3Parity(paritySidecar: string): string {
  return decodeV3ParitySidecar(paritySidecar);
}

export function downloadVaultFile(value: unknown, password: string) {
  download(
    encryptVaultFile(value, password),
    `haiku-vault-${new Date().toISOString().slice(0, 10)}.haikuvault`,
    "text/plain",
  );
}

export async function downloadVaultFileV2(
  value: unknown,
  password: string,
  options: VaultFileV2Options = {},
): Promise<void> {
  const text = await encryptVaultFileV2(value, password, options);
  download(
    text,
    `haiku-vault-v2-${new Date().toISOString().slice(0, 10)}.haikuvault`,
    "text/plain",
  );
}

/** Standalone native-WebCrypto v1 reader. No password/default, runtime DOM or v2 codec is embedded. */
export function standaloneDecryptorHtml(embeddedBlob?: string): string {
  const maxBody = Math.ceil((29 + 16 + MAX_VAULT_JSON_BYTES) / 3) * 4;
  if (embeddedBlob) {
    if (
      embeddedBlob.length > maxBody + VAULT_FILE_MAGIC.length ||
      !embeddedBlob.startsWith(VAULT_FILE_MAGIC)
    )
      throw new Error("Only a bounded prefixed v1 ciphertext can be embedded.");
    const packed = fromB64(embeddedBlob.slice(VAULT_FILE_MAGIC.length));
    if (packed[0] !== 1 || packed.length < 46)
      throw new Error("Not a v1 ciphertext.");
  }
  const config = JSON.stringify({
    magic: VAULT_FILE_MAGIC,
    iterations: PBKDF2_ITERATIONS,
    maxBody,
    embedded: embeddedBlob || null,
  }).replace(/</gu, "\\u003c");
  const script = `(${vaultDecryptorRuntime.toString()})(${config});`;
  const codeHash = toB64(sha256(new TextEncoder().encode(script)));
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${codeHash}'; style-src 'unsafe-inline'; connect-src 'none'; img-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Haiku Vault Decryptor — v1 only</title>
<style>:root{color-scheme:dark}body{font:14px/1.5 system-ui,sans-serif;background:#09090b;color:#e4e4e7;padding:1rem;margin:0}main{max-width:46rem;margin:auto}input,textarea{box-sizing:border-box;width:100%;display:block;margin:.4rem 0 1rem;padding:.6rem;color:#e4e4e7;background:#18181b;border:1px solid #52525b;border-radius:.5rem}textarea{min-height:18rem;font:12px/1.4 monospace}button{padding:.65rem;margin:.3rem;border:1px solid #52525b;background:#18181b;color:#e4e4e7;border-radius:.5rem;cursor:pointer}.ok{color:#34d399}.bad{color:#f87171}</style></head><body><main>
<h1>Haiku Vault Decryptor — v1 only</h1>
<p>Offline <code>haiku-vault-v1.</code> reader: PBKDF2-SHA256 × 120,000 and AES-256-GCM, salt 16 / IV 12 / ciphertext+tag. This page does not load a v2/LZMA2 codec or old unauthenticated CryptoJS/CBC data. Enter the original explicit password; no default-key guessing. The password and decrypted contents stay in memory. No network or browser storage. This is not a security audit or guarantee of memory erasure.</p>
<label for="file">v1 vault file${embeddedBlob ? " (encrypted file preloaded)" : ""}</label><input type="file" id="file" accept=".haikuvault,.txt,text/plain">
<label for="pass">Original vault password</label><input type="password" id="pass" maxlength="1024" autocomplete="off" spellcheck="false">
<button id="go">Decrypt</button><button id="clear">Clear session</button><button id="save" hidden>Download PLAINTEXT JSON</button>
<p id="status" role="status" aria-live="polite"></p><label for="out">Locally decrypted JSON</label><textarea id="out" readonly spellcheck="false" placeholder="plaintext appears here"></textarea>
</main><script>${script}</script></body></html>\n`;
}

export function downloadStandaloneDecryptor(embeddedBlob?: string) {
  download(
    standaloneDecryptorHtml(embeddedBlob),
    "haiku-vault-decryptor.html",
    "text/html",
  );
}
