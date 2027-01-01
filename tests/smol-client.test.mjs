import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  generateIdentity,
  sealEnvelope,
  openEnvelope,
  deriveSubkey,
  ed25519PkToX25519,
  ed25519SeedToX25519,
  PAD_TO,
  MAGIC,
  ENVELOPE_VERSION,
} from "../tools/smol-client/crypto.mjs";
import { createSmolmailServer } from "../tools/smol-client/server.mjs";
import { SmolmailClient } from "../tools/smol-client/client.mjs";

test("smolmail cryptographic building blocks: deterministic key derivation and sealed envelopes (SPEC 5.1-5.3)", () => {
  const seed = crypto.randomBytes(32);
  const id1 = generateIdentity(seed);
  const id2 = generateIdentity(seed);

  // Assert deterministic derivation from seed
  assert.equal(id1.address, id2.address);
  assert.equal(id1.signing.rawPub.toString("hex"), id2.signing.rawPub.toString("hex"));
  assert.equal(id1.encryption.rawPub.toString("hex"), id2.encryption.rawPub.toString("hex"));

  // Verify birational equivalence: Edwards y -> Montgomery u
  const mappedXPub = ed25519PkToX25519(id1.signing.rawPub);
  assert.equal(mappedXPub.toString("hex"), id1.encryption.rawPub.toString("hex"));

  // Alice and Bob keypairs
  const alice = generateIdentity();
  const bob = generateIdentity();

  const msgWithFrontmatter =
    "---\n" +
    "Date: 2026-04-18T12:00:00Z\n" +
    "Subject: midnight coffee\n" +
    "---\n" +
    "meet at the usual frequency\n";

  const envelope = sealEnvelope(alice, bob.address, msgWithFrontmatter, 1776513600);

  // Wire format assertions
  assert.equal(envelope.length % PAD_TO, 0);
  assert.equal(envelope.subarray(0, 4).toString("utf8"), "SMOL");
  assert.equal(envelope[4], ENVELOPE_VERSION);

  // Bob decrypts
  const opened = openEnvelope(bob, envelope);
  assert.equal(opened.plaintext.toString("utf8"), msgWithFrontmatter);
  assert.equal(opened.senderAddress, alice.address);
  assert.equal(opened.timestamp, 1776513600);
  assert.equal(opened.headers.subject, "midnight coffee");
  assert.equal(opened.headers.date, "2026-04-18T12:00:00Z");
  assert.equal(opened.text, "meet at the usual frequency\n");

  // Tamper test: modifying a byte in ciphertext causes Poly1305 MAC verification failure
  const tampered = Buffer.from(envelope);
  tampered[tampered.length - 1] ^= 0x01;
  assert.throws(() => openEnvelope(bob, tampered), /MAC verification failed/i);

  // Re-addressing test: spoofing recipient in header causes address mismatch or MAC failure
  const readdressed = Buffer.from(envelope);
  alice.signing.rawPub.copy(readdressed, 5);
  assert.throws(() => openEnvelope(alice, readdressed), /envelope not addressed to this recipient|MAC verification failed/i);
});

test("smolmail cross-language interoperability: Python smolmail_envelope.py <-> Node.js crypto.mjs", () => {
  const aliceSeed = Buffer.alloc(32, 1);
  const bobSeed = Buffer.alloc(32, 2);

  const alice = generateIdentity(aliceSeed);
  const bob = generateIdentity(bobSeed);

  // 1. Python seals -> Node opens
  const pyScript = `
import sys
sys.path.insert(0, 'tools/smol-client')
import smolmail_envelope as se
from cryptography.hazmat.primitives.asymmetric import ed25519

alice_priv = ed25519.Ed25519PrivateKey.from_private_bytes(bytes([1]*32))
bob_priv = ed25519.Ed25519PrivateKey.from_private_bytes(bytes([2]*32))
bob_pub = bob_priv.public_key().public_bytes_raw()

msg = b"---\\nSubject: cross-test\\n---\\nhello from python"
env = se.seal(bob_pub, alice_priv, msg, timestamp=1776513600)
print(env.to_bytes().hex())
`;
  const pySealedHex = execFileSync("python3", ["-c", pyScript], { encoding: "utf8" }).trim();
  const pyEnvelope = Buffer.from(pySealedHex, "hex");

  const openedByNode = openEnvelope(bob, pyEnvelope);
  assert.equal(openedByNode.senderAddress, alice.address);
  assert.equal(openedByNode.headers.subject, "cross-test");
  assert.equal(openedByNode.text, "hello from python");

  // 2. Node seals -> Python opens
  const nodeMsg = "---\nSubject: node-to-python\n---\nhello from node";
  const nodeEnvelope = sealEnvelope(alice, bob.address, nodeMsg, 1776513600);

  const pyOpenScript = `
import sys
sys.path.insert(0, 'tools/smol-client')
import smolmail_envelope as se
from cryptography.hazmat.primitives.asymmetric import ed25519

bob_priv = ed25519.Ed25519PrivateKey.from_private_bytes(bytes([2]*32))
raw = bytes.fromhex("${nodeEnvelope.toString("hex")}")
msg = se.open_envelope(raw, bob_priv)
print(msg.headers.get("subject"))
print(msg.text)
`;
  const pyOpenOut = execFileSync("python3", ["-c", pyOpenScript], { encoding: "utf8" });
  assert.ok(pyOpenOut.includes("node-to-python"));
  assert.ok(pyOpenOut.includes("hello from node"));
});

test("smolmail 5 protocol operations: live TCP client-server interaction", async () => {
  const server = createSmolmailServer({ port: 0, host: "127.0.0.1" });
  const addr = await server.listen();
  const port = addr.port;

  const alice = generateIdentity();
  const bob = generateIdentity();

  try {
    // 1. Sender (Alice) connects and delivers an envelope to Bob (Operation 1 + Operation 2)
    const senderClient = new SmolmailClient({ identity: alice });
    await senderClient.connect("127.0.0.1", port);

    const messageText = "Greetings from Alice! Five operations, four primitives.";
    const envId = await senderClient.sendMessage(bob.address, messageText);
    assert.match(envId, /^env_[0-9a-f]+/);
    await senderClient.close();

    // 2. Recipient (Bob) connects, authenticates, lists, fetches and deletes (Operations 1, 3, 4, 5)
    const recipientClient = new SmolmailClient({ identity: bob });
    await recipientClient.connect("127.0.0.1", port);

    // Operation 3: LIST
    const list = await recipientClient.list();
    assert.equal(list.length, 1);
    assert.equal(list[0].id, envId);
    assert.ok(list[0].size > 0);

    // Operation 4: FETCH & DECRYPT
    const fetched = await recipientClient.fetchAndDecrypt(envId);
    assert.equal(fetched.plaintext.toString("utf8"), messageText);
    assert.equal(fetched.senderAddress, alice.address);

    // Operation 5: DELETE
    const deleted = await recipientClient.delete(envId);
    assert.equal(deleted, true);

    // Verify inbox is now empty
    const listAfterDelete = await recipientClient.list();
    assert.equal(listAfterDelete.length, 0);

    // Unauthorized access rejection
    const unauthClient = new SmolmailClient({ identity: null });
    await unauthClient.connect("127.0.0.1", port);
    await assert.rejects(() => unauthClient.list(), /401 Unauthorized/);
    await unauthClient.close();

    await recipientClient.close();
  } finally {
    await server.close();
  }
});
