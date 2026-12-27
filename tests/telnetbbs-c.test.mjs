import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cc = spawnSync("cc", ["--version"], { encoding: "utf8" });
const canCompile = cc.status === 0;

class Transcript {
  constructor(socket) {
    this.socket = socket;
    this.data = Buffer.alloc(0);
    this.offset = 0;
    socket.on("data", (chunk) => { this.data = Buffer.concat([this.data, chunk]); });
  }

  async untilText(text, timeoutMs = 5000) {
    return this.untilBytes(Buffer.from(text, "latin1"), timeoutMs);
  }

  async untilBytes(needle, timeoutMs = 5000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const at = this.data.indexOf(needle, this.offset);
      if (at >= 0) {
        this.offset = at + needle.length;
        return this.data.subarray(0, this.offset).toString("latin1");
      }
      if (this.socket.destroyed) throw new Error(`socket closed before ${needle.toString("latin1")}`);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    throw new Error(`timed out waiting for ${needle.toString("latin1")}; received: ${this.data.toString("latin1")}`);
  }
}

async function startServer(bin, dataDir) {
  const child = spawn(bin, ["--host", "127.0.0.1", "--port", "0", "--data", dataDir], { stdio: ["ignore", "pipe", "pipe"] });
  let logs = "";
  let stderr = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (s) => { logs += s; });
  child.stderr.on("data", (s) => { stderr += s; });
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const match = logs.match(/listening on 127\.0\.0\.1:(\d+)/);
    if (match) return { child, port: Number(match[1]), getLogs: () => logs + stderr };
    if (child.exitCode !== null) throw new Error(`BBS exited during startup (${child.exitCode}): ${logs}${stderr}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  child.kill("SIGKILL");
  throw new Error(`BBS startup timed out: ${logs}${stderr}`);
}

async function connect(port) {
  const socket = net.createConnection({ host: "127.0.0.1", port });
  const reader = new Transcript(socket);
  await new Promise((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("error", reject);
  });
  return { socket, reader };
}

function sendLine(socket, line) {
  socket.write(`${line}\r`);
}

function stopServer(child) {
  if (child.exitCode === null) child.kill("SIGTERM");
}

test("C BBS demo handles Telnet and raw TCP callers and persists bounded state", { skip: !canCompile && "no C compiler in this environment" }, async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "telnetbbs-c-"));
  let server;
  let client;
  let bin = path.join(dir, "telnetbbs-c");
  const dataDir = path.join(dir, "nested", "state");
  try {
    const build = spawnSync("cc", ["-std=c99", "-Wall", "-Wextra", "-Werror", "-O2",
      path.join(root, "tools/bbs/telnetbbs-c.c"), "-lcrypt", "-o", bin], { encoding: "utf8" });
    assert.equal(build.status, 0, `C build failed:\n${build.stdout}\n${build.stderr}`);

    server = await startServer(bin, dataDir);
    client = await connect(server.port);
    await client.reader.untilText("Handle:");
    client.socket.write(Buffer.from([255, 253, 1, 255, 253, 3, 255, 251, 31]));
    await client.reader.untilBytes(Buffer.from([255, 251, 1]));
    await client.reader.untilBytes(Buffer.from([255, 251, 3]));
    await client.reader.untilBytes(Buffer.from([255, 253, 31]));

    sendLine(client.socket, "Tester");
    await client.reader.untilText("Password:");
    sendLine(client.socket, "secret1");
    await client.reader.untilText("Choice:");
    sendLine(client.socket, "M");
    await client.reader.untilText("Post a subject");
    sendLine(client.socket, "Persistence check");
    await client.reader.untilText("one line");
    sendLine(client.socket, "Message survives a restart");
    await client.reader.untilText("Posted.");
    await client.reader.untilText("Choice:");
    sendLine(client.socket, "U");
    await client.reader.untilText("1 account(s)");
    const persistedState = readFileSync(path.join(dataDir, "state.tsv"), "utf8");
    assert.match(persistedState, /\$5\$rounds=10000\$/);
    assert.doesNotMatch(persistedState, /secret1/, "password must never be written in cleartext");
    assert.equal(statSync(path.join(dataDir, "state.tsv")).mode & 0o777, 0o600);
    await client.reader.untilText("Choice:");
    sendLine(client.socket, "G");
    await client.reader.untilText("NO CARRIER");
    client.socket.destroy();
    client = null;
    stopServer(server.child);
    await new Promise((resolve) => server.child.once("exit", resolve));

    server = await startServer(bin, dataDir);
    client = await connect(server.port);
    await client.reader.untilText("Handle:");
    assert.equal(client.reader.data.includes(255), false, "raw TCP path must not emit Telnet negotiation unsolicited");
    sendLine(client.socket, "tester");
    await client.reader.untilText("Password:");
    sendLine(client.socket, "wrongpass");
    await client.reader.untilText("Denied.");
    await client.reader.untilText("Handle:");
    sendLine(client.socket, "TESTER");
    await client.reader.untilText("Password:");
    sendLine(client.socket, "secret1");
    await client.reader.untilText("Choice:");
    sendLine(client.socket, "M");
    await client.reader.untilText("Persistence check");
    assert.match(readFileSync(path.join(dataDir, "state.tsv"), "utf8"), /Message survives a restart/);
    await client.reader.untilText("Post a subject");
    sendLine(client.socket, "");
    await client.reader.untilText("Choice:");
    sendLine(client.socket, "G");
    await client.reader.untilText("NO CARRIER");
    client.socket.destroy();
    client = null;
  } finally {
    if (client) client.socket.destroy();
    if (server) {
      stopServer(server.child);
      await new Promise((resolve) => {
        if (server.child.exitCode !== null) resolve();
        else server.child.once("exit", resolve);
        setTimeout(resolve, 1000).unref();
      });
    }
    rmSync(dir, { recursive: true, force: true });
  }
});

test("C BBS refuses malformed persisted data instead of overwriting it", { skip: !canCompile && "no C compiler in this environment" }, () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "telnetbbs-c-corrupt-"));
  try {
    const bin = path.join(dir, "telnetbbs-c");
    const build = spawnSync("cc", ["-std=c99", "-Wall", "-Wextra", "-Werror", "-O2",
      path.join(root, "tools/bbs/telnetbbs-c.c"), "-lcrypt", "-o", bin], { encoding: "utf8" });
    assert.equal(build.status, 0, `C build failed:\n${build.stderr}`);
    const dataDir = path.join(dir, "state");
    mkdirSync(dataDir);
    writeFileSync(path.join(dataDir, "state.tsv"), "not a valid database\n");
    const run = spawnSync(bin, ["--host", "127.0.0.1", "--port", "0", "--data", dataDir], { encoding: "utf8" });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /invalid or unwritable state/);
    assert.equal(requireText(path.join(dataDir, "state.tsv")), "not a valid database\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function requireText(file) {
  return readFileSync(file, "utf8");
}
