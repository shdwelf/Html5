import { analyze, entropyWindows, stringsIn } from "./x86dis.js";
import { GhidraWasm } from "./ghidra-wasm.js";

const initialHex = `
56 4f 12 3e 89 67 43 00
31 4f 5c 01 31 42 73 18
b1 66 3c 4a 99 03 39 00
00 00 31 14 81 22 11 1b
92 af ff e3 01 f0 e1 11
40 80 3f 1f 12 00 90 09
7f 7f 8f 1e 00 65 22 1d
c1 6f 1f 65 93 56 13 4a
88 85 a0 0b 14 38 71 49
61 c3 b1 32 9f a7 65 31
7f 10 00 00 00 31 f0 0e
71 4f 8f 21 ff 22 01 05
5f 56 ee 4c 90 81 31 00
54 26 88 1c 31 4a 4b 12
00 01 00 03 5f 5a 3d 11
53 57 83 1f 11 15 23 00
54 26 73 aa 74 99 10 00
1a 3b c5 44 14 31 85 39
14 f4 ff 75 00 76 35 11
00 44 10 68 1b ba 1e f0
75 2e cc 41 05 aa d5 96
15 66 23 73 ff 00 90 81
`.trim();

const gridText = `chkkey:
ifkey pgdn right down right
ifkey up left pgup left
ifkey home home end end
ifkey esc qt
goto chkkey
waitkey 1
ifkey left left right right esc qt
ifkey pgup pgup pgdn pgdn home home end end up pgup down pgdn
goto chkkey

cab=(1625.443)*f | o=q146r4 | ncp=pas | mnop=fred/14cb | w==2324=dsf
ac=ploo | pl=(2.33)*123/112 | o=[a]
dqert=00.0122 | 4*992(ds) | dfds
g cao=[de] | e11,13,53=q134.998a90+314
epo=76ac891/32 | cap=dw | 67.8/1124ap[des]
bl+rjg-(fg+78a)=q143.6+ap
ac=q146.67123 | o=q146mr4 | anmp=90-13=(13)/xm
9eac/112=32#11 | 56t=q{ab*cd} | 5d=3.1412dgh
wd=pac | oolp=ca[b]`;

const $ = (id) => document.getElementById(id);
let bytes = Uint8Array.from(initialHex.split(/\s+/).map(x => parseInt(x, 16)));
let base = 0x1000, rows = [], analysis = null, cursor = 0, timer = null, playing = true;
let ghidra = null;

function log(s) { $("log").textContent = (s + "\n" + $("log").textContent).slice(0, 5000); }
function hex(n, width=4) { return (n >>> 0).toString(16).padStart(width,"0"); }
function parseBase() {
  const raw = $("base").value.trim();
  const n = Number(raw.toLowerCase().startsWith("0x") ? raw : "0x"+raw);
  if (!Number.isFinite(n) || n < 0 || n > 0xffffffff) throw new Error("Base must be a valid 32-bit address.");
  return n >>> 0;
}
function decode() {
  base = parseBase();
  analysis = analyze(bytes, { base, entries:[base], mode:16, maxInsns:Math.max(1000,bytes.length*4) });
  const size = Number($("chunk").value);
  rows = [];
  for (let off=0; off<bytes.length; off+=size) {
    const end=Math.min(bytes.length,off+size), ins=[];
    for (let p=off;p<end;) {
      const item=analysis.insns.get(base+p);
      if (item && item.len>0) { ins.push(item); p=Math.max(p+1,item.ip-base+item.len); }
      else p++;
    }
    const chunk=bytes.slice(off,end);
    rows.push({off,end,chunk,ins,hex:[...chunk].map(b=>hex(b,2)).join(" ")});
  }
  cursor=0;
  $("counts").textContent = bytes.length+" bytes · "+rows.length+" segments";
  $("engineStatus").textContent = "X86 DECODER · "+rows.length+" SEGMENTS";
  $("range").textContent = "0x"+hex(base)+" – 0x"+hex(base+bytes.length-1);
  $("progress").textContent = "0 / "+rows.length;
  renderHits();
  renderWindow();
  log("Decoded "+bytes.length+" bytes at 0x"+hex(base)+". Entropy: "+entropyWindows(bytes,Math.max(8,Number($("chunk").value))).map(x=>x.entropy.toFixed(2)).join(", "));
}
function matchRow(row, q) {
  if (!q) return false;
  const hay=[row.hex,...row.ins.map(i=>i.repr)].join(" ").toLowerCase();
  const compact=q.toLowerCase().replace(/0x/g,"").replace(/[^0-9a-f]/g,"");
  const byteQuery=/^(?:[0-9a-f]{2})+$/.test(compact);
  return hay.includes(q.toLowerCase()) || (byteQuery && row.hex.replaceAll(" ","").includes(compact));
}
function renderHits() {
  const q=$("query").value.trim();
  const hits=rows.filter(r=>matchRow(r,q));
  $("hitCount").textContent=hits.length ? hits.length+" hits" : (q?"0 hits":"");
  $("hits").innerHTML=hits.length?hits.map(r=>`<div class="hitrow"><button data-jump="${r.off}">0x${hex(base+r.off)}</button><span>${escapeHtml(r.hex)}</span><div class="muted small">${escapeHtml(r.ins.map(i=>i.repr).join(" · ")||"No instruction boundary in this segment")}</div></div>`).join(""):(q?'<span class="muted">No matching segment.</span>':'<span class="muted">Enter a mnemonic, token, or hex-byte sequence to scan the complete buffer.</span>');
  $("hits").querySelectorAll("[data-jump]").forEach(b=>b.addEventListener("click",()=>{cursor=Math.floor(Number(b.dataset.jump)/Number($("chunk").value));renderWindow();}));
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function renderWindow() {
  if (!rows.length) return;
  const q=$("query").value.trim(), visible=rows.slice(Math.max(0,cursor-5),cursor+1);
  $("rain").innerHTML=visible.filter(r=>$("showData").checked || r.ins.some(i=>!i.data)).map((r,i)=>{
    const active=r===rows[cursor], hit=matchRow(r,q);
    const asm=r.ins.map(x=>x.data?"<span class='muted'>"+escapeHtml(x.repr)+"</span>":"<span class='mn'>"+escapeHtml(x.repr)+"</span>").join(" ; ");
    return `<div class="segment ${active?"active":""} ${hit?"hit":""}"><span class="addr">${hex(base+r.off)}–${hex(base+r.end-1)}</span><span class="hex">${escapeHtml(r.hex)}</span><span class="asm">${asm||"—"}</span></div>`;
  }).join("");
  $("rain").scrollTop=$("rain").scrollHeight;
  $("progress").textContent=(cursor+1)+" / "+rows.length;
  $("range").textContent="CURRENT 0x"+hex(base+rows[cursor].off)+" – 0x"+hex(base+rows[cursor].end-1);
}
function next() { cursor=(cursor+1)%rows.length; renderWindow(); if(cursor===0) log("Scan loop restarted."); }
function stop() { if(timer) clearInterval(timer); timer=null; playing=false; $("play").textContent="RESUME SCAN"; $("play").classList.remove("active"); }
function start() { if(timer) clearInterval(timer); playing=true; $("play").textContent="PAUSE SCAN"; $("play").classList.add("active"); timer=setInterval(next,Number($("speed").value)); }
function setTextGrid() { $("textGrid").textContent=gridText; }
$("play").addEventListener("click",()=>playing?stop():start());
$("step").addEventListener("click",()=>{stop();next();});
$("rewind").addEventListener("click",()=>{cursor=0;renderWindow();});
$("speed").addEventListener("change",()=>{if(playing)start();});
$("chunk").addEventListener("change",()=>{stop();decode();});
$("base").addEventListener("change",()=>{try{decode();}catch(e){log(e.message);}});
$("query").addEventListener("input",()=>{renderHits();renderWindow();});
$("showData").addEventListener("change",renderWindow);
$("hits").addEventListener("click",e=>{const b=e.target.closest("[data-jump]");if(b){stop();cursor=Math.floor(Number(b.dataset.jump)/Number($("chunk").value));renderWindow();}});
$("upload").addEventListener("change",async e=>{const f=e.target.files?.[0];if(!f)return;bytes=new Uint8Array(await f.arrayBuffer());stop();decode();log("Loaded local file "+f.name+" ("+bytes.length+" bytes).");});
$("decompile").addEventListener("click",async()=>{
  const btn=$("decompile");btn.disabled=true;$("ghidraState").textContent="Loading Ghidra WebAssembly and x86 real-mode specifications…";
  try {
    if(!ghidra) ghidra=new GhidraWasm({log:(m)=>{$("ghidraState").textContent=m;}});
    await ghidra.load();
    const raw=$("func").value.trim(), addr=Number(raw.toLowerCase().startsWith("0x")?raw:"0x"+raw);
    if(!Number.isFinite(addr)||addr<base||addr>=base+bytes.length) throw new Error("Function address must fall inside the loaded byte range.");
    const out=await ghidra.decompile(bytes,{lang:"x86:LE:16:Real Mode",compiler:"default",base,func:"0x"+addr.toString(16)});
    $("cOut").textContent=out.text||"(Ghidra returned no decompilation for this address.)";
    $("ghidraState").textContent="Ghidra completed in "+Math.round(out.ms)+" ms · "+out.lang;
    log("Ghidra decompile completed at 0x"+hex(addr)+".");
  } catch(e) {$("ghidraState").textContent="Ghidra error: "+e.message;log("Ghidra error: "+e.message);}
  finally {btn.disabled=false;}
});
setTextGrid();
try { decode(); start(); } catch(e) { log(e.message); }
