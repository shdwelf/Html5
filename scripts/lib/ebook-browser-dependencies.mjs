/** Build-time-only copies from the exact npm lock. No CDN or native conversion process. */
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchedPdfWorker, PDFJS_IMAGE_POLICY_NOTICE } from './pdfjs-image-policy.mjs';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const PDFJS_VERSION = '5.4.624';
export function ebookBrowserDependencies() {
  const root = join(ROOT, 'node_modules/pdfjs-dist');
  if (JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version !== PDFJS_VERSION) throw new Error('Review the pinned PDF.js version before rebuilding.');
  const files = new Map();
  for (const [source, dest] of [['legacy/build/pdf.min.mjs', 'pdf.min.mjs'], ['LICENSE', 'LICENSE']]) files.set('pdfjs/' + dest, readFileSync(join(root, source)));
  files.set('pdfjs/pdf.worker.min.mjs', patchedPdfWorker(readFileSync(join(root, 'legacy/build/pdf.worker.mjs'))));
  files.set('pdfjs/LOCAL_CHANGES.md', Buffer.from(PDFJS_IMAGE_POLICY_NOTICE));
  for (const dir of ['cmaps', 'standard_fonts', 'wasm']) for (const file of readdirSync(join(root, dir)).sort()) {
    // These directories in the locked package contain only flat runtime data + licenses.
    if (!/^[a-zA-Z0-9_.-]+$/u.test(file)) throw new Error('Unreviewed PDF.js data filename.');
    files.set('pdfjs/' + dir + '/' + file, readFileSync(join(root, dir, file)));
  }
  return files;
}
export function prepareEbookBrowserDependencies({ check = false, outDirectory = join(ROOT, 'public/apps/djvu-reader/ebook') } = {}) {
  const out = outDirectory, files = ebookBrowserDependencies();
  const walk = (dir, prefix) => existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(dir, entry.name), prefix + entry.name + '/') : [prefix + entry.name]) : [];
  const actual = walk(join(out, 'pdfjs'), 'pdfjs/').sort();
  const exactSet = JSON.stringify(actual) === JSON.stringify([...files.keys()].sort());
  const stale = [...files].find(([name, bytes]) => !existsSync(join(out, name)) || !readFileSync(join(out, name)).equals(bytes));
  if (check && (!exactSet || stale)) throw new Error('Missing/stale/extra local PDF.js dependency: ' + (stale?.[0] ?? 'file set'));
  // A current tree is a no-op, including mtimes. Several package builders and
  // parallel tests stage the reader; they must not delete each other's input.
  if (!check && (!exactSet || stale)) {
    rmSync(join(out, 'pdfjs'), { recursive: true, force: true });
    for (const [name, bytes] of files) {
      const path = join(out, name); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, bytes);
    }
  }
  return { files: files.size, bytes: [...files.values()].reduce((n, bytes) => n + bytes.length, 0) };
}
