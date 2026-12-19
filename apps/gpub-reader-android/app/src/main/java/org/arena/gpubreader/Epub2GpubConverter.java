package org.arena.gpubreader;

import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;
import org.xml.sax.Attributes;
import org.xml.sax.InputSource;
import org.xml.sax.SAXException;
import org.xml.sax.helpers.DefaultHandler;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.SAXParserFactory;

/** Static, offline EPUB-to-Gempub converter. Source members are never executed. */
public final class Epub2GpubConverter {
    private static final String CONTAINER_NS = "urn:oasis:names:tc:opendocument:xmlns:container";
    private static final String OPF_NS = "http://www.idpf.org/2007/opf";
    private static final String DC_NS = "http://purl.org/dc/elements/1.1/";
    private static final long MAX_EPUB_BYTES = 128L * 1024L * 1024L;
    private static final long MAX_EXPANDED_BYTES = 256L * 1024L * 1024L;
    private static final int MAX_ENTRY_BYTES = 16 * 1024 * 1024;
    private static final long MAX_ARCHIVE_ENTRY_BYTES = 64L * 1024L * 1024L;
    private static final long MAX_OUTPUT_BYTES = 32L * 1024L * 1024L;
    private static final int MAX_GPUB_MEMBER_BYTES = 8 * 1024 * 1024;
    private static final int MAX_ENTRIES = 8192;
    private static final int MAX_METADATA_BYTES = 1024 * 1024;
    public static final int COMPRESSION_STORED = ZipEntry.STORED;
    public static final int COMPRESSION_DEFLATED = ZipEntry.DEFLATED;
    public static final int COMPRESSION_LZMA = 14; // ZIP method 14 (LZMA SDK framing)

    private Epub2GpubConverter() { }

    public static final class Result {
        public final String title;
        public final String suggestedName;
        public final int spineItems;
        public final int chapters;
        public final String metadataSource;

        Result(String title, String suggestedName, int spineItems, int chapters, String metadataSource) {
            this.title = title;
            this.suggestedName = suggestedName;
            this.spineItems = spineItems;
            this.chapters = chapters;
            this.metadataSource = metadataSource;
        }
    }

    private static final class Item {
        String href;
        String properties;
        String mediaType;
        Item(String href, String properties, String mediaType) {
            this.href = href; this.properties = properties; this.mediaType = mediaType;
        }
    }

    private static final class Chapter {
        String name;
        String title;
        String text;
        Chapter(String name, String title, String text) {
            this.name = name; this.title = title; this.text = text;
        }
    }

    /**
     * Convert an EPUB file to a Gempub archive. An embedded root metadata.txt
     * is optional; an explicitly selected sidecar overlays it. Missing fields
     * fall back to OPF metadata. The output always contains metadata.txt.
     */
    public static Result convert(File epub, File sidecarMetadata, File output) throws IOException {
        return convert(epub, sidecarMetadata, "", COMPRESSION_DEFLATED, output);
    }

    /** Same conversion with optional Gempub metadata.txt editor text and ZIP method. */
    public static Result convert(File epub, File sidecarMetadata, String editorText,
                                 int compressionMethod, File output) throws IOException {
        if (compressionMethod != COMPRESSION_STORED && compressionMethod != COMPRESSION_DEFLATED
                && compressionMethod != COMPRESSION_LZMA)
            throw new IOException("Gempub output supports ZIP Store, Deflate, or LZMA compression");
        if (epub == null || !epub.isFile() || epub.length() < 22 || epub.length() > MAX_EPUB_BYTES)
            throw new IOException("EPUB must be a readable ZIP file no larger than 128 MiB");
        if (sidecarMetadata != null && (!sidecarMetadata.isFile() || sidecarMetadata.length() > MAX_METADATA_BYTES))
            throw new IOException("Sidecar metadata.txt must be a file no larger than 1 MiB");

        boolean success = false;
        try (ZipFile archive = new ZipFile(epub)) {
            validateArchive(archive);
            byte[] containerBytes = readEntry(archive, "META-INF/container.xml", 1024 * 1024);
            Document container = parseXml(containerBytes);
            Element rootfile = firstElement(container, CONTAINER_NS, "rootfile");
            if (rootfile == null) throw new IOException("EPUB has no container rootfile entry");
            String opfPath = safeArchivePath(rootfile.getAttribute("full-path"), "");
            if (opfPath.isEmpty()) throw new IOException("EPUB package path is empty");
            Document opf = parseXml(readEntry(archive, opfPath, 4 * 1024 * 1024));
            String opfDirectory = directory(opfPath);

            Map<String, String> metadata = readOpfMetadata(opf);
            Map<String, String> overrides = new LinkedHashMap<>();
            ZipEntry embedded = archive.getEntry("metadata.txt");
            String metadataSource = "OPF metadata";
            if (embedded != null) {
                overrides.putAll(parseMetadata(readEntry(archive, "metadata.txt", MAX_METADATA_BYTES)));
                metadataSource = "EPUB metadata.txt";
            }
            if (sidecarMetadata != null) {
                overrides.putAll(parseMetadata(readFile(sidecarMetadata, MAX_METADATA_BYTES)));
                metadataSource = embedded == null ? "sidecar metadata.txt" : "sidecar metadata.txt over embedded metadata.txt";
            }
            Map<String, String> editorOverrides = parseMetadataText(editorText == null ? "" : editorText);
            if (!editorOverrides.isEmpty()) {
                overrides.putAll(editorOverrides);
                metadataSource = "metadata editor over " + metadataSource;
            }
            for (String key : new String[]{"title", "author", "language", "license", "version"}) {
                String value = overrides.get(key);
                if (value != null && !value.isEmpty()) metadata.put(key, value);
            }
            if (metadata.get("title") == null || metadata.get("title").trim().isEmpty()) {
                String fallback = epub.getName();
                int dot = fallback.lastIndexOf('.');
                metadata.put("title", dot > 0 ? fallback.substring(0, dot) : fallback);
            }

            Map<String, Item> manifest = readManifest(opf);
            String coverPath = findCoverPath(opf, manifest, opfDirectory);
            List<String> spinePaths = readSpine(opf, manifest, opfDirectory);
            List<Chapter> chapters = new ArrayList<>();
            Set<String> names = new HashSet<>();
            names.add("index.gmi");
            List<String> index = new ArrayList<>();
            for (String path : spinePaths) {
                ZipEntry entry = archive.getEntry(path);
                if (entry == null) continue;
                String html = new String(readEntry(archive, path, MAX_ENTRY_BYTES), StandardCharsets.UTF_8);
                HtmlToGemtext converter = new HtmlToGemtext();
                String title;
                String gemtext;
                try {
                    converter.parse(html);
                    title = collapse(converter.title.toString());
                    gemtext = converter.result();
                } catch (Exception e) {
                    throw new IOException("Could not read EPUB spine document " + path + ": " + safeMessage(e), e);
                }
                String stem = basename(path);
                int ext = stem.lastIndexOf('.');
                if (ext > 0) stem = stem.substring(0, ext);
                if (stem.isEmpty()) stem = "chapter";
                stem = safeOutputBasename(stem);
                if (title.isEmpty()) title = stem;
                if (gemtext.equals("\n")) {
                    index.add("### " + title);
                    index.add("");
                    continue;
                }
                String chapterName = stem + ".gmi";
                for (int i = 2; names.contains(chapterName); i++) chapterName = stem + "-" + i + ".gmi";
                names.add(chapterName);
                if (gemtext.getBytes(StandardCharsets.UTF_8).length > MAX_GPUB_MEMBER_BYTES)
                    throw new IOException("Converted chapter exceeds the reader's 8 MiB member limit: " + chapterName);
                chapters.add(new Chapter(chapterName, title, gemtext));
                index.add("=> " + chapterName + " " + title);
                index.add("");
            }
            String indexText = join(index).trim() + "\n";
            if (indexText.getBytes(StandardCharsets.UTF_8).length > MAX_GPUB_MEMBER_BYTES)
                throw new IOException("Converted book index exceeds the reader's 8 MiB member limit");

            String coverName = null;
            byte[] coverBytes = null;
            if (coverPath != null) {
                ZipEntry cover = archive.getEntry(coverPath);
                if (cover != null && cover.getSize() >= 0 && cover.getSize() <= MAX_GPUB_MEMBER_BYTES) {
                    coverBytes = readEntry(archive, coverPath, MAX_GPUB_MEMBER_BYTES);
                    coverName = safeOutputBasename(basename(coverPath));
                }
            }
            writeGpub(output, metadata, overrides, chapters, indexText, coverName, coverBytes, compressionMethod);
            if (output.length() > MAX_OUTPUT_BYTES) throw new IOException("Generated .gpub exceeds the reader's 32 MiB container limit");
            success = true;
            String suggested = filename(metadata.get("author"), metadata.get("title"));
            return new Result(metadata.get("title"), suggested, spinePaths.size(), chapters.size(), metadataSource);
        } catch (IOException e) {
            throw e;
        } catch (Exception e) {
            throw new IOException("EPUB conversion failed: " + safeMessage(e), e);
        } finally {
            if (!success && output != null && output.exists()) {
                //noinspection ResultOfMethodCallIgnored
                output.delete();
            }
        }
    }

    private static void validateArchive(ZipFile archive) throws IOException {
        Enumeration<? extends ZipEntry> entries = archive.entries();
        Set<String> names = new HashSet<>();
        int count = 0;
        long expanded = 0;
        while (entries.hasMoreElements()) {
            ZipEntry entry = entries.nextElement();
            if (++count > MAX_ENTRIES) throw new IOException("EPUB contains too many ZIP entries");
            String name = entry.getName();
            validateInputName(name);
            if (!names.add(name)) throw new IOException("EPUB contains a duplicate ZIP member: " + name);
            if (entry.isDirectory()) continue;
            long size = entry.getSize();
            long compressed = entry.getCompressedSize();
            if (size < 0 || size > MAX_ARCHIVE_ENTRY_BYTES) throw new IOException("EPUB member size is unknown or exceeds 64 MiB: " + name);
            expanded += size;
            if (expanded > MAX_EXPANDED_BYTES) throw new IOException("EPUB exceeds the 256 MiB expanded size limit");
            if (compressed > 0 && size > compressed * 200L) throw new IOException("EPUB member has suspicious expansion ratio: " + name);
        }
        if (count == 0) throw new IOException("EPUB ZIP is empty");
    }

    private static void validateInputName(String name) throws IOException {
        if (name == null || name.isEmpty() || name.startsWith("/") || name.startsWith("\\") || name.contains("\\"))
            throw new IOException("Unsafe EPUB ZIP member path");
        for (String part : name.split("/")) if (part.equals("..")) throw new IOException("Unsafe EPUB ZIP member path: " + name);
    }

    private static byte[] readEntry(ZipFile archive, String name, int maxBytes) throws IOException {
        ZipEntry entry = archive.getEntry(name);
        if (entry == null) throw new IOException("Required EPUB member is missing: " + name);
        if (entry.getSize() > maxBytes) throw new IOException("EPUB member exceeds its size limit: " + name);
        try (InputStream input = archive.getInputStream(entry); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[16 * 1024];
            int count;
            int total = 0;
            while ((count = input.read(buffer)) >= 0) {
                if (count == 0) continue;
                total += count;
                if (total > maxBytes) throw new IOException("EPUB member exceeds its size limit: " + name);
                output.write(buffer, 0, count);
            }
            return output.toByteArray();
        }
    }

    private static byte[] readFile(File file, int maxBytes) throws IOException {
        if (file.length() > maxBytes) throw new IOException("metadata.txt exceeds the 1 MiB limit");
        try (InputStream input = new FileInputStream(file); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int n;
            while ((n = input.read(buffer)) >= 0) {
                if (n == 0) continue;
                if (output.size() + n > maxBytes) throw new IOException("metadata.txt exceeds the 1 MiB limit");
                output.write(buffer, 0, n);
            }
            return output.toByteArray();
        }
    }

    private static Document parseXml(byte[] bytes) throws IOException {
        try {
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setNamespaceAware(true);
            factory.setXIncludeAware(false);
            factory.setExpandEntityReferences(false);
            factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
            factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            return factory.newDocumentBuilder().parse(new ByteArrayInputStream(bytes));
        } catch (Exception e) {
            throw new IOException("Invalid or unsafe EPUB XML: " + safeMessage(e), e);
        }
    }

    private static Element firstElement(Document doc, String namespace, String local) {
        NodeList nodes = doc.getElementsByTagNameNS(namespace, local);
        return nodes.getLength() > 0 ? (Element) nodes.item(0) : null;
    }

    private static Map<String, String> readOpfMetadata(Document opf) {
        Map<String, String> result = new LinkedHashMap<>();
        result.put("title", firstDc(opf, "title", "title"));
        result.put("author", firstDc(opf, "creator", "author"));
        result.put("language", firstDc(opf, "language", null));
        result.put("license", firstDc(opf, "rights", null));
        Element root = opf.getDocumentElement();
        result.put("version", root == null ? "" : root.getAttribute("version"));
        return result;
    }

    private static String firstDc(Document doc, String local, String wantedId) {
        NodeList nodes = doc.getElementsByTagNameNS(DC_NS, local);
        for (int i = 0; i < nodes.getLength(); i++) {
            Element element = (Element) nodes.item(i);
            if (wantedId == null || wantedId.equals(element.getAttribute("id"))) {
                String value = collapse(element.getTextContent());
                if (!value.isEmpty()) return value;
            }
        }
        if (wantedId != null) {
            for (int i = 0; i < nodes.getLength(); i++) {
                String value = collapse(nodes.item(i).getTextContent());
                if (!value.isEmpty()) return value;
            }
        }
        return "";
    }

    private static Map<String, Item> readManifest(Document opf) {
        Map<String, Item> result = new LinkedHashMap<>();
        NodeList nodes = opf.getElementsByTagNameNS(OPF_NS, "item");
        for (int i = 0; i < nodes.getLength(); i++) {
            Element item = (Element) nodes.item(i);
            String id = item.getAttribute("id");
            if (!id.isEmpty()) result.put(id, new Item(item.getAttribute("href"), item.getAttribute("properties"), item.getAttribute("media-type")));
        }
        return result;
    }

    private static String findCoverPath(Document opf, Map<String, Item> manifest, String opfDirectory) throws IOException {
        String id = "";
        for (Map.Entry<String, Item> entry : manifest.entrySet()) {
            if ("cover.jpg".equals(entry.getKey()) || containsWord(entry.getValue().properties, "cover-image")) {
                id = entry.getKey(); break;
            }
        }
        NodeList metas = opf.getElementsByTagNameNS(OPF_NS, "meta");
        for (int i = 0; i < metas.getLength(); i++) {
            Element meta = (Element) metas.item(i);
            if ("cover".equalsIgnoreCase(meta.getAttribute("name")) && !meta.getAttribute("content").isEmpty()) {
                id = meta.getAttribute("content"); break;
            }
        }
        Item item = manifest.get(id);
        return item == null ? null : safeArchivePath(item.href, opfDirectory);
    }

    private static List<String> readSpine(Document opf, Map<String, Item> manifest, String opfDirectory) throws IOException {
        List<String> result = new ArrayList<>();
        NodeList refs = opf.getElementsByTagNameNS(OPF_NS, "itemref");
        for (int i = 0; i < refs.getLength(); i++) {
            Element ref = (Element) refs.item(i);
            Item item = manifest.get(ref.getAttribute("idref"));
            if (item == null || containsWord(item.properties, "nav")) continue;
            result.add(safeArchivePath(item.href, opfDirectory));
        }
        return result;
    }

    private static boolean containsWord(String values, String wanted) {
        for (String value : values.split("\\s+")) if (wanted.equals(value)) return true;
        return false;
    }

    private static String safeArchivePath(String href, String base) throws IOException {
        if (href == null || href.trim().isEmpty()) throw new IOException("Empty EPUB resource path");
        String path = href.trim();
        int suffix = path.length();
        int q = path.indexOf('?'); if (q >= 0) suffix = Math.min(suffix, q);
        int hash = path.indexOf('#'); if (hash >= 0) suffix = Math.min(suffix, hash);
        path = path.substring(0, suffix);
        try { path = java.net.URLDecoder.decode(path.replace("+", "%2B"), "UTF-8"); }
        catch (Exception e) { throw new IOException("Invalid escaped EPUB path", e); }
        if (path.startsWith("/") || path.startsWith("\\") || path.contains("\\")) throw new IOException("Unsafe absolute EPUB resource path");
        String combined = base == null || base.isEmpty() ? path : base + "/" + path;
        ArrayDeque<String> segments = new ArrayDeque<>();
        for (String segment : combined.split("/")) {
            if (segment.isEmpty() || segment.equals(".")) continue;
            if (segment.equals("..")) {
                if (segments.isEmpty()) throw new IOException("EPUB resource escapes the archive root");
                segments.removeLast();
            } else segments.addLast(segment);
        }
        if (segments.isEmpty()) throw new IOException("Invalid EPUB resource path");
        return joinPath(segments);
    }

    private static String directory(String path) {
        int slash = path.lastIndexOf('/'); return slash < 0 ? "" : path.substring(0, slash);
    }
    private static String basename(String path) {
        int slash = path.lastIndexOf('/'); return slash < 0 ? path : path.substring(slash + 1);
    }
    private static String safeOutputBasename(String path) {
        String result = path.replaceAll("[^A-Za-z0-9._ -]", "_");
        if (result.isEmpty() || result.equals(".") || result.equals("..")) return "cover.bin";
        return result.length() > 120 ? result.substring(result.length() - 120) : result;
    }

    private static Map<String, String> parseMetadata(byte[] bytes) throws IOException {
        return parseMetadataText(new String(bytes, StandardCharsets.UTF_8));
    }

    private static Map<String, String> parseMetadataText(String text) throws IOException {
        if (text.length() > MAX_METADATA_BYTES) throw new IOException("metadata.txt exceeds the 1 MiB limit");
        if (text.startsWith("\ufeff")) text = text.substring(1);
        Map<String, String> fields = new LinkedHashMap<>();
        for (String raw : text.split("\\r?\\n")) {
            String line = raw.trim();
            if (line.isEmpty() || line.startsWith("#")) continue;
            int colon = line.indexOf(':');
            if (colon <= 0) continue;
            String key = line.substring(0, colon).trim().toLowerCase(Locale.ROOT);
            String value = collapse(line.substring(colon + 1));
            if (!key.isEmpty() && !value.isEmpty()) fields.put(key, value);
        }
        return fields;
    }

    private static void writeGpub(File output, Map<String, String> meta, Map<String, String> overrides,
                                  List<Chapter> chapters, String indexText, String coverName,
                                  byte[] coverBytes, int compressionMethod) throws IOException {
        if (output.getParentFile() != null && !output.getParentFile().exists() && !output.getParentFile().mkdirs())
            throw new IOException("Could not create output directory");
        List<String> lines = new ArrayList<>();
        lines.add("title: " + safeMetadataValue(meta.get("title")));
        lines.add("gpubVersion: 1.0.0");
        if (coverName != null) lines.add("cover: " + coverName);
        lines.add("index: book/index.gmi");
        appendMeta(lines, "author", meta.get("author"));
        appendMeta(lines, "language", meta.get("language"));
        lines.add("charset: UTF-8");
        appendMeta(lines, "license", meta.get("license"));
        appendMeta(lines, "version", meta.get("version"));
        Set<String> reserved = new HashSet<>();
        Collections.addAll(reserved, "title", "gpubversion", "cover", "index", "author", "language", "charset", "license", "version");
        for (Map.Entry<String, String> entry : overrides.entrySet()) {
            if (!reserved.contains(entry.getKey())) appendMeta(lines, entry.getKey(), entry.getValue());
        }

        LinkedHashMap<String, byte[]> members = new LinkedHashMap<>();
        members.put("metadata.txt", (join(lines) + "\n").getBytes(StandardCharsets.UTF_8));
        members.put("book/index.gmi", indexText.getBytes(StandardCharsets.UTF_8));
        for (Chapter chapter : chapters)
            members.put("book/" + chapter.name, chapter.text.getBytes(StandardCharsets.UTF_8));
        if (coverName != null && coverBytes != null) members.put(coverName, coverBytes);

        if (compressionMethod == COMPRESSION_LZMA) {
            LzmaZipWriter.write(output, members);
        } else {
            try (ZipOutputStream zip = new ZipOutputStream(new FileOutputStream(output))) {
                for (Map.Entry<String, byte[]> member : members.entrySet())
                    put(zip, member.getKey(), member.getValue(), compressionMethod);
            }
        }
    }

    private static void put(ZipOutputStream zip, String path, byte[] bytes, int compressionMethod) throws IOException {
        if (bytes.length > MAX_GPUB_MEMBER_BYTES) throw new IOException("Converted Gempub member exceeds 8 MiB: " + path);
        ZipEntry entry = new ZipEntry(path);
        entry.setMethod(compressionMethod);
        if (compressionMethod == COMPRESSION_STORED) {
            java.util.zip.CRC32 crc = new java.util.zip.CRC32();
            crc.update(bytes);
            entry.setSize(bytes.length);
            entry.setCompressedSize(bytes.length);
            entry.setCrc(crc.getValue());
        }
        zip.putNextEntry(entry);
        zip.write(bytes);
        zip.closeEntry();
    }

    private static void appendMeta(List<String> lines, String key, String value) {
        if (value != null && !value.trim().isEmpty()) lines.add(key + ": " + safeMetadataValue(value));
    }
    private static String safeMetadataValue(String value) { return collapse(value == null ? "" : value).replace(":\n", " "); }

    private static String filename(String author, String title) {
        String base = (author == null || author.trim().isEmpty() ? "" : author.trim() + "_") + (title == null ? "book" : title.trim());
        base = base.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9._ -]", "_").trim().replaceAll("\\s+", "_");
        base = base.replaceAll("^\\.+", "");
        if (base.isEmpty()) base = "book";
        if (base.length() > 100) base = base.substring(0, 100);
        return base + ".gpub";
    }

    private static String collapse(String value) { return value == null ? "" : value.replaceAll("\\s+", " ").trim(); }
    private static String join(List<String> lines) { return String.join("\n", lines); }
    private static String joinPath(Iterable<String> parts) {
        StringBuilder out = new StringBuilder();
        for (String part : parts) { if (out.length() > 0) out.append('/'); out.append(part); }
        return out.toString();
    }
    private static String safeMessage(Throwable error) {
        String value = error.getMessage(); return value == null || value.trim().isEmpty() ? error.getClass().getSimpleName() : value;
    }

    private static final class HtmlToGemtext extends DefaultHandler {
        final StringBuilder title = new StringBuilder();
        private final List<String> blocks = new ArrayList<>();
        private final ArrayDeque<String> stack = new ArrayDeque<>();
        private StringBuilder current = new StringBuilder();
        private boolean inTitle;
        private int noterefDepth;

        void parse(String html) throws Exception {
            String safe = normalizeHtmlEntities(stripDoctype(html));
            SAXParserFactory factory = SAXParserFactory.newInstance();
            factory.setNamespaceAware(true);
            factory.setValidating(false);
            factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
            factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            org.xml.sax.XMLReader reader = factory.newSAXParser().getXMLReader();
            reader.setFeature("http://xml.org/sax/features/external-general-entities", false);
            reader.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            reader.setEntityResolver((publicId, systemId) -> new InputSource(new StringReader("")));
            reader.setContentHandler(this);
            reader.parse(new InputSource(new StringReader(safe)));
        }

        private String tag(String local, String qName) {
            String value = local == null || local.isEmpty() ? qName : local;
            int colon = value == null ? -1 : value.indexOf(':');
            return (colon >= 0 ? value.substring(colon + 1) : value).toLowerCase(Locale.ROOT);
        }

        @Override public void startElement(String uri, String localName, String qName, Attributes attrs) {
            String name = tag(localName, qName);
            if ("title".equals(name)) { inTitle = true; return; }
            if (inTitle) return;
            if ("a".equals(name)) {
                String classes = attrs.getValue("class");
                if (classes != null && classes.contains("epub-type-noteref")) { noterefDepth++; return; }
            }
            if ("p".equals(name) || "h1".equals(name) || "h2".equals(name) || "h3".equals(name)) {
                stack.push(name); current = new StringBuilder();
            } else if ("hr".equals(name)) {
                blocks.add("------"); blocks.add("");
            } else if ("br".equals(name) && !stack.isEmpty()) current.append(' ');
        }

        @Override public void endElement(String uri, String localName, String qName) {
            String name = tag(localName, qName);
            if ("title".equals(name) && inTitle) { inTitle = false; return; }
            if (inTitle) return;
            if ("a".equals(name) && noterefDepth > 0) { noterefDepth--; current.append(' '); return; }
            if (stack.isEmpty() || !name.equals(stack.peek())) return;
            stack.pop();
            String text = collapse(current.toString());
            current = new StringBuilder();
            if ("p".equals(name)) {
                if (!text.isEmpty()) { blocks.add(text); blocks.add(""); }
            } else {
                String prefix = "h1".equals(name) ? "#" : "h2".equals(name) ? "##" : "###";
                blocks.add((prefix + " " + text).trim()); blocks.add("");
            }
        }

        @Override public void characters(char[] ch, int start, int length) {
            if (inTitle) title.append(ch, start, length);
            else if (noterefDepth == 0 && !stack.isEmpty()) current.append(ch, start, length);
        }

        String result() {
            String text = join(blocks).trim();
            return text.isEmpty() ? "\n" : text + "\n";
        }

        private String normalizeHtmlEntities(String input) {
            Matcher matcher = Pattern.compile("&([A-Za-z][A-Za-z0-9]+);").matcher(input);
            StringBuffer output = new StringBuffer();
            while (matcher.find()) {
                String name = matcher.group(1);
                String lower = name.toLowerCase(Locale.ROOT);
                String replacement;
                if ("amp".equals(lower) || "lt".equals(lower) || "gt".equals(lower) ||
                        "quot".equals(lower) || "apos".equals(lower)) {
                    replacement = "&" + lower + ";";
                } else {
                    String numeric = namedEntityCodepoint(lower);
                    replacement = numeric == null ? "&amp;" + name + ";" : "&#" + numeric + ";";
                }
                matcher.appendReplacement(output, Matcher.quoteReplacement(replacement));
            }
            matcher.appendTail(output);
            return output.toString();
        }

        private String namedEntityCodepoint(String name) {
            switch (name) {
                case "nbsp": return "160";
                case "copy": return "169";
                case "reg": return "174";
                case "trade": return "8482";
                case "mdash": return "8212";
                case "ndash": return "8211";
                case "hellip": return "8230";
                case "ldquo": return "8220";
                case "rdquo": return "8221";
                case "lsquo": return "8216";
                case "rsquo": return "8217";
                case "laquo": return "171";
                case "raquo": return "187";
                case "bull": return "8226";
                case "euro": return "8364";
                case "pound": return "163";
                case "yen": return "165";
                case "cent": return "162";
                case "deg": return "176";
                case "plusmn": return "177";
                case "times": return "215";
                case "divide": return "247";
                case "eacute": return "233";
                case "aacute": return "225";
                case "iacute": return "237";
                case "oacute": return "243";
                case "uacute": return "250";
                case "egrave": return "232";
                case "agrave": return "224";
                case "ouml": return "246";
                case "uuml": return "252";
                case "ntilde": return "241";
                case "ccedil": return "231";
                default: return null;
            }
        }

        private String stripDoctype(String input) {
            String lower = input.toLowerCase(Locale.ROOT);
            int start = lower.indexOf("<!doctype");
            if (start < 0) return input;
            int bracket = 0; char quote = 0;
            for (int i = start + 9; i < input.length(); i++) {
                char c = input.charAt(i);
                if (quote != 0) { if (c == quote) quote = 0; continue; }
                if (c == '\'' || c == '"') { quote = c; continue; }
                if (c == '[') bracket++;
                else if (c == ']') bracket = Math.max(0, bracket - 1);
                else if (c == '>' && bracket == 0) return input.substring(0, start) + input.substring(i + 1);
            }
            return input.substring(0, start);
        }
    }
}
