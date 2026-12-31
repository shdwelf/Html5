import net from "node:net";
import crypto from "node:crypto";
import { STATUS_CODES, parseStatusLine } from "./protocol.mjs";

export function createSmolmailServer(options = {}) {
  const port = options.port ?? 0;
  const host = options.host ?? "127.0.0.1";
  // Mailbox storage: addressHex -> Map<envelopeId, { id, size, receivedAt, buffer }>
  const mailboxes = new Map();

  function getMailbox(address) {
    let mb = mailboxes.get(address);
    if (!mb) {
      mb = new Map();
      mailboxes.set(address, mb);
    }
    return mb;
  }

  const server = net.createServer((socket) => {
    socket.setNoDelay(true);
    let authenticatedAddress = null;
    const challengeNonce = crypto.randomBytes(32);

    // Send initial challenge on connect
    socket.write(`100 CHALLENGE ${challengeNonce.toString("hex")}\r\n`);

    let buffer = Buffer.alloc(0);
    let pendingBinaryRead = null;

    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      processBuffer();
    });

    function processBuffer() {
      while (buffer.length > 0) {
        if (pendingBinaryRead) {
          const { needed, onComplete } = pendingBinaryRead;
          if (buffer.length < needed) {
            return; // Wait for more data
          }
          const rawBytes = buffer.subarray(0, needed);
          buffer = buffer.subarray(needed);
          pendingBinaryRead = null;
          onComplete(rawBytes);
          continue;
        }

        // Look for newline
        const nlIdx = buffer.indexOf("\n");
        if (nlIdx === -1) {
          return; // Incomplete line
        }

        let line = buffer.subarray(0, nlIdx).toString("utf8");
        if (line.endsWith("\r")) line = line.slice(0, -1);
        buffer = buffer.subarray(nlIdx + 1);

        handleLine(line);
      }
    }

    function handleLine(line) {
      const parts = line.trim().split(" ");
      const cmd = (parts[0] || "").toUpperCase();

      switch (cmd) {
        case "AUTH": {
          const address = parts[1];
          const sigHex = parts[2];
          if (!address || !sigHex || address.length !== 64) {
            socket.write("400 Bad request: missing address or signature\r\n");
            return;
          }

          try {
            const edSpkiPrefix = Buffer.from("302a300506032b6570032100", "hex");
            const rawPub = Buffer.from(address, "hex");
            const pubKey = crypto.createPublicKey({
              key: Buffer.concat([edSpkiPrefix, rawPub]),
              format: "der",
              type: "spki",
            });

            const valid = crypto.verify(null, challengeNonce, pubKey, Buffer.from(sigHex, "hex"));
            if (!valid) {
              socket.write("401 Unauthorized: signature mismatch\r\n");
              return;
            }

            authenticatedAddress = address;
            socket.write("200 AUTH OK\r\n");
          } catch (e) {
            socket.write(`401 Unauthorized: ${e.message}\r\n`);
          }
          break;
        }

        case "SEND": {
          const recipient = parts[1];
          const size = parseInt(parts[2], 10);
          if (!recipient || isNaN(size) || size <= 0) {
            socket.write("400 Bad request: invalid SEND parameters\r\n");
            return;
          }

          pendingBinaryRead = {
            needed: size,
            onComplete: (envelopeBytes) => {
              const envId = "env_" + crypto.randomBytes(12).toString("hex");
              const mb = getMailbox(recipient);
              mb.set(envId, {
                id: envId,
                size: envelopeBytes.length,
                receivedAt: Date.now(),
                buffer: envelopeBytes,
              });
              socket.write(`200 ${envId}\r\n`);
            },
          };
          break;
        }

        case "LIST": {
          if (!authenticatedAddress) {
            socket.write("401 Unauthorized: auth required\r\n");
            return;
          }
          const mb = getMailbox(authenticatedAddress);
          const list = Array.from(mb.values()).map(({ id, size, receivedAt }) => ({ id, size, receivedAt }));
          const payload = JSON.stringify(list);
          socket.write(`200 ${list.length}\r\n${payload}\r\n`);
          break;
        }

        case "FETCH": {
          if (!authenticatedAddress) {
            socket.write("401 Unauthorized: auth required\r\n");
            return;
          }
          const envId = parts[1];
          const mb = getMailbox(authenticatedAddress);
          const item = mb.get(envId);
          if (!item) {
            socket.write("404 Not Found\r\n");
            return;
          }
          socket.write(`200 ${item.buffer.length}\r\n`);
          socket.write(item.buffer);
          break;
        }

        case "DELETE": {
          if (!authenticatedAddress) {
            socket.write("401 Unauthorized: auth required\r\n");
            return;
          }
          const envId = parts[1];
          const mb = getMailbox(authenticatedAddress);
          if (!mb.has(envId)) {
            socket.write("404 Not Found\r\n");
            return;
          }
          mb.delete(envId);
          socket.write("200 DELETED\r\n");
          break;
        }

        case "QUIT":
          socket.write("200 BYE\r\n");
          socket.end();
          break;

        default:
          socket.write(`400 Unknown command: ${cmd}\r\n`);
          break;
      }
    }
  });

  return {
    server,
    mailboxes,
    listen: () =>
      new Promise((resolve, reject) => {
        server.listen(port, host, () => {
          resolve(server.address());
        });
        server.once("error", reject);
      }),
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
      }),
  };
}
