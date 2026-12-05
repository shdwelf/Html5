// SPDX-License-Identifier: GPL-2.0-only
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { CARD,LIMITS,TEMPLATES,createProject,validateProject,svgCard,addressCheck,retailCard,eddmCheck,messageOverflows } from '../apps/postcard-forge/core.js';
import { assertDjvuHeader,setDjvuDpi,inspectDjvu,rasterPdf } from '../apps/postcard-forge/formats.js';
import { imageDimensions } from '../apps/postcard-forge/image-input.js';
import { SHEETS,stationerySvg } from '../apps/postcard-forge/stationery.js';
import { buildPostcardForge } from '../scripts/build-postcard-forge.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url)),hash=b=>createHash('sha256').update(b).digest('hex');
function infoDjvu(){const b=new ArrayBuffer(34),u=new Uint8Array(b),v=new DataView(b);u.set(new TextEncoder().encode('AT&TFORM'));v.setUint32(8,22);u.set(new TextEncoder().encode('DJVUINFO'),12);v.setUint32(20,10);v.setUint16(24,1800);v.setUint16(26,1200);v.setUint16(30,100,true);return b;}
test('ten original templates use exact trim, outward bleed and separate non-exporting guides',()=>{
  assert.equal(TEMPLATES.length,10);assert.equal(new Set(TEMPLATES.map(t=>t.id)).size,10);assert.equal(CARD.dpi,300);
  for(const t of TEMPLATES){const p=createProject(t.id),svg=svgCard(p);assert.deepEqual(validateProject(p),p);assert.match(svg,/width="6in" height="4in" viewBox="0 0 600 400"/u);assert.doesNotMatch(svg,/data-guide|data-move|<script|foreignObject/u);assert.match(svgCard(p,{guides:true}),/data-guide="true"/u);assert.match(svgCard(p,{bleed:true}),/width="6.25in" height="4.25in" viewBox="-12.5 -12.5 625 425"/u);assert.match(svgCard(p,{side:'back'}),/barcode-clear-zone/u);}
});
test('projects reject unknown fields, executable images, external URLs, non-finite state and hostile text is escaped',()=>{
  const p=createProject();for(const change of [{schema:'x'},{extra:1},{caption:'x'.repeat(77)},{size:NaN},{captionX:221},{color:'url(https://invalid)'},{image:'https://example.test/image.png'},{image:'data:image/svg+xml;base64,PHN2Zz4='},{caption:'\u0000'}])assert.throws(()=>validateProject({...p,...change}));
  const missing={...p};delete missing.street;assert.throws(()=>validateProject(missing));
  p.caption='<script>alert(1)</script> & "';p.message='<img src=x onerror=alert(1)>';const svg=svgCard(p);assert.match(svg,/&lt;script&gt;/u);assert.doesNotMatch(svg,/<script>/u);assert.doesNotMatch(svgCard(p,{side:'back'}),/<img/u);assert.throws(()=>svgCard(p,{side:'both'}));
});
test('address syntax is explicitly not deliverability; retail and EDDM classes are distinct',()=>{
  const p=createProject();assert.equal(addressCheck(p).valid,false);Object.assign(p,{recipient:'Test person',street:'123 Example St',city:'Example',state:'CA',zip:'91740-1234'});assert.equal(addressCheck(p).valid,true);assert.match(addressCheck(p).title,/not USPS verified/u);assert.equal(addressCheck({...p,zip:'1234'}).valid,false);assert.equal(retailCard().valid,true);assert.equal(retailCard({length:9,height:6}).valid,false);assert.equal(retailCard({thickness:0.006}).valid,false);assert.equal(eddmCheck().valid,false);assert.equal(eddmCheck({length:11,height:6.5,quantity:200}).valid,true);assert.equal(eddmCheck({length:11,height:6.5,quantity:5001}).valid,false);assert.equal(eddmCheck({length:11,height:6.5,weight:3.4}).valid,false);
});
test('message overflow is surfaced and long tokens wrap without entering address space',()=>{assert.equal(messageOverflows('hello'),false);assert.equal(messageOverflows('line\n'.repeat(13)),true);assert.equal(messageOverflows('W'.repeat(900)),true);const p=createProject();p.message='W'.repeat(31);p.captionX=220;assert.match(svgCard(p,{side:'back'}),/textLength="173.6"/u);assert.match(svgCard(p),/textLength="355"/u);});
test('bounded image header parser handles PNG, JPEG, WebP and refuses oversized/unknown/truncated input',()=>{
  const png=new ArrayBuffer(24),b=new Uint8Array(png),v=new DataView(png);b.set([137,80,78,71,13,10,26,10]);b.set(new TextEncoder().encode('IHDR'),12);v.setUint32(16,1800);v.setUint32(20,1200);assert.deepEqual(imageDimensions(png),{width:1800,height:1200,type:'image/png'});v.setUint32(16,60000);assert.throws(()=>imageDimensions(png),/pixel/u);
  const jpg=Uint8Array.from([255,216,255,192,0,8,8,0,80,0,120,1]).buffer;assert.deepEqual(imageDimensions(jpg),{width:120,height:80,type:'image/jpeg'});
  const webp=new ArrayBuffer(30),w=new Uint8Array(webp);w.set(new TextEncoder().encode('RIFF'));w.set(new TextEncoder().encode('WEBPVP8X'),8);w[24]=119;w[27]=79;assert.deepEqual(imageDimensions(webp),{width:120,height:80,type:'image/webp'});
  for(const bad of [new ArrayBuffer(0),new TextEncoder().encode('<svg onload="alert(1)"/>').buffer,Uint8Array.from([255,216,255,192,0,40]).buffer])assert.throws(()=>imageDimensions(bad));assert.equal(LIMITS.pixels,12000000);
});
test('IFF DPI rewrite is container-bounded, little-endian and never mutates the input',()=>{
  const b=infoDjvu();assert.deepEqual(inspectDjvu(b),[{width:1800,height:1200,dpi:100}]);assert.deepEqual(inspectDjvu(setDjvuDpi(b)),[{width:1800,height:1200,dpi:300}]);assert.equal(inspectDjvu(b)[0].dpi,100);assert.throws(()=>setDjvuDpi(b,0));assert.throws(()=>assertDjvuHeader(new ArrayBuffer(16)));new DataView(b).setUint32(20,1000);assert.throws(()=>setDjvuDpi(b),/length/u);assert.throws(()=>inspectDjvu(b),/length/u);
});
test('PDF writer has real page trees, exact physical boxes, image streams and valid xref offsets',()=>{
  const page={jpeg:Uint8Array.from([255,216,255,217]),width:1800,height:1200};for(const bleed of [false,true]){const b=rasterPdf([page,page],{width:bleed?450:432,height:bleed?306:288,bleed}),s=new TextDecoder().decode(b);assert.match(s,/^%PDF-1.4/u);assert.match(s,/\/Count 2 \/Kids \[3 0 R 6 0 R\]/u);assert.match(s,bleed?/\/TrimBox \[9 9 441 297\]/u:/\/MediaBox \[0 0 432 288\]/u);assert.equal((s.match(/\/Subtype \/Image/gu)||[]).length,2);const xref=Number(s.match(/startxref\n(\d+)/u)[1]);assert.equal(s.slice(xref,xref+4),'xref');for(const [,offset]of s.matchAll(/^(\d{10}) 00000 n /gmu))assert.match(s.slice(Number(offset)),/^\d+ 0 obj\n/u);}
  assert.throws(()=>rasterPdf([]));assert.throws(()=>rasterPdf([{...page,width:12000001}]));
});
test('six original stationery sheets use US Letter and disclaim archive reproduction/postage',()=>{
  assert.equal(SHEETS.length,6);for(const sheet of SHEETS){const svg=stationerySvg(sheet.id,createProject());assert.match(svg,/width="8.5in" height="11in"/u);assert.match(svg,/not a reproduced Letter Writers Alliance PDF/u);assert.doesNotMatch(svg,/<script|https?:\/\/[^w]/u);}assert.throws(()=>stationerySvg('missing',createProject()));
});
test('source projections are counted honestly and Earth Enterprise storage remains unmeasured',()=>{
  const lwa=JSON.parse(read('apps/postcard-forge/data/letterwriters-downloads.json'));assert.equal(lwa.downloads.filter(x=>x.kind==='PDF').length,20);assert.equal(lwa.downloads.filter(x=>x.kind==='PNG').length,2);assert.match(lwa.scope,/20 PDF/u);
  const gee=JSON.parse(read('apps/postcard-forge/data/usgs-earth-sitemap.json'));assert.equal(gee.families.length,15);assert.equal(gee.earthEnterprise.installed,false);assert.equal(gee.earthEnterprise.importedSourceBytes,0);assert.equal(gee.earthEnterprise.databaseBytes,null);assert.equal(gee.acquisition.nativeFtpConnectionTested,false);
});
test('complete offline archive is byte-reproducible, carries corresponding source, GPL and source hashes',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'forge-package-'));try{const out=join(dir,'postcard.xdc'),r=await buildPostcardForge({check:true});const bytes=read('postcard-forge.xdc'),files=unzipSync(bytes);assert.equal(hash(bytes),r.sha256);for(const name of ['index.html','studio.js','icon.svg','manifest.toml','LICENSE','vendor/djvujs/build.mjs','vendor/djvujs/local-zp-fix.mjs','vendor/djvujs/LOCAL_CHANGES.md','vendor/djvujs/source-lock.json','vendor/djvujs/src/index.js','vendor/djvujs/pngjs/LICENSE','vendor/djvujs/pngjs/lib/parser.js'])assert.ok(files[name],name);const lock=JSON.parse(new TextDecoder().decode(files['vendor/djvujs/source-lock.json']));for(const [name,sha]of Object.entries(lock.files))assert.equal(hash(files['vendor/djvujs/'+name]),sha);assert.match(new TextDecoder().decode(files.LICENSE),/GNU GENERAL PUBLIC LICENSE/u);assert.match(new TextDecoder().decode(files['index.html']),/worker-src 'self'/u);const utc=execFileSync(process.execPath,['--input-type=module','-e',`import {buildPostcardForge} from './scripts/build-postcard-forge.mjs'; await buildPostcardForge({out:${JSON.stringify(out)}});`],{cwd:new URL('../',import.meta.url),env:{...process.env,TZ:'Pacific/Honolulu'}});void utc;assert.equal(hash(readFileSync(out)),r.sha256);writeFileSync(out,'stale');await assert.rejects(()=>buildPostcardForge({check:true,out}),/Stale portable/u);}finally{rmSync(dir,{recursive:true,force:true});}
});
