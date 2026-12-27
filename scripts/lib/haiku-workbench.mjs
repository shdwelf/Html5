/** Guarded repairs to the exact uploaded Gen2 app. No recreated look-alike tool shells. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { parse } from 'acorn';
import { FILES_INBOX_HELPER } from './cybervault-natal.mjs';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const hash = (value) => createHash('sha256').update(value).digest('hex');
export const WORKBENCH_SOURCE = 'bip39-haiku-workbench-gen2-2026-08-23T11-46-10-756Z.html';
export const WORKBENCH_SHA256 = 'e410f0b57bf53c8bbde711f99d3a899eefd046a98b63eff47791d93c3e7e5b08';
export const WORKBENCH_TABS = Object.freeze(['workbench', 'zen', 'enso', 'studio', 'life', 'monopoly', 'solvers', 'poetry', 'magnets', 'pim', 'files', 'quine', 'research', 'banano']);
export function replaceOnce(text, before, after, label = before.slice(0, 75)) {
  if (text.split(before).length !== 2) throw new Error('Gen2 repair signature drift: ' + label);
  return text.replace(before, () => after);
}
function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  visit(node);
  for (const part of Object.values(node)) if (Array.isArray(part)) part.forEach((child) => walk(child, visit)); else if (part && typeof part === 'object') walk(part, visit);
}
export function repairSymbol(code, name, repair) {
  const found = [];
  walk(parse(code, { ecmaVersion: 'latest', sourceType: 'module' }), (node) => {
    if ((node.type === 'FunctionDeclaration' || node.type === 'VariableDeclarator') && node.id?.name === name) found.push(node);
  });
  if (found.length !== 1) throw new Error('Gen2/Cybervault symbol drift: ' + name);
  const node = found[0], start = node.type === 'VariableDeclarator' ? node.init.start : node.start, end = node.type === 'VariableDeclarator' ? node.init.end : node.end;
  return code.slice(0, start) + repair(code.slice(start, end), node) + code.slice(end);
}
const poetryBundle = buildSync({ entryPoints: [join(ROOT, 'src/lib/poetryPatch.ts')], bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2022', logLevel: 'silent' }).outputFiles[0].text;
const { patchGen2Poetry } = await import('data:text/javascript;base64,' + Buffer.from(poetryBundle).toString('base64'));
function bundle(entry, globalName) {
  return buildSync({ entryPoints: [join(ROOT, entry)], bundle: true, write: false, format: globalName ? 'iife' : 'esm', ...(globalName ? { globalName } : {}), platform: 'browser', target: 'es2022', minify: true, legalComments: 'inline', logLevel: 'silent' }).outputFiles[0].text;
}
const POLICY = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:; frame-src 'self' blob:; worker-src blob:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'";
const json = (text) => JSON.stringify(text).replaceAll('<', '\\u003c');
export function buildResearchDocument() {
  const html = read('apps/poetic-wallet/index.html'), css = read('apps/poetic-wallet/styles.css');
  let output = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/u, `<meta http-equiv="Content-Security-Policy" content="${POLICY}">`)
    .replace('<title>Zen Wallet — Poetic Mnemonic Research</title>', '<title>Haiku Research — Integrated Workbench</title>')
    .replace('<link rel="stylesheet" href="./styles.css">', `<style>${css}</style>`)
    .replace('<script type="module" src="./app.mjs"></script>', `<script>${read('apps/haiku-workbench/host-bridge.js')}</script><script type="module">${bundle('apps/poetic-wallet/app.mjs')}</script>`)
    .replace('data-variant="zen-wallet"', 'data-variant="research"')
    .replace('<a href="../index.html">← APP LIBRARY</a>', '<span>HAIKU WORKBENCH / RESEARCH TAB</span>')
    .replace('<h1 id="app-title">Zen Wallet</h1>', '<h1 id="app-title">Haiku Research</h1>')
    .replace('Original imports preserved; three maintained tools share this engine.', 'The former three branded copies are consolidated into this single research tab.')
    .replace('<a href="./README.md">Provenance, formats &amp; limitations ↗</a>', '<span>Original imports preserved in the repository; no audit or custody assurance.</span>');
  // Parse the exact browser module after inline bundling, not just its source.
  for (const script of output.matchAll(/<script type="module">([\s\S]*?)<\/script>/gu)) parse(script[1], { ecmaVersion: 'latest', sourceType: 'module' });
  return output;
}
const styles = `
/* Reviewed accessibility, compact tabs and functional nested tools. Original theme/art CSS stays intact. */
.z-masthead{margin-bottom:1rem!important}.z-masthead h1{font-size:1.7rem!important;max-width:none!important;line-height:1.2!important}.z-masthead .z-lede{font-size:12px!important;line-height:1.5!important;margin-top:.6rem!important;max-width:none!important}.z-masthead>div{margin-bottom:.6rem!important}#suite-tool-picker-label{display:none}
.suite-warning{padding:.8rem 1rem;margin:1rem 0;border:1px solid #a88b4f;border-radius:.5rem;background:#342a17;color:#ffe4aa;font:12px/1.5 system-ui}
.suite-actions{display:flex;flex-wrap:wrap;gap:.5rem;margin:.8rem 0}.suite-actions button{padding:.6rem .8rem}
.monkey-results{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px}.monkey-results p{overflow-wrap:anywhere}.monkey-results svg,.monkey-preview svg{max-width:100%;height:auto}.monkey-preview{margin:0;display:grid;place-items:center;align-content:start;gap:8px}.monkey-preview figcaption{font:12px/1.6 system-ui;max-width:300px}#monkey-targets{min-height:150px}#monkey-results button{padding:8px}.banano-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1rem;margin-top:1rem}
#banano-lab{font:14px/1.6 system-ui}#banano-lab label{display:block;margin:.7rem 0 .25rem}#banano-lab .suite-check{display:flex;gap:.5rem;align-items:center}#banano-lab dd,#banano-lab p.z-mono{overflow-wrap:anywhere;margin:.3rem 0 .8rem}#banano-lab input[type=file]{max-width:100%}
#haiku-research-frame{display:block;width:100%;height:1100px;max-height:none;border:0;border-radius:.75rem;background:#111813}
#suite-sharing{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap;font:12px/1.5 system-ui;padding:.7rem 1rem;border:1px solid #3e5670;border-radius:.5rem;margin-bottom:1rem}#suite-sharing button{padding:.4rem .8rem;border:1px solid currentColor;border-radius:.4rem}
[role=tab]:focus-visible,button:focus-visible{outline:2px solid #94d5ff;outline-offset:3px}
@media(max-width:700px){.banano-grid{grid-template-columns:minmax(0,1fr)}nav.nav-strip{display:none}#suite-tool-picker-label{display:flex;align-items:center;gap:.6rem;margin-bottom:.7rem;font:13px system-ui}#suite-tool-picker{flex:1;min-width:0;padding:.7rem;border:1px solid #526581;border-radius:.4rem;background:#172336;color:#e9f1ff}.z-masthead .z-lede{display:none}.z-masthead h1{font-size:1.3rem!important}.shell{max-width:100%;min-width:0;padding-left:10px;padding-right:10px;padding-top:14px!important}#haiku-research-frame{height:1900px}.z-panel{min-width:0}main img{max-width:100%}main pre{overflow-wrap:anywhere}}
`;
const NOCTURNE_BLOOM_ARTWORK = `<g aria-label="Original Art Studio Nocturne Bloom illustration" transform="translate(468 382)">
  <circle r="128" fill="#121626" fill-opacity="0.52" stroke="#b8a46e" stroke-opacity="0.52" stroke-width="2"/>
  <circle r="112" fill="none" stroke="#c8d9c8" stroke-opacity="0.2" stroke-width="1"/>
  <g stroke="#c7d6c7" stroke-width="2.4" stroke-linejoin="round">
    <path d="M0 40 C-30 18 -40 -22 0 -112 C40 -22 30 18 0 40Z" fill="#263a55"/>
    <path d="M0 40 C-30 18 -40 -22 0 -112 C40 -22 30 18 0 40Z" transform="rotate(45)" fill="#354766"/>
    <path d="M0 40 C-30 18 -40 -22 0 -112 C40 -22 30 18 0 40Z" transform="rotate(90)" fill="#263a55"/>
    <path d="M0 40 C-30 18 -40 -22 0 -112 C40 -22 30 18 0 40Z" transform="rotate(135)" fill="#354766"/>
    <path d="M0 40 C-30 18 -40 -22 0 -112 C40 -22 30 18 0 40Z" transform="rotate(180)" fill="#263a55"/>
    <path d="M0 40 C-30 18 -40 -22 0 -112 C40 -22 30 18 0 40Z" transform="rotate(225)" fill="#354766"/>
    <path d="M0 40 C-30 18 -40 -22 0 -112 C40 -22 30 18 0 40Z" transform="rotate(270)" fill="#263a55"/>
    <path d="M0 40 C-30 18 -40 -22 0 -112 C40 -22 30 18 0 40Z" transform="rotate(315)" fill="#354766"/>
  </g>
  <g fill="#344a39" stroke="#9ba982" stroke-width="2">
    <path d="M0 48 C-54 17 -112 24 -132 66 C-77 86 -28 78 0 48Z" transform="rotate(-18)"/>
    <path d="M0 48 C54 17 112 24 132 66 C77 86 28 78 0 48Z" transform="rotate(18)"/>
  </g>
  <g fill="#d6c17b" stroke="#f2dfaa" stroke-width="1.5">
    <circle cx="0" cy="0" r="10"/>
    <path d="M-2 -8Q-18 -30 -26 -44M2 -8Q18 -30 26 -44M-5 -5Q-34 -19 -46 -18M5 -5Q34 -19 46 -18" fill="none" stroke-width="3"/>
    <circle cx="-26" cy="-44" r="3"/><circle cx="26" cy="-44" r="3"/>
    <circle cx="-46" cy="-18" r="3"/><circle cx="46" cy="-18" r="3"/>
  </g>
</g>`;
let cached;
export function createWorkbenchFiles() {
  if (cached) return new Map(cached);
  const original = read(WORKBENCH_SOURCE);
  if (hash(original) !== WORKBENCH_SHA256) throw new Error('Original Gen2 upload changed; provenance review required.');
  for (const name of ['@noble/curves', '@noble/hashes']) {
    if (JSON.parse(read('node_modules/' + name + '/package.json')).version !== '2.4.0') throw new Error('Review the exact Banano dependency version before rebuilding: ' + name);
  }
  const research = buildResearchDocument();
  let html = patchGen2Poetry(original), code = html.match(/<script type="module"[^>]*>([\s\S]*?)<\/script>/u)[1];
  code = repairSymbol(code, 'c6', (body) => body.slice(0, -1) + ',{id:"research",label:"Haiku Research",icon:"🪙",hint:"bounded search + encrypted files"},{id:"banano",label:"Banano Lab",icon:"🍌",hint:"rare MonKey search + encrypted files"}]');
  code = repairSymbol(code, 'Qx', () => 'function Qx(n){return __haikuAddons.validateVfsImage(n)}');
  code = repairSymbol(code, 's6', () => 'async function s6(n){return n==="icon.png"?await xM():null}'); // No failed fetch needed inside offline quines.
  code = repairSymbol(code, 'qk', () => 'async function qk(){return Wk()}');
  // Export-only canvas: CPU backing avoids very slow deferred GPU readback on
  // software-rendered Chromium/WebView. Keep the original SVG's aspect ratio.
  code = repairSymbol(code, 'xh', () => `async function xh(svg,width=1024){
    if(!Number.isInteger(width)||width<1||width>4096)throw new Error("PNG width must be 1–4096 pixels.");
    const url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));let timer,canvas,canceled=false;
    try{return await Promise.race([(async()=>{
      const image=new Image;await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error("SVG decode failed"));image.src=url});
      if(canceled)throw new Error("PNG export canceled");
      const height=Math.round(width*image.naturalHeight/image.naturalWidth);if(!Number.isInteger(height)||height<1||height>4096)throw new Error("PNG height exceeds 4096 pixels.");
      canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
      const context=canvas.getContext("2d",{willReadFrequently:true});if(!context)throw new Error("Canvas is unavailable");
      context.drawImage(image,0,0,width,height);return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("PNG encoding failed")),"image/png"));
    })(),new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(new Error("PNG export exceeded 30 seconds; try SVG instead.")),30000)})]);}
    finally{canceled=true;clearTimeout(timer);URL.revokeObjectURL(url);if(canvas){canvas.width=0;canvas.height=0}}
  }`);
  // HTML clones are actually standalone. Only an XDC needs the host-supplied webxdc.js slot.
  for (const name of ['iu', 'ix']) code = repairSymbol(code, name, (body) => {
    const variable = name === 'iu' ? 'n' : 'e';
    return replaceOnce(body, `const ${name === 'iu' ? 't' : 'r'}=\`<!doctype html>`, `${variable}.querySelectorAll('script[src="webxdc.js"]').forEach(script=>script.remove());const ${name === 'iu' ? 't' : 'r'}=\`<!doctype html>`);
  });
  code = repairSymbol(code, 'Xk', () => `async function Xk(embed=false){
    const artifact=embed?await ix():iu(),doc=new DOMParser().parseFromString(artifact.html,"text/html"),script=doc.createElement("script");script.src="webxdc.js";doc.head.prepend(script);
    const encode=text=>new TextEncoder().encode(text),html="<!doctype html>\\n"+doc.documentElement.outerHTML,icon=await qk(),bytes=Sh([{name:"index.html",data:encode(html)},{name:"manifest.toml",data:encode(QS)},{name:"icon.png",data:icon},{name:"webxdc.js",data:encode("/* A real Webxdc host supplies its API here. No simulated browser API. */")}]),generation=br()+1;
    return{bytes,size:bytes.length,generation,filename:"haiku-workbench-gen"+generation+"-"+new Date().toISOString().slice(0,10)+".xdc",hash:li(html)};
  }`);
  code = repairSymbol(code, 'hM', (body) => replaceOnce(body, 'r=Sn.get(t);if(!r)', 'r=Sn.get(t);if(t==="/"||a===t||a.startsWith(t+"/")||Sn.has(a))throw new Error("Rename refused: root, same/descendant path or existing destination.");__haikuAddons.validateVfsName(kl(a));if(Sn.get(Hl(a))?.type==="file")throw new Error("Destination parent is a file.");if(!r)'));
  code = repairSymbol(code, 'gM', (body) => replaceOnce(body, 'await hs();const t=', 'await hs();__haikuAddons.validateVfsMerge(n,Su());const t='));
  code = repairSymbol(code, 'Ws', () => '()=>{try{const api=window.webxdc??window.parent?.webxdc;return window.__reviewedChatEnabled&&typeof api?.sendUpdate==="function"&&typeof api?.setUpdateListener==="function"?api:null}catch{return null}}');
  code = repairSymbol(code, 'u6', (body) => {
    body = replaceOnce(body, 'Q.useState("workbench")', 'Q.useState(__reviewedTool)');
    body = replaceOnce(body, 'return h.jsxs("div",{className:"min-h-screen"', 'Q.useEffect(()=>{const change=()=>e(__reviewedTool());window.addEventListener("hashchange",change);return()=>window.removeEventListener("hashchange",change)},[]);Q.useEffect(()=>{try{history.replaceState(null,"","#tool="+n)}catch{}},[n]);return h.jsxs("div",{className:"min-h-screen"');
    body = replaceOnce(body, 'h.jsx("nav",{className:"z-nav nav-strip z-noscroll",', 'h.jsxs("label",{id:"suite-tool-picker-label",children:["Tool",h.jsx("select",{id:"suite-tool-picker",value:n,onChange:event=>e(event.target.value),children:c6.map(tool=>h.jsx("option",{value:tool.id,children:tool.label},tool.id))})]}),h.jsx("nav",{onKeyDown:event=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;const tabs=[...event.currentTarget.querySelectorAll("[role=tab]")];let index=tabs.indexOf(event.target.closest("[role=tab]"));if(index<0)return;event.preventDefault();index=event.key==="Home"?0:event.key==="End"?tabs.length-1:(index+(event.key==="ArrowRight"?1:-1)+tabs.length)%tabs.length;tabs[index].focus();tabs[index].click()},className:"z-nav nav-strip z-noscroll",');
    body = replaceOnce(body, 'role:"tab","aria-selected":n===E.id,', 'role:"tab",tabIndex:n===E.id?0:-1,"aria-selected":n===E.id,');
    body = replaceOnce(body, 'n==="files"&&h.jsx(l6,{})', 'n==="files"&&h.jsx(l6,{}),n==="banano"&&h.jsx(__ReviewedBananoPanel,{}),n==="research"&&h.jsx("iframe",{id:"haiku-research-frame",title:"Haiku Research — bounded search and encrypted files",srcDoc:__reviewedResearch,referrerPolicy:"no-referrer"})');
    body = replaceOnce(body, 'n==="enso"&&h.jsx(TR,{})', 'n==="enso"&&h.jsxs(h.Fragment,{children:[h.jsx("p",{className:"suite-warning",children:"PUBLIC ART ONLY: this original forge maps just a 32-bit collectible ID into mnemonic-shaped art. These are predictable, not 128 bits of wallet entropy. Art/metadata exports are plaintext. Use Haiku Research for bounded random-entropy experiments; never use either for funds."}),h.jsx(TR,{})]})');
    body = replaceOnce(body, 'n==="pim"&&h.jsx(H8,{})', 'n==="pim"&&h.jsx(__ReviewedPim,{})');
    body = replaceOnce(body, 'document.querySelector(".nav-strip")?.scrollTo({left:0,behavior:"smooth"})', 'document.querySelector(".nav-strip [data-active=true]")?.scrollIntoView({block:"nearest",inline:"nearest"})');
    body = replaceOnce(body, 'h.jsxs("main",{className:"z-main",children:[', 'h.jsxs("main",{className:"z-main",children:[h.jsx(__ReviewedSharing,{}) ,');
    return body;
  });
  code = repairSymbol(code, '_k', (body) => replaceOnce(
    body,
    'T=`${t.titlePrefix?.trim()||R.name} ${E[Math.floor(c()*E.length)]}`',
    'T=t.titlePrefix?.trim()||`${R.name} ${E[Math.floor(c()*E.length)]}`',
  ));
  code = repairSymbol(code, 'vk', (body) => {
    body = replaceOnce(
      body,
      'M=Gw(`“${n.flavor}”`,72);return`',
      'M=Gw(`“${n.flavor}”`,72),presetArt=n.title==="Nocturne Bloom"?`' + NOCTURNE_BLOOM_ARTWORK + '`:"";return`',
    );
    return replaceOnce(
      body,
      '    ${g}\n    <rect x="${a}" y="${r}" width="${l}" height="${c}" fill="url(#artFade)"/>',
      '    ${g}\n    ${presetArt}\n    <rect x="${a}" y="${r}" width="${l}" height="${c}" fill="url(#artFade)"/>',
    );
  });
  code = repairSymbol(code, 'B0', (body) => replaceOnce(body,
    'warning:"The source seed is treated as public art material. Never use a funded wallet mnemonic as a collectible seed.",',
    'warning:"Original in-app artwork only; not an official or playable game card. No collectible or monetary value is assigned. The seed is public art material; never use a funded wallet mnemonic.",'));
  code = repairSymbol(code, 'Tk', (body) => replaceOnce(body, 'Q.useState(n)', 'Q.useState("public-art-study")'));
  code = repairSymbol(code, 'Sk', (body) => {
    body = replaceOnce(body, 'function Sk({seedPhrase:n}){', 'function Sk({seedPhrase:n}){const[__pngBusy,__setPngBusy]=Q.useState(false);');
    body = replaceOnce(body, 'Q.useState(n)', 'Q.useState("public-arcana-study")');
    body = replaceOnce(body, 'children:"title prefix"', 'children:"card title"');
    body = replaceOnce(body, 'placeholder:"Auto card title"', 'placeholder:"Auto Art Studio title"');
    body = replaceOnce(body,
      'h.jsx("button",{className:"z-btn px-3 py-1.5 text-[11px]",onClick:F,children:"random collectible seed"})',
      'h.jsxs(h.Fragment,{children:[h.jsx("button",{className:"z-btn px-3 py-1.5 text-[11px]",onClick:F,children:"public artwork seed"}),h.jsx("button",{"data-art-studio-preset":"nocturne-bloom",className:"z-btn px-3 py-1.5 text-[11px]",onClick:()=>{t("nocturne-bloom-art-studio-v1");r("auto");c("auto");f("auto");g("off");v("auto");S(1);w(1);R("Nocturne Bloom");T("BLOOM");D("Original Nocturne Bloom artwork · independent in-app art, no assigned monetary value.")},children:"Nocturne Bloom study"})]})');
    body = replaceOnce(body,
      'children:"Original trading-card artifacts combining an Ensō illustration, deterministic game attributes, public seed signature and the selected coin\'s keyspace geometry. This is a local art mint, not a chain transaction, and the card never prints the source mnemonic."',
      'children:"Original Art Studio fantasy cards. Nocturne Bloom is an original in-app geometric flower illustration, not an official or playable game card; no monetary value is assigned. Local artwork generation only; the source mnemonic is never printed."');
    body = replaceOnce(body, 'children:"Arcana Keyworks · fantasy card mint"', 'children:"Arcana Keyworks · original fantasy card artwork"');
    body = replaceOnce(body, 'children:G?"forging card set…":"✦ Forge / Mint Card Set"', 'children:G?"generating card art…":"✦ Generate Card Art Set"');
    body = replaceOnce(body, 'D(`Forged ${V.length} deterministic card${V.length===1?"":"s"} · local mint only`)', 'D(`Generated ${V.length} original card-art item${V.length===1?"":"s"}`)');
    body = replaceOnce(body, 'onClick:()=>Cx(z.svg,`arcana-card-${z.id}.png`,1488),children:"PNG 2×"', 'disabled:G||__pngBusy,onClick:async()=>{if(__pngBusy||!z)return;__setPngBusy(true);D("Rendering PNG…");try{await Cx(z.svg,`arcana-card-${z.id}.png`,1488);D("PNG prepared for download. Confirm the browser or Android save prompt.")}catch(error){D("PNG export failed: "+error.message)}finally{__setPngBusy(false)}},children:__pngBusy?"Rendering PNG…":"PNG 2×"');
    return replaceOnce(body, 'children:"export card-set ZIP"})', 'children:"export card-set ZIP"}),h.jsx("button",{className:"z-btn px-3 py-1.5 text-[11px]",disabled:!z,onClick:async()=>{try{await co(`/vault/cards/arcana-card-${z.id}.svg`,z.svg,"image/svg+xml");await co(`/vault/cards/arcana-card-${z.id}.json`,JSON.stringify(B0(z),null,2),"application/json");D("Saved selected SVG + metadata to Files /vault/cards (plaintext). Source seed not stored.")}catch(error){D(error.message)}},children:"save selected card to Files"})');
  });
  code = repairSymbol(code, 'r8', (body) => replaceOnce(body, 'children:"save .txt"})', 'children:"save .txt"}),h.jsx("button",{className:"z-btn px-2.5 py-1.5 text-[11px]",disabled:!k,onClick:async()=>{try{await co("/vault/poetry/magnet-poem.txt",k,"text/plain");alert("Saved plaintext poem to Files /vault/poetry/magnet-poem.txt")}catch(error){alert(error.message)}},children:"save poem to Files"})'));
  code = repairSymbol(code, 'l6', (body) => {
    body = replaceOnce(body, 'return h.jsxs("div",{className:"z-panel p-4 sm:p-5",children:[', 'return h.jsxs("div",{className:"z-panel p-4 sm:p-5",children:[h.jsx(__ReviewedDesktopInbox,{onImport:L}),');
    body = repairSymbol(body, 'Y', () => '()=>{if(!c)return;const entry=rx(c),bytes=_o(c);if(entry?.type!=="file"||!bytes)return;go(new Blob([bytes],{type:entry.mime||"application/octet-stream"}),entry.name)}');
    body = replaceOnce(body, 'r.map(O=>h.jsxs("button",{onClick:', 'r.map(O=>h.jsxs("button",{"data-vfs-path":O.path,onClick:');
    body = replaceOnce(body, 'ref:T,type:"file",multiple:!0', 'id:"vfs-upload",ref:T,type:"file",multiple:!0');
    body = replaceOnce(body, 'type:"file",accept:".json,application/json"', 'id:"vfs-import",type:"file",accept:".json,application/json"');
    body = replaceOnce(body, 'value:S,onChange:', 'id:"vfs-folder-name",value:S,onChange:');
    body = replaceOnce(body, 'value:w,onChange:', 'id:"vfs-rename",value:w,onChange:');
    body = replaceOnce(body, 'g&&h.jsx("div",{className:', 'g&&h.jsx("div",{id:"vfs-status",role:"status",className:');
    body = replaceOnce(body, 'value:ee.slice(0,2e4)', 'value:ee.slice(0,65536),editable:ee.length<=65536');
    body = replaceOnce(body, 'await hs();let W=0;for(const ee of Array.from(O))', 'await hs();__haikuAddons.validateVfsUploads(Array.from(O),pM());let W=0;for(const ee of Array.from(O))');
    body = replaceOnce(body, 'const O=S.trim();O&&', 'let O;try{O=__haikuAddons.validateVfsName(S)}catch(error){A(error.message);return}O&&');
    body = replaceOnce(body, 'const O=`${t==="/"?"":t}/${w.trim()}`;try{', 'let O;try{O=`${t==="/"?"":t}/${__haikuAddons.validateVfsName(w)}`;}catch(error){A(error.message);return}try{');
    body = replaceOnce(body, 'const W=Qx(await O.text()),ee=await ue(W);', 'if(O.size>8388608)throw new Error("Filesystem image is too large (8 MiB maximum).");const W=Qx(await O.text()),ee=await ue(W);');
    body = replaceOnce(body, 'h.jsx("pre",{className:"z-mono whitespace-pre-wrap break-all text-[10.5px] leading-relaxed",children:f.value})', 'h.jsxs(h.Fragment,{children:[h.jsx("textarea",{"data-vfs-editor":true,"aria-label":"Selected file text",value:f.value,readOnly:!f.editable,maxLength:65536,rows:10,className:"z-inset z-mono w-full p-2 text-[11px]",onChange:event=>p({...f,value:event.target.value})}),h.jsx("button",{className:"z-btn px-3 py-2 mt-2",disabled:!f.editable,onClick:async()=>{try{await co(c,f.value,rx(c)?.mime);await L();A("Saved plaintext edits to "+c)}catch(error){A(error.message)}},children:f.editable?"save text edits":"Preview only — file exceeds 64 KiB editor limit"})]})');
    return body.replace('children:"⤓ .hfs.json"', 'children:"⤓ .hfs.json (plaintext)"').replace('children:"⤓ vault.zip"', 'children:"⤓ vault.zip (plaintext)"');
  });
  code = repairSymbol(code, 'TR', (body) => {
    const before = 'p(!0),setTimeout(()=>{const b=[];let R=MR(n.seedId);for(let E=0;E<t;E++){const T=_R(R),L=E===0?{...n,seedId:T.seedId}:{...sg(T.seedId),seedId:T.seedId};b.push({cfg:L,wallet:T}),R=T.seedIdNum+1>>>0}l(b),d(0),e(b[0].cfg),p(!1)},10)';
    const after = 'p(!0);void(async()=>{try{const b=[];let R=MR(n.seedId);for(let E=0;E<t;E++){await new Promise(requestAnimationFrame);const T=_R(R,Math.max(1,Math.floor(10000/t))),L=E===0?{...n,seedId:T.seedId}:{...sg(T.seedId),seedId:T.seedId};b.push({cfg:L,wallet:T});R=T.seedIdNum+1>>>0}l(b);d(0);if(b[0])e(b[0].cfg)}finally{p(!1)}})()';
    return replaceOnce(body, before, after, 'bounded original public-art forge');
  });
  const helpers = FILES_INBOX_HELPER + `
const __reviewedResearch=${json(research)};
function __reviewedTool(){const tool=new URLSearchParams(location.hash.slice(1)).get("tool");return ${JSON.stringify(WORKBENCH_TABS)}.includes(tool)?tool:"workbench"}
function __ReviewedBananoPanel(){const ref=Q.useRef(null);Q.useEffect(()=>__haikuAddons.mountBanano(ref.current),[]);return h.jsx("div",{ref})}
function __ReviewedSharing(){const[enabled,setEnabled]=Q.useState(window.__reviewedChatEnabled===true);let host=false;try{host=typeof(window.webxdc??window.parent?.webxdc)?.sendUpdate==="function"}catch{}return h.jsxs("aside",{id:"suite-sharing",children:[h.jsx("span",{children:enabled?"Webxdc sharing enabled for this conversation. Share only material all its participants may receive.":"Offline study. Art seeds are public; Files are plaintext local storage. Chat is off until you explicitly enable it."}),host&&!enabled&&h.jsx("button",{onClick:()=>{window.__reviewedChatEnabled=true;setEnabled(true)},children:"Enable Webxdc sharing"}),h.jsx("a",{href:"#tool=research",children:"Encrypted research files"})]})}
function __ReviewedPim(){return xt.isWebxdc()?h.jsx(H8,{}):h.jsx("section",{className:"z-panel p-5",children:"PIM needs an actual Webxdc conversation and explicit sharing consent above. No peer, sent message, or delivery receipt is simulated in a browser preview."})}
`;
  code = helpers + code;
  code = code.replaceAll('Validate a seed phrase down to the individual checksum bit, watch it branch into real addresses, dress the whole thing in fifty Zen-Garden stylesheets, draw an ensō, mint deterministic art, run a Turing-complete cellular automaton, play a blockchain board game — then download the program itself.', 'The original integrated tabs: Ensō, Art Studio + fantasy cards, Fridge Magnets, Cryptomonopoly and Files. Local art and research, not a financial service or blockchain mint.')
    .replaceAll('Everything is computed in this tab with audited @scure libraries. No network calls, no storage.', 'Local checksum and derivation study. The default phrase is a PUBLIC test vector; never fund it. The Files tab is separate plaintext storage.')
    .replaceAll('Nothing here is transmitted or stored, but a browser is not a hardware wallet. Use throwaway phrases.', 'Do not enter funded seeds. The research tabs are memory-only; Files/theme are persistent locally. Explicit host sharing is a separate action.')
    .replaceAll('offline, audited, dependency-light.', 'offline historical bundle; not a security audit or FIPS validation.')
    .replaceAll('Nothing you type ever leaves this tab.', 'No background connections. Only explicitly enabled Webxdc sharing can send to this conversation.');
  parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  // Shell-only sanitization: never run HTML regexes over compiled template strings.
  const slot = '__REVIEWED_GEN2_MODULE__', patchedModule = html.match(/<script type="module"[^>]*>[\s\S]*?<\/script>/u)[0];
  html = html.replace(patchedModule, slot)
    .replace(/<script\b[^>]*src=["']https:\/\/static\.cloudflareinsights\.com\/[^>]*>\s*<\/script>\s*/giu, '')
    .replace(/<link\b[^>]*href=["']https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*/giu, '')
    .replace('<title>BIP-39 Haiku Workbench · Mnemonic Validator &amp; Derivation Explorer</title>', '<title>Haiku Workbench — Original Gen2 Tabbed Suite</title>');
  html = replaceOnce(html, '<head>', `<head>\n<meta http-equiv="Content-Security-Policy" content="${POLICY}">`);
  html = replaceOnce(html, '</head>', `<style>${styles}</style></head>`);
  const addons = bundle('apps/haiku-workbench/addons.mjs', '__haikuAddons');
  html = replaceOnce(html, slot, `<script>${read('apps/haiku-workbench/host-bridge.js')}</script>\n<script>${addons}</script>\n<script type="module">${code}</script>`);
  if (/cloudflareinsights\.com|fonts\.googleapis\.com/u.test(html)) throw new Error('Remote Gen2 resource survived.');
  const manifest = 'name = "Haiku Workbench — Gen2 Tabbed Suite"\ndescription = "Original integrated art, poetry, board game and Files tools, plus bounded mnemonic research and vector-tested Banano derivation. Not for funds."\nsource_code_url = "https://github.com/shdwelf/Html5"\n';
  const files = new Map([['index.html', html], ['research/index.html', research], ['webxdc.js', '/* A real Webxdc host injects its API. Browser preview intentionally does not fake one. */\n'], ['manifest.toml', manifest], ['README.md', read('apps/haiku-workbench/README.md')]]);
  files.set('provenance.json', JSON.stringify({ schema: 1, source: WORKBENCH_SOURCE, sourceSha256: WORKBENCH_SHA256, identity: 'One integrated original suite, not separate per-tab apps', originalTabs: WORKBENCH_TABS.slice(0, 12), addedTabs: WORKBENCH_TABS.slice(12), repairs: ['Existing strict Poetry validator/generator fix', 'Bounded public-art forge (10000 total attempts per batch, yields between assets); no wallet entropy claim', 'No implicit propagation of workbench mnemonics into art; separate public art seeds', 'Working cross-tab card/poem saves; bounded prevalidated VFS imports and small text-file edits', 'Bounded CPU-backed PNG export preserves SVG aspect ratio and reports encoding failures', 'Art Studio Nocturne Bloom preset uses original in-app vector artwork and states that it is not a playable game card or assigned monetary value', 'Browser preview does not simulate Webxdc APIs; explicit sharing consent', 'No external fonts/analytics or connections; same-origin nested Android exports retain existing native receipt checks'], newAdapterDependencies: { '@noble/curves': '2.4.0', '@noble/hashes': '2.4.0', composition: 'Custom Banano Ed25519-Blake2b derivation; not within an asserted independent audit or CMVP boundary' }, outputs: Object.fromEntries([...files].map(([name, value]) => [name, { bytes: Buffer.byteLength(value), sha256: hash(value) }])) }, null, 2) + '\n');
  cached = files;
  return new Map(files);
}
