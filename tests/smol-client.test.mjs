import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { generateIdentity, sealEnvelope, openEnvelope, deriveSubkey } from "../tools/smol-client/crypto.mjs";
import { createSmolmailServer } from "../tools/smol-client/server.mjs";
import { SmolmailClient } from "../tools/smol-client/client.mjs";

test("smolmail cryptographic building blocks: deterministic key derivation and sealed envelopes", () => {
  const seed = crypto.randomBytes(32);
  const id1 = generateIdentity(seed);
  const id2 = generateIdentity(seed);

  // Assert deterministic derivation from seed
  assert.equal(id1.address, id2.address);
  assert.equal(id1.signing.rawPub.toString("hex"), id2.signing.rawPub.toString("hex"));
  assert.equal(id1.encryption.rawPub.toString("hex"), id2.encryption.rawPub.toString("hex"));

  // Alice and Bob keypairs
  const alice = generateIdentity();
  const bob = generateIdentity();

  const secretMessage = "Confidential dispatch via smol.place/SPEC";
  const envelope = sealEnvelope(alice, bob.encryption.rawPub, secretMessage);

  // Bob decrypts
  const opened = openEnvelope(bob, envelope);
  assert.equal(opened.plaintext.toString("utf8"), secretMessage);
  assert.equal(opened.senderAddress, alice.address);

  // Tamper test: modifying a byte in ciphertext causes Poly1305 MAC verification failure
  const tampered = Buffer.from(envelope);
  tampered[tampered.length - 1] ^= 0x01;
  assert.throws(() => openEnvelope(bob, tampered), /unsupported state or unable to authenticate data/i);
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
    const envId = await senderClient.sendMessage(bob.address, bob.encryption.rawPub, messageText);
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

