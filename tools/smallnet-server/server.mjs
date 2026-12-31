#!/usr/bin/env node
/**
 * Small-Net Sovereign Server Suite
 * Simultaneously hosts Finger, Gopher, Gemini, Titan, Spartan, and Smolmail.
 */

import path from "node:path";
import { createFingerServer } from "./finger.mjs";
import { createGopherServer } from "./gopher.mjs";
import { createGeminiServer, ensureCertificates } from "./gemini.mjs";
import { createTitanServer } from "./titan.mjs";
import { createSpartanServer } from "./spartan.mjs";
import { createSmolmailServer } from "../smol-client/server.mjs";

export async function startSmallNetSuite(options = {}) {
  const host = options.host || "127.0.0.1";
  const capsuleDir = options.capsuleDir || path.resolve("tools/smallnet-server/capsule");
  const certsDir = options.certsDir || path.resolve("tools/smallnet-server/certs");

  const certs = ensureCertificates(certsDir);

  const servers = {};
  const ports = {};

  // 1. Finger (RFC 1288)
  const finger = createFingerServer({ capsuleDir });
  await new Promise((resolve) => finger.listen(options.fingerPort ?? 7079, host, resolve));
  servers.finger = finger;
  ports.finger = finger.address().port;

  // 2. Gopher (RFC 1436)
  const gopher = createGopherServer({ capsuleDir, host, port: options.gopherPort ?? 7070 });
  await new Promise((resolve) => gopher.listen(options.gopherPort ?? 7070, host, resolve));
  servers.gopher = gopher;
  ports.gopher = gopher.address().port;

  // 3. Gemini (v0.16.1)
  const gemini = createGeminiServer({ capsuleDir, certs });
  await new Promise((resolve) => gemini.listen(options.geminiPort ?? 1965, host, resolve));
  servers.gemini = gemini;
  ports.gemini = gemini.address().port;

  // 4. Titan (Upload extension)
  const titan = createTitanServer({ capsuleDir, certs, token: options.titanToken ?? "smallnet-token" });
  await new Promise((resolve) => titan.listen(options.titanPort ?? 1966, host, resolve));
  servers.titan = titan;
  ports.titan = titan.address().port;

  // 5. Spartan (Michael Lazar)
  const spartan = createSpartanServer({ capsuleDir });
  await new Promise((resolve) => spartan.listen(options.spartanPort ?? 3000, host, resolve));
  servers.spartan = spartan;
  ports.spartan = spartan.address().port;

  // 6. Smolmail Spool Server
  const smolmail = createSmolmailServer({ port: options.smolmailPort ?? 1984, host });
  await smolmail.listen();
  servers.smolmail = smolmail;
  ports.smolmail = smolmail.server.address().port;

  return {
    servers,
    ports,
    async close() {
      await Promise.all([
        new Promise((res) => finger.close(res)),
        new Promise((res) => gopher.close(res)),
        new Promise((res) => gemini.close(res)),
        new Promise((res) => titan.close(res)),
        new Promise((res) => spartan.close(res)),
        smolmail.close(),
      ]);
    },
  };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  startSmallNetSuite().then(({ ports }) => {
    console.log("=== Small-Net Sovereign Server Suite Active ===");
    console.log(`Finger   (RFC 1288)  : finger://127.0.0.1:${ports.finger}`);
    console.log(`Gopher   (RFC 1436)  : gopher://127.0.0.1:${ports.gopher}/1/`);
    console.log(`Gemini   (v0.16.1)   : gemini://127.0.0.1:${ports.gemini}/`);
    console.log(`Titan    (Upload)    : titan://127.0.0.1:${ports.titan}/`);
    console.log(`Spartan  (Net)       : spartan://127.0.0.1:${ports.spartan}/`);
    console.log(`Smolmail (Spool)     : smolmail://127.0.0.1:${ports.smolmail}/`);
  });
}
