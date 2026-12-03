#!/usr/bin/env node
// OFFLINE local-deployment audit only. Does not fetch providers, reset holds or
// mistake a document/source URL for a working live data connection.
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { godseyeBundle, GODSEYE_OUTPUT } from '../scripts/build-godseye-network.mjs';
import { newsGlobeBundle, NEWS_GLOBE_OUTPUT } from '../scripts/build-news-globe-network.mjs';

export function checkBundleLinks(files, { name = 'bundle', actualRoot } = {}) {
  let checked = 0;
  const resolve = (from, raw) => {
    if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(raw)) return;
    const specifier = decodeURIComponent(raw.split(/[?#]/)[0]);
    if (!specifier) return;
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(from), specifier));
    assert.ok(!target.startsWith('../') && files.has(target), `${name}: broken/escaping local link ${from} -> ${raw}`);
    if (actualRoot) assert.deepEqual(readFileSync(path.join(actualRoot, target)), files.get(target), `${name}: stale/missing target ${target}`);
    checked++;
  };
  for (const [rel, bytes] of files) {
    const text = bytes.toString('utf8');
    if (/\.(?:js|mjs|html)$/.test(rel)) {
      for (const match of text.matchAll(/\b(?:import|export)\s+[^'";]*?\bfrom\s*['"]([^'"]+)['"]/g)) resolve(rel, match[1]);
      for (const match of text.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) resolve(rel, match[1]);
      for (const match of text.matchAll(/new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url/g)) resolve(rel, match[1]);
      // GodEye's relative fetchJson is resolved against document.baseURI, not
      // the JS module URL. News uses new URL(..., import.meta.url) instead.
      for (const match of text.matchAll(/\bfetchJson\(\s*['"](\.[^'"]+)['"]/g)) resolve('index.html', match[1]);
    }
    if (rel.endsWith('.html')) for (const match of text.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) {
      if (!match[1].includes('${')) resolve(rel, match[1]);
    }
    if (rel.endsWith('.md')) for (const match of text.matchAll(/\]\(([^\s)]+)(?:\s+[^)]*)?\)/g)) resolve(rel, match[1]);
    if (rel.endsWith('.css')) for (const match of text.matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)) resolve(rel, match[1]);
  }
  return { name, localTargetsChecked: checked, fileCount: files.size };
}
export function auditGodseyeNewsLinks({ staged = true } = {}) {
  return {
    type: 'offline-local-link-audit', externalRequests: 0, providerHealthEstablished: false,
    bundles: [
      checkBundleLinks(godseyeBundle(), { name: 'GodEye', actualRoot: staged ? GODSEYE_OUTPUT : undefined }),
      checkBundleLinks(newsGlobeBundle(), { name: 'News Globe', actualRoot: staged ? NEWS_GLOBE_OUTPUT : undefined }),
    ],
  };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(auditGodseyeNewsLinks(), null, 2));
  console.log('All checked local targets resolve inside their own app. No Internet/provider health test was performed.');
}
