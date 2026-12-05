import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { mkdtempSync, copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { javaTool } from '../tools/wiki-workspace/deps.mjs';
import { browserDeps, ROOT, withBrowser } from './lib-browser.mjs';
import { assertEmbeddedEbook } from './lib-ebook-ui.mjs';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

test('actual focused JAR runs from an empty directory and renders the embedded atlas and local companions',{
  skip:process.env.SGV_JAR_INTEGRATION!=='1',timeout:120000,
},async t=>{
  const deps=await browserDeps();assert.ok(deps,'locked Chromium dependencies are required');
  mkdirSync(path.join(ROOT,'.cache'),{recursive:true});const dir=mkdtempSync(path.join(ROOT,'.cache/sgv-jar-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const jar=path.join(dir,'wiki.in.a.jar');copyFileSync(path.join(ROOT,'artifacts/sgv/wiki.in.a.jar'),jar);
  const release=JSON.parse(readFileSync(path.join(ROOT,'artifacts/sgv/release.json'),'utf8'));
  assert.equal(hash(readFileSync(jar)),release.sha256);assert.equal(readFileSync(jar).length,release.bytes);
  const listener=createServer();listener.listen(0,'127.0.0.1');await once(listener,'listening');const port=listener.address().port;await new Promise(resolve=>listener.close(resolve));
  const env={...process.env};delete env.WIKI_WRITE_TOKEN;
  const child=spawn(javaTool('java'),['-jar',jar,'--port',String(port),'--bind','127.0.0.1','--data',path.join(dir,'private-data')],{cwd:dir,env,stdio:['ignore','pipe','pipe']});
  const stop=async()=>{if(child.exitCode!==null||child.signalCode!==null)return;const exit=once(child,'exit');child.kill('SIGTERM');await exit;};t.after(stop);
  let log='';await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{child.kill('SIGKILL');reject(new Error('JAR startup timed out: '+log));},15000);const receive=data=>{log+=data.toString();if(log.includes('is listening.')){clearTimeout(timer);resolve();}};child.stdout.on('data',receive);child.stderr.on('data',receive);child.once('error',error=>{clearTimeout(timer);reject(error);});child.once('exit',code=>{clearTimeout(timer);reject(new Error('JAR exited '+code+': '+log));});});
  const origin=`http://127.0.0.1:${port}`;
  const get=(name,options)=>fetch(origin+name,{redirect:'manual',...options});
  assert.equal((await get('/')).headers.get('location'),'/wiki/index.html');
  const caps=await(await get('/api/capabilities')).json();assert.equal(caps.server,'ACME/TJWS');assert.equal(caps.writable,false);assert.match(caps.edition,/San Gabriel Valley/);
  const catalog=await(await get('/repository.json')).json();assert.equal(catalog.snapshot,release.sourceSnapshot);assert.match(catalog.scope,/Focused public/);assert.equal(catalog.sourceDate,'2026-11-17T00:00:00.000Z');assert.ok(!catalog.pages.some(p=>/gusd|greeran|\.cache|google_drive/i.test(p.path)));
  for(const source of ['scripts/lib/pdfjs-image-policy.mjs','docs/djvu-encoding-research.md','public/apps/djvu-reader/ebook/pdf-image-policy.js']) {
    const entry=catalog.pages.find(p=>p.path===source);assert.ok(entry,'JAR preferred-source/provenance entry '+source);
    assert.equal(entry.sha256,hash(readFileSync(path.join(ROOT,source))),'exact JAR source entry '+source);
  }
  const atlasResponse=await get('/wiki/media/san-gabriel-valley-field-atlas.djvu');assert.equal(atlasResponse.status,200);assert.equal(atlasResponse.headers.get('content-type'),'image/vnd.djvu');assert.equal(hash(new Uint8Array(await atlasResponse.arrayBuffer())),release.atlas.sha256);
  for(const [file,mime]of [['/wiki/media/valley-map.svg','image/svg+xml'],['/wiki/azusa-canyon/azusa-canyon-gateway-morris.wrl','model/vrml'],['/wiki/djvu-reader/vendor/djvu-rs/scalar/djvu_rs_bg.wasm','application/wasm']]){const response=await get(file);assert.equal(response.status,200,file);assert.equal(response.headers.get('content-type'),mime,file);}
  for(const name of ['ebook/pdf.js','ebook/pdf-image-policy.js','ebook/pdfjs/pdf.worker.min.mjs','ebook/pdfjs/LOCAL_CHANGES.md','ebook/djvu.js','ebook/djvu-corresponding-source.zip','ebook/library-receipt.json']) {
    const response=await get('/wiki/djvu-reader/'+name);assert.equal(response.status,200,'JAR PDF policy '+name);
    assert.equal(hash(new Uint8Array(await response.arrayBuffer())),hash(readFileSync(path.join(ROOT,'public/apps/djvu-reader',name))),'exact JAR PDF policy '+name);
  }
  const dalton=JSON.parse(readFileSync(path.join(ROOT,'public/apps/sgv-screensaver/dalton/manifest.json')));
  for(const file of ['dem-grid.f32','dalton-baldy.wrl','usgs-3dep.tif','tanbark-facilities.jpg']){
    const response=await get('/wiki/field-atlas/dalton/'+file);assert.equal(response.status,200,file);
    assert.equal(hash(new Uint8Array(await response.arrayBuffer())),dalton.files[file].sha256,'exact embedded Dalton '+file);
  }
  assert.ok([400,404].includes((await get('/.git/config')).status));assert.equal((await get('/org/html5/wiki/WikiServer.class')).status,404);
  const atlasSource=catalog.pages.find(p=>p.path==='assets/sgv/san-gabriel-valley-field-atlas.djvu');assert.ok(atlasSource);assert.equal(hash(new Uint8Array(await(await get('/vault/'+atlasSource.sha256)).arrayBuffer())),release.atlas.sha256);
  const mapSource=catalog.pages.find(p=>p.path==='public/apps/sgv-screensaver/valley-map.svg');assert.ok(mapSource);assert.equal((await get('/media/'+mapSource.sha256)).status,404,'arbitrary vault SVG remains download-only');

  await withBrowser(deps,async browser=>{
    const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[],bad=[],external=[];
    await page.setViewport({width:1380,height:950});await page.setRequestInterception(true);
    page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)bad.push([r.status(),r.url()]);});
    page.on('request',request=>{if(/^https?:/.test(request.url())&&new URL(request.url()).origin!==origin){external.push(request.url());void request.abort().catch(()=>{});}else if(request.url()===origin+'/favicon.ico')void request.respond({status:204}).catch(()=>{});else void request.continue().catch(()=>{});});
    try{
      await page.goto(origin+'/wiki/index.html#/page/San%20Gabriel%20Valley%20Field%20Atlas',{waitUntil:'load'});
      await page.waitForFunction(()=>document.querySelector('.wiki-djvu-page-label')?.textContent==='Page 1 of 8');
      assert.equal(await page.$$eval('.wiki-djvu-canvas',nodes=>nodes.length),1);
      for(let n=2;n<=8;n++){await page.click('button[aria-label="Next DjVu page"]');await page.waitForFunction(n=>document.querySelector('.wiki-djvu-page-label').textContent===`Page ${n} of 8`,{},n);}
      assert.equal(await page.$eval('button[aria-label="Next DjVu page"]',n=>n.disabled),true);
      await page.screenshot({path:path.join(ROOT,'.cache/sgv-jar-wiki.png')});
      for(const [app,ready]of [['field-atlas',()=>document.querySelectorAll('[data-scene]').length===5],['djvu-reader',()=>document.getElementById('atlasButton')!==null],['azusa-canyon',()=>document.getElementById('status')?.textContent.startsWith('Local concept loaded')]]){
        await page.goto(origin+'/wiki/'+app+'/index.html',{waitUntil:'load'});await page.waitForFunction(ready);
        if(app==='djvu-reader'){await page.click('#atlasButton');await page.waitForFunction(()=>document.getElementById('status').textContent==='Page 1 of 8 rendered locally.');await assertEmbeddedEbook(page,{pdf:true,scan:true});}
      }
      await page.goto(origin+'/wiki/field-atlas/dalton/index.html',{waitUntil:'load'});
      await page.waitForFunction(()=>document.body.dataset.ready==='true'&&Number(document.body.dataset.frames)>2);
      assert.equal(await page.evaluate(()=>document.body.dataset.mode),'3d');
      assert.equal(await page.evaluate(()=>document.body.dataset.hashCheck),'sample SHA-256 verified');
      assert.equal(await page.evaluate(()=>document.body.dataset.vertices),'32960');
      await page.goto(origin+'/library/index.html',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#intro h2').textContent==='A valley in a jar.');
      assert.deepEqual(errors,[]);assert.deepEqual(bad,[],'no missing JAR asset or bad MIME/module route');assert.deepEqual(external,[],'no external dependency while reading the JAR');
    }finally{await context.close();}
  });
  await stop();
});
