package org.arena.gpubreader;

import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

public class Epub2GpubConverterTest {
    @Rule public TemporaryFolder temporary = new TemporaryFolder();

    @Test
    public void convertsWithoutEmbeddedMetadataUsingOpfAndWritesMetadataTxt() throws Exception {
        File epub = createEpub(null);
        File output = new File(temporary.getRoot(), "book.gpub");
        Epub2GpubConverter.Result result = Epub2GpubConverter.convert(epub, null, output);
        assertEquals("OPF Book", result.title);
        assertEquals("OPF metadata", result.metadataSource);
        try (ZipFile zip = new ZipFile(output)) {
            Map<String, String> meta = parseMetadata(read(zip, "metadata.txt"));
            assertEquals("OPF Book", meta.get("title"));
            assertEquals("A. Writer", meta.get("author"));
            assertEquals("en", meta.get("language"));
            assertEquals("book/index.gmi", meta.get("index"));
            assertEquals(ZipEntry.DEFLATED, zip.getEntry("metadata.txt").getMethod());
            assertTrue(read(zip, "book/index.gmi").contains("=> one.gmi One"));
            String chapter = read(zip, "book/one.gmi");
            assertTrue(chapter.contains("Hello from EPUB."));
            assertTrue(chapter.contains("Goodbye & later — ©."));
        }
    }

    @Test
    public void editorCreatesMetadataWhenNoInputMetadataExistsAndCanStoreZipMembers() throws Exception {
        File epub = createEpub(null);
        File output = new File(temporary.getRoot(), "edited-stored.gpub");
        Epub2GpubConverter.Result result = Epub2GpubConverter.convert(
                epub, null, "title: Curated title\nauthor: Editor name\nsubject: Reader notes\n",
                Epub2GpubConverter.COMPRESSION_STORED, output);
        assertEquals("Curated title", result.title);
        assertEquals("metadata editor over OPF metadata", result.metadataSource);
        try (ZipFile zip = new ZipFile(output)) {
            Map<String, String> meta = parseMetadata(read(zip, "metadata.txt"));
            assertEquals("Curated title", meta.get("title"));
            assertEquals("Editor name", meta.get("author"));
            assertEquals("Reader notes", meta.get("subject"));
            assertEquals("1.0.0", meta.get("gpubversion"));
            assertEquals("book/index.gmi", meta.get("index"));
            for (java.util.Enumeration<? extends ZipEntry> entries = zip.entries(); entries.hasMoreElements(); )
                assertEquals(ZipEntry.STORED, entries.nextElement().getMethod());
        }
    }

    @Test
    public void usesMetadataTxtEmbeddedAtZipRoot() throws Exception {
        File epub = createEpub("title: Embedded title\nauthor: Embedded author\nlanguage: de\nsubject: Field notes\n");
        File output = new File(temporary.getRoot(), "embedded.gpub");
        Epub2GpubConverter.Result result = Epub2GpubConverter.convert(epub, null, output);
        assertEquals("EPUB metadata.txt", result.metadataSource);
        try (ZipFile zip = new ZipFile(output)) {
            Map<String, String> meta = parseMetadata(read(zip, "metadata.txt"));
            assertEquals("Embedded title", meta.get("title"));
            assertEquals("Embedded author", meta.get("author"));
            assertEquals("de", meta.get("language"));
            assertEquals("Field notes", meta.get("subject"));
        }
    }

    @Test
    public void externalMetadataSidecarOverridesEmbeddedMetadata() throws Exception {
        File epub = createEpub("title: Embedded title\nauthor: Embedded author\n");
        File sidecar = new File(temporary.getRoot(), "metadata.txt");
        try (FileOutputStream out = new FileOutputStream(sidecar)) {
            out.write("title: Sidecar title\nauthor: Sidecar author\nlicense: CC BY\n".getBytes(StandardCharsets.UTF_8));
        }
        File output = new File(temporary.getRoot(), "sidecar.gpub");
        Epub2GpubConverter.Result result = Epub2GpubConverter.convert(epub, sidecar, output);
        assertEquals("sidecar metadata.txt over embedded metadata.txt", result.metadataSource);
        try (ZipFile zip = new ZipFile(output)) {
            Map<String, String> meta = parseMetadata(read(zip, "metadata.txt"));
            assertEquals("Sidecar title", meta.get("title"));
            assertEquals("Sidecar author", meta.get("author"));
            assertEquals("CC BY", meta.get("license"));
        }
    }

    @Test
    public void rejectsUnsafeExternalEntities() throws Exception {
        File epub = createEpub(null);
        File output = new File(temporary.getRoot(), "unsafe.gpub");
        // A malformed replacement container must fail rather than fetching entities.
        try (ZipOutputStream zip = new ZipOutputStream(new FileOutputStream(epub))) {
            put(zip, "META-INF/container.xml", "<!DOCTYPE container [<!ENTITY x SYSTEM 'file:///etc/passwd'>]><container xmlns=\"urn:oasis:names:tc:opendocument:xmlns:container\"><rootfiles><rootfile full-path=\"OEBPS/content.opf\"/></rootfiles></container>");
        }
        try {
            Epub2GpubConverter.convert(epub, null, output);
            throw new AssertionError("DTD-bearing EPUB must be rejected");
        } catch (java.io.IOException expected) {
            assertTrue(expected.getMessage().contains("XML") || expected.getMessage().contains("doctype") || expected.getMessage().contains("DOCTYPE"));
        }
    }

    private File createEpub(String embeddedMetadata) throws Exception {
        File file = new File(temporary.getRoot(), "source.epub");
        try (ZipOutputStream zip = new ZipOutputStream(new FileOutputStream(file))) {
            put(zip, "META-INF/container.xml", "<?xml version=\"1.0\"?><container xmlns=\"urn:oasis:names:tc:opendocument:xmlns:container\"><rootfiles><rootfile full-path=\"OEBPS/content.opf\" media-type=\"application/oebps-package+xml\"/></rootfiles></container>");
            put(zip, "OEBPS/content.opf", "<?xml version=\"1.0\"?><package xmlns=\"http://www.idpf.org/2007/opf\" version=\"3.0\"><metadata xmlns:dc=\"http://purl.org/dc/elements/1.1/\"><dc:title id=\"title\">OPF Book</dc:title><dc:creator id=\"author\">A. Writer</dc:creator><dc:language>en</dc:language><dc:rights>Public domain</dc:rights></metadata><manifest><item id=\"one\" href=\"text/one.xhtml\" media-type=\"application/xhtml+xml\"/></manifest><spine><itemref idref=\"one\"/></spine></package>");
            put(zip, "OEBPS/text/one.xhtml", "<?xml version=\"1.0\"?><html xmlns=\"http://www.w3.org/1999/xhtml\"><head><title>One</title></head><body><h1>Chapter</h1><p>Hello from EPUB. Goodbye &amp; later &mdash; &copy;.</p></body></html>");
            if (embeddedMetadata != null) put(zip, "metadata.txt", embeddedMetadata);
        }
        return file;
    }

    private static void put(ZipOutputStream zip, String name, String text) throws Exception {
        zip.putNextEntry(new ZipEntry(name));
        zip.write(text.getBytes(StandardCharsets.UTF_8));
        zip.closeEntry();
    }

    private static String read(ZipFile zip, String name) throws Exception {
        ZipEntry entry = zip.getEntry(name);
        assertNotNull("missing archive entry " + name, entry);
        try (java.io.InputStream in = zip.getInputStream(entry); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[1024]; int n;
            while ((n = in.read(buffer)) >= 0) if (n > 0) out.write(buffer, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private static Map<String, String> parseMetadata(String text) {
        Map<String, String> meta = new HashMap<>();
        for (String line : text.split("\\r?\\n")) {
            int colon = line.indexOf(':');
            if (colon > 0) meta.put(line.substring(0, colon).trim().toLowerCase(java.util.Locale.ROOT), line.substring(colon + 1).trim());
        }
        return meta;
    }
}
