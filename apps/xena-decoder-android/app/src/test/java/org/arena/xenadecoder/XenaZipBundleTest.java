package org.arena.xenadecoder;

import org.junit.Test;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

public class XenaZipBundleTest {
    @Test
    public void listsOnlyXenaMembersAcrossStoreAndDeflateAndCopiesSelectedMember() throws Exception {
        byte[] stored = xena("stored.txt", "stored body");
        byte[] deflated = xena("deflated.txt", "deflated body");
        byte[] bundle = zip(
                new Member("manifest.json", "{}".getBytes(StandardCharsets.UTF_8), ZipEntry.DEFLATED),
                new Member("docs/stored.xena", stored, ZipEntry.STORED),
                new Member("docs/nested/raw.EXE", new byte[]{'M', 'Z'}, ZipEntry.DEFLATED),
                new Member("more/deflated.xena", deflated, ZipEntry.DEFLATED));

        List<XenaZipBundle.Entry> entries = XenaZipBundle.listXenaEntries(new ByteArrayInputStream(bundle));
        assertEquals(2, entries.size());
        assertEquals("docs/stored.xena", entries.get(0).name);
        assertEquals(ZipEntry.STORED, entries.get(0).method);
        assertEquals(stored.length, entries.get(0).size);
        assertEquals("more/deflated.xena", entries.get(1).name);
        assertEquals(ZipEntry.DEFLATED, entries.get(1).method);

        ByteArrayOutputStream selected = new ByteArrayOutputStream();
        XenaZipBundle.copyXenaEntry(new ByteArrayInputStream(bundle), "more/deflated.xena", selected);
        assertArrayEquals(deflated, selected.toByteArray());

        ByteArrayOutputStream decoded = new ByteArrayOutputStream();
        XenaDecoder.Result result = XenaDecoder.decode(new ByteArrayInputStream(selected.toByteArray()), decoded);
        assertEquals("deflated.txt", result.outputName);
        assertArrayEquals("deflated body".getBytes(StandardCharsets.UTF_8), decoded.toByteArray());
    }

    @Test
    public void rejectsRawFileSelectionAndUnsafePaths() throws Exception {
        byte[] bundle = zip(new Member("gl/member.GL", new byte[]{1, 2}, ZipEntry.DEFLATED));
        assertTrue(XenaZipBundle.listXenaEntries(new ByteArrayInputStream(bundle)).isEmpty());
        try {
            XenaZipBundle.copyXenaEntry(new ByteArrayInputStream(bundle), "gl/member.GL", new ByteArrayOutputStream());
            fail("raw .GL member must not be selectable");
        } catch (IOException expected) { }

        byte[] traversal = zip(new Member("../outside.xena", xena("x", "x"), ZipEntry.DEFLATED));
        try {
            XenaZipBundle.listXenaEntries(new ByteArrayInputStream(traversal));
            fail("path traversal must be rejected even though no files are extracted");
        } catch (IOException expected) { }
    }

    @Test
    public void rejectsCorruptMemberDataDuringCrcCheckedScan() throws Exception {
        byte[] bundle = zip(new Member("one.xena", xena("one.txt", "a long body that compresses"), ZipEntry.DEFLATED));
        int nameLength = littleEndian16(bundle, 26);
        int extraLength = littleEndian16(bundle, 28);
        int dataOffset = 30 + nameLength + extraLength;
        bundle[dataOffset + 2] ^= 0x40;
        try {
            XenaZipBundle.listXenaEntries(new ByteArrayInputStream(bundle));
            fail("corrupt compressed member must be rejected");
        } catch (IOException expected) { }
    }

    @Test
    public void rejectsMissingSelectedMember() throws Exception {
        byte[] bundle = zip(new Member("one.xena", xena("one.txt", "one"), ZipEntry.DEFLATED));
        try {
            XenaZipBundle.copyXenaEntry(new ByteArrayInputStream(bundle), "missing.xena", new ByteArrayOutputStream());
            fail("missing member must be rejected");
        } catch (IOException expected) { }
    }

    private static int littleEndian16(byte[] bytes, int offset) {
        return (bytes[offset] & 0xff) | ((bytes[offset + 1] & 0xff) << 8);
    }

    private static byte[] xena(String name, String body) {
        String b64 = java.util.Base64.getEncoder().encodeToString(body.getBytes(StandardCharsets.UTF_8));
        String xml = "<?xml version=\"1.0\"?><xena><meta_data><input_source_uri>file:/" + name +
                "</input_source_uri></meta_data><content><b:binary-object xmlns:b=\"" + XenaDecoder.BINARY_NS +
                "\">" + b64 + "</b:binary-object></content></xena>";
        return xml.getBytes(StandardCharsets.UTF_8);
    }

    private static byte[] zip(Member... members) throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream output = new ZipOutputStream(bytes)) {
            for (Member member : members) {
                ZipEntry entry = new ZipEntry(member.name);
                entry.setMethod(member.method);
                if (member.method == ZipEntry.STORED) {
                    CRC32 crc = new CRC32();
                    crc.update(member.data);
                    entry.setSize(member.data.length);
                    entry.setCompressedSize(member.data.length);
                    entry.setCrc(crc.getValue());
                }
                output.putNextEntry(entry);
                output.write(member.data);
                output.closeEntry();
            }
        }
        return bytes.toByteArray();
    }

    private static final class Member {
        final String name;
        final byte[] data;
        final int method;
        Member(String name, byte[] data, int method) {
            this.name = name;
            this.data = data;
            this.method = method;
        }
    }
}
