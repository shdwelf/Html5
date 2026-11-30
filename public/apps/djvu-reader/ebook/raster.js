// SPDX-License-Identifier: GPL-2.0-only
const LIMITS={fileBytes:16*1024*1024,pixels:6_000_000};
export function imageDimensions(buffer) {
  const b=new Uint8Array(buffer),v=new DataView(buffer);
  const str=(a,n)=>String.fromCharCode(...b.subarray(a,a+n));
  let width,height,type;
  if(b.length>=24&&b[0]===137&&str(1,3)==='PNG'&&str(12,4)==='IHDR') {width=v.getUint32(16);height=v.getUint32(20);type='image/png';}
  else if(b.length>=4&&b[0]===255&&b[1]===216){
    type='image/jpeg';let at=2;
    while(at+4<=b.length){
      if(b[at++]!==255)throw new Error('Malformed JPEG marker.');
      while(at<b.length&&b[at]===255)at++;
      const marker=b[at++];if(marker===217||marker===218)break;
      if(marker===1||(marker>=208&&marker<=215))continue;
      if(at+2>b.length)break;
      const size=v.getUint16(at);if(size<2||at+size>b.length)throw new Error('Truncated JPEG segment.');
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){
        if(size<8)throw new Error('Truncated JPEG frame.');height=v.getUint16(at+3);width=v.getUint16(at+5);break;
      }at+=size;
    }
  } else if(b.length>=30&&str(0,4)==='RIFF'&&str(8,4)==='WEBP') {
    type='image/webp';const kind=str(12,4);
    if(kind==='VP8X'){width=1+b[24]+(b[25]<<8)+(b[26]<<16);height=1+b[27]+(b[28]<<8)+(b[29]<<16);}
    else if(kind==='VP8L'&&b[20]===47){width=1+(b[21]|((b[22]&63)<<8));height=1+((b[22]>>6)|(b[23]<<2)|((b[24]&15)<<10));}
    else if(kind==='VP8 '&&b[23]===157&&b[24]===1&&b[25]===42){width=v.getUint16(26,true)&16383;height=v.getUint16(28,true)&16383;}
  }
  if(!width||!height||!type)throw new Error('Import a real PNG, JPEG, WebP or self-contained DjVu. Active SVG and unknown file types are not accepted.');
  if(width*height>LIMITS.pixels||width>20000||height>20000)throw new Error('Image exceeds the 6 megapixel limit. Resize it before importing.');
  return {width,height,type};
}
export async function importRaster(file) {
  if(file.size>LIMITS.fileBytes)throw new Error('Image exceeds the 16 MiB limit.');
  const buffer=await file.arrayBuffer(),info=imageDimensions(buffer);
  const source=new Blob([buffer],{type:info.type}),url=URL.createObjectURL(source);
  try {
    const image=new Image();image.src=url;await image.decode();
    if(!image.naturalWidth||image.naturalWidth*image.naturalHeight>LIMITS.pixels)throw new Error('Decoded image exceeds the pixel limit.');
    const scale=Math.min(1,2400/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement('canvas');canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    // Flatten orientation, metadata and active content into an owned local PNG.
    return {data:canvas.toDataURL('image/png'),width:canvas.width,height:canvas.height,original:info};
  } finally {URL.revokeObjectURL(url);}
}
