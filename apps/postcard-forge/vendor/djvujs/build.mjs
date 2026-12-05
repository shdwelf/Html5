// SPDX-License-Identifier: GPL-2.0-only
// Corresponding-source recipe. In this directory, install esbuild@0.28.2
// (npm install --ignore-scripts), then npm run build. No library CDN is used.
import { build } from 'esbuild';
import { readFileSync,writeFileSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchZpEncoder } from './local-zp-fix.mjs';
const HERE=fileURLToPath(new URL('./',import.meta.url));
export async function djvuBundle({pngRoot=join(HERE,'pngjs')}={}){
  const result=await build({stdin:{contents:"import DjVu from './src/index.js'; globalThis.DjVu = DjVu;",resolveDir:HERE,sourcefile:'local-entry.js'},bundle:true,write:false,format:'iife',platform:'browser',target:'es2022',minify:true,legalComments:'inline',banner:{js:'/* DjVu.js 0.5.4 — GPL-2.0-only; local unsigned ZP carry fix (LOCAL_CHANGES.md); pngjs 5.0.0 — MIT. Exact corresponding source and build recipe accompany this file. */'},plugins:[{name:'pinned-pngjs-and-zp-carry',setup(b){b.onResolve({filter:/^pngjs\/browser$/},()=>({path:join(pngRoot,'browser.js')}));b.onLoad({filter:/[/\\]src[/\\]ZPCodec\.js$/},args=>({contents:patchZpEncoder(readFileSync(args.path)),loader:'js'}));}}]});
  return Buffer.from(result.outputFiles[0].contents);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const bundle=await djvuBundle();
  if(process.argv.includes('--check')){if(!readFileSync(join(HERE,'djvu.js')).equals(bundle))throw new Error('Vendored DjVu bundle is stale.');}
  else writeFileSync(join(HERE,'djvu.js'),bundle);
  console.log('Local DjVu.js 0.5.4 bundle: '+bundle.length+' bytes.');
}
