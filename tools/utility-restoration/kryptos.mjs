import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'acorn';
import { JSDOM } from 'jsdom';
import { ROOT, hash } from './common.mjs';
import { installKryptos } from './kryptos-runtime.mjs';

export const KRYPTOS_SOURCE = Object.freeze({ file: 'apps/kryptos_vrml.html', bytes: 64441, sha256: 'f2b0b06689000a94b0588b80127712aca34f205bf44275008c1b01036dff9e6e' });
const json = value => JSON.stringify(value).replace(/</gu, '\\u003c').replace(/\u2028/gu, '\\u2028').replace(/\u2029/gu, '\\u2029');

export function readKryptosSource(pin = KRYPTOS_SOURCE) {
  const bytes = readFileSync(join(ROOT, pin.file));
  if (bytes.length !== pin.bytes || hash(bytes) !== pin.sha256) throw Error('Kryptos immutable source mismatch: ' + pin.file);
  const document = new JSDOM(bytes.toString('utf8')).window.document;
  const scripts = [...document.scripts].filter(node => !node.src);
  if (scripts.length !== 1 || document.querySelectorAll('style').length !== 1) throw Error('Kryptos complete document structure drift');
  // Structural pin only: the ORIGINAL inline runtime contains a latent syntax
  // error (an unescaped apostrophe in the single-quoted "Ge'ez" string), so the
  // original never boots and its full source cannot be acorn-parsed. The original
  // runtime is never executed or re-emitted; the reviewed runtime + retained data
  // (with the minimal apostrophe escape repair) replaces it entirely.
  return document;
}

export function createKryptosBuild() {
  const document = readKryptosSource();
  const css = document.querySelector('style');
  if (/@import|url\s*\(|<\/style/iu.test(css.textContent)) throw Error('Unexpected Kryptos stylesheet resource');
  // Pin the complete retained structure.
  for (const id of ['loading-screen', 'loader-fill', 'loading-status', 'app', 'canvas-wrap', 'main-canvas', 'overlay-canvas', 'hud', 'hud-sub', 'btn-info', 'btn-cipher', 'btn-k4', 'btn-research', 'btn-auto', 'minimap', 'minimap-canvas', 'vr-btn', 'coords-display', 'info-panel', 'panel-title', 'panel-loc', 'sculpt-tabs', 'p-desc', 'p-cipher-info', 'p-plain', 'p-cipher', 'p-k4', 'p-k4-info', 'p-k4-2025', 'p-clues', 'sec-ciphertext', 'sec-k4', 'sec-elonka', 'sim-type', 'sim-v-opts', 'sim-kw', 'sim-alph', 'sim-in', 'sim-out', 'vignette', 'scanlines'])
    if (!document.getElementById(id)) throw Error('Missing original Kryptos control: ' + id);
  // Retain the complete head/styles/layout/HUD/panel; only the original active
  // runtime is replaced by the reviewed WebGL/2D renderer + inert simulator.
  document.scripts[0].remove();
  if (document.querySelector('script[src],link[href],iframe,form,object,embed,base,[src]')) throw Error('Unexpected initial Kryptos resource');

  document.querySelector('title').textContent = 'Kryptos — local review';
  // Neutralize the single external research link into an inert reference (no navigation).
  for (const anchor of document.querySelectorAll('a[href^="http"]')) {
    anchor.removeAttribute('href');
    anchor.setAttribute('data-external-ref', 'elonka.com/kryptos (reference only; no navigation)');
    anchor.removeAttribute('target');
  }
  // Strip all inline event handlers; the reviewed runtime wires exact listeners.
  for (const node of document.querySelectorAll('*')) for (const attribute of [...node.attributes]) if (/^on/iu.test(attribute.name)) node.removeAttribute(attribute.name);

  // ARIA + honest idle status.
  document.getElementById('loading-status').textContent = 'Idle — choose START RENDER to begin the local review scene.';
  document.getElementById('btn-info').setAttribute('aria-expanded', 'true');
  document.getElementById('btn-auto').setAttribute('aria-pressed', 'true');
  document.getElementById('sim-in').setAttribute('aria-label', 'Cipher simulator input');
  document.getElementById('sim-kw').setAttribute('aria-label', 'Vigenere keyword');
  document.getElementById('sim-alph').setAttribute('aria-label', 'Kryptos custom alphabet');
  document.getElementById('main-canvas').setAttribute('aria-label', 'Kryptos 3D sculpture scene (WebGL or 2D fallback)');

  // Authored start/stop render controls appended to the retained HUD.
  const hudRight = document.querySelector('.hud-right');
  const start = document.createElement('button'); start.type = 'button'; start.className = 'hud-btn'; start.id = 'btn-start'; start.textContent = 'START RENDER';
  const stop = document.createElement('button'); stop.type = 'button'; stop.className = 'hud-btn'; stop.id = 'btn-stop'; stop.textContent = 'STOP / CLEAR';
  hudRight.prepend(start); hudRight.append(stop);

  // Honest review banner.
  const banner = document.createElement('aside'); banner.className = 'kryptos-review'; banner.setAttribute('role', 'note');
  banner.innerHTML = '<details><summary>Local restoration · unstarted by default · informational only · release gates OPEN</summary>'
    + '<p>All original tools remain: 11-sculpture database with full descriptions/plaintext/ciphertext/clues, WebGL curved-screen scene with camera/auto-rotate, 2D overlay (labels, floating ciphertext, particles), minimap, HUD tabs/navigation, and the cipher simulator (Vigenere, Caesar, transposition, Playfair notes). The runtime is rebuilt reviewed: render starts only on explicit START, stops on STOP/CLEAR, hidden tab and context loss, with an automatic 2D-canvas fallback when WebGL is unavailable. Inline handlers, the blocking alert and the external research link are neutralized.</p>'
    + '<p>No storage, network requests, CDN fallback or persistence. This is a curated reference scene, NOT a CIA/NSA-affiliated application, a cryptographic authority, a WebXR guarantee, or confirmation of any K4/K5 plaintext; reported research is informational only. Source rights, independent security audit and public/native acceptance gates remain open.</p></details>';
  document.body.prepend(banner);

  css.textContent += '\n.kryptos-review{position:fixed;left:0;right:0;bottom:0;z-index:10001;max-height:32vh;overflow:auto;background:rgba(5,8,16,0.97);color:#e0d8c0;border-top:1px solid rgba(201,168,76,0.3);padding:8px 14px;font:12px/1.5 Courier New,monospace;overflow-wrap:anywhere}.kryptos-review summary{cursor:pointer;font-weight:600;color:#c9a84c}.kryptos-review p{margin:6px 0}'
    + 'button:focus-visible,a:focus-visible,[tabindex]:focus-visible{outline:2px solid #c9a84c;outline-offset:2px}button:disabled{opacity:.45;cursor:not-allowed}'
    + '.hud-btn{k-touch-action:manipulation}#sim-out{white-space:pre-wrap;overflow-wrap:anywhere}@media(max-width:420px){.kryptos-review{font-size:11px}}';

  const runtimeSource = readFileSync(join(ROOT, 'tools/utility-restoration/kryptos-runtime.mjs'), 'utf8');
  const dataSource = readFileSync(join(ROOT, 'tools/utility-restoration/kryptos-data.mjs'), 'utf8');
  // Inline the retained database as a classic const binding (strip module export).
  const inlineData = dataSource.replace(/^export const SCULPTURES =/m, 'const SCULPTURES =');
  if (inlineData === dataSource || !/^const SCULPTURES =/m.test(inlineData)) throw Error('Kryptos data module drift');
  const body = browserBody(installKryptos, 'installKryptos');
  const script = `${inlineData}\n${body}\ninstallKryptos({source:${json(runtimeSource)}});`;
  if (/<\/script/iu.test(script)) throw Error('Kryptos parent script raw-text delimiter');
  parse(script, { ecmaVersion: 'latest', sourceType: 'script' });
  const policy = `default-src 'none'; script-src 'sha256-${createHash('sha256').update(script).digest('base64')}'; script-src-attr 'none'; style-src 'unsafe-inline'; img-src 'none'; font-src 'none'; connect-src 'none'; worker-src 'none'; frame-src 'none'; media-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`;
  const meta = document.createElement('meta'); meta.httpEquiv = 'Content-Security-Policy'; meta.content = policy;
  document.head.insertBefore(meta, document.querySelector('meta[charset]').nextSibling);
  const app = document.createElement('script'); app.textContent = script; document.body.append(app);

  const output = '<!doctype html>\n' + document.documentElement.outerHTML + '\n';
  if (Buffer.byteLength(output) > 16 * 1024 * 1024) throw Error('Kryptos exceeds its 16 MiB output bound');
  const authored = ['kryptos.mjs', 'kryptos-runtime.mjs', 'kryptos-data.mjs'];
  const provenance = {
    schema: 'utility-local/1', utility: 'kryptos-vrml', sources: [KRYPTOS_SOURCE], originalExecuted: false,
    selection: 'Complete supplied 11-sculpture reference scene, full panel content, cipher simulator, WebGL shaders/geometry, 2D overlay and CSS retained; the original auto-start runtime, inline handlers, blocking alert and external link are replaced by a reviewed explicit-start/stop renderer with a 2D fallback and inert simulator. Not a CIA/NSA-affiliated app or cryptographic authority.',
    dependencies: [], dependencySourceLock: null,
    dependencyNote: 'Zero npm runtime dependencies: raw WebGL and 2D canvas are browser-native; the renderer/simulator are repository-authored.',
    authoredInputs: Object.fromEntries(authored.map(name => [name, hash(readFileSync(join(ROOT, 'tools/utility-restoration', name)))])),
    outputs: { 'index.html': { bytes: Buffer.byteLength(output), sha256: hash(output) } },
    acceptance: { localReviewOnly: true, publicCatalogAdded: false, redistributionRightsVerified: false, independentSecurityAudit: false, nativeAcceptance: false, cryptographicAuthority: false, webxrGuarantee: false, k4k5PlaintextConfirmed: false }
  };
  document.defaultView.close();
  return new Map([['index.html', output], ['provenance.json', JSON.stringify(provenance, null, 2) + '\n']]);
}

/** Authored-browser-source adapter: the runtime file is authored exactly as
 * `export function <name>(…)`; the live binding keeps the same source via
 * Function.prototype.toString and is inlined as a classic script body. */
export function browserBody(fn, name) {
  const text = fn.toString();
  if (!text.startsWith('function ' + name + '(')) throw Error('Authored browser source drift: ' + name);
  return text;
}
