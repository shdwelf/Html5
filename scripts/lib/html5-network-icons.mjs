import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Android's ZIP does not share identical entries. These large, byte-identical
// top-level PNG icons are safe to store once, without rewriting any app/URL.
// Restrict aliases to icons: entrypoints, runtimes, notices and source stay put.
export const ICON_ALIAS_MIN_BYTES = 65536;
export function deduplicateNetworkIcons(output) {
  const firstByHash = new Map(), aliases = {};
  let savedBytes = 0;
  const slugs = readdirSync(join(output, 'apps')).sort(); // codepoint order, also used by independent Python verifier
  for (const slug of slugs) {
    const logical = `apps/${slug}/icon.png`, file = join(output, logical);
    if (!existsSync(file) || !statSync(file).isFile() || statSync(file).size < ICON_ALIAS_MIN_BYTES) continue;
    const bytes = readFileSync(file), hash = createHash('sha256').update(bytes).digest('hex');
    const first = firstByHash.get(hash);
    if (first) {
      // A digest alone is not permission to discard bytes. Check exact equality.
      if (!bytes.equals(readFileSync(join(output, first)))) throw new Error('Icon digest collision');
      aliases[logical] = first;
      rmSync(file);
      savedBytes += bytes.length;
    } else firstByHash.set(hash, logical);
  }
  writeFileSync(join(output, 'launcher/icon-aliases.json'), JSON.stringify({ schema: 1, aliases }, null, 2) + '\n');
  return { aliases: Object.keys(aliases).length, savedBytes };
}
