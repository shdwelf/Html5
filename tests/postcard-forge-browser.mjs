// SPDX-License-Identifier: GPL-2.0-only
// Real Chromium, real imports/downloads and an extracted offline package.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir,mkdtemp,readFile,readdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { unzipSync } from 'fflate';
import { inspectDjvu } from '../apps/postcard-forge/formats.js';
import { browserDeps,withBrowser,serve,ROOT } from './lib-browser.mjs';
const deps=await browserDeps();if(!deps)throw new Error('Actual locked Chromium is required, not skipped.');
const directory=join(ROOT,'.cache/postcard-forge/browser'),unpacked=join(directory,'unpacked');await mkdir(directory,{recursive:true});
for(const[name,b]of Object.entries(unzipSync(await readFile(join(ROOT,'postcard-forge.xdc'))))){assert.ok(!name.includes('..')&&!name.startsWith('/'));await mkdir(join(unpacked,name,'..'),{recursive:true});await writeFile(join(unpacked,name),b);}
const {server,port}=await serve(ROOT),origin=`http://127.0.0.1:${port}`;
async function field(p,id,value){await p.$eval('#'+id,(node,value)=>{node.value=value;node.dispatchEvent(new Event('input',{bubbles:true}));},value);}
async function downloaded(dir,before,suffix){for(let n=0;n<1000;n++){const files=await readdir(dir),name=files.find(x=>!before.has(x)&&x.endsWith(suffix));if(name&&!files.includes(name+'.crdownload'))return{path:join(dir,name),bytes:await readFile(join(dir,name)),name};await delay(30);}assert.fail('No completed actual download: '+suffix);}
const notes=[];
try{await withBrowser(deps,async browser=>{
 async function boot(extracted=false){
  const context=await browser.createBrowserContext(),p=await context.newPage(),errors=[],external=[],missing=[];
  const downloads=await mkdtemp(join(directory,'downloads-')),session=await p.createCDPSession();await session.send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:context.id,downloadPath:downloads});
  p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))missing.push(r.url());});await p.setRequestInterception(true);p.on('request',r=>{if(/^https?:/u.test(r.url())&&new URL(r.url()).origin!==origin){external.push(r.url());void r.abort();}else void r.continue();});
  await p.evaluateOnNewDocument(()=>{globalThis.__writes=0;const write=Storage.prototype.setItem;Storage.prototype.setItem=function(...args){globalThis.__writes++;return write.apply(this,args);};});
  await p.setViewport({width:1440,height:1000});const url=origin+(extracted?'/.cache/postcard-forge/browser/unpacked/':'/apps/postcard-forge/')+'index.html';await p.goto(url,{waitUntil:'networkidle0'});await p.waitForFunction(()=>document.body.dataset.ready==='true');
  return{p,downloads,async save(button,suffix){const before=new Set(await readdir(downloads));await p.click('#'+button);return downloaded(downloads,before,suffix);},async close(){assert.equal(await p.evaluate(()=>globalThis.__writes),0,'no persistent storage writes');assert.deepEqual(errors,[],'no uncaught page errors');assert.deepEqual(external,[],'no remote requests');assert.deepEqual(missing,[],'complete local runtime');await context.close();}};
 }
 await test('studio edits ten SVG templates, bounded captions, address side, filters and mobile layout',async()=>{
  const r=await boot(),p=r.p;try{
   assert.equal(await p.$$eval('[data-template]',n=>n.length),10);await p.click('[data-category="Classic"]');assert.equal(await p.$$eval('[data-template]',n=>n.length),3);await p.click('[data-template="airmail"]');await field(p,'caption','A real local hello & <script>');assert.match(await p.$eval('#artboard',n=>n.textContent),/A real local hello/u);assert.equal(await p.$('#artboard script'),null);
   await p.$eval('#artboard [data-move]',node=>node.focus());await p.keyboard.press('ArrowUp');assert.equal(await p.$eval('#artboard [data-layer="caption"] text',n=>Number(n.getAttribute('y'))),311);
   const box=await(await p.$('#artboard [data-move]')).boundingBox();await p.mouse.move(box.x+20,box.y+15);await p.mouse.down();await p.mouse.move(box.x+65,box.y-12,{steps:4});await p.mouse.up();assert.ok(await p.$eval('#artboard [data-layer="caption"] text',n=>Number(n.getAttribute('x'))>32));
   await p.click('#backSide');for(const[id,value]of Object.entries({recipient:'Synthetic example',street:'123 Example Road',city:'Example',state:'CA',zip:'91740',message:'W'.repeat(31)}))await field(p,id,value);assert.match(await p.$eval('#addressStatus',n=>n.textContent),/not USPS verified/u);assert.equal(await p.$$eval('[data-layer="barcode-clear-zone"]',n=>n.length),1);
   await field(p,'message','overflow\n'.repeat(15));assert.match(await p.$eval('#messageWarning',n=>n.textContent),/exceeds/u);await field(p,'message','A small message.');
   await p.screenshot({path:join(directory,'back-desktop.png'),fullPage:true});await p.click('#frontSide');await p.setViewport({width:390,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await p.select('#templateSelect','night');assert.match(await p.$eval('#caption',n=>n.value),/Under the same sky/u);await p.screenshot({path:join(directory,'studio-mobile.png'),fullPage:true});
  }finally{await r.close();}
 });
 await test('real PNG/JPEG/WebP imports, plaintext project readback and malformed replacement preserve the workspace',async()=>{
  const r=await boot(),p=r.p;try{
   for(const[type,extension]of[['image/png','png'],['image/jpeg','jpg'],['image/webp','webp']]){
    const encoded=await p.evaluate(type=>{const c=document.createElement('canvas');c.width=150;c.height=100;const x=c.getContext('2d');x.fillStyle='#ffcc88';x.fillRect(0,0,150,100);return c.toDataURL(type).split(',')[1];},type),path=join(directory,'synthetic.'+extension);await writeFile(path,Buffer.from(encoded,'base64'));await(await p.$('#artFile')).uploadFile(path);await p.waitForFunction(()=>!document.getElementById('removeArt').hidden);
    // Wait for the actual selected file, not merely the prior image layer.
    await p.waitForFunction(name=>document.getElementById('imageStatus').textContent.includes(name),{},'synthetic.'+extension);assert.match(await p.$eval('#artboard image',n=>n.getAttribute('href')),/^data:image\/png;base64,/u);
   }
   await field(p,'caption','Saved project fixture');const saved=await r.save('saveProject','.json'),project=JSON.parse(saved.bytes);assert.equal(project.caption,'Saved project fixture');assert.match(project.image,/^data:image\/png;base64,/u);
   await field(p,'caption','Changed fixture');await(await p.$('#projectFile')).uploadFile(saved.path);await p.waitForFunction(()=>document.getElementById('caption').value==='Saved project fixture');
   const malicious=join(directory,'malformed.project.json');await writeFile(malicious,JSON.stringify({...project,image:'https://example.invalid/tracker.png'}));await(await p.$('#projectFile')).uploadFile(malicious);await p.waitForFunction(()=>document.getElementById('operationStatus').classList.contains('error'));assert.equal(await p.$eval('#caption',n=>n.value),'Saved project fixture');
   const bad=join(directory,'active.svg');await writeFile(bad,'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');await(await p.$('#artFile')).uploadFile(bad);await p.waitForFunction(()=>document.getElementById('operationStatus').textContent.includes('Active SVG'));assert.equal(await p.$eval('#imageStatus',n=>n.textContent.includes('synthetic.webp')),true);
  }finally{await r.close();}
 });
 await test('actual SVG, 300-DPI PNG, two-page RGB PDF and bleed downloads have the promised sizes',async()=>{
  const r=await boot(),p=r.p;try{
   await p.select('#exportFormat','svg');const svg=await r.save('exportCard','.svg');assert.match(svg.bytes.toString(),/width="6in" height="4in"/u);assert.doesNotMatch(svg.bytes.toString(),/data-guide|data-move/u);
   await p.select('#exportFormat','png');const png=await r.save('exportCard','.png');assert.equal(png.bytes.readUInt32BE(16),1800);assert.equal(png.bytes.readUInt32BE(20),1200);
   await p.select('#exportFormat','pdf');const pdf=await r.save('exportCard','.pdf');assert.match(pdf.bytes.toString('latin1'),/\/MediaBox \[0 0 432 288\]/u);assert.match(pdf.bytes.toString('latin1'),/\/Count 2/u);notes.push({kind:'trim-pdf',path:pdf.path,bytes:pdf.bytes.length});
   await p.click('#bleed');const bleed=await r.save('exportCard','.pdf');assert.match(bleed.bytes.toString('latin1'),/\/MediaBox \[0 0 450 306\]/u);assert.match(bleed.bytes.toString('latin1'),/\/TrimBox \[9 9 441 297\]/u);notes.push({kind:'bleed-pdf',path:bleed.path,bytes:bleed.bytes.length});
   await p.select('#exportFormat','png');const bleedPng=await r.save('exportCard','.png');assert.equal(bleedPng.bytes.readUInt32BE(16),1875);assert.equal(bleedPng.bytes.readUInt32BE(20),1275);
  }finally{await r.close();}
 });
 await test('full-resolution two-page DjVu export round-trips actual INFO DPI, page selection and local reimport',async()=>{
  const r=await boot(),p=r.p;try{
   await p.select('#exportFormat','djvu');const file=await r.save('exportCard','.djvu'),buffer=file.bytes.buffer.slice(file.bytes.byteOffset,file.bytes.byteOffset+file.bytes.byteLength);assert.deepEqual(inspectDjvu(buffer),[{width:1800,height:1200,dpi:300},{width:1800,height:1200,dpi:300}]);notes.push({kind:'two-page-djvu',path:file.path,bytes:file.bytes.length});
   await(await p.$('#artFile')).uploadFile(file.path);await p.waitForFunction(()=>!document.getElementById('pageSelector').hidden,{timeout:90000});assert.equal(await p.$eval('#djvuPage',n=>n.max),'2');assert.match(await p.$eval('#operationStatus',n=>n.textContent),/DjVu page 1\/2.*300 DPI/u);await field(p,'djvuPage','2');await p.click('#useDjvuPage');await p.waitForFunction(()=>document.getElementById('operationStatus').textContent.includes('DjVu page 2/2'),{timeout:90000});
   const decoded=await p.evaluate(async()=>{const {decodeDjvu,encodeDjvu,inspectDjvu}=await import('./formats.js'),c=document.createElement('canvas');c.width=120;c.height=80;const x=c.getContext('2d');x.fillStyle='#d52c21';x.fillRect(0,0,120,80);const a=document.createElement('canvas');a.width=120;a.height=80;const y=a.getContext('2d');y.fillStyle='#1f30ce';y.fillRect(0,0,120,80);const b=await encodeDjvu([c,a]),one=await decodeDjvu(b,1),two=await decodeDjvu(b,2);const sample=c=>Array.from(c.getContext('2d').getImageData(60,40,1,1).data);let missing=false;try{await decodeDjvu(b,3);}catch{missing=true;}let malformed=false;try{await decodeDjvu(new TextEncoder().encode('not djvu').buffer);}catch{malformed=true;}return{one:sample(one.canvas),two:sample(two.canvas),missing,malformed,infos:inspectDjvu(b)};});assert.ok(decoded.one[0]>decoded.one[2]+80);assert.ok(decoded.two[2]>decoded.two[0]+80);assert.equal(decoded.missing,true);assert.equal(decoded.malformed,true);
  }finally{await r.close();}
 });
 await test('cancellation and edits cannot complete stale DjVu downloads',async()=>{
  const r=await boot(),p=r.p;try{
   await p.select('#exportFormat','djvu');const before=await readdir(r.downloads);await p.click('#exportCard');await p.click('#cancelOperation');await delay(500);assert.equal(await p.$eval('#exportCard',n=>n.disabled),false);assert.match(await p.$eval('#operationStatus',n=>n.textContent),/cancelled/u);assert.deepEqual(await readdir(r.downloads),before);
   const state=await p.evaluate(async()=>{const {encodeDjvu}=await import('./formats.js'),c=document.createElement('canvas');c.width=200;c.height=100;const abort=new AbortController();abort.abort();try{await encodeDjvu([c],{signal:abort.signal});return'bad';}catch(e){return e.name;}});assert.equal(state,'AbortError');
  }finally{await r.close();}
 });
 await test('extracted XDC has functional original stationery, local reference counts, search links and no remote traffic',async()=>{
  const r=await boot(true),p=r.p;try{
   await p.evaluate(()=>{location.hash='stationery';});await p.waitForSelector('#sheetPreview svg');assert.equal(await p.$$eval('[data-sheet]',n=>n.length),6);assert.equal(await p.$$eval('#letterDownloads a',n=>n.length),22);await p.click('[data-sheet="cipher-wheel"]');const svg=await r.save('sheetSvg','.svg');assert.match(svg.bytes.toString(),/width="8.5in" height="11in"/u);const pdf=await r.save('sheetPdf','.pdf');assert.match(pdf.bytes.toString('latin1'),/\/MediaBox \[0 0 612 792\]/u);notes.push({kind:'letter-pdf',path:pdf.path,bytes:pdf.bytes.length});
   await p.evaluate(()=>{location.hash='atlas';});await p.waitForSelector('#datasets .dataset');assert.equal(await p.$$eval('#datasets .dataset',n=>n.length),15);await field(p,'datasetFilter','Lidar');assert.ok(await p.$$eval('#datasets .dataset',n=>n.length)<15);
   await p.evaluate(()=>{location.hash='postage';});await p.waitForSelector('#rateCards .rate-card');assert.equal(await p.$$eval('#rateCards .rate-card',n=>n.length),3);assert.match(await p.$eval('#eddmResult',n=>n.textContent),/too small/u);
   await p.evaluate(()=>{location.hash='sources';});await field(p,'researchQuery','a & b ?');assert.match(await p.$eval('#researchLinks a',n=>n.href),/a%20%26%20b%20%3F/u);await p.setViewport({width:320,height:800});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await p.evaluate(()=>{location.hash='studio';});await p.setViewport({width:1440,height:1000});await p.screenshot({path:join(directory,'studio-desktop.png'),fullPage:true});
  }finally{await r.close();}
 });
});}finally{await new Promise(resolve=>server.close(resolve));await writeFile(join(directory,'downloads-receipt.json'),JSON.stringify({schema:1,evidence:'Real Chromium downloads, synthetic local content only; not native/printer/postal/GEE acceptance',files:notes},null,2)+'\n');}
