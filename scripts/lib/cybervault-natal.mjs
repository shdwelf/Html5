/** Guarded repairs to the uploaded natal-chart component, not a replacement ephemeris. */
export function repairNatalComponent(body, replaceOnce) {
  body = replaceOnce(body, '_=x.useRef(null);', `_=x.useRef(null);const[__size,__setSize]=x.useState(400),[__status,__setStatus]=x.useState("");x.useEffect(()=>{const node=_.current?.parentElement;if(!node)return;const resize=()=>__setSize(Math.max(32,Math.min(440,Math.floor(node.getBoundingClientRect().width))));resize();const observer=new ResizeObserver(resize);observer.observe(node);return()=>observer.disconnect()},[p]);const __snapshot=()=>({schema:"cybervault-illustrative-chart/1",birthDate:r,name:N,place:y,sunSign:u?.name??null,placements:q.map(value=>({planet:value.planet,sign:value.sign.name,degree:value.degree,house:value.house})),warning:"Entertainment only. These planet positions and houses come from the imported date-seeded PRNG, NOT an astronomical ephemeris. No birth time or coordinates are used."});const __save=async mode=>{try{__setStatus(await __natalExport(mode,_.current,__snapshot()))}catch(error){__setStatus("Save failed: "+error.message)}};`);
  body = replaceOnce(body, 'x.useEffect(()=>{if(!r)return;', 'x.useEffect(()=>{if(!r){h(null);return;}');
  body = replaceOnce(body, 'onChange:v=>k(v.target.value)', 'onChange:v=>{f("");A("");I("");k(v.target.value)}');
  body = replaceOnce(body, 'new Date(r)', 'new Date(r+"T12:00:00")');
  body = replaceOnce(body, 'Math.min(v.parentElement?.clientWidth||400,v.parentElement?.clientHeight||400)', '__size');
  body = replaceOnce(body, '[p,q,u]),n.jsxs("div",{className:"flex h-full bg-slate-950 text-slate-100 font-sans overflow-hidden"', '[p,q,u,__size]),n.jsxs("div",{"data-natal-chart":true,className:"cybervault-natal bg-slate-950 text-slate-100 font-sans"');
  body = replaceOnce(body, 'className:"flex-1 flex flex-col items-center justify-center p-4 min-w-0"', 'className:"cybervault-natal-main"');
  body = replaceOnce(body, 'type:"date",value:r', '"aria-label":"Birth date",type:"date",value:r');
  body = replaceOnce(body, 'className:"relative",style:{width:"min(100%, 440px)",height:"min(100%, 440px)"}', 'className:"cybervault-natal-wheel",style:{width:"min(100%, 440px)",aspectRatio:"1"}');
  body = replaceOnce(body, 'className:"w-72 bg-slate-900/70 border-l border-slate-800 overflow-y-auto p-4 shrink-0 text-xs space-y-4"', 'className:"cybervault-natal-details bg-slate-900/70 text-xs space-y-4"');
  body = replaceOnce(body, 'p&&N&&n.jsxs(', `n.jsx("p",{className:"cybervault-natal-note",children:"Illustrative chart only: the imported planet positions/houses are date-seeded random values, not an ephemeris. Birth time and coordinates are not calculated."}),p&&n.jsxs("div",{className:"cybervault-natal-actions",children:[n.jsx("button",{type:"button",onClick:()=>__save("png"),children:"Download chart PNG"}),n.jsx("button",{type:"button",onClick:()=>__save("json"),children:"Download chart JSON"}),n.jsx("button",{type:"button",onClick:()=>__save("inbox"),children:"Send chart to Files inbox"})]}),n.jsx("p",{role:"status","data-natal-status":true,className:"cybervault-natal-note",children:__status}),p&&N&&n.jsxs(`);
  return body;
}
export const NATAL_STYLES = `
.cybervault-natal{display:flex;flex-wrap:wrap;align-content:flex-start;align-items:stretch;gap:0;width:100%;height:100%;min-width:0;overflow:auto}
.cybervault-natal-main{flex:1 1 350px;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:16px;gap:8px}
.cybervault-natal-wheel{flex:none;max-width:100%;margin-inline:auto;min-width:0}
.cybervault-natal-wheel canvas{display:block;width:100%;height:100%;aspect-ratio:1}
.cybervault-natal-details{flex:1 1 240px;min-width:0;max-width:100%;padding:16px;border:1px solid #273549}
.cybervault-natal-note{font:11px/1.5 system-ui;color:#abb9ce;max-width:440px;overflow-wrap:anywhere}
.cybervault-natal-actions{display:flex;flex-wrap:wrap;gap:8px;max-width:440px}
.cybervault-natal-actions button{background:#193c4b;border:1px solid #368092;padding:7px 10px;border-radius:6px;font:12px/1.4 system-ui}
.cybervault-natal input,.cybervault-natal select{max-width:100%;min-width:0}
`;
// Session-only queue, no postMessage listener, background transfer or shared-origin
// IndexedDB shortcut. The Files tab independently validates/preflights each import.
export const NATAL_HELPERS = `
const __natalInbox=new Map();
function __natalNotify(){for(const frame of document.querySelectorAll("iframe")){try{if(frame.contentWindow.location.origin===location.origin)frame.contentWindow.dispatchEvent(new Event("cybervault-inbox-change"))}catch{}}}
Object.defineProperty(window,"__cybervaultInbox",{value:Object.freeze({list:()=>structuredClone([...__natalInbox.values()]),remove:id=>{__natalInbox.delete(id);__natalNotify()}})});
async function __natalExport(mode,canvas,snapshot){
 if(!canvas||!canvas.width||canvas.width!==canvas.height)throw new Error("Generate a square chart first.");
 const json=JSON.stringify(snapshot,null,2)+"\\n",name="natal-"+snapshot.birthDate;
 const download=(blob,filename)=>{const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)};
 if(mode==="json"){download(new Blob([json],{type:"application/json"}),name+".json");return "JSON download requested. Birth date/name/place are plaintext; verify the saved file."}
 const png=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("PNG encoder unavailable")),"image/png"));
 if(mode==="png"){download(png,name+".png");return "PNG download requested. Verify the saved file."}
 if(mode!=="inbox")throw new Error("Unknown save action.");
 if(png.size>1048576)throw new Error("Chart PNG exceeds the 1 MiB Files limit.");
 const data=new Uint8Array(await png.arrayBuffer());let binary="";for(let at=0;at<data.length;at+=16384)binary+=String.fromCharCode(...data.subarray(at,at+16384));
 const id=crypto.randomUUID(),root="/vault/natal/"+name+"-"+id,mtime=Date.now();
 const image={format:"haiku-vfs",version:1,entries:[{path:root+".json",type:"file",mime:"application/json",encoding:"utf8",data:json,mtime},{path:root+".png",type:"file",mime:"image/png",encoding:"base64",data:btoa(binary),mtime}]};
 if(__natalInbox.size>=8||png.size>1048576||[...__natalInbox.values()].reduce((n,v)=>n+v.bytes,0)+png.size+json.length>3145728)throw new Error("Desktop inbox is full (8 items / 3 MiB). Import or discard entries in Files first.");
 __natalInbox.set(id,{id,label:name,bytes:png.size+json.length,image});__natalNotify();
 return "Queued PNG + JSON in the session-only desktop inbox. Open Haiku Workbench → Files → Import beside this chart. Only importing writes plaintext local storage; reloading discards the inbox.";
}
`;
export const FILES_INBOX_HELPER = `
function __ReviewedDesktopInbox({onImport}){
 const[items,setItems]=Q.useState([]),[status,setStatus]=Q.useState(""),[busy,setBusy]=Q.useState(false);
 let bridge=null;try{if(window.parent!==window&&window.parent.location.origin===location.origin)bridge=window.parent.__cybervaultInbox}catch{}
 Q.useEffect(()=>{const update=()=>{try{setItems(bridge?.list()??[])}catch{setItems([])}};update();window.addEventListener("cybervault-inbox-change",update);return()=>window.removeEventListener("cybervault-inbox-change",update)},[bridge]);
 if(!bridge)return null;
 return h.jsxs("section",{id:"desktop-files-inbox",className:"z-inset p-3 mb-4",children:[h.jsx("h3",{children:"Desktop inbox · "+items.length+" pending chart(s)"}),h.jsx("p",{className:"z-muted text-xs",children:"Session-only until you import. Birth data/PNG/JSON become plaintext Files under /vault/natal. No automatic chat sharing."}),...items.map(item=>h.jsxs("div",{className:"suite-actions",children:[h.jsx("span",{children:item.label}),h.jsx("button",{className:"z-btn",disabled:busy,onClick:async()=>{setBusy(true);try{const image=Qx(JSON.stringify(item.image));await hs();for(const entry of image.entries)if(rx(entry.path))throw new Error("Destination already exists; original Files retained.");const result=await gM(image,{overwrite:false});if(result.files!==image.entries.filter(e=>e.type==="file").length)throw new Error("Incomplete import; inbox retained.");await onImport();bridge.remove(item.id);setStatus("Imported PNG + JSON to Files /vault/natal. Back them up explicitly.")}catch(error){setStatus("Import did not complete; inbox retained. Inspect Files if storage failed partway. "+error.message)}finally{setBusy(false)}},children:"Import chart into Files"}),h.jsx("button",{className:"z-btn",disabled:busy,onClick:()=>bridge.remove(item.id),children:"Discard queued chart"})]},item.id)),h.jsx("p",{role:"status",children:status})]});
}
`;
