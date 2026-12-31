import crypto from "node:crypto";

/**
 * smolmail/1 - envelope seal/open core (SPEC 5.1-5.3) for Node.js
 * Cryptographic primitives: Ed25519, X25519, ChaCha20-Poly1305, HKDF-SHA256,
 * Birational Edwards25519-to-X25519 mapping.
 */

export const MAGIC = Buffer.from("SMOL", "utf8");
export const ENVELOPE_VERSION = 1;
export const PAYLOAD_VERSION = 1;

export const HEADER_LEN = 4 + 1 + 32 + 32; // 69 bytes
export const HEAD_PREFIX_LEN = 1 + 32 + 8 + 4; // 45 bytes (ver, sender, ts, body_len)
export const SIG_LEN = 64;
export const TAG_LEN = 16;
export const PLAINTEXT_OVERHEAD = HEAD_PREFIX_LEN + SIG_LEN; // 109 bytes

export const PAD_TO = 1024; // multiples of 1024 bytes
export const MAX_ENVELOPE = 768 * 1024; // 768 KiB cap

// Curve25519 field prime 2^255 - 19
const P = 2n ** 255n - 19n;

// Small-order Montgomery u coordinates
const BAD_U = new Set([0n, 1n, P - 1n]);

// PKCS#8 and SPKI DER prefixes for raw key conversion
const ED_PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");
const ED_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const X_PKCS8_PREFIX = Buffer.from("302e020100300506032b656e04220420", "hex");
const X_SPKI_PREFIX = Buffer.from("302a300506032b656e032100", "hex");

/**
 * Modular exponentiation for BigInt: (base ^ exp) mod mod
 */
function modPow(base, exp, mod) {
  let res = 1n;
  base = ((base % mod) + mod) % mod;
  while (exp > 0n) {
    if (exp % 2n === 1n) res = (res * base) % mod;
    base = (base * base) % mod;
    exp /= 2n;
  }
  return res;
}

/**
 * Maps an Ed25519 public key (Edwards y-coordinate with sign bit)
 * to an X25519 public key (Montgomery u-coordinate).
 * SPEC 5.2: u = (1 + y) / (1 - y) mod (2^255 - 19)
 * @param {Buffer|Uint8Array} edPkBytes - 32-byte Ed25519 public key
 * @returns {Buffer} 32-byte X25519 public key
 */
export function ed25519PkToX25519(edPkBytes) {
  const buf = Buffer.from(edPkBytes);
  if (buf.length !== 32) {
    throw new Error(`expected 32 bytes for Ed25519 public key, got ${buf.length}`);
  }

  // Little-endian decode y, clear top sign bit
  let y = 0n;
  for (let i = 0; i < 32; i++) {
    y |= BigInt(buf[i]) << (BigInt(i) * 8n);
  }
  y &= (1n << 255n) - 1n;

  if (y >= P) {
    throw new Error("y coordinate >= P");
  }

  const num = (1n + y) % P;
  let den = (1n - y) % P;
  if (den === 0n) {
    throw new Error("y == 1 (point at infinity under birational map)");
  }
  if (den < 0n) den += P;

  const denInv = modPow(den, P - 2n, P);
  const u = (num * denInv) % P;

  if (BAD_U.has(u)) {
    throw new Error("low-order Montgomery point");
  }

  const out = Buffer.alloc(32);
  let cur = u;
  for (let i = 0; i < 32; i++) {
    out[i] = Number(cur & 0xffn);
    cur >>= 8n;
  }
  return out;
}

/**
 * Derives an X25519 private key scalar from an Ed25519 32-byte seed.
 * RFC 8032: SHA-512(seed), take first 32 bytes, apply Curve25519 clamping.
 * @param {Buffer|Uint8Array} seed - 32-byte seed
 * @returns {Buffer} 32-byte clamped scalar
 */
export function ed25519SeedToX25519(seed) {
  const buf = Buffer.from(seed);
  if (buf.length !== 32) {
    throw new Error("seed must be 32 bytes");
  }
  const h = crypto.createHash("sha512").update(buf).digest().subarray(0, 32);
  const a = Buffer.from(h);
  a[0] &= 248;
  a[31] &= 127;
  a[31] |= 64;
  return a;
}

/**
 * HKDF-SHA256 with info="smolmail/1 seal"
 */
function deriveKey(sharedSecret, salt) {
  return Buffer.from(
    crypto.hkdfSync("sha256", sharedSecret, salt, Buffer.from("smolmail/1 seal", "utf8"), 32)
  );
}

/**
 * Authenticated Additional Data for ChaCha20-Poly1305
 */
function getAAD(recipientIdentity, epk) {
  return Buffer.concat([MAGIC, Buffer.from([ENVELOPE_VERSION]), recipientIdentity, epk]);
}

/**
 * Parse RFC 822 frontmatter
 */
export function parseFrontmatter(bodyBuf) {
  const boundary = Buffer.from("---\n", "utf8");
  if (!bodyBuf.subarray(0, 4).equals(boundary)) {
    return { headers: {}, rest: bodyBuf };
  }
  const endIdx = bodyBuf.indexOf(boundary, 4);
  if (endIdx === -1) {
    return { headers: {}, rest: bodyBuf };
  }
  const fmBytes = bodyBuf.subarray(4, endIdx);
  const rest = bodyBuf.subarray(endIdx + 4);

  if (fmBytes.length > 4096) {
    return { headers: {}, rest: bodyBuf };
  }

  const headers = {};
  let text;
  try {
    text = fmBytes.toString("utf8");
  } catch {
    return { headers: {}, rest: bodyBuf };
  }

  const lines = text.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(":");
    if (colon <= 0 || colon > 64) continue;
    const key = trimmed.substring(0, colon).trim().toLowerCase();
    const val = trimmed.substring(colon + 1).trim();
    if (!(key in headers) && Object.keys(headers).length < 64) {
      headers[key] = val;
    }
  }

  return { headers, rest };
}

/**
 * Generates an identity from a 32-byte master seed.
 * @param {Buffer|Uint8Array} [seed] - Optional 32-byte seed. If omitted, random bytes are used.
 */
export function generateIdentity(seed) {
  const masterSeed = seed ? Buffer.from(seed) : crypto.randomBytes(32);
  if (masterSeed.length !== 32) {
    throw new Error("Master seed must be exactly 32 bytes");
  }

  // Ed25519 signing keypair
  const edPrivateDer = Buffer.concat([ED_PKCS8_PREFIX, masterSeed]);
  const edPrivateKey = crypto.createPrivateKey({ key: edPrivateDer, format: "der", type: "pkcs8" });
  const edPublicKey = crypto.createPublicKey(edPrivateKey);
  const edPubDer = edPublicKey.export({ format: "der", type: "spki" });
  const edRawPub = edPubDer.subarray(edPubDer.length - 32);

  // X25519 encryption keypair derived via birational / seed clamp
  const xScalar = ed25519SeedToX25519(masterSeed);
  const xPrivateDer = Buffer.concat([X_PKCS8_PREFIX, xScalar]);
  const xPrivateKey = crypto.createPrivateKey({ key: xPrivateDer, format: "der", type: "pkcs8" });
  const xPublicKey = crypto.createPublicKey(xPrivateKey);
  const xPubDer = xPublicKey.export({ format: "der", type: "spki" });
  const xRawPub = xPubDer.subarray(xPubDer.length - 32);

  const address = edRawPub.toString("hex");

  return {
    masterSeed,
    address,
    signing: {
      privateKey: edPrivateKey,
      publicKey: edPublicKey,
      rawPub: edRawPub,
    },
    encryption: {
      privateKey: xPrivateKey,
      publicKey: xPublicKey,
      rawPub: xRawPub,
    },
  };
}

/**
 * Seals a message for a recipient Ed25519 identity key.
 * SPEC 5.2:
 *   1. Map recipient Ed25519 PK -> X25519 Montgomery point.
 *   2. Generate ephemeral X25519 keypair.
 *   3. Compute shared secret via ECDH.
 *   4. Derive key via HKDF-SHA256 with salt = epk || recipient_identity.
 *   5. Assemble payload head: PAYLOAD_VERSION || senderPub || timestamp || bodyLen || body.
 *   6. Sign over ("smolmail/1 msg" || recipient_identity || epk || head).
 *   7. Pad unpadded (head + sig) with zeros to multiple of 1024 bytes.
 *   8. Encrypt with ChaCha20-Poly1305 with nonce = zeros, AAD = MAGIC || ENVELOPE_VERSION || to || epk.
 *
 * @param {Object} senderIdentity - sender's identity object from generateIdentity()
 * @param {Buffer|string} recipientIdentity - recipient's 32-byte Ed25519 public key (Buffer or hex string)
 * @param {Buffer|string} body - message body
 * @param {number} [timestamp] - Unix epoch seconds
 * @returns {Buffer} wire-ready sealed envelope padded to multiple of 1024 bytes
 */
export function sealEnvelope(senderIdentity, recipientIdentity, body, timestamp = null) {
  const recipBytes = typeof recipientIdentity === "string"
    ? Buffer.from(recipientIdentity, "hex")
    : Buffer.from(recipientIdentity);

  if (recipBytes.length !== 32) {
    throw new Error(`recipient identity must be 32 bytes, got ${recipBytes.length}`);
  }

  const bodyBuf = typeof body === "string" ? Buffer.from(body, "utf8") : Buffer.from(body);
  const ts = timestamp !== null ? BigInt(timestamp) : BigInt(Math.floor(Date.now() / 1000));

  // 1. Map recipient Ed25519 PK -> X25519 Montgomery point
  const recipXPubBytes = ed25519PkToX25519(recipBytes);
  const recipXKey = crypto.createPublicKey({
    key: Buffer.concat([X_SPKI_PREFIX, recipXPubBytes]),
    format: "der",
    type: "spki",
  });

  // 2. Generate ephemeral X25519 keypair
  const ephKey = crypto.generateKeyPairSync("x25519");
  const ephPubDer = ephKey.publicKey.export({ format: "der", type: "spki" });
  const epk = ephPubDer.subarray(ephPubDer.length - 32);

  // 3. Compute shared secret
  const shared = crypto.diffieHellman({ privateKey: ephKey.privateKey, publicKey: recipXKey });

  // 4. Derive AEAD key
  const salt = Buffer.concat([epk, recipBytes]);
  const k = deriveKey(shared, salt);

  // 5. Assemble payload head
  const senderPub = senderIdentity.signing.rawPub;
  const headPrefix = Buffer.alloc(HEAD_PREFIX_LEN);
  headPrefix[0] = PAYLOAD_VERSION;
  senderPub.copy(headPrefix, 1);
  headPrefix.writeBigUInt64BE(ts, 33);
  headPrefix.writeUInt32BE(bodyBuf.length, 41);

  const head = Buffer.concat([headPrefix, bodyBuf]);

  // 6. Sign contextual binding
  const sigContext = Buffer.concat([Buffer.from("smolmail/1 msg", "utf8"), recipBytes, epk, head]);
  const sig = crypto.sign(null, sigContext, senderIdentity.signing.privateKey);

  const unpadded = Buffer.concat([head, sig]);

  // 7. Pad to multiple of PAD_TO
  const currentTotal = HEADER_LEN + unpadded.length + TAG_LEN;
  const rem = currentTotal % PAD_TO;
  const padLen = rem === 0 ? 0 : PAD_TO - rem;
  const padded = Buffer.concat([unpadded, Buffer.alloc(padLen, 0)]);

  if (HEADER_LEN + padded.length + TAG_LEN > MAX_ENVELOPE) {
    throw new Error(`message too large: would exceed ${MAX_ENVELOPE} bytes`);
  }

  // 8. Encrypt with ChaCha20-Poly1305
  const nonce = Buffer.alloc(12, 0);
  const aad = getAAD(recipBytes, epk);

  const cipher = crypto.createCipheriv("chacha20-poly1305", k, nonce, { authTagLength: 16 });
  cipher.setAAD(aad);
  const ct = Buffer.concat([cipher.update(padded), cipher.final(), cipher.getAuthTag()]);

  return Buffer.concat([MAGIC, Buffer.from([ENVELOPE_VERSION]), recipBytes, epk, ct]);
}

/**
 * Opens a smolmail/1 envelope.
 * @param {Object} recipientIdentity - recipient's identity object from generateIdentity()
 * @param {Buffer} rawEnvelope - wire envelope bytes
 * @returns {Object} OpenedMessage
 */
export function openEnvelope(recipientIdentity, rawEnvelope) {
  const raw = Buffer.from(rawEnvelope);
  if (raw.length < HEADER_LEN + PLAINTEXT_OVERHEAD + TAG_LEN) {
    throw new Error(`envelope too short: ${raw.length} bytes`);
  }
  if (raw.length > MAX_ENVELOPE) {
    throw new Error(`envelope exceeds ${MAX_ENVELOPE} byte cap`);
  }
  if (raw.length % PAD_TO !== 0) {
    throw new Error(`envelope length ${raw.length} not padded to ${PAD_TO}`);
  }
  if (!raw.subarray(0, 4).equals(MAGIC)) {
    throw new Error("bad magic");
  }
  if (raw[4] !== ENVELOPE_VERSION) {
    throw new Error(`unsupported envelope version: ${raw[4]}`);
  }

  const to = raw.subarray(5, 37);
  const epk = raw.subarray(37, 69);
  const ctAndTag = raw.subarray(69);

  // Verify recipient matches
  const myEdPub = recipientIdentity.signing.rawPub;
  if (!crypto.timingSafeEqual(to, myEdPub)) {
    throw new Error("envelope not addressed to this recipient");
  }

  // Derive X25519 private key from master seed
  const xScalar = ed25519SeedToX25519(recipientIdentity.masterSeed);
  const xPriv = crypto.createPrivateKey({
    key: Buffer.concat([X_PKCS8_PREFIX, xScalar]),
    format: "der",
    type: "pkcs8",
  });

  const ephKey = crypto.createPublicKey({
    key: Buffer.concat([X_SPKI_PREFIX, epk]),
    format: "der",
    type: "spki",
  });

  const shared = crypto.diffieHellman({ privateKey: xPriv, publicKey: ephKey });
  const salt = Buffer.concat([epk, to]);
  const k = deriveKey(shared, salt);

  // Decrypt ChaCha20-Poly1305
  const nonce = Buffer.alloc(12, 0);
  const aad = getAAD(to, epk);
  const authTag = ctAndTag.subarray(ctAndTag.length - 16);
  const encrypted = ctAndTag.subarray(0, ctAndTag.length - 16);

  const decipher = crypto.createDecipheriv("chacha20-poly1305", k, nonce, { authTagLength: 16 });
  decipher.setAAD(aad);
  decipher.setAuthTag(authTag);

  let plaintext;
  try {
    plaintext = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  } catch (err) {
    throw new Error(`MAC verification failed: ${err.message}`);
  }

  if (plaintext.length < PLAINTEXT_OVERHEAD) {
    throw new Error("decrypted payload too short");
  }

  const payloadVersion = plaintext[0];
  if (payloadVersion !== PAYLOAD_VERSION) {
    throw new Error(`unsupported payload version: ${payloadVersion}`);
  }

  const senderPub = plaintext.subarray(1, 33);
  const timestamp = Number(plaintext.readBigUInt64BE(33));
  const bodyLen = plaintext.readUInt32BE(41);

  if (45 + bodyLen + SIG_LEN > plaintext.length) {
    throw new Error(`body length ${bodyLen} overflows decrypted buffer`);
  }

  const body = plaintext.subarray(45, 45 + bodyLen);
  const sig = plaintext.subarray(45 + bodyLen, 45 + bodyLen + SIG_LEN);

  // Verify zero padding
  const padding = plaintext.subarray(45 + bodyLen + SIG_LEN);
  for (let i = 0; i < padding.length; i++) {
    if (padding[i] !== 0) {
      throw new Error("non-zero padding in payload");
    }
  }

  // Verify signature
  const head = plaintext.subarray(0, 45 + bodyLen);
  const sigContext = Buffer.concat([Buffer.from("smolmail/1 msg", "utf8"), to, epk, head]);

  const senderVerifier = crypto.createPublicKey({
    key: Buffer.concat([ED_SPKI_PREFIX, senderPub]),
    format: "der",
    type: "spki",
  });

  const verified = crypto.verify(null, sigContext, senderVerifier, sig);
  if (!verified) {
    throw new Error("sender signature invalid");
  }

  const { headers, rest } = parseFrontmatter(body);
  let text = "";
  try {
    text = rest.toString("utf8");
  } catch {
    text = "";
  }

  return {
    sender: senderPub,
    senderAddress: senderPub.toString("hex"),
    recipient: to,
    timestamp,
    body,
    plaintext: body,
    headers,
    text,
  };
}

/**
 * Backward-compatible helper for subkey derivation
 */
export function deriveSubkey(masterSeed, info) {
  return Buffer.from(
    crypto.hkdfSync("sha256", masterSeed, Buffer.alloc(0), Buffer.from(info, "utf8"), 32)
  );
}
