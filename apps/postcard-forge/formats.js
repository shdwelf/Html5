// SPDX-License-Identifier: GPL-2.0-only
import { CARD, LIMITS, svgCard } from './core.js';
const encoder = new TextEncoder();
export function assertDjvuHeader(buffer) {
  const b = new Uint8Array(buffer);
  if (b.length < 16 || String.fromCharCode(...b.subarray(0, 8)) !== 'AT&TFORM' || !['DJVU','DJVM'].includes(String.fromCharCode(...b.subarray(12,16)))) throw new Error('Not a supported DjVu document.');
  if (b.byteLength > LIMITS.fileBytes) throw new Error('DjVu input exceeds the 10 MiB limit.');
}
// IWImageWriter in pinned 0.5.4 writes 100 dpi unconditionally. Rewrite only
// actual INFO chunks, walking bounded IFF containers (never byte-pattern search).
export function setDjvuDpi(buffer, dpi = CARD.dpi) {
  assertDjvuHeader(buffer);
  if (!Number.isInteger(dpi) || dpi < 25 || dpi > 6000) throw new Error('Invalid DjVu DPI.');
  const copy = buffer.slice(0), view = new DataView(copy), bytes = new Uint8Array(copy);
  const tag = o => String.fromCharCode(...bytes.subarray(o,o+4));
  let found = 0;
  function walk(start, end, depth = 0) {
    if (depth > 8) throw new Error('Excessive DjVu container nesting.');
    for (let at=start; at<end;) {
      if (at + 8 > end) throw new Error('Truncated DjVu chunk.');
      const size=view.getUint32(at+4), next=at+8+size;
      if (next > end || next < at) throw new Error('Invalid DjVu chunk length.');
      if (tag(at)==='FORM') {
        if (size<4) throw new Error('Empty DjVu form.');
        walk(at+12,next,depth+1);
      } else if (tag(at)==='INFO') {
        if (size<10) throw new Error('Truncated DjVu INFO.');
        view.setUint16(at+14,dpi,true); found++;
      }
      at = next + (size & 1);
      if (at > end && next !== end) throw new Error('Bad DjVu padding.');
    }
  }
  walk(4,bytes.length);
  if (!found) throw new Error('DjVu has no page INFO.');
  return copy;
}
export function inspectDjvu(buffer) {
  assertDjvuHeader(buffer);
  const bytes=new Uint8Array(buffer), view=new DataView(buffer), info=[];
  function walk(start,end,depth=0) {
    if(depth>8)throw new Error('Too many nested forms.');
    for(let at=start;at<end;) {
      if(at+8>end)throw new Error('Truncated IFF chunk.');
      const tag=String.fromCharCode(...bytes.subarray(at,at+4)), size=view.getUint32(at+4), next=at+8+size;
      if(next>end)throw new Error('Invalid IFF chunk length.');
      if(tag==='FORM')walk(at+12,next,depth+1);
      if(tag==='INFO') {
        if(size<10)throw new Error('Truncated INFO.');
        info.push({width:view.getUint16(at+8),height:view.getUint16(at+10),dpi:view.getUint16(at+14,true)});
      }
      at=next+(size&1);
    }
  }
  walk(4,bytes.length);
  return info;
}
export async function svgCanvas(svg, width = 1800, height = 1200) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > LIMITS.pixels) throw new Error('Raster dimensions exceed the pixel limit.');
  const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'}),url=URL.createObjectURL(blob);
  try {
    const image=new Image(); image.src=url; await image.decode();
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)throw new Error('Canvas 2D is unavailable.');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.drawImage(image,0,0,width,height);
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}
export const canvasBlob=(canvas,type='image/png',quality=.97)=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Image encoding failed.')),type,quality));
export async function postcardCanvas(project, options={}) {
  const bleed=Boolean(options.bleed);
  return svgCanvas(svgCard(project,{...options,guides:false,preview:false}),bleed?1875:1800,bleed?1275:1200);
}
function workerSession(task, { timeout = 90_000, signal } = {}) {
  if (!globalThis.DjVu?.Worker) return Promise.reject(new Error('Local DjVu library did not load. Reopen the complete app package.'));
  return new Promise((resolve,reject)=>{
    const worker=new globalThis.DjVu.Worker(new URL('./vendor/djvujs/djvu.js',import.meta.url).href);
    let settled=false;
    const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);worker.terminate();error?reject(error):resolve(value);};
    const cancel=()=>finish(new DOMException('Operation cancelled.','AbortError'));
    const timer=setTimeout(()=>finish(new Error('DjVu operation timed out; the worker was stopped.')),timeout);
    worker.worker.addEventListener('error',()=>finish(new Error('DjVu worker failed.')), {once:true});
    worker.worker.addEventListener('message',e=>{if(typeof e.data==='string')finish(new Error('DjVu worker stopped unexpectedly.'));});
    signal?.addEventListener('abort',cancel,{once:true});
    if(signal?.aborted){cancel();return;}
    Promise.resolve().then(()=>task(worker)).then(value=>finish(null,value),error=>finish(new Error(error?.message||'DjVu could not process this document.')));
  });
}
export async function encodeDjvu(canvases,{signal}={}) {
  if (!Array.isArray(canvases) || canvases.length<1 || canvases.length>2) throw new Error('Export one or two card sides.');
  const buffer=await workerSession(async worker=>{
    // The incremental API avoids upstream 0.5.4's createMultyPageDocument typo
    // in createDocumentFromPictures. This is real IW44 encoding, not JB2/OCR.
    await worker.startMultiPageDocument(100,0,false);
    for(const canvas of canvases){
      if(canvas.width*canvas.height>LIMITS.pixels)throw new Error('Card exceeds pixel limit.');
      const image=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,canvas.width,canvas.height);
      await worker.addPageToDocument(image);
    }
    return worker.endMultiPageDocument();
  },{signal});
  return setDjvuDpi(buffer,300);
}
export async function decodeDjvu(buffer,page=1,{signal}={}) {
  assertDjvuHeader(buffer);
  if(!Number.isInteger(page)||page<1||page>LIMITS.pageCount)throw new Error('Invalid page number.');
  return workerSession(async worker=>{
    await worker.createDocument(buffer.slice(0),{memoryLimit:64*1024*1024});
    const [count,bundled]=await worker.run(worker.doc.getPagesQuantity(),worker.doc.isBundled());
    if(!bundled)throw new Error('Indirect DjVu is not supported. Import one self-contained bundled document; no linked files will be fetched.');
    if(count>LIMITS.pageCount||page>count)throw new Error('Choose an existing page in a document of at most 64 pages.');
    const [width,height,dpi]=await worker.run(worker.doc.getPage(page).getWidth(),worker.doc.getPage(page).getHeight(),worker.doc.getPage(page).getDpi());
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>LIMITS.pixels)throw new Error('DjVu page exceeds the 12 megapixel limit.');
    const image=await worker.run(worker.doc.getPage(page).getImageData());
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    // Worker.run already restores the transferred {buffer,width,height} to
    // browser ImageData. Rewrapping image.buffer would read undefined.
    if (!(image instanceof ImageData) || image.width * image.height > LIMITS.pixels) throw new Error('DjVu returned invalid image data.');
    canvas.getContext('2d',{willReadFrequently:true}).putImageData(image,0,0);
    return {canvas,count,page,width,height,dpi};
  },{signal});
}
const join=(chunks)=>{const size=chunks.reduce((n,b)=>n+b.length,0),out=new Uint8Array(size);let at=0;for(const b of chunks){out.set(b,at);at+=b.length;}return out;};
// Small, auditable image-only PDF 1.4 writer. SVG remains the editable master;
// PDF is flattened RGB at 300 dpi, not PDF/X, CMYK or a certified print proof.
export function rasterPdf(pages,{width=432,height=288,bleed=false}={}) {
  if(!Array.isArray(pages)||pages.length<1||pages.length>10||![width,height].every(n=>Number.isFinite(n)&&n>0&&n<2000))throw new Error('Invalid PDF pages.');
  const objects=[],pageIds=pages.map((_,i)=>3+i*3),box=bleed?' /TrimBox [9 9 '+(width-9)+' '+(height-9)+']':'';
  objects.push(encoder.encode('<< /Type /Catalog /Pages 2 0 R >>'));
  objects.push(encoder.encode(`<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map(id=>id+' 0 R').join(' ')}] >>`));
  pages.forEach((p,i)=>{
    if(!(p.jpeg instanceof Uint8Array)||p.jpeg[0]!==255||p.jpeg[1]!==216||!Number.isInteger(p.width)||!Number.isInteger(p.height)||p.width<1||p.height<1||p.width*p.height>LIMITS.pixels)throw new Error('Expected a bounded JPEG PDF page.');
    const id=pageIds[i],command=`q ${width} 0 0 ${height} 0 0 cm /Im0 Do Q\n`;
    objects.push(encoder.encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}]${box} /Resources << /XObject << /Im0 ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`));
    objects.push(join([encoder.encode(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`),p.jpeg,encoder.encode('\nendstream')]));
    objects.push(encoder.encode(`<< /Length ${encoder.encode(command).length} >>\nstream\n${command}endstream`));
  });
  const chunks=[encoder.encode('%PDF-1.4\n% Postcard Forge RGB print file\n')],offsets=[0];let position=chunks[0].length;
  objects.forEach((obj,i)=>{offsets.push(position);const chunk=join([encoder.encode((i+1)+' 0 obj\n'),obj,encoder.encode('\nendobj\n')]);chunks.push(chunk);position+=chunk.length;});
  const xref=position;
  chunks.push(encoder.encode(`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`));
  return join(chunks);
}
export async function canvasesPdf(canvases,options={}) {
  const pages=[];
  for(const canvas of canvases){const blob=await canvasBlob(canvas,'image/jpeg',.98);pages.push({jpeg:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height});}
  return rasterPdf(pages,options);
}
