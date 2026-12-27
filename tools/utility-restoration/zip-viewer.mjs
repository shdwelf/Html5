import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'acorn';
import { JSDOM } from 'jsdom';
import { ROOT, hash } from './common.mjs';
import { createQuineCore } from './quine-core.mjs';

/** Authored-browser-source adapter: modules embed classic-script bodies, so the
 * exact authored function bodies are inlined after stripping module wrappers.
 * The runtime file is authored exactly as `export function <name>(…)`; the live
 * binding keeps the same source via Function.prototype.toString. */
export function browserBody(fn, name) {
  const text = fn.toString();
  if (!text.startsWith('function ' + name + '(')) throw Error('Authored browser source drift: ' + name);
  return text;
}
import { installZipViewer, workerMain } from './zip-viewer-runtime.mjs';

export const ZIP_SOURCE = Object.freeze({ file: 'apps/zip_offline_viewer.html', bytes: 48697, sha256: 'a6217a1d5aa5cc6295835fd67b7f7c6ef0489e71ded8c4b3950439699b0afb2c' });
const json = value => JSON.stringify(value).replace(/</gu, '\\u003c').replace(/\u2028/gu, '\\u2028').replace(/\u2029/gu, '\\u2029');
const coreSource = readFileSync(join(ROOT, 'tools/utility-restoration/quine-core.mjs'), 'utf8');

export function readZipSource(pin = ZIP_SOURCE) {
  const bytes = readFileSync(join(ROOT, pin.file));
  if (bytes.length !== pin.bytes || hash(bytes) !== pin.sha256) throw Error('ZIP viewer immutable source mismatch: ' + pin.file);
  const document = new JSDOM(bytes.toString('utf8')).window.document;
  const scripts = [...document.scripts].filter(node => !node.src);
  if (scripts.length !== 1 || document.querySelectorAll('style').length !== 1) throw Error('ZIP viewer complete document structure drift');
  parse(scripts[0].textContent, { ecmaVersion: 'latest', sourceType: 'script' });
  return document;
}

export function createZipViewerBuild() {
  const document = readZipSource();
  const css = document.querySelector('style');
  if (/@import|url\s*\(|<\/style/iu.test(css.textContent)) throw Error('Unexpected ZIP viewer stylesheet resource');
  for (const node of document.querySelectorAll('*')) for (const attribute of node.attributes) if (/^on/iu.test(attribute.name)) throw Error('Unexpected original ZIP viewer active handler');
  for (const id of ['fileInput', 'dropzone', 'zipSummary', 'fileList', 'searchBox', 'sidebar', 'toggleSidebarBtn', 'viewer', 'statusbar', 'selectedPath', 'showDiagnosticsBtn', 'showStructureBtn', 'showLinkedPreviewBtn', 'showExportBtn', 'showAuditBtn']) if (!document.getElementById(id)) throw Error('Missing original ZIP viewer tool: ' + id);
  const limits = createQuineCore().limits;

  // Retain the complete original head/styles/layout/sidebar/toolbar shell; only the
  // original executable runtime is replaced by the reviewed worker/runtime pair.
  document.scripts[0].remove();
  if (document.querySelector('script[src],link[href],iframe,form,object,embed,base,[src]')) throw Error('Unexpected initial ZIP viewer resource');

  document.querySelector('title').textContent = 'HTML5 ZIP Audit & Repair Viewer — local review';
  document.querySelector('footer').textContent = 'Local-only review · parsed in a bounded worker · source rights / independent security / public packaging / native acceptance OPEN';
  document.getElementById('statusbar').textContent = 'Unstarted · ZIPs are parsed as data only; inline handlers and navigation are suppressed';
  document.getElementById('viewer').innerHTML = '';
  const input = document.getElementById('fileInput');
  input.setAttribute('aria-label', 'Open one authorized local ZIP file');
  document.getElementById('searchBox').setAttribute('aria-label', 'Filter archive paths');
  document.getElementById('searchBox').maxLength = 240;
  document.getElementById('toggleSidebarBtn').setAttribute('aria-expanded', 'true');

  const toolbar = document.querySelector('.toolbar .controls');
  const stop = document.createElement('button'); stop.type = 'button'; stop.id = 'zip-stop'; stop.textContent = 'Stop / Cancel';
  const clear = document.createElement('button'); clear.type = 'button'; clear.id = 'zip-clear'; clear.textContent = 'Clear session';
  toolbar.append(stop, clear);

  const banner = document.createElement('aside'); banner.className = 'zip-review'; banner.setAttribute('role', 'note');
  banner.innerHTML = '<details><summary>Local restoration · unstarted by default · inert ZIP data only · release gates OPEN</summary>'
    + '<p>All original tools remain: multi-file sidebar/filter, offline diagnostics, project structure detection, linked preview, repaired standalone export, HTML5 audit, per-file identification, collapsible sidebar and live byte counter. Archive parsing now runs inside a reviewed worker with a hard 8-second deadline, exact per-byte bounds, path/CRC/structure verification, and fail-closed ZIP refusal instead of best-effort decoding. Previews are rebuilt inert: inline event handlers, javascript: URLs, forms, frames, objects and remote references are neutralized as DOM nodes, never executed or fetched; sandboxed iframes have no script permission.</p>'
    + '<p>No storage, cookies, network requests, npm scripts, service workers or CDN fallback. Export downloads are explicit user actions producing plaintext local files. This is not hostile-archive containment proof, an independent security audit, source-rights approval or public/native acceptance; those gates remain open.</p></details>';
  document.body.prepend(banner);

  css.textContent += '\n.zip-review{position:relative;z-index:10000;background:#132b3e;color:#e5f6ff;border-bottom:1px solid #7397bb;padding:8px 12px;font:12px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}.zip-review summary{cursor:pointer;font-weight:600}.zip-review p{margin:8px 0}'
    + '.zip-preview-wrap{max-height:70vh;overflow:auto;border:1px solid var(--border);border-radius:12px;background:#fff;color:#111;padding:12px}.zip-preview-wrap table{border-collapse:collapse}.zip-preview-wrap img{max-width:100%}'
    + 'button:disabled{opacity:.5;cursor:not-allowed}.file-item div,.file-item strong{overflow-wrap:anywhere;word-break:break-word}.toolbar{max-width:100%;overflow-x:auto}#statusbar{overflow-wrap:anywhere}#statusbar[data-error=true]{color:#ffb1b1}:focus-visible{outline:2px solid #9cf;outline-offset:2px}@media(max-width:420px){.pane{padding:10px}.zip-review{font-size:11px}}';

  const inlineCore = coreSource.replace(/^export function createQuineCore\(/m, 'function createQuineCore(');
  if (inlineCore === coreSource || !/^function createQuineCore\(/m.test(inlineCore)) throw Error('Authored core module drift');
  const script = `${inlineCore}\nconst createZipViewerCore=createQuineCore;createZipViewerCore.source=${json(inlineCore)};\n${browserBody(workerMain, 'workerMain')}\n${browserBody(installZipViewer, 'installZipViewer')}\ninstallZipViewer({createZipViewerCore,limits:${json(limits)}});`;
  if (/<\/script/iu.test(script)) throw Error('ZIP viewer parent script raw-text delimiter');
  parse(script, { ecmaVersion: 'latest', sourceType: 'script' });
  const policy = `default-src 'none'; script-src 'sha256-${createHash('sha256').update(script).digest('base64')}'; script-src-attr 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src 'none'; connect-src 'none'; worker-src blob:; frame-src blob:; media-src data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'`;
  const meta = document.createElement('meta'); meta.httpEquiv = 'Content-Security-Policy'; meta.content = policy;
  document.head.insertBefore(meta, document.querySelector('meta[charset]').nextSibling);
  const app = document.createElement('script'); app.textContent = script; document.body.append(app);

  const output = '<!doctype html>\n' + document.documentElement.outerHTML + '\n';
  if (Buffer.byteLength(output) > 16 * 1024 * 1024) throw Error('ZIP viewer exceeds its 16 MiB output bound');
  const authored = ['zip-viewer.mjs', 'zip-viewer-runtime.mjs', 'quine-core.mjs'];
  const provenance = {
    schema: 'utility-local/1', utility: 'zip-viewer', sources: [ZIP_SOURCE], originalExecuted: false,
    selection: 'Complete supplied audit/structure/preview/export/diagnostics tool layout and CSS retained; the original best-effort main-thread ZIP decoder, adler-wrap inflate, active srcdoc previews and mutable counters are replaced by the reviewed data-only worker (shared quine-core parser) and inert runtime. Not a source-listing shell or new public app.',
    dependencies: [], dependencySourceLock: null,
    dependencyNote: 'Zero npm runtime dependencies: the bounded parser is the repository-authored quine-core module; inflate is the browser native raw-DEFLATE DecompressionStream. No original CDN equality is claimed.',
    authoredInputs: Object.fromEntries(authored.map(name => [name, hash(readFileSync(join(ROOT, 'tools/utility-restoration', name)))])),
    limits,
    outputs: { 'index.html': { bytes: Buffer.byteLength(output), sha256: hash(output) } },
    acceptance: { localReviewOnly: true, publicCatalogAdded: false, redistributionRightsVerified: false, independentSecurityAudit: false, nativeAcceptance: false, hostileArchiveContainment: false, originalCdnByteEquality: false }
  };
  document.defaultView.close();
  return new Map([['index.html', output], ['provenance.json', JSON.stringify(provenance, null, 2) + '\n']]);
}
