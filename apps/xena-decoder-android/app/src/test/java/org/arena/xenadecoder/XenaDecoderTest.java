package org.arena.xenadecoder;

import org.junit.Test;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

public class XenaDecoderTest {
    private static final String NS = XenaDecoder.BINARY_NS;

    @Test
    public void decodesWhitespaceWrappedBase64AndReportsNameAndDigest() throws Exception {
        String xml = "<?xml version=\"1.0\"?><xena><meta_data><input_source_uri>file:/tmp/hello.txt</input_source_uri></meta_data>" +
                "<content><binary-object:binary-object xmlns:binary-object=\"" + NS + "\">\n aGVs\r\nbG8gd29ybGQ= \n" +
                "</binary-object:binary-object></content></xena>";
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        XenaDecoder.Result result = XenaDecoder.decode(new ByteArrayInputStream(xml.getBytes(StandardCharsets.UTF_8)), output);
        assertArrayEquals("hello world".getBytes(StandardCharsets.UTF_8), output.toByteArray());
        assertEquals("hello.txt", result.outputName);
        assertEquals(11, result.byteCount);
        assertEquals("b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9", result.sha256);
    }

    @Test
    public void decodesRealXenaWrapperFromDriveArchive() throws Exception {
        try (java.io.InputStream input = getClass().getResourceAsStream("/org/arena/xenadecoder/drive-about.txt_Binary.xena")) {
            assertNotNull("real Drive Xena wrapper fixture", input);
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            XenaDecoder.Result result = XenaDecoder.decode(input, output);
            assertEquals("about.txt", result.outputName);
            assertEquals(3532, result.byteCount);
            assertEquals("e7c63644509a2f889920b4a4095a0102d419a6b8823afe8991ace85edb2fa495", result.sha256);
        }
    }

    @Test
    public void rejectsDoctypeAndInvalidBase64() throws Exception {
        String doctype = "<!DOCTYPE xena [<!ENTITY x SYSTEM 'file:///etc/passwd'>]><xena><meta_data/><content><b:binary-object xmlns:b=\"" + NS + "\">AA==</b:binary-object></content></xena>";
        assertFails(doctype);
        String invalid = "<xena><content><b:binary-object xmlns:b=\"" + NS + "\">AA=A</b:binary-object></content></xena>";
        assertFails(invalid);
    }

    @Test
    public void sanitizesMetadataFilenames() {
        assertEquals("decoded.bin", XenaDecoder.sanitizeName("../../"));
        assertTrue(XenaDecoder.sanitizeName("hello?.txt").endsWith("_.txt"));
    }

    private void assertFails(String xml) throws Exception {
        try {
            XenaDecoder.decode(new ByteArrayInputStream(xml.getBytes(StandardCharsets.UTF_8)), new ByteArrayOutputStream());
            fail("Expected an invalid Xena document to be rejected");
        } catch (IOException expected) { }
    }
}
