import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'acorn';
import { ROOT, hash, loadSnapshot, once, patchBindings, standalone } from './common.mjs';
import { createGcwCore } from './gcw-core.mjs';
import { utilityDownload, utilityHtmlDownload, createGcwNotesToolbar } from './gcw-session.mjs';
export const GCW_SOURCE = Object.freeze({ file: 'apps/GCWizard-offline.html', bytes: 504483, sha256: 'af3610d6bb170d9cc9da5383ff2c9274327daf7b6e0f744714dd23e8eb1c4fd7' });
export const GCW_ALTERNATE = Object.freeze({ file: 'apps/GCWizard-Offline-Standalone.html', bytes: 496754, sha256: 'c01906b6b6099845eabec0ba1653021936365ee868722b14d8803097c8d491b6' });
export const GCW_TOOL_IDS = Object.freeze(['caesar','vigenere','atbash','rot13-47','playfair','affine','baconian','polybius','coord-convert','coord-project','dist-bearing','midpoint','pigpen','braille','morse','resistor','maritime','periodic','roman','word-value','cross-sum','base-converter','prime-numbers','sequences','scratchpad','vanity-miner']);
function local(code, name, replacement) {
  const prefix = 'const component=';
  const fn = parse(prefix + code + ';', { ecmaVersion: 'latest' }).body[0].declarations[0].init;
  const declarations = fn.body.body.filter(node => node.type === 'VariableDeclaration').flatMap(node => node.declarations).filter(node => node.id.type === 'Identifier' && node.id.name === name);
  if (declarations.length !== 1) throw Error('Local utility binding drift: ' + name);
  const value = declarations[0].init;
  return code.slice(0, value.start - prefix.length) + replacement + code.slice(value.end - prefix.length);
}
export function gcwScript(snapshot = loadSnapshot(GCW_SOURCE)) {
  const patches = new Map(), get = name => snapshot.bindings.get(name).code;
  patches.set('n0', '(...args)=>GCW.display(()=>GCW.caesar(...args))');
  patches.set('G1', '(...args)=>GCW.display(()=>GCW.affine(...args))');
  patches.set('Z1', '(...args)=>GCW.display(()=>GCW.playfair(...args))');
  patches.set('vu', '(lat,lon)=>GCW.coordinateDisplay(lat,lon)');
  patches.set('K1', '(lat,lon)=>GCW.coordinateDisplay(lat,lon,true)');
  patches.set('J1', '(lat,lon)=>GCW.display(()=>{const r=GCW.utm(lat,lon);return `${r.zone}${r.hemisphere} ${Math.round(r.easting)}E ${Math.round(r.northing)}N`})');
  patches.set('$1', '(...args)=>{try{return GCW.distance(...args)}catch{return {distanceM:NaN,bearingDeg:NaN}}}');
  patches.set('F1', '(...args)=>GCW.safePosition(()=>GCW.project(...args))');
  patches.set('up', 'async function up(input){return GCW.sha256(input)}');
  patches.set('cp', once(get('cp'), 'function cp(o){', 'function cp(o){o=GCW.utf8Binary(o);'));
  let header = local(get('B1'), 'j', '()=>{try{utilityHtmlDownload("GCWizard-offline.html");U("App HTML download requested; scratchpads are NOT included. Export notes JSON separately.")}catch{U("HTML export refused")}}');
  header = local(header, 'V', '()=>GCW.copyText(window.location.href,U,"App URL copied!")'); patches.set('B1', header);
  let decoder = local(get('Q1'), 'C', 'value=>GCW.copyText(value,f,"Output copied to clipboard!")'); patches.set('Q1', decoder);
  let coordinates = local(get('W1'), 'D', 'value=>GCW.decimal(value)');
  coordinates = local(coordinates, 'Le', 'X.useMemo(()=>GCW.safePosition(()=>GCW.midpoint(E,Y,_,C)),[E,Y,_,C])');
  coordinates = local(coordinates, 'N', 'value=>GCW.copyText(value,f,"Coordinate format copied to clipboard!")');
  coordinates = once(coordinates, 'High-precision WGS84 coordinate converter and bearing engine', 'DDM/DMS + WGS84 UTM series; distance/projection/midpoint use a 6,371,000 m sphere, not survey-grade geodesy');
  coordinates = once(coordinates, 'children:[n.jsxs("div",{className:"bg-slate-800 p-4', 'children:[(!GCW.validPosition(E,Y)||(["dist-bearing","midpoint"].includes(o)&&!GCW.validPosition(_,C))||(o==="midpoint"&&!GCW.validPosition(Le.lat,Le.lon)))&&n.jsx("p",{role:"alert",children:"Coordinates refused: check decimal bounds; antipodal points have no unique midpoint."}),n.jsxs("div",{className:"bg-slate-800 p-4');
  patches.set('W1', coordinates);
  let symbols = local(get('ep'), 'ie', 'value=>GCW.copyText(value,f,"Copied to clipboard!")');
  symbols = local(symbols, 'pe', 'value=>GCW.display(()=>GCW.toRoman(value))');
  symbols = local(symbols, 'P', 'value=>GCW.display(()=>GCW.fromRoman(value))');
  symbols = once(symbols, '({toolId:o,onToast:f})=>{const', '({toolId:o,onToast:f})=>{const morseTimer=X.useRef(null),morseAudio=X.useRef(null);X.useEffect(()=>()=>{clearTimeout(morseTimer.current);morseTimer.current=null;g(false);if(morseAudio.current&&morseAudio.current.state!=="closed")morseAudio.current.close().catch(()=>{})},[o]);const');
  symbols = once(symbols, 'const d=w==="text2morse"?Ve:U,b=new(window.AudioContext||window.webkitAudioContext)', 'const d=(w==="text2morse"?Ve:U).trim().replace(/\\s*\\/\\s*/g,"/");if(!d||d.length>64||!/^[.\\-\\s/]+$/.test(d)){f("Morse audio refused: up to 64 code characters only");return}if(morseAudio.current&&morseAudio.current.state!=="closed")morseAudio.current.close().catch(()=>{});const b=new(window.AudioContext||window.webkitAudioContext)');
  symbols = once(symbols, 'k.type="sine"', 'morseAudio.current=b,k.type="sine"');
  symbols = symbols.replaceAll('Z.gain.setValueAtTime(.7,J)', 'Z.gain.setValueAtTime(.12,J)');
  symbols = once(symbols, 'Re==="/"&&(J+=ae*4)', 'Re==="/"&&(J+=ae*6)');
  symbols = once(symbols, 'k.stop(J+.5)', 'k.onended=()=>{if(b.state!=="closed")b.close().catch(()=>{});if(morseAudio.current===b)morseAudio.current=null};k.stop(J+.5)');
  symbols = local(symbols, 'Pe', `()=>{
    if(morseTimer.current!==null){clearTimeout(morseTimer.current);morseTimer.current=null;g(false);f("Morse flash stopped");return}
    const code=(w==="text2morse"?Ve:U).trim().replace(/\\s*\\/\\s*/g,"/").replace(/\\s+/g," ");
    if(!code||code.length>64||!/^[.\\- /]+$/.test(code)){f("Morse flash refused: up to 64 code characters");return}
    let index=0;const step=()=>{if(index>=code.length){morseTimer.current=null;g(false);return}const char=code[index++];if(char==="."||char==="-"){g(true);morseTimer.current=setTimeout(()=>{g(false);morseTimer.current=setTimeout(step,80)},char==="."?80:240)}else{g(false);morseTimer.current=setTimeout(step,char==="/"?480:160)}};step();f("Bounded Morse flash; press Flash again to stop");
  }`);
  symbols=once(symbols,'onClick:()=>O(d),className:', '"aria-label":`Braille dot ${d+1}`,"data-gcw-dot":d,onClick:()=>O(d),className:');
  symbols=once(symbols,'className:"text-7xl font-bold font-mono text-sky-400','"aria-label":"Braille decoded letter",className:"text-7xl font-bold font-mono text-sky-400');
  symbols=once(symbols,'className:`p-3 rounded-xl border ${Vf(d.g)}','"data-gcw-element":d.n,className:`p-3 rounded-xl border ${Vf(d.g)}');
  symbols=once(symbols,'Each flag represents a letter — rendered as accurate SVG color patterns','Reference chart: one supplied SVG per letter; not navigation or signaling certification');
  symbols=once(symbols,'className:"flex flex-col items-center gap-2 p-3 bg-slate-900 rounded-xl','"data-gcw-flag":d,className:"flex flex-col items-center gap-2 p-3 bg-slate-900 rounded-xl');
  symbols=once(symbols,'Each letter is encoded as the fragment of the grid or cross that surrounds it. Dotted variants indicate the second set.','Tic-tac-toe key A–I / dotted J–R. X regions S/T/U/V are top/left/right/bottom; W/X/Y/Z repeat with dots. Other Pigpen conventions exist.');
  symbols=once(symbols,'type:"text",value:Le,','type:"text",maxLength:256,value:Le,');
  let pigpen=get('Qf');
  for(const letter of ['S','W'])pigpen=once(pigpen,`${letter}:{lines:[[0,u,u/2,0],[u,u,u/2,0]]`,`${letter}:{lines:[[0,0,u/2,u],[u,0,u/2,u]]`);
  for(const letter of ['T','X'])pigpen=once(pigpen,`${letter}:{lines:[[0,0,u/2,u],[u,0,u/2,u]]`,`${letter}:{lines:[[0,0,u,u/2],[0,u,u,u/2]]`);
  for(const letter of ['U','Y'])pigpen=once(pigpen,`${letter}:{lines:[[0,0,u,u]]`,`${letter}:{lines:[[u,0,0,u/2],[u,u,0,u/2]]`);
  for(const letter of ['V','Z'])pigpen=once(pigpen,`${letter}:{lines:[[u,0,0,u]]`,`${letter}:{lines:[[0,u,u/2,0],[u,u,u/2,0]]`);
  pigpen=once(pigpen,'n.jsxs("svg",{width:', 'n.jsxs("svg",{role:"img","aria-label":`Pigpen ${x}`,"data-gcw-pigpen-letter":x,width:');patches.set('Qf',pigpen);
  symbols=once(symbols,'className:`max-w-5xl mx-auto p-4','"data-gcw-symbol-panel":o,className:`max-w-5xl mx-auto p-4');
  patches.set('ep', symbols);
  let numbers = local(get('ap'), 'I', 'X.useMemo(()=>GCW.bases(U),[U])');
  numbers = local(numbers, 'D', 'X.useMemo(()=>GCW.primeReport(j),[j])');
  numbers = local(numbers, 'L', '(value,label="Output")=>GCW.copyText(value,f,`${label} copied to clipboard!`)');
  numbers = once(numbers, 'E=>V(E.target.value.replace(/[^0-9]/g,""))', 'E=>V(E.target.value)');
  numbers = once(numbers, 'Break down any integer into its prime building blocks', 'Exact integers 2 to 10,000,000,000; larger, fractional and malformed inputs are refused');
  numbers = once(numbers, 'children:[n.jsx("div",{className:"bg-slate-800 p-4', 'children:[o==="prime-numbers"&&D.error&&n.jsx("p",{role:"alert",children:D.error}),n.jsx("div",{className:"bg-slate-800 p-4'); patches.set('ap', numbers);
  let scratch = get('sp');
  scratch = once(scratch, 'X.useState(()=>{try{const D=localStorage.getItem("gcwizard_notes");if(D)return JSON.parse(D)}catch(D){console.error(D)}return np})', 'X.useState(()=>gcwNotesSession||GCW.notes(np))');
  scratch = once(scratch, 'X.useEffect(()=>{try{localStorage.setItem("gcwizard_notes",JSON.stringify(f))}catch(D){console.error(D)}},[f])', 'X.useEffect(()=>{gcwNotesSession=f},[f])');
  scratch = local(scratch, 'I', 'X.useMemo(()=>GCW.formula(T),[T])');
  scratch = local(scratch, 'Q', 'value=>GCW.copyText(value,o,"Calculated coordinates copied to clipboard!")');
  scratch = once(scratch, 'children:[n.jsxs("div",{className:"bg-slate-800 p-6', 'children:[n.jsx(GcwNotesToolbar,{records:f,onImport:value=>{x(value);w(value[0].id)},onToast:o}),n.jsxs("div",{className:"bg-slate-800 p-6');
  scratch = once(scratch, 'children:"Auto-Saved"', 'children:"Session only"'); patches.set('sp', scratch);
  let miner = once(get('rp'), 'Me=X.useRef(!1)', 'Me=X.useRef(!1),generation=X.useRef(0)');
  miner = local(miner, 'K', 'X.useCallback(()=>{generation.current++;Me.current=false;Y(false)},[])');
  miner = local(miner, 'ne', `X.useCallback(async()=>{
    if(Me.current)return;
    const epoch=++generation.current;Me.current=true;Y(true);C(0);z(0);R(0);Ne("");
    const alive=()=>Me.current&&epoch===generation.current;
    try{const result=await GCW.mine({pattern:f,match:u,mode:T,alphabet:V==="custom"?g:Ke(),length:G,sensitive:I,md5:cp,alive,
      onProgress:r=>{if(alive()){C(r.attempts);R(r.time/1000);z(Math.round(r.attempts/Math.max(.001,r.time/1000))) }},
      onMatch:r=>{if(alive()){Le(rows=>[r,...rows].slice(0,50));o("Found a real match within this bounded batch.")}}});
      if(alive()&&result.reason==="budget")o("Stopped at 100,000 attempts or 5 seconds; no match found.");
    }catch(error){if(alive())o("Mining refused: "+error.message)}finally{if(epoch===generation.current){Me.current=false;Y(false)}}
  },[f,u,T,V,g,G,I,Ke,o])`);
  miner = local(miner, 'pe', 'value=>GCW.copyText(value,o,"Copied!")');
  miner = once(miner, 'X.useEffect(()=>()=>{Me.current=!1},[])', 'X.useEffect(()=>()=>{generation.current++;Me.current=false},[])');
  miner = once(miner, 'onClick:()=>Le([])', 'onClick:()=>{K();Le([])}');
  miner = once(miner, 'Real brute-force miner: generates random strings until the output matches your target pattern', 'Bounded educational text/hash search: at most 100,000 attempts or 5 seconds; not key generation or a funds wallet');
  patches.set('rp', miner);
  let app = get('dp');
  app = once(app, 'const[o,f]=X.useState(null)', 'const[o,f]=X.useState(()=>gcwInitialTool())');
  app = once(app, 'X.useState(()=>{try{const _=localStorage.getItem("gcwizard_favorites");if(_)return JSON.parse(_)}catch{}return["caesar","word-value","coord-convert","morse","scratchpad","vanity-miner"]})', 'X.useState(()=>{try{const rows=JSON.parse(localStorage.getItem("gcwizard_favorites")||"null");if(Array.isArray(rows)&&rows.length<=26&&rows.every(id=>GCW_TOOL_IDS.includes(id)))return [...new Set(rows)]}catch{}return ["caesar","word-value","coord-convert","morse","scratchpad","vanity-miner"]})');
  app = once(app, '[L,G]=X.useState(null);', '[L,G]=X.useState(null);X.useEffect(()=>{const listener=()=>f(gcwInitialTool());window.addEventListener("hashchange",listener);return()=>window.removeEventListener("hashchange",listener)},[]);');
  app = local(app, 'E', 'id=>{location.hash=id?"tool="+encodeURIComponent(id):"";f(id);u(false);window.scrollTo({top:0,behavior:"smooth"})}');
  app = once(app, 'n.jsx("main",{className:', 'n.jsx("main",{"data-gcw-tool":o||"home",className:'); patches.set('dp', app);
  const boot = 'Gh.createRoot(document.getElementById("root")).render(n.jsx(X.StrictMode,{children:n.jsx(dp,{})}));';
  const js = once(patchBindings(snapshot, patches), boot, `const GcwNotesToolbar=(${createGcwNotesToolbar.toString()})(X,GCW,utilityDownload);\n${boot}`);
  const ast = parse(js, { ecmaVersion: 'latest', sourceType: 'module' });
  const unsafe = [];
  function walk(node) { if (!node || typeof node !== 'object') return; if ((node.type === 'CallExpression' || node.type === 'NewExpression') && node.callee.type === 'Identifier' && ['eval','Function','fetch','XMLHttpRequest','WebSocket'].includes(node.callee.name)) unsafe.push(node.callee.name); for (const value of Object.values(node)) if (Array.isArray(value)) value.forEach(walk); else if (value && typeof value === 'object') walk(value); }
  walk(ast); if (unsafe.length) throw Error('Unsafe GCW execution boundary survived: ' + unsafe.join(','));
  return `const GCW=(${createGcwCore.toString()})();\nconst GCW_TOOL_IDS=${JSON.stringify(GCW_TOOL_IDS)};\nlet gcwNotesSession=null;\nfunction gcwInitialTool(){const id=new URLSearchParams(location.hash.slice(1)).get("tool");return GCW_TOOL_IDS.includes(id)?id:null}\n${utilityDownload.toString()}\n${utilityHtmlDownload.toString()}\n${js}`;
}
export function createGcwBuild() {
  const snapshot = loadSnapshot(GCW_SOURCE), alternate = readFileSync(join(ROOT, GCW_ALTERNATE.file));
  if (alternate.length !== GCW_ALTERNATE.bytes || hash(alternate) !== GCW_ALTERNATE.sha256) throw Error('GCW preserved alternate source changed');
  const script = gcwScript(snapshot);
  const html = standalone({ title: 'GCWizard — restored local review', script, css: snapshot.css, banner: '<p>The complete supplied 26-tool UI, not an official GCWizard build or new public app. Educational ciphers are not modern secret protection. Geometry uses the documented spherical/UTM approximations, not measured GPS or survey certification. Notes stay in memory unless you explicitly export PLAINTEXT JSON; only non-secret favorites persist. App HTML exports exclude session notes. Publication rights, independent security and native acceptance remain open.</p>' });
  const receipt = { schema: 'supplied-utility-local-restoration/1', utility: 'gcwizard', source: GCW_SOURCE, alternate: GCW_ALTERNATE, choice: 'Both preserved variants declare the same 26 tool IDs. The one-document offline export is used instead of the concatenated standalone/cheat-sheet export; no timestamp/official-version claim.', toolIds: GCW_TOOL_IDS, originalSourceModified: false, review: ['Full original React/tool/style payload retained; fresh root replaces captured DOM.', 'Fonts, beacon, preload fetch, unsafe formula eval and fake SHA-256 fallback removed.', 'Negative Caesar/affine, Playfair pairing, coordinate carry/midpoint/UTM, exact radix and factorization bounds repaired.', 'Explicit session-only scratchpads and validated plaintext JSON import/export; legacy storage read only after button consent.', 'Epoch-checked bounded miner, UTF-8 MD5 and real fail-closed SHA-256; clipboard failures do not report success.', 'Self HTML export excludes runtime DOM and session data.'], outputs: { 'index.html': { bytes: Buffer.byteLength(html), sha256: hash(html) } }, acceptance: { localRuntimeTests: 'Run tests/gcw-restoration.test.mjs and tests/gcw-restoration-browser.mjs separately; a builder is not runtime evidence.', publicCatalogAdded: false, native: false, redistributionRightsVerified: false, independentSecurityAudit: false } };
  return new Map([['index.html', html], ['provenance.json', JSON.stringify(receipt, null, 2) + '\n']]);
}
