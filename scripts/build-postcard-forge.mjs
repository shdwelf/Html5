#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
import { djvuBundle } from '../apps/postcard-forge/vendor/djvujs/build.mjs';
import { buildBookTemplates } from './build-book-templates.mjs';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync, lstatSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync, unzipSync } from 'fflate';
const ROOT=fileURLToPath(new URL('../',import.meta.url));
export const APP=join(ROOT,'apps/postcard-forge');
const hash=b=>createHash('sha256').update(b).digest('hex');
function files(dir,prefix='') {
  return readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0).flatMap(e=>{
    const path=join(dir,e.name),name=prefix+e.name;
    if(lstatSync(path).isSymbolicLink())throw new Error('Symlink is not a package input: '+name);
    return e.isDirectory()?files(path,name+'/'):[name];
  });
}
export async function buildPostcardForge({check=false,out=join(ROOT,'postcard-forge.xdc')}={}) {
  buildBookTemplates({check});
  const license=readFileSync(join(APP,'vendor/djvujs/GNU_GPL_v2'));
  // Use the existing locked pngjs dependency, with its preferred source and
  // notices included in the portable package. No CDN, install script or fetch.
  const pngRoot=join(ROOT,'node_modules/pngjs');
  const pngNames=['browser.js','package.json','LICENSE',...files(join(pngRoot,'lib'),'lib/')];
  const pngEntries=Object.fromEntries(pngNames.map(n=>['vendor/djvujs/pngjs/'+n,readFileSync(join(pngRoot,n))]));
  const inputs=Object.fromEntries(files(join(APP,'vendor/djvujs/src')).map(n=>['src/'+n,hash(readFileSync(join(APP,'vendor/djvujs/src',n)))]));
  const expected=JSON.parse(readFileSync(join(APP,'vendor/djvujs/source-lock.json'),'utf8'));
  if(JSON.stringify(inputs)!==JSON.stringify(expected.files))throw new Error('Vendored DjVu source differs from its pinned npm source lock.');
  if(JSON.parse(readFileSync(join(pngRoot,'package.json'),'utf8')).version!=='5.0.0')throw new Error('Expected locked pngjs 5.0.0.');
  const bundle=await djvuBundle({pngRoot});
  const generated={...pngEntries,'vendor/djvujs/djvu.js':bundle,'LICENSE':license};
  for(const [name,bytes]of Object.entries(generated)){
    const path=join(APP,name);
    if(check){if(!existsSync(path)||!readFileSync(path).equals(bytes))throw new Error('Stale app asset: '+name);}
    else {mkdirSync(dirname(path),{recursive:true});writeFileSync(path,bytes);}
  }
  const entries={};
  for(const name of files(APP))if(!name.startsWith('exports/')&&name!=='package-receipt.json')entries[name]=readFileSync(join(APP,name));
  // Include the actual complete build recipe with the GPL source. This file
  // records root-relative build dependencies and the exact command in README.
  entries['source/build-postcard-forge.mjs']=readFileSync(fileURLToPath(import.meta.url));
  const receipt={schema:'postcard-forge-package/1',offlineRuntime:true,sourceLicense:'GPL-2.0-only',djvuVersion:'0.5.4',bundleSha256:hash(bundle),files:Object.fromEntries(Object.entries(entries).map(([n,b])=>[n,{bytes:b.length,sha256:hash(b)}]))};
  const receiptBytes=Buffer.from(JSON.stringify(receipt,null,2)+'\n');
  if(check){if(!readFileSync(join(APP,'package-receipt.json')).equals(receiptBytes))throw new Error('Stale source receipt.');}
  else writeFileSync(join(APP,'package-receipt.json'),receiptBytes);
  entries['package-receipt.json']=receiptBytes;
  // A fixed local calendar timestamp avoids timezone-dependent ZIP headers.
  const zipped=Buffer.from(zipSync(Object.fromEntries(Object.entries(entries).map(([n,b])=>[n,[b,{mtime:new Date(2020,0,1,0,0,0)}]])),{level:9}));
  if(check){
    if(!existsSync(out)||!readFileSync(out).equals(zipped))throw new Error('Stale portable archive: '+relative(ROOT,out));
    const actual=unzipSync(readFileSync(out));
    if(Object.keys(actual).length!==Object.keys(entries).length)throw new Error('Archive entry mismatch.');
    for(const[n,b]of Object.entries(entries))if(!Buffer.from(actual[n]).equals(b))throw new Error('Archive bytes differ: '+n);
  } else {mkdirSync(dirname(out),{recursive:true});writeFileSync(out,zipped);}
  return {files:Object.keys(entries).length,bytes:zipped.length,sha256:hash(zipped),bundleSha256:hash(bundle)};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await buildPostcardForge({check:process.argv.includes('--check')}),null,2));
