#!/usr/bin/env node
// Complete, app-local News Globe bundle for browser AND Android per-app origins.
// Canonical HTML remains apps/news-globe.html; never stage only the HTML again.
import { mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, lstatSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const NEWS_GLOBE_OUTPUT = path.join(ROOT, 'public/network-apps/news-globe');
export const NEWS_GLOBE_SOURCES = Object.freeze([
  'js/godseye-earth.js', 'js/godseye-network.js', 'js/news-globe-earth.js', 'js/news-globe-policy.js',
  'vendor/three.module.min.js', 'vendor/OrbitControls.js', 'vendor/THREE_LICENSE',
  'vendor/world/countries.geo.json', 'vendor/world/UNLICENSE',
  'GODSEYE.md', 'GODSEYE-SOURCE-REVIEW.md', 'GODSEYE-NEWS-SOURCE-REVIEW.md', 'GODSEYE-LICENSE.txt', 'NEWS-GLOBE.md',
  'docs/research/godseye/source-review.json', 'docs/research/godseye/runtime-checks.json', 'docs/research/godseye/link-review.json',
]);
const manifest = 'name = "News Globe · GodEye Earth"\n' +
  'description = "Local shared GodEye Earth with explicitly connected RSS snapshots. rss2json Free has a six-hour source cache and 20-feed selection cap. Approximate local text-geocoding, not sensor observations. No automatic remote imagery or geocoding."\n' +
  'source_code_url = "https://github.com/shdwelf/Html5"\n';
function collect(directory, prefix = '') {
  const files = new Map();
  for (const name of readdirSync(directory).sort()) {
    const rel = prefix + name, file = path.join(directory, name), stat = lstatSync(file);
    if (stat.isDirectory()) for (const [child, bytes] of collect(file, rel + '/')) files.set(child, bytes);
    else if (stat.isFile()) files.set(rel, readFileSync(file));
    else throw new Error('Nonregular News Globe asset: ' + file);
  }
  return files;
}
export function newsGlobeBundle() {
  const files = new Map(NEWS_GLOBE_SOURCES.map(rel => {
    const file = path.join(ROOT, rel);
    if (!lstatSync(file).isFile()) throw new Error('Nonregular News Globe source: ' + rel);
    return [rel, readFileSync(file)];
  }));
  const html = readFileSync(path.join(ROOT, 'apps/news-globe.html'), 'utf8')
    .replaceAll("from '../js/", "from './js/")
    .replaceAll('href="../NEWS-GLOBE.md"', 'href="./NEWS-GLOBE.md"');
  files.set('index.html', Buffer.from(html));
  files.set('manifest.toml', Buffer.from(manifest));
  return new Map([...files].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}
export function buildNewsGlobe({ check = false } = {}) {
  const files = newsGlobeBundle();
  if (check) {
    const actual = collect(NEWS_GLOBE_OUTPUT);
    if (JSON.stringify([...actual.keys()]) !== JSON.stringify([...files.keys()])) throw new Error('News Globe staged inventory is stale (extra/missing files).');
    for (const [rel, bytes] of files) if (!bytes.equals(actual.get(rel))) throw new Error('Stale News Globe asset: ' + rel);
  } else {
    rmSync(NEWS_GLOBE_OUTPUT, { recursive: true, force: true });
    for (const [rel, bytes] of files) {
      const file = path.join(NEWS_GLOBE_OUTPUT, rel);
      mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, bytes);
    }
  }
  return { fileCount: files.size };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`News Globe ${process.argv.includes('--check') ? 'validated' : 'staged'}: ${buildNewsGlobe({ check: process.argv.includes('--check') }).fileCount} local assets; news disconnected by default.`);
}
