import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'acorn';
import { JSDOM } from 'jsdom';
import { ROOT, hash } from './common.mjs';
import { installVincennes } from './vincennes-runtime.mjs';

export const VINCENNES_SOURCE = Object.freeze({ file: 'apps/vincennes-command-viewer.html', bytes: 18133, sha256: '7c5a9f3cf78c9a47c724ed87a69c6b6aebfe59f40b254244dd87b646b75d5b02' });
const json = value => JSON.stringify(value).replace(/</gu, '\\u003c').replace(/\u2028/gu, '\\u2028').replace(/\u2029/gu, '\\u2029');

export function readVincennesSource(pin = VINCENNES_SOURCE) {
  const bytes = readFileSync(join(ROOT, pin.file));
  if (bytes.length !== pin.bytes || hash(bytes) !== pin.sha256) throw Error('Vincennes immutable source mismatch: ' + pin.file);
  const document = new JSDOM(bytes.toString('utf8')).window.document;
  const scripts = [...document.scripts].filter(node => !node.src);
  if (scripts.length !== 1 || document.querySelectorAll('style').length !== 1) throw Error('Vincennes complete document structure drift');
  parse(scripts[0].textContent, { ecmaVersion: 'latest', sourceType: 'script' });
  return document;
}

/** Authored-browser-source adapter: the runtime file is authored exactly as
 * `export function <name>(…)`; the live binding keeps the same source via
 * Function.prototype.toString and is inlined as a classic script body. */
export function browserBody(fn, name) {
  const text = fn.toString();
  if (!text.startsWith('function ' + name + '(')) throw Error('Authored browser source drift: ' + name);
  return text;
}

export function createVincennesBuild() {
  const document = readVincennesSource();
  const css = document.querySelector('style');
  if (/@import|url\s*\(|<\/style/iu.test(css.textContent)) throw Error('Unexpected Vincennes stylesheet resource');
  for (const id of ['cv', 'hint', 'log', 'count', 'theater', 'scale', 'extra', 'apply', 'reset', 'toggleAscii'])
    if (!document.getElementById(id)) throw Error('Missing original Vincennes control: ' + id);
  // Retain the complete head/styles/shell/controls/plot/footer; only the original
  // active runtime is replaced by the reviewed inert renderer. No inline handlers exist.
  document.scripts[0].remove();
  if (document.querySelector('script[src],link[href],iframe,form,object,embed,base,[src]')) throw Error('Unexpected initial Vincennes resource');

  document.querySelector('title').textContent = 'Vincennes Command Viewer — local review';
  // Honest idle status on the retained hint line.
  document.getElementById('hint').textContent = 'Idle — press REPLOT to render the Graybook vector plot.';
  document.getElementById('cv').setAttribute('aria-label', 'Nimitz Graybook vector position and movement plot');
  document.getElementById('extra').setAttribute('aria-label', 'Paste extra logs: ship, time, latitude, longitude, course, speed, status');
  document.getElementById('theater').setAttribute('aria-label', 'Graybook extract selector');
  document.getElementById('scale').setAttribute('aria-label', 'Vector scale');

  // Authored clear/stop control appended to the retained actions row.
  const actions = document.querySelector('.actions');
  const stop = document.createElement('button'); stop.type = 'button'; stop.id = 'stop'; stop.className = 'ghost'; stop.textContent = 'CLEAR / STOP';
  actions.append(stop);

  // Honest review banner.
  const banner = document.createElement('aside'); banner.className = 'vincennes-review'; banner.setAttribute('role', 'note');
  banner.innerHTML = '<details><summary>Local restoration · unstarted by default · educational reconstruction · release gates OPEN</summary>'
    + '<p>All original tools remain: both verbatim Graybook extract datasets (Formosa/Leyte Vol 5 + Savo/NHHC, 12 fixes), theater/vector-scale controls, paste-your-own logs (pipe-delimited or JSON), REPLOT/RESET/ASCII-table, hover fix readout, dashed ship tracks, course/speed vectors and the canvas legend. Rendering now starts only on explicit REPLOT and stops on CLEAR/STOP and hidden tab; pasted logs are bounded and parsed as inert data only (never fetched, stored or evaluated). This is an educational reconstruction from cited extract positions, NOT a complete official track chart, navigation product or historical-authority endorsement.</p>'
    + '<p>No storage, network requests, persistence or CDN fallback. Source rights, independent security audit and public/native acceptance gates remain open.</p></details>';
  const shell = document.querySelector('.shell');
  shell.insertBefore(banner, shell.firstChild);

  css.textContent += '\n.vincennes-review{max-width:1000px;margin:0 auto 12px;background:rgba(10,20,32,0.97);color:#e0e1dd;border:1px solid #415a77;border-radius:8px;padding:8px 14px;font:12px/1.5 "Avenir Next","Segoe UI",system-ui,sans-serif;overflow-wrap:anywhere}.vincennes-review summary{cursor:pointer;font-weight:700;color:#4cc9f0}.vincennes-review p{margin:6px 0;color:#cfd6e0}'
    + 'button:focus-visible,select:focus-visible,input:focus-visible,textarea:focus-visible,canvas:focus-visible{outline:2px solid #4cc9f0;outline-offset:2px}button:disabled{opacity:.45;cursor:not-allowed}';

  const runtimeSource = readFileSync(join(ROOT, 'tools/utility-restoration/vincennes-runtime.mjs'), 'utf8');
  const body = browserBody(installVincennes, 'installVincennes');
  const script = `${body}\ninstallVincennes({source:${json(runtimeSource)}});`;
  if (/<\/script/iu.test(script)) throw Error('Vincennes parent script raw-text delimiter');
  parse(script, { ecmaVersion: 'latest', sourceType: 'script' });
  const policy = `default-src 'none'; script-src 'sha256-${createHash('sha256').update(script).digest('base64')}'; script-src-attr 'none'; style-src 'unsafe-inline'; img-src 'none'; font-src 'none'; connect-src 'none'; worker-src 'none'; frame-src 'none'; media-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`;
  const meta = document.createElement('meta'); meta.httpEquiv = 'Content-Security-Policy'; meta.content = policy;
  document.head.insertBefore(meta, document.querySelector('meta[name="theme-color"]').nextSibling);
  const app = document.createElement('script'); app.textContent = script; document.body.append(app);

  const output = '<!doctype html>\n' + document.documentElement.outerHTML + '\n';
  if (Buffer.byteLength(output) > 16 * 1024 * 1024) throw Error('Vincennes exceeds its 16 MiB output bound');
  const authored = ['vincennes.mjs', 'vincennes-runtime.mjs'];
  const provenance = {
    schema: 'utility-local/1', utility: 'vincennes-viewer', sources: [VINCENNES_SOURCE], originalExecuted: false,
    selection: 'Complete supplied Nimitz Graybook vector plot shell, both verbatim extract datasets, controls and canvas retained; the original auto-render runtime is replaced by a reviewed explicit-REPLOT/STOP renderer with bounded inert log parsing. Not an official track chart or navigation product.',
    dependencies: [], dependencySourceLock: null,
    dependencyNote: 'Zero npm runtime dependencies: 2D canvas is browser-native; the renderer/parser are repository-authored.',
    authoredInputs: Object.fromEntries(authored.map(name => [name, hash(readFileSync(join(ROOT, 'tools/utility-restoration', name)))])),
    outputs: { 'index.html': { bytes: Buffer.byteLength(output), sha256: hash(output) } },
    acceptance: { localReviewOnly: true, publicCatalogAdded: false, redistributionRightsVerified: false, independentSecurityAudit: false, nativeAcceptance: false, officialTrackChart: false, navigationProduct: false, historicalAuthorityEndorsement: false }
  };
  document.defaultView.close();
  return new Map([['index.html', output], ['provenance.json', JSON.stringify(provenance, null, 2) + '\n']]);
}
