import tls from "node:tls";
import fs from "node:fs";
import path from "node:path";
import { ensureCertificates } from "./gemini.mjs";

/**
 * Titan Protocol Server (Gemini Upload Extension)
 * Specification: gemini://transjovian.org/titan/spec/
 */
export function createTitanServer(options = {}) {
  const capsuleDir = options.capsuleDir || path.resolve("tools/smallnet-server/capsule");
  const uploadToken = options.token || "smallnet-secret-token";
  const certs = options.certs || ensureCertificates(options.certsDir);

  const server = tls.createServer({ key: certs.key, cert: certs.cert }, (socket) => {
    let headerLine = null;
    let expectedSize = 0;
    let mimeType = "text/gemini";
    let token = null;
    let targetPath = null;
    let receivedPayload = Buffer.alloc(0);
    let rawBuffer = Buffer.alloc(0);

    socket.on("data", (chunk) => {
      if (headerLine === null) {
        rawBuffer = Buffer.concat([rawBuffer, chunk]);
        const newlineIdx = rawBuffer.indexOf("\n");
        if (newlineIdx !== -1) {
          const lineBuf = rawBuffer.subarray(0, newlineIdx);
          headerLine = lineBuf.toString("utf8").replace(/\r$/, "").trim();
          const remainder = rawBuffer.subarray(newlineIdx + 1);

          // Parse Titan request URI
          const parsed = parseTitanRequest(headerLine);
          if (!parsed) {
            socket.end("59 Bad Request: Invalid Titan URI\r\n");
            return;
          }

          expectedSize = parsed.size;
          mimeType = parsed.mime;
          token = parsed.token;
          targetPath = parsed.path;

          // Check token authorization if configured
          if (uploadToken && token !== uploadToken) {
            socket.end("53 Unauthorized: Invalid Titan token\r\n");
            return;
          }

          receivedPayload = remainder;
          checkComplete();
        }
      } else {
        receivedPayload = Buffer.concat([receivedPayload, chunk]);
        checkComplete();
      }
    });

    function checkComplete() {
      if (receivedPayload.length >= expectedSize) {
        const payload = receivedPayload.subarray(0, expectedSize);
        saveAndRespond(payload);
      }
    }

    function saveAndRespond(payload) {
      const safePath = path.normalize(targetPath).replace(/^(\.\.[\/\\])+/, "");
      const fullPath = path.join(capsuleDir, safePath);

      if (!fullPath.startsWith(capsuleDir)) {
        socket.end("53 Permission Denied: Path traversal detected\r\n");
        return;
      }

      try {
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, payload);
        const resp =
          `20 text/gemini\r\n` +
          `# Titan Upload Succeeded\r\n` +
          `Successfully stored ${payload.length} bytes to ${safePath}\r\n` +
          `MIME: ${mimeType}\r\n`;
        socket.end(resp);
      } catch (err) {
        socket.end(`40 Temporary Failure: ${err.message}\r\n`);
      }
    }

    socket.on("error", () => {
      socket.destroy();
    });
  });

  function parseTitanRequest(rawUri) {
    if (!rawUri.startsWith("titan://")) return null;
    try {
      const url = new URL(rawUri);
      let pathname = url.pathname;
      let size = 0;
      let mime = "text/gemini";
      let token = null;

      // Parameters can be in pathname as ;param=val or query
      const parts = pathname.split(";");
      const cleanPath = parts[0] || "/";

      for (let i = 1; i < parts.length; i++) {
        const [k, v] = parts[i].split("=");
        if (!k || !v) continue;
        const key = k.trim().toLowerCase();
        const val = v.trim();
        if (key === "size") size = parseInt(val, 10);
        else if (key === "mime") mime = val;
        else if (key === "token") token = val;
      }

      if (url.searchParams.has("size")) size = parseInt(url.searchParams.get("size"), 10);
      if (url.searchParams.has("mime")) mime = url.searchParams.get("mime");
      if (url.searchParams.has("token")) token = url.searchParams.get("token");

      if (isNaN(size) || size < 0) return null;

      return { path: cleanPath, size, mime, token };
    } catch {
      return null;
    }
  }

  return server;
}
