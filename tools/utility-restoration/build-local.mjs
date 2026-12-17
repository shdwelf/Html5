#!/usr/bin/env node
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeLocal } from './common.mjs';
import { createGcwBuild } from './gcw.mjs';
import { createCipherBuild } from './cipher.mjs';
import { createDiceBuild } from './dice-ball.mjs';
import { createQuineBuild } from './quine.mjs';
import { createAcmeBuild } from './acme.mjs';
import { createZipViewerBuild } from './zip-viewer.mjs';
import { createKryptosBuild } from './kryptos.mjs';
export async function buildUtility(slug, { check = false } = {}) {
  const build = { gcwizard: createGcwBuild, 'cipher-suite': createCipherBuild, 'dice-ball': createDiceBuild, 'quine-viewer': createQuineBuild, 'acme-suite': createAcmeBuild, 'zip-viewer': createZipViewerBuild, 'kryptos-vrml': createKryptosBuild }[slug];
  if (typeof build !== 'function' || !['gcwizard','cipher-suite','dice-ball','quine-viewer','acme-suite','zip-viewer','kryptos-vrml'].includes(slug)) throw Error('Implemented utilities: gcwizard, cipher-suite, dice-ball, quine-viewer, acme-suite, zip-viewer, kryptos-vrml');
  return writeLocal(slug, await build(), { check });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (!args.length || args.length > 2 || (args.length === 2 && args[1] !== '--check')) throw Error('Usage: node tools/utility-restoration/build-local.mjs <gcwizard|cipher-suite|dice-ball|quine-viewer|acme-suite|zip-viewer|kryptos-vrml> [--check]');
    console.log(JSON.stringify(await buildUtility(args[0], { check: args.includes('--check') }), null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
