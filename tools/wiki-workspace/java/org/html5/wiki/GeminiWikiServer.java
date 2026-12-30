package org.html5.wiki;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.*;
import javax.net.ssl.*;

/**
 * GeminiWikiServer — A self-contained Gemini protocol server for Wiki in a Jar.
 * Implements the Gemini specification §1–§5:
 *   - Request URI format: gemini://<host>[:<port>]/<path>\r\n (max 1024 bytes)
 *   - Response header: <STATUS> <META>\r\n
 *   - Line-oriented Gemtext formatting (text/gemini)
 *   - Path traversal prevention
 *   - Immediate connection termination
 *   - Support for TLS 1.2 / TLS 1.3 with automatic self-signed PKCS12 certificate provisioning
 */
public final class GeminiWikiServer implements Runnable {
    private static final int DEFAULT_PORT = 1965;
    private final ServerSocket serverSocket;
    private final boolean tls;
    private volatile boolean running = true;

    public GeminiWikiServer(ServerSocket serverSocket, boolean tls) {
        this.serverSocket = serverSocket;
        this.tls = tls;
    }

    public static ServerSocket createSocket(int port, InetAddress bindAddress, boolean plain, String keystorePath, String password) throws Exception {
        if (plain) {
            return new ServerSocket(port, 50, bindAddress);
        }

        File ksFile = keystorePath != null ? new File(keystorePath) : new File(".cache/gemini.p12");
        if (!ksFile.exists()) {
            if (ksFile.getParentFile() != null) {
                ksFile.getParentFile().mkdirs();
            }
            String keytool = System.getProperty("java.home") + File.separator + "bin" + File.separator + "keytool";
            if (!new File(keytool).canExecute()) {
                keytool = "keytool";
            }
            ProcessBuilder pb = new ProcessBuilder(
                keytool,
                "-genkeypair",
                "-alias", "gemini",
                "-keyalg", "EC",
                "-groupname", "secp256r1",
                "-sigalg", "SHA256withECDSA",
                "-validity", "3650",
                "-storetype", "PKCS12",
                "-keystore", ksFile.getAbsolutePath(),
                "-storepass", password,
                "-keypass", password,
                "-dname", "CN=localhost"
            );
            Process proc = pb.start();
            if (proc.waitFor() != 0) {
                System.err.println("Warning: keytool generation failed; falling back to plaintext TCP.");
                return new ServerSocket(port, 50, bindAddress);
            }
        }

        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (InputStream in = new FileInputStream(ksFile)) {
            ks.load(in, password.toCharArray());
        }
        KeyManagerFactory kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        kmf.init(ks, password.toCharArray());
        SSLContext sslContext = SSLContext.getInstance("TLS");
        sslContext.init(kmf.getKeyManagers(), null, null);
        return sslContext.getServerSocketFactory().createServerSocket(port, 50, bindAddress);
    }

    public static void main(String[] args) throws Exception {
        int port = DEFAULT_PORT;
        InetAddress bind = InetAddress.getByName("127.0.0.1");
        boolean plain = false;
        String keystorePath = null;
        String password = "changeit";

        for (int i = 0; i < args.length; i++) {
            if ("--port".equals(args[i]) && i + 1 < args.length) {
                port = Integer.parseInt(args[++i]);
            } else if ("--bind".equals(args[i]) && i + 1 < args.length) {
                bind = InetAddress.getByName(args[++i]);
            } else if ("--plain".equals(args[i]) || "--no-tls".equals(args[i])) {
                plain = true;
            } else if ("--keystore".equals(args[i]) && i + 1 < args.length) {
                keystorePath = args[++i];
            } else if ("--password".equals(args[i]) && i + 1 < args.length) {
                password = args[++i];
            } else if (args[i].matches("\\d+")) {
                port = Integer.parseInt(args[i]);
            }
        }

        ServerSocket ss = createSocket(port, bind, plain, keystorePath, password);
        boolean isTls = (ss instanceof SSLServerSocket);
        GeminiWikiServer server = new GeminiWikiServer(ss, isTls);
        String scheme = isTls ? "gemini" : "gemini-plain";
        System.out.println("GeminiWikiServer is listening on " + scheme + "://" + bind.getHostAddress() + ":" + ss.getLocalPort());
        server.run();
    }

    @Override
    public void run() {
        while (running) {
            try {
                Socket client = serverSocket.accept();
                new Thread(() -> handleConnection(client)).start();
            } catch (IOException e) {
                if (!running) break;
            }
        }
    }

    public void stop() {
        running = false;
        try {
            serverSocket.close();
        } catch (IOException ignored) {}
    }

    public int getPort() {
        return serverSocket.getLocalPort();
    }

    private void handleConnection(Socket socket) {
        try (socket;
             InputStream in = socket.getInputStream();
             OutputStream out = socket.getOutputStream()) {

            socket.setSoTimeout(10000);

            // Read request line (max 1026 bytes including CRLF)
            ByteArrayOutputStream reqBuf = new ByteArrayOutputStream();
            int b;
            boolean gotCrlf = false;
            while ((b = in.read()) != -1) {
                reqBuf.write(b);
                if (reqBuf.size() > 1026) {
                    out.write("59 Bad request: URL exceeds 1024 bytes\r\n".getBytes(StandardCharsets.UTF_8));
                    out.flush();
                    return;
                }
                byte[] data = reqBuf.toByteArray();
                if (data.length >= 2 && data[data.length - 2] == '\r' && data[data.length - 1] == '\n') {
                    gotCrlf = true;
                    break;
                }
            }

            if (!gotCrlf) {
                out.write("59 Bad request: missing CRLF\r\n".getBytes(StandardCharsets.UTF_8));
                out.flush();
                return;
            }

            String reqLine = new String(reqBuf.toByteArray(), 0, reqBuf.size() - 2, StandardCharsets.UTF_8).trim();
            URI uri;
            try {
                uri = new URI(reqLine);
            } catch (Exception e) {
                out.write("59 Bad request: malformed URI\r\n".getBytes(StandardCharsets.UTF_8));
                out.flush();
                return;
            }

            if (!"gemini".equalsIgnoreCase(uri.getScheme())) {
                out.write("53 Proxy request refused\r\n".getBytes(StandardCharsets.UTF_8));
                out.flush();
                return;
            }

            if (uri.getUserInfo() != null || uri.getFragment() != null) {
                out.write("59 Bad request: userinfo or fragment disallowed\r\n".getBytes(StandardCharsets.UTF_8));
                out.flush();
                return;
            }

            String path = uri.getPath();
            if (path == null || path.isEmpty() || "/".equals(path) || "/index.gmi".equals(path)) {
                sendResponse(out, 20, "text/gemini; charset=utf-8", generateIndex());
                return;
            }

            // Path traversal defense
            if (path.contains("..") || path.contains("//") || path.contains("\\")) {
                sendResponse(out, 51, "Not found, sorry.", null);
                return;
            }

            // Check classpath / assets
            String resourcePath = path.startsWith("/") ? path.substring(1) : path;
            InputStream resIn = getClass().getClassLoader().getResourceAsStream("web/" + resourcePath);
            if (resIn != null) {
                String mime = guessMimeType(resourcePath);
                byte[] body = resIn.readAllBytes();
                sendResponse(out, 20, mime, body);
                return;
            }

            sendResponse(out, 51, "Not found, sorry.", null);

        } catch (IOException ignored) {}
    }

    private void sendResponse(OutputStream out, int status, String meta, byte[] body) throws IOException {
        String header = status + " " + meta + "\r\n";
        out.write(header.getBytes(StandardCharsets.UTF_8));
        if (body != null) {
            out.write(body);
        }
        out.flush();
    }

    private byte[] generateIndex() {
        String gmi = "# Wiki in a Jar — Gemini Edition\n\n" +
                "Welcome to the Gemini Protocol edition of Wiki in a Jar.\n\n" +
                "## Navigation\n" +
                "=> /wiki/Main_Page.gmi Main Page\n" +
                "=> /docs/agate-gemini-protocol-deep-dive.gmi Agate & Gemini Protocol Deep Dive\n\n" +
                "---\n" +
                "Served by GeminiWikiServer (Java standard library edition).\n";
        return gmi.getBytes(StandardCharsets.UTF_8);
    }

    private String guessMimeType(String name) {
        if (name.endsWith(".gmi")) return "text/gemini; charset=utf-8";
        if (name.endsWith(".djvu")) return "image/vnd.djvu";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".txt")) return "text/plain; charset=utf-8";
        return "application/octet-stream";
    }
}
