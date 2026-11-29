import { SCENES, SOURCES, sceneById } from './sgv-collection.js';
import { MAPS, sceneSvg, mapSvg } from './sgv-illustrations.js';
const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let index=0,playing=!reduced.matches,timer=null;
function schedule(){clearTimeout(timer);if(playing&&!document.hidden)timer=setTimeout(()=>{show(index+1);schedule();},Number($('interval').value)*1000);}
function show(next){
  index=(next+SCENES.length)%SCENES.length;
  const scene=SCENES[index];
  $('artFrame').innerHTML=sceneSvg(scene.id,{motion:!reduced.matches});
  $('title').textContent=scene.title;$('subtitle').textContent=scene.subtitle;$('description').textContent=scene.description;
  $('habitat').textContent=scene.habitat;$('light').textContent=scene.time;$('counter').textContent=`${scene.number} / 05`;
  $('evidence').textContent=`${scene.status} · ${scene.sources.join(', ')}`;
  $('species').replaceChildren(...[...scene.plants,...scene.animals].map(species=>{const row=document.createElement('div');row.className='species-row';row.textContent=species.common;const name=document.createElement('span');name.textContent=species.scientific;row.append(name);return row;}));
  document.querySelectorAll('[data-scene]').forEach(button=>button.setAttribute('aria-current',String(button.dataset.scene===scene.id)));
  $('atlas').classList.toggle('paused',!playing);schedule();
}
function setPlaying(value){playing=value;$('play').textContent=playing?'PAUSE':'PLAY';$('play').setAttribute('aria-pressed',String(playing));$('atlas').classList.toggle('paused',!playing);$('motionNote').textContent=reduced.matches?'Reduced motion: automatic scene changes start paused. Play can enable the slideshow; illustrations remain still.':playing?'Scenes change gently every '+$('interval').value+' seconds. Pause stops illustration motion and automatic changes.':'Paused. Use the arrows or study numbers to explore at your own pace.';schedule();}
for(const scene of SCENES){const button=document.createElement('button');button.type='button';button.dataset.scene=scene.id;button.textContent=scene.number;button.title=scene.title;button.setAttribute('aria-label',scene.title);button.addEventListener('click',()=>show(SCENES.indexOf(scene)));$('sceneButtons').append(button);}
$('previous').onclick=()=>show(index-1);$('next').onclick=()=>show(index+1);$('play').onclick=()=>setPlaying(!playing);$('interval').onchange=()=>setPlaying(playing);
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('atlas').requestFullscreen();}catch{$('motionNote').textContent='Fullscreen is not available in this browser or app host.';}};
document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'EXIT FULLSCREEN ⤢':'FULLSCREEN ⤢';});
document.addEventListener('visibilitychange',schedule);
reduced.addEventListener('change',()=>{show(index);setPlaying(false);});
document.addEventListener('keydown',event=>{if(event.altKey||event.ctrlKey||event.metaKey||['BUTTON','INPUT','SELECT','TEXTAREA','A'].includes(event.target.tagName))return;if(event.key==='ArrowRight'){event.preventDefault();show(index+1);}if(event.key==='ArrowLeft'){event.preventDefault();show(index-1);}if(event.code==='Space'){event.preventDefault();setPlaying(!playing);}});
$('sourcesButton').onclick=()=>{$('sources').hidden=!$('sources').hidden;$('sourcesButton').setAttribute('aria-expanded',String(!$('sources').hidden));if(!$('sources').hidden)$('sources').scrollIntoView({behavior:reduced.matches?'instant':'smooth'});};
for(const source of SOURCES){const card=document.createElement('article');card.className='source-card';const id=document.createElement('b');id.textContent=source.id;const link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=source.title+' ↗';const note=document.createElement('p');note.textContent=source.note;card.append(id,link,note);$('sourceList').append(card);}
$('mapsButton').onclick=()=>{$('mapGallery').hidden=!$('mapGallery').hidden;$('mapsButton').setAttribute('aria-expanded',String(!$('mapGallery').hidden));if(!$('mapGallery').hidden)$('mapGallery').scrollIntoView({behavior:reduced.matches?'instant':'smooth'});};
for(const map of MAPS){const card=document.createElement('article');card.className='map-card';const image=document.createElement('div');image.innerHTML=mapSvg(map.id);const title=document.createElement('h3');title.textContent=map.title;const note=document.createElement('p');note.textContent=map.note;const download=document.createElement('button');download.type='button';download.textContent='SAVE SCHEMATIC SVG ↓';download.onclick=()=>{const url=URL.createObjectURL(new Blob([mapSvg(map.id)],{type:'image/svg+xml'}));const a=document.createElement('a');a.href=url;a.download=map.id+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);};card.append(image,title,note,download);$('maps').append(card);}
const initial=sceneById(new URLSearchParams(location.search).get('scene'));index=SCENES.indexOf(initial);show(index);setPlaying(playing);
window.addEventListener('pagehide',()=>clearTimeout(timer));
