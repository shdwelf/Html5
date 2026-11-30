#!/usr/bin/env node
// Offline-only build. Real DEM acquisition is a separate explicit operation.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildTrails, createGrid, escapeXml as esc, readEvidence, reliefPng, reliefSvg, sha256, terrainIndices, vrmlWorld, worldPoint } from './lib/dalton-terrain.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const OUTPUT=path.join(ROOT,'public/apps/sgv-screensaver/dalton');

function researchHtml(history,model,historicMap) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'"><title>Dalton to Baldy · Research register</title><link rel="stylesheet" href="./terrain.css"></head><body class="reading-page"><main class="reading"><a href="./index.html">← Return to the terrain</a><p class="eyebrow">FIELD MEMORY / SOURCE REGISTER</p><h1>What the landscape<br><em>can tell us.</em></h1><p>${esc(history.scope)}</p><p class="access-warning">${esc(history.accessWarning)}</p><h2>What is actually measured?</h2><p>The retained USGS service export has ${model.dem.rasterWidth} × ${model.dem.rasterHeight} Float32 cells on a 30m EPSG:32611 grid. The browser and VRML share ${model.dem.vertices.toLocaleString('en-US')} exact decimated pixel-center heights and ${model.dem.faces.toLocaleString('en-US')} triangles, at typical 120m display spacing (shorter final intervals). One world unit is one meter; vertical exaggeration is 1×. This is not native 1m lidar, survey control, building geometry or current land cover.</p><p>All ${model.dem.candidateSourceRecords} intersecting source-catalog records report NAVD88. They are candidate footprints, not proof of the contributor at each exported pixel; vertical units are not encoded in the returned band tag. Historical USGS stream-gage altitudes are NGVD29 and are not substituted for DEM elevations.</p><p><b>Date distinction:</b> atlas reference date ${esc(history.referenceDate)}. Exact runner/server acquisition timestamps are preserved in <a href="./dem-provenance.json">provenance</a>; the original acquisition and artifact-preservation runs are distinguished in the <a href="./evidence-chain.json">evidence chain</a>. USGS provider text reports a publication date later than the reference date; it is not backdated into an as-of claim.</p><p class="hash">GeoTIFF SHA-256: ${model.dem.rasterSha256}</p><p><a href="./usgs-3dep.tif" download>Retained USGS GeoTIFF ↓</a> · <a href="./dalton-baldy.wrl" download>VRML97 terrain ↓</a> · <a href="./dalton-map.svg" download>Self-contained shaded map ↓</a> · <a href="./source-catalog.json" download>USGS candidate-source catalog ↓</a></p><h2 id="tanbark-map">An actual Tanbark facility schematic</h2><p>This historical map reproduction was retrieved through image search after a direct image fetch failed. It is not an AI illustration, a current origin-byte verification, a present inventory or georeferenced geometry.</p><figure class="historic-map"><a href="./tanbark-facilities.jpg"><img src="./tanbark-facilities.jpg" width="${historicMap.width}" height="${historicMap.height}" loading="lazy" alt="Historical Tanbark Flat schematic labeling the lysimeter tunnel and instrument building, barracks, mess hall, lab/office and support structures; no established map scale"></a><figcaption>${esc(historicMap.attribution)} <a href="${esc(historicMap.sourcePage)}">Legacy source page ↗</a>. Page reports modification in 2003; map creation date unestablished. Ungeoreferenced; no facility has been traced into the terrain. The map's lysimeter tunnel is not identified with the Caltech/Benioff tunnel or remembered Goatman tunnels. <a href="./historical-map-provenance.json">Reproduction hash and retrieval limits</a>.</figcaption></figure><h2>Trail sources disagree</h2><p>The official City GIS query returned ${model.trails.length} trail features. The City's sign lists 14 trails. The unreturned Swinney Trail has no invented line. Names are associated by a reviewed alias table; lengths from different sources are kept separate below, not silently reconciled. Sign usage does not make a GIS line a current access guarantee. A rust line means multi-use on the sign; an ochre line means hiking-only.</p><div class="table-scroll"><table><thead><tr><th>Trail on City sign</th><th>Sign miles</th><th>Sign use</th><th>GIS name / distance text</th></tr></thead><tbody>${history.trailRegister.map(t=>{const gis=model.trails.find(g=>g.name===t.name);return`<tr><th>${esc(t.name)}</th><td>${t.miles}</td><td>${esc(t.use)}</td><td>${gis?esc(gis.sourceName+' · '+gis.gisDistanceText):'Not returned · no line drawn'}</td></tr>`;}).join('')}</tbody></table></div><h2>Place-by-place evidence</h2>${history.entries.map((e,i)=>`<article class="research-entry" id="${esc(e.id)}"><p class="eyebrow">${String(i+1).padStart(2,'0')} / ${esc(e.evidence)}</p><h3>${esc(e.title)}</h3><p>${esc(e.summary)}</p><p><b>Geometry:</b> ${esc(e.placement)}</p><p><b>Access:</b> ${esc(e.access)}</p><p>${e.sources.map(id=>`<a href="#source-${id}">${id}</a>`).join(' · ')}</p></article>`).join('')}<h2>Source cabinet</h2>${history.sources.map(s=>`<article class="research-entry" id="source-${s.id}"><p class="eyebrow">${s.id} / ${esc(s.kind)}</p><h3>${s.url?`<a href="${esc(s.url)}" rel="noopener noreferrer">${esc(s.title)} ↗</a>`:esc(s.title)}</h3><p>${esc(s.note)}</p></article>`).join('')}<h2>Research still open</h2><p>Remembered hut/archery/apiary/chair/tunnel identifications, exact footprints, historical address associations and the user's childhood time window remain unresolved. Public civic history is included; private-resident dossiers, person-to-home links and personal police histories are not. No LexisNexis subscriber search has been performed. Public dispatch/blotter examples are not a comprehensive incident history.</p><p><a href="./index.html">← Return to the working terrain viewer</a></p></main></body></html>\n`;
}

export function buildDalton({check=false,output=OUTPUT}={}) {
  const evidence=readEvidence(path.join(ROOT,'assets/sgv/dalton-dem'));
  const history=JSON.parse(readFileSync(path.join(ROOT,'assets/sgv/dalton-history.json'),'utf8'));
  const grid=createGrid(evidence.provenance,evidence.bytes);
  const historicMap=JSON.parse(readFileSync(path.join(ROOT,'assets/sgv/dalton-history-maps/manifest.json'),'utf8'));
  if(path.basename(historicMap.file)!==historicMap.file)throw new Error('Unsafe map reproduction filename');
  const mapBytes=readFileSync(path.join(ROOT,'assets/sgv/dalton-history-maps',historicMap.file));
  if(mapBytes.length!==historicMap.bytes||sha256(mapBytes)!==historicMap.sha256)throw new Error('Historical reproduction hash mismatch');
  const catalog=JSON.parse(readFileSync(path.join(ROOT,'assets/sgv/dalton-dem/usgs-source-catalog.json'),'utf8'));
  if(catalog.exceededTransferLimit||!catalog.features?.length||catalog.features.some(f=>f.attributes.VerticalDatum!=='North American Vertical Datum of 1988 (NAVD 88)'))throw new Error('Review changed catalog/datum claims before publishing');
  const ids=new Set(history.sources.map(s=>s.id));
  if(ids.size!==history.sources.length || new Set(history.entries.map(e=>e.id)).size!==history.entries.length)throw new Error('Duplicate evidence identifiers');
  for(const e of history.entries){if(e.sources.some(id=>!ids.has(id)))throw new Error('Uncited historical entry: '+e.id);if(e.position&&!e.sources.includes(e.position.source))throw new Error('Uncited place geometry');}
  const entries=history.entries.map(e=>({...e,...(e.position?{worldPosition:worldPoint(grid,e.position.lon,e.position.lat)}:{})}));
  const trails=buildTrails(grid,evidence.city,history.trailRegister);
  const model={schemaVersion:1,title:history.title,referenceDate:history.referenceDate,scope:history.scope,
    accessWarning:history.accessWarning,sources:history.sources,entries,trailRegister:history.trailRegister,
    coordinateSystem:{crs:'EPSG:32611',originEasting:grid.origin[0],originNorthing:grid.origin[1],
      axes:'x=easting-originE; y=elevation meters; z=originN-northing',units:'meters',verticalExaggeration:1},
    dem:{file:'dem-grid.f32',sha256:sha256(evidence.bytes),bytes:evidence.bytes.length,
      rasterFile:'usgs-3dep.tif',rasterSha256:evidence.manifest['usgs-3dep.tif'].sha256,
      rasterWidth:evidence.provenance.returned.width,rasterHeight:evidence.provenance.returned.height,
      rasterSpacingMeters:30,typicalDisplaySpacingMeters:120,width:grid.width,height:grid.height,
      x:grid.x,z:grid.z,vertices:grid.width*grid.height,faces:terrainIndices(grid).length/3,
      minimumMeters:evidence.provenance.returned.minimumMeters,maximumMeters:evidence.provenance.returned.maximumMeters,
      candidateSourceRecords:catalog.features.length,
      datesNote:'Provider text and runtime acquisition timestamps may be later than the fixed atlas reference date; consult retained provenance.',
      sourceSelection:'USGS default multi-resolution mosaic; intersecting catalog records are candidates, not verified per-pixel lineage.'},
    views:{overview:{position:[14000,18500,24500],target:[0,900,0]},
      dalton:{position:[-4800,5400,12100],target:[-8300,650,6750]},
      dam:{position:[-4700,3000,9100],target:[-7473,650,6310]},
      tanbark:{position:[2100,6500,10000],target:[-3609,1100,3307]},
      baldy:{position:[14400,7800,1500],target:[8500,2200,-5800]}},
    viewNote:'Regional camera frames are editorial views, not additional geolocated facilities or a route.',trails};
  const files=new Map();
  for(const name of ['index.html','terrain.css','viewer.js','terrain-core.js'])files.set(name,readFileSync(path.join(ROOT,'apps/dalton-canyon',name)));
  files.set('scene.json',Buffer.from(JSON.stringify(model)+'\n'));
  files.set('dem-grid.f32',evidence.bytes);
  files.set('dem-provenance.json',readFileSync(path.join(ROOT,'assets/sgv/dalton-dem/dem-provenance.json')));
  files.set('source-catalog.json',readFileSync(path.join(ROOT,'assets/sgv/dalton-dem/usgs-source-catalog.json')));
  files.set('usgs-3dep.tif',readFileSync(path.join(ROOT,'assets/sgv/dalton-dem/usgs-3dep.tif')));
  files.set('research.html',Buffer.from(researchHtml(history,model,historicMap)));
  files.set('tanbark-facilities.jpg',mapBytes);
  files.set('historical-map-provenance.json',Buffer.from(JSON.stringify(historicMap,null,2)+'\n'));
  files.set('evidence-chain.json',readFileSync(path.join(ROOT,'assets/sgv/dalton-evidence-chain.json')));
  files.set('dalton-baldy.wrl',Buffer.from(vrmlWorld(grid,trails,entries)));
  files.set('dalton-map.svg',Buffer.from(reliefSvg(grid,trails,entries,reliefPng(grid))));
  for(const name of ['three.module.min.js','OrbitControls.js','THREE_LICENSE'])files.set('vendor/'+name,readFileSync(path.join(ROOT,'vendor',name)));
  const manifest={schemaVersion:1,build:'node scripts/build-dalton-canyon.mjs',source:'Actual USGS 3DEP export; exact decoded samples independently verified by tools/verify-dalton-dem.py',
    units:'meters',verticalExaggeration:1,vertices:model.dem.vertices,faces:model.dem.faces,trailFeatures:trails.length,
    pointMarkers:entries.filter(e=>e.worldPosition).length,unplacedEntries:entries.filter(e=>!e.worldPosition).length,
    files:Object.fromEntries([...files].map(([name,bytes])=>[name,{bytes:bytes.length,sha256:sha256(bytes)}]))};
  files.set('manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
  for(const [name,bytes] of files){const dest=path.join(output,name);if(check){if(!existsSync(dest)||!readFileSync(dest).equals(bytes))throw new Error('Stale/missing Dalton output: '+name);}else{mkdirSync(path.dirname(dest),{recursive:true});writeFileSync(dest,bytes);}}
  return {manifest,model,grid,files};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const {manifest}=buildDalton({check:process.argv.includes('--check')});
  console.log(`Dalton USGS terrain ${process.argv.includes('--check')?'verified':'built'}: ${manifest.vertices} vertices / ${manifest.faces} faces / ${manifest.trailFeatures} City GIS features / ${manifest.pointMarkers} qualified place points. No fabricated elevations or unplaced-site geometry.`);
}
