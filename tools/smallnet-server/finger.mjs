import net from "node:net";
import fs from "node:fs";
import path from "node:path";

/**
 * RFC 1288 Finger Protocol Server
 */
export function createFingerServer(options = {}) {
  const capsuleDir = options.capsuleDir || path.resolve("tools/smallnet-server/capsule");

  const server = net.createServer((socket) => {
    socket.setEncoding("utf8");
    let queryBuf = "";

    socket.on("data", (chunk) => {
      queryBuf += chunk;
      if (queryBuf.includes("\n")) {
        const query = queryBuf.split("\n")[0].replace(/\r$/, "").trim();
        handleQuery(socket, query);
      }
    });

    socket.on("error", () => {
      socket.destroy();
    });
  });

  function handleQuery(socket, query) {
    // Strip optional /W verbose switch
    const cleanQuery = query.replace(/^\/W\s*/i, "").trim().toLowerCase();

    if (!cleanQuery) {
      // General user directory
      let out = "Login    Name              TTY  Idle  When         Where\r\n";
      out += "steven   Steven Greeran    p0   0:01  Nov 17 2026  Berlin Sovereign Node\r\n";
      out += "smolmail Smolmail Daemon   p1      -  Nov 17 2026  Spool :1984\r\n";
      out += "\r\n--- System Status: Smol-Net Sovereign Server Active ---\r\n";
      out += "Finger (RFC 1288) | Gopher (RFC 1436) | Gemini | Spartan | Titan\r\n";
      socket.end(out);
      return;
    }

    if (cleanQuery === "steven" || cleanQuery === "steven greeran") {
      const planPath = path.join(capsuleDir, "plan.txt");
      let planText = "No plan.";
      if (fs.existsSync(planPath)) {
        planText = fs.readFileSync(planPath, "utf8");
      }
      socket.end(planText.replace(/\n/g, "\r\n") + "\r\n");
      return;
    }

    if (cleanQuery === "smolmail") {
      let out = "Login: smolmail (Smolmail Spool Server)\r\n";
      out += "Directory: /var/spool/smolmail    Shell: /bin/false\r\n";
      out += "Project: smolmail/1 (SPEC 5.1-5.3)\r\n";
      out += "Status: Spool active, Ed25519 authentication enforced.\r\n";
      socket.end(out);
      return;
    }

    socket.end(`Finger: user "${cleanQuery}" not found.\r\n`);
  }

  return server;
}
