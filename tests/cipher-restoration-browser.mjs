import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../tools/utility-restoration/common.mjs';
import { createCipherBuild, CIPHER_TABS } from '../tools/utility-restoration/cipher.mjs';
import { browserDeps, withBrowser } from './lib-browser.mjs';
const deps=await browserDeps();if(!deps)throw Error('Actual Chromium is mandatory; run npm ci.');
const parent=join(ROOT,'.cache/ordered-utilities/cipher-browser');await mkdir(parent,{recursive:true});const work=await mkdtemp(join(parent,'run-'));
const app=join(work,'index.html');await writeFile(app,createCipherBuild().get('index.html'));const url=pathToFileURL(app).href;
const fixture={schema:'cipher-recipe/1',input:'SYNTHETIC RECIPE 🌍 <img src="https://invalid.example/pixel" onerror="window.pwned=1">',recipe:[{opId:'to-base64',params:{}},{opId:'from-base64',params:{}}]};
const recipeFile=join(work,'recipe.json');await writeFile(recipeFile,JSON.stringify(fixture));
let browser;const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function saved(dir,before,suffix){for(let n=0;n<100;n++){const name=(await readdir(dir)).find(x=>!before.has(x)&&x.endsWith(suffix));if(name){const path=join(dir,name);return{path,text:await readFile(path,'utf8')}}await delay(50)}assert.fail('No completed actual download '+suffix)}
async function boot(tab='enigma',location=url){
 const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[],requests=[],violations=[];page.setDefaultTimeout(5000);await page.setViewport({width:1320,height:1000});const directory=await mkdtemp(join(work,'download-'));const cdp=await page.createCDPSession();await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:context.id,downloadPath:directory});
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{errors.push('Unexpected dialog: '+d.message());await d.dismiss()});await page.exposeFunction('cipherViolation',x=>violations.push(x));
 await page.evaluateOnNewDocument(()=>{document.addEventListener('securitypolicyviolation',e=>window.cipherViolation(e.violatedDirective));window.__storageOps=[];for(const method of ['getItem','setItem','removeItem']){const orig=Storage.prototype[method];Storage.prototype[method]=function(...args){window.__storageOps.push([method,args[0]]);return orig.apply(this,args)}}});
 await page.setRequestInterception(true);page.on('request',r=>{if(/^(file:|data:|blob:)/u.test(r.url()))void r.continue().catch(()=>{});else{requests.push(r.url());void r.abort().catch(()=>{})}});
 await page.goto(location+'#tab='+tab,{waitUntil:'load'});await page.waitForSelector(`main[data-cipher-tab="${tab}"]`);
 return{page,directory,async close(){try{assert.deepEqual(errors,[],'no uncaught errors/dialogs');assert.deepEqual(requests,[],'no remote requests attempted');assert.deepEqual(violations,[],'no masked CSP failures');assert.deepEqual(await page.evaluate(()=>window.__storageOps),[],'session-only: no Web Storage reads/writes')}finally{await context.close()}}};
}
async function set(page,selector,value){await page.$eval(selector,(e,v)=>{const proto=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));},String(value));}
async function setAll(page,selector,values){const rows=await page.$$(selector);assert.equal(rows.length,values.length);for(let i=0;i<values.length;i++)await rows[i].evaluate((e,v)=>{const p=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}));},values[i]);}
async function click(page,text){for(const h of await page.$$('main button'))if((await h.evaluate(n=>n.textContent)).trim()===text){await h.click();return}assert.fail('Missing button '+text)}
async function route(page,id){await page.evaluate(id=>location.hash='tab='+id,id);await page.waitForSelector(`main[data-cipher-tab="${id}"]`)}
const text=p=>p.$eval('main',n=>n.textContent);
const compact=p=>p.$eval('main',n=>n.textContent.replace(/\s/gu,''));
const waitContains=(p,value)=>p.waitForFunction(value=>document.querySelector('main').textContent.includes(value),{},value);
try{await withBrowser(deps,async instance=>{browser=instance;
 await test('complete supplied UI: all 29 tabs, 38 reference-only entries, 32 Kitchen operations and 320px rendering',async()=>{
  const r=await boot(),p=r.page;try{for(const id of CIPHER_TABS){await route(p,id);assert.ok(await p.$('main h1'),id);assert.ok((await text(p)).length>500,id);assert.ok((await p.$eval('[data-cipher-limit]',n=>n.textContent)).length>40,id)}await route(p,'museum');assert.match(await text(p),/Cipher Reference/u);await route(p,'norkator');await click(p,'Java Repository Index');await p.waitForFunction(()=>document.querySelectorAll('main tbody tr').length===38);assert.match(await text(p),/Certificate/u);assert.match(await text(p),/Signature/u);await route(p,'kitchen');assert.equal(await p.$$eval('main button[data-cipher-operation]',xs=>xs.length),32);await p.setViewport({width:320,height:844});for(const id of ['kitchen','manual','enigma']){await route(p,id);assert.ok(await p.$('main h1'));assert.ok(await p.$eval('main button[data-cipher-clear-session]',n=>n.getBoundingClientRect().width>20));}await p.screenshot({path:join(work,'cipher-320px.png'),fullPage:true});}finally{await r.close()}
 });
 await test('actual Enigma/Lorenz/Chaocipher batch controls execute known vectors and preserve tape controls',async()=>{
  const r=await boot(),p=r.page;try{await set(p,'main textarea','AAAAA');await click(p,'PROCESS BATCH MESSAGE');await p.waitForFunction(()=>document.querySelector('[aria-label="Enigma tape"]').textContent==='BDZGO');await p.click('main button[title="Clear tape"]');await set(p,'main input[type=number]','0');await click(p,'PROCESS BATCH MESSAGE');await waitContains(p,'Operation refused:');assert.ok(await p.$('main h1'));
   await route(p,'lorenz');await click(p,'Teleprinter XOR Studio');await set(p,'main textarea','THE QUICK BROWN FOX');await click(p,'PROCESS TELEPRINTER BATCH');await p.waitForFunction(()=>!document.querySelector('[aria-label="Lorenz model tape"]').textContent.includes('Teleprinter tape ready'));const encrypted=await p.$eval('[aria-label="Lorenz model tape"]',n=>n.textContent);assert.equal(encrypted.length,19);await click(p,'12-Wheel Assembly');await click(p,'Reset to 0');await click(p,'Teleprinter XOR Studio');await set(p,'main textarea',encrypted);await click(p,'PROCESS TELEPRINTER BATCH');await p.waitForFunction(()=>document.querySelector('[aria-label="Lorenz model tape"]').textContent==='THE␠QUICK␠BROWN␠FOX');
   await route(p,'chaocipher');await click(p,'Standard');await set(p,'main textarea','WELLDONEISBETTERTHANWELLSAID');await click(p,'PROCESS BATCH MESSAGE');await p.waitForFunction(()=>document.querySelector('main').textContent.replace(/\s/gu,'').includes('OAHQHCNYNXTSZJRRHJBYHQKSOUJY'));
  }finally{await r.close()}
 });
 await test('manual controls perform first-click decrypt correctly; OTP refuses pad repetition and tap/Trifid preserve their alphabets',async()=>{
  const r=await boot('manual'),p=r.page;try{
   await set(p,'main textarea','HELLO');await set(p,'main input[type=text]','X');await click(p,'PROCESS OTP');await waitContains(p,'Pad must contain at least one independent letter per message letter');
   await set(p,'main input[type=text]','XMCKL');await click(p,'PROCESS OTP');await waitContains(p,'EQNVZ');await set(p,'main textarea','EQNVZ');await click(p,'Decrypt');await click(p,'PROCESS OTP');await waitContains(p,'HELLO');
   await click(p,'Playfair');await setAll(p,'main input[type=text]',['PLAYFAIR EXAMPLE','BMODZBXDNABEKUDMUIXMMOUVIF']);await click(p,'Decrypt Playfair');await p.waitForFunction(()=>document.querySelector('main').textContent.replace(/\s/gu,'').includes('HIDETHEGOLDINTHETREXESTUMP'));
   await click(p,'Trifid');await set(p,'main input[type=text]','TRIFID');await set(p,'main textarea','TDXXB RRIVP BSROA LRODG GBZAO FSYP');await click(p,'Decrypt');await p.waitForFunction(()=>document.querySelector('main').textContent.replace(/\s/gu,'').includes('DEFENDTHEEASTWALLOFTHECASTLE.'));
   await click(p,'Four-Square');await setAll(p,'main input[type=text]',['A','B']);await set(p,'main textarea','ABC');await click(p,'Decrypt');await waitContains(p,'complete I/J-merged pairs');
   await click(p,'Tap Code');await set(p,'main textarea','2-3 / 1-5 / 3-1 / 3-1 / 3-4');await click(p,'Taps → Text');await waitContains(p,'HELLO');await set(p,'main textarea','1junk-2');await click(p,'Taps → Text');await waitContains(p,'Tap code requires row-col pairs');
  }finally{await r.close()}
 });
 await test('Kitchen operations/strict failures use real React recipe state rather than a disconnected fixture',async()=>{
  const r=await boot('kitchen'),p=r.page;try{await p.click('[data-cipher-clear-recipe]');await set(p,'[aria-label="Recipe input"]','Berlin 🌍');const add=await p.$$('main button[data-cipher-operation]');await add[0].click();await p.waitForFunction(()=>document.querySelector('[aria-label="Recipe output"]').textContent==='QmVybGluIPCfjI0=');await add[1].click();assert.equal(await p.$eval('[aria-label="Recipe output"]',n=>n.textContent),'Berlin 🌍');await p.click('[data-cipher-clear-recipe]');await set(p,'[aria-label="Recipe input"]','QR==');await add[1].click();await waitContains(p,'Noncanonical Base64');assert.equal(await p.$eval('[aria-label="Recipe output"]',n=>n.textContent),'Result will appear here...');
  }finally{await r.close()}
 });
 await test('actual recipe download/reimport rejects hostile schema/oversized files, stays memory-only and handles clipboard rejection',async()=>{
  const r=await boot('kitchen'),p=r.page;try{await(await p.$('[data-cipher-import-recipe]')).uploadFile(recipeFile);await p.waitForFunction(()=>document.querySelector('[aria-label="Recipe input"]').value.includes('SYNTHETIC RECIPE'));assert.equal(await p.$eval('[aria-label="Recipe output"]',n=>n.textContent),fixture.input);assert.equal(await p.$('main img,main script'),null);assert.equal(await p.evaluate(()=>window.pwned),undefined);
   const before=new Set(await readdir(r.directory));await p.click('[data-cipher-export-recipe]');const downloaded=await saved(r.directory,before,'.json');assert.deepEqual(JSON.parse(downloaded.text),fixture);await p.click('[data-cipher-clear-recipe]');await(await p.$('[data-cipher-import-recipe]')).uploadFile(downloaded.path);await p.waitForFunction(()=>document.querySelector('[aria-label="Recipe input"]').value.includes('SYNTHETIC RECIPE'));assert.equal(await p.$eval('[aria-label="Recipe input"]',n=>n.value),fixture.input);
   for(const[name,content]of [['invalid.json',JSON.stringify({...fixture,extra:true})],['oversized.json','x'.repeat(128*1024+1)]]){const path=join(work,name);await writeFile(path,content);await(await p.$('[data-cipher-import-recipe]')).uploadFile(path);await waitContains(p,'Import refused; session unchanged');assert.equal(await p.$eval('[aria-label="Recipe input"]',n=>n.value),fixture.input);}
   await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('synthetic denied')}}}));await p.click('[aria-label="Copy recipe output"]');await waitContains(p,'Clipboard unavailable or denied');
   await route(p,'manual');await route(p,'kitchen');assert.equal(await p.$eval('[aria-label="Recipe input"]',n=>n.value),fixture.input,'same-session recipe survives navigation in memory');await p.reload({waitUntil:'load'});await p.waitForSelector('[aria-label="Recipe input"]');assert.ok(!(await p.$eval('[aria-label="Recipe input"]',n=>n.value)).includes('SYNTHETIC RECIPE'),'reload does not restore session work');
  }finally{await r.close()}
 });
 await test('pending recipe reads cannot repopulate a cleared, navigated-away or globally reset session',async()=>{
  const r=await boot('kitchen'),p=r.page;try{
   await p.evaluate(()=>{const original=File.prototype.text;File.prototype.text=function(){const file=this;window.__pendingRead=true;return new Promise(resolve=>{window.__releaseRead=()=>original.call(file).then(resolve)})}});
   for(const mode of ['clear','navigate','global']){await p.evaluate(()=>window.__pendingRead=false);await(await p.$('[data-cipher-import-recipe]')).uploadFile(recipeFile);await p.waitForFunction(()=>window.__pendingRead);if(mode==='clear')await p.click('[data-cipher-clear-recipe]');if(mode==='navigate')await route(p,'manual');if(mode==='global')await p.click('[data-cipher-clear-session]');await p.evaluate(()=>window.__releaseRead());await delay(80);if(mode==='navigate')await route(p,'kitchen');assert.equal(await p.$eval('[aria-label="Recipe input"]',n=>n.value),'');}
  }finally{await r.close()}
 });
 await test('all 14 retained port demonstrations execute fixed controls through their actual browser handlers',async()=>{
  const r=await boot('norkator'),p=r.page;try{const controls=[
   ['autokey','ATTACKATDAWN',{key:'QUEENLY'},'QNXEPVYTWTWP'],['beaufort','ATTACKATDAWN',{key:'SECRET'},'SLJRCJSLZRIG'],['porta','ATTACKATDAWN',{key:'COMMAND'},'OMATPQOFXTDA'],['scytale','ATTACKATDAWN',{diameter:'4'},'ACDTKATAWATN'],['navajo','AB',{},'WOL-LA-CHEE SHUSH'],['rc4','Plaintext',{key:'Key'},'BBF316E8D940AF0AD3'],['rle','111AA🌍🌍',{},'rle1.[[3,"1"],[2,"A"],[2,"🌍"]]'],['piglatin','hello',{},'ellohay'],['base58','Hello World',{},'JxF12TrwUP45BMd'],['adler32','Wikipedia',{},'11E60398'],['crc32','123456789',{},'CBF43926'],['elf32','abc',{},'00006783'],['xor8','abc',{},'60'],['sum8','abc',{},'26']
  ];assert.equal(await p.$$eval('[data-cipher-port]',rows=>rows.length),14);for(const[id,input,params,expected]of controls){await p.click(`[data-cipher-port="${id}"]`);for(const[key,value]of Object.entries(params))await set(p,`[data-cipher-port-param="${key}"]`,value);await set(p,'[data-cipher-port-input]',input);await click(p,'EXECUTE CONVERTED ALGORITHM');await p.waitForFunction(value=>document.querySelector('[data-cipher-port-output]').textContent===value,{},expected);}
  }finally{await r.close()}
 });
 await test('sharing, machine controls and bounded raster/model inputs are actionable and fail without crashing React',async()=>{
  const r=await boot('secretsplit'),p=r.page;try{await set(p,'main input[type=text]','1234');await click(p,'GENERATE SHARES');await waitContains(p,'Share #1');await route(p,'bc52');assert.equal(await p.$$eval('button[title^="Pin "]',xs=>xs.length),6*47);await click(p,'C-52 (Regular Stepping)');await p.waitForFunction(()=>document.querySelectorAll('button[title^="Pin "]').length===25+26+29+31+34+37);await route(p,'m209');await click(p,'Bars & Lugs');await p.waitForSelector('select[aria-label^="Bar "]');assert.equal(await p.$$eval('select[aria-label^="Bar "]',xs=>xs.length),54);await route(p,'secom');await set(p,'main textarea','bad *');assert.ok(await p.$('main h1'));await route(p,'rasterschluessel');await set(p,'main textarea','A'.repeat(500));await waitContains(p,'Input refused or empty');
  }finally{await r.close()}
 });
 await test('Morse uses local, opt-in audio and cancels active tones on stop/unmount without external speech',async()=>{
  const r=await boot('telegraph'),p=r.page;try{
   await p.evaluate(()=>{window.__tones={started:0,stopped:0,closed:0};const Real=window.AudioContext;window.AudioContext=class extends Real{createOscillator(){const oscillator=super.createOscillator(),start=oscillator.start.bind(oscillator),stop=oscillator.stop.bind(oscillator);oscillator.start=(...a)=>{window.__tones.started++;return start(...a)};oscillator.stop=(...a)=>{window.__tones.stopped++;return stop(...a)};return oscillator}close(){window.__tones.closed++;return super.close()}}});
   assert.equal(await p.evaluate(()=>window.__tones.started),0);await set(p,'main textarea','E');await click(p,'Transmit');await delay(300);assert.equal(await p.evaluate(()=>window.__tones.started),0,'default muted');await p.waitForFunction(()=>![...document.querySelectorAll('main button')].some(b=>b.textContent.trim()==='Stop'));
   await p.click('button[title="Unmute Audio"]');await set(p,'main textarea','T');await click(p,'Transmit');await p.waitForFunction(()=>window.__tones.started>0);await route(p,'manual');await p.waitForFunction(()=>window.__tones.closed>0);const snapshot=await p.evaluate(()=>window.__tones);assert.ok(snapshot.stopped>0);await delay(350);assert.equal(await p.evaluate(()=>window.__tones.started),snapshot.started,'stale transmitter cannot start another tone after unmount');
  }finally{await r.close()}
 });
 await test('self HTML download excludes rendered session/recipe data and reopens all tabs fully offline',async()=>{
  const r=await boot('kitchen'),p=r.page;let downloaded;try{await(await p.$('[data-cipher-import-recipe]')).uploadFile(recipeFile);await p.waitForFunction(()=>document.querySelector('[aria-label="Recipe input"]').value.includes('SYNTHETIC RECIPE'));const before=new Set(await readdir(r.directory));await p.click('button[data-cipher-download-html]');downloaded=await saved(r.directory,before,'.html');assert.ok(!downloaded.text.includes('SYNTHETIC RECIPE'));assert.ok(downloaded.text.length>1000000);}finally{await r.close()}
  const reopened=await boot('chaocipher',pathToFileURL(downloaded.path).href);try{assert.ok((await text(reopened.page)).includes('CHAOCIPHER'));await route(reopened.page,'kitchen');assert.ok(!(await reopened.page.$eval('[aria-label="Recipe input"]',n=>n.value)).includes('SYNTHETIC RECIPE'));}finally{await reopened.close()}
 });
 });}finally{/* withBrowser owns the actual Chromium process. */}
