// SPDX-License-Identifier: GPL-2.0-only
import { TEMPLATES, LIMITS, createProject, validateProject, svgCard, templatePreview, addressCheck, retailCard, eddmCheck, messageOverflows, senderOverflows } from './core.js';
import { postcardCanvas, encodeDjvu, decodeDjvu, inspectDjvu, canvasBlob, canvasesPdf, svgCanvas } from './formats.js';
import { importRaster, imageDimensions } from './image-input.js';
import { SHEETS, stationerySvg } from './stationery.js';
const $=id=>document.getElementById(id);
let project=createProject(),side='front',category='All',sheet='field-letter',revision=0,operation=null,djvuInput=null;
const status=(message,type='')=>{$('operationStatus').textContent=message;$('operationStatus').className='operation-status '+type;};
function invalidate(){revision++;operation?.abort();operation=null;setBusy(false);}
function setBusy(busy){$('exportCard').disabled=busy;$('sheetPdf').disabled=busy;$('sheetSvg').disabled=busy;$('cancelOperation').hidden=!busy;document.body.setAttribute('aria-busy',String(busy));}
async function perform(label,fn){
  invalidate();const token=revision,controller=new AbortController();operation=controller;setBusy(true);status(label,'busy');
  try{await fn({signal:controller.signal,stillCurrent:()=>revision===token&&!controller.signal.aborted});}
  catch(error){if(revision===token)status(error.name==='AbortError'?'Operation cancelled. No file was saved.':error.message,'error');}
  finally{if(revision===token){operation=null;setBusy(false);}}
}
function download(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.rel='noopener';a.click();setTimeout(()=>URL.revokeObjectURL(url),30_000);
}
function renderGallery(){
  $('templates').replaceChildren();
  for(const t of TEMPLATES.filter(t=>category==='All'||t.category===category)){
    const b=document.createElement('button');b.className='template-card';b.type='button';b.dataset.template=t.id;b.setAttribute('aria-pressed',String(t.id===project.template));b.setAttribute('aria-label',t.name);
    const thumb=document.createElement('span');thumb.className='thumb';thumb.innerHTML=templatePreview(t);
    const name=document.createElement('b');name.textContent=t.name;const label=document.createElement('small');label.textContent=t.category;
    b.append(thumb,name,label);b.addEventListener('click',()=>selectTemplate(t.id));$('templates').append(b);
  }
  $('templateSelect').value=project.template;
}
function selectTemplate(id){
  invalidate();const t=TEMPLATES.find(t=>t.id===id);if(!t)return;
  Object.assign(project,{template:id,caption:t.caption,location:t.location,color:t.ink,captionX:32,captionY:313});
  syncFields();renderGallery();render();status(t.name+' selected. Imported artwork and the back are preserved.');
}
function syncFields(){
  for(const key of ['caption','location','message','recipient','street','unit','city','state','zip','sender'])$(key).value=project[key];
  $('typeSize').value=project.size;$('inkColor').value=project.color;$('stampPlaceholder').checked=project.stamp;$('artCredit').value=project.imageSource;
  $('removeArt').hidden=!project.image;
  $('imageStatus').textContent=project.image?project.imageName+' · embedded image, kept locally.':'Or simply drop one onto the card. DjVu becomes an image layer, not OCR text.';
  $('pageSelector').hidden=!djvuInput;
}
function render(){
  $('artboard').innerHTML=svgCard(project,{side,guides:$('guides').checked,preview:true});
  $('frontSide').setAttribute('aria-pressed',String(side==='front'));$('backSide').setAttribute('aria-pressed',String(side==='back'));
  $('frontFields').hidden=side!=='front';$('backFields').hidden=side!=='back';
  $('inspectorSub').textContent=side==='front'?'THE FRONT OF YOUR CARD':'A FEW WORDS & A DESTINATION';
  $('sideHint').textContent=side==='front'?'DRAG YOUR CAPTION TO FIND ITS PLACE':'GUIDES STAY ON SCREEN. THE CLEAR ZONE STAYS BLANK.';
  const check=addressCheck(project);$('addressStatus').textContent=check.title+'. '+check.detail;
  $('messageWarning').textContent=messageOverflows(project.message)?'Message exceeds the 12 visible lines. Shorten it before exporting; excess text is not printed.':'Up to 12 visible lines; only the visible message is printed.';
  $('messageWarning').classList.toggle('error-note',messageOverflows(project.message));
  $('senderWarning').textContent=senderOverflows(project)?'Return address exceeds the three visible lines. Shorten it before exporting.':'';
  $('senderWarning').classList.toggle('error-note',senderOverflows(project));
  if(!document.querySelector('[data-view="stationery"]').hidden)renderSheet();
}
function renderSheet(){$('sheetPreview').innerHTML=stationerySvg(sheet,project);}
function bindFields(){
  for(const key of ['caption','location','message','recipient','street','unit','city','state','zip','sender'])$(key).addEventListener('input',()=>{invalidate();project[key]=$(key).value;render();status('Unsaved changes stay in memory. Save a project to keep them.');});
  for(const[id,key]of[['typeSize','size'],['inkColor','color'],['stampPlaceholder','stamp'],['artCredit','imageSource']])$(id).addEventListener('input',()=>{invalidate();project[key]=key==='size'?Number($(id).value):key==='stamp'?$(id).checked:$(id).value;render();});
}
for(const t of TEMPLATES){const option=document.createElement('option');option.value=t.id;option.textContent=t.name;$('templateSelect').append(option);}
$('templateSelect').addEventListener('change',()=>selectTemplate($('templateSelect').value));
$('templateFilters').addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(!b)return;category=b.dataset.category;for(const btn of $('templateFilters').querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn===b));renderGallery();});
$('frontSide').onclick=()=>{side='front';render();};$('backSide').onclick=()=>{side='back';render();};$('guides').onchange=render;
$('resetCard').onclick=()=>{if(!confirm('Start a new postcard? Unsaved words, addresses and imported artwork will be removed from this session. Existing downloads are not deleted.'))return;invalidate();project=createProject();djvuInput=null;side='front';syncFields();renderGallery();render();status('New session. Previously downloaded files are not erased.');};
$('removeArt').onclick=()=>{invalidate();project.image=null;project.imageName='';project.imageSource='';djvuInput=null;syncFields();render();status('Imported artwork removed from the session. Existing project files are unchanged.');};
$('saveProject').onclick=()=>{invalidate();download(new Blob([JSON.stringify(project,null,2)+'\n'],{type:'application/json'}),'postcard-forge.project.json');status('Project downloaded. It contains any image, message and addresses in plaintext.');};
$('openProject').onclick=()=>$('projectFile').click();
$('projectFile').onchange=async()=>{
  const file=$('projectFile').files?.[0];$('projectFile').value='';if(!file)return;
  await perform('Checking project before replacing the workspace…',async({stillCurrent})=>{
    if(file.size>LIMITS.projectBytes)throw new Error('Project exceeds the 16 MiB limit.');
    const next=validateProject(JSON.parse(await file.text()));
    if(next.image){const b64=next.image.slice(next.image.indexOf(',')+1),bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));imageDimensions(bytes.buffer);}
    if(!stillCurrent())return;project=next;djvuInput=null;syncFields();renderGallery();render();status('Project opened locally. Address syntax is not carrier verification.');
  });
};
async function loadArt(file,page=1,reuse=false){
  await perform('Opening artwork locally. Nothing is being uploaded…',async({signal,stillCurrent})=>{
    if(file.size>LIMITS.fileBytes)throw new Error('Artwork exceeds the 10 MiB limit.');
    const magic=new Uint8Array(await file.slice(0,8).arrayBuffer());
    const isDjvu=String.fromCharCode(...magic)==='AT&TFORM'||/\.djvu?$/iu.test(file.name);
    let data,detail,nextDjvu=null;
    if(isDjvu){
      const buffer=reuse?djvuInput.buffer:await file.arrayBuffer();
      const decoded=await decodeDjvu(buffer,page,{signal});
      data=decoded.canvas.toDataURL('image/png');detail=`DjVu page ${page}/${decoded.count} · ${decoded.width} × ${decoded.height} px · ${decoded.dpi} DPI. Imported as an image layer, not editable OCR text.`;
      nextDjvu={buffer,name:file.name,count:decoded.count};
    }else{const raster=await importRaster(file);data=raster.data;detail=`${raster.width} × ${raster.height} px, re-encoded to a local image layer.`;}
    if(!stillCurrent())return;
    const next={...project,image:data,imageName:String(file.name||'Imported artwork').slice(0,160)};validateProject(next);project=next;djvuInput=nextDjvu;
    if(nextDjvu){$('djvuPage').value=page;$('djvuPage').max=nextDjvu.count;}
    side='front';syncFields();render();status(detail);
  });
}
$('importArt').onclick=()=>$('artFile').click();$('artFile').onchange=async()=>{const f=$('artFile').files?.[0];$('artFile').value='';if(f)await loadArt(f);};
$('useDjvuPage').onclick=async()=>{if(djvuInput)await loadArt(new File([djvuInput.buffer],djvuInput.name),Number($('djvuPage').value),true);};
for(const event of ['dragenter','dragover'])$('dropZone').addEventListener(event,e=>{e.preventDefault();$('dropZone').classList.add('dragging');});
$('dropZone').addEventListener('dragleave',e=>{if(!$('dropZone').contains(e.relatedTarget))$('dropZone').classList.remove('dragging');});
$('dropZone').addEventListener('drop',e=>{e.preventDefault();$('dropZone').classList.remove('dragging');const file=e.dataTransfer.files?.[0];if(file)void loadArt(file);});
// Prevent the browser from navigating away when a file misses the artboard.
window.addEventListener('dragover',e=>e.preventDefault());window.addEventListener('drop',e=>e.preventDefault());
$('cancelOperation').onclick=()=>{invalidate();status('Operation cancelled. No file was saved.');};
$('exportCard').onclick=()=>perform('Preparing your print file. Keep this tab open…',async({signal,stillCurrent})=>{
  const snapshot=validateProject(project),format=$('exportFormat').value,bleed=$('bleed').checked;
  if((side==='back'||['pdf','djvu'].includes(format))&&(messageOverflows(snapshot.message)||senderOverflows(snapshot)))throw new Error('Back text exceeds the visible lines. Shorten the message or return address before exporting.');
  if(format==='svg'){
    const svg=svgCard(snapshot,{side,bleed});if(stillCurrent())download(new Blob([svg],{type:'image/svg+xml'}),`postcard-${side}${bleed?'-bleed':''}.svg`);
  }else if(format==='png'){
    const canvas=await postcardCanvas(snapshot,{side,bleed}),blob=await canvasBlob(canvas);
    if(stillCurrent())download(blob,`postcard-${side}${bleed?'-bleed':''}.png`);
  }else{
    const canvases=[];for(const s of ['front','back']){if(!stillCurrent())return;canvases.push(await postcardCanvas(snapshot,{side:s,bleed}));}
    const bytes=format==='djvu'?await encodeDjvu(canvases,{signal}):await canvasesPdf(canvases,{width:bleed?450:432,height:bleed?306:288,bleed});
    if(!stillCurrent())return;
    if(format==='djvu'&&inspectDjvu(bytes).length!==2)throw new Error('Export did not contain both card sides.');
    download(new Blob([bytes],{type:format==='djvu'?'image/vnd.djvu':'application/pdf'}),`postcard-front-and-back${bleed?'-bleed':''}.${format}`);
  }
  if(stillCurrent())status('Export downloaded. Guides omitted. Print at actual size; add valid postage. '+(format==='djvu'?'DjVu is lossy IW44 at 300 DPI.':''));
});
let drag=null;
$('artboard').addEventListener('pointerdown',e=>{
  if(side!=='front'||!e.target.closest('[data-move]'))return;
  invalidate();drag={x:e.clientX,y:e.clientY,captionX:project.captionX,captionY:project.captionY};$('artboard').setPointerCapture(e.pointerId);e.preventDefault();
});
$('artboard').addEventListener('pointermove',e=>{
  if(!drag)return;const rect=$('artboard').getBoundingClientRect();project.captionX=Math.max(25,Math.min(220,drag.captionX+(e.clientX-drag.x)*600/rect.width));project.captionY=Math.max(80,Math.min(340,drag.captionY+(e.clientY-drag.y)*400/rect.height));render();
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('artboard').addEventListener(event,()=>{drag=null;});
$('artboard').addEventListener('keydown',e=>{
  if(!e.target.closest('[data-move]')||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();invalidate();const step=e.shiftKey?10:2;
  if(e.key==='ArrowLeft')project.captionX=Math.max(25,project.captionX-step);if(e.key==='ArrowRight')project.captionX=Math.min(220,project.captionX+step);if(e.key==='ArrowUp')project.captionY=Math.max(80,project.captionY-step);if(e.key==='ArrowDown')project.captionY=Math.min(340,project.captionY+step);
  render();$('artboard').querySelector('[data-move]')?.focus();
});
for(const item of SHEETS){const b=document.createElement('button');b.type='button';b.className='sheet-choice';b.dataset.sheet=item.id;b.setAttribute('aria-pressed',String(item.id===sheet));b.append(document.createTextNode(item.name));const s=document.createElement('small');s.textContent=item.note;b.append(s);b.onclick=()=>{invalidate();sheet=item.id;for(const el of $('sheetOptions').children)el.setAttribute('aria-pressed',String(el===b));renderSheet();};$('sheetOptions').append(b);}
$('sheetSvg').onclick=()=>{invalidate();download(new Blob([stationerySvg(sheet,project)],{type:'image/svg+xml'}),`forge-${sheet}-letter.svg`);status('Original US Letter sheet downloaded. Not a reproduced archive PDF.');};
$('sheetPdf').onclick=()=>perform('Preparing your original US Letter sheet…',async({stillCurrent})=>{
  const snapshot=validateProject(project),name=sheet,canvas=await svgCanvas(stationerySvg(name,snapshot),2550,3300),bytes=await canvasesPdf([canvas],{width:612,height:792});
  if(stillCurrent()){download(new Blob([bytes],{type:'application/pdf'}),`forge-${name}-letter.pdf`);status('Original US Letter PDF downloaded. Print at 100%; not valid postage or an official military form.');}
});
function route(){const name=location.hash.slice(1)||'studio',allowed=['studio','postage','stationery','atlas','sources'],selected=allowed.includes(name)?name:'studio';for(const section of document.querySelectorAll('[data-view]'))section.hidden=section.dataset.view!==selected;for(const link of document.querySelectorAll('.masthead nav a'))link.setAttribute('aria-current',link.hash==='#'+selected?'page':'false');if(selected==='stationery')renderSheet();document.title='Postcard Forge · '+({studio:'Send something real.',postage:'The postage desk',stationery:'Paper goods',atlas:'The map room',sources:'Field notes'}[selected]);}
window.addEventListener('hashchange',route);
async function data(name){const response=await fetch(new URL('./data/'+name,import.meta.url));if(!response.ok)throw new Error('Local reference file missing: '+name);return response.json();}
function link(container,title,url){const a=document.createElement('a');a.textContent=title+' ↗';a.href=url;a.target='_blank';a.rel='noopener noreferrer';container.append(a);return a;}
let postal;
function postalChecks(){if(!postal)return;const options={length:Number($('mailLength').value),height:Number($('mailHeight').value),thickness:Number($('mailThickness').value),weight:Number($('mailWeight').value),quantity:Number($('mailQuantity').value)},retail=retailCard(options),eddm=eddmCheck(options);$('retailResult').textContent=retail.detail+(retail.valid?' Reference postage: $'+(options.quantity*postal.rates.retailPostcardCents/100).toFixed(2)+' for '+options.quantity.toLocaleString()+' cards. Printing and supplies excluded.':'');$('retailResult').classList.toggle('no',!retail.valid);$('eddmResult').textContent=eddm.detail;$('eddmResult').classList.toggle('no',!eddm.valid);}
for(const id of ['mailLength','mailHeight','mailThickness','mailWeight','mailQuantity'])$(id).addEventListener('input',postalChecks);
const loadReferences=Promise.allSettled([
  data('postal-reference.json').then(value=>{postal=value;for(const[title,cents,note]of[['Retail postcard',value.rates.retailPostcardCents,'Single piece · within retail card standards'],['Stamped letter · 1 oz',value.rates.stampedLetterOneOunceCents,'Not an oversized-postcard guarantee'],['EDDM Retail',value.rates.eddmRetailCents,'Qualifying flats · separate preparation']]){const item=document.createElement('article');item.className='rate-card';const s=document.createElement('strong');s.textContent=cents+'¢';const h=document.createElement('h2');h.textContent=title;const small=document.createElement('small');small.textContent=note;item.append(s,h,small);$('rateCards').append(item);}$('rateEdition').textContent=value.noticeEditionAsRead+' · static reference, not a live quote. Recheck USPS before mailing.';link($('postalSources'),'USPS Notice 123',value.source);for(const source of value.sources)link($('postalSources'),source.title,source.url);for(const offer of value.offers){const h=document.createElement('h3');h.textContent=offer.title;const p=document.createElement('p');p.textContent=offer.detail;$('offerNotes').append(h,p);if(offer.url)link($('offerNotes'),'Read offer terms',offer.url);}postalChecks();}),
  data('letterwriters-downloads.json').then(value=>{for(const item of value.downloads){const a=link($('letterDownloads'),item.title,item.url);a.textContent='';const span=document.createElement('span');span.textContent=item.title;const small=document.createElement('small');small.textContent=item.role;span.append(small);a.append(span,document.createTextNode(item.kind+' ↗'));}}),
  data('usgs-earth-sitemap.json').then(value=>{const show=()=>{const query=$('datasetFilter').value.toLowerCase(),items=value.families.filter(d=>JSON.stringify(d).toLowerCase().includes(query));$('datasets').replaceChildren();$('datasetCount').textContent=items.length+' / '+value.families.length+' TNM product families · thematic route map, not a file-level mirror';for(const d of items){const item=document.createElement('article');item.className='dataset';const type=document.createElement('span');type.className='dataset-type';type.textContent=d.target;const h=document.createElement('h3');h.textContent=d.title;const p=document.createElement('p');p.textContent=d.preparation;const code=document.createElement('code');code.textContent=d.resource;item.append(type,h,p,code);link(item,'Discovery / source',d.source);$('datasets').append(item);}};$('datasetFilter').oninput=show;show();}),
]);
const searchEngines=[['BareSearch','https://baresearch.org/search?q='],['Utilibre SearXNG','https://search.utilibre.org/search?q='],['LibreSearch','https://libresearch.space/search?q='],['Startpage (Ixquick successor)','https://www.startpage.com/sp/search?query='],['Internet Archive items','https://archive.org/search?query=']];
function researchLinks(){const q=$('researchQuery').value.trim();$('researchLinks').replaceChildren();for(const[name,base]of searchEngines)link($('researchLinks'),name,q?base+encodeURIComponent(q):new URL(base).origin+'/');link($('researchLinks'),'SearXNG instance monitor','https://searx.space/');}
$('researchQuery').oninput=researchLinks;researchLinks();
for(const[name,url]of[['USPS official API examples','https://github.com/USPS/api-examples'],['UPS official OpenAPI specifications','https://github.com/UPS-API/api-documentation'],['FedEx official developer portal','https://developer.fedex.com/'],['Community ZIP data (check source and license)','https://github.com/midwire/free_zipcode_data']])link($('carrierLinks'),name,url);
bindFields();syncFields();renderGallery();render();route();
loadReferences.then(results=>{const failed=results.filter(r=>r.status==='rejected');if(failed.length)status('The studio works, but '+failed.length+' local reference file(s) could not load. Reopen the full package.','error');document.body.dataset.ready='true';});
