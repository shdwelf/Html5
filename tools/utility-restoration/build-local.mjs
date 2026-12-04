#!/usr/bin/env node
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeLocal } from './common.mjs';
import { createGcwBuild } from './gcw.mjs';
import { createCipherBuild } from './cipher.mjs';
export function buildUtility(slug, { check = false } = {}) {
  const build = { gcwizard: createGcwBuild, 'cipher-suite': createCipherBuild }[slug];
  if (typeof build !== 'function' || !['gcwizard','cipher-suite'].includes(slug)) throw Error('Implemented utilities: gcwizard, cipher-suite');
  return writeLocal(slug, build(), { check });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (!args.length || args.length > 2 || (args.length === 2 && args[1] !== '--check')) throw Error('Usage: node tools/utility-restoration/build-local.mjs <gcwizard|cipher-suite> [--check]');
    console.log(JSON.stringify(buildUtility(args[0], { check: args.includes('--check') }), null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
