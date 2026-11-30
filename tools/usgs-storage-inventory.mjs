#!/usr/bin/env node
// Offline exact-source accounting; never derives a Fusion size from TIFF bytes.
import { readFileSync, readdirSync, lstatSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const ROOT=fileURLToPath(new URL('../',import.meta.url));
export function usgsStorageInventory(root=join(ROOT,'assets/sgv/dalton-dem')){
 const manifest=JSON.parse(readFileSync(join(root,'acquisition-manifest.json'),'utf8'));
 const files=readdirSync(root).sort().map(name=>{const path=join(root,name),stat=lstatSync(path);if(!stat.isFile()||stat.isSymbolicLink())throw new Error('Expected retained regular evidence files only.');const bytes=readFileSync(path),sha256=createHash('sha256').update(bytes).digest('hex');if(manifest[name]&&(manifest[name].bytes!==bytes.length||manifest[name].sha256!==sha256))throw new Error('Retained acquisition mismatch: '+name);return{name,bytes:bytes.length,sha256,role:name==='usgs-3dep.tif'?'USGS service-export elevation raster':name==='dem-grid.f32'?'sampled USGS elevation derivative':name.startsWith('city-trails')?'non-USGS City trail source evidence':'metadata/provenance/verification'};});
 for(const n of Object.keys(manifest))if(!files.some(f=>f.name===n))throw new Error('Missing acquisition source '+n);
 return{schema:'usgs-local-storage/1',scope:'Retained Dalton evidence only; not all USGS, a nationwide estimate or Fusion database measurement.',files,totalRetainedBytes:files.reduce((n,f)=>n+f.bytes,0),elevationRasterBytes:files.find(f=>f.name==='usgs-3dep.tif').bytes,sampledDerivativeBytes:files.find(f=>f.name==='dem-grid.f32').bytes,fusionImportedSourceBytes:0,fusionAssetDatabaseBytes:null,publishedDatabaseBytes:null,encryptedBootableGuest:false,nullMeaning:'No Fusion/Server import, build or publish has been executed; unknown is not zero.'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const args=process.argv.slice(2);if(args.length&&!(args.length===2&&args[0]==='--output'))throw new Error('Usage: node tools/usgs-storage-inventory.mjs [--output receipt.json]');const text=JSON.stringify(usgsStorageInventory(),null,2)+'\n';if(args[0])writeFileSync(resolve(args[1]),text);else process.stdout.write(text);}
