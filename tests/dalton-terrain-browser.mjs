// Real Chromium + SwiftShader. Uses the retained USGS raster, never a synthetic
// landscape. Every external request is denied. Corruption/WebGL failures below
// are deliberate negative tests, not the normal viewer data path.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { browserDeps, withBrowser, ROOT } from './lib-browser.mjs';
import { createAppLibraryServer } from '../tools/serve-reviewed-apps.mjs';
const deps=await browserDeps();if(!deps)throw new Error('Pinned Chromium dependencies are required; no browser tests are skipped.');
const OUTPUT=path.join(ROOT,'public/apps/sgv-screensaver/dalton');
const evidence=path.join(ROOT,'.cache/dalton-research/browser-tests');mkdirSync(evidence,{recursive:true});
const manifest=JSON.parse(readFileSync(path.join(OUTPUT,'manifest.json')));
const scene=JSON.parse(readFileSync(path.join(OUTPUT,'scene.json')));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const server=createAppLibraryServer(OUTPUT);
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let browser;
async function boot({mobile=false,noWebgl=false,corrupt=false,missing=false,fastTour=false,hashLocation=''}={}){
  const context=await browser.createBrowserContext(),page=await context.newPage();
  const external=[],errors=[],csp=[],badResponses=[];
  await page.setViewport(mobile?{width:390,height:844}:{width:1440,height:1050});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.endsWith('/favicon.ico'))badResponses.push([r.status(),r.url()]);});
  await page.evaluateOnNewDocument((noWebgl,fastTour)=>{
    window.__csp=[];document.addEventListener('securitypolicyviolation',event=>window.__csp.push([event.effectiveDirective,event.blockedURI]));
    if(noWebgl){const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:get.call(this,type,...args);};}
    if(fastTour){const interval=window.setInterval.bind(window);window.setInterval=(fn,ms,...args)=>interval(fn,ms===18000?1200:ms,...args);}
  },noWebgl,fastTour);
  await page.setRequestInterception(true);page.on('request',request=>{
    const u=new URL(request.url());
    if(/^https?:$/.test(u.protocol)&&u.origin!==origin){external.push(u.href);void request.abort();return;}
    if(u.pathname==='/favicon.ico'){void request.respond({status:204});return;}
    if(u.pathname==='/dem-grid.f32'&&(corrupt||missing)){
      if(missing){void request.respond({status:404,body:'Deliberately missing in negative test'});return;}
      const bytes=Buffer.from(readFileSync(path.join(OUTPUT,'dem-grid.f32')));bytes[0]^=1;
      void request.respond({status:200,contentType:'application/octet-stream',body:bytes});return;
    }
    void request.continue();
  });
  await page.goto(origin+'/index.html'+hashLocation,{waitUntil:'load'});
  await page.waitForFunction(()=>document.body.dataset.ready,{timeout:30000});
  return {page,context,async close(){
    try{assert.deepEqual(errors,[],'no uncaught runtime exceptions');assert.deepEqual(external,[],'no fonts, feeds, analytics or cross-app runtime dependencies');assert.deepEqual(await page.evaluate(()=>window.__csp||[]),csp,'normal local use obeys CSP');if(!missing)assert.deepEqual(badResponses,[],'every local runtime asset exists');else assert.equal(badResponses.length,1);}
    finally{await context.close();}
  }};
}
async function frames(page){const n=await page.evaluate(()=>Number(document.body.dataset.frames||0));await page.waitForFunction(n=>Number(document.body.dataset.frames)>n+2,{timeout:15000},n);}
async function actualDownload(page,selector){
  const destination=mkdtempSync(path.join(evidence,'download-')),session=await browser.target().createCDPSession();
  await session.send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:page.browserContext().id,downloadPath:destination,eventsEnabled:true});
  let timeout,name,guid;
  const finished=new Promise((resolve,reject)=>{
    timeout=setTimeout(()=>reject(new Error('Expected an actual completed browser download')),20000);
    session.on('Browser.downloadWillBegin',event=>{name=event.suggestedFilename;guid=event.guid;});
    session.on('Browser.downloadProgress',event=>{if(guid&&event.guid!==guid)return;if(event.state==='completed')resolve();if(event.state==='canceled')reject(new Error('Browser download canceled'));});
  });
  try{await page.click(selector);await finished;assert.ok(name);return {name,bytes:readFileSync(path.join(destination,name))};}
  finally{clearTimeout(timeout);await session.detach();}
}
const results=[];
try{
  await withBrowser(deps,async instance=>{browser=instance;
    await test('actual USGS terrain renders locally; source digest, camera presets, orbit compass and layer controls work',async()=>{
      const r=await boot(),p=r.page;
      try{
        assert.equal(await p.evaluate(()=>document.body.dataset.mode),'3d');await frames(p);
        assert.equal(await p.evaluate(()=>document.body.dataset.vertices),'32960');assert.equal(await p.evaluate(()=>document.body.dataset.faces),'65190');
        assert.equal(await p.evaluate(()=>document.body.dataset.hashCheck),'sample SHA-256 verified');
        assert.equal(await p.$$eval('.entry-card',n=>n.length),25);assert.equal(await p.$$eval('.place-label',n=>n.length),5);
        assert.equal(await p.$eval('#entryTitle',n=>n.textContent),'Dalton Hotshots');
        await p.click('#nextEntry');assert.match(await p.$eval('#entryTitle',n=>n.textContent),/Mail Box BBS/);assert.match(await p.$eval('#entryPlacement',n=>n.textContent),/NO FACILITY POINT DRAWN/);
        await p.click('#previousEntry');assert.equal(await p.evaluate(()=>document.body.dataset.selected),'hotshots');
        const canvas=await p.$('#terrain'),before=hash(await canvas.screenshot());
        for(const view of ['overview','dam','tanbark','baldy','dalton']){await p.select('#viewSelect',view);await frames(p);assert.equal(await p.$eval('#viewSelect',n=>n.value),view);}
        await p.select('#viewSelect','overview');await frames(p);assert.notEqual(hash(await canvas.screenshot()),before,'camera produces a different real rendered image');
        await p.screenshot({path:path.join(evidence,'desktop-overview.png'),fullPage:true});
        await p.$eval('#terrain',n=>n.scrollIntoView({block:'center',behavior:'instant'}));await frames(p);
        const compass=await p.$eval('#compassArrow',n=>n.style.transform);
        const drag=await p.$eval('#terrain',n=>{
          const r=n.getBoundingClientRect();
          for(const [fx,fy] of [[.55,.42],[.7,.35],[.32,.45],[.4,.6]]){
            const x=r.x+r.width*fx,y=r.y+r.height*fy,end=x+r.width*.12;
            if(document.elementFromPoint(x,y)===n&&document.elementFromPoint(end,y)===n)return{x,y,end};
          }
          return null;
        });
        assert.ok(drag,'orbit drag uses actual visible canvas, not a projected place-label button');
        await p.mouse.move(drag.x,drag.y);await p.mouse.down();await p.mouse.move(drag.end,drag.y,{steps:8});await p.mouse.up();await frames(p);
        assert.notEqual(await p.$eval('#compassArrow',n=>n.style.transform),compass,'north follows actual camera rotation');
        const solid=hash(await canvas.screenshot());await p.click('#wireframe');await frames(p);assert.notEqual(hash(await canvas.screenshot()),solid,'wireframe affects actual canvas pixels');await p.click('#wireframe');
        await p.click('#showLabels');assert.equal(await p.$eval('#labels',n=>n.hidden),true);await p.click('#showLabels');assert.equal(await p.$eval('#labels',n=>n.hidden),false);
        await p.click('#showTrails');assert.equal(await p.$eval('#showTrails',n=>n.checked),false);await p.click('#showTrails');
        await p.click('#planToggle');assert.equal(await p.evaluate(()=>document.body.dataset.mode),'plan');assert.equal(await p.$eval('#terrain',n=>n.hidden),true);assert.equal(await p.$eval('#wireframe',n=>n.disabled),true);
        await p.waitForFunction(()=>document.getElementById('planMap').complete&&document.getElementById('planMap').naturalWidth>0);await p.screenshot({path:path.join(evidence,'plan-map.png')});
        await p.click('#planToggle');await frames(p);assert.equal(await p.evaluate(()=>document.body.dataset.mode),'3d');assert.equal(await p.$eval('#wireframe',n=>n.disabled),false);
        await p.select('#viewSelect','dalton');await frames(p);await p.screenshot({path:path.join(evidence,'desktop-dalton.png'),fullPage:true});
        results.push({id:'render-and-controls',passed:true,vertices:32960,faces:65190,qualifiedPoints:5});
      }finally{await r.close();}
    });
    await test('mobile has a real 420px terrain viewport, no overflow, searchable cards and explicit non-autoplay tour',async()=>{
      const r=await boot({mobile:true,fastTour:true}),p=r.page;
      try{
        await frames(p);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await p.$eval('#terrain',n=>n.getBoundingClientRect().height),420);
        await delay(1400);assert.equal(await p.evaluate(()=>document.body.dataset.selected),'hotshots','no autoplay, including reduced motion');
        await p.click('#tour');await p.waitForFunction(()=>document.body.dataset.selected==='mail-box-bbs',{timeout:10000});await p.click('#tour');assert.equal(await p.$eval('#tour',n=>n.getAttribute('aria-pressed')),'false');
        await p.click('[data-filter="memory"]');assert.equal(await p.$$eval('.entry-card',n=>n.length),5);
        await p.click('[data-filter="all"]');await p.type('#search','beekeeper');assert.equal(await p.$$eval('.entry-card',n=>n.length),1);
        await p.click('.entry-card');assert.equal(await p.evaluate(()=>document.body.dataset.selected),'bees');assert.match(await p.$eval('#entryPlacement',n=>n.textContent),/NO FACILITY POINT/);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        await p.$eval('#search',n=>{n.value='';n.dispatchEvent(new Event('input',{bubbles:true}));});
        await p.click('.entry-card[data-entry="hotshots"]');await frames(p);await p.screenshot({path:path.join(evidence,'mobile-dalton.png'),fullPage:true});
        results.push({id:'mobile-register-and-tour',passed:true,viewportHeight:420,cards:25});
      }finally{await r.close();}
    });
    await test('VRML, GeoTIFF, provenance and shaded-map links complete real Chromium downloads with exact source hashes',async()=>{
      const r=await boot(),p=r.page;
      try{
        for(const name of ['dalton-baldy.wrl','usgs-3dep.tif','dem-provenance.json','dalton-map.svg']){
          const download=await actualDownload(p,`a[download][href="./${name}"]`);assert.equal(download.name,name);assert.equal(hash(download.bytes),manifest.files[name].sha256);assert.equal(download.bytes.length,manifest.files[name].bytes);
        }
        results.push({id:'actual-browser-downloads',passed:true,files:4});
      }finally{await r.close();}
    });
    await test('static source/trail register and actual historical facility image remain readable without JavaScript',async()=>{
      const r=await boot(),p=r.page;
      try{
        await p.setJavaScriptEnabled(false);await p.goto(origin+'/research.html',{waitUntil:'load'});
        assert.equal(await p.$$eval('table tbody tr',n=>n.length),14);assert.equal(await p.$$eval('.research-entry',n=>n.length),scene.entries.length+scene.sources.length);
        const bees=await p.$eval('#bees',n=>n.textContent);
        assert.match(bees,/21 April/);assert.match(bees,/no hives present/);assert.match(bees,/LACBA\/BASC/);
        assert.match(bees,/Lancaster/);assert.match(bees,/Still unplaced/);
        assert.equal(await p.$$eval('#bees a[href^="#source-"]',n=>n.length),9);
        await p.$eval('.historic-map img',n=>n.scrollIntoView());await p.waitForFunction(()=>document.querySelector('.historic-map img').complete&&document.querySelector('.historic-map img').naturalWidth===700);
        assert.equal(await p.$eval('.historic-map img',n=>n.naturalHeight),416);
        assert.match(await p.$eval('.historic-map figcaption',n=>n.textContent),/Ungeoreferenced/);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        await p.screenshot({path:path.join(evidence,'historical-facility-map.png')});
        results.push({id:'static-register-and-historical-map',passed:true,trailRows:14,historicalMap:[700,416]});
      }finally{await r.close();}
    });
    await test('unavailable WebGL retains the derived map, working source-qualified cards and downloads',async()=>{
      const r=await boot({noWebgl:true}),p=r.page;
      try{
        assert.equal(await p.evaluate(()=>document.body.dataset.mode),'plan');assert.match(await p.$eval('#status',n=>n.textContent),/Interactive 3D unavailable/);
        await p.waitForFunction(()=>document.getElementById('planMap').complete&&document.getElementById('planMap').naturalWidth>0);
        assert.equal(await p.$eval('#planToggle',n=>n.disabled),true);await p.click('#nextEntry');assert.equal(await p.evaluate(()=>document.body.dataset.selected),'mail-box-bbs');
        assert.equal(await p.$$eval('a[download]',n=>n.length),4);results.push({id:'webgl-fallback',passed:true});
      }finally{await r.close();}
    });
    for(const failure of ['corrupt','missing'])await test(`${failure} DEM samples refuse 3D generation instead of fabricating elevations`,async()=>{
      const r=await boot({[failure]:true}),p=r.page;
      try{
        assert.equal(await p.evaluate(()=>document.body.dataset.mode),'plan');assert.equal(await p.evaluate(()=>document.body.dataset.ready),'error');
        assert.match(await p.$eval('#status',n=>n.textContent),failure==='corrupt'?/SHA-256 mismatch/:/samples missing/);
        assert.equal(await p.evaluate(()=>Number(document.body.dataset.frames||0)),0);results.push({id:failure+'-dem-rejected',passed:true});
      }finally{await r.close();}
    });
  });
  writeFileSync(path.join(evidence,'results.json'),JSON.stringify({scope:'Actual local Chromium, real retained USGS samples; external network denied. Not native APK, physical device or Webxdc host acceptance.',results},null,2)+'\n');
}finally{await new Promise(resolve=>server.close(resolve));}
