import { createHash } from 'node:crypto';
import { constants, existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const hash = data => createHash('sha256').update(data).digest('hex');
export function once(text, before, after) {
  if (text.split(before).length !== 2) throw Error('Reviewed utility patch drift: ' + before.slice(0, 80));
  return text.replace(before, () => after);
}
export function loadSnapshot(pin) {
  const bytes = readFileSync(join(ROOT, pin.file));
  if (bytes.length !== pin.bytes || hash(bytes) !== pin.sha256) throw Error('Utility source length/SHA-256 mismatch: ' + pin.file);
  const html = bytes.toString('utf8');
  const modules = [...html.matchAll(/<script type="module" crossorigin="">([\s\S]*?)<\/script>/gu)];
  const styles = [...html.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/gu)];
  if (modules.length !== 1 || styles.length !== 1) throw Error('Expected exactly one complete module and stylesheet');
  const js = modules[0][1], ast = parse(js, { ecmaVersion: 'latest', sourceType: 'module' });
  const bindings = new Map();
  for (const statement of ast.body) {
    if (statement.type === 'VariableDeclaration') for (const declaration of statement.declarations) {
      if (declaration.id.type === 'Identifier' && declaration.init) bindings.set(declaration.id.name, { node: declaration.init, code: js.slice(declaration.init.start, declaration.init.end) });
    }
    if (['FunctionDeclaration', 'ClassDeclaration'].includes(statement.type)) bindings.set(statement.id.name, { node: statement, code: js.slice(statement.start, statement.end) });
  }
  return { html, js, css: styles[0][1], ast, bindings };
}
export function patchBindings(snapshot, patches) {
  const ranges = [...patches].map(([name, code]) => {
    const binding = snapshot.bindings.get(name); if (!binding) throw Error('Missing reviewed utility binding: ' + name);
    return { ...binding.node, code };
  }).sort((a, b) => b.start - a.start);
  let last = snapshot.js.length, js = snapshot.js;
  for (const range of ranges) {
    if (range.end > last) throw Error('Overlapping utility patches');
    js = js.slice(0, range.start) + range.code + js.slice(range.end); last = range.start;
  }
  // Remove the now-unused Vite modulepreload fetch polyfill, not React or tools.
  const first = snapshot.ast.body[0];
  if (first.type !== 'ExpressionStatement' || !snapshot.js.slice(first.start, first.end).includes('modulepreload')) throw Error('Modulepreload prelude drift');
  return js.slice(0, first.start) + js.slice(first.end);
}
export function standalone({ title, script, css, banner }) {
  parse(script, { ecmaVersion: 'latest', sourceType: 'module' });
  if (/<\/script/iu.test(script) || /<\/style/iu.test(css) || /@import|url\(\s*["']?(?:https?:|\/\/)/iu.test(css)) throw Error('Unsafe utility raw-text delimiter or remote stylesheet');
  const codeHash = createHash('sha256').update(script).digest('base64');
  const policy = `default-src 'none'; script-src 'sha256-${codeHash}'; style-src 'unsafe-inline'; img-src data: blob:; font-src 'none'; connect-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; media-src blob: data:; base-uri 'none'; form-action 'none'`;
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${css}\nhtml,body{font-family:system-ui,sans-serif!important;max-width:100%}.review-banner{position:relative;z-index:10000;background:#102b36;color:#e5f6ff;border-bottom:1px solid #76b8ce;padding:12px;font:13px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}.review-banner summary{cursor:pointer;font-weight:bold}.review-toolbar{display:flex;gap:8px;flex-wrap:wrap;padding:12px;border:1px solid #5a7688;border-radius:8px}.review-toolbar button,.review-toolbar label{background:#223b50;color:white;padding:8px;border-radius:6px;cursor:pointer}.review-toolbar input{max-width:100%}</style></head><body><aside class="review-banner" role="note"><details open><summary>Local restored snapshot — review limits</summary>${banner}</details></aside><div id="root"></div><script type="module">${script}</script></body></html>\n`;
}
/** Only fixed, ignored directories. Never write a catalog, APK, disk or upload. */
export function writeLocal(slug, files, { check = false } = {}) {
  if (!['gcwizard', 'cipher-suite', 'dice-ball', 'quine-viewer', 'acme-suite', 'zip-viewer', 'kryptos-vrml', 'vincennes-viewer'].includes(slug)) throw Error('Unknown reviewed utility');
  let directory = ROOT;
  for (const part of ['.cache', 'utility-restoration', slug]) {
    directory = join(directory, part);
    try { const stat = lstatSync(directory); if (stat.isSymbolicLink() || !stat.isDirectory()) throw Error('Unsafe utility output directory'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; if (check) throw Error('Missing utility output'); mkdirSync(directory, { mode: 0o700 }); }
  }
  for (const [name, value] of files) {
    if (!['index.html', 'provenance.json'].includes(name)) throw Error('Unexpected utility output name');
    const path = join(directory, name);
    try { const stat = lstatSync(path); if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink !== 1) throw Error('Unsafe utility output file'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (check) { if (!existsSync(path) || readFileSync(path, 'utf8') !== value) throw Error('Stale utility output: ' + name); }
    else writeFileSync(path, value, { mode: 0o600, flag: constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW });
  }
  return { directory, files: files.size, publicCatalogAdded: false };
}
