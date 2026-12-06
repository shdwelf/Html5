import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { buildSync } from 'esbuild';
import { createAcmeJobClient } from '../tools/utility-restoration/acme-jobs.mjs';
import { ROOT } from '../tools/utility-restoration/common.mjs';
import { browserDeps, withBrowser } from './lib-browser.mjs';
import { observeUtilityDownloads } from './lib-utility-downloads.mjs';
// This is an original internal fixture, not a replacement suite/launcher/UI and
// never imports/executes the 498,003-byte supplied ACME application.
const deps = await browserDeps(); if (!deps) throw Error('Actual Chromium is mandatory; run npm ci.');
const parent = join(ROOT,'.cache/acme-core/browser'); await mkdir(parent,{recursive:true});const work=await mkdtemp(join(parent,'run-'));
const bundle=buildSync({absWorkingDir:ROOT,entryPoints:['tools/utility-restoration/acme-worker-entry.mjs'],bundle:true,write:false,format:'iife',platform:'browser',target:'es2022',charset:'ascii',minify:true,metafile:true,logLevel:'silent'});
assert.deepEqual(Object.keys(bundle.metafile.inputs).sort(),['tools/utility-restoration/acme-core.mjs','tools/utility-restoration/acme-worker-entry.mjs','tools/utility-restoration/acme-worker.mjs']);
const workerCode=bundle.outputFiles[0].text,json=v=>JSON.stringify(v).replaceAll('<','\\u003c');
function bootFixture(createClient, workerCode) {
  const state={events:[],urls:new Set(),terminated:0,released:0,captured:[],original:new Uint8Array([0,255,0xc3,0xa9,10]),fixture:'real',jobs:null};
  function workerFactory() {
    // The deadline control runs only this original synthetic loop; no imported,
    // uploaded, private or unknown application/project code is ever executed.
    const code=state.fixture==='infinite'?'self.onmessage=()=>{while(true){}};':workerCode;
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));state.urls.add(url);
    let worker;
    try {worker=new Worker(url);} catch(e){URL.revokeObjectURL(url);state.urls.delete(url);throw e;}
    const add=worker.addEventListener.bind(worker),terminate=worker.terminate.bind(worker);
    worker.addEventListener=(name,fn,...args)=>{if(name==='message')state.captured.push(fn);return add(name,fn,...args);};
    worker.terminate=()=>{state.terminated++;terminate();};
    return {worker,release(){URL.revokeObjectURL(url);state.urls.delete(url);state.released++;}};
  }
  state.jobs=createClient({workerFactory,onEvent:e=>{state.events.push(e);document.querySelector('pre').textContent=JSON.stringify(e);}});
  state.run=(operation,input,argument)=>state.jobs.run(operation,input,argument);
  state.download=(text,name)=>{const url=URL.createObjectURL(new Blob([text],{type:'text/html;charset=utf-8'})),a=document.createElement('a');state.urls.add(url);a.href=url;a.download=name;a.click();setTimeout(()=>{URL.revokeObjectURL(url);state.urls.delete(url);},1200);};
  window.fixture=state;
}
const script='('+bootFixture.toString()+')('+createAcmeJobClient.toString()+','+json(workerCode)+');';assert.doesNotMatch(script,/<\/script/iu);
const hash=createHash('sha256').update(script).digest('base64'),app=join(work,'fixture.html');
await writeFile(app,`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>Original ACME computational fixture — not the suite</title><pre></pre><script>${script}</script>`,{mode:0o600});
let browser;
async function boot(location=pathToFileURL(app).href){
  const context=await browser.createBrowserContext(),page=await context.newPage(),directory=await mkdtemp(join(work,'downloads-')),errors=[],requests=[],violations=[];
  page.setDefaultTimeout(8000);const cdp=await page.createCDPSession(),downloads=observeUtilityDownloads(cdp,directory);await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:context.id,downloadPath:directory,eventsEnabled:true});
  page.on('pageerror',e=>errors.push(e.message));await page.exposeFunction('fixtureCsp',v=>violations.push(v));
  await page.evaluateOnNewDocument(()=>{document.addEventListener('securitypolicyviolation',e=>window.fixtureCsp(e.violatedDirective));window.__storage={reads:0,writes:0};const get=Storage.prototype.getItem,set=Storage.prototype.setItem;Storage.prototype.getItem=function(...a){window.__storage.reads++;return get.apply(this,a);};Storage.prototype.setItem=function(...a){window.__storage.writes++;return set.apply(this,a);};});
  await page.setRequestInterception(true);page.on('request',r=>{if(/^(?:file:|data:|blob:)/u.test(r.url()))void r.continue().catch(()=>{});else{requests.push(r.url());void r.abort().catch(()=>{});}});
  await page.goto(location,{waitUntil:'load'});
  return {page,directory,saved:downloads.saved,async close(){try{assert.deepEqual(errors,[]);assert.deepEqual(violations,[]);assert.deepEqual(requests,[]);assert.deepEqual(await page.evaluate(()=>window.__storage),{reads:0,writes:0});if(await page.evaluate(()=>Boolean(window.fixture))){await page.evaluate(()=>window.fixture.jobs.dispose());assert.equal(await page.evaluate(()=>window.fixture.urls.size),0);assert.equal(await page.evaluate(()=>window.fixture.terminated===window.fixture.released),true);}}finally{downloads.dispose();await context.close();}}};
}
async function result(page,operation,input,argument){const id=await page.evaluate((operation,input,argument)=>window.fixture.run(operation,input,argument),operation,input,argument);await page.waitForFunction(id=>window.fixture.events.some(e=>e.id===id&&e.type!=='progress'),{},id);return page.evaluate(id=>window.fixture.events.find(e=>e.id===id&&e.type!=='progress'),id);}
await withBrowser(deps,async instance=>{
  browser=instance;
  await test('real offline workers perform exact fraction/factor/calendar/date/literal/Unicode/byte operations with no imported runtime or storage',async()=>{
    const r=await boot(),p=r.page;
    try{
      assert.deepEqual((await result(p,'fraction','3.141592653589793','100')).value.closest,{numerator:'311',denominator:'99'});
      assert.deepEqual((await result(p,'factor','-360')).value.factors,[{prime:'2',exponent:3},{prime:'3',exponent:2},{prime:'5',exponent:1}]);
      assert.equal((await result(p,'date-offset','1900-02-28','1')).value.iso,'1900-03-01');assert.equal((await result(p,'date-parse','1970-01-01T01:00:00+01:00')).value.epochMilliseconds,0);
      const calendar=(await result(p,'calendar','2000-02')).value;assert.equal(calendar.days,29);assert.ok(calendar.ascii.slice(0,-1).split('\n').every(s=>s.length===78));
      assert.equal((await result(p,'reverse-lines','a\r\nb\r\n')).value,'b\na\n');assert.equal((await result(p,'reverse-codepoints','A😀e\u0301')).value,'\u0301e😀A');
      assert.equal((await result(p,'palindrome','😀x😀')).value.palindrome,true);
      const highlighted=(await result(p,'literal-highlight','[a.*] <b> [a.*]','[a.*]')).value;assert.equal(highlighted.occurrences,2);assert.equal(highlighted.parts.map(p=>p.text).join(''),'[a.*] <b> [a.*]');
      const id=await p.evaluate(()=>window.fixture.run('byte-reverse',window.fixture.original));await p.waitForFunction(id=>window.fixture.events.some(e=>e.id===id&&e.type==='result'),{},id);
      assert.deepEqual(await p.evaluate(id=>[...window.fixture.events.find(e=>e.id===id).value],id),[10,0xa9,0xc3,255,0]);assert.deepEqual(await p.evaluate(()=>[...window.fixture.original]),[0,255,0xc3,0xa9,10]);
    }finally{await r.close();}
  });
  await test('worker-produced escaped HTML is actually downloaded, read byte-for-byte and reopened offline with leading/trailing Unicode payload whitespace intact',async()=>{
    const r=await boot(),p=r.page,payload='\n<img src="https://invalid.example/pixel" onerror="globalThis.bad=1">\n</script><script>bad()</script> & \' " 😀\n';let file;
    try{
      const output=await result(p,'text-html',payload,'pre');assert.equal(output.type,'result');const before=new Set(await readdir(r.directory));
      await p.evaluate(text=>window.fixture.download(text,'escaped-text.html'),output.value);file=await r.saved(before,'.html');assert.equal(file.text,output.value);await p.waitForFunction(()=>window.fixture.urls.size===0);
    }finally{await r.close();}
    const reopened=await boot(pathToFileURL(file.path).href);try{assert.equal(await reopened.page.$eval('pre',n=>n.textContent),payload);assert.equal(await reopened.page.$('script,img,iframe,form,object'),null);assert.equal(await reopened.page.evaluate(()=>globalThis.bad),undefined);}finally{await reopened.close();}
  });
  await test('real yielded factor work can be stopped/replaced; captured stale results never overwrite the new job, and work/unsafe-service errors are honest',async()=>{
    const r=await boot(),p=r.page;
    try{
      const old=await p.evaluate(()=>window.fixture.run('factor','1000036000099'));await p.waitForFunction(id=>window.fixture.events.some(e=>e.id===id&&e.type==='progress'),{},old);
      assert.equal(await p.evaluate(()=>{window.oldListener=window.fixture.captured.at(-1);return window.fixture.jobs.cancel('stop');}),true);
      const current=await p.evaluate(()=>window.fixture.run('fraction','1/8','8'));await p.evaluate(id=>window.oldListener({data:{id,type:'result',value:'STALE_RESULT'}}),old);
      await p.waitForFunction(id=>window.fixture.events.some(e=>e.id===id&&e.type==='result'),{},current);
      assert.equal(await p.evaluate(id=>window.fixture.events.some(e=>e.id===id&&e.type==='result'),old),false);
      assert.deepEqual(await p.evaluate(id=>window.fixture.events.find(e=>e.id===id&&e.type==='result').value.closest,current),{numerator:'1',denominator:'8'});
      const incomplete=await result(p,'factor','1000036000099');assert.equal(incomplete.type,'error');assert.equal(incomplete.error.code,'factor-work');
      for(const [operation,input]of[['securepage','secret'],['http_ping','127.0.0.1'],['date-parse','tomorrow'],['factor','0']])assert.equal((await result(p,operation,input)).type,'error');
      assert.equal(await p.evaluate(()=>window.fixture.urls.size),0);
    }finally{await r.close();}
  });
  await test('the fixed four-second deadline actually terminates an original synthetic infinite worker and a subsequent real operation still succeeds',async()=>{
    const r=await boot(),p=r.page;
    try{
      await p.evaluate(()=>{window.fixture.fixture='infinite';window.start=performance.now();window.job=window.fixture.run('factor','7');});
      await p.waitForFunction(()=>window.fixture.events.some(e=>e.id===window.job&&e.type==='error'),{timeout:8000});
      const receipt=await p.evaluate(()=>({elapsed:performance.now()-window.start,event:window.fixture.events.at(-1),active:window.fixture.jobs.activeId,urls:window.fixture.urls.size,terminated:window.fixture.terminated}));
      assert.equal(receipt.event.error.code,'deadline');assert.ok(receipt.elapsed>=3900&&receipt.elapsed<8000,JSON.stringify(receipt));assert.equal(receipt.active,null);assert.equal(receipt.urls,0);assert.equal(receipt.terminated,1);
      await p.evaluate(()=>window.fixture.fixture='real');assert.equal((await result(p,'factor','17')).value.kind,'prime-magnitude');
    }finally{await r.close();}
  });
  await test('disposal of a real active worker revokes its URL, rejects further jobs and ignores captured late messages instead of repopulating results',async()=>{
    const r=await boot(),p=r.page;
    try{
      const id=await p.evaluate(()=>window.fixture.run('factor','1000036000099'));await p.waitForFunction(id=>window.fixture.events.some(e=>e.id===id&&e.type==='progress'),{},id);
      assert.equal(await p.evaluate(()=>window.fixture.jobs.activeId),id);
      const count=await p.evaluate(()=>{const listener=window.fixture.captured.at(-1),id=window.fixture.jobs.activeId;window.fixture.jobs.dispose();listener({data:{type:'result',id,value:'DISPOSED_RESULT'}});return window.fixture.events.length;});
      assert.equal(await p.evaluate(()=>window.fixture.urls.size),0);assert.equal(await p.evaluate(()=>window.fixture.jobs.activeId),null);assert.equal(await p.evaluate(()=>window.fixture.events.length),count);assert.equal(await p.evaluate(()=>{try{window.fixture.run('factor','2');return false;}catch(e){return /disposed/u.test(e.message);}}),true);
    }finally{await r.close();}
  });
});
