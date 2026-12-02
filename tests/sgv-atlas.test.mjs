import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { VRMLLoader } from 'three/examples/jsm/loaders/VRMLLoader.js';
import { COLLECTION, SCENES, SOURCES } from '../js/sgv-collection.js';
import { MAPS, sceneSvg, mapSvg } from '../js/sgv-illustrations.js';
import { contourHeartSvg } from '../js/studio-field.js';
import { inspectDjvu, checkedPageIndex, renderPlan, MAX_NATIVE_PIXELS, MAX_RENDER_PIXELS, MAX_RENDER_EDGE } from '../public/apps/djvu-reader/reader-core.js';
import { stageWikiFieldAtlas } from '../tools/wikiinajar/stage-field-atlas.mjs';
import { mimeFor, exclusionReason } from '../tools/wiki-workspace/catalog.mjs';
import { buildCatalog } from '../scripts/build-html5-offline-launcher-assets.mjs';
import { browserCatalog, buildBrowserCatalog } from '../scripts/build-html5-browser-catalog.mjs';
const ROOT=path.resolve(import.meta.dirname,'..');
mkdirSync(path.join(ROOT,'.cache'),{recursive:true});
const read=name=>readFileSync(path.join(ROOT,name));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const artifact=read('assets/sgv/'+COLLECTION.djvu);
const manifest=JSON.parse(read('assets/sgv/atlas-manifest.json'));

test('actual illustrated DJVM and both local app copies match the published eight-page manifest',()=>{
  assert.equal(inspectDjvu(new Uint8Array(artifact)).kind,'DJVM');
  assert.equal(artifact.length,manifest.bytes);assert.equal(hash(artifact),manifest.sha256);
  assert.equal(manifest.pageCount,8);assert.deepEqual(manifest.pages.map(p=>p.id),[...SCENES.map(s=>s.id),...MAPS.map(m=>m.id),'bibliography']);
  for(const app of ['sgv-screensaver','djvu-reader'])assert.equal(hash(read(`public/apps/${app}/${COLLECTION.djvu}`)),manifest.sha256);
  assert.match(manifest.encoder,/c44.*djvm/);assert.match(manifest.encoderSource,/5fb9bfc934cb153ff9babe34073d0683dcab5d9a/);
});

for(const variant of ['scalar','simd128'])test(`${variant} WASM decodes every real atlas page into nonempty color pixels`,async()=>{
  const base='../tools/wikiinajar/public/skins/default/djvu-rs/';
  const decoder=await import(base+variant+'/djvu_rs.js');
  await decoder.default(new Uint8Array(read(`tools/wikiinajar/public/skins/default/djvu-rs/${variant}/djvu_rs_bg.wasm`)));
  const doc=decoder.WasmDocument.from_bytes(new Uint8Array(artifact));
  try{assert.equal(doc.page_count(),8);const digests=new Set();
    for(let i=0;i<8;i++){const page=doc.page(i);try{assert.equal(page.dpi(),150);const w=page.width_at(72),h=page.height_at(72),rgba=page.render(72);assert.equal(w,720);assert.equal(h,576);assert.equal(rgba.length,w*h*4);let ink=0,chromatic=0;for(let p=0;p<rgba.length;p+=4){if(rgba[p]+rgba[p+1]+rgba[p+2]<600)ink++;if(Math.max(rgba[p],rgba[p+1],rgba[p+2])-Math.min(rgba[p],rgba[p+1],rgba[p+2])>20)chromatic++;}assert.ok(ink>500,`page ${i+1} has image marks`);assert.ok(chromatic>500,`page ${i+1} has color content`);digests.add(hash(rgba));}finally{page.free();}}
    assert.equal(digests.size,8,'distinct illustrated pages, not duplicate placeholders');
  }finally{doc.free();}
});

test('reader rejects wrong signatures, truncated chunks, absent/indirect directories and invalid page numbers',()=>{
  for(const bytes of [new Uint8Array(),new Uint8Array(16),new Uint8Array(artifact.subarray(0,30))])assert.throws(()=>inspectDjvu(bytes));
  const indirect=new Uint8Array(artifact);assert.equal(String.fromCharCode(...indirect.subarray(16,20)),'DIRM');indirect[24]&=0x7f;assert.throws(()=>inspectDjvu(indirect),/Indirect/);
  const noDirectory=new Uint8Array(artifact);noDirectory.set(new TextEncoder().encode('TEST'),16);assert.throws(()=>inspectDjvu(noDirectory),/directory is missing/);
  const hugeChunk=new Uint8Array(artifact);hugeChunk.fill(255,20,24);assert.throws(()=>inspectDjvu(hugeChunk),/chunk is truncated/);
  for(const index of [-1,8,0.5,Infinity,NaN])assert.throws(()=>checkedPageIndex(index,8));assert.equal(checkedPageIndex('7',8),7);
});

test('reader limits both native-size work and output pixels while preserving requested CSS zoom',()=>{
  const fit=renderPlan({width72:720,height72:576,nativeDpi:150,fitWidth:900});assert.equal(fit.cssWidth,900);assert.equal(fit.capped,false);
  const capped=renderPlan({width72:1000,height72:1000,nativeDpi:150,fitWidth:3000});assert.equal(capped.capped,true);
  const w=1000*capped.dpi/72;assert.ok(w<=MAX_RENDER_EDGE);assert.ok(w*w<=MAX_RENDER_PIXELS+.01);
  assert.throws(()=>renderPlan({width72:10000,height72:10000,nativeDpi:72}),/80-megapixel/);assert.equal(MAX_NATIVE_PIXELS,80_000_000);
  for(const value of [0,-1,NaN,Infinity])assert.throws(()=>renderPlan({width72:value,height72:200,nativeDpi:150}));
  assert.throws(()=>renderPlan({width72:720,height72:576,nativeDpi:150,zoom:'9'}),/Unsupported zoom/);
});

test('field studies cite existing sources, mark introduced parrots, and keep source geography/affiliations qualified',()=>{
  assert.equal(SCENES.length,5);assert.equal(MAPS.length,2);assert.equal(new Set(SOURCES.map(s=>s.id)).size,SOURCES.length);
  for(const scene of SCENES){assert.ok(scene.plants.length&&scene.animals.length);for(const id of scene.sources)assert.ok(SOURCES.some(s=>s.id===id));}
  assert.match(SCENES.find(s=>s.id==='parrots').status,/INTRODUCED/);
  assert.match(SOURCES.find(s=>s.id==='S07').note,/exact Swinney entry has not been verified/);
  assert.match(SOURCES.find(s=>s.id==='S06').note,/Does not establish a Humboldt affiliation/);
  assert.match(read('docs/san-gabriel-valley-field-atlas.md').toString(),/Castle Park, not Medieval Times/);
});

test('all original scene/map/heart SVGs are self-contained well-formed vector documents',()=>{
  for(const svg of [...SCENES.map(s=>sceneSvg(s.id)),...MAPS.map(m=>mapSvg(m.id)),contourHeartSvg()]){
    const doc=new JSDOM(svg,{contentType:'image/svg+xml'}).window.document;
    assert.equal(doc.documentElement.localName,'svg');assert.ok(doc.querySelector('title'));
    assert.equal(doc.querySelectorAll('script,foreignObject,image,iframe').length,0);
    for(const node of doc.querySelectorAll('*'))for(const attr of node.attributes)assert.ok(!/^on/i.test(attr.name)&&(attr.name==='xmlns'||!/^https?:/.test(attr.value)));
  }
  const heart=contourHeartSvg({ink:'"/><script>alert(1)</script>',rings:999,variant:42});assert.doesNotMatch(heart,/<script/);assert.match(heart,/not Leonard Cohen's Unified Heart/);assert.equal((heart.match(/stroke-opacity=/g)||[]).length,12);
  assert.equal(contourHeartSvg({variant:0}),contourHeartSvg({variant:0}));assert.notEqual(contourHeartSvg({variant:0}),contourHeartSvg({variant:1}));
});

test('genuine VRML97 parses with Three r170 VRMLLoader and contains the same terrain faces as the browser model',()=>{
  const model=JSON.parse(read('public/apps/azusa-canyon/scene.json'));const wrl=read('public/apps/azusa-canyon/azusa-canyon-gateway-morris.wrl').toString();
  assert.match(wrl,/^#VRML V2\.0 utf8/);assert.match(wrl,/CONCEPTUAL.*NOT SURVEYED/);assert.doesNotMatch(wrl,/Inline\s*\{|ImageTexture\s*\{/);
  const scene=new VRMLLoader().parse(wrl,'');const terrain=scene.getObjectByName('authored_terrain');assert.ok(terrain?.isMesh);
  assert.equal(model.meshes[0].positions.length/3,3036);assert.equal(model.meshes[0].indices.length/3,5850);
  assert.equal(terrain.geometry.attributes.position.count/3,5850);
  for(const mesh of model.meshes){assert.equal(mesh.positions.length%3,0);assert.equal(mesh.indices.length%3,0);assert.ok(mesh.positions.every(Number.isFinite));assert.ok(mesh.indices.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.positions.length/3));}
  assert.match(model.coordinateSystem,/arbitrary/);assert.match(model.method,/No DEM/);
  assert.equal(mimeFor('map.svg'),'image/svg+xml');assert.equal(mimeFor('canyon.wrl'),'model/vrml');
});

test('shared wiki staging carries the actual atlas, both maps and three complete local companions',t=>{
  const tmp=mkdtempSync(path.join(ROOT,'.cache/sgv-wiki-test-'));t.after(()=>rmSync(tmp,{recursive:true,force:true}));
  assert.equal(stageWikiFieldAtlas(tmp).sha256,manifest.sha256);
  assert.equal(hash(readFileSync(path.join(tmp,'media',COLLECTION.djvu))),manifest.sha256);
  for(const dir of ['field-atlas','djvu-reader'])assert.equal(existsSync(path.join(tmp,dir,COLLECTION.djvu)),false,'one shared atlas payload');
  assert.match(readFileSync(path.join(tmp,'djvu-reader/reader.js'),'utf8'),/openBundled\("\.\.\/media\/san-gabriel-valley-field-atlas\.djvu"\)/u);
  assert.ok(existsSync(path.join(tmp,'djvu-reader/ebook/djvu-corresponding-source.zip')),'GPL corresponding source travels with the encoder');
  for(const file of ['media/valley-map.svg','media/canyon-map.svg','field-atlas/companion.html','djvu-reader/decoder.worker.js','djvu-reader/vendor/djvu-rs/scalar/djvu_rs_bg.wasm','azusa-canyon/vendor/three.module.min.js','azusa-canyon/azusa-canyon-gateway-morris.wrl'])assert.ok(existsSync(path.join(tmp,file)),file);
  const wiki=read('wikiinajar.html').toString();assert.match(wiki,/"San Gabriel Valley Field Atlas":/);assert.match(wiki,/if\(name==="san-gabriel-valley-field-atlas\.djvu"\)return/);
  assert.ok(exclusionReason('artifacts/sgv/wiki.in.a.jar'),'delivery must not recursively include itself in a repository vault');
});

test('library integration has 106 unique public/110 network/2 private apps, with GodEye and SDR only in network',()=>{
  assert.equal(buildCatalog('public').length,106);assert.equal(buildCatalog('network').length,110);assert.equal(buildCatalog('private').length,2);
  for(const slug of ['sgv-screensaver','djvu-reader','azusa-canyon','vincennes-command-viewer','haiku-workbench'])assert.ok(buildCatalog('public').some(a=>a.slug===slug));
  assert.ok(!buildCatalog('public').some(a=>['zen-wallet','bip39-haiku','haikuie'].includes(a.slug)),'legacy brands are aliases, not distinct apps');
  assert.ok(!buildCatalog('public').some(a=>a.slug==='godseye'));assert.ok(buildCatalog('network').some(a=>a.slug==='godseye'));
  assert.equal(browserCatalog('network').apps.find(a=>a.slug==='godseye').href,'../network-apps/godseye/index.html');
  assert.ok(!buildCatalog('public').some(a=>a.slug==='sdr-workbench'));
  assert.equal(browserCatalog('network').apps.find(a=>a.slug==='sdr-workbench').href,'../network-apps/sdr-workbench/index.html');
  assert.equal(buildBrowserCatalog({check:true}),106);
});
