import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
const $=id=>document.getElementById(id);
const presets={overview:{position:[37,30,33],target:[12,2,-8]},entrance:{position:[8,6,13],target:[3,.8,-3]},dam:{position:[32,9,-7],target:[25,2.8,-15]},plan:{position:[13,52,-6],target:[13,0,-6]}};
let renderer,controls,camera,scene,model;
function setView(id){const view=presets[id]||presets.overview;camera.position.fromArray(view.position);controls.target.fromArray(view.target);controls.update();document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===id)));}
try{
  const response=await fetch('./scene.json');if(!response.ok)throw new Error('Local scene.json is missing');model=await response.json();
  for(const source of model.sources){const a=document.createElement('a');a.textContent=source.title+' ↗';a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';const p=document.createElement('p');p.textContent=source.supports;$('sourceList').append(a,p);}
  renderer=new THREE.WebGLRenderer({canvas:$('canyon'),antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  scene=new THREE.Scene();scene.background=new THREE.Color('#dfe5d5');scene.fog=new THREE.Fog('#dfe5d5',55,115);
  camera=new THREE.PerspectiveCamera(42,1,.1,180);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=!matchMedia('(prefers-reduced-motion: reduce)').matches;controls.minDistance=3;controls.maxDistance=85;controls.maxPolarAngle=Math.PI*.48;controls.enablePan=true;
  scene.add(new THREE.HemisphereLight('#ffffe3','#67765e',2.2));const sun=new THREE.DirectionalLight('#fff3cc',2.0);sun.position.set(-15,35,18);scene.add(sun);
  for(const item of model.meshes){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(item.positions,3));geometry.setIndex(item.indices);geometry.computeVertexNormals();const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:item.color,roughness:.95,side:THREE.DoubleSide,flatShading:item.id==='authored-terrain'}));mesh.name=item.id;scene.add(mesh);}
  const dam=new THREE.Mesh(new THREE.BoxGeometry(...model.dam.size),new THREE.MeshStandardMaterial({color:model.dam.color,roughness:.9}));dam.position.fromArray(model.dam.position);dam.rotation.y=model.dam.rotationY;scene.add(dam);
  const labels=model.markers.map(marker=>{const node=document.createElement('span');node.className='map-label';node.textContent=marker.name;$('labels').append(node);const stem=new THREE.Mesh(new THREE.SphereGeometry(.16,12,8),new THREE.MeshBasicMaterial({color:'#315f48'}));stem.position.fromArray(marker.position);stem.position.y+=.3;scene.add(stem);return{node,point:new THREE.Vector3(...marker.position).add(new THREE.Vector3(0,1.8,0))};});
  function resize(){const r=$('canyon').getBoundingClientRect();renderer.setSize(r.width,r.height,false);camera.aspect=r.width/Math.max(1,r.height);camera.updateProjectionMatrix();}
  const observer=new ResizeObserver(resize);observer.observe($('canyon'));resize();setView('overview');
  for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>setView(button.dataset.view);$('reset').onclick=()=>setView('overview');
  $('status').textContent='Local concept loaded · authored slopes, approximate alignment · not surveyed';
  let last=0;renderer.setAnimationLoop(now=>{if(document.hidden||now-last<32)return;last=now;controls.update();renderer.render(scene,camera);const r=$('canyon').getBoundingClientRect();for(const label of labels){const p=label.point.clone().project(camera);label.node.hidden=p.z>1||p.z< -1||Math.abs(p.x)>1||Math.abs(p.y)>1;label.node.style.transform=`translate(${(p.x*.5+.5)*r.width}px,${(-p.y*.5+.5)*r.height}px)`;}});
  window.addEventListener('pagehide',()=>{renderer.setAnimationLoop(null);controls.dispose();observer.disconnect();renderer.dispose();},{once:true});
}catch(error){$('status').textContent='3D preview unavailable: '+String(error.message).slice(0,160);$('fallback').hidden=false;document.querySelectorAll('[data-view],#reset').forEach(b=>b.disabled=true);}
