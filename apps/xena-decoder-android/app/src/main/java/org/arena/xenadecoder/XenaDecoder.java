package org.arena.xenadecoder;

import org.xml.sax.Attributes;
import org.xml.sax.InputSource;
import org.xml.sax.SAXException;
import org.xml.sax.XMLReader;
import org.xml.sax.helpers.DefaultHandler;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;

import javax.xml.parsers.SAXParserFactory;

/** Strict, streaming reader for Xena binary-object package wrappers. */
public final class XenaDecoder {
    public static final String BINARY_NS = "http://preservation.naa.gov.au/binary-object/1.0";
    private static final long MAX_XML_BYTES = 512L * 1024L * 1024L;
    private static final long MAX_DECODED_BYTES = 256L * 1024L * 1024L;

    private XenaDecoder() { }

    public static final class Result {
        public final String outputName;
        public final long byteCount;
        public final String sha256;

        Result(String outputName, long byteCount, String sha256) {
            this.outputName = outputName;
            this.byteCount = byteCount;
            this.sha256 = sha256;
        }
    }

    /** Parse one Xena wrapper and stream its binary-object body to output. */
    public static Result decode(InputStream input, OutputStream output) throws IOException {
        try {
            SAXParserFactory factory = SAXParserFactory.newInstance();
            factory.setNamespaceAware(true);
            factory.setValidating(false);
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
            factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            XMLReader reader = factory.newSAXParser().getXMLReader();
            reader.setFeature("http://xml.org/sax/features/external-general-entities", false);
            reader.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            reader.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            reader.setEntityResolver((publicId, systemId) -> new InputSource(new java.io.StringReader("")));
            DecoderHandler handler = new DecoderHandler(output);
            reader.setContentHandler(handler);
            reader.setErrorHandler(handler);
            reader.parse(new InputSource(new LimitedInputStream(input, MAX_XML_BYTES)));
            return handler.result();
        } catch (SAXException e) {
            Throwable cause = e.getException() != null ? e.getException() : e.getCause();
            if (cause instanceof IOException) throw (IOException) cause;
            throw new IOException("Invalid Xena package: " + safeMessage(e), e);
        } catch (Exception e) {
            if (e instanceof IOException) throw (IOException) e;
            throw new IOException("Could not securely parse this Xena file: " + safeMessage(e), e);
        }
    }

    private static String safeMessage(Throwable error) {
        String message = error.getMessage();
        return message == null || message.trim().isEmpty() ? error.getClass().getSimpleName() : message;
    }

    private static final class DecoderHandler extends DefaultHandler {
        private final OutputStream output;
        private final MessageDigest digest;
        private final char[] quartet = new char[4];
        private int quartetSize;
        private int depth;
        private boolean rootSeen;
        private boolean rootClosed;
        private boolean inMetadata;
        private boolean inContent;
        private boolean inPayload;
        private boolean payloadSeen;
        private boolean payloadClosed;
        private boolean captureSourceUri;
        private boolean base64Finished;
        private long decodedBytes;
        private final StringBuilder sourceUri = new StringBuilder();

        DecoderHandler(OutputStream output) throws NoSuchAlgorithmException {
            this.output = output;
            this.digest = MessageDigest.getInstance("SHA-256");
        }

        private String local(String localName, String qName) {
            if (localName != null && !localName.isEmpty()) return localName;
            int colon = qName == null ? -1 : qName.indexOf(':');
            return colon >= 0 ? qName.substring(colon + 1) : qName;
        }

        @Override
        public void startElement(String uri, String localName, String qName, Attributes attributes) throws SAXException {
            String name = local(localName, qName);
            if (depth == 0) {
                if (!"xena".equals(name)) throw new SAXException("Expected <xena> root element");
                rootSeen = true;
            } else {
                if (inPayload) throw new SAXException("Nested markup is not allowed inside binary-object");
                if ("meta_data".equals(name) && depth == 1) inMetadata = true;
                if (inMetadata && "input_source_uri".equals(name)) {
                    if (captureSourceUri || sourceUri.length() > 0) throw new SAXException("Multiple input_source_uri fields");
                    captureSourceUri = true;
                }
                if ("content".equals(name) && depth == 1) inContent = true;
                if (inContent && "binary-object".equals(name) && BINARY_NS.equals(uri)) {
                    if (payloadSeen) throw new SAXException("Multiple binary-object payloads are not supported");
                    payloadSeen = true;
                    inPayload = true;
                }
            }
            depth++;
        }

        @Override
        public void characters(char[] ch, int start, int length) throws SAXException {
            if (captureSourceUri) {
                if (sourceUri.length() + length > 4096) throw new SAXException("input_source_uri is too long");
                sourceUri.append(ch, start, length);
            }
            if (!inPayload) return;
            try {
                for (int i = start; i < start + length; i++) {
                    char c = ch[i];
                    if (c == ' ' || c == '\t' || c == '\r' || c == '\n') continue;
                    if (base64Finished) throw new IOException("Base64 data appears after its padding");
                    if (!isBase64(c)) throw new IOException("Unexpected character in binary-object Base64 data");
                    quartet[quartetSize++] = c;
                    if (quartetSize == 4) decodeQuantum();
                }
            } catch (IOException e) {
                throw new SAXException(e);
            }
        }

        private boolean isBase64(char c) {
            return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
                    (c >= '0' && c <= '9') || c == '+' || c == '/' || c == '=';
        }

        private void decodeQuantum() throws IOException {
            if (quartet[0] == '=' || quartet[1] == '=' || (quartet[2] == '=' && quartet[3] != '=')) {
                throw new IOException("Invalid Base64 padding");
            }
            int a = base64Value(quartet[0]);
            int b = base64Value(quartet[1]);
            int c = quartet[2] == '=' ? 0 : base64Value(quartet[2]);
            int d = quartet[3] == '=' ? 0 : base64Value(quartet[3]);
            int length = quartet[2] == '=' ? 1 : quartet[3] == '=' ? 2 : 3;
            byte[] bytes = new byte[length];
            int value = (a << 18) | (b << 12) | (c << 6) | d;
            bytes[0] = (byte) (value >>> 16);
            if (length > 1) bytes[1] = (byte) (value >>> 8);
            if (length > 2) bytes[2] = (byte) value;
            if (decodedBytes + bytes.length > MAX_DECODED_BYTES) {
                throw new IOException("Decoded file exceeds the 256 MiB safety limit");
            }
            output.write(bytes);
            digest.update(bytes);
            decodedBytes += bytes.length;
            if (quartet[2] == '=' || quartet[3] == '=') base64Finished = true;
            quartetSize = 0;
        }

        private int base64Value(char c) {
            if (c >= 'A' && c <= 'Z') return c - 'A';
            if (c >= 'a' && c <= 'z') return c - 'a' + 26;
            if (c >= '0' && c <= '9') return c - '0' + 52;
            if (c == '+') return 62;
            if (c == '/') return 63;
            return 0;
        }

        @Override
        public void endElement(String uri, String localName, String qName) throws SAXException {
            String name = local(localName, qName);
            if (captureSourceUri && "input_source_uri".equals(name)) captureSourceUri = false;
            if (inPayload && "binary-object".equals(name) && BINARY_NS.equals(uri)) {
                if (quartetSize != 0) throw new SAXException("Base64 payload has an incomplete final quartet");
                inPayload = false;
                payloadClosed = true;
            }
            if ("content".equals(name) && depth == 2) inContent = false;
            if ("meta_data".equals(name) && depth == 2) inMetadata = false;
            if (depth == 1 && "xena".equals(name)) rootClosed = true;
            depth--;
        }

        Result result() throws IOException {
            if (!rootSeen || !rootClosed) throw new IOException("Incomplete Xena document");
            if (!payloadSeen || !payloadClosed) throw new IOException("No Xena binary-object payload was found");
            output.flush();
            String rawName = sourceUri.toString().trim();
            int slash = Math.max(rawName.lastIndexOf('/'), rawName.lastIndexOf('\\'));
            String name = slash >= 0 ? rawName.substring(slash + 1) : rawName;
            name = sanitizeName(name);
            return new Result(name, decodedBytes, hex(digest.digest()));
        }
    }

    public static String sanitizeName(String name) {
        if (name == null) return "decoded.bin";
        String value = name.trim();
        int separator = Math.max(value.lastIndexOf('/'), value.lastIndexOf('\\'));
        if (separator >= 0) value = value.substring(separator + 1);
        value = value.replaceAll("[\\p{Cntrl}\\\\/]+", "_").replaceAll("^\\.+$", "");
        value = value.replaceAll("[^A-Za-z0-9._ -]", "_").trim();
        if (value.isEmpty() || value.equals(".") || value.equals("..")) return "decoded.bin";
        if (value.length() > 120) value = value.substring(value.length() - 120);
        return value;
    }

    static String hex(byte[] bytes) {
        StringBuilder out = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) out.append(String.format(Locale.ROOT, "%02x", b & 0xff));
        return out.toString();
    }

    private static final class LimitedInputStream extends FilterInputStream {
        private final long limit;
        private long count;
        LimitedInputStream(InputStream input, long limit) { super(input); this.limit = limit; }
        @Override public int read() throws IOException {
            int value = super.read();
            if (value >= 0 && ++count > limit) throw new IOException("Xena XML exceeds the 512 MiB safety limit");
            return value;
        }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            int read = super.read(b, off, (int) Math.min(len, limit - count + 1));
            if (read > 0) {
                count += read;
                if (count > limit) throw new IOException("Xena XML exceeds the 512 MiB safety limit");
            }
            return read;
        }
    }
}
