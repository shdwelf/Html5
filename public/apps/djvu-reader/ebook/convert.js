// SPDX-License-Identifier: GPL-2.0-only
import { BOOK_LIMITS,textPages } from './core.js';
import { importRaster } from './raster.js';
import { drawPdfPage } from './pdf.js';
const cancelled=signal=>{if(signal?.aborted)throw new DOMException('Conversion cancelled.','AbortError');};
function pageCanvas(){const c=document.createElement('canvas');c.width=900;c.height=1350;const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Canvas 2D unavailable.');ctx.fillStyle='#fffdf7';ctx.fillRect(0,0,c.width,c.height);return c;}
export function reflowBook(book){if(book.kind==='pdf')return Array.from({length:book.pages},(_,i)=>i);if(book.kind!=='text')return book.images;const c=pageCanvas(),ctx=c.getContext('2d');ctx.font='23px Georgia, serif';return textPages(book.text,s=>ctx.measureText(s).width,760,38);}
async function drawPage(book,page,index,total,signal){
 const c=pageCanvas(),ctx=c.getContext('2d');ctx.fillStyle='#2c4036';ctx.font='15px sans-serif';ctx.fillText(book.title.slice(0,85),70,58,760);
 if(book.kind==='pdf'){await drawPdfPage(book,index,ctx,{signal});}
 else if(book.kind==='text'){ctx.font='23px Georgia, serif';for(let i=0;i<page.length;i++)ctx.fillText(page[i],70,118+i*30,760);}
 else{const image=await importRaster(new File([page.bytes],page.name)),img=new Image();img.src=image.data;await img.decode();const scale=Math.min(760/img.naturalWidth,1150/img.naturalHeight);ctx.drawImage(img,(900-img.naturalWidth*scale)/2,105+(1150-img.naturalHeight*scale)/2,img.naturalWidth*scale,img.naturalHeight*scale);}
 ctx.fillStyle='#6e7b6b';ctx.font='13px sans-serif';ctx.fillText('LOCAL REFLOW / LOSSY IW44 / '+(index+1)+' OF '+total,70,1300);return c;
}
export function bookDpi(buffer,dpi=150){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength>BOOK_LIMITS.output)throw new Error('Encoded book exceeds 32 MiB.');const b=new Uint8Array(buffer),v=new DataView(buffer);if(b.length<16||String.fromCharCode(...b.subarray(0,8))!=='AT&TFORM')throw new Error('Encoder did not return DjVu.');let count=0;
 function walk(start,end,depth=0){if(depth>8)throw new Error('Invalid nested encoder output.');for(let at=start;at<end;){if(at+8>end)throw new Error('Truncated encoder output.');const size=v.getUint32(at+4),next=at+8+size,tag=String.fromCharCode(...b.subarray(at,at+4));if(next>end)throw new Error('Invalid encoder output length.');if(tag==='FORM'){if(size<4)throw new Error('Empty DjVu form.');walk(at+12,next,depth+1);}if(tag==='INFO'){if(size<10)throw new Error('Short DjVu INFO.');v.setUint16(at+14,dpi,true);count++;}at=next+(size&1);}}
 walk(4,b.length);if(count<1||count>BOOK_LIMITS.pages)throw new Error('Invalid encoded page count.');return buffer;
}
export async function convertBook(book,{signal,onProgress=()=>{}}={}){
 cancelled(signal);if(!globalThis.DjVu?.Worker)throw new Error('Bundled GPL DjVu encoder missing. Reopen the complete package.');
 const pages=reflowBook(book);if(!pages.length||pages.length>BOOK_LIMITS.pages)throw new Error('Choose a book of 1–64 output pages.');
 const worker=new DjVu.Worker(new URL('./djvu.js',import.meta.url).href);
 return new Promise((resolve,reject)=>{
  let settled=false;const timer=setTimeout(()=>finish(new Error('Conversion stopped after 180 seconds. Split the book into smaller parts.')),180000);
  function finish(error,bytes){if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);if(error)book.cancel?.();worker.terminate();error?reject(error):resolve(bytes);}
  const abort=()=>finish(new DOMException('Conversion cancelled. No output committed.','AbortError'));signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}
  worker.worker.addEventListener('error',()=>finish(new Error('Local encoder worker failed.')),{once:true});
  (async()=>{try{await worker.startMultiPageDocument(100,0,false);for(let i=0;i<pages.length;i++){cancelled(signal);const c=await drawPage(book,pages[i],i,pages.length,signal);cancelled(signal);await worker.addPageToDocument(c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height));c.width=c.height=1;onProgress(i+1,pages.length);}cancelled(signal);const bytes=bookDpi(await worker.endMultiPageDocument());finish(null,{bytes,pages:pages.length,width:900,height:1350,dpi:150});}catch(e){finish(e instanceof Error?e:new Error(String(e?.message||'DjVu conversion failed.')));}})();
 });
}
