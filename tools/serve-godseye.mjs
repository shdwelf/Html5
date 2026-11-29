#!/usr/bin/env node
// Focused public app server, NOT a static server for the repository/private files.
import { createServer } from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createGodseyeRelay } from './godseye-relay.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8', '.toml': 'text/plain; charset=utf-8' };
export function createGodseyeServer(options = {}) {
  const root = path.resolve(options.root || path.join(ROOT, 'public/network-apps/godseye'));
  const relay = createGodseyeRelay(options);
  const server = createServer((req, res) => {
    const notFound = () => { res.writeHead(404, { 'Content-Type': 'text/plain', 'X-Content-Type-Options': 'nosniff' }); res.end('Not found.\n'); };
    relay.handle(req, res, async () => {
      if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return; }
      try {
        const url = new URL(req.url, 'http://viewer.invalid');
        const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
        if (rel.includes('\0') || rel.split(/[\\/]/).some(part => part.startsWith('.'))) return notFound();
        const candidate = path.resolve(root, rel);
        if (!candidate.startsWith(root + path.sep)) return notFound();
        // No symlink escapes and no access to .git, env files, cache, tools or other repo content.
        const real = await fs.realpath(candidate);
        if (!real.startsWith(root + path.sep) || !(await fs.stat(real)).isFile()) return notFound();
        const content = await fs.readFile(real);
        res.writeHead(200, { 'Content-Type': MIME[path.extname(real)] || 'application/octet-stream', 'Content-Length': content.length, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
        res.end(req.method === 'HEAD' ? undefined : content);
      } catch { notFound(); }
    }).catch(() => { if (!res.headersSent && !res.destroyed) { res.writeHead(500); res.end('Viewer unavailable.'); } });
  });
  server.once('close', () => { void relay.close(); });
  return { server, close: async () => { await relay.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT || 4175);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535.');
  const app = createGodseyeServer();
  app.server.listen(port, '0.0.0.0', () => {
    console.log(`GodEye public-feed viewer listening on 0.0.0.0:${port}.`);
    console.log('No provider is contacted until CONNECT PUBLIC FEEDS. AIS is unavailable unless configured server-side.');
  });
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => { void app.close().then(() => process.exit(0)); });
}
