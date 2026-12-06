import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { parse } from 'acorn';
import { buildSync } from 'esbuild';
import { JSDOM } from 'jsdom';
import { ROOT, hash } from './common.mjs';
import { createQuineCore } from './quine-core.mjs';
import { createQuinePreviewRunner, bootQuineProduct, makeQuineProduct } from './quine-preview.mjs';
import { installQuineViewer } from './quine-runtime.mjs';

export const QUINE_SOURCE = Object.freeze({ file: 'apps/quine_viewer (1).html', bytes: 58077, sha256: '8f28725c34a5aae0caf91f4e6b7d3eab8c0ac17bcbf81f624f93adeb7b804785' });
const LOCK = 'tools/utility-restoration/quine-dependencies.lock.json';
const shaBase64 = text => createHash('sha256').update(text).digest('base64');
const json = value => JSON.stringify(value).replace(/</gu, '\\u003c').replace(/\u2028/gu, '\\u2028').replace(/\u2029/gu, '\\u2029');
const escape = text => text.replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const BUILD_OPTIONS = Object.freeze({ bundle: true, write: false, platform: 'browser', format: 'iife', target: 'es2022', charset: 'ascii', minify: true, legalComments: 'inline', sourcemap: false, metafile: true, logLevel: 'silent', define: { 'process.env.NODE_ENV': '"production"' } });
/** Bundles ONLY these authored entries and locked npm sources, never an imported
 * project. There is no Vite/npm/config/plugin execution path for uploaded data. */
export function bundleQuineTools() {
  const worker = buildSync({ ...BUILD_OPTIONS, entryPoints: ['tools/utility-restoration/quine-worker.mjs'], absWorkingDir: ROOT });
  const libraries = buildSync({ ...BUILD_OPTIONS, absWorkingDir: ROOT, globalName: '__QUINE_KIT', stdin: { resolveDir: ROOT, sourcefile: 'quine-pinned-runtime.mjs', contents: `
import React from 'react';
import ReactDOM from 'react-dom';
import Client from 'react-dom/client';
import JSX from 'react/jsx-runtime';
import JSXDev from 'react/jsx-dev-runtime';
import clsx from 'clsx';
import * as merge from 'tailwind-merge';
export default {'react':React,'react-dom':ReactDOM,'react-dom/client':Client,'react/jsx-runtime':JSX,'react/jsx-dev-runtime':JSXDev,'clsx':{__esModule:true,default:clsx,clsx},'tailwind-merge':{...merge,__esModule:true}};` } });
  const lucide = buildSync({ ...BUILD_OPTIONS, absWorkingDir: ROOT, globalName: '__QUINE_LUCIDE', stdin: { resolveDir: ROOT, sourcefile: 'quine-pinned-icons.mjs', contents: `import * as icons from 'lucide-react';export default {...icons,__esModule:true};` },
    plugins: undefined,
    // Share the exact same React instance, not a second copy inside the icon kit.
    alias: { react: './tools/utility-restoration/quine-react-shim.mjs' } });
  const tailwindFile = 'node_modules/@tailwindcss/browser/dist/index.global.js', tailwind = readFileSync(join(ROOT, tailwindFile), 'utf8');
  const inputs = [...new Set([...Object.keys(worker.metafile.inputs), ...Object.keys(libraries.metafile.inputs), ...Object.keys(lucide.metafile.inputs), tailwindFile])].filter(p => p.startsWith('node_modules/')).sort();
  const kit = { libraries: libraries.outputFiles[0].text + '\nvar QUINE_LIBRARIES=__QUINE_KIT.default;\n',
    lucide: lucide.outputFiles[0].text + '\nQUINE_LIBRARIES["lucide-react"]=__QUINE_LUCIDE.default;\n', tailwind,
    limitBytes: 16 * 1024 * 1024, previewMs: 15000 };
  return { workerCode: worker.outputFiles[0].text, kit, inputs };
}
function packageRoot(file) {
  let dir = dirname(join(ROOT, file));
  while (dir.startsWith(join(ROOT, 'node_modules'))) {
    try { const p = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')); if (p.name && p.version) return relative(ROOT, dir); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    dir = dirname(dir);
  }
  throw Error('Unknown dependency package root: ' + file);
}
/** Explicit review helper, NOT called by ordinary build/check. A lock change
 * requires deliberate source/license review; npm metadata is not an audit. */
export function inspectQuineDependencies(bundles = bundleQuineTools()) {
  const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8')), packages = [];
  const roots = [...new Set([...bundles.inputs.map(packageRoot), 'node_modules/esbuild'])].sort();
  const files = new Set(bundles.inputs);
  for (const root of roots) {
    const metadata = JSON.parse(readFileSync(join(ROOT, root, 'package.json'), 'utf8')), entry = lock.packages[root];
    if (!entry?.integrity || !['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause'].includes(metadata.license)) throw Error('Dependency integrity/license requires review: ' + root);
    const licenses = readdirSync(join(ROOT, root)).filter(p => /^(?:licen[cs]e|copying)(?:[. -].*)?$/iu.test(p));
    if (!licenses.length) throw Error('Missing full dependency notice: ' + root);
    for (const p of ['package.json', ...licenses]) files.add(root + '/' + p);
    packages.push({ root, name: metadata.name, version: metadata.version, license: metadata.license, integrity: entry.integrity, licenses: licenses.map(p => root + '/' + p) });
  }
  return { schema: 'quine-dependency-lock/1', scope: 'Exact npm bytes used in the data-only worker, isolated project kits and deterministic esbuild. No original CDN equality, application-rights or independent security approval.', packages,
    files: [...files].sort().map(path => { const data = readFileSync(join(ROOT, path)); return { path, bytes: data.length, sha256: hash(data) }; }) };
}
export function verifyQuineDependencies(bundles, expected = JSON.parse(readFileSync(join(ROOT, LOCK), 'utf8'))) {
  const actual = inspectQuineDependencies(bundles);
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw Error('Quine exact dependency source/license lock mismatch; run npm ci, never a CDN fallback');
  const notices = expected.packages.map(p => p.name + ' ' + p.version + ' · ' + p.license + '\n' + p.licenses.map(path => readFileSync(join(ROOT, path), 'utf8')).join('\n')).join('\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n');
  return { lock: expected, notices };
}
export function quineProductTemplate(notices) {
  const runnerCode = 'const createQuinePreviewRunner=' + createQuinePreviewRunner.toString() + ';';
  const productCode = '(' + bootQuineProduct.toString() + ')();', code = runnerCode + '\n' + productCode;
  if (/<\/script/iu.test(code)) throw Error('Product runner raw-text delimiter');
  parse(code, { ecmaVersion: 'latest', sourceType: 'script' });
  return { runnerCode, productCode, productHash: shaBase64(code), notices };
}
export function createQuineBuild() {
  const original = readFileSync(join(ROOT, QUINE_SOURCE.file));
  if (original.length !== QUINE_SOURCE.bytes || hash(original) !== QUINE_SOURCE.sha256) throw Error('Quine immutable source mismatch');
  const dom = new JSDOM(original.toString('utf8')), document = dom.window.document;
  const sourceScripts = [...document.scripts]; if (sourceScripts.length !== 1 || sourceScripts[0].src) throw Error('Quine complete source/script drift');
  parse(sourceScripts[0].textContent, { ecmaVersion: 'latest', sourceType: 'script' });
  const css = document.querySelectorAll('style'); if (css.length !== 1 || /@import|url\s*\(|<\/style/iu.test(css[0].textContent)) throw Error('Unexpected Quine stylesheet resource');
  for (const n of document.querySelectorAll('*')) for (const a of n.attributes) if (/^on/iu.test(a.name)) throw Error('Unexpected original Quine active handler');
  for (const id of ['fileInput', 'fileList', 'viewer', 'statusbar', 'zipSummary', 'selectedPath', 'searchBox', 'sidebar', 'menuBtn', 'overlay', 'dropzone', 'showCompilerBtn', 'showDiagnosticsBtn', 'showStructureBtn', 'showExportBtn', 'showAuditBtn', 'showQuineBtn']) if (!document.getElementById(id)) throw Error('Missing original Quine tool: ' + id);
  sourceScripts[0].remove();
  if (document.querySelector('link,iframe,form,object,embed,base,[src]')) throw Error('Unexpected initial Quine resource');
  const bundles = bundleQuineTools(), { lock, notices } = verifyQuineDependencies(bundles), productTemplate = quineProductTemplate(notices), limits = createQuineCore().limits;
  const script = `const pristineHtml='<!doctype html>\\n'+document.documentElement.outerHTML+'\\n';\nconst createQuinePreviewRunner=${createQuinePreviewRunner.toString()};\nconst makeQuineProduct=${makeQuineProduct.toString()};\nconst installQuineViewer=${installQuineViewer.toString()};\ninstallQuineViewer({workerCode:${json(bundles.workerCode)},kit:${json(bundles.kit)},productTemplate:${json(productTemplate)},createPreview:createQuinePreviewRunner,makeProduct:makeQuineProduct,pristine:pristineHtml,limits:${json(limits)}});`;
  if (/<\/script/iu.test(script)) throw Error('Quine parent script raw-text delimiter');
  parse(script, { ecmaVersion: 'latest', sourceType: 'module' });
  document.querySelector('title').textContent = 'HTML5 Quine Viewer — local review';
  document.querySelector('footer').textContent = 'Local-only review · source rights / independent security / public packaging / native acceptance OPEN';
  document.getElementById('viewer').textContent = 'Starting pinned local tools. No project is loaded or executed.';
  document.getElementById('statusbar').textContent = 'Unstarted · projects stay inert until explicit actions';
  const input = document.getElementById('fileInput'); input.accept = '.zip,.html,.htm,.jsx,.tsx,.ts,.js,.mjs,.css,.json,.svg,.png,.jpg,.jpeg,.gif,.webp,.woff,.woff2,.txt'; input.setAttribute('aria-label', 'Open authorized local project files');
  document.getElementById('searchBox').setAttribute('aria-label', 'Filter loaded file paths'); document.getElementById('searchBox').maxLength = 240;
  document.getElementById('menuBtn').setAttribute('aria-expanded', 'false');
  const toolbar = document.querySelector('.toolbar');
  for (const [id, text] of [['quine-stop', 'Stop / Cancel'], ['quine-clear', 'Clear session']]) { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; toolbar.append(b); }
  const banner = document.createElement('aside'); banner.className = 'quine-review'; banner.setAttribute('role', 'note');
  banner.innerHTML = `<details><summary>Local restoration · unstarted by default · trusted projects only · release gates OPEN</summary><p>All original tools remain: browser/structure, static diagnostics and compatibility audit, local module compiler, asset/HTML inliner, real offline exports and pristine self-download. ZIP paths/sizes/CRC are validated; imported code is data in an 8-second worker. Only a separate consented opaque-origin iframe runs a project, without same-origin/forms/popups/top-navigation permissions. CSP and a best-effort 15-second timer are mitigations, NOT hostile-code CPU/memory/network containment, a browser-vulnerability defense or independent security approval.</p><p>No npm scripts/config/plugins, source startup network, persistence, automatic preview or CDN fallback. Browser Babel/CommonJS lowering is not full Vite/SSR/typechecking. Downloaded projects are explicit plaintext. Original source rights/public/native/device gates remain open; dependency licenses do not license the entire supplied app.</p><details><summary>Pinned local dependency notices</summary><pre>${escape(notices)}</pre></details></details>`;
  document.body.prepend(banner);
  css[0].textContent += '\n.quine-review{flex:0 0 auto;max-height:35vh;overflow:auto;padding:8px 12px;background:#132b3e;border-bottom:1px solid #7397bb;font-size:12px;overflow-wrap:anywhere}.quine-review summary{cursor:pointer;font-weight:600}.quine-review p{margin:8px 0}.quine-review pre{max-height:25vh}.quine-select{display:flex;flex-direction:column;gap:5px;margin:10px 0;min-width:0}.quine-select select,.quine-select input{width:100%;min-width:0;max-width:100%;cursor:auto}.quine-check{display:flex;align-items:flex-start;gap:6px;margin:12px 0;line-height:1.5}.quine-check input{flex-shrink:0;margin-top:4px}.step,.card,.pane,td{min-width:0;overflow-wrap:anywhere}.file-item div,.file-item strong{overflow-wrap:anywhere;word-break:break-word}.toolbar{max-width:100%;overflow-x:auto}.tagrow button{max-width:100%;white-space:normal}button:disabled{opacity:.5;cursor:not-allowed}.quine-image{max-width:100%;max-height:60vh;object-fit:contain}#statusbar{overflow-wrap:anywhere}#statusbar[data-error=true]{color:#ffb1b1}:focus-visible{outline:2px solid #9cf;outline-offset:2px}#compilerCss{min-height:70px}@media(max-width:420px){.pane{padding:10px}.quine-review{font-size:11px}.step{padding:8px}}';
  const policy = `default-src 'none'; script-src 'sha256-${shaBase64(script)}' 'sha256-${productTemplate.productHash}' blob: data:; script-src-attr 'none'; worker-src blob:; frame-src blob:; connect-src 'none'; style-src 'unsafe-inline' blob: data:; img-src data: blob:; font-src data: blob:; media-src data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'`;
  const meta = document.createElement('meta'); meta.httpEquiv = 'Content-Security-Policy'; meta.content = policy; document.head.insertBefore(meta, document.querySelector('meta[charset]').nextSibling);
  const app = document.createElement('script'); app.type = 'module'; app.textContent = script; document.body.append(app);
  const output = '<!doctype html>\n' + document.documentElement.outerHTML + '\n'; if (Buffer.byteLength(output) > 16 * 1024 * 1024) throw Error('Quine viewer exceeds its 16 MiB self-export bound');
  const authored = ['quine.mjs', 'quine-core.mjs', 'quine-worker.mjs', 'quine-runtime.mjs', 'quine-preview.mjs', 'quine-react-shim.mjs', 'quine-dependencies.lock.json'];
  const provenance = { schema: 'utility-local/1', utility: 'quine-viewer', sources: [QUINE_SOURCE], originalExecuted: false,
    selection: 'Complete supplied viewer/compiler/audit/export tool layout and CSS retained; unsafe ZIP, regex compiler, automatic previews, CDN and runtime-DOM quine routes replaced by reviewed data-only/local adapters. Not a source-listing shell.',
    dependencies: lock.packages, dependencySourceLock: { file: LOCK, sha256: hash(readFileSync(join(ROOT, LOCK))) },
    authoredInputs: Object.fromEntries(authored.map(name => [name, hash(readFileSync(join(ROOT, 'tools/utility-restoration', name)))])),
    limits, bundles: { worker: { bytes: Buffer.byteLength(bundles.workerCode), sha256: hash(bundles.workerCode) }, ...Object.fromEntries(['libraries', 'lucide', 'tailwind'].map(name => [name, { bytes: Buffer.byteLength(bundles.kit[name]), sha256: hash(bundles.kit[name]) }])) },
    outputs: { 'index.html': { bytes: Buffer.byteLength(output), sha256: hash(output) } },
    acceptance: { localReviewOnly: true, publicCatalogAdded: false, redistributionRightsVerified: false, independentSecurityAudit: false, nativeAcceptance: false, fullViteBuild: false, hostileCodeContainment: false, originalCdnByteEquality: false } };
  dom.window.close();
  return new Map([['index.html', output], ['provenance.json', JSON.stringify(provenance, null, 2) + '\n']]);
}
