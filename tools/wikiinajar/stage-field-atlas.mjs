// Shared, explicitly public payload for the classic browser wiki and JVM JARs.
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { buildDalton } from '../../scripts/build-dalton-canyon.mjs';
import { prepareEbookBrowserDependencies } from '../../scripts/lib/ebook-browser-dependencies.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export const ATLAS_NAME='san-gabriel-valley-field-atlas.djvu';
export const WIKI_FIELD_APPS=Object.freeze({ 'field-atlas':'sgv-screensaver','djvu-reader':'djvu-reader','azusa-canyon':'azusa-canyon' });
export function stageWikiFieldAtlas(destination){
  // Only regenerates ignored, exact-lock runtime data; never rewrites tracked source.
  prepareEbookBrowserDependencies();
  buildDalton({check:true}); // Do not silently bundle stale source heights, VRML or citations.
  const manifest=JSON.parse(readFileSync(path.join(ROOT,'assets/sgv/atlas-manifest.json'),'utf8'));
  const bytes=readFileSync(path.join(ROOT,'assets/sgv',ATLAS_NAME));
  if(manifest.file!==ATLAS_NAME||manifest.pageCount!==8||manifest.bytes!==bytes.length||manifest.sha256!==createHash('sha256').update(bytes).digest('hex'))throw new Error('Field atlas integrity mismatch; rebuild and review the atlas first.');
  mkdirSync(path.join(destination,'media'),{recursive:true});
  writeFileSync(path.join(destination,'media',ATLAS_NAME),bytes);
  writeFileSync(path.join(destination,'media/atlas-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  for(const [target,source] of Object.entries(WIKI_FIELD_APPS))cpSync(path.join(ROOT,'public/apps',source),path.join(destination,target),{recursive:true});
  // The wiki already owns a hash-verified media/ copy. Share it rather than
  // duplicating 2 MiB in each companion, its XDC, and every executable JAR.
  // Standalone canonical apps retain their own copies and original URLs.
  for(const target of ['field-atlas','djvu-reader']){
    rmSync(path.join(destination,target,ATLAS_NAME),{force:true});
    for(const name of ['index.html','companion.html','sgv-collection.js','reader.js']){
      const file=path.join(destination,target,name);if(!existsSync(file))continue;
      const text=readFileSync(file,'utf8').replaceAll('"./'+ATLAS_NAME+'"','"../media/'+ATLAS_NAME+'"').replaceAll('"'+ATLAS_NAME+'"','"../media/'+ATLAS_NAME+'"');
      writeFileSync(file,text);
    }
  }
  // Maps remain accessible as SVG downloads; the actual DjVu also contains both.
  for(const name of ['valley-map.svg','canyon-map.svg'])cpSync(path.join(ROOT,'public/apps/sgv-screensaver',name),path.join(destination,'media',name));
  return manifest;
}
