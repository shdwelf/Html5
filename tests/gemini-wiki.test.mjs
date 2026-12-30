import test from "node:test";
import assert from "node:assert/strict";
import tls from "node:tls";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { wikitextToGemtext, markdownToGemtext } from "../tools/gemini-wiki/gemtext.mjs";
import { exportCapsule } from "../tools/gemini-wiki/export-capsule.mjs";
import { createGeminiWikiServer, ensureCertificates } from "../tools/gemini-wiki/server.mjs";

test("Gemtext converter: converts wikitext headings, links, lists, code fences and strips inline styles", () => {
  const wikitext = `= Document Title =
== Major Section ==
=== Subsection ===

This is a paragraph with '''bold text''' and ''italic text''.

* Bullet item one
* Bullet item two

[[Main Page]]
[[wiki:Research Notes|Deep Dive Notes]]
[[img:diagram.png|System Architecture]]
[[djvu:manual.djvu|Operator Manual]]

{{{
def hello():
    return "gemini"
}}}
`;

  const gmi = wikitextToGemtext(wikitext);

  assert.match(gmi, /^# Document Title$/m);
  assert.match(gmi, /^## Major Section$/m);
  assert.match(gmi, /^### Subsection$/m);
  assert.match(gmi, /This is a paragraph with bold text and italic text\./);
  assert.doesNotMatch(gmi, /'''/);
  assert.doesNotMatch(gmi, /''/);
  assert.match(gmi, /^\* Bullet item one$/m);
  assert.match(gmi, /^=> \/Main_Page\.gmi Main Page$/m);
  assert.match(gmi, /^=> \/Research_Notes\.gmi Deep Dive Notes$/m);
  assert.match(gmi, /^=> \/media\/diagram\.png \[Image\] System Architecture$/m);
  assert.match(gmi, /^=> \/media\/manual\.djvu \[DjVu Document\] Operator Manual$/m);
  assert.match(gmi, /```\ndef hello\(\):\n    return "gemini"\n```/);
});

test("Gemtext converter: converts Markdown headings, links, blockquotes and code blocks", () => {
  const markdown = `# Markdown Title
## Section Two

Check out [Agate Deep Dive](docs/agate-gemini-protocol-deep-dive.md) for details.

> A blockquote line.

\`\`\`rust
fn gemini() {}
\`\`\`
`;

  const gmi = markdownToGemtext(markdown);

  assert.match(gmi, /^# Markdown Title$/m);
  assert.match(gmi, /^## Section Two$/m);
  assert.match(gmi, /=> \/docs\/agate-gemini-protocol-deep-dive\.gmi Agate Deep Dive/);
  assert.match(gmi, /^> A blockquote line\.$/m);
  assert.match(gmi, /```rust\nfn gemini\(\) \{\}\n```/);
});

test("Capsule exporter: generates static Gemini capsule with Agate .meta and .directory-listing-ok sidecars", () => {
  const tmp = mkdtempSync(path.join(tmpdir(), "gemini-capsule-test-"));
  try {
    const res = exportCapsule(tmp);
    assert.ok(res.docPages > 0, "exported documentation pages");
    assert.ok(res.wikiPages > 0, "exported wiki pages");

    assert.ok(existsSync(path.join(tmp, "index.gmi")));
    assert.ok(existsSync(path.join(tmp, ".meta")));
    assert.ok(existsSync(path.join(tmp, ".directory-listing-ok")));
    assert.ok(existsSync(path.join(tmp, "media", "djvu-smoke.djvu")));

    const meta = readFileSync(path.join(tmp, ".meta"), "utf8");
    assert.match(meta, /\*\*\/\*\.gmi:\s*;lang=en-US/);
    assert.match(meta, /\*\*\/\*\.djvu:\s*image\/vnd\.djvu/);

    const index = readFileSync(path.join(tmp, "index.gmi"), "utf8");
    assert.match(index, /# Repository Wiki & Documentation \(Gemini Edition\)/);
    assert.match(index, /=> \/docs\/agate-gemini-protocol-deep-dive\.gmi/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("Gemini TLS Server: serves gemini:// requests, respects status codes, and blocks traversal", async () => {
  const instance = createGeminiWikiServer({ port: 0, host: "127.0.0.1" });
  const addr = await instance.listen();
  const port = addr.port;

  try {
    // Helper to issue raw TLS Gemini requests
    const geminiFetch = (rawUrl) => new Promise((resolve, reject) => {
      const socket = tls.connect({
        host: "127.0.0.1",
        port,
        rejectUnauthorized: false, // TOFU model
        minVersion: "TLSv1.2",
      }, () => {
        socket.write(rawUrl + "\r\n");
      });

      let data = Buffer.alloc(0);
      socket.on("data", (chunk) => {
        data = Buffer.concat([data, chunk]);
      });
      socket.on("end", () => {
        const text = data.toString("utf8");
        const crlf = text.indexOf("\r\n");
        const header = crlf !== -1 ? text.slice(0, crlf) : text;
        const body = crlf !== -1 ? text.slice(crlf + 2) : "";
        resolve({ header, body, raw: data });
      });
      socket.on("error", reject);
    });

    // 1. Root index
    const resRoot = await geminiFetch(`gemini://127.0.0.1:${port}/`);
    assert.equal(resRoot.header, "20 text/gemini; charset=utf-8");
    assert.match(resRoot.body, /# Wiki in a Jar — Gemini Protocol Server/);

    // 2. Deep dive documentation page
    const resDoc = await geminiFetch(`gemini://127.0.0.1:${port}/docs/agate-gemini-protocol-deep-dive.gmi`);
    assert.equal(resDoc.header, "20 text/gemini; charset=utf-8");
    assert.match(resDoc.body, /Agate and the Gemini Protocol/);

    // 3. Media asset (DjVu)
    const resMedia = await geminiFetch(`gemini://127.0.0.1:${port}/media/djvu-smoke.djvu`);
    assert.equal(resMedia.header, "20 image/vnd.djvu");
    assert.ok(resMedia.raw.length > 100);

    // 4. Path traversal defense
    const resTraversal = await geminiFetch(`gemini://127.0.0.1:${port}/docs/../../etc/passwd`);
    assert.match(resTraversal.header, /^51 /);

    // 5. Wrong scheme
    const resScheme = await geminiFetch(`http://127.0.0.1:${port}/`);
    assert.match(resScheme.header, /^53 /);

    // 6. Userinfo disallowed
    const resUserinfo = await geminiFetch(`gemini://user:pass@127.0.0.1:${port}/`);
    assert.match(resUserinfo.header, /^59 /);

  } finally {
    await instance.close();
  }
});

test("Java GeminiWikiServer: compiles and answers gemini:// requests with status 20 over TLS", async () => {
  const { spawn } = await import("node:child_process");
  const { ROOT, javaTool } = await import("../tools/wiki-workspace/deps.mjs");
  const classesDir = mkdtempSync(path.join(tmpdir(), "gemini-java-classes-"));
  const ksFile = path.join(classesDir, "test-gemini.p12");

  try {
    const javac = javaTool("javac");
    const java = javaTool("java");

    // Compile GeminiWikiServer.java
    const javaSrc = path.join(ROOT, "tools/wiki-workspace/java/org/html5/wiki/GeminiWikiServer.java");
    const { execFileSync } = await import("node:child_process");
    execFileSync(javac, ["-d", classesDir, javaSrc], { stdio: "pipe" });

    // Launch server on an ephemeral port
    const port = 1978;
    const child = spawn(java, ["-cp", classesDir, "org.html5.wiki.GeminiWikiServer", "--port", String(port), "--bind", "127.0.0.1", "--keystore", ksFile], {
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stdout = "";
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("Java Gemini server start timeout: " + stdout));
      }, 10000);

      child.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
        if (stdout.includes("GeminiWikiServer is listening")) {
          clearTimeout(timeout);
          resolve();
        }
      });
      child.stderr.on("data", (chunk) => {
        stdout += chunk.toString();
      });
      child.once("error", (err) => {
        clearTimeout(timeout);
        reject(err);
      });
      child.once("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error("Java exited early with code " + code + ": " + stdout));
      });
    });

    try {
      // Connect over TLS
      const response = await new Promise((resolve, reject) => {
        const socket = tls.connect({
          host: "127.0.0.1",
          port,
          rejectUnauthorized: false,
        }, () => {
          socket.write(`gemini://127.0.0.1:${port}/\r\n`);
        });

        let data = "";
        socket.on("data", (d) => data += d.toString("utf8"));
        socket.on("end", () => resolve(data));
        socket.on("error", reject);
      });

      assert.match(response, /^20 text\/gemini/);
      assert.match(response, /Wiki in a Jar — Gemini Edition/);
    } finally {
      child.kill("SIGTERM");
    }
  } finally {
    rmSync(classesDir, { recursive: true, force: true });
  }
});

