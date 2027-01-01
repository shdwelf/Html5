import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import tls from "node:tls";
import { startSmallNetSuite } from "../tools/smallnet-server/server.mjs";

test("Small-Net Server Suite: Multi-Protocol Verification (Finger, Gopher, Gemini, Titan, Spartan, Smolmail)", async () => {
  const suite = await startSmallNetSuite({
    fingerPort: 0,
    gopherPort: 0,
    geminiPort: 0,
    titanPort: 0,
    spartanPort: 0,
    smolmailPort: 0,
  });

  const { ports } = suite;

  try {
    // 1. Test Finger (RFC 1288)
    const fingerResp = await new Promise((resolve, reject) => {
      const s = net.createConnection({ port: ports.finger, host: "127.0.0.1" }, () => {
        s.write("steven\r\n");
      });
      let data = "";
      s.on("data", (c) => (data += c.toString("utf8")));
      s.on("end", () => resolve(data));
      s.on("error", reject);
    });
    assert.ok(fingerResp.includes("Steven Greeran"));
    assert.ok(fingerResp.includes("Plan:"));

    // 2. Test Gopher (RFC 1436)
    const gopherResp = await new Promise((resolve, reject) => {
      const s = net.createConnection({ port: ports.gopher, host: "127.0.0.1" }, () => {
        s.write("/\r\n");
      });
      let data = "";
      s.on("data", (c) => (data += c.toString("utf8")));
      s.on("end", () => resolve(data));
      s.on("error", reject);
    });
    assert.ok(gopherResp.includes("Steven Greeran — Sovereign Gopher Space"));
    assert.ok(gopherResp.endsWith(".\r\n"));

    // 3. Test Gemini (v0.16.1) over TLS with TOFU
    const geminiResp = await new Promise((resolve, reject) => {
      const s = tls.connect(
        { port: ports.gemini, host: "127.0.0.1", rejectUnauthorized: false },
        () => {
          s.write(`gemini://localhost:${ports.gemini}/\r\n`);
        }
      );
      let data = "";
      s.on("data", (c) => (data += c.toString("utf8")));
      s.on("end", () => resolve(data));
      s.on("error", reject);
    });
    assert.ok(geminiResp.startsWith("20 text/gemini\r\n"));
    assert.ok(geminiResp.includes("Steven Greeran — Small-Net Sovereign Node"));

    // 4. Test Spartan GET & POST
    const spartanGet = await new Promise((resolve, reject) => {
      const s = net.createConnection({ port: ports.spartan, host: "127.0.0.1" }, () => {
        s.write("localhost / 0\r\n");
      });
      let data = "";
      s.on("data", (c) => (data += c.toString("utf8")));
      s.on("end", () => resolve(data));
      s.on("error", reject);
    });
    assert.ok(spartanGet.startsWith("2 text/gemini\r\n"));
    assert.ok(spartanGet.includes("Steven Greeran — Small-Net Sovereign Node"));

    const postPayload = "Log entry from sovereign test runner.";
    const spartanPost = await new Promise((resolve, reject) => {
      const s = net.createConnection({ port: ports.spartan, host: "127.0.0.1" }, () => {
        s.write(`localhost /test-spartan.txt ${Buffer.byteLength(postPayload)}\r\n${postPayload}`);
      });
      let data = "";
      s.on("data", (c) => (data += c.toString("utf8")));
      s.on("end", () => resolve(data));
      s.on("error", reject);
    });
    assert.ok(spartanPost.startsWith("2 text/plain\r\n"));
    assert.ok(spartanPost.includes("Spartan upload successful"));

    // 5. Test Titan upload over TLS
    const titanPayload = "# Titan Capsule Upload\r\nUploaded via sovereign test runner.\r\n";
    const titanPayloadBytes = Buffer.from(titanPayload, "utf8");
    const titanResp = await new Promise((resolve, reject) => {
      const s = tls.connect(
        { port: ports.titan, host: "127.0.0.1", rejectUnauthorized: false },
        () => {
          s.write(
            `titan://localhost:${ports.titan}/uploaded-capsule.gmi;size=${titanPayloadBytes.length};mime=text/gemini;token=smallnet-token\r\n`
          );
          s.write(titanPayloadBytes);
        }
      );
      let data = "";
      s.on("data", (c) => (data += c.toString("utf8")));
      s.on("end", () => resolve(data));
      s.on("error", reject);
    });
    assert.ok(titanResp.startsWith("20 text/gemini\r\n"));
    assert.ok(titanResp.includes("# Titan Upload Succeeded"));

    // 6. Test Smolmail Spool Banner
    const smolmailBanner = await new Promise((resolve, reject) => {
      const s = net.createConnection({ port: ports.smolmail, host: "127.0.0.1" });
      let data = "";
      s.on("data", (c) => {
        data += c.toString("utf8");
        if (data.includes("\n")) {
          s.end("QUIT\r\n");
          resolve(data);
        }
      });
      s.on("error", reject);
    });
    assert.ok(smolmailBanner.startsWith("100 CHALLENGE"));
  } finally {
    await suite.close();
  }
});
