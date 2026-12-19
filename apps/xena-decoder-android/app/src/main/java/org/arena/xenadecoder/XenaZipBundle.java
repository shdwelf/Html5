package org.arena.xenadecoder;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipException;
import java.util.zip.ZipInputStream;

/** Bounded, non-extracting reader for ZIP files that bundle Xena wrappers. */
public final class XenaZipBundle {
    static final long MAX_ARCHIVE_BYTES = 128L * 1024L * 1024L;
    static final long MAX_MEMBER_BYTES = 128L * 1024L * 1024L;
    static final long MAX_TOTAL_EXPANDED_BYTES = 512L * 1024L * 1024L;
    static final int MAX_ENTRY_COUNT = 2048;
    private static final int BUFFER_BYTES = 32 * 1024;

    private XenaZipBundle() { }

    public static final class Entry {
        public final String name;
        public final long size;
        public final long compressedSize;
        public final int method;

        Entry(String name, long size, long compressedSize, int method) {
            this.name = name;
            this.size = size;
            this.compressedSize = compressedSize;
            this.method = method;
        }

        @Override public String toString() {
            return name + "  ·  " + size + " bytes  ·  " + methodName(method);
        }
    }

    /** Scan and CRC-check every member; return only safe .xena file members. */
    public static List<Entry> listXenaEntries(InputStream input) throws IOException {
        WalkResult result = walk(input, null, null);
        return Collections.unmodifiableList(result.xenaEntries);
    }

    /** Copy one exact .xena member to output, validating all entries and CRCs. */
    public static Entry copyXenaEntry(InputStream input, String selectedName, OutputStream output) throws IOException {
        String safeSelected = validateName(selectedName, false);
        if (!isXena(safeSelected)) throw new IOException("Only .xena wrappers can be selected from a ZIP bundle");
        WalkResult result = walk(input, safeSelected, output);
        if (result.selected == null) throw new IOException("The selected .xena member is not present in this ZIP bundle");
        return result.selected;
    }

    private static WalkResult walk(InputStream source, String selectedName, OutputStream selectedOutput) throws IOException {
        WalkResult result = new WalkResult();
        byte[] buffer = new byte[BUFFER_BYTES];
        long totalExpanded = 0;
        int entries = 0;
        Set<String> names = new HashSet<>();
        try (ZipInputStream zip = new ZipInputStream(new ArchiveLimitInputStream(source))) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                if (++entries > MAX_ENTRY_COUNT) throw new ZipException("ZIP bundle has too many entries");
                String name = validateName(entry.getName(), entry.isDirectory());
                String collisionKey = name.toLowerCase(Locale.ROOT);
                if (!names.add(collisionKey)) throw new ZipException("ZIP bundle contains duplicate or case-colliding paths");
                int method = entry.getMethod();
                if (method != ZipEntry.STORED && method != ZipEntry.DEFLATED) {
                    throw new ZipException("Unsupported ZIP compression method " + method + "; this reader accepts Store (0) and Deflate (8)");
                }

                boolean isSelected = selectedName != null && selectedName.equals(name);
                boolean collect = !entry.isDirectory() && isXena(name);
                long memberBytes = 0;
                int n;
                while ((n = zip.read(buffer)) != -1) {
                    memberBytes += n;
                    totalExpanded += n;
                    if (memberBytes > MAX_MEMBER_BYTES) throw new ZipException("ZIP member exceeds the 128 MiB safety limit");
                    if (totalExpanded > MAX_TOTAL_EXPANDED_BYTES) throw new ZipException("ZIP expanded data exceeds the 512 MiB safety limit");
                    if (isSelected && selectedOutput != null) selectedOutput.write(buffer, 0, n);
                }
                zip.closeEntry(); // forces the JDK ZIP reader to finish size/CRC checks
                long declaredSize = entry.getSize();
                if (declaredSize >= 0 && declaredSize != memberBytes) throw new ZipException("ZIP member size does not match its data");
                if (collect) {
                    result.xenaEntries.add(new Entry(name, memberBytes, entry.getCompressedSize(), method));
                }
                if (isSelected) {
                    result.selected = new Entry(name, memberBytes, entry.getCompressedSize(), method);
                }
            }
        }
        if (selectedName != null && result.selected == null) throw new IOException("The selected .xena member is not present in this ZIP bundle");
        if (selectedOutput != null) selectedOutput.flush();
        return result;
    }

    private static String validateName(String rawName, boolean directory) throws IOException {
        if (rawName == null || rawName.isEmpty()) throw new ZipException("ZIP bundle contains an empty member name");
        if (rawName.startsWith("/") || rawName.startsWith("\\") || rawName.indexOf('\\') >= 0) {
            throw new ZipException("ZIP bundle contains an absolute or backslash path");
        }
        for (int i = 0; i < rawName.length(); i++) {
            if (Character.isISOControl(rawName.charAt(i))) throw new ZipException("ZIP bundle contains a control character in a path");
        }
        String name = directory && rawName.endsWith("/") ? rawName.substring(0, rawName.length() - 1) : rawName;
        if (name.isEmpty()) throw new ZipException("ZIP bundle contains an empty member path");
        String[] parts = name.split("/", -1);
        for (String part : parts) {
            if (part.isEmpty() || ".".equals(part) || "..".equals(part)) {
                throw new ZipException("ZIP bundle contains an unsafe path component");
            }
        }
        return name;
    }

    private static boolean isXena(String name) {
        return name.toLowerCase(Locale.ROOT).endsWith(".xena");
    }

    private static String methodName(int method) {
        if (method == ZipEntry.STORED) return "Store";
        if (method == ZipEntry.DEFLATED) return "Deflate";
        return "method " + method;
    }

    private static final class WalkResult {
        final List<Entry> xenaEntries = new ArrayList<>();
        Entry selected;
    }

    private static final class ArchiveLimitInputStream extends FilterInputStream {
        private long count;
        ArchiveLimitInputStream(InputStream input) { super(input); }

        @Override public int read() throws IOException {
            int value = super.read();
            if (value >= 0 && ++count > MAX_ARCHIVE_BYTES) throw new IOException("ZIP bundle exceeds the 128 MiB input limit");
            return value;
        }

        @Override public int read(byte[] bytes, int offset, int length) throws IOException {
            if (length == 0) return 0;
            int allowed = (int) Math.min(length, Math.max(1L, MAX_ARCHIVE_BYTES - count + 1));
            int read = super.read(bytes, offset, allowed);
            if (read > 0) {
                count += read;
                if (count > MAX_ARCHIVE_BYTES) throw new IOException("ZIP bundle exceeds the 128 MiB input limit");
            }
            return read;
        }
    }
}
