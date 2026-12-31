import crypto from "node:crypto";

/**
 * Derives a 32-byte subkey using HKDF-SHA256 from a 32-byte master seed.
 * @param {Buffer|Uint8Array} masterSeed - 32-byte seed
 * @param {string} info - context string (e.g. "smolmail:ed25519" or "smolmail:x25519")
 * @returns {Buffer} 32-byte derived subkey
 */
export function deriveSubkey(masterSeed, info) {
  return Buffer.from(crypto.hkdfSync("sha256", masterSeed, Buffer.alloc(0), Buffer.from(info, "utf8"), 32));
}

/**
 * Generates an identity keypair hierarchy from a 32-byte master seed.
 * @param {Buffer|Uint8Array} [seed] - Optional 32-byte seed. If omitted, cryptographically random bytes are used.
 */
export function generateIdentity(seed) {
  const masterSeed = seed ? Buffer.from(seed) : crypto.randomBytes(32);
  if (masterSeed.length !== 32) {
    throw new Error("Master seed must be exactly 32 bytes");
  }

  // Derive Ed25519 signing key
  const edSeed = deriveSubkey(masterSeed, "smolmail:ed25519");
  // PKCS#8 private key prefix for Ed25519 (v1 format: 16 bytes prefix + 32 bytes seed)
  const edPkcs8Prefix = Buffer.from("302e020100300506032b657004220420", "hex");
  const edPrivateDer = Buffer.concat([edPkcs8Prefix, edSeed]);
  const edPrivateKey = crypto.createPrivateKey({ key: edPrivateDer, format: "der", type: "pkcs8" });
  const edPublicKey = crypto.createPublicKey(edPrivateKey);

  // Derive X25519 encryption key
  const xSeed = deriveSubkey(masterSeed, "smolmail:x25519");
  // PKCS#8 private key prefix for X25519 (v1 format: 16 bytes prefix + 32 bytes seed)
  const xPkcs8Prefix = Buffer.from("302e020100300506032b656e04220420", "hex");
  const xPrivateDer = Buffer.concat([xPkcs8Prefix, xSeed]);
  const xPrivateKey = crypto.createPrivateKey({ key: xPrivateDer, format: "der", type: "pkcs8" });
  const xPublicKey = crypto.createPublicKey(xPrivateKey);

  // Extract raw 32-byte public keys
  const edPubDer = edPublicKey.export({ format: "der", type: "spki" });
  const edRawPub = edPubDer.subarray(edPubDer.length - 32);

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
 * Encrypts and seals a message for a recipient using:
 *  - Ephemeral X25519 key agreement
 *  - ChaCha20-Poly1305 authenticated symmetric encryption
 *  - Ed25519 sender signature
 *
 * Envelope binary format:
 *   [32 bytes: ephemeral X25519 public key]
 *   [12 bytes: ChaCha20 nonce]
 *   [16 bytes: Poly1305 auth tag]
 *   [N bytes: ciphertext of (32-byte sender Ed25519 pub || 64-byte Ed25519 signature || payload)]
 */
export function sealEnvelope(senderIdentity, recipientX25519RawPub, plaintext) {
  const payloadBuf = typeof plaintext === "string" ? Buffer.from(plaintext, "utf8") : Buffer.from(plaintext);

  // Sign plaintext with sender's Ed25519 key
  const signature = crypto.sign(null, payloadBuf, senderIdentity.signing.privateKey);

  // Construct unencrypted envelope payload
  const innerPayload = Buffer.concat([
    senderIdentity.signing.rawPub, // 32 bytes
    signature,                     // 64 bytes
    payloadBuf,                    // variable
  ]);

  // Generate ephemeral X25519 keypair
  const ephKey = crypto.generateKeyPairSync("x25519");
  const ephPubDer = ephKey.publicKey.export({ format: "der", type: "spki" });
  const ephRawPub = ephPubDer.subarray(ephPubDer.length - 32);

  // Convert recipient raw pub (32 bytes) to KeyObject
  const xSpkiPrefix = Buffer.from("302a300506032b656e032100", "hex");
  const recipientKeyObj = crypto.createPublicKey({
    key: Buffer.concat([xSpkiPrefix, Buffer.from(recipientX25519RawPub)]),
    format: "der",
    type: "spki",
  });

  // Ephemeral Diffie-Hellman shared secret
  const sharedSecret = crypto.diffieHellman({
    privateKey: ephKey.privateKey,
    publicKey: recipientKeyObj,
  });

  // Derive message key via HKDF
  const msgKey = crypto.hkdfSync("sha256", sharedSecret, Buffer.alloc(0), Buffer.from("smolmail:envelope", "utf8"), 32);

  // Encrypt with ChaCha20-Poly1305
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("chacha20-poly1305", msgKey, nonce, { authTagLength: 16 });
  const ciphertext = Buffer.concat([cipher.update(innerPayload), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([
    ephRawPub,   // 32 B
    nonce,       // 12 B
    authTag,     // 16 B
    ciphertext,  // remaining
  ]);
}

/**
 * Opens and verifies an incoming sealed envelope.
 * @param {object} recipientIdentity - Recipient's identity object
 * @param {Buffer} envelopeBuf - Raw envelope bytes
 * @returns {{ senderAddress: string, senderPub: Buffer, plaintext: Buffer }}
 */
export function openEnvelope(recipientIdentity, envelopeBuf) {
  if (envelopeBuf.length < 32 + 12 + 16 + 32 + 64) {
    throw new Error("Envelope too short or malformed");
  }

  const ephRawPub = envelopeBuf.subarray(0, 32);
  const nonce = envelopeBuf.subarray(32, 44);
  const authTag = envelopeBuf.subarray(44, 60);
  const ciphertext = envelopeBuf.subarray(60);

  // Convert ephemeral raw pub to KeyObject
  const xSpkiPrefix = Buffer.from("302a300506032b656e032100", "hex");
  const ephKeyObj = crypto.createPublicKey({
    key: Buffer.concat([xSpkiPrefix, ephRawPub]),
    format: "der",
    type: "spki",
  });

  // Diffie-Hellman
  const sharedSecret = crypto.diffieHellman({
    privateKey: recipientIdentity.encryption.privateKey,
    publicKey: ephKeyObj,
  });

  // Derive message key
  const msgKey = crypto.hkdfSync("sha256", sharedSecret, Buffer.alloc(0), Buffer.from("smolmail:envelope", "utf8"), 32);

  // Decrypt
  const decipher = crypto.createDecipheriv("chacha20-poly1305", msgKey, nonce, { authTagLength: 16 });
  decipher.setAuthTag(authTag);
  const innerPayload = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

  const senderRawPub = innerPayload.subarray(0, 32);
  const signature = innerPayload.subarray(32, 96);
  const plaintext = innerPayload.subarray(96);

  // Verify sender signature
  const edSpkiPrefix = Buffer.from("302a300506032b6570032100", "hex");
  const senderKeyObj = crypto.createPublicKey({
    key: Buffer.concat([edSpkiPrefix, senderRawPub]),
    format: "der",
    type: "spki",
  });

  const valid = crypto.verify(null, plaintext, senderKeyObj, signature);
  if (!valid) {
    throw new Error("Invalid sender signature on decrypted payload");
  }

  return {
    senderAddress: senderRawPub.toString("hex"),
    senderPub: senderRawPub,
    plaintext,
  };
}
