/** Reviewed local desktop mounts. No discovery of the mixed/private apps tree. */
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const CYBERVAULT_COMPANIONS = Object.freeze([
  { id: 'cyberChef', slug: 'cyberchef', name: 'CyberChef', icon: 'ShieldAlert', category: 'Security', source: 'public/apps/cyberchef', description: 'Reviewed local recipes, encoding and document tools. No upload service.' },
  { id: 'wikiInAJar', slug: 'wikiinajar', name: 'Wiki in a Jar', icon: 'BookOpen', category: 'Productivity', source: 'public/apps/wikiinajar', description: 'Public offline manual and editable local wiki. Ordinary notes/storage are plaintext; no private family corpus.' },
  { id: 'yubNub', slug: 'yubnub', name: 'YubNub CLI', icon: 'Terminal', category: 'Productivity', source: 'public/apps/yubnub', description: 'Local command index and calculations. Outbound searches require explicit action and a network-capable host.' },
  { id: 'traceroute', slug: 'network-topology', name: 'Network Topology', icon: 'Globe', category: 'System', source: 'public/apps/network-topology', description: 'Inspect authorized imported JSON/Nmap observations. No raw sockets, scanning or fabricated hops.' },
  { id: 'netScope', slug: 'netscope', name: 'NetScope', icon: 'Network', category: 'System', source: 'public/apps/netscope', description: 'Exact offline IPv4/IPv6 subnet arithmetic and evidence inspection.' },
  { id: 'djvuReader', slug: 'djvu-reader', name: 'DjVu Reader & Ebook Converter', icon: 'BookOpen', category: 'Productivity', source: 'public/apps/djvu-reader', description: 'Local scan reader plus bounded text/EPUB/FB2/CBZ/raster conversion. Lossy IW44 output; keep the original.' },
  { id: 'postcardForge', slug: 'postcard-forge', name: 'Postcard Forge', icon: 'Image', category: 'Productivity', source: 'apps/postcard-forge', description: 'Editable local cards, DjVu import, SVG/PNG/PDF/DjVu export and printing calibration. Not PDF/X or a physical print proof.' },
].map(Object.freeze));
export function createCybervaultCompanionFiles() {
  const files = new Map();
  for (const app of CYBERVAULT_COMPANIONS) {
    function walk(directory, prefix = '') {
      for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
        const path = join(directory, entry.name), name = prefix + entry.name;
        if (entry.name.startsWith('.') || lstatSync(path).isSymbolicLink()) throw new Error('Unreviewed companion path: ' + name);
        if (app.slug === 'postcard-forge' && name === 'exports') continue;
        if (entry.isDirectory()) walk(path, name + '/');
        else if (entry.isFile()) files.set('companions/' + app.slug + '/' + name, readFileSync(path));
        else throw new Error('Non-regular companion input: ' + path);
      }
    }
    walk(join(ROOT, app.source));
    if (!files.has('companions/' + app.slug + '/index.html')) throw new Error('Companion entrypoint missing: ' + app.slug);
  }
  files.set('companions/postcard-forge/source/build-postcard-forge.mjs', readFileSync(join(ROOT, 'scripts/build-postcard-forge.mjs')));
  files.set('companions/postcard-forge/source/build-book-templates.mjs', readFileSync(join(ROOT, 'scripts/build-book-templates.mjs')));
  return files;
}
export const isGeneratedCybervaultOutput = (path) => path === 'cybervault.xdc' || path === 'public/apps/cybervault/companions.json' || path === 'public/apps/cybervault/provenance.json' || path.startsWith('public/apps/cybervault/companions/');
export function companionReceipt(files) {
  return CYBERVAULT_COMPANIONS.map(({ id, slug, name, source }) => {
    const entries = [...files].filter(([path]) => path.startsWith('companions/' + slug + '/'));
    const hash = createHash('sha256');
    for (const [path, bytes] of entries) hash.update(JSON.stringify([path, bytes.length, createHash('sha256').update(bytes).digest('hex')]) + '\n');
    return { id, slug, name, source, files: entries.length, bytes: entries.reduce((sum, [, bytes]) => sum + bytes.length, 0), treeSha256: hash.digest('hex') };
  });
}
