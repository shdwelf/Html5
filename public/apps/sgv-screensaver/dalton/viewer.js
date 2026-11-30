import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { decodeGrid, terrainPositions, terrainIndices, vertexColors } from './terrain-core.js';
const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let model,current=0,filter='all',timer=null,renderer,camera,controls,scene,terrain,trailGroup,pointGroup,observer;
let points=[],plan=false,webglReady=false,frame=0,last=0;
const cleanError=e=>String(e?.message||e).slice(0,150);

function stopTour(){if(timer)clearInterval(timer);timer=null;$('tour').textContent='PLAY THE ATLAS';$('tour').setAttribute('aria-pressed','false');}
function setView(id){if(!model?.views[id])return;const v=model.views[id];$('viewSelect').value=id;if(!camera||!controls)return;camera.position.fromArray(v.position);controls.target.fromArray(v.target);controls.update();}
function sourceLink(id){const s=model.sources.find(v=>v.id===id),a=document.createElement('a');a.textContent=id+' ↗';a.href='./research.html#source-'+id;a.title=s?.title||id;return a;}
function selectEntry(index,{focus=false}={}){
  if(!model)return;current=(index+model.entries.length)%model.entries.length;const e=model.entries[current];
  $('entryTitle').textContent=e.title;$('entryCategory').textContent=e.category+' / '+e.region;
  $('entryEvidence').textContent=e.evidence;$('entryEvidence').classList.toggle('unresolved',e.evidence.includes('unresolved')||e.evidence.startsWith('recollection'));
  $('entryCount').textContent=String(current+1).padStart(2,'0')+' / '+String(model.entries.length).padStart(2,'0');
  $('entrySummary').textContent=e.summary;$('entryPlacement').textContent=(e.worldPosition?'SOURCE-QUALIFIED POINT · ':'NO FACILITY POINT DRAWN · ')+e.placement;
  $('entryAccess').textContent=e.access;$('entrySources').replaceChildren(...e.sources.map(sourceLink));
  for(const b of document.querySelectorAll('[data-entry]'))b.setAttribute('aria-pressed',String(b.dataset.entry===e.id));
  for(const p of points)p.mesh.material.color.set(p.id===e.id?'#b9633c':'#e5bb64');
  setView(e.region);history.replaceState(null,'','#'+e.id);document.body.dataset.selected=e.id;
  if(focus){$('entryTitle').setAttribute('tabindex','-1');$('entryTitle').focus({preventScroll:true});$('entryTitle').scrollIntoView({block:'nearest',behavior:'instant'});}
}
function renderRegister(){
  if(!model)return;const q=$('search').value.trim().toLocaleLowerCase(),fragment=document.createDocumentFragment();let count=0;
  for(const [i,e] of model.entries.entries()){
    if(filter!=='all'&&e.category!==filter)continue;
    if(q&&!`${e.title} ${e.summary} ${e.evidence}`.toLocaleLowerCase().includes(q))continue;
    const b=document.createElement('button');b.type='button';b.className='entry-card';b.dataset.entry=e.id;b.setAttribute('aria-pressed',String(i===current));
    const category=document.createElement('span');category.className='eyebrow';category.textContent=String(i+1).padStart(2,'0')+' / '+e.category;
    const title=document.createElement('b');title.textContent=e.title;const note=document.createElement('small');note.textContent=e.evidence;
    b.append(category,title,note);b.onclick=()=>{stopTour();selectEntry(i,{focus:true});};fragment.append(b);count++;
  }
  $('entryList').replaceChildren(fragment);$('resultCount').textContent=count+' of '+model.entries.length+' stories · documented and unresolved evidence kept distinct';
}
function setPlan(value){
  plan=Boolean(value)||!webglReady;$('planMap').hidden=!plan;$('terrain').hidden=plan;
  $('labels').hidden=plan||!$('showLabels').checked;$('planToggle').textContent=plan&&webglReady?'3D TERRAIN':'PLAN MAP';$('planToggle').setAttribute('aria-pressed',String(plan));
  document.body.dataset.mode=plan?'plan':'3d';if(plan)$('compassArrow').style.transform='rotate(0deg)';
  for(const id of ['showTrails','showLabels','wireframe','viewSelect','resetView'])$(id).disabled=plan;
  $('status').textContent=plan?'North-up derived map · static symbols · not for navigation':'USGS terrain · '+(document.body.dataset.hashCheck||'retained local samples')+' · drag / pinch to explore';
  if(observer&&!plan)resize();
}
function resize(){if(!renderer)return;const r=$('viewport').getBoundingClientRect();if(r.width<1||r.height<1)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}
function degrade(error){
  webglReady=false;stopTour();setPlan(true);$('planToggle').disabled=true;
  $('showTrails').disabled=true;$('showLabels').disabled=true;$('wireframe').disabled=true;
  $('status').textContent='Interactive 3D unavailable: '+cleanError(error)+'. Derived map, register and downloads remain available.';
}

try{
  const response=await fetch('./scene.json');if(!response.ok)throw new Error('Local scene metadata missing');model=await response.json();
  if(model.schemaVersion!==1||model.coordinateSystem?.verticalExaggeration!==1||model.coordinateSystem?.units!=='meters'||!Array.isArray(model.entries)||model.entries.length>100)throw new Error('Unsupported source model');
  const selected=model.entries.findIndex(e=>e.id===location.hash.slice(1));if(selected>=0)current=selected;
  renderRegister();selectEntry(current);
  $('previousEntry').onclick=()=>{stopTour();selectEntry(current-1);};$('nextEntry').onclick=()=>{stopTour();selectEntry(current+1);};
  $('tour').onclick=()=>{
    if(timer){stopTour();return;}
    // Playback advances only after an explicit click, even with reduced motion.
    $('tour').textContent='PAUSE THE ATLAS';$('tour').setAttribute('aria-pressed','true');
    timer=setInterval(()=>{if(!document.hidden)selectEntry(current+1);},18000);
  };
  $('search').oninput=renderRegister;
  for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;for(const other of document.querySelectorAll('[data-filter]'))other.setAttribute('aria-pressed',String(other===b));renderRegister();};
  $('viewSelect').onchange=()=>{stopTour();setView($('viewSelect').value);};$('resetView').onclick=()=>{stopTour();setView('overview');};$('planToggle').onclick=()=>setPlan(!plan);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTour();});
  $('terrain').addEventListener('keydown',event=>{if(event.key==='ArrowRight'){event.preventDefault();stopTour();selectEntry(current+1);}if(event.key==='ArrowLeft'){event.preventDefault();stopTour();selectEntry(current-1);}});
  $('viewport').addEventListener('pointerdown',event=>{if(event.target===$('terrain'))stopTour();});
  $('meshCount').textContent=model.dem.vertices.toLocaleString()+' SOURCE HEIGHTS / 1×';
  const binary=await fetch('./dem-grid.f32');if(!binary.ok)throw new Error('Retained DEM samples missing');const buffer=await binary.arrayBuffer();
  let digestNote='bundled provenance; runtime SHA unavailable';
  if(globalThis.crypto?.subtle){const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(v=>v.toString(16).padStart(2,'0')).join('');if(digest!==model.dem.sha256)throw new Error('DEM sample SHA-256 mismatch; refusing unverified terrain');digestNote='sample SHA-256 verified';}
  const grid=decodeGrid(model.dem,buffer);document.body.dataset.vertices=String(grid.vertices);document.body.dataset.faces=String(model.dem.faces);
  document.body.dataset.sampleSha256=model.dem.sha256;document.body.dataset.hashCheck=digestNote;
  try{
    renderer=new THREE.WebGLRenderer({canvas:$('terrain'),antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));renderer.outputColorSpace=THREE.SRGBColorSpace;
    scene=new THREE.Scene();scene.background=new THREE.Color('#dce2d4');scene.fog=new THREE.Fog('#dce2d4',40000,95000);
    camera=new THREE.PerspectiveCamera(42,1,10,160000);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=!reduced.matches;controls.dampingFactor=.07;controls.minDistance=400;controls.maxDistance=65000;controls.maxPolarAngle=Math.PI*.48;controls.target.set(0,900,0);
    controls.addEventListener('start',stopTour);scene.add(new THREE.HemisphereLight('#fff8df','#526451',1.1));const sun=new THREE.DirectionalLight('#fff2ce',1.8);sun.position.set(-18000,26000,-12000);scene.add(sun);
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(terrainPositions(grid),3));
    // Palette values are sRGB, while vertex-color attributes must be linear.
    const linearColors=vertexColors(grid).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(linearColors,3));geometry.setIndex(terrainIndices(grid));geometry.computeVertexNormals();
    terrain=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,side:THREE.DoubleSide}));terrain.name='USGS_DEM';scene.add(terrain);
    trailGroup=new THREE.Group();trailGroup.name='Official_City_Trails';
    for(const t of model.trails)for(const path of t.paths){const g=new THREE.BufferGeometry().setFromPoints(path.map(p=>new THREE.Vector3(...p)));const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:t.color}));l.name=t.id;trailGroup.add(l);}scene.add(trailGroup);
    pointGroup=new THREE.Group();pointGroup.name='Qualified_Place_Points';
    points=model.entries.flatMap((e,i)=>{
      if(!e.worldPosition)return[];const mesh=new THREE.Mesh(new THREE.SphereGeometry(32,12,8),new THREE.MeshStandardMaterial({color:'#e5bb64',roughness:.8}));mesh.position.fromArray(e.worldPosition);mesh.position.y+=38;pointGroup.add(mesh);
      const node=document.createElement('button');node.type='button';node.className='place-label';node.dataset.entry=e.id;node.textContent=e.id==='tanbark'?'Tanbark · coarse published point':e.id==='dalton-gage'?'Dalton · historic gage':e.id==='little-dalton'?'Little Dalton · historic gage':e.title;
      node.title=e.position.quality;node.setAttribute('aria-pressed',String(i===current));node.onclick=()=>{stopTour();selectEntry(i);};$('labels').append(node);return[{id:e.id,mesh,node,position:new THREE.Vector3(...e.worldPosition).add(new THREE.Vector3(0,125,0))}];
    });scene.add(pointGroup);
    $('showTrails').onchange=()=>{trailGroup.visible=$('showTrails').checked;};$('showLabels').onchange=()=>{pointGroup.visible=$('showLabels').checked;$('labels').hidden=plan||!$('showLabels').checked;};$('wireframe').onchange=()=>{terrain.material.wireframe=$('wireframe').checked;};
    observer=new ResizeObserver(resize);observer.observe($('viewport'));resize();webglReady=true;setPlan(false);setView(model.entries[current].region);
    const activeId=model.entries[current].id;for(const p of points)p.mesh.material.color.set(p.id===activeId?'#b9633c':'#e5bb64');
    $('status').textContent='USGS terrain · '+digestNote+' · drag / pinch to explore';
    renderer.setAnimationLoop(now=>{
      if(document.hidden||plan||now-last<33)return;last=now;controls.update();renderer.render(scene,camera);frame++;document.body.dataset.frames=String(frame);
      const r=$('viewport').getBoundingClientRect(),occupied=[];
      // Selected place wins; suppress colliding labels rather than misplace their anchors.
      const ordered=[...points].sort((a,b)=>Number(b.id===model.entries[current].id)-Number(a.id===model.entries[current].id));
      for(const label of ordered){
        const p=label.position.clone().project(camera);label.node.hidden=false;
        const w=label.node.offsetWidth,h=label.node.offsetHeight,x=(p.x*.5+.5)*r.width+9,y=(-p.y*.5+.5)*r.height-h-7;
        const box={x,y,w,h};const collision=occupied.some(b=>x<b.x+b.w+6&&x+w+6>b.x&&y<b.y+b.h+6&&y+h+6>b.y);
        const hidden=p.z>1||p.z< -1||x<4||x+w>r.width-4||y<4||y+h>r.height-62||collision;
        label.node.hidden=hidden;if(!hidden){occupied.push(box);label.node.style.transform=`translate(${x}px,${y}px)`;}
      }
      const center=controls.target.clone().project(camera),north=controls.target.clone().add(new THREE.Vector3(0,0,-1000)).project(camera);
      const northAngle=Math.atan2((north.x-center.x)*r.width,(north.y-center.y)*r.height)*180/Math.PI;
      $('compassArrow').style.transform=`rotate(${northAngle}deg)`;
    });
    renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();renderer.setAnimationLoop(null);degrade(new Error('WebGL context lost'));},{once:true});
  }catch(error){degrade(error);}
  document.body.dataset.ready='true';
}catch(error){
  if(!model){$('entrySummary').textContent='The interactive model could not be loaded. The complete static research register and derived map are still available.';document.querySelectorAll('#tour,#previousEntry,#nextEntry,[data-filter],#viewSelect,#resetView,#search').forEach(b=>b.disabled=true);}
  degrade(error);document.body.dataset.ready='error';
}
window.addEventListener('pagehide',()=>{
  stopTour();observer?.disconnect();renderer?.setAnimationLoop(null);controls?.dispose();
  scene?.traverse(o=>{o.geometry?.dispose();if(o.material){const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials)m.dispose();}});renderer?.dispose();
},{once:true});
