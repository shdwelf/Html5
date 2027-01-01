import tls from "node:tls";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

/**
 * Ensures self-signed X.509 certificate exists for Gemini / Titan
 */
export function ensureCertificates(certsDir = path.resolve("tools/smallnet-server/certs")) {
  fs.mkdirSync(certsDir, { recursive: true });
  const keyPath = path.join(certsDir, "key.pem");
  const certPath = path.join(certsDir, "cert.pem");

  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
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
      "/CN=localhost/O=Small-Net Sovereign Server",
    ]);
  }

  return {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };
}

/**
 * Gemini Protocol Server (v0.16.1)
 */
export function createGeminiServer(options = {}) {
  const capsuleDir = options.capsuleDir || path.resolve("tools/smallnet-server/capsule");
  const certs = options.certs || ensureCertificates(options.certsDir);

  const server = tls.createServer({ key: certs.key, cert: certs.cert }, (socket) => {
    let reqBuf = "";

    socket.on("data", (chunk) => {
      reqBuf += chunk.toString("utf8");
      if (reqBuf.includes("\n")) {
        const line = reqBuf.split("\n")[0].replace(/\r$/, "").trim();
        handleRequest(socket, line);
      }
    });

    socket.on("error", () => {
      socket.destroy();
    });
  });

  function handleRequest(socket, rawUrl) {
    let urlObj;
    try {
      urlObj = new URL(rawUrl);
    } catch {
      socket.end("59 Bad Request\r\n");
      return;
    }

    if (urlObj.protocol !== "gemini:") {
      socket.end("59 Expected gemini:// protocol\r\n");
      return;
    }

    let reqPath = decodeURIComponent(urlObj.pathname);
    if (reqPath === "/" || reqPath === "") {
      reqPath = "/index.gmi";
    }

    // Shield against path traversal
    const safePath = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, "");
    const filePath = path.join(capsuleDir, safePath);

    if (!filePath.startsWith(capsuleDir) || !fs.existsSync(filePath)) {
      socket.end("51 Not Found\r\n");
      return;
    }

    try {
      const stat = fs.statSync(filePath);
      if (stat.isDirectory()) {
        const idx = path.join(filePath, "index.gmi");
        if (fs.existsSync(idx)) {
          const body = fs.readFileSync(idx);
          socket.end(`20 text/gemini\r\n${body}`);
          return;
        }
        socket.end("51 Directory listing not permitted\r\n");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      let mime = "text/gemini";
      if (ext === ".txt") mime = "text/plain";
      else if (ext === ".html") mime = "text/html";
      else if (ext === ".png") mime = "image/png";
      else if (ext === ".jpg" || ext === ".jpeg") mime = "image/jpeg";

      const body = fs.readFileSync(filePath);
      socket.write(`20 ${mime}\r\n`);
      socket.end(body);
    } catch (err) {
      socket.end(`40 Temporary Failure: ${err.message}\r\n`);
    }
  }

  return server;
}
