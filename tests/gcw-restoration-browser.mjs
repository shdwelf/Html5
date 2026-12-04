import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../tools/utility-restoration/common.mjs';
import { createGcwBuild, GCW_TOOL_IDS } from '../tools/utility-restoration/gcw.mjs';
import { browserDeps, withBrowser } from './lib-browser.mjs';
const deps=await browserDeps();if(!deps)throw Error('Actual Chromium is mandatory; run npm ci.');
const parent=join(ROOT,'.cache/ordered-utilities/gcw-browser');await mkdir(parent,{recursive:true});const work=await mkdtemp(join(parent,'run-'));
const app=join(work,'index.html');await writeFile(app,createGcwBuild().get('index.html'));
const url=pathToFileURL(app).href;
const fixture={id:'synthetic',gcCode:'GC-TEST',title:'SYNTHETIC NOTES ONLY',notes:'<img src="https://invalid.example/pixel" onerror="window.pwned=1">',variables:[{key:'A',value:5,description:'Synthetic'},{key:'B',value:12,description:'Synthetic'}],formula:'N (A+(B*2)) E (B-A)',lastUpdated:1};
const jsonFile=join(work,'synthetic-notes.json');await writeFile(jsonFile,JSON.stringify({schema:'gcw-notes/1',notes:[fixture]}));
let browser;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function saved(directory,before,suffix){for(let n=0;n<100;n++){const names=(await readdir(directory)).filter(name=>!before.has(name)&&name.endsWith(suffix));if(names.length){const file=join(directory,names[0]);return{path:file,text:await readFile(file,'utf8')}}await delay(50)}assert.fail('No completed actual download '+suffix);}
async function boot(tool='caesar',location=url,preload=false){
 const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[],requests=[],violations=[];
 page.setDefaultTimeout(6000);await page.setViewport({width:1320,height:1000});const directory=await mkdtemp(join(work,'download-'));const cdp=await page.createCDPSession();await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:context.id,downloadPath:directory});
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{errors.push('Unexpected dialog');await d.dismiss()});await page.exposeFunction('gcwViolation',x=>violations.push(x));
 await page.evaluateOnNewDocument((preload,fixture)=>{
  document.addEventListener('securitypolicyviolation',e=>window.gcwViolation(e.violatedDirective));
  if(preload){localStorage.setItem('gcwizard_notes',JSON.stringify([fixture]));localStorage.setItem('gcwizard_favorites','{"bad":"shape"}')}
  window.__noteReads=0;window.__noteWrites=0;const get=Storage.prototype.getItem,set=Storage.prototype.setItem;
  Storage.prototype.getItem=function(key){if(key==='gcwizard_notes')window.__noteReads++;return get.call(this,key)};
  Storage.prototype.setItem=function(key,value){if(key==='gcwizard_notes')window.__noteWrites++;return set.call(this,key,value)};
 },preload,fixture);
 await page.setRequestInterception(true);page.on('request',r=>{if(/^(file:|data:|blob:)/u.test(r.url()))void r.continue().catch(()=>{});else{requests.push(r.url());void r.abort().catch(()=>{})}});
 await page.goto(location+'#tool='+tool,{waitUntil:'load'});await page.waitForSelector(`main[data-gcw-tool="${tool}"]`);
 return{page,directory,async close(){try{assert.deepEqual(errors,[]);assert.deepEqual(requests,[],'no remote request attempts');assert.deepEqual(violations,[],'no hidden CSP failures')}finally{await context.close()}}};
}
async function set(page,selector,value){await page.$eval(selector,(element,value)=>{const proto=element.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(element,value);element.dispatchEvent(new Event('input',{bubbles:true}));element.dispatchEvent(new Event('change',{bubbles:true}));},String(value));}
async function route(page,tool){await page.evaluate(id=>{location.hash='tool='+id},tool);await page.waitForSelector(`main[data-gcw-tool="${tool}"]`);}
const mainText=p=>p.$eval('main',n=>n.textContent);
async function clickText(page,text){const handles=await page.$$('main button');for(const h of handles){if((await h.evaluate(n=>n.textContent)).trim()===text){await h.click();return}}assert.fail('Missing button '+text);}
try{await withBrowser(deps,async instance=>{
 browser=instance;
 await test('complete original UI boots every one of 26 tools with no remote/CSP/JS failures and fits 320px',async()=>{
  const r=await boot();try{for(const id of GCW_TOOL_IDS){await route(r.page,id);const expected=id==='braille'?'Interactive Braille Decoder':id==='roman'?'Roman Numerals Converter':id==='maritime'?'International Maritime Signal Flags':id==='sequences'?'Mathematical Sequences Cheat Sheet':null;const rendered=await mainText(r.page);if(expected)assert.ok(rendered.includes(expected),id);else assert.ok(rendered.length>150,id);assert.ok(!rendered.includes('Tool coming soon...'),id);}await route(r.page,'braille');assert.equal(await r.page.$$eval('main button',nodes=>nodes.length),7);await r.page.setViewport({width:320,height:844});await route(r.page,'scratchpad');assert.equal(await r.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await r.page.screenshot({path:join(work,'gcw-320px.png'),fullPage:true});}finally{await r.close()}
 });
 await test('real cipher operations and repaired dateline/UTM/exact integer tools produce actual useful results',async()=>{
  const r=await boot(),p=r.page;try{
   await set(p,'main textarea','Attack at dawn');await set(p,'main input[type=range]',3);assert.ok((await mainText(p)).includes('Dwwdfn dw gdzq'));
   await route(p,'playfair');await set(p,'main input[type=text]','PLAYFAIR EXAMPLE');await set(p,'main textarea','HIDETHEGOLDINTHETREESTUMP');assert.ok((await mainText(p)).includes('BM OD ZB XD NA BE KU DM UI XM MO UV IF'));
   await route(p,'coord-convert');assert.ok((await mainText(p)).includes('33N 389919E 5819699N'));
   await route(p,'midpoint');
   const inputs=await p.$$('main input[type=text]');assert.equal(inputs.length,4);
   for(const[i,value]of['0','179','0','-179'].entries())await inputs[i].evaluate((element,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(element,value);element.dispatchEvent(new Event('input',{bubbles:true}));},value);
   assert.match(await mainText(p),/W 180° 0\.000/u);
   await inputs[0].evaluate(element=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(element,'');element.dispatchEvent(new Event('input',{bubbles:true}));});assert.match(await p.$eval('main [role=alert]',n=>n.textContent),/Coordinates refused/u);
   await route(p,'base-converter');await set(p,'main input[type=text]','9007199254740993');assert.ok((await mainText(p)).includes('20000000000001'));
   await route(p,'prime-numbers');await set(p,'main input[type=number]','999999999999999');assert.match(await p.$eval('main [role=alert]',n=>n.textContent),/Factorization refused/u);
  }finally{await r.close()}
 });
 await test('explicit notes JSON imports/exports use the actual scratchpad and never auto-read/write old notes',async()=>{
  const r=await boot('scratchpad',url,true),p=r.page;try{
   assert.equal(await p.evaluate(()=>window.__noteReads),0);assert.equal(await p.evaluate(()=>window.__noteWrites),0);
   await(await p.$('[data-gcw-import-notes]')).uploadFile(jsonFile);await p.waitForFunction(()=>document.querySelector('input[placeholder="e.g. The Berlin Enigma"]').value==='SYNTHETIC NOTES ONLY');
   assert.ok((await mainText(p)).includes('N 29 E 7'));assert.equal(await p.$('main img,main script'),null);assert.equal(await p.evaluate(()=>window.pwned),undefined);
   let before=new Set(await readdir(r.directory));await p.click('[data-gcw-export-notes]');assert.deepEqual(JSON.parse((await saved(r.directory,before,'.json')).text).notes,[fixture]);
   await route(p,'caesar');await route(p,'scratchpad');assert.equal(await p.$eval('input[placeholder="e.g. The Berlin Enigma"]',n=>n.value),fixture.title,'notes survive navigation in session memory');
   await p.reload({waitUntil:'load'});await p.waitForSelector('main[data-gcw-tool="scratchpad"]');assert.notEqual(await p.$eval('input[placeholder="e.g. The Berlin Enigma"]',n=>n.value),fixture.title,'reload does not restore legacy notes automatically');
   await p.click('[data-gcw-legacy-notes]');await p.waitForFunction(()=>document.querySelector('input[placeholder="e.g. The Berlin Enigma"]').value==='SYNTHETIC NOTES ONLY');assert.equal(await p.evaluate(()=>window.__noteReads),1);
   const invalid=join(work,'invalid-notes.json');await writeFile(invalid,JSON.stringify([fixture,fixture]));await(await p.$('[data-gcw-import-notes]')).uploadFile(invalid);await p.waitForFunction(()=>document.body.textContent.includes('Import refused; session unchanged'));assert.equal(await p.$eval('input[placeholder="e.g. The Berlin Enigma"]',n=>n.value),fixture.title);
   await p.click('[data-gcw-clear-notes]');assert.equal(await p.evaluate(()=>window.__noteWrites),0);
  }finally{await r.close()}
 });
 await test('pending file import cannot repopulate a cleared or navigated-away scratchpad',async()=>{
  const r=await boot('scratchpad'),p=r.page;try{
   await p.evaluate(()=>{const original=File.prototype.text;File.prototype.text=function(){const file=this;window.__pendingRead=true;return new Promise(resolve=>{window.__releaseRead=()=>original.call(file).then(resolve)})}});
   await(await p.$('[data-gcw-import-notes]')).uploadFile(jsonFile);await p.waitForFunction(()=>window.__pendingRead);await p.click('[data-gcw-clear-notes]');await p.evaluate(()=>window.__releaseRead());await new Promise(resolve=>setTimeout(resolve,80));assert.equal(await p.$eval('input[placeholder="e.g. The Berlin Enigma"]',n=>n.value),'');
   await p.evaluate(()=>window.__pendingRead=false);await(await p.$('[data-gcw-import-notes]')).uploadFile(jsonFile);await p.waitForFunction(()=>window.__pendingRead);await route(p,'caesar');await p.evaluate(()=>window.__releaseRead());await new Promise(resolve=>setTimeout(resolve,80));await route(p,'scratchpad');assert.equal(await p.$eval('input[placeholder="e.g. The Berlin Enigma"]',n=>n.value),'');
  }finally{await r.close()}
 });
 await test('miner produces a real raw match and Stop rejects a late real SHA completion',async()=>{
  const r=await boot('vanity-miner'),p=r.page;try{
   const selects=await p.$$('main select');assert.equal(selects.length,3);await selects[0].select('prefix');await selects[2].select('custom');
   await set(p,'main input[placeholder="e.g. dead, cafe, 1337, abc..."]','AAAA');
   const texts=await p.$$('main input[type=text]');await texts[1].evaluate(e=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'A');e.dispatchEvent(new Event('input',{bubbles:true}));});await set(p,'main input[type=number]',4);
   await clickText(p,'Start Mining');await p.waitForFunction(()=>document.querySelector('main').textContent.includes('Found Matches (1)'));assert.ok((await mainText(p)).includes('AAAA'));
   await clickText(p,'Clear');await selects[1].select('sha256');await set(p,'main input[placeholder="e.g. dead, cafe, 1337, abc..."]',createHash('sha256').update('AAAA').digest('hex').slice(0,4));
   await p.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>{window.__hashPending=true;return new Promise(resolve=>{window.__releaseHash=()=>original(...args).then(resolve)})}});
   await clickText(p,'Start Mining');await p.waitForFunction(()=>window.__hashPending);await clickText(p,'Stop');assert.ok(!(await mainText(p)).includes('Found Matches (1)'));
   await selects[1].select('raw');await set(p,'main input[placeholder="e.g. dead, cafe, 1337, abc..."]','AAAA');await clickText(p,'Start Mining');await p.waitForFunction(()=>document.querySelector('main').textContent.includes('Found Matches (1)'));await p.evaluate(()=>window.__releaseHash());await delay(80);assert.ok((await mainText(p)).includes('Found Matches (1)'));assert.ok(!(await mainText(p)).includes('Found Matches (2)'));
  }finally{await r.close()}
 });
 await test('all seven symbol tools have actual useful controls/reference output, including repaired Pigpen X wedges',async()=>{
  const r=await boot('pigpen'),p=r.page;try{
   await set(p,'main input','SUW');await p.waitForFunction(()=>document.querySelectorAll('main svg[width="48"]').length===3);const letters=await p.$$eval('main svg[width="48"]',xs=>xs.map(n=>({letter:n.getAttribute('data-gcw-pigpen-letter'),lines:n.querySelectorAll('line').length,dots:n.querySelectorAll('circle').length})));assert.deepEqual(letters,[{letter:'S',lines:2,dots:0},{letter:'U',lines:2,dots:0},{letter:'W',lines:2,dots:1}]);
   await route(p,'braille');await clickText(p,'Clear');await p.click('[data-gcw-dot="0"]');await p.waitForFunction(()=>document.querySelector('[aria-label="Braille decoded letter"]').textContent==='A');await p.click('[data-gcw-dot="1"]');await p.waitForFunction(()=>document.querySelector('[aria-label="Braille decoded letter"]').textContent==='B');
   await route(p,'morse');await set(p,'main input','SOS');assert.ok((await mainText(p)).includes('... --- ...'));await clickText(p,'Morse → Text');await set(p,'main input','... --- ... / ..---');assert.ok((await mainText(p)).includes('SOS 2'));
   await route(p,'resistor');const selectors=await p.$$('main select');for(const[i,v]of ['1','0','2','10'].entries())await selectors[i].select(v);assert.ok((await mainText(p)).includes('1.0 kΩ ±5%'));
   await route(p,'maritime');assert.equal(await p.$$eval('[data-gcw-flag]',xs=>xs.length),26);assert.equal(await p.$$eval('[data-gcw-flag] svg',xs=>xs.length),26);assert.match(await p.$eval('[data-gcw-flag="A"]',n=>n.textContent),/Alpha/u);assert.match(await p.$eval('[data-gcw-flag="Z"]',n=>n.textContent),/Zulu/u);
   await route(p,'periodic');assert.equal(await p.$$eval('[data-gcw-element]',xs=>xs.length),118);await set(p,'main input','Gold');assert.equal(await p.$$eval('[data-gcw-element]',xs=>xs.length),1);assert.match(await p.$eval('[data-gcw-element="79"]',n=>n.textContent),/AuGold/u);await set(p,'main input','118');assert.match(await p.$eval('[data-gcw-element="118"]',n=>n.textContent),/Oganesson/u);
   await route(p,'roman');await set(p,'main input[type=number]','3999');assert.ok((await mainText(p)).includes('MMMCMXCIX'));await set(p,'main input[type=text]','IC');assert.ok((await mainText(p)).includes('Input refused'));
  }finally{await r.close()}
 });
 await test('clipboard rejection and an oversized real notes file preserve state without unhandled errors or false success',async()=>{
  const r=await boot('caesar'),p=r.page;try{await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('synthetic denied')}}}));await clickText(p,'Copy Result');await p.waitForFunction(()=>document.body.textContent.includes('Clipboard refused;'));
   await route(p,'scratchpad');const title=await p.$eval('input[placeholder="e.g. The Berlin Enigma"]',n=>n.value),large=join(work,'oversized-notes.json');await writeFile(large,'x'.repeat(1048577));await p.evaluate(()=>{window.__fileReads=0;const text=File.prototype.text;File.prototype.text=function(){window.__fileReads++;return text.call(this)}});await(await p.$('[data-gcw-import-notes]')).uploadFile(large);await p.waitForFunction(()=>document.body.textContent.includes('Import refused; session unchanged'));assert.equal(await p.evaluate(()=>window.__fileReads),0);assert.equal(await p.$eval('input[placeholder="e.g. The Berlin Enigma"]',n=>n.value),title);
  }finally{await r.close()}
 });
 await test('actual bounded Morse oscillator/flash resources end, stop and cancel when navigating within the symbol component',async()=>{
  const r=await boot('morse'),p=r.page;try{
   await p.evaluate(()=>{window.__audio={started:0,closed:0};const Real=AudioContext;window.AudioContext=class extends Real{createOscillator(){const o=super.createOscillator(),start=o.start.bind(o);o.start=(...a)=>{window.__audio.started++;return start(...a)};return o}close(){window.__audio.closed++;return super.close()}}});
   await set(p,'main input','E');await clickText(p,'Beep');await p.waitForFunction(()=>window.__audio.started===1);await p.waitForFunction(()=>window.__audio.closed===1);
   await set(p,'main input','SOS SOS');await clickText(p,'Beep');await p.waitForFunction(()=>window.__audio.started===2);await clickText(p,'Flash');await p.waitForFunction(()=>document.querySelector('[data-gcw-symbol-panel]').classList.contains('bg-amber-400'));await route(p,'roman');await p.waitForFunction(()=>window.__audio.closed===2);assert.equal(await p.$eval('[data-gcw-symbol-panel]',n=>n.classList.contains('bg-amber-400')),false);await delay(350);assert.equal(await p.$eval('[data-gcw-symbol-panel]',n=>n.classList.contains('bg-amber-400')),false);
   await route(p,'morse');await set(p,'main input','SOS');await clickText(p,'Flash');await clickText(p,'Flash');await delay(350);assert.equal(await p.$eval('[data-gcw-symbol-panel]',n=>n.classList.contains('bg-amber-400')),false);await clickText(p,'Morse → Text');await set(p,'main input','.'.repeat(65));await clickText(p,'Beep');await p.waitForFunction(()=>document.body.textContent.includes('Morse audio refused'));assert.equal(await p.evaluate(()=>window.__audio.started),2);
  }finally{await r.close()}
 });
 await test('self HTML download excludes session DOM/data and reboots the complete app offline',async()=>{
  const r=await boot('scratchpad'),p=r.page;let download;try{
   await(await p.$('[data-gcw-import-notes]')).uploadFile(jsonFile);await p.waitForFunction(()=>document.body.textContent.includes('SYNTHETIC NOTES ONLY'));
   const before=new Set(await readdir(r.directory));await p.click('header button[title="Download offline HTML"]');download=await saved(r.directory,before,'.html');assert.ok(!download.text.includes('SYNTHETIC NOTES ONLY'));assert.ok(download.text.length>400000);
  }finally{await r.close()}
  const reboot=await boot('morse',pathToFileURL(download.path).href);try{assert.ok((await mainText(reboot.page)).includes('Morse'));}finally{await reboot.close()}
 });
});}finally{/* Browser lifecycle is owned by withBrowser. No server or network remains. */}
