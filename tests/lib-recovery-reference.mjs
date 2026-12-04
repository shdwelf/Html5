/** Independent Node/OpenSSL controls. PUBLIC synthetic fixtures only, never owner keys. */
import {
  createCipheriv,
  createDecipheriv,
  createECDH,
  createHash,
  createHmac,
  pbkdf2Sync,
} from "node:crypto";

import { wordlist } from "@scure/bip39/wordlists/english.js";

const V1 = "haiku-vault-v1.",
  V2 = "haiku-vault-v2.";
const salt = Buffer.from("000102030405060708090a0b0c0d0e0f", "hex");
const iv = Buffer.from("101112131415161718191a1b", "hex");
const json = (value) => Buffer.from(JSON.stringify(value, null, 2), "utf8");
const hash = (name, bytes) => createHash(name).update(bytes).digest();

/** Independent checksum calculation; only the canonical wordlist data is shared. */
export function referenceMnemonicValid(phrase) {
  const words = phrase.split(" ");
  if (![12, 15, 18, 21, 24].includes(words.length)) return false;
  const indices = words.map((word) => wordlist.indexOf(word));
  if (indices.some((index) => index < 0)) return false;
  const bits = indices
    .map((index) => index.toString(2).padStart(11, "0"))
    .join("");
  const entropyBits = (words.length / 3) * 32,
    checksumBits = entropyBits / 32;
  const entropy = Buffer.from(
    Array.from({ length: entropyBits / 8 }, (_, index) =>
      parseInt(bits.slice(index * 8, index * 8 + 8), 2),
    ),
  );
  const expected = hash("sha256", entropy)[0]
    .toString(2)
    .padStart(8, "0")
    .slice(0, checksumBits);
  return bits.slice(entropyBits) === expected;
}

/** Independent BIP-39 -> private BIP-32 children -> mainnet P2PKH, using Node secp256k1. */
export function referenceAddress(mnemonic, path = "m/44'/0'/0'/0/0") {
  const n = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
  const integer = (bytes) => BigInt("0x" + bytes.toString("hex"));
  const scalar = (k) => Buffer.from(k.toString(16).padStart(64, "0"), "hex");
  const publicKey = (k) => {
    const curve = createECDH("secp256k1");
    curve.setPrivateKey(scalar(k));
    return curve.getPublicKey(undefined, "compressed");
  };
  const seed = pbkdf2Sync(
    mnemonic.normalize("NFKD"),
    "mnemonic",
    2048,
    64,
    "sha512",
  );
  let digest = createHmac("sha512", "Bitcoin seed").update(seed).digest();
  let k = integer(digest.subarray(0, 32)),
    chain = digest.subarray(32);
  if (k === 0n || k >= n) throw new Error("Invalid reference master scalar");
  if (!/^m(?:\/\d+'?)+$/u.test(path)) throw new Error("Invalid reference path");
  for (const segment of path.split("/").slice(1)) {
    const hardened = segment.endsWith("'");
    const index = Number(hardened ? segment.slice(0, -1) : segment);
    if (!Number.isSafeInteger(index) || index < 0 || index >= 0x80000000)
      throw new Error("Invalid reference child index");
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(index + (hardened ? 0x80000000 : 0));
    const data = Buffer.concat([
      hardened ? Buffer.concat([Buffer.from([0]), scalar(k)]) : publicKey(k),
      counter,
    ]);
    digest = createHmac("sha512", chain).update(data).digest();
    const left = integer(digest.subarray(0, 32));
    if (left >= n) throw new Error("Invalid reference child scalar");
    k = (k + left) % n;
    chain = digest.subarray(32);
    if (k === 0n) throw new Error("Invalid reference child scalar");
  }
  const payload = Buffer.concat([
    Buffer.from([0]),
    hash("ripemd160", hash("sha256", publicKey(k))),
  ]);
  const packed = Buffer.concat([
    payload,
    hash("sha256", hash("sha256", payload)).subarray(0, 4),
  ]);
  let value = integer(packed),
    encoded = "";
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  while (value) {
    encoded = alphabet[Number(value % 58n)] + encoded;
    value /= 58n;
  }
  for (const byte of packed) {
    if (byte !== 0) break;
    encoded = "1" + encoded;
  }
  return encoded;
}

/** Matches the historical CryptoJS EVP_BytesToKey-MD5 / PKCS#7 AES-CBC passphrase format. */
export function referenceLegacyEncrypt(
  value,
  password,
  legacySalt = Buffer.from("0102030405060708", "hex"),
) {
  const pass = Buffer.from(password, "utf8");
  let previous = Buffer.alloc(0),
    material = Buffer.alloc(0);
  while (material.length < 48) {
    previous = hash("md5", Buffer.concat([previous, pass, legacySalt]));
    material = Buffer.concat([material, previous]);
  }
  const cipher = createCipheriv(
    "aes-256-cbc",
    material.subarray(0, 32),
    material.subarray(32, 48),
  );
  return Buffer.concat([
    Buffer.from("Salted__"),
    legacySalt,
    cipher.update(json(value)),
    cipher.final(),
  ]).toString("base64");
}

function seal(plain, password, prefix, header) {
  const key = pbkdf2Sync(password, salt, 120000, 32, "sha256");
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  return (
    prefix +
    Buffer.concat([
      header,
      salt,
      iv,
      cipher.update(plain),
      cipher.final(),
      cipher.getAuthTag(),
    ]).toString("base64")
  );
}

export function referenceV1Encrypt(value, password, plain = json(value)) {
  return seal(plain, password, V1, Buffer.from([1]));
}

export function referenceV2EncryptFrame(frame, password) {
  return seal(frame, password, V2, Buffer.alloc(0));
}

export function referenceV2Encrypt(value, password) {
  const plain = json(value),
    frame = Buffer.alloc(9 + plain.length);
  frame.set([0x48, 0x56, 0x32, 0, 0]);
  frame.writeUInt32BE(plain.length, 5);
  plain.copy(frame, 9);
  return referenceV2EncryptFrame(frame, password);
}

function open(blob, password, prefix, offset) {
  if (!blob.startsWith(prefix)) throw new Error("Wrong reference format");
  const packed = Buffer.from(blob.slice(prefix.length), "base64");
  const key = pbkdf2Sync(
    password,
    packed.subarray(offset, offset + 16),
    120000,
    32,
    "sha256",
  );
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    packed.subarray(offset + 16, offset + 28),
  );
  decipher.setAuthTag(packed.subarray(-16));
  return Buffer.concat([
    decipher.update(packed.subarray(offset + 28, -16)),
    decipher.final(),
  ]);
}

export function referenceV1Decrypt(blob, password) {
  return JSON.parse(open(blob, password, V1, 1).toString("utf8"));
}

export function referenceV2Frame(blob, password) {
  const frame = open(blob, password, V2, 0);
  if (!frame.subarray(0, 4).equals(Buffer.from([0x48, 0x56, 0x32, 0])))
    throw new Error("Wrong reference frame");
  return {
    codec: frame[4],
    originalBytes: frame.readUInt32BE(5),
    payload: frame.subarray(9),
  };
}
