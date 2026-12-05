#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
// Bundle only the verified DjVu runtime, compressed corresponding source and
// local ZIP helper. No package download, native process or CDN at runtime.
import { readFileSync,writeFileSync,readdirSync,mkdirSync,existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join,dirname,resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';
import { build } from 'esbuild';
import { ebookBrowserDependencies, prepareEbookBrowserDependencies, PDFJS_VERSION } from './lib/ebook-browser-dependencies.mjs';
import { PDFJS_WORKER_SOURCE_SHA256, PDFJS_IMAGE_POLICY_REVISION } from './lib/pdfjs-image-policy.mjs';
import { djvuBundle } from '../apps/postcard-forge/vendor/djvujs/build.mjs';
import { ZP_CARRY_FIX_REVISION, ZP_SOURCE_SHA256 } from '../apps/postcard-forge/vendor/djvujs/local-zp-fix.mjs';
const ROOT=fileURLToPath(new URL('../',import.meta.url)),SOURCE=join(ROOT,'apps/postcard-forge/vendor/djvujs'),OUT=join(ROOT,'public/apps/djvu-reader/ebook');
const hash=b=>createHash('sha256').update(b).digest('hex');
function walk(dir,prefix=''){return readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en')).flatMap(e=>e.isDirectory()?walk(join(dir,e.name),prefix+e.name+'/'):[prefix+e.name]);}
export async function buildEbookConverter({check=false}={}){
 const lock=JSON.parse(readFileSync(join(SOURCE,'source-lock.json')));for(const[name,sha]of Object.entries(lock.files))if(hash(readFileSync(join(SOURCE,name)))!==sha)throw new Error('DjVu corresponding-source lock mismatch: '+name);
 const bundle=await djvuBundle({pngRoot:join(ROOT,'node_modules/pngjs')});
 const sourceFiles={};for(const name of walk(SOURCE).filter(n=>n!=='djvu.js'))sourceFiles[name]=[readFileSync(join(SOURCE,name)),{mtime:new Date(2020,0,1)}];
 const sourceZip=Buffer.from(zipSync(sourceFiles,{level:9}));
 const raster=readFileSync(join(ROOT,'apps/postcard-forge/image-input.js'),'utf8').replace("import { LIMITS } from './core.js';","const LIMITS={fileBytes:16*1024*1024,pixels:6_000_000};").replaceAll('10 MiB','16 MiB').replaceAll('12 megapixel','6 megapixel');
 // Resolve the locked package's browser condition, not vendor/fflate's Node
 // entrypoint (which imports "module" and cannot initialize in a browser).
 const zipHelper=await build({stdin:{contents:'export { unzipSync } from "fflate";',resolveDir:ROOT,loader:'js'},bundle:true,platform:'browser',format:'esm',minify:true,write:false,legalComments:'none',target:'es2020'});
 const files={'djvu.js':bundle,'djvu-corresponding-source.zip':sourceZip,'GPL-2.0.txt':readFileSync(join(SOURCE,'GNU_GPL_v2')),'fflate.mjs':zipHelper.outputFiles[0].contents,'fflate-LICENSE':readFileSync(join(ROOT,'node_modules/fflate/LICENSE')),'raster.js':Buffer.from(raster),...Object.fromEntries(ebookBrowserDependencies())};
 const receipt={schema:'ebook-converter-libraries/2',pdfjs:PDFJS_VERSION,pdfjsSource:'https://github.com/mozilla/pdf.js/tree/v'+PDFJS_VERSION,pdfjsWorkerPolicy:{revision:PDFJS_IMAGE_POLICY_REVISION,upstreamSourceSha256:PDFJS_WORKER_SOURCE_SHA256,transform:'scripts/lib/pdfjs-image-policy.mjs',policy:'pdf-image-policy.js'},djvu:'djvujs-dist@0.5.4',sourceLock:lock.npmTarballSha256,djvuEncoderPolicy:{revision:ZP_CARRY_FIX_REVISION,upstreamSourceSha256:ZP_SOURCE_SHA256,transform:'local-zp-fix.mjs (inside djvu-corresponding-source.zip)',notice:'LOCAL_CHANGES.md (inside djvu-corresponding-source.zip)',changes:'Unsigned ZP encoder carry byte; standard Error for invalid encoder state. Upstream src/ unchanged.'},license:'DjVu encoder GPL-2.0-only; fflate MIT; separately distributed PDF.js Apache-2.0; fonts/codec notices in pdfjs/standard_fonts and pdfjs/wasm. No dependency is relicensed.',files:Object.fromEntries(Object.entries(files).map(([name,bytes])=>[name,{bytes:bytes.length,sha256:hash(bytes)}]))};files['library-receipt.json']=Buffer.from(JSON.stringify(receipt,null,2)+'\n');
 mkdirSync(OUT,{recursive:true});for(const[name,bytes]of Object.entries(files)){const dest=join(OUT,name);if(check){if(!existsSync(dest)||!readFileSync(dest).equals(bytes))throw new Error('Stale ebook asset '+name);}else{mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,bytes);}}
 return{files:Object.keys(files).length,bytes:Object.values(files).reduce((n,b)=>n+b.length,0),runtimeSha256:hash(bundle)};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(process.argv.includes('--prepare-dependencies')?prepareEbookBrowserDependencies():await buildEbookConverter({check:process.argv.includes('--check')}),null,2));
