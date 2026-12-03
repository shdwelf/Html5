// Chromium/SwiftShader against local disk bundles. External requests are denied;
// GodEye's opt-in test uses synthetic provider responses, never real feeds.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { browserDeps, ROOT, withBrowser } from './lib-browser.mjs';
const deps=await browserDeps();if(!deps)throw new Error('Run npm ci: Chromium is required, not silently skipped.');
const evidence=path.join(ROOT,'.cache/sgv-tests');mkdirSync(evidence,{recursive:true});
const server=createServer((req,res)=>{
  let name;try{name=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '');}catch{res.writeHead(400).end();return;}
  const file=path.resolve(ROOT,name||'public/apps/index.html');
  if(!file.startsWith(ROOT+path.sep)||!existsSync(file)||!statSync(file).isFile()){res.writeHead(404).end('not found');return;}
  const ext=path.extname(file),type={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.djvu':'image/vnd.djvu','.wrl':'model/vrml'}[ext]||'application/octet-stream';
  res.writeHead(200,{'content-type':type,'cache-control':'no-store','x-content-type-options':'nosniff'});res.end(readFileSync(file));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const text=(page,selector)=>page.$eval(selector,node=>node.textContent);
const set=(page,selector,value,event='input')=>page.$eval(selector,(node,value,event)=>{node.value=value;node.dispatchEvent(new Event(event,{bubbles:true}));},value,event);
let browser;
async function boot({app,prefix,viewport={width:1380,height:900},reduced=false,noWebgl=false,mock,fastSlides=false}={}){
  const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[],badResponses=[],outside=[],external=[],requests=[],mockErrors=[];
  await page.setViewport(viewport);if(reduced)await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',response=>{if(response.status()>=400&&new URL(response.url()).origin===origin&&!new URL(response.url()).pathname.startsWith('/api/godseye/'))badResponses.push([response.status(),response.url()]);});
  await page.evaluateOnNewDocument((noWebgl,fastSlides)=>{
    window.__csp=[];window.__downloads=[];window.__fetchEvents=[];
    const originalFetch=window.fetch;
    window.fetch=function(input,options){const item={url:String(input),aborted:false};window.__fetchEvents.push(item);options?.signal?.addEventListener('abort',()=>{item.aborted=true;},{once:true});return originalFetch.call(this,input,options);};
    document.addEventListener('securitypolicyviolation',e=>window.__csp.push([e.effectiveDirective,e.blockedURI]));
    const blobs=new Map(),create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL),click=HTMLAnchorElement.prototype.click;
    URL.createObjectURL=blob=>{const url=create(blob);blobs.set(url,blob);return url;};URL.revokeObjectURL=url=>{blobs.delete(url);revoke(url);};
    HTMLAnchorElement.prototype.click=function(){const blob=blobs.get(this.href);if(blob&&this.download){const name=this.download;blob.arrayBuffer().then(buffer=>{window.__downloads.push({name,type:blob.type,bytes:buffer.byteLength,signature:[...new Uint8Array(buffer).slice(0,8)],text:blob.type==='image/svg+xml'?new TextDecoder().decode(buffer):null});});return;}return click.call(this);};
    if(noWebgl){const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type==='webgl'||type==='webgl2'||type==='experimental-webgl')return null;return original.call(this,type,...args);};}
    if(fastSlides){const original=window.setTimeout.bind(window);window.setTimeout=(callback,ms,...args)=>original(callback,[15000,30000,60000].includes(ms)?80:ms,...args);}
  },noWebgl,fastSlides);
  await page.setRequestInterception(true);
  page.on('request',request=>{
    const url=request.url();requests.push(url);
    if(url===origin+'/favicon.ico'){void request.respond({status:204}).catch(()=>{});return;}
    const api=url.startsWith(origin+'/api/godseye/');
    if(/^https?:/.test(url)&&new URL(url).origin!==origin||api&&mock){if(!api)external.push(url);if(mock)void Promise.resolve(mock(request)).catch(error=>{mockErrors.push(error.message);return request.abort().catch(()=>{});});else void request.abort().catch(()=>{});return;}
    if(prefix&&url.startsWith(origin)&&!new URL(url).pathname.startsWith(prefix))outside.push(url);
    void request.continue().catch(()=>{});
  });
  await page.goto(origin+app,{waitUntil:'load'});
  return {page,external,requests,async close(){try{assert.deepEqual(errors,[],'no uncaught browser exceptions');assert.deepEqual(mockErrors,[],'synthetic fixture routing has no swallowed assertion failures');assert.deepEqual(badResponses,[],'all local bundle dependencies exist');assert.deepEqual(outside,[],'no cross-app/root dependency escapes the per-app origin');if(!mock)assert.deepEqual(external,[],'no external request, beacon, font or feed');assert.deepEqual(await page.evaluate(()=>window.__csp),[],'normal use does not violate CSP');}finally{await context.close();}}};
}
async function readyPage(page,index){await page.waitForFunction(n=>document.getElementById('status')?.dataset.state==='ready'&&document.getElementById('pageNumber').value===String(n),{timeout:15000},index);}
async function download(page,selector){const before=await page.evaluate(()=>window.__downloads.length);await page.click(selector);await page.waitForFunction(n=>window.__downloads.length>n,{},before);return page.evaluate(()=>window.__downloads.at(-1));}
try{await withBrowser(deps,async instance=>{browser=instance;
  await test('screensaver: all five studies, pause/play, reduced motion and two-map gallery run locally',async()=>{
    const r=await boot({app:'/public/apps/sgv-screensaver/index.html',prefix:'/public/apps/sgv-screensaver/',reduced:true});const p=r.page;
    try{await p.waitForSelector('[data-scene="parrots"]');assert.equal(await text(p,'#play'),'PLAY');assert.equal(await p.$eval('#play',n=>n.getAttribute('aria-pressed')),'false');
      for(const [id,number]of[['oak','01'],['wash','02'],['scrub','03'],['walnut','04'],['parrots','05']]){await p.click(`[data-scene="${id}"]`);assert.equal(await text(p,'#counter'),`${number} / 05`);assert.equal(await p.$$eval('#artFrame svg',nodes=>nodes.length),1);}
      assert.match(await text(p,'#evidence'),/INTRODUCED/);await p.click('#next');assert.equal(await text(p,'#counter'),'01 / 05');await p.click('#previous');assert.equal(await text(p,'#counter'),'05 / 05');
      await p.click('#mapsButton');assert.equal(await p.$$eval('#maps .map-card',nodes=>nodes.length),2);assert.equal(await p.$eval('#mapsButton',n=>n.getAttribute('aria-expanded')),'true');
      const map=await download(p,'#maps .map-card button');assert.match(map.text,/SCHEMATIC \/ NOT FOR NAVIGATION/);assert.ok(map.bytes>1000);
      await p.click('#sourcesButton');assert.equal(await p.$$eval('#sourceList article',nodes=>nodes.length),10);
      await p.setViewport({width:390,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'mobile layout fits viewport');
      await p.screenshot({path:path.join(evidence,'screensaver-mobile.png'),fullPage:true});
    }finally{await r.close();}
    const timed=await boot({app:'/public/apps/sgv-screensaver/index.html',prefix:'/public/apps/sgv-screensaver/',fastSlides:true});
    try{await timed.page.waitForFunction(()=>document.getElementById('counter')?.textContent!=='01 / 05');await timed.page.click('#play');const paused=await text(timed.page,'#counter');await delay(250);assert.equal(await text(timed.page,'#counter'),paused,'pause cancels automatic advance');}finally{await timed.close();}
  });

  await test('DjVu reader: sample, all eight image pages, zoom, PNG export and close use the local worker',async()=>{
    const r=await boot({app:'/public/apps/djvu-reader/index.html',prefix:'/public/apps/djvu-reader/'}),p=r.page;
    try{await p.waitForSelector('#atlasButton');await p.click('#demoButton');await readyPage(p,1);assert.equal(await text(p,'#pageCount'),'/ 1');
      await p.click('#clearButton');assert.equal(await p.$eval('#pageCanvas',n=>n.hidden&&n.width===1),true);
      await p.click('#atlasButton');await readyPage(p,1);assert.equal(await text(p,'#pageCount'),'/ 8');
      for(let n=2;n<=8;n++){await set(p,'#pageNumber',String(n));await p.click('#goButton');await readyPage(p,n);assert.ok(await p.$eval('#pageCanvas',n=>n.width>100&&n.height>100));}
      await p.click('#previousButton');await readyPage(p,7);await p.select('#zoomSelect','2');await readyPage(p,7);assert.match(await text(p,'#rasterMeta'),/1920 × 1536/);
      const png=await download(p,'#exportButton');assert.equal(png.name,'san-gabriel-valley-field-atlas-page-7.png');assert.deepEqual(png.signature,[137,80,78,71,13,10,26,10]);assert.ok(png.bytes>10000);
      await p.select('#zoomSelect','fit');await readyPage(p,7);await p.screenshot({path:path.join(evidence,'reader-canyon-map.png')});
      await p.setViewport({width:390,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'reader controls fit mobile');
      await p.click('#clearButton');assert.equal(await p.$eval('#nextButton',n=>n.disabled),true);assert.match(await text(p,'#status'),/terminated/);
    }finally{await r.close();}
  });

  await test('DjVu reader: damaged/oversized local files fail closed and a new sample still opens',async()=>{
    const r=await boot({app:'/public/apps/djvu-reader/index.html',prefix:'/public/apps/djvu-reader/'}),p=r.page;
    try{await p.waitForSelector('#demoButton');
      await p.$eval('#fileInput',input=>{const dt=new DataTransfer();dt.items.add(new File(['not a scan'],'broken.djvu'));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));});
      await p.waitForFunction(()=>document.getElementById('status').dataset.state==='error');assert.match(await text(p,'#status'),/header is missing|Not a DjVu/);
      await p.$eval('#fileInput',input=>{const dt=new DataTransfer();dt.items.add(new File([new Uint8Array(64*1024*1024+1)],'too-large.djvu'));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));});
      assert.match(await text(p,'#status'),/64 MiB/);assert.equal(await p.$eval('#pageCanvas',n=>n.hidden),true);
      await p.click('#demoButton');await readyPage(p,1);
    }finally{await r.close();}
  });

  await test('Azusa Canyon: local geometry renders, camera presets change the view, fallback retains the map',async()=>{
    const r=await boot({app:'/public/apps/azusa-canyon/index.html',prefix:'/public/apps/azusa-canyon/'}),p=r.page;
    try{await p.waitForFunction(()=>document.getElementById('status')?.textContent.startsWith('Local concept loaded'));assert.equal(await p.$$eval('#labels span',nodes=>nodes.length),2);assert.equal(await p.$eval('#fallback',n=>n.hidden),true);
      const canvas=await p.$('#canyon');await delay(100);const before=createHash('sha256').update(await canvas.screenshot()).digest('hex');
      for(const id of ['entrance','dam','plan']){await p.click(`[data-view="${id}"]`);assert.equal(await p.$eval(`[data-view="${id}"]`,n=>n.getAttribute('aria-pressed')),'true');}
      await delay(100);const after=createHash('sha256').update(await canvas.screenshot()).digest('hex');assert.notEqual(before,after,'real rendered camera image changes');
      await p.screenshot({path:path.join(evidence,'azusa-canyon-plan.png')});assert.equal(await p.$eval('a[download]',n=>n.getAttribute('href')),'./azusa-canyon-gateway-morris.wrl');
      await p.setViewport({width:390,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    }finally{await r.close();}
    const fallback=await boot({app:'/public/apps/azusa-canyon/index.html',prefix:'/public/apps/azusa-canyon/',noWebgl:true});
    try{await fallback.page.waitForFunction(()=>!document.getElementById('fallback').hidden);assert.match(await text(fallback.page,'#status'),/3D preview unavailable/);assert.equal(await fallback.page.$eval('#fallback img',n=>n.complete&&n.naturalWidth>0),true);}finally{await fallback.close();}
  });

  await test('Vincennes: original command plot and 4DWM reconstruction load from the same app directory',async()=>{
    const r=await boot({app:'/public/apps/vincennes-command-viewer/index.html',prefix:'/public/apps/vincennes-command-viewer/'}),p=r.page;
    try{await p.waitForFunction(()=>document.getElementById('count')?.textContent.length>0);assert.ok(await p.$eval('#cv',n=>n.width>=900));
      await Promise.all([p.waitForNavigation({waitUntil:'load'}),p.click('a[href="./reconstruction.html"]')]);
      await p.waitForFunction(()=>document.querySelectorAll('#layerList li').length>0);assert.ok((await text(p,'#status')).length>3);assert.ok(await p.$$eval('#plateList>*',nodes=>nodes.length)>0);
    }finally{await r.close();}
  });

  await test('Art Studio Field Studio exports independent public art and preserves mnemonic non-storage',async()=>{
    const r=await boot({app:'/art-studio.html',reduced:true}),p=r.page;
    try{await p.waitForFunction(()=>document.querySelectorAll('#fieldSubject option').length===8);await p.click('#fieldTab');await p.select('#fieldSubject','heart');await set(p,'#heartInk','#628471');await set(p,'#heartRings','9');
      const before=await p.$eval('#fieldArtwork',n=>n.innerHTML);assert.match(before,/NO WALLET SOURCE/);assert.equal(await p.$$eval('#fieldPlaces article',nodes=>nodes.length),5);
      await p.click('#forgeTab');await p.click('#studioSample');await p.waitForFunction(()=>document.getElementById('metricWords').textContent==='12');await p.click('#fieldTab');assert.equal(await p.$eval('#fieldArtwork',n=>n.innerHTML),before,'wallet inputs do not alter public field art');
      const svg=await download(p,'#fieldSvg');assert.equal(svg.type,'image/svg+xml');assert.match(svg.text,/public-field-art/);assert.doesNotMatch(svg.text,/abandon|003F6B0F/);
      const png=await download(p,'#fieldPng');assert.deepEqual(png.signature,[137,80,78,71,13,10,26,10]);assert.ok(png.bytes>10000);
      assert.equal(await p.evaluate(()=>Object.values(localStorage).some(value=>value.includes('abandon abandon'))),false);
      await p.setViewport({width:390,height:844});await p.click('#fieldTab');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'field controls fit mobile');
      await p.screenshot({path:path.join(evidence,'studio-contour-heart.png'),fullPage:true});
    }finally{await r.close();}
  });

  await test('browser catalogs expose Vincennes publicly and GodEye/Signal Lab only in the 110-app network library',async()=>{
    const r=await boot({app:'/public/apps/index.html'}),p=r.page;
    try{await p.waitForFunction(()=>document.getElementById('app-count').textContent==='106 of 106 approved apps');await set(p,'#app-search','Vincennes');assert.equal(await p.$$eval('#app-list .card',nodes=>nodes.length),1);assert.equal(await p.$eval('#app-list a',n=>n.getAttribute('href')),'./vincennes-command-viewer/index.html');
      for(const query of ['godseye','Signal Lab']){await set(p,'#app-search',query);assert.equal(await p.$$eval('#app-list .card',nodes=>nodes.length),0,query+' is not approved for the public offline library');}
      await p.goto(origin+'/public/apps/network.html',{waitUntil:'load'});await p.waitForFunction(()=>document.getElementById('app-count').textContent==='110 of 110 approved apps');await set(p,'#app-search','godseye');assert.equal(await p.$$eval('#app-list .card',nodes=>nodes.length),1);assert.equal(await p.$eval('#app-list a',n=>n.getAttribute('href')),'../network-apps/godseye/index.html');
      await set(p,'#app-search','Signal Lab');assert.equal(await p.$$eval('#app-list .card',nodes=>nodes.length),1);assert.equal(await p.$eval('#app-list a',n=>n.getAttribute('href')),'../network-apps/sdr-workbench/index.html');
    }finally{await r.close();}
  });

  await test('GodEye: real browser/synthetic relay and direct schemas, consent, independent imagery revoke, expiry and honest failure',async()=>{
    let releaseImage;const imageHeld=new Promise(resolve=>{releaseImage=resolve;});let images=0;
    const urls=[],hosts=new Set(['celestrak.org','api.adsb.lol','earthquake.usgs.gov','raw.githubusercontent.com']);
    const gp=group=>{const id={stations:'25544','gps-ops':'100057',weather:'100058'}[group];assert.ok(id,'only three fixed GP groups');return 'OBJECT_NAME,NORAD_CAT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT\r\n'+`SYNTHETIC TEST ONLY,${id},${new Date(Date.now()-3600000).toISOString()},15.49,.0007,51.6,209.2,72.8,287.3,.00009,.00004,0\r\n`;};
    const mock=async request=>{
      const url=new URL(request.url());urls.push(url.href);
      assert.ok(url.origin===origin||hosts.has(url.hostname),'only fixed same-origin routes and documented direct providers');
      assert.equal(request.headers()['x-api-key'],undefined);assert.equal(request.headers().authorization,undefined);
      const relay=url.origin===origin;
      if(url.pathname==='/api/godseye/vessels/release')return request.respond({status:200,contentType:'application/json',body:'{"released":true}'});
      if(url.hostname==='raw.githubusercontent.com'){assert.equal(url.pathname,'/vasturiano/three-globe/a85ad71600c701bd70843a2272621626a6bec31f/example/img/earth-blue-marble.jpg');images++;await imageHeld;try{return await request.respond({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:readFileSync(path.join(ROOT,'icon.png'))});}catch{return;}}
      const kind=relay?url.pathname.split('/').at(-1):url.hostname==='celestrak.org'?'satellites':url.hostname==='api.adsb.lol'?(url.pathname.endsWith('/mil')?'military':'aircraft'):'quakes';
      if(kind==='vessels')return request.respond({status:503,contentType:'application/json',body:'{"error":"Live AIS unavailable: AISSTREAM_API_KEY is not configured on the server."}'});
      const now=Date.now(),group=url.searchParams.get(relay?'group':'GROUP');
      const data=kind==='satellites'?gp(group):kind==='quakes'?{type:'FeatureCollection',metadata:{generated:now},features:[{type:'Feature',id:'synthetic-only',geometry:{type:'Point',coordinates:[-118,34,10]},properties:{mag:3,time:now-1000,place:'SYNTHETIC TEST ONLY'}}]}:{now,ac:[{hex:'abc123',lat:34.1,lon:-118,seen_pos:1,flight:'TEST ONLY',gs:100,track:90}]};
      const query=kind==='aircraft'?{lat:34.1,lon:-118,radiusNm:250}:kind==='satellites'?{group}:{};
      return request.respond({status:200,contentType:relay||kind!=='satellites'?'application/json':'text/csv',headers:{'access-control-allow-origin':'*'},body:relay?JSON.stringify({version:1,kind,data,query,fetchedAt:now,cached:false,stale:false,upstream:'synthetic-fixture-not-a-live-provider'}):typeof data==='string'?data:JSON.stringify(data)});
    };
    const r=await boot({app:'/public/network-apps/godseye/index.html',prefix:'/public/network-apps/godseye/',mock}),p=r.page;
    try{
      await p.waitForFunction(()=>!document.getElementById('boot'));assert.equal(urls.length,0);assert.equal(await p.$eval('#btnNetwork',n=>n.getAttribute('aria-pressed')),'false');assert.equal(await p.$eval('#feedMode',n=>n.value),'relay');assert.equal(await p.$eval('#optImagery',n=>n.checked),false);
      assert.ok(r.requests.some(url=>url.endsWith('/vendor/world/countries.geo.json')),'local country outlines actually load');assert.doesNotMatch(await text(p,'#syslog'),/vector land unavailable/);
      await p.click('[data-layer="sats"]');await p.click('[data-layer="sats"]');await delay(5200);assert.equal(urls.length,0,'idle poll and layer controls do not grant consent');
      await p.click('#btnNetwork');await p.waitForFunction(()=>document.getElementById('st-sats').textContent==='GP / SGP4'&&document.getElementById('st-flights').textContent==='SNAPSHOT'&&document.getElementById('st-quakes').textContent==='SNAPSHOT');
      await p.waitForFunction(()=>document.getElementById('cnt-sats').textContent==='· 3'&&document.getElementById('cnt-flights').textContent==='· 1');
      assert.equal(r.external.length,0,'recommended transport uses same-origin only');assert.equal(urls.filter(url=>url.includes('/satellites?')).length,3);assert.match(await text(p,'#detail-flights'),/250 nm/);assert.match(await text(p,'#detail-sats'),/predicted, not measured/);
      await p.click('[data-layer="ships"]');await p.waitForFunction(()=>document.getElementById('st-ships').textContent==='UNAVAILABLE');assert.match(await text(p,'#detail-ships'),/AISSTREAM_API_KEY/);assert.equal(await text(p,'#cnt-ships'),'');
      await p.click('#optImagery');await p.waitForFunction(()=>window.__fetchEvents.some(item=>item.url.includes('/a85ad71600c701bd70843a2272621626a6bec31f/example/img/earth-blue-marble.jpg')));
      await p.click('#optImagery');await p.waitForFunction(()=>window.__fetchEvents.some(item=>item.url.includes('/a85ad71600c701bd70843a2272621626a6bec31f/example/img/earth-blue-marble.jpg')&&item.aborted));releaseImage();await delay(100);
      assert.equal(images,1,'revoked imagery does not attempt the fallback host');assert.equal(await text(p,'#srcChip'),'VECTOR EARTH');assert.equal(await p.$eval('#btnNetwork',n=>n.getAttribute('aria-pressed')),'true','data permission is independent');
      await p.evaluate(()=>{const now=Date.now();Date.now=()=>now+15*86400000;});
      await p.waitForFunction(()=>document.getElementById('st-sats').textContent==='EXPIRED'&&document.getElementById('st-quakes').textContent==='EXPIRED'&&!document.getElementById('cnt-sats').textContent&&!document.getElementById('cnt-quakes').textContent);
      assert.equal(await text(p,'#cnt-flights'),'','expired aircraft are removed without a successful refresh');
      await p.click('#btnNetwork');assert.equal(await p.$eval('#btnNetwork',n=>n.getAttribute('aria-pressed')),'false');assert.match(await text(p,'#networkStatus'),/Disconnected/);const count=urls.length;await delay(5200);assert.equal(urls.length,count,'no new feed/imagery requests after disconnect (local AIS revocation excepted)');
      assert.doesNotMatch(await text(p,'#layerList'),/\bSIM\b/);
      await p.setViewport({width:320,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'GodEye header and controls fit 320px');
      await p.screenshot({path:path.join(evidence,'godseye-disconnected.png')});
      await p.reload({waitUntil:'load'});await p.waitForFunction(()=>!document.getElementById('boot'));assert.equal(urls.length,count,'consent is not remembered across reload');
    }finally{releaseImage();await r.close();}

    const direct=await boot({app:'/public/network-apps/godseye/index.html',prefix:'/public/network-apps/godseye/',mock});
    try{const d=direct.page;const before=urls.length;await d.waitForFunction(()=>!document.getElementById('boot'));await d.select('#feedMode','direct');await d.click('#btnNetwork');await d.waitForFunction(()=>document.getElementById('st-sats').textContent==='GP / SGP4'&&document.getElementById('st-quakes').textContent==='SNAPSHOT');const called=urls.slice(before);assert.ok(called.some(url=>url.includes('celestrak.org')&&url.includes('FORMAT=CSV')));assert.ok(called.some(url=>url.includes('api.adsb.lol')));assert.ok(called.some(url=>url.includes('earthquake.usgs.gov')));assert.ok(!called.some(url=>url.startsWith(origin+'/api/')));await d.click('#btnNetwork');}finally{await direct.close();}

    const failed=await boot({app:'/public/network-apps/godseye/index.html',prefix:'/public/network-apps/godseye/',mock:request=>request.respond({status:503,contentType:'application/json',body:'{"error":"SYNTHETIC OUTAGE TEST ONLY; no provider response"}'})});
    try{const f=failed.page;await f.waitForFunction(()=>!document.getElementById('boot'));await f.click('#btnNetwork');await f.waitForFunction(()=>['sats','flights','quakes'].every(key=>document.getElementById('st-'+key).textContent==='UNAVAILABLE'));assert.equal(await f.$$eval('[id^="cnt-"]',nodes=>nodes.every(n=>!n.textContent)),true,'failed providers create no substitute contacts');await f.click('#btnNetwork');}finally{await failed.close();}

    const unavailable=await boot({app:'/public/network-apps/godseye/index.html',prefix:'/public/network-apps/godseye/',noWebgl:true});
    try{await unavailable.page.waitForFunction(()=>document.getElementById('btnNetwork').disabled);assert.match(await text(unavailable.page,'#networkStatus'),/could not start/);}finally{await unavailable.close();}
  });
});}finally{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});}
