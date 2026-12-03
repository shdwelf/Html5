#!/usr/bin/env node
// Preview only the complete public News Globe bundle, not the repository or a proxy.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAppLibraryServer } from './serve-reviewed-apps.mjs';
const root = fileURLToPath(new URL('../public/network-apps/news-globe/', import.meta.url));
export function createNewsGlobeServer() { return createAppLibraryServer(root, { home: '/index.html' }); }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4176);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be 1–65535.');
  createNewsGlobeServer().listen(port, '0.0.0.0', () => console.log(`News Globe · GodEye Earth on 0.0.0.0:${port}. News disconnected by default; no server feed proxy.`));
}
