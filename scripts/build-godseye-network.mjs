#!/usr/bin/env node
// One reviewed file inventory for the browser network app AND standalone XDC.
// The backend/key/cache is deliberately NOT included in this public bundle.
import { mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, lstatSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from '../vendor/fflate/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GODSEYE_OUTPUT = path.join(ROOT, 'public/network-apps/godseye');
export const GODSEYE_SOURCES = Object.freeze([
  'webxdc.js', 'GODSEYE.md', 'GODSEYE-SOURCE-REVIEW.md', 'GODSEYE-NEWS-SOURCE-REVIEW.md', 'GODSEYE-LICENSE.txt', 'NEWS-GLOBE.md',
  'docs/research/godseye/source-review.json', 'docs/research/godseye/runtime-checks.json', 'docs/research/godseye/link-review.json',
  'css/godseye.css', 'css/godseye-network.css',
  'js/godseye.js', 'js/godseye-earth.js', 'js/godseye-entry.js', 'js/godseye-network.js', 'js/godseye-feeds.js',
  'vendor/three.module.min.js', 'vendor/OrbitControls.js', 'vendor/THREE_LICENSE',
  'vendor/satellite-v6', 'vendor/world/countries.geo.json', 'vendor/world/UNLICENSE',
  'img/godseye-icon.png',
]);
const MANIFEST = 'name = "God’s Eye View · Public Feeds"\n' +
  'description = "Local vector globe with opt-in CelesTrak GP/SGP4, adsb.lol and USGS. Live AIS needs a server-held key; no simulated contacts. Relay requires a separately running backend. Not a safety system."\n' +
  'source_code_url = "https://github.com/shdwelf/Html5"\n';
const MTIME = new Date('2026-11-17T00:00:00Z');

function collect(directory, prefix = '') {
  const result = new Map();
  for (const name of readdirSync(directory).sort()) {
    const rel = prefix + name, file = path.join(directory, name), stat = lstatSync(file);
    if (stat.isDirectory()) for (const [key, value] of collect(file, rel + '/')) result.set(key, value);
    else if (stat.isFile()) result.set(rel, readFileSync(file));
    else throw new Error('Public GodEye assets must be regular files: ' + file);
  }
  return result;
}
export function godseyeBundle() {
  const files = new Map();
  for (const rel of GODSEYE_SOURCES) {
    const file = path.join(ROOT, rel), stat = lstatSync(file);
    if (stat.isDirectory()) for (const [key, value] of collect(file, rel + '/')) files.set(key, value);
    else if (stat.isFile()) files.set(rel, readFileSync(file));
    else throw new Error('Not a regular source asset: ' + rel);
  }
  files.set('index.html', readFileSync(path.join(ROOT, 'godseye.html')));
  files.set('manifest.toml', Buffer.from(MANIFEST));
  files.set('icon.png', readFileSync(path.join(ROOT, 'img/godseye-icon.png')));
  return new Map([...files].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}
export function buildGodseye({ check = false, xdc = false } = {}) {
  const files = godseyeBundle();
  if (check) {
    const actual = collect(GODSEYE_OUTPUT);
    if (JSON.stringify([...actual.keys()]) !== JSON.stringify([...files.keys()])) throw new Error('GodEye staged inventory is stale (extra or missing assets). Rebuild the network app.');
    for (const [rel, bytes] of files) if (!bytes.equals(actual.get(rel))) throw new Error('Stale GodEye asset: ' + rel);
  } else {
    // Only this generated app directory is replaced, never the whole public tree.
    rmSync(GODSEYE_OUTPUT, { recursive: true, force: true });
    for (const [rel, bytes] of files) {
      const file = path.join(GODSEYE_OUTPUT, rel);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, bytes);
    }
  }
  if (xdc) {
    const archive = Object.fromEntries([...files].map(([rel, bytes]) => [rel, [bytes, { mtime: MTIME }]]));
    const bytes = Buffer.from(zipSync(archive, { level: 9, mtime: MTIME }));
    const output = path.join(ROOT, 'godseye.xdc');
    if (check) {
      if (!bytes.equals(readFileSync(output))) throw new Error('godseye.xdc is stale. Rebuild with --xdc.');
    } else writeFileSync(output, bytes);
  }
  return { fileCount: files.size, xdc };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = buildGodseye({ check: process.argv.includes('--check'), xdc: process.argv.includes('--xdc') });
  console.log(`GodEye ${process.argv.includes('--check') ? 'validated' : 'staged'}: ${result.fileCount} public assets${result.xdc ? ' + godseye.xdc' : ''}; network library only, feeds disconnected by default.`);
}
