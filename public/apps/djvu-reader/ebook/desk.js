// SPDX-License-Identifier: GPL-2.0-only
import { BOOK_FORMATS,readBook } from './core.js';
import { convertBook } from './convert.js';
const $=id=>document.getElementById(id);
export function initEbookDesk({openFile,closeDocument}){
 let revision=0,controller=null,output=null;
 function busy(value){$('ebookConvert').disabled=value||!$('ebookInput').files?.length;$('ebookCancel').hidden=!value;$('ebookSave').disabled=!output||value;$('ebookView').disabled=!output||value;}
 function status(text,state='idle'){$('ebookStatus').textContent=text;$('ebookStatus').dataset.state=state;}
 function cancel(){revision++;controller?.abort();controller=null;busy(false);}
 function clear(){cancel();output=null;$('ebookInput').value='';$('ebookProgress').value=0;busy(false);status('Conversion session cleared. Existing downloads are not erased.');}
 $('ebookInput').onchange=()=>{cancel();output=null;busy(false);$('ebookProgress').value=0;status('Local file selected. Conversion does not preserve original layout; read the format notes first.');};
 $('ebookConvert').onclick=async()=>{
  const file=$('ebookInput').files?.[0];if(!file)return;cancel();closeDocument();const token=revision;controller=new AbortController();const signal=controller.signal;output=null;busy(true);status('Reading bounded local ebook bytes…','busy');
  let book;try{book=await readBook(file,{signal});if(token!==revision||signal.aborted)return;status(book.warning+' Encoding locally…','busy');const result=await convertBook(book,{signal,onProgress:(n,total)=>{if(token===revision){$('ebookProgress').max=total;$('ebookProgress').value=n;status(`Encoding ${n} of ${total} pages. ${book.warning}`,'busy');}}});if(token!==revision||signal.aborted)return;output=new File([result.bytes],file.name.replace(/\.[^.]+$/u,'')+'-converted.djvu',{type:'image/vnd.djvu'});controller=null;busy(false);status(`${result.pages} DjVu page(s) ready · 900 × 1350 px · 150 DPI · lossy IW44. ${book.warning} Download or open in the reader.`,'ready');}
  catch(error){if(token===revision){controller=null;busy(false);status(error.name==='AbortError'?'Conversion cancelled; no output committed.':String(error.message||error).slice(0,500),'error');}}finally{await book?.release?.();}
 };
 $('ebookCancel').onclick=()=>{cancel();status('Conversion cancelled; no output committed.');};
 $('ebookSave').onclick=()=>{if(!output)return;const url=URL.createObjectURL(output),a=document.createElement('a');a.href=url;a.download=output.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};
 $('ebookView').onclick=()=>{if(output)void openFile(output);};
 for(const [name,route,note]of BOOK_FORMATS){const tr=document.createElement('tr');for(const text of [name,route,note]){const td=document.createElement('td');td.textContent=text;tr.append(td);}$('ebookFormats').append(tr);}
 busy(false);return{cancel,clear};
}
