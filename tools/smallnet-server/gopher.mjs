import net from "node:net";
import fs from "node:fs";
import path from "node:path";

/**
 * RFC 1436 Gopher Protocol Server
 */
export function createGopherServer(options = {}) {
  const capsuleDir = options.capsuleDir || path.resolve("tools/smallnet-server/capsule");
  const host = options.host || "localhost";
  const port = options.port || 7070;

  const server = net.createServer((socket) => {
    let selectorBuf = "";

    socket.on("data", (chunk) => {
      selectorBuf += chunk.toString("utf8");
      if (selectorBuf.includes("\n")) {
        const selector = selectorBuf.split("\n")[0].replace(/\r$/, "").trim();
        handleSelector(socket, selector);
      }
    });

    socket.on("error", () => {
      socket.destroy();
    });
  });

  function handleSelector(socket, selector) {
    let clean = selector;
    if (clean.startsWith("/")) clean = clean.substring(1);

    if (!clean || clean === "/") {
      // Return root Gophermap
      let out = "";
      out += "i====================================================\tfake\t(NULL)\t0\r\n";
      out += "i  Steven Greeran — Sovereign Gopher Space (RFC 1436)\tfake\t(NULL)\t0\r\n";
      out += "i====================================================\tfake\t(NULL)\t0\r\n";
      out += "i\tfake\t(NULL)\t0\r\n";
      out += `0About this Sovereign Node\t/about.gmi\t${host}\t${port}\r\n`;
      out += `0Steven Greeran Workstation Card\t/steven.gmi\t${host}\t${port}\r\n`;
      out += `0Steven's Finger Plan File\t/plan.txt\t${host}\t${port}\r\n`;
      out += `0Smolmail Protocol Overview\t/index.gmi\t${host}\t${port}\r\n`;
      out += "i\tfake\t(NULL)\t0\r\n";
      out += "iSmall-Net Family: Finger, Gopher, Gemini, Spartan, Titan, Smolmail\tfake\t(NULL)\t0\r\n";
      out += ".\r\n";
      socket.end(out);
      return;
    }

    // Path traversal defense
    const safePath = path.normalize(clean).replace(/^(\.\.[\/\\])+/, "");
    const targetFile = path.join(capsuleDir, safePath);

    if (!targetFile.startsWith(capsuleDir) || !fs.existsSync(targetFile)) {
      socket.end(`3Error: Selector "${selector}" not found.\tfake\t(NULL)\t0\r\n.\r\n`);
      return;
    }

    try {
      const content = fs.readFileSync(targetFile);
      socket.end(content);
    } catch (err) {
      socket.end(`3Error reading file: ${err.message}\tfake\t(NULL)\t0\r\n.\r\n`);
    }
  }

  return server;
}
