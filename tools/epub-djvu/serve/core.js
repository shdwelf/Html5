// SPDX-License-Identifier: GPL-2.0-only
// Local, deliberately text-only reflow. No imported markup enters the live DOM.
import { unzipSync } from '/public/apps/djvu-reader/ebook/fflate.mjs';
export const BOOK_LIMITS=Object.freeze({input:256*1024*1024,expanded:256*1024*1024,entry:8*1024*1024,entries:65535,text:200000000,pages:20000,pixels:6000000,output:64*1024*1024});
export const BOOK_FORMATS=Object.freeze([
 ['TXT / Markdown','Browser · bundled','UTF-8 text; Markdown syntax retained, not rendered.'],
 ['HTML / XHTML / HTM','Browser · bundled','Text only; no scripts, styles, media, or remote document requests.'],
 ['EPUB 2 / 3','Browser · bundled','Unencrypted ZIP/OPF spine text only; no source CSS, images, fixed layout or original pagination.'],
 ['FB2 / FB2.ZIP','Browser · bundled','FictionBook body text, no embedded artwork.'],
 ['PDF','Browser · bundled PDF.js','1–64 unencrypted pages rasterized locally. Fonts/CMaps/WASM included; no actions, annotations, OCR, selectable text or links. Large/complex PDFs can be refused.'],
 ['DOCX / ODT / RTF','Browser · text subset','Unencrypted UTF-8 document XML / Windows-1252 or Unicode RTF body text only. No macros, fields, drawings, styles, pagination, or office-suite fidelity.'],
 ['MOBI / AZW / PRC / PalmDOC PDB','Browser · bounded subset','DRM-free MOBI6/PalmDOC raw or PalmDOC compression, UTF-8/CP1252. No HUFF/CDIC, KF8, KFX or arbitrary PRC/PDB records.'],
 ['HTMLZ / TXTZ','Browser · bounded subset','ZIP containing exactly one HTML/XHTML or TXT/Markdown document. No multi-document order guessing.'],
 ['CBZ','Browser · bundled','PNG/JPEG/WebP pages, natural filename order, at most 64. Not RAR/7z/TAR.'],
 ['PNG / JPEG / WebP','Browser · bundled','One locally flattened raster page, bounded by actual dimensions.'],
 ['DjVu / DJV','Reader','Already supported, no conversion required.'],
 ['PostScript / EPS','Not ported','Ghostscript/DjVuLibre remains native external tooling. PDF is a separate working browser route.'],
 ['AZW3 / KF8 / KFX / AZW4 / Print Replica','Not ported','Need their real format decoder or an authorized EPUB/PDF export; not handled by renaming them MOBI. No DRM removal.'],
 ['DOC / WPD / Pages / XPS / OXPS','Not ported','Format-specific native/export tooling still required. Not a claim of universal Calibre support.'],
 ['FBZ / FB3 / OEBZIP / ZIP / PMLZ','Not ported','Only explicitly listed archive variants are enabled. Generic ZIP is not necessarily an ebook.'],
 ['CBR / CB7 / CBT / CBA','Not ported','RAR/7z/TAR/ACE need separately bounded archive decoders; never rename them CBZ.'],
 ['CHM / LIT / RB / SNB / TCR / LRF / other PDB','Not ported','No decoder bundled. Some Calibre plugins may support an authorized export; check actual format/version.'],
 ['LRX / eReader DRM / ACSM / LCPL','Not a supported local book payload','Protected format or acquisition/license file. Obtain authorized DRM-free content; no bypass or online fulfillment.'],
 ['DAISY / DTBook / BBeB / iBooks / audio','Not ported','Use appropriate accessible readers/export tools. Speech/timing/accessibility are not retained by raster DjVu.']
]);
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
export function ebookKind(name){const n=String(name).toLowerCase();if(n.endsWith('.fb2.zip'))return'fb2zip';const ext=n.split('.').at(-1);return({txt:'text',md:'text',markdown:'text',html:'html',htm:'html',xhtml:'html',fb2:'fb2',epub:'epub',epubimg:'epubimg',cbz:'cbz',png:'image',jpg:'image',jpeg:'image',webp:'image',pdf:'pdf',docx:'docx',odt:'odt',rtf:'rtf',mobi:'palm',azw:'palm',prc:'palm',pdb:'palm',htmlz:'htmlz',txtz:'txtz'})[ext]??'external';}
export function zipDirectory(input){
 const b=input instanceof Uint8Array?input:new Uint8Array(input),v=new DataView(b.buffer,b.byteOffset,b.byteLength),items=[];
 if(b.length<22||b.length>BOOK_LIMITS.input)throw new Error('Archive is empty, truncated or over 16 MiB.');let end=-1;
 for(let at=b.length-22;at>=Math.max(0,b.length-65557);at--)if(v.getUint32(at,true)===0x06054b50&&at+22+v.getUint16(at+20,true)===b.length){end=at;break;}
 if(end<0)throw new Error('Missing ZIP central directory.');
 const count=v.getUint16(end+10,true),size=v.getUint32(end+12,true),start=v.getUint32(end+16,true);
 if(v.getUint16(end+4,true)||v.getUint16(end+6,true)||v.getUint16(end+8,true)!==count||count<1||count>BOOK_LIMITS.entries||start+size!==end)throw new Error('Split, ZIP64, oversized or inconsistent ZIP is unsupported.');
 let at=start,total=0;const names=new Set();
 for(let i=0;i<count;i++){
  if(at+46>end||v.getUint32(at,true)!==0x02014b50)throw new Error('Malformed ZIP directory.');
  const flags=v.getUint16(at+8,true),method=v.getUint16(at+10,true),packed=v.getUint32(at+20,true),bytes=v.getUint32(at+24,true),length=v.getUint16(at+28,true),extra=v.getUint16(at+30,true),comment=v.getUint16(at+32,true),offset=v.getUint32(at+42,true);const next=at+46+length+extra+comment;
  if(next>end||offset+30>start||v.getUint32(offset,true)!==0x04034b50)throw new Error('Invalid ZIP entry bounds.');
  const name=decode(b.subarray(at+46,at+46+length)),localNameLength=v.getUint16(offset+26,true),localExtraLength=v.getUint16(offset+28,true),dataStart=offset+30+localNameLength+localExtraLength;
  if(!name||name.length>500||names.has(name)||name.startsWith('/')||name.includes('\\')||name.includes(':')||name.split('/').some(p=>p==='..'||p==='.')||/[\u0000-\u001f]/u.test(name)||((v.getUint32(at+38,true)>>>16)&0xf000)===0xa000)throw new Error('Unsafe, duplicate or symlink ZIP name.');
  if(flags&0x41||![0,8].includes(method)||v.getUint16(offset+6,true)!==flags||v.getUint16(offset+8,true)!==method||dataStart+packed>start||decode(b.subarray(offset+30,offset+30+localNameLength))!==name)throw new Error('Encrypted or inconsistent ZIP entry.');
  total+=bytes;if(bytes>BOOK_LIMITS.entry||total>BOOK_LIMITS.expanded||(!packed&&bytes)||bytes>Math.max(1024*1024,packed*500))throw new Error('ZIP expansion limit exceeded.');
  names.add(name);items.push({name,bytes,packed});at=next;
 }
 if(at!==end)throw new Error('Unexpected ZIP directory bytes.');return items;
}
export function unpackBook(input){const entries=zipDirectory(input),allowed=new Map(entries.map(e=>[e.name,e]));const out=unzipSync(new Uint8Array(input),{filter:f=>{const entry=allowed.get(f.name);if(!entry||entry.bytes!==f.originalSize||entry.packed!==f.size)throw new Error('ZIP decoder/directory disagreement.');return true;}});for(const e of entries)if(!out[e.name]||out[e.name].length!==e.bytes)throw new Error('ZIP output length disagreement.');return out;}
function xml(text){if(/<!DOCTYPE|<!ENTITY/iu.test(text))throw new Error('DTDs and entities are refused.');const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror'))throw new Error('Malformed ebook XML.');return doc;}
const nodes=(doc,name)=>[...doc.getElementsByTagNameNS('*',name)];
export function entities(value){return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/giu,(full,key)=>{if(key.startsWith('#')){const n=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):'�';}return({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[key.toLowerCase()]??full;});}
export function markupText(text){
 if(text.length>BOOK_LIMITS.expanded)throw new Error('Markup is too large.');
 // This is lossy text extraction, not HTML sanitization or a DOM renderer.
 const stripped=text.replace(/<!--[\s\S]*?(?:-->|$)/gu,'').replace(/<(script|style|head|svg|math|binary)\b[^>]*?\/>/giu,'').replace(/<(script|style|head|svg|math|binary)\b[^>]*>[\s\S]*?<\/\1\s*>/giu,'').replace(/<\/?(?:p|div|h[1-6]|section|article|br|li|tr|title|subtitle|empty-line)\b[^>]*>/giu,'\n').replace(/<[^>]*>/gu,'');return normalizeText(entities(stripped));
}
export function normalizeText(text){const result=String(text).replace(/\r\n?/gu,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/gu,'').replace(/[\t ]+/gu,' ').replace(/ *\n */gu,'\n').replace(/\n{3,}/gu,'\n\n').trim();if(result.length>BOOK_LIMITS.text)throw new Error('Book text exceeds 200,000,000 characters.');return result;}
export function relativeBookPath(base,href){if(typeof href!=='string'||href.length>500||/^[a-z][\w+.-]*:|^\/|\\|[\u0000-\u001f]/iu.test(href))throw new Error('External ebook resource refused.');const parts=base.split('/').slice(0,-1);for(const part of decodeURIComponent(href.split('#')[0].split('?')[0]).split('/')){if(part==='..'){if(!parts.length)throw new Error('Ebook path escapes its archive.');parts.pop();}else if(part&&part!=='.')parts.push(part);}return parts.join('/');}
export function parseEpub(input){
 const files=unpackBook(input);if(!files.mimetype||decode(files.mimetype).trim()!=='application/epub+zip')throw new Error('Missing EPUB mimetype.');if(files['META-INF/encryption.xml']&&/EncryptedData/iu.test(decode(files['META-INF/encryption.xml'])))throw new Error('Encrypted EPUB resources are not supported, including font obfuscation. Obtain an authorized unencrypted export.');
 const container=xml(decode(files['META-INF/container.xml']??new Uint8Array())),root=nodes(container,'rootfile').find(x=>x.getAttribute('media-type')==='application/oebps-package+xml')?.getAttribute('full-path');if(!root||!files[root])throw new Error('EPUB package document is missing.');relativeBookPath('',root);
 const opf=xml(decode(files[root])),manifest=new Map(),seen=new Set();for(const item of nodes(opf,'item')){const id=item.getAttribute('id');if(!id||manifest.has(id))throw new Error('Duplicate EPUB manifest ID.');manifest.set(id,item);}
 const refs=nodes(opf,'itemref');if(!refs.length||refs.length>BOOK_LIMITS.pages)throw new Error('EPUB needs 1–64 spine documents.');const chapters=[];
 for(const ref of refs){const id=ref.getAttribute('idref'),item=manifest.get(id);if(!item||seen.has(id))throw new Error('Missing or repeated EPUB spine item.');seen.add(id);if(!['application/xhtml+xml','text/html'].includes(item.getAttribute('media-type')))throw new Error('Only text XHTML/HTML spine chapters are supported.');const name=relativeBookPath(root,item.getAttribute('href'));if(!files[name])throw new Error('EPUB chapter is missing.');const __ct=decode(files[name]);try{chapters.push(markupText(__ct));}catch(__e){if(/exceeds/u.test(String(__e&&__e.message)))throw __e;chapters.push(' ');}}
 return{title:nodes(opf,'title')[0]?.textContent?.trim().slice(0,200)||'EPUB text edition',text:(()=>{const __j=chapters.join('\n\n');return __j.trim()?normalizeText(__j):' ';})(),warning:'Text-only EPUB conversion: styles, illustrations, footnote links, original layout and pagination are not preserved.'};
}
export function parseFb2(input){const doc=xml(decode(input)),bodies=nodes(doc,'body');if(!bodies.length)throw new Error('Missing FictionBook body.');return{title:nodes(doc,'book-title')[0]?.textContent?.slice(0,200)||'FictionBook text edition',text:normalizeText(bodies.map(b=>markupText(new XMLSerializer().serializeToString(b))).join('\n\n')),warning:'Text-only FB2 edition; embedded images and original layout omitted.'};}
export function textPages(text,measure,maxWidth=760,linesPerPage=38){
 const pages=[[]];function line(value){if(pages.at(-1).length===linesPerPage)pages.push([]);if(pages.length>BOOK_LIMITS.pages)throw new Error('Reflow exceeds 64 pages. Split the ebook or use the external conversion recipe.');pages.at(-1).push(value);}
 for(const paragraph of normalizeText(text).split('\n')){if(!paragraph){line('');continue;}let current='';for(const char of paragraph){if(current&&(current.length>=256||measure(current+char)>maxWidth)){const boundary=current.lastIndexOf(' ');if(boundary>current.length*.45){line(current.slice(0,boundary));current=current.slice(boundary+1)+char;}else{line(current);current=char;}}else current+=char;}if(current)line(current);}
 return pages;
}
export async function readBook(file,{signal}={}){
 if(!file?.size||file.size>BOOK_LIMITS.input)throw new Error('Choose a nonempty ebook of at most 16 MiB.');const kind=ebookKind(file.name),bytes=new Uint8Array(await file.arrayBuffer());
 if(signal?.aborted)throw new DOMException('Conversion cancelled.','AbortError');
 if(kind==='pdf')return(await import('/.cache/ebook-batch/serve/pdf.js?v='+Date.now())).readPdf(bytes,file.name,{signal});
 if(['docx','odt','rtf','palm','htmlz','txtz'].includes(kind)){const formats=await import('/public/apps/djvu-reader/ebook/local-formats.js');if(signal?.aborted)throw new DOMException('Conversion cancelled.','AbortError');const book=['docx','odt'].includes(kind)?formats.readOffice(bytes,kind):kind==='rtf'?formats.readRtf(bytes):kind==='palm'?formats.readPalmBook(bytes):formats.readTextArchive(bytes,kind);return{kind:'text',title:file.name.slice(0,200),...book};}
 if(kind==='external')throw new Error('This format needs an external recipe; it is not a browser-supported ebook. No conversion was performed.');
 if(kind==='epub')return{kind:'text',...parseEpub(bytes)};if(kind==='fb2')return{kind:'text',...parseFb2(bytes)};
 // epub-images: image-only EPUB -> one page per raster image, in manifest/reading order.
 if(kind==='epubimg'){
  const files=unpackBook(bytes);const container=xml(decode(files['META-INF/container.xml']??new Uint8Array()));const root=nodes(container,'rootfile').find(x=>x.getAttribute('media-type')==='application/oebps-package+xml')?.getAttribute('full-path');if(!root||!files[root])throw new Error('EPUB package document is missing.');
  const opf=xml(decode(files[root]));const manifest=new Map();for(const item of nodes(opf,'item'))manifest.set(item.getAttribute('id'),item);
  const imgRe=/^image\/(png|jpe?g|webp|gif|bmp)$/iu;const pages=[];const seenImg=new Set();
  // reading order: spine itemrefs -> their xhtml -> referenced images; then any remaining manifest images.
  const pushImg=id=>{const it=manifest.get(id);if(!it||seenImg.has(id))return;const mt=it.getAttribute('media-type')||'';if(!imgRe.test(mt))return;const nm=relativeBookPath(root,it.getAttribute('href'));if(files[nm]){seenImg.add(id);pages.push({name:nm,bytes:files[nm]});}};
  for(const ref of nodes(opf,'itemref')){const it=manifest.get(ref.getAttribute('idref'));if(!it)continue;const nm=relativeBookPath(root,it.getAttribute('href'));if(!files[nm])continue;const doc=xml(decode(files[nm]));for(const im of nodes(doc,'img')){const src=im.getAttribute('src');if(!src)continue;const abs=relativeBookPath(nm,src);for(const [mid,mit] of manifest){const mn=relativeBookPath(root,mit.getAttribute('href'));if(mn===abs)pushImg(mid);}}
    for(const im of nodes(doc,'image')){const href=im.getAttribute('xlink:href')||im.getAttribute('href');if(!href)continue;const abs=relativeBookPath(nm,href);for(const [mid,mit] of manifest){if(relativeBookPath(root,mit.getAttribute('href'))===abs)pushImg(mid);}}}
  for(const [id] of manifest)pushImg(id); // leftover images not in spine
  if(!pages.length)throw new Error('EPUB contains no raster images.');
  return{kind:'images',title:file.name.slice(0,200),images:pages,warning:'Image-only EPUB: one DjVu page per embedded raster, reading order.'};
 }
 if(kind==='fb2zip'){const files=unpackBook(bytes),names=Object.keys(files).filter(n=>/\.fb2$/iu.test(n));if(names.length!==1)throw new Error('FB2.ZIP must contain exactly one FB2 document.');return{kind:'text',...parseFb2(files[names[0]])};}
 if(kind==='cbz'){const files=unpackBook(bytes),names=Object.keys(files).filter(n=>/\.(?:png|jpe?g|webp)$/iu.test(n)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));if(!names.length||names.length>BOOK_LIMITS.pages)throw new Error('CBZ requires 1–64 PNG/JPEG/WebP pages.');return{kind:'images',title:file.name,images:names.map(n=>({name:n,bytes:files[n]})),warning:'Comic pages follow natural filename order. ComicInfo ordering, spreads, GIF animation and text layers are not retained.'};}
 if(kind==='image')return{kind:'images',title:file.name,images:[{name:file.name,bytes}],warning:'Raster page conversion. No OCR or editable text layer.'};
 return{kind:'text',title:file.name.slice(0,200),text:kind==='html'?markupText(decode(bytes)):normalizeText(decode(bytes)),warning:'Reflowed UTF-8 text edition. DjVu is a fixed-page lossy raster derivative, not a substitute for the accessible original.'};
}
