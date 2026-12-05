// Actual original JPX/JBIG2 PDF → saved DjVu → independent djvu-rs → saved PNG.
// No user PDF, acquired scan, conversion service, fake decoder or skipped browser.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, mkdtemp, writeFile, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import pngjs from 'pngjs';
import { scanPdfFixture, partialPdfFixture } from './fixtures-pdf-scan.mjs';
import { pdfFixture } from './fixtures-ebook.mjs';
import { inspectDjvu } from '../apps/postcard-forge/formats.js';
import { createAppLibraryServer } from '../tools/serve-reviewed-apps.mjs';
import { browserDeps, withBrowser, ROOT } from './lib-browser.mjs';
const deps = await browserDeps(); if (!deps) throw new Error('Actual locked Chromium required; no PDF regression skips.');
const base = join(ROOT, '.cache/ebook-converter'); await mkdir(base, { recursive: true });
const dir = await mkdtemp(join(base, 'pdf-regression-'));
for (const [name, bytes] of Object.entries({ 'scan.pdf':scanPdfFixture(), 'corrupt.pdf':scanPdfFixture({corrupt:true}), 'oversized.pdf':scanPdfFixture({oversized:true}), 'partial.pdf':partialPdfFixture(), 'vector.pdf':pdfFixture() })) await writeFile(join(dir,name),bytes);
const server = createAppLibraryServer(); server.listen(0,'127.0.0.1'); await once(server,'listening');
const origin = `http://127.0.0.1:${server.address().port}`, receipt=[];
async function saved(downloads,before,suffix) {
 for (let i=0;i<500;i++) { const names=await readdir(downloads),name=names.find(n=>!before.has(n)&&n.endsWith(suffix)); if(name&&!names.includes(name+'.crdownload'))return{path:join(downloads,name),bytes:await readFile(join(downloads,name))}; await delay(30); }
 assert.fail('No actual '+suffix+' download');
}
function colors(data,width,height) {
 const quadrants=Array.from({length:4},()=>({red:0,green:0,blue:0,purple:0}));
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const at=(y*width+x)*4,r=data[at],g=data[at+1],b=data[at+2],q=quadrants[(y>=height/2?2:0)+(x>=width/2?1:0)];
  if(r>150&&g<90&&b<110)q.red++;
  if(g>90&&g>r*1.4&&g>b*1.4)q.green++;
  if(b>140&&r<110&&g<130)q.blue++;
  if(r>110&&b>110&&g<100)q.purple++;
 }
 const at=(Math.floor(height/2)*width+Math.floor(width/2))*4;
 return{quadrants,center:[...data.slice(at,at+3)],width,height};
}
function checkCorners(stats,order) {
 for(const[i,color]of order.entries())assert.ok(stats.quadrants[i][color]>1000,`${color} corner ${i} survived scan, soft mask and independent decoding`);
 assert.ok(stats.center[0]>200&&stats.center[1]>80&&stats.center[1]<175&&stats.center[2]<85,'real central soft-mask hole reveals the orange vector background');
}
try { await withBrowser(deps,async browser=>{
 async function boot({blockWasm='',holdWasm=''}={}) {
  const context=await browser.createBrowserContext(),page=await context.newPage(),downloads=await mkdtemp(join(dir,'downloads-')),errors=[],external=[],missing=[],blocked=[];
  let held=null,holdOnce=Boolean(holdWasm);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))missing.push(r.url());});
  await page.setRequestInterception(true);
  page.on('request',request=>{
   if(/^https?:/u.test(request.url())&&new URL(request.url()).origin!==origin){external.push(request.url());void request.abort();}
   else if(blockWasm&&request.url().endsWith('/'+blockWasm)){blocked.push(blockWasm);void request.abort();}
   else if(holdOnce&&request.url().endsWith('/'+holdWasm)){holdOnce=false;held=request;}
   else void request.continue();
  });
  await page.evaluateOnNewDocument(()=>{
   globalThis.__writes=0;globalThis.__pdfStarted=0;globalThis.__pdfLive=0;
   const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...args){__writes++;return set.apply(this,args);};
   const NativeWorker=globalThis.Worker;
   globalThis.Worker=class extends NativeWorker{
    constructor(url,options){super(url,options);this.isPdf=String(url).includes('/pdf.worker.');if(this.isPdf){__pdfStarted++;__pdfLive++;}}
    terminate(){if(this.isPdf){__pdfLive--;this.isPdf=false;}return super.terminate();}
   };
  });
  await(await page.createCDPSession()).send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:context.id,downloadPath:downloads});
  await page.setViewport({width:1400,height:1000,deviceScaleFactor:1.75,isMobile:true,hasTouch:true});await page.goto(origin+'/apps/djvu-reader/index.html',{waitUntil:'networkidle0'});await page.waitForSelector('#ebookFormats tr');
  async function start(name){await(await page.$('#ebookInput')).uploadFile(join(dir,name));await page.click('#ebookConvert');}
  async function finish(){await page.waitForFunction(()=>['ready','error'].includes(document.getElementById('ebookStatus').dataset.state),{timeout:60000});return page.$eval('#ebookStatus',n=>({state:n.dataset.state,text:n.textContent}));}
  return{page,downloads,blocked,start,finish,release(){if(held){void held.continue().catch(()=>{});held=null;}},async run(name){await start(name);return finish();},async close(){try{assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(missing,[]);assert.equal(await page.evaluate(()=>__writes),0);}finally{if(held)void held.continue().catch(()=>{});await context.close();}}};
 }
 async function ready(page,n){await page.waitForFunction(index=>document.getElementById('status').textContent===`Page ${index} of 2 rendered locally.`,{timeout:30000},n);}
 async function canvasColors(page){return page.$eval('#pageCanvas',canvas=>{
  const {width,height}=canvas,data=canvas.getContext('2d').getImageData(0,0,width,height).data;
  const quadrants=Array.from({length:4},()=>({red:0,green:0,blue:0,purple:0}));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const at=(y*width+x)*4,r=data[at],g=data[at+1],b=data[at+2],q=quadrants[(y>=height/2?2:0)+(x>=width/2?1:0)];
   if(r>150&&g<90&&b<110)q.red++;if(g>90&&g>r*1.4&&g>b*1.4)q.green++;if(b>140&&r<110&&g<130)q.blue++;if(r>110&&b>110&&g<100)q.purple++;
  }
  const at=(Math.floor(height/2)*width+Math.floor(width/2))*4;
  return{quadrants,center:[...data.slice(at,at+3)],width,height};
 });}
 await test('large original JPX plus real JBIG2 soft mask preserves every corner on both rotated saved/reopened DjVu pages and exported PNG',async()=>{
  const r=await boot(),p=r.page;
  try{
   const result=await r.run('scan.pdf');assert.equal(result.state,'ready',result.text);
   await p.waitForFunction(()=>__pdfLive===0);assert.equal(await p.evaluate(()=>__pdfStarted),1);
   const before=new Set(await readdir(r.downloads));await p.click('#ebookSave');const out=await saved(r.downloads,before,'.djvu');
   const info=inspectDjvu(out.bytes.buffer.slice(out.bytes.byteOffset,out.bytes.byteOffset+out.bytes.byteLength));assert.deepEqual(info,[{width:900,height:1350,dpi:150},{width:900,height:1350,dpi:150}]);
   // Open the actual downloaded bytes via the file picker, not the in-memory output.
   await(await p.$('#fileInput')).uploadFile(out.path);await ready(p,1);const first=await canvasColors(p);checkCorners(first,['red','green','blue','purple']);
   await p.click('#nextButton');await ready(p,2);const second=await canvasColors(p);checkCorners(second,['blue','red','purple','green']);
   const pngBefore=new Set(await readdir(r.downloads));await p.click('#exportButton');const png=await saved(r.downloads,pngBefore,'.png'),decoded=pngjs.PNG.sync.read(png.bytes);checkCorners(colors(decoded.data,decoded.width,decoded.height),['blue','red','purple','green']);
   assert.equal(await p.evaluate(()=>globalThis.__ebookScript),undefined);
   // A small viewport must pan to the actual bottom/right, not just clip a page.
   await p.setViewport({width:320,height:800,deviceScaleFactor:1.75,isMobile:true,hasTouch:true});await p.select('#zoomSelect','2');await ready(p,2);
   const pan=await p.$eval('#viewport',v=>{v.scrollLeft=v.scrollWidth;v.scrollTop=v.scrollHeight;const c=document.getElementById('pageCanvas').getBoundingClientRect(),r=v.getBoundingClientRect();return{right:c.right<=r.right+1,bottom:c.bottom<=r.bottom+1,scrolledX:v.scrollLeft>0,scrolledY:v.scrollTop>0};});
   assert.deepEqual(pan,{right:true,bottom:true,scrolledX:true,scrolledY:true});
   await p.select('#zoomSelect','fit');await ready(p,2);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await p.screenshot({path:join(dir,'mobile-reader.png'),fullPage:true});receipt.push({kind:'original-JPX-JBIG2-saved-reopened',pages:2,bytes:out.bytes.length,first,second,pngBytes:png.bytes.length,mobilePan:pan});
  }finally{await r.close();}
 });
 await test('an oversized non-reducible image on page 2 discards the already encoded page 1; corrupt and over-bound JPX never save partial output',async()=>{
  const r=await boot(),p=r.page;
  try{
   for(const name of ['partial.pdf','corrupt.pdf','oversized.pdf']){
    const result=await r.run(name);assert.equal(result.state,'error',name+': '+result.text);assert.match(result.text,/partial output|bounded scan policy/u);
    assert.equal(await p.$eval('#ebookSave',n=>n.disabled),true);assert.equal(await p.$eval('#ebookView',n=>n.disabled),true);
    if(name==='partial.pdf')assert.equal(await p.$eval('#ebookProgress',n=>n.value),1,'a successful first page cannot turn into a truncated successful book');
    await p.waitForFunction(()=>__pdfLive===0);
   }
   const recovered=await r.run('scan.pdf');assert.equal(recovered.state,'ready',recovered.text);await p.waitForFunction(()=>__pdfLive===0);
   assert.equal((await readdir(r.downloads)).length,0,'no failed conversion initiates any download');
  }finally{await r.close();}
 });
 await test('missing native large-mask WASM fails visibly instead of falling back to a full-size JS mask or dropping it',async()=>{
  const r=await boot({blockWasm:'jbig2.wasm'}),p=r.page;
  try{const result=await r.run('scan.pdf');assert.equal(result.state,'error',result.text);assert.match(result.text,/bounded one-bit PDF decoder failed/u);assert.ok(r.blocked.length>0);assert.equal(await p.$eval('#ebookSave',n=>n.disabled),true);await p.waitForFunction(()=>__pdfLive===0);}finally{await r.close();}
 });
 await test('cancelling a real PDF worker during held codec loading terminates it and cannot commit stale output over a later conversion',async()=>{
  const r=await boot({holdWasm:'openjpeg.wasm'}),p=r.page;
  try{
   const requested=p.waitForRequest(request=>request.url().endsWith('/openjpeg.wasm'));await r.start('scan.pdf');await requested;
   assert.equal(await p.evaluate(()=>__pdfLive),1);await p.click('#ebookCancel');await p.waitForFunction(()=>__pdfLive===0);r.release();
   assert.match(await p.$eval('#ebookStatus',n=>n.textContent),/cancelled/u);assert.equal(await p.$eval('#ebookSave',n=>n.disabled),true);
   const next=await r.run('vector.pdf');assert.equal(next.state,'ready',next.text);assert.match(next.text,/1 DjVu page/u);await p.waitForFunction(()=>__pdfLive===0);assert.equal(await p.evaluate(()=>__pdfStarted),2);
  }finally{await r.close();}
 });
 });
} finally { await new Promise(resolve=>server.close(resolve));await writeFile(join(dir,'receipt.json'),JSON.stringify({schema:1,scope:'Original synthetic PDF/DjVu browser proof only; no supplied document or physical Android acceptance',results:receipt},null,2)+'\n'); }
