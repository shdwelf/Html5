import net from "node:net";
import fs from "node:fs";
import path from "node:path";

/**
 * Spartan Protocol Server (Michael Lazar specification)
 * Protocol format:
 *   Client sends: <host> <path> <data_length>\r\n[data_bytes]
 *   Server sends: <status> <meta>\r\n[body]
 * Status codes:
 *   2 = Success
 *   3 = Redirect
 *   4 = Client error
 *   5 = Server error
 */
export function createSpartanServer(options = {}) {
  const capsuleDir = options.capsuleDir || path.resolve("tools/smallnet-server/capsule");

  const server = net.createServer((socket) => {
    let headerLine = null;
    let expectedLength = 0;
    let targetPath = null;
    let rawBuf = Buffer.alloc(0);
    let postData = Buffer.alloc(0);

    socket.on("data", (chunk) => {
      if (headerLine === null) {
        rawBuf = Buffer.concat([rawBuf, chunk]);
        const newlineIdx = rawBuf.indexOf("\n");
        if (newlineIdx !== -1) {
          const line = rawBuf.subarray(0, newlineIdx).toString("utf8").replace(/\r$/, "").trim();
          headerLine = line;
          const remainder = rawBuf.subarray(newlineIdx + 1);

          const parts = line.split(/\s+/);
          if (parts.length < 3) {
            socket.end("4 Bad Request: Expected <host> <path> <data_length>\r\n");
            return;
          }

          targetPath = parts[1];
          expectedLength = parseInt(parts[2], 10);

          if (isNaN(expectedLength) || expectedLength < 0) {
            socket.end("4 Bad Request: Invalid data_length\r\n");
            return;
          }

          postData = remainder;
          checkComplete();
        }
      } else {
        postData = Buffer.concat([postData, chunk]);
        checkComplete();
      }
    });

    function checkComplete() {
      if (expectedLength === 0) {
        handleGet(targetPath);
      } else if (postData.length >= expectedLength) {
        handlePost(targetPath, postData.subarray(0, expectedLength));
      }
    }

    function handleGet(reqPath) {
      let cleanPath = reqPath;
      if (cleanPath === "/" || cleanPath === "") {
        cleanPath = "/index.gmi";
      }

      const safePath = path.normalize(cleanPath).replace(/^(\.\.[\/\\])+/, "");
      const fullPath = path.join(capsuleDir, safePath);

      if (!fullPath.startsWith(capsuleDir) || !fs.existsSync(fullPath)) {
        socket.end("4 File not found\r\n");
        return;
      }

      try {
        const ext = path.extname(fullPath).toLowerCase();
        let mime = "text/gemini";
        if (ext === ".txt") mime = "text/plain";
        else if (ext === ".html") mime = "text/html";

        const content = fs.readFileSync(fullPath);
        socket.write(`2 ${mime}\r\n`);
        socket.end(content);
      } catch (err) {
        socket.end(`5 Server Error: ${err.message}\r\n`);
      }
    }

    function handlePost(reqPath, payload) {
      const safePath = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, "");
      const fullPath = path.join(capsuleDir, safePath);

      if (!fullPath.startsWith(capsuleDir)) {
        socket.end("4 Path traversal forbidden\r\n");
        return;
      }

      try {
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, payload);
        socket.end(`2 text/plain\r\nSpartan upload successful: ${payload.length} bytes written to ${safePath}\r\n`);
      } catch (err) {
        socket.end(`5 Server Error: ${err.message}\r\n`);
      }
    }

    socket.on("error", () => {
      socket.destroy();
    });
  });

  return server;
}
