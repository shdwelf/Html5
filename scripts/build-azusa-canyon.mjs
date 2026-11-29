#!/usr/bin/env node
// A single mesh source produces both the browser preview and a genuine VRML97 export.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=JSON.parse(readFileSync(path.join(ROOT,'assets/sgv/azusa-canyon-source.json'),'utf8'));
const out=path.join(ROOT,'public/apps/azusa-canyon');mkdirSync(out,{recursive:true});
const round=n=>Math.round(n*1000)/1000;
const points=source.riverControlPoints;
function nearest(x,z){let best={distance:Infinity,y:0};for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz))),d=Math.hypot(x-a[0]-t*dx,z-a[2]-t*dz);if(d<best.distance)best={distance:d,y:a[1]+t*(b[1]-a[1])};}return best;}
function terrain(x,z){const q=nearest(x,z);return round(q.y-.18+Math.pow(Math.max(0,q.distance-.5),.84)*.92*(1+.13*Math.sin(x*.9+z*.65))+.18*Math.sin(x*.6)*Math.cos(z*.75)*Math.min(1,q.distance));}
const meshes=[];
const vertices=[],indices=[];const NX=66,NZ=46;
for(let z=0;z<NZ;z++)for(let x=0;x<NX;x++){const X=-9+x*44/(NX-1),Z=-25+z*35/(NZ-1);vertices.push(round(X),terrain(X,Z),round(Z));}
for(let z=0;z<NZ-1;z++)for(let x=0;x<NX-1;x++){const a=z*NX+x,b=a+NX;indices.push(a,b,a+1,a+1,b,b+1);}
meshes.push({id:'authored-terrain',color:'#899676',positions:vertices,indices});
// Subdivide interpretive ribbons so straight triangles do not tunnel under slopes.
// This improves the authored mesh only; it does not introduce surveyed data.
const ribbonPoints=points.flatMap((point,i)=>i===points.length-1?[point]:Array.from({length:10},(_,step)=>point.map((n,axis)=>n+(points[i+1][axis]-n)*step/10)));
function ribbon(id,width,offset,lift,color){const positions=[],indices=[];for(let i=0;i<ribbonPoints.length;i++){const a=ribbonPoints[Math.max(0,i-1)],b=ribbonPoints[Math.min(ribbonPoints.length-1,i+1)],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length;for(const side of [-1,1]){const x=ribbonPoints[i][0]+nx*(offset+side*width/2),z=ribbonPoints[i][2]+nz*(offset+side*width/2);positions.push(round(x),round(id==='river'?ribbonPoints[i][1]+lift:terrain(x,z)+lift),round(z));}if(i){const v=(i-1)*2;indices.push(v,v+2,v+1,v+1,v+2,v+3);}}meshes.push({id,color,positions,indices});}
ribbon('river',.95,0,.04,'#6eacaa');ribbon('sr39',.3,1.45,.08,'#cfb187');
const dam={id:'morris-dam-symbol',position:[26.4,3.0,-16.4],size:[3.5,1.9,.48],rotationY:-.84,color:'#bcc3b3'};
const model={format:'azusa-concept-mesh',version:1,title:source.title,classification:source.classification,method:source.method,coordinateSystem:source.coordinateSystem,meshes,dam,river:points,markers:[{...source.entrance,kind:'entrance'},{...source.end,kind:'dam'}],sources:source.sources,accessWarning:source.accessWarning};
writeFileSync(path.join(out,'scene.json'),JSON.stringify(model)+'\n');
const rgb=hex=>[1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255).toFixed(4)).join(' ');
const quote=s=>JSON.stringify(s);
let wrl=`#VRML V2.0 utf8\n# Generated from assets/sgv/azusa-canyon-source.json.\n# CONCEPTUAL: invented terrain and road alignment; not measured GIS or engineering data.\nWorldInfo { title ${quote(source.title)} info [ ${quote(source.classification)}, ${quote(source.method)}, ${quote(source.coordinateSystem)}, ${quote(source.accessWarning)}, ${source.sources.map(s=>quote(s.url)).join(', ')} ] }\nNavigationInfo { type [ "EXAMINE", "ANY" ] headlight TRUE }\nBackground { skyColor [ 0.88 0.90 0.83 ] }\nViewpoint { description "Whole lower-canyon concept" position 33 30 32 orientation 1 0 0 -0.5 fieldOfView 0.78 }\nViewpoint { description "Entrance concept" position 1 6 12 orientation 1 0 0 -0.3 }\nViewpoint { description "Morris Dam symbol" position 31 8 -8 orientation 1 0 0 -0.3 }\nDirectionalLight { direction -0.5 -1 -0.3 intensity 0.8 }\n`;
for(const mesh of meshes){const triples=[];for(let i=0;i<mesh.positions.length;i+=3)triples.push(mesh.positions.slice(i,i+3).join(' '));const faces=[];for(let i=0;i<mesh.indices.length;i+=3)faces.push(mesh.indices.slice(i,i+3).join(' ')+ ' -1');wrl+=`DEF ${mesh.id.replaceAll('-','_')} Shape { appearance Appearance { material Material { diffuseColor ${rgb(mesh.color)} } } geometry IndexedFaceSet { solid FALSE creaseAngle 0.6 coord Coordinate { point [\n${triples.join(',\n')}\n] } coordIndex [\n${faces.join(',\n')}\n] } }\n`;}
wrl+=`Transform { translation ${dam.position.join(' ')} rotation 0 1 0 ${dam.rotationY} children [ Shape { appearance Appearance { material Material { diffuseColor ${rgb(dam.color)} } } geometry Box { size ${dam.size.join(' ')} } } ] }\n`;
for(const marker of model.markers)wrl+=`Transform { translation ${marker.position[0]} ${marker.position[1]+1} ${marker.position[2]} children [ Billboard { axisOfRotation 0 1 0 children [ Shape { appearance Appearance { material Material { diffuseColor 0.12 0.25 0.2 } } geometry Text { string [ ${quote(marker.name)} ] fontStyle FontStyle { size 0.55 justify [ "MIDDLE" "MIDDLE" ] } } } ] } ] }\n`;
writeFileSync(path.join(out,'azusa-canyon-gateway-morris.wrl'),wrl);
console.log(`Azusa Canyon: ${vertices.length/3} authored terrain vertices; ${indices.length/3} faces; browser geometry + VRML97 written.`);
