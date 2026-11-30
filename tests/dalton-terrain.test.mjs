import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { VRMLLoader } from 'three/examples/jsm/loaders/VRMLLoader.js';
import { buildDalton, OUTPUT } from '../scripts/build-dalton-canyon.mjs';
import { readEvidence, createGrid, terrainPositions, terrainIndices, surfaceHeight, wgs84ToUtm11, buildTrails, drapeSegment, reliefPng, sha256, worldPoint } from '../scripts/lib/dalton-terrain.mjs';
import { decodeGrid } from '../apps/dalton-canyon/terrain-core.js';
import { stageWikiFieldAtlas } from '../tools/wikiinajar/stage-field-atlas.mjs';
const ROOT=path.resolve(import.meta.dirname,'..');
const input=path.join(ROOT,'assets/sgv/dalton-dem');
const evidence=readEvidence(input),grid=createGrid(evidence.provenance,evidence.bytes);
const history=JSON.parse(readFileSync(path.join(ROOT,'assets/sgv/dalton-history.json')));
const scene=JSON.parse(readFileSync(path.join(OUTPUT,'scene.json')));
const clone=x=>structuredClone(x);
const asArrayBuffer=bytes=>Uint8Array.from(bytes).buffer;

// PROJ/rasterio reference outputs were computed separately from the JS formula.
test('regional WGS84 → UTM11N agrees with independent PROJ reference coordinates within 1mm',()=>{
  const cases=[[-117.83712,34.15528,422833.70920526417,3779689.840487153],
    [-117.80834,34.17265,425501.99655888404,3781594.524647936],
    [-117.76666666666667,34.2,429365.57301843754,3784597.578252727],
    [-117.63,34.28,442012.02002575464,3793382.098690122]];
  for(const [lon,lat,e,n]of cases){const p=wgs84ToUtm11(lon,lat);assert.ok(Math.abs(p[0]-e)<.001);assert.ok(Math.abs(p[1]-n)<.001);}
  for(const c of [[NaN,34.2],[-117.8,Infinity],[0,0],[-118.5,34.2]])assert.throws(()=>wgs84ToUtm11(...c));
});

test('the browser receives the retained exact F32 grid, metric affine, final pixel centers and no vertical exaggeration',()=>{
  assert.equal(evidence.provenance.returned.crs,'EPSG:32611');assert.equal(grid.width,206);assert.equal(grid.height,160);
  assert.equal(grid.heights.length,32960);assert.equal(scene.dem.vertices,32960);assert.equal(scene.dem.faces,65190);
  assert.equal(scene.coordinateSystem.verticalExaggeration,1);assert.equal(scene.coordinateSystem.originEasting,432975);assert.equal(scene.coordinateSystem.originNorthing,3787905);
  assert.equal(evidence.manifest['usgs-3dep.tif'].sha256,'7d789e4d8425961ef83c661ab1ef0ccab6276373fdded0a2f4a43fcfffc8a9e2');
  assert.deepEqual(grid.x,scene.dem.x);assert.deepEqual(grid.z,scene.dem.z);
  assert.equal(grid.x[1]-grid.x[0],120);assert.equal(grid.x.at(-1)-grid.x.at(-2),60);assert.equal(grid.z.at(-1)-grid.z.at(-2),60);
  const binary=readFileSync(path.join(OUTPUT,scene.dem.file));assert.deepEqual(binary,evidence.bytes);
  const browser=decodeGrid(scene.dem,asArrayBuffer(binary));assert.deepEqual(browser.heights,grid.heights);
  const p=terrainPositions(grid);assert.equal(p.length,32960*3);
  for(let i=0;i<grid.heights.length;i++)assert.equal(p[i*3+1],binary.readFloatLE(i*4));
});

test('corrupt, truncated, NoData, wrong-transform and invented-height samples fail closed',()=>{
  const bad=Buffer.from(evidence.bytes);bad[20]^=1;assert.throws(()=>createGrid(evidence.provenance,bad),/digest/);
  const p=clone(evidence.provenance);p.returned.affine[0]=1;assert.throws(()=>createGrid(p,evidence.bytes),/transform/);
  const indices=clone(evidence.provenance);indices.mesh.rasterRows[2]=indices.mesh.rasterRows[1];assert.throws(()=>createGrid(indices,evidence.bytes),/indices/);
  assert.throws(()=>decodeGrid(scene.dem,asArrayBuffer(evidence.bytes.subarray(4))),/incomplete/);
  const samples=asArrayBuffer(evidence.bytes);new DataView(samples).setFloat32(0,NaN,true);assert.throws(()=>decodeGrid(scene.dem,samples),/NoData/);
  assert.throws(()=>decodeGrid({...scene.dem,width:400},asArrayBuffer(evidence.bytes)),/dimensions/);
});

test('every triangle faces up and planar draping includes all folds without fabricated terrain fill',()=>{
  const p=terrainPositions(grid),ix=terrainIndices(grid);assert.equal(ix.length,65190*3);
  for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;const crossY=(p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2]);assert.ok(crossY>0);}
  for(const [r,c] of [[0,0],[159,205],[50,88],[120,201]])assert.equal(surfaceHeight(grid,grid.x[c],grid.z[r]),grid.heights[r*grid.width+c]);
  assert.equal(surfaceHeight(grid,grid.x[0]-1,0),null);
  const segment=drapeSegment(grid,[-9000,8000],[-6800,6700]);assert.ok(segment.length>55);
  for(let i=0;i<segment.length-1;i++){
    const a=segment[i],b=segment[i+1],x=(a[0]+b[0])/2,z=(a[2]+b[2])/2;
    assert.ok(Math.abs((a[1]+b[1])/2-surfaceHeight(grid,x,z)-12)<.003,'draped segment stays on the shared display triangle surface plus stated lift');
  }
});

test('City GIS alignment and sign usage stay distinct, with no invented Swinney geometry or equestrian Poop-Out',()=>{
  const trails=buildTrails(grid,evidence.city,history.trailRegister);assert.equal(trails.length,13);assert.equal(history.trailRegister.length,14);
  assert.ok(!trails.some(t=>t.name==='Swinney Trail'));
  const poop=trails.find(t=>t.name==='Poop-Out Trail');assert.equal(poop.use,'hiking only');assert.equal(poop.signMiles,.7);
  const colby=trails.find(t=>t.name==='Colby Trail');assert.equal(colby.gisDistanceText,'1.5 Miles');assert.equal(colby.signMiles,.7);
  for(const trail of trails){
    const original=evidence.city.features.find(f=>f.attributes.OBJECTID===trail.sourceObjectId);assert.ok(original);
    for(const [i,line] of trail.paths.entries()){
      const expected=worldPoint(grid,...original.geometry.paths[i][0],12);assert.deepEqual(line[0],expected);
      for(const [x,y,z] of line)assert.ok(Math.abs(y-surfaceHeight(grid,x,z)-12)<.003);
    }
  }
  assert.throws(()=>buildTrails(grid,{...evidence.city,exceededTransferLimit:true},history.trailRegister),/Incomplete/);
  assert.throws(()=>buildTrails(grid,{...evidence.city,spatialReference:{wkid:2229}},history.trailRegister),/wrong-CRS/);
  const renamed=clone(evidence.city);renamed.features[0].attributes.TRAIL='Invented through-route';assert.throws(()=>buildTrails(grid,renamed,history.trailRegister),/Unreviewed/);
});

test('all place cards cite evidence, begin with Hotshots then BBS and leave unresolved structures unplaced',()=>{
  assert.equal(history.entries.length,25);assert.deepEqual(history.entries.slice(0,2).map(e=>e.id),['hotshots','mail-box-bbs']);
  assert.equal(new Set(history.sources.map(s=>s.id)).size,history.sources.length);
  for(const e of history.entries){assert.ok(e.summary&&e.evidence&&e.placement&&e.access);for(const id of e.sources)assert.ok(history.sources.some(s=>s.id===id));}
  const placed=scene.entries.filter(e=>e.worldPosition);assert.deepEqual(placed.map(e=>e.id),['hotshots','big-dam','dalton-gage','little-dalton','tanbark']);
  for(const e of placed){assert.ok(e.position?.source);assert.ok(e.position.quality);assert.deepEqual(e.worldPosition,worldPoint(grid,e.position.lon,e.position.lat));}
  for(const id of ['mail-box-bbs','girl-scout-hut','boy-scout-hut','archery','chair','goatman','bees','baldy-resort','mbzc'])assert.equal(scene.entries.find(e=>e.id===id).worldPosition,undefined);
  assert.match(history.accessWarning,/closed to public recreation/);
  assert.doesNotMatch(JSON.stringify(scene),/1803|2860/,'no private address point or home association published');
});

test('bee research distinguishes dated canyon observations and both fairground leads without inventing keeper identity or geometry',()=>{
  const bee=history.entries.find(e=>e.id==='bees');assert.equal(history.sources.length,34);
  for(const id of ['MEMORY','HIVES2010','APIARY2011','LACBA2016','LACBA2019','COUNTYBEES','AVFAIR','AVHONEY2016','AVBEEREF'])assert.ok(bee.sources.includes(id),id);
  assert.match(bee.summary,/21 April/);assert.match(bee.summary,/2010/);assert.match(bee.summary,/no hives present/);
  assert.match(bee.summary,/not assumed to be one site/);assert.match(bee.summary,/LACBA\/BASC/);assert.match(bee.summary,/Lancaster/);
  assert.match(bee.summary,/None of these inspected sources identifies the keeper/);assert.match(bee.placement,/Still unplaced/);
  assert.equal(bee.position,undefined);assert.equal(scene.entries.find(e=>e.id==='bees').worldPosition,undefined);
  assert.equal(scene.entries.find(e=>e.id==='bees').summary,bee.summary);
  assert.match(history.sources.find(s=>s.id==='HIVES2010').note,/not independently downloaded or inspected/);
  assert.match(history.sources.find(s=>s.id==='AVHONEY2016').kind,/self-report/);
  const doc=new JSDOM(readFileSync(path.join(OUTPUT,'research.html'),'utf8')).window.document;
  for(const id of bee.sources)assert.ok(doc.querySelector('#bees a[href="#source-'+id+'"]'));
});

test('standalone VRML97 parses and every one of its 65,190 faces uses the exact browser/source Float32 heights',()=>{
  const wrl=readFileSync(path.join(OUTPUT,'dalton-baldy.wrl'),'utf8');assert.match(wrl,/^#VRML V2\.0 utf8/);assert.doesNotMatch(wrl,/Inline\s*\{|ImageTexture\s*\{/);
  assert.match(wrl,/one unit = one meter/);assert.match(wrl,/vertical exaggeration 1/);
  const world=new VRMLLoader().parse(wrl,''),terrain=world.getObjectByName('USGS_DEM');assert.ok(terrain?.isMesh);
  const attr=terrain.geometry.attributes.position,indices=terrainIndices(grid),p=terrainPositions(grid);assert.equal(attr.count,indices.length);
  for(let i=0;i<indices.length;i++)for(let k=0;k<3;k++)assert.equal(attr.array[i*3+k],Math.fround(p[indices[i]*3+k]),`VRML source vertex ${i}/${k}`);
});

test('the derived relief map is self-contained, north-up and not misrepresented as imagery',()=>{
  const svg=readFileSync(path.join(OUTPUT,'dalton-map.svg'),'utf8');const doc=new JSDOM(svg,{contentType:'image/svg+xml'}).window.document;
  assert.equal(doc.documentElement.localName,'svg');assert.ok(doc.querySelector('title'));assert.equal(doc.querySelectorAll('script,foreignObject,iframe').length,0);
  assert.match(doc.querySelector('image').getAttribute('href'),/^data:image\/png;base64,/);
  const image=doc.querySelector('image');assert.ok(Math.abs(Number(image.getAttribute('width'))/Number(image.getAttribute('height'))-(grid.x.at(-1)-grid.x[0])/(grid.z.at(-1)-grid.z[0]))<1e-9,'same projected scale on both axes, not a stretched map');
  assert.match(doc.documentElement.textContent,/not aerial imagery/);assert.match(doc.documentElement.textContent,/Not for navigation/);
  const png=reliefPng(grid,72,56);assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);assert.equal(png.readUInt32BE(16),72);assert.equal(png.readUInt32BE(20),56);
});

test('retained historical map is actual image evidence with its own hash and unrectified reproduction caveats',()=>{
  const map=JSON.parse(readFileSync(path.join(OUTPUT,'historical-map-provenance.json')));const bytes=readFileSync(path.join(OUTPUT,'tanbark-facilities.jpg'));
  assert.equal(sha256(bytes),map.sha256);assert.equal(bytes.length,map.bytes);assert.equal(map.width,700);assert.equal(map.height,416);
  assert.match(map.retrievalMethod,/not claimed to be byte-identical/);assert.match(map.georeferencing,/None/);
  assert.match(map.interpretation,/does not identify the Caltech/);
  const doc=new JSDOM(readFileSync(path.join(OUTPUT,'research.html'),'utf8')).window.document;
  assert.ok(doc.querySelector('#tanbark-map'));assert.ok(doc.querySelector('img[src="./tanbark-facilities.jpg"]'));assert.equal(doc.querySelectorAll('table tbody tr').length,14);
  for(const e of history.entries)assert.ok(doc.getElementById(e.id));for(const s of history.sources)assert.ok(doc.getElementById('source-'+s.id));
  assert.match(doc.body.textContent,/not a comprehensive incident history/);assert.match(doc.body.textContent,/No LexisNexis subscriber search/);
});

test('original receipt dates stay immutable and the preservation run is not mislabeled as acquisition',()=>{
  const chain=JSON.parse(readFileSync(path.join(OUTPUT,'evidence-chain.json')));
  assert.equal(chain.originalAcquisition.runId,'46463795204');assert.equal(chain.artifactPreservation.runId,'46464620267');
  assert.equal(evidence.provenance.referenceDate,'2026-11-17');assert.equal(scene.referenceDate,'2026-11-17');
  assert.ok(Object.values(evidence.provenance.receipts).some(r=>r.receivedAtRuntimeUtc.startsWith('2026-11-30')));
  assert.match(chain.dateDistinction,/not represented as an as-of/);
  assert.equal(chain.localVerification.rasterSha256,evidence.manifest['usgs-3dep.tif'].sha256);
});

test('published build is deterministic, bounded and all manifest hashes match the local runtime assets',()=>{
  const {manifest}=buildDalton({check:true});assert.equal(manifest.pointMarkers,5);assert.equal(manifest.unplacedEntries,20);
  let total=0;for(const [name,entry] of Object.entries(manifest.files)){const bytes=readFileSync(path.join(OUTPUT,name));assert.equal(bytes.length,entry.bytes);assert.equal(sha256(bytes),entry.sha256);total+=bytes.length;}
  assert.ok(total<12*1024*1024);assert.equal(manifest.vertices,32960);assert.equal(manifest.faces,65190);
});

test('SGV entry point and shared wiki staging include the actual DEM viewer as part of the existing collection',t=>{
  const html=readFileSync(path.join(ROOT,'public/apps/sgv-screensaver/index.html'),'utf8');assert.match(html,/\.\/dalton\/index\.html/);
  const temp=mkdtempSync(path.join(ROOT,'.cache/dalton-wiki-'));t.after(()=>rmSync(temp,{recursive:true,force:true}));
  stageWikiFieldAtlas(temp);
  for(const name of ['index.html','scene.json','dem-grid.f32','dalton-baldy.wrl','tanbark-facilities.jpg','vendor/three.module.min.js']){
    const file=path.join(temp,'field-atlas/dalton',name);assert.ok(existsSync(file));assert.equal(sha256(readFileSync(file)),sha256(readFileSync(path.join(OUTPUT,name))));
  }
});
