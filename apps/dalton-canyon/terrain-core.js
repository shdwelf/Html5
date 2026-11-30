// Browser-safe deterministic geometry. Units: meters; vertical exaggeration: exactly one.
export function terrainPositions(grid){const p=[];for(let r=0;r<grid.height;r++)for(let c=0;c<grid.width;c++)p.push(grid.x[c],grid.heights[r*grid.width+c],grid.z[r]);return p;}
export function terrainIndices(grid){const p=[];for(let r=0;r<grid.height-1;r++)for(let c=0;c<grid.width-1;c++){const a=r*grid.width+c,b=a+1,d=a+grid.width+1,e=a+grid.width;p.push(a,e,b,b,e,d);}return p;}
const stops=[[0,[83,108,82]],[600,[111,130,95]],[1200,[153,155,112]],[1800,[180,168,132]],[2400,[200,190,164]],[3100,[225,220,204]]];
export function elevationColor(h){let i=0;while(i<stops.length-2&&h>stops[i+1][0])i++;const[a,ca]=stops[i],[b,cb]=stops[i+1],t=Math.max(0,Math.min(1,(h-a)/(b-a)));return ca.map((v,j)=>(v+(cb[j]-v)*t)/255);}
export function vertexColors(grid){return grid.heights.flatMap(elevationColor);}
export function decodeGrid(meta,buffer){
  if(meta.width<2||meta.height<2||meta.width>301||meta.height>301||meta.vertices!==meta.width*meta.height||buffer.byteLength!==meta.width*meta.height*4||meta.bytes!==buffer.byteLength)throw new Error('Invalid or incomplete DEM dimensions');
  if(meta.x.length!==meta.width||meta.z.length!==meta.height)throw new Error('Missing pixel-center coordinates');
  for(const a of [meta.x,meta.z])if(a.some((v,i)=>!Number.isFinite(v)||(i&&v<=a[i-1])))throw new Error('Invalid pixel-center sequence');
  const view=new DataView(buffer),heights=Array.from({length:buffer.byteLength/4},(_,i)=>view.getFloat32(i*4,true));
  if(heights.some(v=>!Number.isFinite(v)||v<0||v>3500))throw new Error('NoData/nonfinite elevation; no generated fallback');
  return {...meta,heights};
}
