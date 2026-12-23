package org.html5.putty;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Parses public OpenSSH/ssh-keyscan lines and fingerprints the SSH wire-format key blob. */
public final class SshPublicKey {
    public static final int MAX_INPUT_CHARS = 65536;
    public static final int MAX_LINES = 128;
    public static final int MAX_BLOB_BYTES = 16384;
    private static final Pattern ALGORITHM = Pattern.compile("(?:ssh-[A-Za-z0-9@._+-]+|ecdsa-sha2-[A-Za-z0-9@._+-]+|sk-ssh-[A-Za-z0-9@._+-]+)");
    private static final Pattern BASE64 = Pattern.compile("[A-Za-z0-9+/]+={0,2}");

    private SshPublicKey() {}

    public static final class Key {
        public final String host, algorithm, fingerprint;
        private Key(String host, String algorithm, String fingerprint) {
            this.host = host; this.algorithm = algorithm; this.fingerprint = fingerprint;
        }
        @Override public String toString() { return (host.isEmpty() ? "public key" : host) + " — " + algorithm + " — " + fingerprint; }
    }

    /** Accepts ordinary OpenSSH public-key lines and ssh-keyscan/known_hosts lines. */
    public static List<Key> parse(String input) {
        if (input == null || input.isEmpty()) throw new IllegalArgumentException("Paste an OpenSSH public key or ssh-keyscan output.");
        if (input.length() > MAX_INPUT_CHARS) throw new IllegalArgumentException("Input exceeds 64 KiB.");
        if (input.indexOf('\0') >= 0) throw new IllegalArgumentException("NUL bytes are not allowed in key text.");
        String[] lines = input.split("\\r?\\n", -1);
        if (lines.length > MAX_LINES) throw new IllegalArgumentException("Input exceeds 128 lines.");
        Map<String, Key> unique = new LinkedHashMap<>();
        for (String line : lines) {
            String trimmed = line.trim();
            if (trimmed.isEmpty() || trimmed.startsWith("#")) continue;
            String[] fields = trimmed.split("\\s+");
            int typeIndex = -1;
            for (int i = 0; i + 1 < fields.length; i++) {
                if (ALGORITHM.matcher(fields[i]).matches()) { typeIndex = i; break; }
            }
            if (typeIndex < 0) continue; // Permit ssh-keyscan comments/status lines around valid keys.
            String algorithm = fields[typeIndex];
            String encoded = fields[typeIndex + 1];
            if (!BASE64.matcher(encoded).matches()) throw new IllegalArgumentException("Malformed Base64 key for " + algorithm + ".");
            final byte[] blob;
            try { blob = Base64.getDecoder().decode(encoded); }
            catch (IllegalArgumentException malformed) { throw new IllegalArgumentException("Malformed Base64 key for " + algorithm + "."); }
            String canonicalBase64 = Base64.getEncoder().withoutPadding().encodeToString(blob);
            if (!canonicalBase64.equals(encoded.replaceFirst("=+$", ""))) throw new IllegalArgumentException("Noncanonical Base64 public key.");
            if (blob.length < 8 || blob.length > MAX_BLOB_BYTES) throw new IllegalArgumentException("SSH public-key blob is empty or larger than 16 KiB.");
            String embeddedType = readWireType(blob);
            if (!algorithm.equals(embeddedType)) throw new IllegalArgumentException("Key type label does not match the embedded SSH key type.");
            String fingerprint = fingerprint(blob);
            String host = typeIndex == 0 ? "" : fields[0].startsWith("@") && typeIndex >= 2 ? fields[1] : fields[0];
            unique.putIfAbsent(fingerprint, new Key(host, algorithm, fingerprint));
        }
        if (unique.isEmpty()) throw new IllegalArgumentException("No supported OpenSSH public-key lines were found. Private keys and fingerprints alone are not accepted here.");
        return new ArrayList<>(unique.values());
    }

    private static String readWireType(byte[] blob) {
        ByteBuffer bytes = ByteBuffer.wrap(blob).order(ByteOrder.BIG_ENDIAN);
        long length = Integer.toUnsignedLong(bytes.getInt());
        if (length < 1 || length > 256 || length >= bytes.remaining()) throw new IllegalArgumentException("Malformed SSH public-key wire format.");
        byte[] name = new byte[(int) length];
        bytes.get(name);
        try {
            return StandardCharsets.US_ASCII.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(name)).toString();
        } catch (CharacterCodingException invalid) { throw new IllegalArgumentException("Malformed SSH key type in public-key blob."); }
    }

    private static String fingerprint(byte[] blob) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(blob);
            return "SHA256:" + Base64.getEncoder().withoutPadding().encodeToString(digest);
        } catch (NoSuchAlgorithmException impossible) { throw new IllegalStateException("SHA-256 is unavailable.", impossible); }
    }
}
