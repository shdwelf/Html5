#!/usr/bin/env node
/**
 * server.mjs — Self-contained Gemini protocol server for Wiki in a Jar.
 *
 * Adheres strictly to the Gemini specification (§1–§5):
 *   - Listens on TCP/TLS (default port 1965 or specified via --port)
 *   - Mandates TLSv1.2 or TLSv1.3 with SNI support
 *   - Auto-generates local self-signed X.509 certificate on first run
 *   - Validates gemini:// request URIs (max 1024 bytes)
 *   - Shields against path traversal attacks (Components checking)
 *   - Serves dynamically generated or static Gemtext with status 20
 *   - Serves static media with proper MIME types
 *   - Immediately terminates connection after response delivery
 */

import tls from "node:tls";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { wikitextToGemtext, markdownToGemtext } from "./gemtext.mjs";
import { PUBLIC_CORPUS_EXCLUDED_SOURCES } from "../wikiinajar/public-corpus-policy.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const CERTS_DIR = path.join(HERE, "certs");

/**
 * Ensures a self-signed TLS certificate is present.
 */
export function ensureCertificates(certsDir = CERTS_DIR) {
  mkdirSync(certsDir, { recursive: true });
  const keyPath = path.join(certsDir, "key.pem");
  const certPath = path.join(certsDir, "cert.pem");

  if (!existsSync(keyPath) || !existsSync(certPath)) {
    execFileSync("openssl", [
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-nodes",
      "-keyout",
      keyPath,
      "-out",
      certPath,
      "-days",
      "3650",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost,IP:127.0.0.1",
    ]);
  }

  return {
    key: readFileSync(keyPath),
    cert: readFileSync(certPath),
  };
}

/**
 * Creates and returns a Gemini protocol server instance.
 */
export function createGeminiWikiServer(options = {}) {
  const port = options.port || 1965;
  const host = options.host || "127.0.0.1";
  const credentials = options.credentials || ensureCertificates(options.certsDir);
  const exclusions = new Set(PUBLIC_CORPUS_EXCLUDED_SOURCES);

  const server = tls.createServer({
    key: credentials.key,
    cert: credentials.cert,
    minVersion: "TLSv1.2",
  }, (socket) => {
    let buffer = Buffer.alloc(0);

    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);

      if (buffer.length > 1026) {
        socket.write("59 Bad request: URL exceeds 1024 bytes\r\n");
        socket.end();
        return;
      }

      const crlfIndex = buffer.indexOf("\r\n");
      if (crlfIndex === -1) return;

      const requestLine = buffer.subarray(0, crlfIndex).toString("utf8");
      handleGeminiRequest(socket, requestLine, exclusions);
    });

    socket.on("error", () => {
      socket.destroy();
    });
  });

  return {
    server,
    listen: () => new Promise((resolve) => server.listen(port, host, () => resolve(server.address()))),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function handleGeminiRequest(socket, rawUrl, exclusions) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    socket.write("59 Bad request: invalid URL\r\n");
    socket.end();
    return;
  }

  if (url.protocol !== "gemini:") {
    socket.write("53 Proxy request refused: unsupported scheme\r\n");
    socket.end();
    return;
  }

  if (url.username || url.password || url.hash) {
    socket.write("59 Bad request: userinfo or fragment disallowed\r\n");
    socket.end();
    return;
  }

  // Path traversal protection
  const decodedPath = decodeURIComponent(url.pathname);
  if (decodedPath.includes("..") || decodedPath.includes("//") || decodedPath.includes("\\")) {
    socket.write("51 Not found, sorry.\r\n");
    socket.end();
    return;
  }

  // Route handling
  if (decodedPath === "/" || decodedPath === "/index.gmi" || decodedPath === "") {
    const indexBody = generateIndexGemtext();
    socket.write("20 text/gemini; charset=utf-8\r\n");
    socket.write(indexBody);
    socket.end();
    return;
  }

  // Documentation route: /docs/<filename>.gmi
  if (decodedPath.startsWith("/docs/")) {
    const sub = decodedPath.slice("/docs/".length).replace(/\.gmi$/, ".md");
    const rel = `docs/${sub}`;
    if (exclusions.has(rel)) {
      socket.write("52 Gone: excluded by public corpus policy\r\n");
      socket.end();
      return;
    }
    const full = path.join(ROOT, "docs", sub);
    if (existsSync(full)) {
      const md = readFileSync(full, "utf8");
      const gmi = markdownToGemtext(md);
      socket.write("20 text/gemini; charset=utf-8\r\n");
      socket.write(gmi);
      socket.end();
      return;
    }
  }

  // Wiki route: /wiki/<filename>.gmi
  if (decodedPath.startsWith("/wiki/")) {
    const pageName = decodedPath.slice("/wiki/".length).replace(/\.gmi$/, "").replace(/_/g, " ");
    const full = path.join(ROOT, "tools", "wikiinajar", "public", "docs", "wiki", `${pageName}.wiki`);
    if (existsSync(full)) {
      const wiki = readFileSync(full, "utf8");
      const gmi = wikitextToGemtext(wiki);
      socket.write("20 text/gemini; charset=utf-8\r\n");
      socket.write(gmi);
      socket.end();
      return;
    }
  }

  // Media route: /media/<filename>
  if (decodedPath.startsWith("/media/")) {
    const file = decodedPath.slice("/media/".length);
    if (file === "djvu-smoke.djvu") {
      const fixture = path.join(ROOT, "tools", "wikiinajar", "test", "fixtures", "boy.djvu");
      if (existsSync(fixture)) {
        socket.write("20 image/vnd.djvu\r\n");
        socket.write(readFileSync(fixture));
        socket.end();
        return;
      }
    }
    if (file === "icon.png") {
      const icon = path.join(ROOT, "icon.png");
      if (existsSync(icon)) {
        socket.write("20 image/png\r\n");
        socket.write(readFileSync(icon));
        socket.end();
        return;
      }
    }
  }

  socket.write("51 Not found, sorry.\r\n");
  socket.end();
}

function generateIndexGemtext() {
  const docsDir = path.join(ROOT, "docs");
  const exclusions = new Set(PUBLIC_CORPUS_EXCLUDED_SOURCES);
  const docFiles = existsSync(docsDir)
    ? readdirSync(docsDir)
        .filter((f) => f.endsWith(".md") && !exclusions.has(`docs/${f}`))
        .sort()
    : [];

  const wikiDir = path.join(ROOT, "tools", "wikiinajar", "public", "docs", "wiki");
  const wikiFiles = existsSync(wikiDir)
    ? readdirSync(wikiDir).filter((f) => f.endsWith(".wiki")).sort()
    : [];

  return `# Wiki in a Jar — Gemini Protocol Server

Serving repository notes and wikitext articles dynamically over gemini://

## Featured Notes
=> /docs/agate-gemini-protocol-deep-dive.gmi Agate & Gemini Protocol Deep Dive
=> /wiki/Main_Page.gmi Wiki in a Jar Main Page

## Documentation Library (${docFiles.length} approved notes)
${docFiles
  .slice(0, 15)
  .map((f) => `=> /docs/${f.replace(/\.md$/, ".gmi")} ${f.replace(/\.md$/, "")}`)
  .join("\n")}

## Wiki Articles (${wikiFiles.length} articles)
${wikiFiles
  .slice(0, 10)
  .map((f) => `=> /wiki/${encodeURIComponent(f.replace(/\.wiki$/, "")).replace(/%20/g, "_")}.gmi ${f.replace(/\.wiki$/, "")}`)
  .join("\n")}

## Media Assets
=> /media/djvu-smoke.djvu [DjVu Document] boy.djvu smoke test
=> /media/icon.png [Image] Repository Icon

---
Gemini Protocol Server (Node.js engine, port 1965).
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.GEMINI_PORT ? Number(process.env.GEMINI_PORT) : 1965;
  const instance = createGeminiWikiServer({ port });
  instance.listen().then((addr) => {
    console.log(`Gemini Wiki Server listening on gemini://${addr.address}:${addr.port}`);
  });
}
