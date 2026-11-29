// Shared, explicitly public payload for the classic browser wiki and JVM JARs.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export const ATLAS_NAME='san-gabriel-valley-field-atlas.djvu';
export const WIKI_FIELD_APPS=Object.freeze({ 'field-atlas':'sgv-screensaver','djvu-reader':'djvu-reader','azusa-canyon':'azusa-canyon' });
export function stageWikiFieldAtlas(destination){
  const manifest=JSON.parse(readFileSync(path.join(ROOT,'assets/sgv/atlas-manifest.json'),'utf8'));
  const bytes=readFileSync(path.join(ROOT,'assets/sgv',ATLAS_NAME));
  if(manifest.file!==ATLAS_NAME||manifest.pageCount!==8||manifest.bytes!==bytes.length||manifest.sha256!==createHash('sha256').update(bytes).digest('hex'))throw new Error('Field atlas integrity mismatch; rebuild and review the atlas first.');
  mkdirSync(path.join(destination,'media'),{recursive:true});
  writeFileSync(path.join(destination,'media',ATLAS_NAME),bytes);
  writeFileSync(path.join(destination,'media/atlas-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  for(const [target,source] of Object.entries(WIKI_FIELD_APPS))cpSync(path.join(ROOT,'public/apps',source),path.join(destination,target),{recursive:true});
  // Maps remain accessible as SVG downloads; the actual DjVu also contains both.
  for(const name of ['valley-map.svg','canyon-map.svg'])cpSync(path.join(ROOT,'public/apps/sgv-screensaver',name),path.join(destination,'media',name));
  return manifest;
}
