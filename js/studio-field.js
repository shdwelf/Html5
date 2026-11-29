// A public-art island: receives no mnemonic, entropy, fingerprint or wallet state.
import { SCENES, SOURCES, sceneById } from './sgv-collection.js';
import { MAPS, sceneSvg, mapSvg } from './sgv-illustrations.js';
import { FIELD_PLACES } from './studio-field-data.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function contourHeartSvg({ink='#8f6655',rings=7,variant=0}={}){
  if(!/^#[0-9a-f]{6}$/i.test(ink))ink='#8f6655';rings=Math.max(3,Math.min(12,Math.round(Number(rings)||7)));variant=Math.max(0,Math.min(999,Math.round(Number(variant)||0)));
  const paths=Array.from({length:rings},(_,i)=>{const scale=1-i*.051,twist=Math.sin((variant+i)*1.71)*1.5;return `<g transform="translate(720 410) rotate(${twist.toFixed(2)}) scale(${scale})"><path d="M0 257C-63 185-320 40-298-110C-281-253-90-271 0-116C90-271 281-253 298-110C320 40 63 185 0 257Z" fill="none" stroke="${ink}" stroke-width="${i===0?4:1.6}" stroke-opacity="${(.88-i*.052).toFixed(2)}"/></g>`;}).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900" role="img" aria-labelledby="heart-title"><title id="heart-title">Contour heart · original studio study</title><desc>An original nested contour-heart composition, not Leonard Cohen's Unified Heart or a copy of his drawings. Made independently of wallet inputs.</desc><path fill="#eee7d5" d="M0 0h1440v900H0Z"/><g stroke="#b9b59e" stroke-width="1" opacity=".4">${Array.from({length:18},(_,i)=>`<path d="M${i*80} 0V900"/>`).join('')}${Array.from({length:12},(_,i)=>`<path d="M0 ${i*80}H1440"/>`).join('')}</g>${paths}<circle cx="720" cy="675" r="4" fill="${ink}"/><g fill="#776e5d" font-family="Georgia,serif"><text x="52" y="71" font-size="18" letter-spacing="4">FIELD STUDIO / ORIGINAL CONTOUR STUDY</text><text x="52" y="835" font-size="24">A heart is a landscape, too.</text><text x="1388" y="835" text-anchor="end" font-size="16">NO WALLET SOURCE / ${variant}</text></g></svg>`;
}
export function initFieldStudio(){
  const $=id=>document.getElementById(id);if(!$('fieldPanel'))return;
  let variant=0,current='';
  const subject=$('fieldSubject');
  for(const item of [...SCENES,...MAPS,{id:'heart',title:'Original contour heart'}]){const option=document.createElement('option');option.value=item.id;option.textContent=item.title;subject.append(option);}
  function render(){const id=subject.value,heart=id==='heart',map=MAPS.find(m=>m.id===id),scene=sceneById(id);
    $('heartInk').disabled=!heart;$('heartRings').disabled=!heart;$('fieldVariation').disabled=!heart;
    current=heart?contourHeartSvg({ink:$('heartInk').value,rings:$('heartRings').value,variant}):map?mapSvg(id):sceneSvg(id,{label:true});
    const reference=heart?'Original contour study. Not Leonard Cohen’s Unified Heart, not a copy of his artwork.':map?map.note:scene.description;
    const sourceIds=heart||map?[]:scene.sources;
    const metadata={kind:'public-field-art',subject:id,original:true,description:reference,sources:SOURCES.filter(s=>sourceIds.includes(s.id)).map(s=>s.url)};
    current=current.replace('</svg>',`<metadata>${esc(JSON.stringify(metadata))}</metadata></svg>`);
    $('fieldArtwork').innerHTML=current;$('fieldEvidence').textContent=reference;
    $('fieldSourceLinks').replaceChildren(...SOURCES.filter(s=>sourceIds.includes(s.id)).map(s=>{const a=document.createElement('a');a.textContent=s.id+' · '+s.title+' ↗';a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';return a;}));
    $('fieldStatus').textContent='PUBLIC ART / NO PHRASE INPUT';
  }
  function download(blob,extension){const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`field-study-${subject.value}.${extension}`;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
  for(const id of ['fieldSubject','heartInk','heartRings'])$(id).addEventListener('input',render);
  $('fieldVariation').onclick=()=>{variant=(variant+1)%1000;render();};
  $('fieldSvg').onclick=()=>download(new Blob([current],{type:'image/svg+xml'}),'svg');
  $('fieldPng').onclick=async()=>{const url=URL.createObjectURL(new Blob([current],{type:'image/svg+xml'}));try{const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=900;canvas.getContext('2d').drawImage(image,0,0,1440,900);canvas.toBlob(blob=>{if(blob)download(blob,'png');},'image/png');}catch{$('fieldStatus').textContent='PNG EXPORT UNAVAILABLE · SVG STILL WORKS';}finally{URL.revokeObjectURL(url);}};
  for(const place of FIELD_PLACES){const card=document.createElement('article'),a=document.createElement('a'),p=document.createElement('p');a.href=place.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=place.title+' ↗';p.textContent=place.note;card.append(a,p);$('fieldPlaces').append(card);}
  render();
}
