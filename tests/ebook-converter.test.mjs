import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { build } from 'esbuild';
import { patchZpEncoder, ZP_SOURCE_SHA256 } from '../apps/postcard-forge/vendor/djvujs/local-zp-fix.mjs';
import { createHash } from 'node:crypto';
import { PDF_IMAGE_LIMITS, PDF_IMAGE_ERROR_CHANNEL, planPdfImage, reducePdfBiLevel, pdfImageFailure } from '../public/apps/djvu-reader/ebook/pdf-image-policy.js';
import { patchedPdfWorker, PDFJS_WORKER_SOURCE_SHA256 } from '../scripts/lib/pdfjs-image-policy.mjs';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { prepareEbookBrowserDependencies } from '../scripts/lib/ebook-browser-dependencies.mjs';
import { JSDOM } from 'jsdom';
import { zipSync,unzipSync } from 'fflate';
import { BOOK_LIMITS,ebookKind,zipDirectory,unpackBook,normalizeText,markupText,relativeBookPath,textPages,parseEpub,parseFb2,readBook } from '../public/apps/djvu-reader/ebook/core.js';
import { readOffice,readRtf,readPalmBook,palmDocInflate,readTextArchive } from '../public/apps/djvu-reader/ebook/local-formats.js';
import { bookDpi } from '../public/apps/djvu-reader/ebook/convert.js';
import { inspectDjvu } from '../apps/postcard-forge/formats.js';
import { epubFixture,FB2_FIXTURE,HTML_FIXTURE,DOCX_FIXTURE,ODT_FIXTURE,RTF_FIXTURE,palmFixture,pdfFixture } from './fixtures-ebook.mjs';
import { buildEbookConverter } from '../scripts/build-ebook-converter.mjs';
import { UCSB_NOTES,validateSourceNotes,parseSourceNotes,sourceRows,sourceBrief } from '../apps/network-topology/news-evidence.mjs';
const dom=new JSDOM('');globalThis.DOMParser=dom.window.DOMParser;globalThis.XMLSerializer=dom.window.XMLSerializer;
const utf8=s=>new TextEncoder().encode(s),ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
test('routes only the actually bundled PDF, office-text, MOBI6/PalmDOC and one-document archive parsers locally',()=>{for(const n of ['book.azw3','book.kfx','book.acsm','book.lcpl','book.zip','book.cbr'])assert.equal(ebookKind(n),'external');for(const [name,kind]of [['book.pdf','pdf'],['book.docx','docx'],['book.odt','odt'],['book.rtf','rtf'],['book.mobi','palm'],['book.prc','palm'],['book.pdb','palm'],['book.txtz','txtz'],['book.htmlz','htmlz']])assert.equal(ebookKind(name),kind);assert.equal(ebookKind('BOOK.FB2.ZIP'),'fb2zip');assert.equal(ebookKind('x.epub'),'epub');assert.equal(ebookKind('x.cbz'),'cbz');});
test('ZIP preflight bounds names, encryption, expansion, entry count and local/central consistency before inflate',()=>{const input=epubFixture();assert.equal(zipDirectory(input).length,5);assert.equal(Object.keys(unpackBook(input)).length,5);assert.throws(()=>unpackBook(epubFixture({unsafe:true})),/Unsafe/u);assert.throws(()=>unpackBook(input.slice(0,-2)));const encrypted=zipSync({'a.txt':utf8('x')});new DataView(encrypted.buffer).setUint16(6,1,true);assert.throws(()=>unpackBook(encrypted),/Encrypted|inconsistent/u);const many=zipSync(Object.fromEntries(Array.from({length:257},(_,i)=>[i+'.txt',utf8('x')])));assert.throws(()=>unpackBook(many));const bomb=zipSync({'bomb.txt':new Uint8Array(9*1024*1024)});assert.throws(()=>unpackBook(bomb),/expansion/u);});
test('EPUB follows the OPF spine, omits script/style/image bodies and refuses encrypted or traversal packages',()=>{const b=parseEpub(epubFixture());assert.equal(b.title,'Synthetic book');assert.ok(b.text.indexOf('SECOND CHAPTER')<b.text.indexOf('FIRST CHAPTER'));assert.doesNotMatch(b.text,/__ebookScript|Not body text|never-request/u);assert.match(b.warning,/Text-only/u);assert.throws(()=>parseEpub(epubFixture({encrypted:true})),/Encrypted EPUB/u);assert.throws(()=>parseEpub(epubFixture({unsafe:true})));});
test('FB2 parses body and title, not binary artwork; DTD/entity XML is refused',()=>{const b=parseFb2(FB2_FIXTURE);assert.equal(b.title,'Local FB2 fixture');assert.match(b.text,/synthetic paragraph/u);assert.doesNotMatch(b.text,/BASE64/u);assert.throws(()=>parseFb2(utf8('<!DOCTYPE x [<!ENTITY b "secret">]><FictionBook><body>&b;</body></FictionBook>')),/DTDs/u);assert.throws(()=>parseFb2(utf8('<FictionBook/>')),/body/u);});
test('HTML conversion returns text only, decodes bounded entities and never executes markup',()=>{const s=markupText(new TextDecoder().decode(HTML_FIXTURE));assert.match(s,/A paragraph & more text/u);assert.doesNotMatch(s,/script|CSS|https:|onerror/u);assert.equal(globalThis.__ebookScript,undefined);assert.equal(normalizeText(' a\r\n\r\n b '),'a\n\nb');assert.throws(()=>normalizeText(''));assert.throws(()=>normalizeText('x'.repeat(BOOK_LIMITS.text+1)));});
test('archive-relative href resolution refuses protocol, credentials and above-root paths',()=>{assert.equal(relativeBookPath('OPS/book.opf','../one.xhtml#x'),'one.xhtml');for(const name of ['https://x.invalid/a','//x.invalid/a','../../one.xhtml','..%2f../one.xhtml','a\\b'])assert.throws(()=>relativeBookPath('OPS/book.opf',name));});
test('pagination caps pages and long words; text is preserved across line boundaries',()=>{const text='a long line followed by more text';const p=textPages(text,s=>s.length,12,3);assert.ok(p.flat().every(x=>x.length<=12));assert.equal(p.flat().join(' ').replace(/\s+/gu,' ').trim(),text);assert.throws(()=>textPages('x\n'.repeat(65),s=>s.length,10,1),/64 pages/u);});
test('file reader is bounded and recognizes plain text, FB2.ZIP, CBZ and unsupported routes honestly',async()=>{const text=await readBook(new File([utf8('hello')],'book.txt'));assert.equal(text.text,'hello');const fb=await readBook(new File([zipSync({'a.fb2':FB2_FIXTURE})],'book.fb2.zip'));assert.equal(fb.kind,'text');const comic=await readBook(new File([zipSync({'10.png':utf8('fixture'),'2.png':utf8('fixture')})],'book.cbz'));assert.deepEqual(comic.images.map(x=>x.name),['2.png','10.png']);await assert.rejects(()=>readBook(new File([utf8('x')],'book.kfx')),/external recipe/u);await assert.rejects(()=>readBook({size:BOOK_LIMITS.input+1}),/16 MiB/u);});
test('ebook DPI rewriting is real metadata and source/runtime bundle checks are mandatory',async()=>{const b=new ArrayBuffer(34),u=new Uint8Array(b),v=new DataView(b);u.set(utf8('AT&TFORM'));v.setUint32(8,22);u.set(utf8('DJVUINFO'),12);v.setUint32(20,10);v.setUint16(24,900);v.setUint16(26,1350);assert.deepEqual(inspectDjvu(bookDpi(b)),[{width:900,height:1350,dpi:150}]);assert.throws(()=>bookDpi(new ArrayBuffer(16)));const r=await buildEbookConverter({check:true});assert.equal(r.files,206);const receipt=JSON.parse(readFileSync(new URL('../public/apps/djvu-reader/ebook/library-receipt.json',import.meta.url)));assert.equal(receipt.pdfjs,'5.4.624');for(const name of ['pdfjs/pdf.worker.min.mjs','pdfjs/LOCAL_CHANGES.md','pdfjs/wasm/openjpeg.wasm','pdfjs/wasm/jbig2.wasm','pdfjs/standard_fonts/LICENSE_FOXIT','pdfjs/LICENSE'])assert.ok(receipt.files[name]);const source=unzipSync(readFileSync(new URL('../public/apps/djvu-reader/ebook/djvu-corresponding-source.zip',import.meta.url)));assert.ok(source['build.mjs']);assert.ok(source['pngjs/lib/parser.js']);assert.ok(source['GNU_GPL_v2']);});
test('locked PDF.js preparation is exact, idempotent and refuses stale or extra runtime bytes', t => {
 mkdirSync('.cache',{recursive:true}); const outDirectory=mkdtempSync('.cache/ebook-prep-test-');
 t.after(()=>rmSync(outDirectory,{recursive:true,force:true}));
 const options={outDirectory}; assert.equal(prepareEbookBrowserDependencies(options).files,199);
 const file=join(outDirectory,'pdfjs/pdf.min.mjs'), before=statSync(file).mtimeMs;
 prepareEbookBrowserDependencies(options); assert.equal(statSync(file).mtimeMs,before,'current tree is not rewritten during parallel package tests');
 prepareEbookBrowserDependencies({...options,check:true});
 writeFileSync(join(outDirectory,'pdfjs/extra.js'),'unreviewed bytes');
 assert.throws(()=>prepareEbookBrowserDependencies({...options,check:true}),/extra/u);
 prepareEbookBrowserDependencies(options); prepareEbookBrowserDependencies({...options,check:true});
 writeFileSync(file,'stale runtime'); assert.throws(()=>prepareEbookBrowserDependencies({...options,check:true}),/stale/u);
 prepareEbookBrowserDependencies(options); prepareEbookBrowserDependencies({...options,check:true});
});
test('UCSB source desk retains dated relationship types and cannot turn source claims into port observations',()=>{const p=validateSourceNotes(UCSB_NOTES);assert.equal(p.claims.length,19);assert.equal(sourceRows(p,{relation:'uucp-map-route'}).length,13);assert.equal(sourceRows(p,{query:'nntp.ucsb.edu'}).length,4);assert.match(sourceBrief(p),/NOT LIVE NETWORK OBSERVATIONS/u);assert.match(sourceBrief(p),/1987-01-17/u);assert.throws(()=>parseSourceNotes(JSON.stringify({...p,openPorts:[119]})));assert.throws(()=>parseSourceNotes('x'.repeat(512*1024+1)));p.sources[0].url='https://user:secret@example.invalid/';assert.throws(()=>validateSourceNotes(p),/credential-free/u);});

test('DOCX and ODT extract only bounded body text and refuse encrypted, corrupt or wrong packages',()=>{assert.equal(readOffice(DOCX_FIXTURE(),'docx').text,'ORIGINAL DOCX body.\nSecond paragraph.');assert.equal(readOffice(ODT_FIXTURE(),'odt').text,'ORIGINAL ODT\nPlain body text.');assert.throws(()=>readOffice(ODT_FIXTURE({encrypted:true}),'odt'),/Encrypted/u);assert.throws(()=>readOffice(DOCX_FIXTURE(),'odt'));assert.throws(()=>readOffice(zipSync({'word/document.xml':utf8('<!DOCTYPE x><x/>')}),'docx'));});
test('RTF text parser handles Unicode/fallbacks, skips pictures/objects and caps group depth',()=>{const b=readRtf(RTF_FIXTURE);assert.match(b.text,/ORIGINAL RTF text/u);assert.match(b.text,/春 and 😀/u);assert.doesNotMatch(b.text,/HIDDEN|PICTURE|OBJECT/u);for(const value of ['{\\rtf1 missing close','{\\rtf1 '+ '{'.repeat(129)+'x'+'}'.repeat(130),'{\\rtf1 \\bin9999 x}','{\\rtf1 \\ansicpg932 x}'])assert.throws(()=>readRtf(utf8(value)));});
test('PalmDOC/MOBI6 decode real records and backreferences but refuse DRM, KF8, HUFF and corrupt offsets',()=>{assert.equal(readPalmBook(palmFixture()).text,'ORIGINAL PalmDOC text.');assert.equal(readPalmBook(palmFixture({mobi:true})).text,'ORIGINAL MOBI text.');assert.equal(readPalmBook(palmFixture({compression:2})).text,'ORIGINAL PalmDOC text.');assert.deepEqual(palmDocInflate(Uint8Array.of(97,98,99,0x80,0x18)),utf8('abcabc'));for(const input of [Uint8Array.of(0x80),Uint8Array.of(0x80,0),Uint8Array.of(5,1)])assert.throws(()=>palmDocInflate(input));for(const options of [{encryption:true},{mobi:true,version:8},{compression:17480}])assert.throws(()=>readPalmBook(palmFixture(options)));const bad=palmFixture();new DataView(bad.buffer).setUint32(86,94);assert.throws(()=>readPalmBook(bad));});
test('one-document text archives refuse ambiguous order and imported markup never becomes a DOM renderer',()=>{assert.equal(readTextArchive(zipSync({'main.html':HTML_FIXTURE}),'htmlz').text,markupText(new TextDecoder().decode(HTML_FIXTURE)));assert.throws(()=>readTextArchive(zipSync({'a.txt':utf8('a'),'b.txt':utf8('b')}),'txtz'));assert.ok(pdfFixture().length>500);});


test('PDF source reductions retain the 6 MP decoded ceiling, with no general oversized-image exception', () => {
 assert.equal(PDF_IMAGE_LIMITS.pixels, BOOK_LIMITS.pixels);
 assert.deepEqual(planPdfImage(3000, 2000), { sourceWidth:3000, sourceHeight:2000, width:3000, height:2000, factor:1, reducePower:0 });
 for (const codec of ['other','jpeg','flate','runlength']) assert.throws(() => planPdfImage(3000,2001,{codec}), /6 megapixels/u);
 for (const codec of ['jpx','jbig2']) {
  const p = planPdfImage(7361,9488,{codec});
  assert.deepEqual(p,{sourceWidth:7361,sourceHeight:9488,width:1841,height:2372,factor:4,reducePower:2});
  assert.ok(p.width*p.height <= BOOK_LIMITS.pixels);
 }
});
test('PDF scan policy refuses oversized source geometry, bad components and raised decoded limits', () => {
 for (const [width,height] of [[0,1],[-1,2],[NaN,10],[1.5,3],[16385,2],[10000,8001],[Infinity,1]]) assert.throws(() => planPdfImage(width,height,{codec:'jpx'}));
 for (const components of [0,5,1.5,NaN]) assert.throws(() => planPdfImage(3073,2305,{codec:'jpx',components}));
 assert.throws(() => planPdfImage(2,2,{maxPixels:BOOK_LIMITS.pixels+1}));
 assert.equal(BOOK_LIMITS.input,16*1024*1024); assert.equal(BOOK_LIMITS.pages,64); assert.equal(BOOK_LIMITS.output,32*1024*1024);
});
test('packed one-bit masks average coverage across byte-padded rows without expanding source pixels', () => {
 const plan=planPdfImage(9,5,{codec:'jbig2',maxPixels:12});
 const packed=new Uint8Array([0xaa,0xff, 0xaa,0xff, 0,0x7f, 0xff,0xff, 0xf0,0xff]);
 assert.deepEqual([...reducePdfBiLevel(packed,plan)],[128,128,191,255,0,255]);
 assert.deepEqual([...reducePdfBiLevel(new Uint8ClampedArray(packed),plan)],[128,128,191,255,0,255]);
 assert.equal(reducePdfBiLevel(packed,plan).length,6);
 assert.deepEqual([...packed],[0xaa,0xff,0xaa,0xff,0,0x7f,0xff,0xff,0xf0,0xff],'source buffer is not mutated');
});
test('packed masks refuse inconsistent lengths, sample types or reduction plans before output allocation', () => {
 const plan=planPdfImage(9,5,{codec:'jbig2',maxPixels:12});
 for(const input of [new Uint8Array(9),new Uint8Array(11),new Uint16Array(10),Array(10).fill(0)]) assert.throws(()=>reducePdfBiLevel(input,plan),/packed PDF mask/u);
 for(const patch of [{factor:1},{width:9000000},{height:0},{reducePower:0}]) assert.throws(()=>reducePdfBiLevel(new Uint8Array(10),{...plan,...patch}));
});
test('PDF omission failures have a bounded fixed worker channel, not a silent successful image', () => {
 const original=globalThis.postMessage, calls=[]; globalThis.postMessage=message=>calls.push(message);
 try {
  const error=pdfImageFailure('x'.repeat(400)); assert.ok(error instanceof Error); assert.equal(error.message.length,350);
  assert.deepEqual(calls,[{sourceName:PDF_IMAGE_ERROR_CHANNEL,targetName:'ebook-pdf-input',message:'x'.repeat(350)}]);
 } finally { original===undefined ? delete globalThis.postMessage : globalThis.postMessage=original; }
 const adapter=readFileSync(new URL('../public/apps/djvu-reader/ebook/pdf.js',import.meta.url),'utf8');
 assert.match(adapter,/maxImageSize: BOOK_LIMITS\.pixels/u); assert.match(adapter,/canvasMaxAreaInBytes: BOOK_LIMITS\.pixels \* 4/u);
 assert.match(adapter,/worker: pdfWorker/u); assert.match(adapter,/port\?\.terminate\(\)/u);
 assert.match(adapter,/book\.raceImages\(render\.promise\)/u); assert.match(adapter,/book\.assertImages\(\)/u);
});
test('only the exact locked PDF.js source receives the recorded fail-closed image patch', () => {
 const source=readFileSync(new URL('../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',import.meta.url));
 assert.equal(createHash('sha256').update(source).digest('hex'),PDFJS_WORKER_SOURCE_SHA256);
 const worker=patchedPdfWorker(source).toString(); assert.match(worker,/locally modified: bounded image policy v1/u); assert.match(worker,/pdf-image-policy\.js/u);
 assert.throws(()=>patchedPdfWorker(Buffer.concat([source,Buffer.from('\n') ])),/exact PDF\.js worker source/u);
 const receipt=JSON.parse(readFileSync(new URL('../public/apps/djvu-reader/ebook/library-receipt.json',import.meta.url)));
 assert.equal(receipt.pdfjsWorkerPolicy.upstreamSourceSha256,PDFJS_WORKER_SOURCE_SHA256); assert.equal(receipt.pdfjsWorkerPolicy.revision,1);
});
test('large-scan browser fixtures are hash-checked original JPX/JBIG2 streams, never a user PDF', () => {
 const receipt=JSON.parse(readFileSync(new URL('./fixtures/pdf-scan/receipt.json',import.meta.url)));
 assert.equal(receipt.width,3073); assert.equal(receipt.height,2305); assert.ok(receipt.width*receipt.height>BOOK_LIMITS.pixels);
 for(const [name,expected] of Object.entries(receipt.files)) {
  const bytes=readFileSync(new URL('./fixtures/pdf-scan/'+name,import.meta.url));
  assert.equal(bytes.length,expected.bytes); assert.equal(createHash('sha256').update(bytes).digest('hex'),expected.sha256);
 }
});

test('real scan regression and its source transform are mandatory in the runners and release reviews', () => {
 const suite='tests/ebook-converter-pdf-browser.mjs';
 const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)));
 assert.ok(pkg.scripts['test:document-workshop'].includes('node '+suite));
 assert.ok(readFileSync(new URL('../tools/run-browser-tests.mjs',import.meta.url),'utf8').includes(suite));
 assert.ok(readFileSync(new URL('../tools/wiki-workspace/build.mjs',import.meta.url),'utf8').includes("'scripts/lib/pdfjs-image-policy.mjs'"),'focused JAR retains the exact local worker transformation source');
 for(const name of ['document-workshop-review.yml','html5-offline-launcher-build.yml']) {
  const workflow=readFileSync(new URL('../.github/workflows/'+name,import.meta.url),'utf8');
  assert.ok(workflow.includes('node '+suite),name+' executes actual scan conversion');
  for(const path of ['scripts/lib/pdfjs-image-policy.mjs','tests/fixtures-pdf-scan.mjs','tests/fixtures/pdf-scan/**']) assert.ok(workflow.includes(path),name+' tracks '+path);
 }
});

async function zpModule(fixed) {
 const result=await build({stdin:{contents:"export { ZPEncoder, ZPDecoder } from './src/ZPCodec.js'; export { default as ByteStream } from './src/ByteStream.js';",resolveDir:new URL('../apps/postcard-forge/vendor/djvujs/',import.meta.url).pathname},bundle:true,write:false,format:'cjs',platform:'node',plugins:fixed?[{name:'exact-zp-carry-fix',setup(b){b.onLoad({filter:/[/\\]src[/\\]ZPCodec\.js$/},args=>({contents:patchZpEncoder(readFileSync(args.path)),loader:'js'}));}}]:[]});
 const context={module:{exports:{}},self:{TextDecoder},WebAssembly};vm.runInNewContext(result.outputFiles[0].text,context);return context.module.exports;
}
test('ZP unsigned carry patch refuses changed upstream bytes and is shipped with corresponding-source notice',()=>{
 const upstream=readFileSync(new URL('../apps/postcard-forge/vendor/djvujs/src/ZPCodec.js',import.meta.url));
 assert.equal(createHash('sha256').update(upstream).digest('hex'),ZP_SOURCE_SHA256);
 assert.match(patchZpEncoder(upstream),/this\.buffer >>> 24/u);
 assert.throws(()=>patchZpEncoder(Buffer.concat([upstream,Buffer.from('\n')])),/exact locked upstream/u);
 const files=unzipSync(readFileSync(new URL('../public/apps/djvu-reader/ebook/djvu-corresponding-source.zip',import.meta.url)));
 for(const name of ['local-zp-fix.mjs','LOCAL_CHANGES.md','src/ZPCodec.js'])assert.ok(files[name],name);
 assert.deepEqual(Buffer.from(files['src/ZPCodec.js']),upstream,'original GPL source remains intact');
 assert.equal(Buffer.from(files['local-zp-fix.mjs']).toString(),readFileSync(new URL('../apps/postcard-forge/vendor/djvujs/local-zp-fix.mjs',import.meta.url),'utf8'));
 const receipt=JSON.parse(readFileSync(new URL('../public/apps/djvu-reader/ebook/library-receipt.json',import.meta.url)));
 assert.equal(receipt.djvuEncoderPolicy.revision,1);assert.equal(receipt.djvuEncoderPolicy.upstreamSourceSha256,ZP_SOURCE_SHA256);
});
test('ZP lower renormalization emits the unsigned 0xff carry and retains real errors for invalid states',async()=>{
 const {ZPEncoder}=await zpModule(true),z=new ZPEncoder();z.buffer=0;z.delay=0;z.nrun=3;z.zemit(-1);
 assert.equal(z.buffer,0xffffff);assert.equal(z.byte,7);assert.equal(z.scount,4);assert.equal(z.nrun,0);
 z.buffer=0x1000000;assert.throws(()=>z.zemit(0),/ZPEncoder::zemit\(\) error!/u,'invalid arithmetic state is not silently accepted');
});
test('an original 600-bit adaptive stream naturally reproduces the old carry failure and the fixed 25-byte stream round-trips every bit',async()=>{
 // Synthetic LCG bits only: no PDF, image extraction or arbitrary encoder-state injection.
 let seed=475404273;const bits=Array.from({length:600},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Number(seed>=0xf0000000);});
 const old=await zpModule(false),broken=new old.ZPEncoder(),oldContext=new Uint8Array(1);let at=0;
 assert.throws(()=>{for(;at<bits.length;at++)broken.encode(bits[at],oldContext,0);},/Exception is not defined/u);assert.equal(at,492);
 const {ZPEncoder,ZPDecoder,ByteStream}=await zpModule(true),encoder=new ZPEncoder(),encodeContext=new Uint8Array(1);
 for(const bit of bits)encoder.encode(bit,encodeContext,0);encoder.eflush();const buffer=encoder.bsw.getBuffer();
 assert.equal(buffer.byteLength,25);assert.equal(createHash('sha256').update(new Uint8Array(buffer)).digest('hex'),'281c6d4e90da5f027304a23e51f6ad3657290ad8b37bed5835d177df511a71ea');
 const decoder=new ZPDecoder(new ByteStream(buffer)),decodeContext=new Uint8Array(1);assert.deepEqual(bits.map(()=>decoder.decode(decodeContext,0)),bits);
});
