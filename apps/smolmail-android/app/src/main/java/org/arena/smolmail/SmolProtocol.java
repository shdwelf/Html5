package org.arena.smolmail;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * smolmail protocol wire client implementing the 5 operations:
 *   1. Challenge-Response Ed25519 Authentication
 *   2. Direct Spool Envelope Delivery (SEND)
 *   3. Mailbox Spool Listing (LIST)
 *   4. Envelope Retrieval (RECV)
 *   5. Envelope Removal (DELE)
 */
public final class SmolProtocol {
    private final String host;
    private final int port;
    private Socket socket;
    private InputStream in;
    private OutputStream out;
    private byte[] challengeNonce;

    public static class SpoolEntry {
        public final String id;
        public final int size;
        public final long timestamp;

        public SpoolEntry(String id, int size, long timestamp) {
            this.id = id;
            this.size = size;
            this.timestamp = timestamp;
        }
    }

    public SmolProtocol(String host, int port) {
        this.host = host;
        this.port = port;
    }

    public void connect(int timeoutMs) throws IOException, SmolCrypto.SmolmailException {
        socket = new Socket();
        socket.setTcpNoDelay(true);
        socket.connect(new InetSocketAddress(host, port), timeoutMs);
        in = new BufferedInputStream(socket.getInputStream());
        out = new BufferedOutputStream(socket.getOutputStream());

        String banner = readLine();
        if (!banner.startsWith("100 CHALLENGE")) {
            throw new SmolCrypto.SmolmailException("Expected 100 CHALLENGE, got: " + banner);
        }

        String nonceHex = banner.substring("100 CHALLENGE".length()).trim();
        challengeNonce = SmolCrypto.hexToBytes(nonceHex);
    }

    /**
     * Operation 1: Authenticate with Ed25519 signature of the challenge nonce.
     */
    public boolean authenticate(SmolCrypto.Identity identity) throws IOException, SmolCrypto.SmolmailException {
        if (challengeNonce == null) {
            throw new SmolCrypto.SmolmailException("No active challenge nonce");
        }
        byte[] sig = SmolCrypto.ed25519Sign(identity.masterSeed, challengeNonce);
        String cmd = "AUTH " + identity.address + " " + SmolCrypto.bytesToHex(sig) + "\r\n";
        out.write(cmd.getBytes(StandardCharsets.UTF_8));
        out.flush();

        String resp = readLine();
        return resp.startsWith("200");
    }

    /**
     * Operation 2: Send sealed envelope to recipient mailbox.
     */
    public String sendEnvelope(String recipientAddress, byte[] envelopeBytes) throws IOException, SmolCrypto.SmolmailException {
        String cmd = "SEND " + recipientAddress + " " + envelopeBytes.length + "\r\n";
        out.write(cmd.getBytes(StandardCharsets.UTF_8));
        out.write(envelopeBytes);
        out.flush();

        String resp = readLine();
        if (!resp.startsWith("200")) {
            throw new SmolCrypto.SmolmailException("SEND failed: " + resp);
        }
        return resp.substring(4).trim(); // Envelope ID
    }

    /**
     * Operation 3: List spooled envelopes.
     */
    public List<SpoolEntry> list() throws IOException, SmolCrypto.SmolmailException {
        out.write("LIST\r\n".getBytes(StandardCharsets.UTF_8));
        out.flush();

        String resp = readLine();
        if (!resp.startsWith("200")) {
            throw new SmolCrypto.SmolmailException("LIST failed: " + resp);
        }

        int count = 0;
        String meta = resp.substring(4).trim();
        String[] parts = meta.split("\\s+");
        if (parts.length >= 1) {
            try { count = Integer.parseInt(parts[0]); } catch (NumberFormatException ignored) {}
        }

        List<SpoolEntry> entries = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            String entryLine = readLine();
            String[] ep = entryLine.split("\\s+");
            if (ep.length >= 2) {
                String id = ep[0];
                int size = Integer.parseInt(ep[1]);
                long ts = (ep.length >= 3) ? Long.parseLong(ep[2]) : System.currentTimeMillis() / 1000L;
                entries.add(new SpoolEntry(id, size, ts));
            }
        }
        return entries;
    }

    /**
     * Operation 4: Retrieve raw sealed envelope bytes.
     */
    public byte[] recv(String envelopeId) throws IOException, SmolCrypto.SmolmailException {
        String cmd = "RECV " + envelopeId + "\r\n";
        out.write(cmd.getBytes(StandardCharsets.UTF_8));
        out.flush();

        String resp = readLine();
        if (!resp.startsWith("200")) {
            throw new SmolCrypto.SmolmailException("RECV failed: " + resp);
        }

        int size = Integer.parseInt(resp.substring(4).trim());
        byte[] data = new byte[size];
        int readTotal = 0;
        while (readTotal < size) {
            int r = in.read(data, readTotal, size - readTotal);
            if (r == -1) throw new IOException("Unexpected EOF reading envelope data");
            readTotal += r;
        }
        return data;
    }

    /**
     * Operation 5: Delete envelope from spool.
     */
    public boolean delete(String envelopeId) throws IOException, SmolCrypto.SmolmailException {
        String cmd = "DELE " + envelopeId + "\r\n";
        out.write(cmd.getBytes(StandardCharsets.UTF_8));
        out.flush();

        String resp = readLine();
        return resp.startsWith("200");
    }

    public void quit() {
        try {
            if (out != null) {
                out.write("QUIT\r\n".getBytes(StandardCharsets.UTF_8));
                out.flush();
            }
            if (socket != null) socket.close();
        } catch (Exception ignored) {}
    }

    private String readLine() throws IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) != -1) {
            if (c == '\n') break;
            if (c != '\r') baos.write(c);
        }
        return baos.toString("UTF-8");
    }
}
