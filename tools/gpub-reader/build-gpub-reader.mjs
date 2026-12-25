#!/usr/bin/env node
/** Build the self-contained, offline gpub (Gempub) reader as a single HTML file.
 * Inlines gpub-core.mjs (exports stripped) + gpub-reader-ui.js, hash-pins the
 * script in a strict CSP, and emits a provenance receipt. No network, no
 * storage, no external resources; deterministic output. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const hash = b => createHash('sha256').update(b).digest('hex');

function stripExports(source) {
  // gpub-core.mjs is self-contained (no imports); turn it into classic-script
  // body by removing only the leading `export ` keyword on each declaration.
  return source
    .replace(/^export\s+async\s+function\s/gm, 'async function ')
    .replace(/^export\s+function\s/gm, 'function ')
    .replace(/^export\s+const\s/gm, 'const ')
    .replace(/^export\s*\{[^}]*\}\s*;?\s*$/gm, '');
}

export function buildGpubReader() {
  const core = stripExports(readFileSync(join(HERE, 'gpub-core.mjs'), 'utf8'));
  const lzmaDecoder = readFileSync(join(HERE, 'vendor', 'lzma-d.js'), 'utf8');
  const ui = readFileSync(join(HERE, 'gpub-reader-ui.js'), 'utf8');
  const script = `"use strict";\n${lzmaDecoder}\n${core}\n${ui}\ntry { installGpubReader(); } catch (e) { document.getElementById('status').textContent = 'Init failed: ' + (e && e.message || e); }\n`;
  if (/<\/script/iu.test(script)) throw Error('gpub reader: raw-text delimiter collision');
  parse(script, { ecmaVersion: 'latest', sourceType: 'script' });
  const csp = `default-src 'none'; script-src 'sha256-${createHash('sha256').update(script).digest('base64')}'; style-src 'unsafe-inline'; img-src blob: data:; connect-src 'none'; font-src 'none'; worker-src 'none'; frame-src 'none'; media-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>gpub reader — offline Gempub ebook reader</title>
<style>
:root{--bg:#0e131a;--panel:#161d27;--ink:#e6edf3;--dim:#8b98a9;--line:#2a3644;--acc:#5ec1ff;--err:#ff7b72}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:var(--acc)}
#picker{max-width:640px;margin:12vh auto;padding:24px;text-align:center}
#drop{border:2px dashed var(--line);border-radius:14px;padding:48px 24px;background:var(--panel)}
#drop h1{margin:0 0 8px;font-size:1.5rem}
#drop p{color:var(--dim);margin:8px 0 20px}
button{background:var(--acc);color:#04222f;border:0;border-radius:8px;padding:10px 18px;font-size:1rem;cursor:pointer;font-weight:600}
button:disabled{opacity:.4;cursor:not-allowed}
#status{margin-top:16px;font-size:.9rem;min-height:1.4em;overflow-wrap:anywhere}
#bundlePicker{margin-top:18px;text-align:left;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:16px}
#bundlePicker h2{font-size:1rem;margin:0 0 8px}
#bundleList{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.bundle-book{width:100%;text-align:left;overflow-wrap:anywhere}
#reader{display:grid;grid-template-columns:300px 1fr;gap:0;min-height:100vh}
aside{background:var(--panel);border-right:1px solid var(--line);padding:18px;overflow-y:auto;max-height:100vh;position:sticky;top:0}
#cover{margin-bottom:14px;text-align:center}
#coverImg{max-width:100%;border-radius:8px;border:1px solid var(--line)}
.mrow{display:flex;gap:8px;font-size:.85rem;margin:2px 0}
.mk{color:var(--dim);min-width:74px;font-weight:600}
.mv{overflow-wrap:anywhere}
h2.toc-title{font-size:.85rem;text-transform:uppercase;letter-spacing:.06em;color:var(--dim);margin:18px 0 8px}
#toc{list-style:none;margin:0;padding:0}
#toc li{margin:3px 0;font-size:.92rem}
#toc .toc-h{font-weight:700;margin-top:10px}
#toc .toc-h2{padding-left:6px}
#toc .toc-h3{padding-left:12px;font-size:.85rem;color:var(--dim)}
#toc .toc-link{text-decoration:none;display:block;padding:3px 8px;border-radius:6px}
#toc .toc-link:hover{background:var(--line)}
#toc .toc-ext{color:var(--dim);padding:3px 8px}
main{display:flex;flex-direction:column;min-width:0}
#bar{display:flex;align-items:center;gap:12px;padding:12px 20px;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--bg)}
#bar button{padding:7px 12px;font-size:.9rem}
#topLink{flex:1;text-align:center;color:var(--dim);font-size:.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#view{max-width:72ch;margin:0 auto;padding:28px 26px 90px;width:100%}
#view h1{font-size:1.9rem;line-height:1.25}
#view h2{margin-top:1.6em}
#view p{margin:.7em 0}
#view blockquote{border-left:3px solid var(--line);margin:.8em 0;padding:.2em 1em;color:var(--dim)}
#view pre{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:12px;overflow-x:auto;font-size:.88rem}
#view ul{padding-left:22px}
#view .gmi-link a{text-decoration:none}
#view .gmi-link a:before{content:"→ "}
#view .gmi-ext{color:var(--dim)}
footer{padding:18px;text-align:center;color:var(--dim);font-size:.78rem;border-top:1px solid var(--line)}
@media(max-width:760px){#reader{grid-template-columns:1fr}aside{position:static;max-height:none;border-right:0;border-bottom:1px solid var(--line)}}
</style>
</head>
<body>
<div id="picker">
  <div id="drop">
    <h1>gpub reader</h1>
    <p>Offline <a href="https://codeberg.org/oppenlab/gempub" rel="noreferrer noopener">Gempub</a> (.gpub) ebook reader. Open a book or a ZIP bundle containing Gempub books.<br>Everything stays on your device — no upload, no storage, no network.</p>
    <input type="file" id="file" accept=".gpub,application/gpub+zip,application/zip" hidden>
    <button id="openBtn" type="button">Open a .gpub or ZIP bundle</button>
    <p style="margin-top:14px;font-size:.82rem">… or drag &amp; drop a .gpub or ZIP bundle anywhere on this page.</p>
  </div>
  <section id="bundlePicker" hidden aria-labelledby="bundleHeading">
    <h2 id="bundleHeading">Books in this ZIP</h2>
    <ul id="bundleList"></ul>
  </section>
  <div id="status" role="status"></div>
</div>
<div id="reader" hidden>
  <aside>
    <div id="cover" hidden><img id="coverImg" alt=""></div>
    <div id="meta"></div>
    <h2 class="toc-title">Contents</h2>
    <ul id="toc"></ul>
  </aside>
  <main>
    <div id="bar">
      <button id="prev" type="button">← Prev</button>
      <span id="topLink"></span>
      <button id="next" type="button">Next →</button>
    </div>
    <div id="view"></div>
    <footer>Local gpub reader · gemtext rendered as escaped, inert HTML · not affiliated with the Gempub project · no external requests.</footer>
  </main>
</div>
<script>${script}</script>
</body>
</html>
`;
  if (Buffer.byteLength(html) > 16 * 1024 * 1024) throw Error('gpub reader exceeds its 16 MiB output bound');
  return { html, csp };
}

function main() {
  const { html, csp } = buildGpubReader();
  const outDir = join(ROOT, 'build', 'gpub-reader');
  mkdirSync(outDir, { recursive: true });
  const outFile = join(outDir, 'gpub-reader.html');
  writeFileSync(outFile, html);
  const provenance = {
    schema: 'gpub-reader/1', kind: 'authored-offline-reader', originalSource: null,
    authoredInputs: {
      'gpub-core.mjs': hash(readFileSync(join(HERE, 'gpub-core.mjs'))),
      'gpub-reader-ui.js': hash(readFileSync(join(HERE, 'gpub-reader-ui.js'))),
      'vendor/lzma-d.js': hash(readFileSync(join(HERE, 'vendor', 'lzma-d.js')))
    },
    output: { 'gpub-reader.html': { bytes: Buffer.byteLength(html), sha256: hash(html) } },
    dependencies: [{ name: 'LZMA-JS', version: '2.3.2', license: 'MIT', bundled: true }], network: false, storage: false,
    acceptance: { localReviewOnly: true, publicCatalogAdded: false, gempubProjectAffiliation: false }
  };
  writeFileSync(join(outDir, 'provenance.json'), JSON.stringify(provenance, null, 2) + '\n');
  console.log('Built ' + outFile + ' (' + Buffer.byteLength(html) + ' bytes)');
  console.log('CSP: ' + csp.slice(0, 72) + '…');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
