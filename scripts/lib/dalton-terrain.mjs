// Shared deterministic terrain math; all elevations come from the retained USGS raster.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { terrainPositions, terrainIndices, elevationColor, vertexColors } from '../../apps/dalton-canyon/terrain-core.js';
export { terrainPositions, terrainIndices, elevationColor, vertexColors };

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const escapeXml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export const roundMm = n => Math.round(n * 1000) / 1000;
const finite = x => typeof x === 'number' && Number.isFinite(x);

// WGS84 transverse Mercator series for UTM zone 11 north, not Web Mercator.
// Independently checked against rasterio/PROJ references in tests/dalton-terrain.test.mjs.
export function wgs84ToUtm11(lon, lat) {
  if (!finite(lon) || !finite(lat) || lon < -118.1 || lon > -117.4 || lat < 34 || lat > 34.5) throw new Error('Coordinate outside the bounded Dalton region');
  const rad = Math.PI / 180, a = 6378137, e2 = 0.0066943799901413165, ep2 = e2/(1-e2), k = .9996;
  const phi = lat*rad, lambda = (lon+117)*rad, sin = Math.sin(phi), cos = Math.cos(phi), tan = Math.tan(phi);
  const n = a/Math.sqrt(1-e2*sin*sin), t = tan*tan, c = ep2*cos*cos, A = cos*lambda;
  const m = a*((1-e2/4-3*e2**2/64-5*e2**3/256)*phi
    -(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*phi)
    +(15*e2**2/256+45*e2**3/1024)*Math.sin(4*phi)-(35*e2**3/3072)*Math.sin(6*phi));
  return [500000+k*n*(A+(1-t+c)*A**3/6+(5-18*t+t*t+72*c-58*ep2)*A**5/120),
    k*(m+n*tan*(A*A/2+(5-t+9*c+4*c*c)*A**4/24+(61-58*t+t*t+600*c-330*ep2)*A**6/720))];
}

export function readEvidence(directory) {
  const manifest = JSON.parse(readFileSync(path.join(directory, 'acquisition-manifest.json'), 'utf8'));
  for (const [name, entry] of Object.entries(manifest)) {
    if (path.basename(name) !== name || entry.bytes > 16*1024*1024) throw new Error('Unsafe acquisition manifest');
    const bytes = readFileSync(path.join(directory, name));
    if (bytes.length !== entry.bytes || sha256(bytes) !== entry.sha256) throw new Error('Source evidence hash mismatch: '+name);
  }
  for (const name of ['usgs-3dep.tif','dem-grid.f32','dem-provenance.json','usgs-source-catalog.json','city-trails-response.json']) if (!manifest[name]) throw new Error('Missing required DEM evidence: '+name);
  const provenance = JSON.parse(readFileSync(path.join(directory,'dem-provenance.json'),'utf8'));
  return {manifest, provenance, bytes:readFileSync(path.join(directory,'dem-grid.f32')),
    city:JSON.parse(readFileSync(path.join(directory,'city-trails-response.json'),'utf8'))};
}

export function createGrid(p, bytes) {
  if (p.schemaVersion !== 1 || p.referenceDate !== '2026-11-17' || p.returned.crs !== 'EPSG:32611'
      || p.mesh.verticalExaggeration !== 1 || p.mesh.sha256 !== sha256(bytes)) throw new Error('Invalid DEM provenance or sample digest');
  const {width,height,affine,bounds} = p.returned;
  if (width < 2 || height < 2 || width > 1200 || height > 1200 || affine.length !== 6 || affine.some(v=>!finite(v))
      || affine[0] !== 30 || affine[1] !== 0 || affine[3] !== 0 || affine[4] !== -30) throw new Error('Unsupported raster transform');
  const rows=p.mesh.rasterRows, columns=p.mesh.rasterColumns;
  for (const [indices,length] of [[rows,height],[columns,width]]) {
    if (indices.length < 2 || indices.length > 301 || indices[0] !== 0 || indices.at(-1) !== length-1
        || indices.some((v,i)=>!Number.isInteger(v) || (i>0 && v<=indices[i-1]))) throw new Error('Invalid decimation indices');
  }
  if (bytes.length !== rows.length*columns.length*4) throw new Error('Truncated DEM sample grid');
  const heights=Array.from({length:bytes.length/4},(_,i)=>bytes.readFloatLE(i*4));
  if (heights.some(v=>!finite(v) || v<0 || v>3500)) throw new Error('NoData/nonfinite/out-of-range elevation; no generated fallback');
  const origin=[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2];
  const x=columns.map(c=>affine[2]+(c+.5)*30-origin[0]), z=rows.map(r=>origin[1]-(affine[5]-(r+.5)*30));
  return {x,z,heights,origin,width:x.length,height:z.length,source:p};
}

function bracket(values, value) {
  if (!finite(value) || value < values[0]-.01 || value > values.at(-1)+.01) return null;
  let lo=0,hi=values.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(values[mid]<=value)lo=mid;else hi=mid;}
  return [Math.min(lo,values.length-2), Math.max(0,Math.min(1,(value-values[lo])/(values[hi]-values[lo])))];
}
export function surfaceHeight(grid,x,z) {
  const bx=bracket(grid.x,x),bz=bracket(grid.z,z);if(!bx||!bz)return null;
  const [c,u]=bx,[r,v]=bz,a=r*grid.width+c,h=grid.heights;
  return u+v<=1 ? h[a]*(1-u-v)+h[a+1]*u+h[a+grid.width]*v
    : h[a+grid.width+1]*(u+v-1)+h[a+1]*(1-v)+h[a+grid.width]*(1-u);
}
// Split at every crossed mesh edge (including each cell diagonal), then sample.
// Thus a line cannot cut underneath a folded display triangle between samples.
export function drapeSegment(grid,a,b,lift=12) {
  const dx=b[0]-a[0],dz=b[1]-a[1],steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/40));
  if(steps>1000)throw new Error('Unbounded city segment');
  const cuts=Array.from({length:steps+1},(_,i)=>i/steps);
  for(const [values,start,delta] of [[grid.x,a[0],dx],[grid.z,a[1],dz]])if(delta!==0){
    for(const value of values){const t=(value-start)/delta;if(t>0&&t<1)cuts.push(t);}
  }
  const unique=values=>[...values].sort((a,b)=>a-b).filter((v,i,all)=>i===0||v-all[i-1]>1e-10);
  const boundaries=unique(cuts);
  for(let i=0;i<boundaries.length-1;i++){
    const lo=boundaries[i],hi=boundaries[i+1],mid=(lo+hi)/2;
    const bx=bracket(grid.x,a[0]+dx*mid),bz=bracket(grid.z,a[1]+dz*mid);
    if(!bx||!bz)throw new Error('City trail extends outside retained mesh; no invented clipping or extension');
    const c=bx[0],r=bz[0];
    const diagonal=t=>(a[0]+dx*t-grid.x[c])/(grid.x[c+1]-grid.x[c])+(a[1]+dz*t-grid.z[r])/(grid.z[r+1]-grid.z[r])-1;
    const left=diagonal(lo),right=diagonal(hi);
    if(left*right<0)cuts.push(lo+(hi-lo)*(-left)/(right-left));
  }
  return unique(cuts).map(t=>{
    const x=a[0]+dx*t,z=a[1]+dz*t,y=surfaceHeight(grid,x,z);
    if(y===null)throw new Error('City path outside retained DEM');
    return [x,y+lift,z].map(roundMm);
  });
}
export function worldPoint(grid,lon,lat,lift=0) {
  const [e,n]=wgs84ToUtm11(lon,lat),x=e-grid.origin[0],z=grid.origin[1]-n,y=surfaceHeight(grid,x,z);
  if(y===null)throw new Error('Place point outside retained DEM mesh');
  return [x,y+lift,z].map(roundMm);
}

export const TRAIL_ALIASES = Object.freeze({
  'colby dalton trail':'Colby-Dalton Trail','colby trail':'Colby Trail','poop out trail':'Poop-Out Trail',
  'mystic canyon trail':'Mystic Canyon Trail','big dalton trail':'Big Dalton Trail','coulter trail':'Coulter Pine Trail',
  'keiser trail':'Keiser Trail','pavil trail':'Pavil Canyon Trail','lower monroe trail':'Lower Monroe Truck Trail',
  'wren meacham trail':'Wren-Meacham Trail','glendora mountain road trail':'Glendora Mtn. Rd Trail',
  'palm drive':'Palm Drive Trail','dunn canyon trail':'Dunn Canyon Trail',
});
const normalize = s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function buildTrails(grid, city, register) {
  if(city.exceededTransferLimit || city.spatialReference?.wkid!==4326 || !Array.isArray(city.features) || city.features.length>2000) throw new Error('Incomplete or wrong-CRS city linework');
  return city.features.map(feature=>{
    const a=feature.attributes, display=TRAIL_ALIASES[normalize(a.TRAIL)];
    if(!display)throw new Error('Unreviewed official trail name: '+a.TRAIL);
    const sign=register.find(t=>t.name===display);if(!sign)throw new Error('Missing separately cited sign entry');
    const paths=feature.geometry.paths.map(coords=>{
      if(!Array.isArray(coords)||coords.length<2)throw new Error('Invalid official trail path');
      const projected=coords.map(([lon,lat])=>{const[e,n]=wgs84ToUtm11(lon,lat);return[e-grid.origin[0],grid.origin[1]-n];});
      const points=[];
      for(let i=0;i<projected.length-1;i++){
        const segment=drapeSegment(grid,projected[i],projected[i+1]);
        points.push(...(i===projected.length-2?segment:segment.slice(0,-1)));
        if(points.length>50000)throw new Error('Unbounded draped path');
      }
      return points;
    });
    return {id:'city-'+a.OBJECTID,name:display,sourceName:a.TRAIL,sourceObjectId:a.OBJECTID,
      gisDistanceText:a.DISTANCE,signMiles:sign.miles,use:sign.use,difficultyOnSign:sign.difficulty,
      source:'GIS',useSource:'SIGN',color:sign.use==='hiking only'?'#f2d38c':'#a54f36',
      drapeNote:'Official XY linework; interpolated on display triangles and symbolically lifted 12m for legibility. Not measured trail elevation/width.',paths};
  });
}

function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return(crc^0xffffffff)>>>0;}
function pngChunk(type,data){const t=Buffer.from(type),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([size,t,data,crc]);}
export function reliefPng(grid,width=720,height=Math.round(width*(grid.z.at(-1)-grid.z[0])/(grid.x.at(-1)-grid.x[0]))) {
  const spanX=grid.x.at(-1)-grid.x[0],spanZ=grid.z.at(-1)-grid.z[0],raw=Buffer.alloc(height*(width*3+1));
  const sample=(x,z)=>surfaceHeight(grid,Math.max(grid.x[0],Math.min(grid.x.at(-1),x)),Math.max(grid.z[0],Math.min(grid.z.at(-1),z)));
  for(let r=0;r<height;r++)for(let c=0;c<width;c++){
    const x=grid.x[0]+(c+.5)*spanX/width,z=grid.z[0]+(r+.5)*spanZ/height,h=sample(x,z);
    const dx=(sample(x+60,z)-sample(x-60,z))/120,dz=(sample(x,z+60)-sample(x,z-60))/120;
    const norm=Math.hypot(dx,1,dz),light=Math.max(.35,Math.min(1.15,.62+.58*((.52*dx+.7+.5*dz)/norm)));
    const color=elevationColor(h),offset=r*(width*3+1)+1+c*3;
    // Cosmetic RGB quantization only (max 2/255 error) bounds offline PNG size;
    // no elevation value, terrain coordinate or source evidence is quantized.
    color.forEach((v,i)=>raw[offset+i]=Math.max(0,Math.min(255,Math.round(v*255*light/4)*4)));
  }
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',ihdr),pngChunk('IDAT',deflateSync(raw,{level:9})),pngChunk('IEND',Buffer.alloc(0))]);
}

export function reliefSvg(grid,trails,entries,png) {
  const width=1100,box={x:56,y:96,w:988};
  // Same projected meters-per-pixel on both axes; never stretch the UTM map.
  box.h=box.w*(grid.z.at(-1)-grid.z[0])/(grid.x.at(-1)-grid.x[0]);
  const bottom=box.y+box.h,height=Math.ceil(bottom+134);
  const px=x=>box.x+(x-grid.x[0])/(grid.x.at(-1)-grid.x[0])*box.w;
  const py=z=>box.y+(z-grid.z[0])/(grid.z.at(-1)-grid.z[0])*box.h;
  const lines=trails.map(t=>`<g fill="none" stroke="${t.color}" stroke-width="2.2"><title>${escapeXml(t.name+' · '+t.use+' on city sign')}</title>${t.paths.map(p=>`<path d="${p.map((v,i)=>(i?'L':'M')+px(v[0]).toFixed(2)+','+py(v[2]).toFixed(2)).join(' ')}"/>`).join('')}</g>`).join('');
  const points=entries.filter(e=>e.worldPosition).map(e=>{const[x,,z]=e.worldPosition;return`<g><circle cx="${px(x).toFixed(2)}" cy="${py(z).toFixed(2)}" r="5" fill="#f9f1d9" stroke="#2f4b3c" stroke-width="2"/><text x="${(px(x)+9).toFixed(2)}" y="${(py(z)-7).toFixed(2)}" font-size="12" fill="#173b2e" paint-order="stroke" stroke="#f4f0df" stroke-width="3">${escapeXml(e.id==='tanbark'?'Tanbark · coarse published point':e.title)}</text></g>`;}).join('');
  const scale=box.w*5000/(grid.x.at(-1)-grid.x[0]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc"><title id="title">Big Dalton to Mount Baldy · USGS-derived terrain map</title><desc id="desc">North-up UTM grid, real 3DEP raster sampled for shaded elevation tint. Thirteen official City GIS trail features, five approximate/source-qualified place points. No private homes, guessed facilities, tunnel entrances or public route through SDEF.</desc><rect width="1100" height="${height}" fill="#f3efdf"/><g font-family="Arial,sans-serif"><text x="56" y="39" font-size="11" letter-spacing="3" fill="#66715d">TERRAIN CABINET / SAN GABRIEL MOUNTAINS</text><text x="56" y="73" font-family="Georgia,serif" font-size="29" fill="#284535">Big Dalton Canyon → Mount Baldy</text><image x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" preserveAspectRatio="none" href="data:image/png;base64,${png.toString('base64')}"/>${lines}${points}<text x="860" y="168" font-size="14" fill="#f4f0df">MOUNT BALDY REGION</text><text x="380" y="470" font-size="13" fill="#f4f0df">SDEF · RESEARCH ACCESS RESTRICTED</text><path d="M1000 150V112m-8 12 8-12 8 12" fill="none" stroke="#f4f0df" stroke-width="2"/><text x="955" y="169" font-size="11" fill="#f4f0df">UTM GRID N</text><path d="M70 ${bottom-30}v8h${scale.toFixed(2)}v-8" fill="none" stroke="#f3efdf" stroke-width="3"/><text x="70" y="${bottom-39}" font-size="12" fill="#f3efdf">5 km · projected scale</text><text x="56" y="${bottom+32}" font-size="13" fill="#284535">USGS 3DEP · 30m service export · typical 120m display sampling · vertical scale 1×</text><text x="56" y="${bottom+56}" font-size="12" fill="#586c59">Official City trail XY, approximate terrain draping. Elevation tint is not aerial imagery or vegetation cover.</text><text x="56" y="${bottom+80}" font-size="12" fill="#586c59">SDEF is not a public through-route. Place markers are not buildings, basin boundaries or surveyed positions.</text><text x="56" y="${bottom+104}" font-size="11" fill="#586c59">Not for navigation. Map references, native-datum caveats and exact file hashes are in the accompanying provenance.</text></g></svg>\n`;
}

export function vrmlWorld(grid,trails,entries) {
  const positions=terrainPositions(grid),indices=terrainIndices(grid),colors=vertexColors(grid),fmt=n=>String(n); // Preserve exact Float32 height values, not rounded terrain.
  const triples=values=>Array.from({length:values.length/3},(_,i)=>values.slice(i*3,i*3+3).map(fmt).join(' ')).join(',\n');
  // Only aesthetic color components are quantized to keep the standalone file small. Heights remain exact.
  const faces=Array.from({length:indices.length/3},(_,i)=>indices.slice(i*3,i*3+3).join(' ')+ ' -1').join(',\n');
  const trailShapes=trails.flatMap(t=>t.paths.map(p=>`# GIS feature ${t.sourceObjectId}: ${t.name} (12m symbolic display lift)\nShape { appearance Appearance { material Material { emissiveColor ${t.use==='hiking only'?'0.95 0.83 0.55':'0.65 0.31 0.21'} } } geometry IndexedLineSet { coord Coordinate { point [${p.map(v=>v.map(fmt).join(' ')).join(',')}] } coordIndex [${p.map((_,i)=>i).join(' ')} -1] } }`)).join('\n');
  const markers=entries.filter(e=>e.worldPosition).map(e=>`# Approximate/source-qualified place point only: ${e.id}\nTransform { translation ${e.worldPosition.map(fmt).join(' ')} children [ Transform { translation 0 38 0 children [ Shape { appearance Appearance { material Material { diffuseColor 0.9 0.68 0.3 } } geometry Sphere { radius 32 } } ] } ] }`).join('\n');
  return `#VRML V2.0 utf8\nWorldInfo { title "Big Dalton Canyon to Mount Baldy - USGS terrain" info ["Actual USGS 3DEP raster SHA256 ${grid.source.receipts['usgs-3dep.tif'].sha256}","EPSG:32611 local origin E ${grid.origin[0]}, N ${grid.origin[1]}; x east, y up, z south; one unit = one meter; vertical exaggeration 1", "30m service export; exact decimation at typical 120m spacing, last interval may differ. Not native-source resolution or accuracy.","City of Glendora GIS trail XY. Trail elevation/12m lift and point symbols are display approximations, not structures.","SDEF is closed to public recreation. No invented through-route, private homes, guessed huts or tunnel entrances."] }\nNavigationInfo { type ["EXAMINE","ANY"] headlight TRUE speed 250 }\nBackground { skyColor [0.86 0.88 0.81] }\nViewpoint { description "Overview" position 0 18500 24500 orientation 1 0 0 -0.625 fieldOfView 0.75 }\nDirectionalLight { direction -0.5 -1 -0.4 intensity 0.8 }\nDEF USGS_DEM Shape { appearance Appearance { material Material { diffuseColor 1 1 1 } } geometry IndexedFaceSet { solid FALSE colorPerVertex TRUE creaseAngle 1.1 coord Coordinate { point [\n${triples(positions)}\n] } coordIndex [\n${faces}\n] color Color { color [\n${triples(colors.map(n=>Math.round(n*1000)/1000))}\n] } } }\n${trailShapes}\n${markers}\n`;
}
