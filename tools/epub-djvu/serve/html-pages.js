// Rendered-HTML EPUB pages: lay out each spine XHTML by walking its body in document order,
// wrapping text and placing inline images at natural size onto 900x1350 page canvases.
// Reassembles EPUBs whose content is fragmented into many tiny inline images.
import { unpackBook, relativeBookPath } from '/.cache/ebook-batch/serve/core.js';
const nodes=(doc,name)=>[...doc.getElementsByTagNameNS('*',name)];
const xml=text=>new DOMParser().parseFromString(text,'application/xml');
const PW=900,PH=1350,MARG=70,CW=PW-2*MARG;
function pageCanvas(){const c=document.createElement('canvas');c.width=PW;c.height=PH;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#ffffff';x.fillRect(0,0,PW,PH);x.fillStyle='#000';x.font='21px Georgia, serif';return c;}

export async function readEpubAsHtmlPages(bytes, name, opts={}){
  const onPage = typeof opts.onPage==='function' ? opts.onPage : null;
  const files=unpackBook(bytes);
  const container=xml(new TextDecoder().decode(files['META-INF/container.xml']??new Uint8Array()));
  const root=nodes(container,'rootfile').find(x=>x.getAttribute('media-type')==='application/oebps-package+xml')?.getAttribute('full-path');
  if(!root||!files[root])throw new Error('EPUB package document is missing.');
  const opf=xml(new TextDecoder().decode(files[root]));
  const manifest=new Map();for(const it of nodes(opf,'item'))manifest.set(it.getAttribute('id'),it);
  const dec=new TextDecoder();
  // In streaming mode (onPage given) each finished page is handed off and dropped,
  // so the tab never accumulates thousands of 4.8MB RGBA buffers.
  const pages=[];let ink=false;let lineH=30;let streamed=0;let lastInk=false;
  let cur=pageCanvas(),ctx=cur.getContext('2d'),y=118,x=MARG;
  const snap=()=>ctx.getImageData(0,0,PW,PH).data;
  const flush=async()=>{const rgba=snap();if(onPage){await onPage({rgba,ink,idx:streamed++});}else{pages.push({rgba,ink});}cur.width=cur.height=1;cur=pageCanvas();ctx=cur.getContext('2d');ctx.font='21px Georgia, serif';y=MARG;x=MARG;ink=false;lineH=30;};
  const newline=async()=>{x=MARG;y+=lineH;lineH=30;if(y>PH-60)await flush();};
  const need=async h=>{if(y+h>PH-60)await flush();};
  const imgCache=new Map();
  const resolve=(base,href)=>{
    let nm=null;try{nm=relativeBookPath(base,href);}catch{return null;}
    if(nm&&files[nm])return nm;
    // '#'/'?' can be literal filename characters (unencoded); retry percent-encoded
    if(/[#?]/.test(href||'')){try{const nm2=relativeBookPath(base,href.replace(/#/g,'%23').replace(/\?/g,'%3F'));if(files[nm2])return nm2;}catch{}}
    return nm;};
  const loadImg=async(abs)=>{if(imgCache.has(abs))return imgCache.get(abs);const d=files[abs];if(!d){imgCache.set(abs,null);return null;}
    const mime=abs.toLowerCase().endsWith('.png')?'image/png':abs.toLowerCase().endsWith('.gif')?'image/gif':/\.jpe?g$/.test(abs.toLowerCase())?'image/jpeg':'image/webp';
    const url=URL.createObjectURL(new Blob([d],{type:mime}));const im=new Image();
    const done=await new Promise(res=>{im.onload=()=>res(true);im.onerror=()=>res(false);im.src=url;});
    const ok=done&&im.naturalWidth>0;const val=ok?im:null;if(!ok)URL.revokeObjectURL(url);imgCache.set(abs,val);return val;};

  const renderInline=async(text)=>{
    // word-wrap a text run (advances x within the current line)
    const words=String(text).replace(/\s+/g,' ').split(' ');
    ctx.font='21px Georgia, serif';
    for(const w of words){
      if(!w)continue;
      const ww=ctx.measureText(w+' ').width;
      if(x+ww>MARG+CW){await newline();}
      ctx.fillText(w,x,y);x+=ww;ink=true;
    }
  };

  const walk=async(node,base)=>{
    if(node.nodeType===3){await renderInline(node.nodeValue.replace(/\s+/g,' '));return;}
    if(node.nodeType!==1)return;
    const tag=node.localName?.toLowerCase();
    if(['script','style','head','title','meta','link'].includes(tag))return;
    if(['p','div','section','article','h1','h2','h3','h4','li','tr','title'].includes(tag)&&y>MARG+5){if(x>MARG)await newline();y+=6;}
    if(tag==='br'){await newline();return;}
    if(tag==='img'||tag==='image'){
      const src=node.getAttribute('src')||node.getAttribute('xlink:href')||node.getAttribute('href');
      if(src){const abs=resolve(base,src);const im=abs?await loadImg(abs):null;
        if(im){let w=im.naturalWidth,h=im.naturalHeight;
          if(w>CW){const s=CW/w;w=Math.round(w*s);h=Math.round(h*s);}
          if(x+w>MARG+CW)await newline();  // wrap to next line
          await need(h+8);                       // page break if needed
          ctx.drawImage(im,x,y,w,h);x+=w;ink=true;lineH=Math.max(lineH,h+8);  // inline: place side-by-side; next line clears the tallest image
        }}
      return;
    }
    for(const ch of node.childNodes)await walk(ch,base);
    if(['p','div','section','article','li','tr','h1','h2','h3','h4'].includes(tag)&&x>MARG){await newline();}
  };

  for(const ref of nodes(opf,'itemref')){
    const it=manifest.get(ref.getAttribute('idref'));if(!it)continue;
    const nm=resolve(root,it.getAttribute('href'));if(!nm||!files[nm])continue;
    const raw=dec.decode(files[nm]);
    // New page between text-starting documents (chapters); image-leading documents
    // (fragmented strip books) keep flowing so strips merge across spine items.
    const rawH=raw.replace(/<head[\s\S]*?<\/head>/iu,''); // ignore head/title text
    const firstImg=rawH.search(/<(img|image)[\s>]/iu);
    const firstText=(()=>{const m=/>([^<]*\S[^<]*)</u.exec(rawH);return m?m.index:-1;})();
    if(ink&&(firstImg===-1||(firstText!==-1&&firstText<firstImg)))await flush();
    let doc=xml(raw);
    if(doc.getElementsByTagName('parsererror').length||!/\.x?html?$/iu.test(nm)&&!nodes(doc,'body').length)
      doc=new DOMParser().parseFromString(raw,'text/html');
    const body=nodes(doc,'body')[0]||doc.documentElement;
    await walk(body,nm);
  }
  const lastRgba=snap();
  if(onPage){await onPage({rgba:lastRgba,ink,idx:streamed++});lastInk=ink;}else{pages.push({rgba:lastRgba,ink});}
  cur.width=cur.height=1; // push last
  if(onPage){
    if(streamed<1)throw new Error('No rendered HTML pages produced.');
    return {kind:'streamed',title:String(name).slice(0,200),count:streamed,warning:'Rendered-HTML EPUB: pages streamed one at a time.'};
  }
  if(!pages.length)throw new Error('No rendered HTML pages produced.');
  while(pages.length>1&&!pages[pages.length-1].ink)pages.pop(); // drop trailing blank pages
  return {kind:'canvases',title:String(name).slice(0,200),canvases:pages,warning:'Rendered-HTML EPUB: text+inline images reassembled into pages (raw RGBA pages).'};
}
