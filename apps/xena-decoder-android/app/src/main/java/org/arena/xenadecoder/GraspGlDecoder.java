package org.arena.xenadecoder;

import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/** Static reader for EXE-bound GRASP 4.00d GL libraries. Never executes input bytes. */
public final class GraspGlDecoder {
    private static final long MAX_INPUT_BYTES = 512L * 1024L * 1024L;
    private static final long MAX_MEMBER_BYTES = 256L * 1024L * 1024L;
    private static final int DIRECTORY_ENTRY_BYTES = 17;
    private static final long KEY_MULTIPLIER = 0x7cf7L;

    private GraspGlDecoder() { }

    public static final class Info {
        public final long libraryOffset;
        public final int keyWord;
        public final String sourceSha256;
        public final List<Member> members;

        Info(long libraryOffset, int keyWord, String sourceSha256, List<Member> members) {
            this.libraryOffset = libraryOffset;
            this.keyWord = keyWord;
            this.sourceSha256 = sourceSha256;
            this.members = Collections.unmodifiableList(members);
        }
    }

    public static final class Member {
        public final String name;
        public final long offset;
        public final long length;
        Member(String name, long offset, long length) {
            this.name = name;
            this.offset = offset;
            this.length = length;
        }
    }

    private static final class DirectoryRow {
        long offset;
        String name;
        DirectoryRow(long offset, String name) { this.offset = offset; this.name = name; }
    }

    /** Returns a validated library description; malformed/non-GRASP files fail closed. */
    public static Info inspect(File source) throws IOException {
        if (!source.isFile() || source.length() < 2 || source.length() > MAX_INPUT_BYTES) {
            throw new IOException("Input is not a readable file within the 512 MiB limit");
        }
        try (RandomAccessFile file = new RandomAccessFile(source, "r")) {
            long fileLength = file.length();
            long libraryOffset = mzLoadModuleSize(file, fileLength);
            long libraryLength = fileLength - libraryOffset;
            if (libraryLength < 2) throw new IOException("No GL library follows the executable load module");
            file.seek(libraryOffset);
            int directoryLength = readU16(file);
            long directoryEnd = 2L + directoryLength;
            if (directoryLength < DIRECTORY_ENTRY_BYTES || directoryEnd > libraryLength) {
                throw new IOException("Invalid GRASP directory size");
            }
            List<DirectoryRow> rows = new ArrayList<>();
            long pos = 2;
            while (pos + DIRECTORY_ENTRY_BYTES <= directoryEnd) {
                file.seek(libraryOffset + pos);
                long rawOffset = readU32(file);
                byte[] nameBytes = new byte[13];
                file.readFully(nameBytes);
                int n = 0;
                while (n < nameBytes.length && nameBytes[n] != 0) n++;
                String name = new String(nameBytes, 0, n, StandardCharsets.ISO_8859_1);
                rows.add(new DirectoryRow(rawOffset, name));
                pos += DIRECTORY_ENTRY_BYTES;
            }
            if (rows.isEmpty() || rows.get(0).name.isEmpty()) throw new IOException("Empty GRASP library directory");
            int keyWord = (int) ((rows.get(0).offset >>> 16) & 0xffff);
            rows.get(0).offset &= 0xffff;

            List<DirectoryRow> entries = new ArrayList<>();
            boolean terminatorSeen = false;
            Set<String> names = new HashSet<>();
            for (DirectoryRow row : rows) {
                if (row.name.isEmpty()) { terminatorSeen = true; continue; }
                if (terminatorSeen) throw new IOException("GRASP directory contains entries after its terminator");
                validateMemberName(row.name);
                if (!names.add(row.name)) throw new IOException("Duplicate GRASP member name: " + row.name);
                entries.add(row);
            }
            byte[] table = inverseTable(permutationForKey(keyWord));
            List<Member> members = new ArrayList<>();
            long previousOffset = -1;
            for (int i = 0; i < entries.size(); i++) {
                DirectoryRow row = entries.get(i);
                long nextOffset = i + 1 < entries.size() ? entries.get(i + 1).offset : libraryLength;
                if (row.offset < 0 || row.offset > libraryLength - 4 || row.offset < previousOffset || nextOffset < row.offset + 4 || nextOffset > libraryLength) {
                    throw new IOException("GRASP member offset is outside the library: " + row.name);
                }
                file.seek(libraryOffset + row.offset);
                byte[] prefix = new byte[4];
                file.readFully(prefix);
                for (int p = 0; p < prefix.length; p++) prefix[p] = table[prefix[p] & 0xff];
                long storedLength = u32le(prefix, 0);
                long span = nextOffset - row.offset - 4;
                if (storedLength != span || storedLength > MAX_MEMBER_BYTES) {
                    throw new IOException("GRASP length prefix does not match the directory span for " + row.name);
                }
                members.add(new Member(row.name, row.offset, storedLength));
                previousOffset = row.offset;
            }
            if (members.isEmpty()) throw new IOException("No GRASP members found");
            return new Info(libraryOffset, keyWord, sha256(source), members);
        }
    }

    /** Extract members into a ZIP; if sourceHash matches the pinned reference, verify every digest. */
    public static Info extract(File source, File zipFile, String pinnedExeSha256,
                               Map<String, String> pinnedMemberSha256) throws IOException {
        Info info = inspect(source);
        boolean pinned = pinnedExeSha256 != null && info.sourceSha256.equalsIgnoreCase(pinnedExeSha256);
        byte[] table = inverseTable(permutationForKey(info.keyWord));
        List<String> manifestRows = new ArrayList<>();
        MessageDigest digest = newDigest();
        long total = 0;
        boolean success = false;
        try (RandomAccessFile input = new RandomAccessFile(source, "r");
             ZipOutputStream zip = new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(zipFile)))) {
            byte[] cipher = new byte[32 * 1024];
            for (Member member : info.members) {
                if (member.length > MAX_MEMBER_BYTES || total + member.length > MAX_INPUT_BYTES) {
                    throw new IOException("Decoded GL library exceeds the extraction safety limit");
                }
                digest.reset();
                ZipEntry entry = new ZipEntry(member.name);
                zip.putNextEntry(entry);
                input.seek(info.libraryOffset + member.offset + 4);
                long remaining = member.length;
                while (remaining > 0) {
                    int count = (int) Math.min(cipher.length, remaining);
                    input.readFully(cipher, 0, count);
                    for (int i = 0; i < count; i++) cipher[i] = table[cipher[i] & 0xff];
                    zip.write(cipher, 0, count);
                    digest.update(cipher, 0, count);
                    remaining -= count;
                }
                zip.closeEntry();
                String actualHash = XenaDecoder.hex(digest.digest());
                if (pinned) {
                    String expected = pinnedMemberSha256.get(member.name);
                    if (expected == null || !actualHash.equalsIgnoreCase(expected)) {
                        throw new IOException("Pinned manifest SHA-256 mismatch for " + member.name);
                    }
                }
                total += member.length;
                manifestRows.add("    {\"name\":\"" + jsonEscape(member.name) + "\",\"library_offset\":" + member.offset +
                        ",\"length\":" + member.length + ",\"sha256\":\"" + actualHash + "\"}");
            }
            int expectedCount = 0;
            for (String ignored : pinnedMemberSha256.keySet()) expectedCount++;
            if (pinned && info.members.size() != expectedCount) {
                throw new IOException("Pinned manifest member count does not match this GRASP library");
            }
            StringBuilder manifest = new StringBuilder();
            manifest.append("{\n  \"source_sha256\":\"").append(info.sourceSha256).append("\",\n")
                    .append("  \"verified_against_pinned_manifest\":").append(pinned).append(",\n")
                    .append("  \"library_offset\":").append(info.libraryOffset).append(",\n")
                    .append("  \"key_word\":\"0x").append(String.format(Locale.ROOT, "%04x", info.keyWord)).append("\",\n")
                    .append("  \"cipher\":\"GRASPRT 4.00d byte substitution; xorshift31 >>13 <<18; seed=key*0x7cf7; inverse 256-swap table\",\n")
                    .append("  \"members\": [\n").append(String.join(",\n", manifestRows)).append("\n  ]\n}\n");
            zip.putNextEntry(new ZipEntry("MANIFEST.json"));
            zip.write(manifest.toString().getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
            success = true;
        } finally {
            if (!success && zipFile.exists()) // never leave a misleading partial archive
                //noinspection ResultOfMethodCallIgnored
                zipFile.delete();
        }
        return info;
    }

    private static long mzLoadModuleSize(RandomAccessFile file, long fileLength) throws IOException {
        if (fileLength < 0x1c) return 0;
        file.seek(0);
        int m = file.read();
        int z = file.read();
        if (m != 'M' || z != 'Z') return 0;
        int cblp = readU16At(file, 2);
        int cp = readU16At(file, 4);
        if (cp == 0) throw new IOException("Invalid MZ page count");
        long size = cblp == 0 ? cp * 512L : (cp - 1L) * 512L + cblp;
        if (size < 0x1c || size > fileLength) throw new IOException("MZ load-module size is outside the file");
        return size;
    }

    private static int readU16At(RandomAccessFile file, long position) throws IOException {
        file.seek(position);
        return readU16(file);
    }
    private static int readU16(RandomAccessFile file) throws IOException {
        int low = file.read(); int high = file.read();
        if (low < 0 || high < 0) throw new IOException("Truncated GRASP input");
        return low | (high << 8);
    }
    private static long readU32(RandomAccessFile file) throws IOException {
        long a = readU16(file); long b = readU16(file);
        return a | (b << 16);
    }
    private static long u32le(byte[] bytes, int offset) {
        return (bytes[offset] & 0xffL) | ((bytes[offset + 1] & 0xffL) << 8) |
                ((bytes[offset + 2] & 0xffL) << 16) | ((bytes[offset + 3] & 0xffL) << 24);
    }

    private static byte[] permutationForKey(int keyWord) {
        long state = (((long) keyWord) * KEY_MULTIPLIER) & 0xffffffffL;
        byte[] permutation = new byte[256];
        for (int i = 0; i < 256; i++) permutation[i] = (byte) i;
        for (int i = 0; i < 256; i++) {
            long x = state & 0x7fffffffL;
            x ^= x >>> 13;
            x = (x ^ (x << 18)) & 0xffffffffL;
            state = x;
            int j = (int) (x & 0xffffL) & 0xff;
            byte temporary = permutation[i]; permutation[i] = permutation[j]; permutation[j] = temporary;
        }
        return permutation;
    }

    private static byte[] inverseTable(byte[] permutation) {
        byte[] inverse = new byte[256];
        for (int plain = 0; plain < 256; plain++) inverse[permutation[plain] & 0xff] = (byte) plain;
        return inverse;
    }

    private static void validateMemberName(String name) throws IOException {
        if (name.equals(".") || name.equals("..") || name.contains("/") || name.contains("\\") ||
                name.indexOf(':') >= 0 || name.chars().anyMatch(c -> c < 0x20 || c == 0x7f)) {
            throw new IOException("Unsafe GRASP member name");
        }
    }

    private static String sha256(File file) throws IOException {
        MessageDigest digest = newDigest();
        try (java.io.InputStream input = new java.io.FileInputStream(file)) {
            byte[] buffer = new byte[64 * 1024];
            int n;
            while ((n = input.read(buffer)) >= 0) if (n > 0) digest.update(buffer, 0, n);
        }
        return XenaDecoder.hex(digest.digest());
    }

    private static MessageDigest newDigest() {
        try { return MessageDigest.getInstance("SHA-256"); }
        catch (NoSuchAlgorithmException e) { throw new AssertionError(e); }
    }

    private static String jsonEscape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
