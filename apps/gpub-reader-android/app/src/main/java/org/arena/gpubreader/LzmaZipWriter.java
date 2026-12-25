package org.arena.gpubreader;

import SevenZip.Compression.LZMA.Encoder;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.CRC32;

/** Writes single-disk, non-ZIP64 ZIP archives using the standard ZIP LZMA method 14. */
final class LzmaZipWriter {
    private static final int METHOD_LZMA = 14;
    private static final int VERSION_NEEDED = 63;
    private static final int LZMA_FLAGS_EOS_MARKER = 0x0002;
    private static final int DOS_DATE_1980_01_01 = 0x0021;
    private static final int MAX_MEMBER_BYTES = 8 * 1024 * 1024;
    private static final long MAX_ARCHIVE_BYTES = 32L * 1024L * 1024L;

    private static final class CentralRecord {
        final byte[] name;
        final long crc;
        final long compressedSize;
        final long size;
        final long offset;

        CentralRecord(byte[] name, long crc, long compressedSize, long size, long offset) {
            this.name = name;
            this.crc = crc;
            this.compressedSize = compressedSize;
            this.size = size;
            this.offset = offset;
        }
    }

    private LzmaZipWriter() { }

    static void write(File output, LinkedHashMap<String, byte[]> members) throws IOException {
        if (members.size() > 8192) throw new IOException("Gempub has too many ZIP members");
        List<CentralRecord> central = new ArrayList<>();
        long offset = 0;
        try (OutputStream out = new FileOutputStream(output)) {
            for (Map.Entry<String, byte[]> member : members.entrySet()) {
                String path = member.getKey();
                byte[] name = path.getBytes(StandardCharsets.UTF_8);
                byte[] body = member.getValue();
                if (name.length == 0 || name.length > 0xffff || path.startsWith("/") || path.contains("\\") || path.contains(".."))
                    throw new IOException("Unsafe or overlong Gempub member name: " + path);
                if (body.length > MAX_MEMBER_BYTES) throw new IOException("Gempub member exceeds 8 MiB: " + path);

                byte[] compressed = compress(body);
                CRC32 crc = new CRC32();
                crc.update(body);
                if (compressed.length > 0xffffffffL || body.length > 0xffffffffL || offset > 0xffffffffL)
                    throw new IOException("Gempub member requires unsupported ZIP64 sizes");
                long localLength = 30L + name.length + compressed.length;
                if (offset + localLength > MAX_ARCHIVE_BYTES) throw new IOException("Generated .gpub exceeds the 32 MiB container limit");

                write32(out, 0x04034b50L);
                write16(out, VERSION_NEEDED);
                write16(out, LZMA_FLAGS_EOS_MARKER);
                write16(out, METHOD_LZMA);
                write16(out, 0); // DOS time
                write16(out, DOS_DATE_1980_01_01);
                write32(out, crc.getValue());
                write32(out, compressed.length);
                write32(out, body.length);
                write16(out, name.length);
                write16(out, 0); // no local extra field
                out.write(name);
                out.write(compressed);
                central.add(new CentralRecord(name, crc.getValue(), compressed.length, body.length, offset));
                offset += localLength;
            }

            long centralOffset = offset;
            for (CentralRecord record : central) {
                write32(out, 0x02014b50L);
                write16(out, (3 << 8) | VERSION_NEEDED); // Unix, ZIP-LZMA 9.4 compatible version
                write16(out, VERSION_NEEDED);
                write16(out, LZMA_FLAGS_EOS_MARKER);
                write16(out, METHOD_LZMA);
                write16(out, 0); // DOS time
                write16(out, DOS_DATE_1980_01_01);
                write32(out, record.crc);
                write32(out, record.compressedSize);
                write32(out, record.size);
                write16(out, record.name.length);
                write16(out, 0); // extra length
                write16(out, 0); // comment length
                write16(out, 0); // disk number
                write16(out, 0); // internal attributes
                write32(out, 0); // external attributes
                write32(out, record.offset);
                out.write(record.name);
                offset += 46L + record.name.length;
            }
            long centralSize = offset - centralOffset;
            if (offset + 22 > MAX_ARCHIVE_BYTES) throw new IOException("Generated .gpub exceeds the 32 MiB container limit");
            if (central.size() > 0xffff || centralOffset > 0xffffffffL || centralSize > 0xffffffffL)
                throw new IOException("Gempub requires unsupported ZIP64 directory records");

            write32(out, 0x06054b50L);
            write16(out, 0);
            write16(out, 0);
            write16(out, central.size());
            write16(out, central.size());
            write32(out, centralSize);
            write32(out, centralOffset);
            write16(out, 0); // archive comment
        }
    }

    private static byte[] compress(byte[] input) throws IOException {
        Encoder encoder = new Encoder();
        int dictionarySize = 1 << 16;
        while (dictionarySize < input.length && dictionarySize < (1 << 20)) dictionarySize <<= 1;
        if (!encoder.SetAlgorithm(2) || !encoder.SetDictionarySize(dictionarySize)
                || !encoder.SetNumFastBytes(64) || !encoder.SetMatchFinder(1)
                || !encoder.SetLcLpPb(3, 0, 2)) {
            throw new IOException("Could not configure the ZIP-LZMA encoder");
        }
        encoder.SetEndMarkerMode(true);
        ByteArrayOutputStream compressed = new ByteArrayOutputStream(Math.min(input.length + 64, MAX_MEMBER_BYTES));
        compressed.write(9); // LZMA SDK major version
        compressed.write(4); // LZMA SDK minor version
        write16(compressed, Encoder.kPropSize);
        encoder.WriteCoderProperties(compressed);
        encoder.Code(new ByteArrayInputStream(input), compressed, input.length, -1, null);
        return compressed.toByteArray();
    }

    private static void write16(OutputStream out, long value) throws IOException {
        out.write((int) value & 0xff);
        out.write((int) (value >>> 8) & 0xff);
    }

    private static void write32(OutputStream out, long value) throws IOException {
        out.write((int) value & 0xff);
        out.write((int) (value >>> 8) & 0xff);
        out.write((int) (value >>> 16) & 0xff);
        out.write((int) (value >>> 24) & 0xff);
    }
}
