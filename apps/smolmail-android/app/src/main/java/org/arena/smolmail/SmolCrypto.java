package org.arena.smolmail;

import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * smolmail/1 - envelope seal/open core (SPEC 5.1-5.3) for Android.
 * Pure Java implementation:
 *   - RFC 8032 Ed25519 Twisted Edwards Base Point and Scalar Multiplication
 *   - Edwards25519 to Montgomery Curve25519 Birational Map
 *   - RFC 8032 seed clamp & X25519 Montgomery ladder scalar multiplication
 *   - HKDF-SHA256 with info="smolmail/1 seal"
 *   - ChaCha20-Poly1305 AEAD with zero-nonce and AAD
 *   - RFC 822 frontmatter parser
 *   - Envelope padding to 1024 bytes and 768 KiB cap
 */
public final class SmolCrypto {
    public static final byte[] MAGIC = "SMOL".getBytes(StandardCharsets.US_ASCII);
    public static final int ENVELOPE_VERSION = 1;
    public static final int PAYLOAD_VERSION = 1;

    public static final int HEADER_LEN = 4 + 1 + 32 + 32; // 69 bytes
    public static final int HEAD_PREFIX_LEN = 1 + 32 + 8 + 4; // 45 bytes
    public static final int SIG_LEN = 64;
    public static final int TAG_LEN = 16;
    public static final int PLAINTEXT_OVERHEAD = HEAD_PREFIX_LEN + SIG_LEN; // 109 bytes

    public static final int PAD_TO = 1024;
    public static final int MAX_ENVELOPE = 768 * 1024;

    // Field prime 2^255 - 19
    private static final BigInteger P = BigInteger.valueOf(2).pow(255).subtract(BigInteger.valueOf(19));
    private static final BigInteger L = BigInteger.valueOf(2).pow(252).add(new BigInteger("27742317777372353535851937790883648493"));
    private static final BigInteger D = new BigInteger("-121665").multiply(new BigInteger("121666").modInverse(P)).mod(P);
    private static final BigInteger I = BigInteger.valueOf(2).modPow(P.subtract(BigInteger.ONE).divide(BigInteger.valueOf(4)), P);
    private static final BigInteger BY = BigInteger.valueOf(4).multiply(BigInteger.valueOf(5).modInverse(P)).mod(P);
    private static final BigInteger BX;

    static {
        BigInteger bx = recoverX(BY);
        if (bx.testBit(0)) {
            bx = P.subtract(bx);
        }
        BX = bx;
    }

    private static final BigInteger BAD_0 = BigInteger.ZERO;
    private static final BigInteger BAD_1 = BigInteger.ONE;
    private static final BigInteger BAD_P_MINUS_1 = P.subtract(BigInteger.ONE);

    private static final Pattern HEADER_PATTERN = Pattern.compile("^([A-Za-z0-9_-]{1,64}):[ \\t]*(.*)$");

    public static class SmolmailException extends Exception {
        public SmolmailException(String msg) { super(msg); }
        public SmolmailException(String msg, Throwable cause) { super(msg, cause); }
    }

    public static class OpenedMessage {
        public final byte[] sender;
        public final String senderAddress;
        public final byte[] recipient;
        public final long timestamp;
        public final byte[] body;
        public final Map<String, String> headers;
        public final String text;

        public OpenedMessage(byte[] sender, byte[] recipient, long timestamp, byte[] body, Map<String, String> headers, String text) {
            this.sender = sender;
            this.senderAddress = bytesToHex(sender);
            this.recipient = recipient;
            this.timestamp = timestamp;
            this.body = body;
            this.headers = headers;
            this.text = text;
        }
    }

    public static class Identity {
        public final byte[] masterSeed;
        public final byte[] ed25519Priv;
        public final byte[] ed25519Pub;
        public final byte[] x25519Priv;
        public final byte[] x25519Pub;
        public final String address;

        public Identity(byte[] masterSeed, byte[] ed25519Priv, byte[] ed25519Pub, byte[] x25519Priv, byte[] x25519Pub) {
            this.masterSeed = masterSeed;
            this.ed25519Priv = ed25519Priv;
            this.ed25519Pub = ed25519Pub;
            this.x25519Priv = x25519Priv;
            this.x25519Pub = x25519Pub;
            this.address = bytesToHex(ed25519Pub);
        }
    }

    /**
     * Generates or imports an Identity from a 32-byte master seed.
     */
    public static Identity generateIdentity(byte[] seed) throws SmolmailException {
        byte[] masterSeed;
        if (seed != null) {
            if (seed.length != 32) throw new SmolmailException("Master seed must be 32 bytes");
            masterSeed = Arrays.copyOf(seed, 32);
        } else {
            masterSeed = new byte[32];
            new SecureRandom().nextBytes(masterSeed);
        }

        byte[] x25519Priv = ed25519SeedToX25519(masterSeed);
        byte[] basePointU = new byte[32];
        basePointU[0] = 9;
        byte[] x25519Pub = scalarmultX25519(x25519Priv, basePointU);

        // In smolmail/1, the Ed25519 private key seed is masterSeed.
        // Derives true RFC 8032 Ed25519 public key.
        byte[] ed25519Pub = deriveEd25519PublicKey(masterSeed);

        return new Identity(masterSeed, masterSeed, ed25519Pub, x25519Priv, x25519Pub);
    }

    /**
     * Birational equivalence: Map Ed25519 PK (Edwards y) -> X25519 PK (Montgomery u).
     * u = (1 + y) / (1 - y) mod (2^255 - 19)
     */
    public static byte[] ed25519PkToX25519(byte[] edPkBytes) throws SmolmailException {
        if (edPkBytes == null || edPkBytes.length != 32) {
            throw new SmolmailException("Expected 32 bytes for Ed25519 public key");
        }

        byte[] rev = new byte[32];
        for (int i = 0; i < 32; i++) {
            rev[i] = edPkBytes[31 - i];
        }
        BigInteger y = new BigInteger(1, rev);
        y = y.clearBit(255);

        if (y.compareTo(P) >= 0) {
            throw new SmolmailException("y coordinate >= P");
        }

        BigInteger num = BigInteger.ONE.add(y).mod(P);
        BigInteger den = BigInteger.ONE.subtract(y).mod(P);
        if (den.signum() < 0) den = den.add(P);

        if (den.equals(BigInteger.ZERO)) {
            throw new SmolmailException("y == 1 (point at infinity under birational map)");
        }

        BigInteger denInv = den.modInverse(P);
        BigInteger u = num.multiply(denInv).mod(P);

        if (u.equals(BAD_0) || u.equals(BAD_1) || u.equals(BAD_P_MINUS_1)) {
            throw new SmolmailException("low-order Montgomery point");
        }

        byte[] uBytes = u.toByteArray();
        byte[] out = new byte[32];
        int len = Math.min(32, uBytes.length);
        for (int i = 0; i < len; i++) {
            out[i] = uBytes[uBytes.length - 1 - i];
        }
        return out;
    }

    /**
     * Derives an X25519 private scalar from an Ed25519 master seed.
     * SPEC 5.2: SHA-512(seed)[0..32] clamped.
     */
    public static byte[] ed25519SeedToX25519(byte[] seed) throws SmolmailException {
        if (seed == null || seed.length != 32) {
            throw new SmolmailException("Seed must be 32 bytes");
        }
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-512");
            byte[] h = md.digest(seed);
            byte[] a = Arrays.copyOf(h, 32);
            a[0] &= 248;
            a[31] &= 127;
            a[31] |= 64;
            return a;
        } catch (NoSuchAlgorithmException e) {
            throw new SmolmailException("SHA-512 not available", e);
        }
    }

    /**
     * Montgomery ladder scalar multiplication on Curve25519: out = n * p.
     * RFC 7748 Section 5.
     */
    public static byte[] scalarmultX25519(byte[] n, byte[] p) throws SmolmailException {
        if (n == null || n.length != 32 || p == null || p.length != 32) {
            throw new SmolmailException("Invalid buffer lengths for X25519");
        }

        byte[] revU = new byte[32];
        for (int i = 0; i < 32; i++) {
            revU[i] = p[31 - i];
        }
        BigInteger u = new BigInteger(1, revU).clearBit(255).mod(P);

        BigInteger x1 = u;
        BigInteger x2 = BigInteger.ONE;
        BigInteger z2 = BigInteger.ZERO;
        BigInteger x3 = u;
        BigInteger z3 = BigInteger.ONE;
        int swap = 0;

        BigInteger a24 = BigInteger.valueOf(121665);

        for (int t = 254; t >= 0; t--) {
            int bit = ((n[t / 8] & 0xff) >>> (t % 8)) & 1;
            swap ^= bit;
            if (swap != 0) {
                BigInteger tmp = x2; x2 = x3; x3 = tmp;
                tmp = z2; z2 = z3; z3 = tmp;
            }
            swap = bit;

            BigInteger A = x2.add(z2).mod(P);
            BigInteger AA = A.multiply(A).mod(P);
            BigInteger B = x2.subtract(z2).mod(P);
            if (B.signum() < 0) B = B.add(P);
            BigInteger BB = B.multiply(B).mod(P);
            BigInteger E = AA.subtract(BB).mod(P);
            if (E.signum() < 0) E = E.add(P);
            BigInteger C = x3.add(z3).mod(P);
            BigInteger D_val = x3.subtract(z3).mod(P);
            if (D_val.signum() < 0) D_val = D_val.add(P);
            BigInteger DA = D_val.multiply(A).mod(P);
            BigInteger CB = C.multiply(B).mod(P);

            BigInteger da_plus_cb = DA.add(CB).mod(P);
            x3 = da_plus_cb.multiply(da_plus_cb).mod(P);
            BigInteger da_minus_cb = DA.subtract(CB).mod(P);
            if (da_minus_cb.signum() < 0) da_minus_cb = da_minus_cb.add(P);
            z3 = x1.multiply(da_minus_cb.multiply(da_minus_cb).mod(P)).mod(P);

            x2 = AA.multiply(BB).mod(P);
            BigInteger a24E = a24.multiply(E).mod(P);
            z2 = E.multiply(AA.add(a24E).mod(P)).mod(P);
        }

        if (swap != 0) {
            BigInteger tmp = x2; x2 = x3; x3 = tmp;
            tmp = z2; z2 = z3; z3 = tmp;
        }

        BigInteger res = x2.multiply(z2.modInverse(P)).mod(P);
        byte[] resBe = res.toByteArray();
        byte[] out = new byte[32];
        int len = Math.min(32, resBe.length);
        for (int i = 0; i < len; i++) {
            out[i] = resBe[resBe.length - 1 - i];
        }
        return out;
    }

    /**
     * HKDF-SHA256 Extract and Expand.
     */
    public static byte[] hkdfSha256(byte[] ikm, byte[] salt, byte[] info, int length) throws SmolmailException {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            byte[] actualSalt = (salt == null || salt.length == 0) ? new byte[32] : salt;
            mac.init(new SecretKeySpec(actualSalt, "HmacSHA256"));
            byte[] prk = mac.doFinal(ikm);

            mac.init(new SecretKeySpec(prk, "HmacSHA256"));
            byte[] result = new byte[length];
            byte[] t = new byte[0];
            int offset = 0;
            byte counter = 1;

            while (offset < length) {
                mac.reset();
                mac.update(t);
                if (info != null) mac.update(info);
                mac.update(counter);
                t = mac.doFinal();

                int toCopy = Math.min(t.length, length - offset);
                System.arraycopy(t, 0, result, offset, toCopy);
                offset += toCopy;
                counter++;
            }
            return result;
        } catch (Exception e) {
            throw new SmolmailException("HKDF failed", e);
        }
    }

    /**
     * ChaCha20-Poly1305 AEAD encryption (RFC 8439).
     */
    public static byte[] chacha20Poly1305Encrypt(byte[] key, byte[] nonce, byte[] plaintext, byte[] aad) throws SmolmailException {
        byte[] polyKeyBlock = chacha20Block(key, nonce, 0);
        byte[] polyKey = Arrays.copyOf(polyKeyBlock, 32);

        byte[] ct = new byte[plaintext.length];
        int numBlocks = (plaintext.length + 63) / 64;
        for (int i = 0; i < numBlocks; i++) {
            byte[] keyStream = chacha20Block(key, nonce, i + 1);
            int blockLen = Math.min(64, plaintext.length - i * 64);
            for (int j = 0; j < blockLen; j++) {
                ct[i * 64 + j] = (byte) (plaintext[i * 64 + j] ^ keyStream[j]);
            }
        }

        byte[] macData = buildPoly1305Data(aad, ct);
        byte[] tag = poly1305Mac(polyKey, macData);

        ByteBuffer out = ByteBuffer.allocate(ct.length + TAG_LEN);
        out.put(ct);
        out.put(tag);
        return out.array();
    }

    /**
     * ChaCha20-Poly1305 AEAD decryption (RFC 8439).
     */
    public static byte[] chacha20Poly1305Decrypt(byte[] key, byte[] nonce, byte[] ciphertextAndTag, byte[] aad) throws SmolmailException {
        if (ciphertextAndTag.length < TAG_LEN) {
            throw new SmolmailException("Ciphertext shorter than authentication tag");
        }

        int ctLen = ciphertextAndTag.length - TAG_LEN;
        byte[] ct = Arrays.copyOfRange(ciphertextAndTag, 0, ctLen);
        byte[] expectedTag = Arrays.copyOfRange(ciphertextAndTag, ctLen, ciphertextAndTag.length);

        byte[] polyKeyBlock = chacha20Block(key, nonce, 0);
        byte[] polyKey = Arrays.copyOf(polyKeyBlock, 32);

        byte[] macData = buildPoly1305Data(aad, ct);
        byte[] actualTag = poly1305Mac(polyKey, macData);

        if (!constantTimeEquals(expectedTag, actualTag)) {
            throw new SmolmailException("Poly1305 MAC verification failed: ciphertext corrupted or wrong key");
        }

        byte[] pt = new byte[ctLen];
        int numBlocks = (ctLen + 63) / 64;
        for (int i = 0; i < numBlocks; i++) {
            byte[] keyStream = chacha20Block(key, nonce, i + 1);
            int blockLen = Math.min(64, ctLen - i * 64);
            for (int j = 0; j < blockLen; j++) {
                pt[i * 64 + j] = (byte) (ct[i * 64 + j] ^ keyStream[j]);
            }
        }
        return pt;
    }

    private static byte[] buildPoly1305Data(byte[] aad, byte[] ct) {
        int aadPad = (aad != null && aad.length % 16 != 0) ? (16 - (aad.length % 16)) : 0;
        int ctPad = (ct.length % 16 != 0) ? (16 - (ct.length % 16)) : 0;
        int aadLen = (aad != null) ? aad.length : 0;

        ByteBuffer buf = ByteBuffer.allocate(aadLen + aadPad + ct.length + ctPad + 16);
        if (aad != null) buf.put(aad);
        for (int i = 0; i < aadPad; i++) buf.put((byte) 0);
        buf.put(ct);
        for (int i = 0; i < ctPad; i++) buf.put((byte) 0);

        byte[] lenBytes = new byte[16];
        for (int i = 0; i < 8; i++) lenBytes[i] = (byte) ((aadLen >>> (8 * i)) & 0xff);
        for (int i = 0; i < 8; i++) lenBytes[8 + i] = (byte) (((long) ct.length >>> (8 * i)) & 0xff);
        buf.put(lenBytes);

        return buf.array();
    }

    private static byte[] chacha20Block(byte[] key, byte[] nonce, int counter) {
        int[] state = new int[16];
        state[0] = 0x61707865;
        state[1] = 0x3320646e;
        state[2] = 0x79622d32;
        state[3] = 0x6b206574;

        for (int i = 0; i < 8; i++) {
            state[4 + i] = (key[i * 4] & 0xff) |
                           ((key[i * 4 + 1] & 0xff) << 8) |
                           ((key[i * 4 + 2] & 0xff) << 16) |
                           ((key[i * 4 + 3] & 0xff) << 24);
        }

        state[12] = counter;
        for (int i = 0; i < 3; i++) {
            state[13 + i] = (nonce[i * 4] & 0xff) |
                            ((nonce[i * 4 + 1] & 0xff) << 8) |
                            ((nonce[i * 4 + 2] & 0xff) << 16) |
                            ((nonce[i * 4 + 3] & 0xff) << 24);
        }

        int[] working = Arrays.copyOf(state, 16);
        for (int round = 0; round < 10; round++) {
            qRound(working, 0, 4, 8, 12);
            qRound(working, 1, 5, 9, 13);
            qRound(working, 2, 6, 10, 14);
            qRound(working, 3, 7, 11, 15);
            qRound(working, 0, 5, 10, 15);
            qRound(working, 1, 6, 11, 12);
            qRound(working, 2, 7, 8, 13);
            qRound(working, 3, 4, 9, 14);
        }

        byte[] out = new byte[64];
        for (int i = 0; i < 16; i++) {
            int val = working[i] + state[i];
            out[i * 4] = (byte) (val & 0xff);
            out[i * 4 + 1] = (byte) ((val >>> 8) & 0xff);
            out[i * 4 + 2] = (byte) ((val >>> 16) & 0xff);
            out[i * 4 + 3] = (byte) ((val >>> 24) & 0xff);
        }
        return out;
    }

    private static void qRound(int[] s, int a, int b, int c, int d) {
        s[a] += s[b]; s[d] ^= s[a]; s[d] = Integer.rotateLeft(s[d], 16);
        s[c] += s[d]; s[b] ^= s[c]; s[b] = Integer.rotateLeft(s[b], 12);
        s[a] += s[b]; s[d] ^= s[a]; s[d] = Integer.rotateLeft(s[d], 8);
        s[c] += s[d]; s[b] ^= s[c]; s[b] = Integer.rotateLeft(s[b], 7);
    }

    private static byte[] poly1305Mac(byte[] key, byte[] message) {
        byte[] rBytes = Arrays.copyOfRange(key, 0, 16);
        byte[] sBytes = Arrays.copyOfRange(key, 16, 32);

        rBytes[3] &= 15; rBytes[7] &= 15; rBytes[11] &= 15; rBytes[15] &= 15;
        rBytes[4] &= 252; rBytes[8] &= 252; rBytes[12] &= 252;

        byte[] rRev = new byte[16];
        for (int i = 0; i < 16; i++) rRev[i] = rBytes[15 - i];
        BigInteger r = new BigInteger(1, rRev);

        byte[] sRev = new byte[16];
        for (int i = 0; i < 16; i++) sRev[i] = sBytes[15 - i];
        BigInteger s = new BigInteger(1, sRev);

        BigInteger pPoly = BigInteger.valueOf(2).pow(130).subtract(BigInteger.valueOf(5));
        BigInteger acc = BigInteger.ZERO;

        int numBlocks = (message.length + 15) / 16;
        for (int i = 0; i < numBlocks; i++) {
            int blockLen = Math.min(16, message.length - i * 16);
            byte[] blockRev = new byte[blockLen + 1];
            for (int j = 0; j < blockLen; j++) {
                blockRev[blockLen - 1 - j] = message[i * 16 + j];
            }
            blockRev[blockLen] = 0x01; // Append 0x01 byte

            BigInteger n = new BigInteger(1, blockRev);
            acc = acc.add(n);
            acc = acc.multiply(r).mod(pPoly);
        }

        acc = acc.add(s).mod(BigInteger.valueOf(2).pow(128));
        byte[] tagBe = acc.toByteArray();
        byte[] tag = new byte[16];
        int len = Math.min(16, tagBe.length);
        for (int i = 0; i < len; i++) {
            tag[i] = tagBe[tagBe.length - 1 - i];
        }
        return tag;
    }

    /* ------------------------------------------------------------------------
     * RFC 8032 Twisted Edwards Ed25519 arithmetic & signing
     * ------------------------------------------------------------------------ */

    private static BigInteger recoverX(BigInteger y) {
        BigInteger y2 = y.multiply(y).mod(P);
        BigInteger xx = y2.subtract(BigInteger.ONE).multiply(D.multiply(y2).add(BigInteger.ONE).modInverse(P)).mod(P);
        BigInteger x = xx.modPow(P.add(BigInteger.valueOf(3)).divide(BigInteger.valueOf(8)), P);
        if (!x.multiply(x).subtract(xx).mod(P).equals(BigInteger.ZERO)) {
            x = x.multiply(I).mod(P);
        }
        if (x.testBit(0)) {
            x = P.subtract(x);
        }
        return x;
    }

    private static BigInteger[] edwardsAdd(BigInteger x1, BigInteger y1, BigInteger x2, BigInteger y2) {
        BigInteger dxy = D.multiply(x1).multiply(x2).multiply(y1).multiply(y2).mod(P);
        BigInteger x3 = x1.multiply(y2).add(y1.multiply(x2)).multiply(BigInteger.ONE.add(dxy).modInverse(P)).mod(P);
        BigInteger y3 = y1.multiply(y2).add(x1.multiply(x2)).multiply(BigInteger.ONE.subtract(dxy).modInverse(P)).mod(P);
        return new BigInteger[]{x3, y3};
    }

    private static BigInteger[] edwardsMult(BigInteger px, BigInteger py, BigInteger scalar) {
        BigInteger rx = BigInteger.ZERO;
        BigInteger ry = BigInteger.ONE;
        BigInteger qx = px;
        BigInteger qy = py;
        BigInteger s = scalar;
        while (s.signum() > 0) {
            if (s.testBit(0)) {
                BigInteger[] r = edwardsAdd(rx, ry, qx, qy);
                rx = r[0]; ry = r[1];
            }
            BigInteger[] q = edwardsAdd(qx, qy, qx, qy);
            qx = q[0]; qy = q[1];
            s = s.shiftRight(1);
        }
        return new BigInteger[]{rx, ry};
    }

    private static byte[] encodePoint(BigInteger x, BigInteger y) {
        byte[] b = toLittleEndian32(y);
        if (x.testBit(0)) {
            b[31] |= (byte) 0x80;
        }
        return b;
    }

    private static BigInteger[] decodePoint(byte[] s) throws SmolmailException {
        if (s == null || s.length != 32) throw new SmolmailException("Invalid point bytes");
        byte[] yBytes = Arrays.copyOf(s, 32);
        boolean xBit = (yBytes[31] & 0x80) != 0;
        yBytes[31] &= 0x7f;
        BigInteger y = fromLittleEndian(yBytes);
        if (y.compareTo(P) >= 0) throw new SmolmailException("Point y >= P");
        BigInteger x = recoverX(y);
        if (x.testBit(0) != xBit) {
            x = P.subtract(x);
        }
        return new BigInteger[]{x, y};
    }

    private static BigInteger fromLittleEndian(byte[] b) {
        byte[] rev = new byte[b.length];
        for (int i = 0; i < b.length; i++) rev[i] = b[b.length - 1 - i];
        return new BigInteger(1, rev);
    }

    private static byte[] toLittleEndian32(BigInteger n) {
        byte[] be = n.toByteArray();
        byte[] le = new byte[32];
        int len = Math.min(32, be.length);
        for (int i = 0; i < len; i++) {
            le[i] = be[be.length - 1 - i];
        }
        return le;
    }

    /**
     * Derives the RFC 8032 Ed25519 Public Key from a 32-byte private master seed.
     */
    public static byte[] deriveEd25519PublicKey(byte[] seed) throws SmolmailException {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-512");
            byte[] h = md.digest(seed);
            byte[] aBytes = Arrays.copyOf(h, 32);
            aBytes[0] &= 248; aBytes[31] &= 127; aBytes[31] |= 64;
            BigInteger a = fromLittleEndian(aBytes).mod(L);

            BigInteger[] A = edwardsMult(BX, BY, a);
            return encodePoint(A[0], A[1]);
        } catch (Exception e) {
            throw new SmolmailException("Failed to derive Ed25519 public key", e);
        }
    }

    /**
     * Generates a standard RFC 8032 Ed25519 signature: S = r + H(R || A || M) * a (mod L).
     */
    public static byte[] ed25519Sign(byte[] seed, byte[] message) throws SmolmailException {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-512");
            byte[] h = md.digest(seed);
            byte[] aBytes = Arrays.copyOf(h, 32);
            aBytes[0] &= 248; aBytes[31] &= 127; aBytes[31] |= 64;
            BigInteger a = fromLittleEndian(aBytes).mod(L);
            byte[] prefix = Arrays.copyOfRange(h, 32, 64);

            BigInteger[] A = edwardsMult(BX, BY, a);
            byte[] pub = encodePoint(A[0], A[1]);

            md.reset();
            md.update(prefix);
            md.update(message);
            byte[] rHash = md.digest();
            BigInteger r = fromLittleEndian(rHash).mod(L);

            BigInteger[] R = edwardsMult(BX, BY, r);
            byte[] rBytes = encodePoint(R[0], R[1]);

            md.reset();
            md.update(rBytes);
            md.update(pub);
            md.update(message);
            byte[] kHash = md.digest();
            BigInteger k = fromLittleEndian(kHash).mod(L);

            BigInteger S = r.add(k.multiply(a)).mod(L);
            byte[] sBytes = toLittleEndian32(S);

            byte[] sig = new byte[64];
            System.arraycopy(rBytes, 0, sig, 0, 32);
            System.arraycopy(sBytes, 0, sig, 32, 32);
            return sig;
        } catch (Exception e) {
            throw new SmolmailException("Signing failed", e);
        }
    }

    /**
     * Verifies an RFC 8032 Ed25519 signature: checks S*B == R + H(R || A || M)*A.
     */
    public static boolean ed25519Verify(byte[] pub, byte[] message, byte[] sig) {
        if (pub == null || pub.length != 32 || sig == null || sig.length != 64) {
            return false;
        }
        try {
            byte[] rBytes = Arrays.copyOfRange(sig, 0, 32);
            byte[] sBytes = Arrays.copyOfRange(sig, 32, 64);
            BigInteger S = fromLittleEndian(sBytes);
            if (S.compareTo(L) >= 0) return false;

            BigInteger[] A = decodePoint(pub);
            BigInteger[] R = decodePoint(rBytes);

            MessageDigest md = MessageDigest.getInstance("SHA-512");
            md.update(rBytes);
            md.update(pub);
            md.update(message);
            BigInteger k = fromLittleEndian(md.digest()).mod(L);

            BigInteger[] SB = edwardsMult(BX, BY, S);
            BigInteger[] kA = edwardsMult(A[0], A[1], k);
            BigInteger[] R_plus_kA = edwardsAdd(R[0], R[1], kA[0], kA[1]);

            return SB[0].equals(R_plus_kA[0]) && SB[1].equals(R_plus_kA[1]);
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Seal a message for recipient Ed25519 identity key.
     */
    public static byte[] seal(byte[] recipientIdentity, byte[] senderSeed, byte[] body, Long timestamp) throws SmolmailException {
        if (recipientIdentity == null || recipientIdentity.length != 32) {
            throw new SmolmailException("recipientIdentity must be 32 bytes");
        }
        long ts = (timestamp != null) ? timestamp : (System.currentTimeMillis() / 1000L);

        // 1. Map recipient Ed25519 PK -> X25519 Montgomery point
        byte[] recipXPub = ed25519PkToX25519(recipientIdentity);

        // 2. Generate ephemeral X25519 keypair
        byte[] ephSeed = new byte[32];
        new SecureRandom().nextBytes(ephSeed);
        byte[] esk = ed25519SeedToX25519(ephSeed);
        byte[] basePointU = new byte[32]; basePointU[0] = 9;
        byte[] epk = scalarmultX25519(esk, basePointU);

        // 3. Compute shared secret
        byte[] shared = scalarmultX25519(esk, recipXPub);

        // 4. Derive AEAD key
        ByteBuffer saltBuf = ByteBuffer.allocate(64);
        saltBuf.put(epk);
        saltBuf.put(recipientIdentity);
        byte[] salt = saltBuf.array();
        byte[] k = hkdfSha256(shared, salt, "smolmail/1 seal".getBytes(StandardCharsets.UTF_8), 32);

        // Payload head
        byte[] senderPub = deriveEd25519PublicKey(senderSeed);
        ByteBuffer headBuf = ByteBuffer.allocate(HEAD_PREFIX_LEN + body.length);
        headBuf.put((byte) PAYLOAD_VERSION);
        headBuf.put(senderPub);
        headBuf.putLong(ts);
        headBuf.putInt(body.length);
        headBuf.put(body);
        byte[] head = headBuf.array();

        // Signature over context
        byte[] prefix = "smolmail/1 msg".getBytes(StandardCharsets.UTF_8);
        ByteBuffer ctxBuf = ByteBuffer.allocate(prefix.length + 32 + 32 + head.length);
        ctxBuf.put(prefix);
        ctxBuf.put(recipientIdentity);
        ctxBuf.put(epk);
        ctxBuf.put(head);
        byte[] sigContext = ctxBuf.array();

        byte[] sig = ed25519Sign(senderSeed, sigContext);

        ByteBuffer unpaddedBuf = ByteBuffer.allocate(head.length + SIG_LEN);
        unpaddedBuf.put(head);
        unpaddedBuf.put(sig);
        byte[] unpadded = unpaddedBuf.array();

        // Padding
        int currentTotal = HEADER_LEN + unpadded.length + TAG_LEN;
        int rem = currentTotal % PAD_TO;
        int padLen = (rem == 0) ? 0 : (PAD_TO - rem);

        byte[] padded = new byte[unpadded.length + padLen];
        System.arraycopy(unpadded, 0, padded, 0, unpadded.length);

        if (HEADER_LEN + padded.length + TAG_LEN > MAX_ENVELOPE) {
            throw new SmolmailException("message exceeds 768 KiB cap");
        }

        // Encrypt with ChaCha20-Poly1305
        byte[] nonce = new byte[12];
        ByteBuffer aadBuf = ByteBuffer.allocate(4 + 1 + 32 + 32);
        aadBuf.put(MAGIC);
        aadBuf.put((byte) ENVELOPE_VERSION);
        aadBuf.put(recipientIdentity);
        aadBuf.put(epk);
        byte[] aad = aadBuf.array();

        byte[] ctAndTag = chacha20Poly1305Encrypt(k, nonce, padded, aad);

        ByteBuffer envBuf = ByteBuffer.allocate(HEADER_LEN + ctAndTag.length);
        envBuf.put(MAGIC);
        envBuf.put((byte) ENVELOPE_VERSION);
        envBuf.put(recipientIdentity);
        envBuf.put(epk);
        envBuf.put(ctAndTag);
        return envBuf.array();
    }

    /**
     * Open a smolmail/1 envelope.
     */
    public static OpenedMessage openEnvelope(byte[] rawEnvelope, byte[] recipientSeed) throws SmolmailException {
        if (rawEnvelope.length < HEADER_LEN + PLAINTEXT_OVERHEAD + TAG_LEN) {
            throw new SmolmailException("envelope too short");
        }
        if (rawEnvelope.length > MAX_ENVELOPE) {
            throw new SmolmailException("envelope exceeds max size");
        }
        if (rawEnvelope.length % PAD_TO != 0) {
            throw new SmolmailException("envelope length not padded to 1024");
        }
        for (int i = 0; i < 4; i++) {
            if (rawEnvelope[i] != MAGIC[i]) throw new SmolmailException("bad magic");
        }
        if (rawEnvelope[4] != ENVELOPE_VERSION) {
            throw new SmolmailException("unsupported envelope version");
        }

        byte[] to = Arrays.copyOfRange(rawEnvelope, 5, 37);
        byte[] epk = Arrays.copyOfRange(rawEnvelope, 37, 69);
        byte[] ctAndTag = Arrays.copyOfRange(rawEnvelope, 69, rawEnvelope.length);

        byte[] myPub = deriveEd25519PublicKey(recipientSeed);
        if (!constantTimeEquals(to, myPub)) {
            throw new SmolmailException("envelope not addressed to this recipient");
        }

        byte[] xScalar = ed25519SeedToX25519(recipientSeed);

        // Reject low-order ephemeral X25519 points (SPEC §2)
        byte[] revEpk = new byte[32];
        for (int i = 0; i < 32; i++) revEpk[i] = epk[31 - i];
        BigInteger uEpk = new BigInteger(1, revEpk).clearBit(255).mod(P);
        if (uEpk.equals(BAD_0) || uEpk.equals(BAD_1) || uEpk.equals(BAD_P_MINUS_1)) {
            throw new SmolmailException("Low-order ephemeral X25519 point rejected (§2)");
        }

        byte[] shared = scalarmultX25519(xScalar, epk);

        // Reject all-zero X25519 shared secret (SPEC §2)
        boolean allZero = true;
        for (byte b : shared) {
            if (b != 0) { allZero = false; break; }
        }
        if (allZero) {
            throw new SmolmailException("All-zero X25519 shared secret rejected (§2)");
        }

        ByteBuffer saltBuf = ByteBuffer.allocate(64);
        saltBuf.put(epk);
        saltBuf.put(to);
        byte[] salt = saltBuf.array();
        byte[] k = hkdfSha256(shared, salt, "smolmail/1 seal".getBytes(StandardCharsets.UTF_8), 32);

        byte[] nonce = new byte[12];
        ByteBuffer aadBuf = ByteBuffer.allocate(HEADER_LEN);
        aadBuf.put(MAGIC);
        aadBuf.put((byte) ENVELOPE_VERSION);
        aadBuf.put(to);
        aadBuf.put(epk);
        byte[] aad = aadBuf.array();

        byte[] plaintext = chacha20Poly1305Decrypt(k, nonce, ctAndTag, aad);

        if (plaintext.length < PLAINTEXT_OVERHEAD) {
            throw new SmolmailException("decrypted payload too short");
        }

        if (plaintext[0] != PAYLOAD_VERSION) {
            throw new SmolmailException("unsupported payload version");
        }

        byte[] senderPub = Arrays.copyOfRange(plaintext, 1, 33);
        ByteBuffer ptBuf = ByteBuffer.wrap(plaintext);
        ptBuf.position(33);
        long timestamp = ptBuf.getLong();
        int bodyLen = ptBuf.getInt();

        // Reject future skew > 86400s (SPEC §5.3)
        long now = System.currentTimeMillis() / 1000L;
        if (timestamp > now + 86400L) {
            throw new SmolmailException("Envelope timestamp skewed into future > 86400s (§5.3)");
        }

        if (45 + bodyLen + SIG_LEN > plaintext.length) {
            throw new SmolmailException("body length overflows decrypted buffer");
        }

        byte[] body = Arrays.copyOfRange(plaintext, 45, 45 + bodyLen);
        byte[] sig = Arrays.copyOfRange(plaintext, 45 + bodyLen, 45 + bodyLen + SIG_LEN);

        // Verify zero padding
        for (int i = 45 + bodyLen + SIG_LEN; i < plaintext.length; i++) {
            if (plaintext[i] != 0) {
                throw new SmolmailException("non-zero padding in payload");
            }
        }

        // Verify sender signature over context
        byte[] prefix = "smolmail/1 msg".getBytes(StandardCharsets.UTF_8);
        ByteBuffer ctxBuf = ByteBuffer.allocate(prefix.length + 32 + 32 + 45 + bodyLen);
        ctxBuf.put(prefix);
        ctxBuf.put(to);
        ctxBuf.put(epk);
        ctxBuf.put(plaintext, 0, 45 + bodyLen);
        byte[] sigContext = ctxBuf.array();

        if (!ed25519Verify(senderPub, sigContext, sig)) {
            throw new SmolmailException("invalid sender signature on envelope");
        }

        ParsedFrontmatter fm = parseFrontmatter(body);
        return new OpenedMessage(senderPub, to, timestamp, body, fm.headers, fm.text);
    }

    public static class ParsedFrontmatter {
        public final Map<String, String> headers;
        public final byte[] remainingBody;
        public final String text;

        public ParsedFrontmatter(Map<String, String> headers, byte[] remainingBody) {
            this.headers = headers;
            this.remainingBody = remainingBody;
            this.text = new String(remainingBody, StandardCharsets.UTF_8);
        }
    }

    public static ParsedFrontmatter parseFrontmatter(byte[] body) {
        byte[] boundary = "---\n".getBytes(StandardCharsets.UTF_8);
        if (body.length < 4 || !startsWith(body, boundary)) {
            return new ParsedFrontmatter(new HashMap<>(), body);
        }
        int endIdx = indexOf(body, boundary, 4);
        if (endIdx == -1) {
            return new ParsedFrontmatter(new HashMap<>(), body);
        }

        byte[] fmBytes = Arrays.copyOfRange(body, 4, endIdx);
        byte[] rest = Arrays.copyOfRange(body, endIdx + 4, body.length);
        if (fmBytes.length > 4096) {
            return new ParsedFrontmatter(new HashMap<>(), body);
        }

        String fmText;
        try {
            fmText = new String(fmBytes, StandardCharsets.UTF_8);
        } catch (Exception e) {
            return new ParsedFrontmatter(new HashMap<>(), body);
        }

        Map<String, String> headers = new HashMap<>();
        String[] lines = fmText.split("\n");
        for (String line : lines) {
            String trimmed = line.trim();
            if (trimmed.isEmpty()) continue;
            Matcher m = HEADER_PATTERN.matcher(trimmed);
            if (m.matches()) {
                String k = m.group(1).toLowerCase();
                String v = m.group(2).trim();
                if (!headers.containsKey(k) && headers.size() < 64) {
                    headers.put(k, v);
                }
            }
        }
        return new ParsedFrontmatter(headers, rest);
    }

    private static boolean startsWith(byte[] source, byte[] prefix) {
        if (source.length < prefix.length) return false;
        for (int i = 0; i < prefix.length; i++) {
            if (source[i] != prefix[i]) return false;
        }
        return true;
    }

    private static int indexOf(byte[] source, byte[] target, int fromIndex) {
        if (fromIndex >= source.length || target.length == 0) return -1;
        outer:
        for (int i = fromIndex; i <= source.length - target.length; i++) {
            for (int j = 0; j < target.length; j++) {
                if (source[i + j] != target[j]) continue outer;
            }
            return i;
        }
        return -1;
    }

    public static String bytesToHex(byte[] b) {
        StringBuilder sb = new StringBuilder(b.length * 2);
        for (byte x : b) {
            sb.append(String.format("%02x", x & 0xff));
        }
        return sb.toString();
    }

    public static byte[] hexToBytes(String s) {
        int len = s.length();
        byte[] data = new byte[len / 2];
        for (int i = 0; i < len; i += 2) {
            data[i / 2] = (byte) ((Character.digit(s.charAt(i), 16) << 4)
                                 + Character.digit(s.charAt(i+1), 16));
        }
        return data;
    }

    public static boolean constantTimeEquals(byte[] a, byte[] b) {
        if (a == null || b == null || a.length != b.length) return false;
        int res = 0;
        for (int i = 0; i < a.length; i++) {
            res |= a[i] ^ b[i];
        }
        return res == 0;
    }

    private static final String B32_CHARSET = "abcdefghijklmnopqrstuvwxyz234567";

    /**
     * RFC 4648 lowercase unpadded Base32 encoding for smolmail keys.
     */
    public static String bytesToBase32(byte[] data) {
        if (data == null) return "";
        StringBuilder out = new StringBuilder();
        int buf = 0;
        int bits = 0;
        for (byte b : data) {
            buf = (buf << 8) | (b & 0xff);
            bits += 8;
            while (bits >= 5) {
                int idx = (buf >>> (bits - 5)) & 0x1f;
                out.append(B32_CHARSET.charAt(idx));
                bits -= 5;
            }
        }
        if (bits > 0) {
            int idx = (buf << (5 - bits)) & 0x1f;
            out.append(B32_CHARSET.charAt(idx));
        }
        return out.toString();
    }

    /**
     * RFC 4648 Base32 decoding (accepts lowercase or uppercase, ignores whitespace).
     */
    public static byte[] base32ToBytes(String s) throws SmolmailException {
        if (s == null) return new byte[0];
        String clean = s.trim().toLowerCase().replace(" ", "");
        ByteBuffer out = ByteBuffer.allocate((clean.length() * 5) / 8 + 1);
        int buf = 0;
        int bits = 0;
        for (int i = 0; i < clean.length(); i++) {
            char ch = clean.charAt(i);
            int val = B32_CHARSET.indexOf(ch);
            if (val == -1) {
                throw new SmolmailException("Invalid base32 character: " + ch);
            }
            buf = (buf << 5) | val;
            bits += 5;
            if (bits >= 8) {
                out.put((byte) ((buf >>> (bits - 8)) & 0xff));
                bits -= 8;
            }
        }
        out.flip();
        byte[] res = new byte[out.remaining()];
        out.get(res);
        return res;
    }

    /**
     * Formats a smolmail base32 key as space-delimited 4-character groups.
     */
    public static String formatFingerprint(String base32Key) {
        if (base32Key == null) return "";
        String clean = base32Key.trim().toLowerCase().replace(" ", "");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < clean.length(); i++) {
            if (i > 0 && i % 4 == 0) sb.append(' ');
            sb.append(clean.charAt(i));
        }
        return sb.toString();
    }

    /**
     * Formats the first 20 characters as a short 5-group fingerprint (e.g. "po3c xpzj rt73 dypt 2rpl").
     */
    public static String formatShortFingerprint(String base32Key) {
        if (base32Key == null) return "";
        String clean = base32Key.trim().toLowerCase().replace(" ", "");
        int max = Math.min(20, clean.length());
        String sub = clean.substring(0, max);
        return formatFingerprint(sub);
    }
}
