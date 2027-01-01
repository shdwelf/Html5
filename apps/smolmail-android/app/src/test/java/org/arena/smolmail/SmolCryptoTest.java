package org.arena.smolmail;

import org.junit.Test;
import static org.junit.Assert.*;

import java.nio.charset.StandardCharsets;

public class SmolCryptoTest {

    @Test
    public void testBirationalEquivalenceAndSeedClamping() throws Exception {
        byte[] seed = new byte[32];
        for (int i = 0; i < 32; i++) seed[i] = 1;

        SmolCrypto.Identity id = SmolCrypto.generateIdentity(seed);
        assertNotNull(id.address);
        assertEquals(64, id.address.length());

        // Birational map of Ed25519 PK to X25519 PK
        byte[] mappedXPub = SmolCrypto.ed25519PkToX25519(id.ed25519Pub);
        assertNotNull(mappedXPub);
        assertEquals(32, mappedXPub.length);
        assertArrayEquals(id.x25519Pub, mappedXPub);
    }

    @Test
    public void testEd25519SigningAndVerification() throws Exception {
        byte[] seed = new byte[32];
        for (int i = 0; i < 32; i++) seed[i] = 7;

        SmolCrypto.Identity id = SmolCrypto.generateIdentity(seed);
        byte[] message = "100 CHALLENGE 4f2a71b80c3e91d5fa6e".getBytes(StandardCharsets.UTF_8);

        byte[] sig = SmolCrypto.ed25519Sign(id.masterSeed, message);
        assertNotNull(sig);
        assertEquals(64, sig.length);

        // Verify with matching public key
        boolean valid = SmolCrypto.ed25519Verify(id.ed25519Pub, message, sig);
        assertTrue("Signature must verify with derived public key", valid);

        // Tamper test
        byte[] tampered = message.clone();
        tampered[0] ^= 0x01;
        boolean invalid = SmolCrypto.ed25519Verify(id.ed25519Pub, tampered, sig);
        assertFalse("Tampered message must fail verification", invalid);
    }

    @Test
    public void testBase32AndServerKeyFingerprint() throws Exception {
        String publishedKey = "po3cxpzjrt73dypt2rplskbkywizr44afhqthaa5x47mfpe4kesq";
        byte[] rawKey = SmolCrypto.base32ToBytes(publishedKey);
        assertNotNull(rawKey);
        assertEquals(32, rawKey.length);

        // Re-encode and verify exact match
        String reEncoded = SmolCrypto.bytesToBase32(rawKey);
        assertEquals(publishedKey, reEncoded);

        // Fingerprint format
        String shortFp = SmolCrypto.formatShortFingerprint(publishedKey);
        assertEquals("po3c xpzj rt73 dypt 2rpl", shortFp);
    }

    @Test
    public void testEnvelopeSealAndOpenCycle() throws Exception {
        byte[] aliceSeed = new byte[32];
        for (int i = 0; i < 32; i++) aliceSeed[i] = 1;

        byte[] bobSeed = new byte[32];
        for (int i = 0; i < 32; i++) bobSeed[i] = 2;

        SmolCrypto.Identity alice = SmolCrypto.generateIdentity(aliceSeed);
        SmolCrypto.Identity bob = SmolCrypto.generateIdentity(bobSeed);

        String message = "---\n" +
                         "Date: 2026-04-18T12:00:00Z\n" +
                         "Subject: midnight coffee\n" +
                         "---\n" +
                         "meet at the usual frequency\n";

        byte[] sealed = SmolCrypto.seal(bob.ed25519Pub, alice.masterSeed, message.getBytes(StandardCharsets.UTF_8), 1776513600L);

        // Assert wire invariants
        assertEquals(0, sealed.length % SmolCrypto.PAD_TO);
        assertTrue(sealed.length <= SmolCrypto.MAX_ENVELOPE);
        assertEquals((byte)'S', sealed[0]);
        assertEquals((byte)'M', sealed[1]);
        assertEquals((byte)'O', sealed[2]);
        assertEquals((byte)'L', sealed[3]);
        assertEquals(SmolCrypto.ENVELOPE_VERSION, sealed[4]);

        // Bob opens envelope
        SmolCrypto.OpenedMessage opened = SmolCrypto.openEnvelope(sealed, bob.masterSeed);
        assertEquals(alice.address, opened.senderAddress);
        assertEquals(1776513600L, opened.timestamp);
        assertEquals("midnight coffee", opened.headers.get("subject"));
        assertEquals("meet at the usual frequency\n", opened.text);

        // Tamper test
        byte[] tampered = sealed.clone();
        tampered[tampered.length - 1] ^= 0x01;
        try {
            SmolCrypto.openEnvelope(tampered, bob.masterSeed);
            fail("Expected tamper rejection");
        } catch (SmolCrypto.SmolmailException expected) {
            assertTrue(expected.getMessage().contains("Poly1305 MAC verification failed"));
        }
    }
}
