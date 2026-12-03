#!/usr/bin/env node
/** Read-only public app preview; no repo/private files, directory listings or backend proxy. */
import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, join, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = resolve(fileURLToPath(new URL('../public/', import.meta.url)));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.wrl': 'model/vrml', '.md': 'text/plain; charset=utf-8', '.toml': 'text/plain; charset=utf-8', '.xdc': 'application/zip' };
export function createAppLibraryServer(root = ROOT, { home = '/apps/index.html' } = {}) {
  if (!/^\/(?!\/)[A-Za-z0-9/_.-]+$/.test(home)) throw new Error('Invalid local home path.');
  const base = resolve(root);
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }).end('Read-only preview.'); return; }
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://preview.invalid').pathname);
      if (path.includes('\0') || path.includes('\\') || path.split('/').some((part) => part.startsWith('.'))) throw new Error('Private path');
      if (path === '/') { res.writeHead(302, { Location: home }).end(); return; }
      let target = resolve(base, '.' + path); if (!target.startsWith(base + sep)) throw new Error('Outside public root');
      if ((await stat(target)).isDirectory()) target = join(target, 'index.html');
      target = await realpath(target); if (!target.startsWith(base + sep)) throw new Error('Symlink escape');
      if (!(await stat(target)).isFile()) throw new Error('Not a file');
      res.setHeader('Content-Type', types[extname(target).toLowerCase()] ?? 'application/octet-stream');
      const content = await readFile(target); res.setHeader('Content-Length', content.length); res.writeHead(200); res.end(req.method === 'HEAD' ? undefined : content);
    } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found in the reviewed public app library.'); }
  });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4230);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
  createAppLibraryServer().listen(port, '0.0.0.0', () => console.log(`Reviewed app library on 0.0.0.0:${port} (no private files or proxy).`));
}
