import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parse as parseJs } from 'acorn';
import { parse as parseHtml } from 'parse5';
import { buildSync } from 'esbuild';
import { compile } from 'tailwindcss';
import { ROOT, hash, once } from './common.mjs';
import { ACME_SOURCE, ACME_TOOL_REVIEW, readInertAcmeValue, verifyAcmeSource, inspectAcmeReview } from './acme-review.mjs';
import { SUITE_LIMITS } from './acme-suite-core.mjs';
export { ACME_SOURCE };
const LOCK = 'tools/utility-restoration/acme-dependencies.lock.json';
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c').replace(/\u2028/gu, '\\u2028').replace(/\u2029/gu, '\\u2029');
const b64 = text => createHash('sha256').update(text).digest('base64');
const options = Object.freeze({ bundle: true, write: false, platform: 'browser', format: 'iife', target: 'es2022', charset: 'ascii', minify: true, legalComments: 'inline', sourcemap: false, metafile: true, logLevel: 'silent', define: { 'process.env.NODE_ENV': '"production"' } });
const SUMMARIES = Object.freeze({ phoon: 'Illustrative mean Moon phase / ASCII and CSS silhouettes, not an ephemeris.', globe: 'Fixed ASCII / visual illustration with manual shading, not solar geometry.', e: 'Three bounded memory-first buffers, supported editing keys and explicit plaintext files.', bigcal: 'Gregorian 78-column ASCII calendar, dated memory notes and real plaintext files.', closest_fractions: 'Exact best-denominator fraction, including semiconvergents.', factor: 'Exact bounded factorization worker; cancel, trial limit and hard deadline.', texttohtml: 'Escaped inert HTML and structural DeCSS source text (not sanitization).', text_manipulators: 'Stored toy shuffle, lines/paragraphs/Unicode, real binary bytes and literal highlights.', country: 'Finite supplied verse/chorus text pools; no audio or authenticated upstream grammar.', c_otto_c: 'Unicode literal palindrome check; supplied sample unverified, no C execution.', saytime: 'Local device clock and optional browser-reported local English voice.', x11_doodles: 'Stopped-by-default bounded Canvas ants/blocks/circles, not literal X11 ports.', timedate: 'Monotonic countdown, civil-day arithmetic and strict ISO parsing/refusal.', securepage: 'REFUSED: supplied Base64/password embedding was not encryption. No secrets.', postscript_hacks: 'Fixed safe SVG novelty art, not PostScript, certified signs or credentials.', http_servers: 'Validated local configuration TEXT; offline server / http_ping execution refused.', quine: 'Inert supplied samples and pristine session-free offline suite download.' });

/** Parses immutable bytes as DATA. Retains catalog/card/list/header/router and
 * main shell presentation; every operation uses an authored reviewed adapter. */
export function extractAcmeSuite() {
  const bytes = readFileSync(join(ROOT, ACME_SOURCE.file)); verifyAcmeSource(bytes);
  // parse5 has parent pointers: extractFromHtml deliberately walks children only.
  return extractFromHtml(bytes, parseHtml(bytes.toString('utf8')));
}
function extractFromHtml(bytes, document) {
  const nodes = []; const visit = n => { nodes.push(n); for (const child of n.childNodes || []) visit(child); }; visit(document);
  const scripts = nodes.filter(n => n.tagName === 'script'), module = scripts.find(n => n.attrs.some(a => a.name === 'type' && a.value === 'module'));
  if (!module || scripts.length !== 2 || nodes.filter(n => n.tagName === 'style').length !== 2) throw Error('ACME pinned complete script/two-style layout drift.');
  const code = module.childNodes.map(n => n.value || '').join(''), ast = parseJs(code, { ecmaVersion: 'latest', sourceType: 'module' });
  const bindings = new Map(ast.body.filter(n => n.type === 'VariableDeclaration').flatMap(n => n.declarations).map(n => [n.id.name, n.init]));
  const get = name => { const node = bindings.get(name); if (!node) throw Error('ACME reviewed binding drift: ' + name); return code.slice(node.start, node.end); };
  const declarations = name => bindings.get(name).body.body[0].declarations;
  const registry = readInertAcmeValue(bindings.get('We'));
  if (registry.length !== 23 || registry.some((r, i) => r.id !== ACME_TOOL_REVIEW[i].id)) throw Error('ACME complete registry coverage drift.');
  const categories = bindings.get('Fh').elements.map(row => readInertAcmeValue(row.properties.find(p => p.key.name === 'name').value));
  const data = {
    registry, reviews: ACME_TOOL_REVIEW, lyrics: declarations('ap').filter(d => d.init.type === 'ArrayExpression').map(d => readInertAcmeValue(d.init)),
    globe: readInertAcmeValue(declarations('Wb').find(d => d.id.name === 'j').init),
    palindromeSample: readInertAcmeValue(declarations('np')[0].init),
    quines: readInertAcmeValue(declarations('dp').find(d => d.id.name === 'C').init.object),
    textExample: readInertAcmeValue(declarations('tp')[1].init.arguments[0]), cssExample: readInertAcmeValue(declarations('tp')[2].init.arguments[0]),
  };
  if (data.lyrics.map(p => p.length).join(',') !== '7,7,4,4,4,4' || Object.keys(data.quines).join(',') !== 'c,js,py,html5') throw Error('ACME retained literal payload drift.');
  let header = get('Vb');
  header = once(header, 'n.jsxs("div",{onClick:C,', 'n.jsxs("button",{type:"button","aria-label":"Suite home",onClick:C,');
  header = once(header, 'type:"text",value:o,', 'id:"suite-search","aria-label":"Search catalog and supplied manuals",maxLength:240,type:"text",value:o,');
  header = once(header, 'onClick:()=>k(""),', '"aria-label":"Clear catalog search",onClick:()=>k(""),');
  header = once(header, 'value:T,onChange:x=>d(x.target.value),', '"aria-label":"Session theme",value:T,onChange:x=>d(x.target.value),');
  header = once(header, 'title:"Download Standalone HTML Bundle (Quine)"', '"aria-label":"Download pristine offline suite",title:"Download pristine offline suite (no session state)"');
  header = once(header, 'Classic Unix & X11 Utilities Remastered', 'Local adaptation · not official Unix / X11 ports');
  let cards = get('Zb');
  cards = once(cards, 'className:"bg-neutral-900 border border-neutral-800 hover:border-neutral-600', '"data-tool":o.id,className:"bg-neutral-900 border border-neutral-800 hover:border-neutral-600');
  cards = once(cards, 'onClick:C=>d(o.id,C),', '"aria-label":(T?"Remove favorite ":"Add favorite ")+o.name,"aria-pressed":T,onClick:C=>d(o.id,C),');
  cards = once(cards, '"Launch App "', '"Open local panel "');
  cards = once(cards, 'title:"View Manual Page"', '"aria-label":"View supplied manual for "+o.name,title:"View supplied manual"');
  let list = get('Jb');
  list = once(list, 'onClick:()=>k(o.interactiveComponent?"app":"man"),', '"data-tool":o.id,');
  list = once(list, 'n.jsx("h3",{', 'n.jsx("button",{type:"button",onClick:()=>k(o.interactiveComponent?"app":"man"),');
  list = once(list, 'children:"live"', 'children:"local panel"');
  list = once(list, 'onClick:j=>d(o.id,j),', '"aria-label":(T?"Remove favorite ":"Add favorite ")+o.name,"aria-pressed":T,onClick:j=>d(o.id,j),');
  list = once(list, 'title:"View man page"', '"aria-label":"View supplied manual for "+o.name,title:"View supplied manual"');
  let route = get('fp');
  route = once(route, '=>{const[d,j]', '=>{const copy=Adapters.useAcmeTool();E.useEffect(()=>{document.getElementById("route-heading")?.focus()},[o.id]);const[d,j]');
  route = once(route, 'w=()=>{navigator.clipboard.writeText(o.manPageContent),M(!0),setTimeout(()=>M(!1),2e3)}', 'w=()=>copy.copy(o.manPageContent)');
  route = once(route, 'children:[n.jsxs("div",{className:"bg-neutral-900 border-b', '"data-current-route":o.id,children:[n.jsx(Adapters.RouteNote,{app:o}),n.jsxs("div",{className:"bg-neutral-900 border-b');
  route = once(route, 'n.jsx("h2",{', 'n.jsx("h2",{id:"route-heading",tabIndex:-1,');
  for (const tab of ['app', 'man', 'specs']) route = once(route, `onClick:()=>j("${tab}"),`, `"aria-pressed":d===${json(tab)},onClick:()=>j("${tab}"),`);
  for (const [before, after] of [
    ['HTML5 Interactive', 'Local panel / limitations'], ['" ACME Man Page"', '" Supplied manual (unverified)"'], ['ACME Labs Unix Manual', 'Supplied manual — unverified archive text'], ['Historical Specs & Technical Details', 'Supplied history / claims (unverified)'], ['Application Full Overview', 'Unverified supplied overview'], ['Original Release Era', 'Supplied era label (unverified)'], ['ACME Labs classic software distribution', 'Not an authenticated distribution/version claim'], ['About ACME Labs Software Philosophy', 'Adapter and release boundaries'],
    ["Jef Poskanzer's software utilities became legendary throughout the 1990s and 2000s for their strict adherence to zero bloat, unassailable stability, and brilliant algorithmic simplicity. From early X11 windowing graphics to high-speed web servers like thttpd, ACME code continues to power internet infrastructure worldwide.", 'All supplied registry/manual/history data is retained as inert unverified text. Local operations are authored bounded adaptations, not complete original Unix/X11/native ports. Manual-only and refused capabilities are not implemented tools.'],
    ['License: BSD / Freeware', 'Original-app redistribution rights: UNVERIFIED'], ['HTML5 Remaster Fully Tested', 'Independent security / public / native gates OPEN'], ['Origin: https://acme.com/software/', 'Supplied unverified path lead: https://acme.com/software/'], ['href:`https://acme.com/software/${o.id}/`', 'href:"https://acme.com/software/"'], ['View original at acme.com ', 'Open supplied archive lead (external) '],
  ]) route = once(route, before, after);
  const shellNode = bindings.get('vp'), returned = shellNode.body.body.find(n => n.type === 'ReturnStatement').argument;
  let view = code.slice(returned.start, returned.end);
  view = once(view, 'k&&n.jsx(xp,{onComplete:Je}),', '');
  view = once(view, 'n.jsx(fp,{app:Pe,onBack:()=>w(null),defaultTab:x})', 'n.jsx(fp,{app:Pe,onBack:()=>w(null),defaultTab:x},Pe.id)');
  view = once(view, 'n.jsxs("select",{value:Z,', 'n.jsxs("select",{"aria-label":"Catalog sort order",value:Z,');
  view = once(view, 'onClick:()=>M(u.name),', '"data-category":u.name,"aria-pressed":C===u.name,onClick:()=>M(u.name),');
  for (const [before, after] of [
    ["Explore Jef Poskanzer's Legendary ", 'Explore the supplied '], ['" Software Catalog"', '" local review catalog"'],
    ['Over 30 years of impeccable Unix stream filters, X11 root window animations, ultra-fast web servers (thttpd), and brilliant bignum algorithms—all ported directly into interactive HTML5 sandbox components.', 'Retained catalog, local tools and unverified manuals. 23 registry rows / 17 routed panels / six manual-only rows; explicit refusals and illustrative demos are not complete Unix, X11, server or security ports.'],
    ['⚡ Zero bloat', 'Session memory only'], ['🔒 Client-side', 'Explicit plaintext files'], ['SYSTEM SPECS', 'ADAPTER SCOPE'], ['Host:', 'Mode:'], ['className:"text-white",children:"acme.com"', 'className:"text-white",children:"Offline local review"'], ['children:"HTML5/WebOS"', 'children:"Browser, not an OS"'], ['Apps total:', 'Registry rows:'], ['Interactive:', 'Routed panels:'], ['Sandbox:', 'Security audit:'], ['children:"Active"', 'children:"NOT performed"'], ['" utilities"', '" registry rows"'], ['children:"HTML5 Port"', 'children:"Unofficial local adaptation"'], ['Based on classic code by Jef Poskanzer', 'Supplied source attribution unverified; not official ACME software'],
  ]) view = once(view, before, after);
  const prelude = `const {notify:o}=pp();const[d,j]=E.useState(""),[C,M]=E.useState("All"),[O,w]=E.useState(null),[x,H]=E.useState("app"),[p,b]=E.useState("solaris"),[L,X]=E.useState(false),[q,$]=E.useState(false),[G,K]=E.useState([]),[Y,P]=E.useState([]),[se,F]=E.useState(false),[Z,Te]=E.useState("default"),[Ae,pt]=E.useState("grid");
E.useEffect(()=>{const key=u=>{if((u.metaKey||u.ctrlKey)&&u.key.toLowerCase()==="k"){u.preventDefault();$(v=>!v)}else if(u.key==="Escape"&&O&&!q&&!L)w(null)};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[O,q,L]);
const Be=(id,event)=>{event.stopPropagation();if(!We.some(row=>row.id===id))return;K(old=>old.includes(id)?old.filter(value=>value!==id):[...old,id]);o("Session favorite changed; not persisted.")};
const I=(id,tab)=>{if(!We.some(row=>row.id===id))return;w(id);H(tab);P(old=>[id,...old.filter(value=>value!==id)].slice(0,6));window.scrollTo(0,0)};
const Ie=E.useMemo(()=>{const query=d.toLowerCase(),rows=We.filter(row=>(C==="All"||row.category===C)&&(!se||G.includes(row.id))&&(!d||[row.id,row.name,row.shortDesc,row.manPageContent,...row.tags].some(value=>value.toLowerCase().includes(query))));if(Z==="name")rows.sort((a,b)=>a.name.localeCompare(b.name,"en"));else if(Z==="year")rows.sort((a,b)=>(a.originalYear||"9999").localeCompare(b.originalYear||"9999","en"));else if(Z==="category")rows.sort((a,b)=>a.category.localeCompare(b.category,"en"));return rows},[C,d,se,G,Z]);
const Pe=We.find(row=>row.id===O),_=Y.map(id=>We.find(row=>row.id===id)).filter(Boolean),B=We.filter(row=>row.interactiveComponent).length,pe=Adapters.useSelfDownload();
const be=theme=>theme==="cyber"?"bg-neutral-950 text-cyan-100":theme==="retro-amber"?"bg-black text-amber-500":theme==="modern-dark"?"bg-zinc-950 text-zinc-100":"bg-neutral-950 text-neutral-100";`;
  const aliases = ACME_TOOL_REVIEW.filter(r => r.binding).map((r, i) => `${r.binding}=Adapters.${['Phoon','Globe','Editor','BigCal','Fractions','Factor','TextHtml','TextTools','Country','Palindrome','SayTime','Doodles','TimeDate','SecurePage','VectorHacks','HttpTools','Quine'][i]}`).join(',');
  const adapted = registry.map(row => ({ ...row, suppliedShortDesc: row.shortDesc, shortDesc: SUMMARIES[row.id] || 'Manual only — not implemented. Supplied unverified source text retained.' }));
  const retained = `const We=${json(adapted)},Fh=${json(categories.map(name => ({ name, count: name === 'All' ? registry.length : registry.filter(r => r.category === name).length })))};\nconst Vb=${header},Zb=${cards},Kb=${get('Kb')},Jb=${list};\nconst ${aliases},mp=Adapters.About,hp=Adapters.Palette,bp=Adapters.BackToTop,pp=Adapters.useNotice;\nconst fp=${route};\nconst vp=()=>{${prelude}\nreturn ${view}};`;
  parseJs(retained, { ecmaVersion: 'latest', sourceType: 'module' });
  if (/localStorage|sessionStorage|dangerouslySetInnerHTML|setTimeout|documentElement\.outerHTML|btoa\(/u.test(retained)) throw Error('An unreviewed original side effect survived shell adaptation.');
  return { data, retained, moduleSha256: hash(code), retainedBindings: ['Vb','Zb','Kb','Jb','fp','vp'], originalStyles: nodes.filter(n => n.tagName === 'style').map(n => ({ bytes: Buffer.byteLength(n.childNodes[0]?.value || ''), sha256: hash(n.childNodes[0]?.value || '') })) };
}

export function verifyAcmeHostToolchain(expected = JSON.parse(readFileSync(join(ROOT, 'tools/utility-restoration/acme-host-toolchain.lock.json'), 'utf8'))) {
  if (process.env.ESBUILD_BINARY_PATH) throw Error('An overridden host compiler binary is not accepted.');
  if (expected.schema !== 'acme-host-toolchain-lock/1' || process.platform !== expected.platform || process.arch !== expected.arch) throw Error('This ACME host platform has no adopted binary identity/notice lock; review it before building.');
  const root = 'node_modules/@esbuild/linux-x64', notice = 'node_modules/esbuild/LICENSE.md';
  const paths = [root + '/README.md', root + '/bin/esbuild', root + '/package.json', notice].sort();
  if (JSON.stringify(expected.files.map(row => row.path)) !== JSON.stringify(paths)) throw Error('ACME host input coverage drift.');
  const npm = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8')), pinned = npm.packages[root], installed = JSON.parse(readFileSync(join(ROOT, root, 'package.json'), 'utf8'));
  if (installed.name !== expected.package.name || pinned.version !== expected.package.version || installed.version !== pinned.version || pinned.integrity !== expected.package.integrity || pinned.resolved !== expected.package.resolved || installed.license !== 'MIT' || npm.packages['node_modules/esbuild'].version !== installed.version) throw Error('ACME host package-lock/version/notice drift.');
  for (const row of expected.files) { const bytes = readFileSync(join(ROOT, row.path)); if (row.bytes !== bytes.length || row.sha256 !== hash(bytes)) throw Error('ACME host binary/source identity lock mismatch: ' + row.path); }
  return expected;
}

export async function bundleAcmeSuite() {
  verifyAcmeHostToolchain(); // Before the first native buildSync call; never fetch/install or refresh a lock here.
  const snapshot = extractAcmeSuite();
  const worker = buildSync({ ...options, absWorkingDir: ROOT, entryPoints: ['tools/utility-restoration/acme-suite-worker.mjs'] });
  const host = buildSync({ ...options, absWorkingDir: ROOT, platform: 'node', stdin: { resolveDir: ROOT, sourcefile: 'acme-host-tool-inputs.mjs', contents: 'export {compile} from "tailwindcss";export {parse} from "acorn";' } });
  const cssRoot = join(ROOT, 'node_modules/tailwindcss'), cssInputs = ['node_modules/tailwindcss/index.css'];
  const compiler = await compile(readFileSync(join(cssRoot, 'index.css'), 'utf8'), { base: cssRoot, loadStylesheet: async (id, base) => { const path = resolve(base, id); if (!['theme.css','preflight.css','utilities.css'].some(file => path === join(cssRoot, file))) throw Error('Unexpected ACME CSS import.'); cssInputs.push(relative(ROOT, path)); return { path, base: cssRoot, content: readFileSync(path, 'utf8') }; } });
  // No runtime/JIT Tailwind or original compiled stylesheet. Only literal class
  // candidates from the reviewed retained shell and authored JSX are compiled.
  const cssCandidates = new Set(), texts = [snapshot.retained, readFileSync(join(ROOT, 'tools/utility-restoration/acme-suite-runtime.jsx'), 'utf8')];
  for (const text of texts) for (const candidate of text.split(/[\s"'`{}$?,;=<>]+/u)) if (candidate.length < 160 && /^[!a-zA-Z0-9_\[\]#%().:\/\\-]+$/u.test(candidate)) cssCandidates.add(candidate);
  const css = compiler.build([...cssCandidates].sort()) + '\n' + readFileSync(join(ROOT, 'tools/utility-restoration/acme-suite.css'), 'utf8');
  const entry = `import E from 'react';import * as n from 'react/jsx-runtime';import * as Adapters from './tools/utility-restoration/acme-suite-runtime.jsx';import {${Object.keys(ICON_IMPORTS).join(',')}} from './tools/utility-restoration/acme-icons.mjs';\n${snapshot.retained}\nconst pristine=Adapters.captureAcmePristine(document);Adapters.startSuite(vp,${json(snapshot.data)},{workerCode:${json(worker.outputFiles[0].text)},notices:__ACME_NOTICES__,references:__ACME_REFERENCES__,pristine});`;
  // A first inert bundle resolves the precise dependency graph. Full notices are
  // inserted only after the explicit exact-source lock has been verified.
  const graph = buildSync({ ...options, absWorkingDir: ROOT, stdin: { resolveDir: ROOT, sourcefile: 'acme-adapted-entry.mjs', contents: entry.replace('__ACME_NOTICES__', '""').replace('__ACME_REFERENCES__', '""') } });
  return { snapshot, css, entry, workerCode: worker.outputFiles[0].text, inputs: [...new Set([...Object.keys(graph.metafile.inputs), ...Object.keys(worker.metafile.inputs), ...Object.keys(host.metafile.inputs), ...cssInputs, 'node_modules/esbuild/lib/main.js'])].filter(p => p.startsWith('node_modules/')).sort() };
}
// The names are the retained shell's original aliases; paths use legitimate
// exact Lucide modules, not bundled original runtime/icon code.
const ICON_IMPORTS = Object.freeze({ Kl:1,zn:1,Dr:1,o0:1,d0:1,ai:1,kr:1,li:1,Da:1,Hr:1,_r:1,Oa:1,Dn:1,Ur:1,Zl:1,On:1,kn:1,ei:1,qr:1,Lr:1,ti:1,Yr:1,Or:1,_n:1,r0:1,ox:1,Ht:1,Ut:1,l0:1,Vx:1,s0:1,$x:1,Fx:1 });
function packageRoot(file) { let dir = dirname(join(ROOT, file)); while (dir.startsWith(join(ROOT, 'node_modules'))) { try { const p = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')); if (p.name && p.version) return relative(ROOT, dir); } catch (error) { if (error.code !== 'ENOENT') throw error; } dir = dirname(dir); } throw Error('Unowned ACME dependency source: ' + file); }
/** Explicit source/notice review helper, never a build-time lock writer. */
export function inspectAcmeDependencies(bundles) {
  const npmLock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8')), files = new Set(bundles.inputs), packages = [];
  const roots = [...new Set(bundles.inputs.map(packageRoot))].sort();
  for (const root of roots) {
    const metadata = JSON.parse(readFileSync(join(ROOT, root, 'package.json'), 'utf8')), pinned = npmLock.packages[root];
    if (!pinned?.integrity || pinned.version !== metadata.version || !['MIT','ISC','BSD-2-Clause','BSD-3-Clause'].includes(metadata.license)) throw Error('ACME dependency source/license needs review: ' + root);
    const licenses = readdirSync(join(ROOT, root)).filter(name => /^(?:(?:licen[cs]e|copying)(?:[. -].*)?|authors)$/iu.test(name)).map(name => root + '/' + name);
    if (!licenses.length) throw Error('Missing ACME full dependency notice: ' + root);
    for (const path of [root + '/package.json', ...licenses]) files.add(path);
    packages.push({ root, name: metadata.name, version: metadata.version, license: metadata.license, integrity: pinned.integrity, resolved: pinned.resolved, licenses });
  }
  const supplementalNotices = ['tools/utility-restoration/notices/feather-MIT.txt', 'tools/utility-restoration/notices/acorn-AUTHORS.txt'];
  supplementalNotices.forEach(p => files.add(p));
  return { schema: 'acme-dependency-lock/1', scope: 'Exact adopted runtime/worker npm JS, host JS/CSS compiler inputs and full notices. Not original embedded/CDN byte equality, original-app rights, a complete host/native-binary or independent security/vulnerability audit. Separate exact linux-x64 host binary/SRI identity controls do not establish a complete native source/third-party audit.', packages, supplementalNotices,
    files: [...files].sort().map(path => { const bytes = readFileSync(join(ROOT, path)); return { path, bytes: bytes.length, sha256: hash(bytes) }; }) };
}
export function verifyAcmeDependencies(bundles, expected = JSON.parse(readFileSync(join(ROOT, LOCK), 'utf8'))) {
  const actual = inspectAcmeDependencies(bundles);
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw Error('ACME exact dependency/notice source lock mismatch; no CDN or automatic lock fallback.');
  const notices = expected.packages.map(p => p.name + ' ' + p.version + ' · ' + p.license + '\n' + p.licenses.map(path => readFileSync(join(ROOT, path), 'utf8')).join('\n')).join('\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n') + '\n\nSupplemental notices: Feather MIT (acknowledged Lucide portions) and Acorn contributor list referenced by its MIT notice:\n' + expected.supplementalNotices.map(path => path + '\n' + readFileSync(join(ROOT, path), 'utf8')).join('\n\n');
  return { lock: expected, notices };
}
export async function createAcmeBuild() {
  const review = inspectAcmeReview(), bundles = await bundleAcmeSuite(), { lock, notices } = verifyAcmeDependencies(bundles);
  const references = readFileSync(join(ROOT, 'tools/utility-restoration/acme-source-review.json'), 'utf8');
  const entry = bundles.entry.replace('__ACME_NOTICES__', json(notices)).replace('__ACME_REFERENCES__', json(references));
  const script = buildSync({ ...options, absWorkingDir: ROOT, stdin: { resolveDir: ROOT, sourcefile: 'acme-adapted-entry.mjs', contents: entry } }).outputFiles[0].text;
  parseJs(script, { ecmaVersion: 'latest', sourceType: 'script' });
  if (/<\/script/iu.test(script) || /<\/style|@import|url\s*\(/iu.test(bundles.css)) throw Error('ACME raw-text delimiter / CSS resource refused.');
  const policy = `default-src 'none'; script-src 'sha256-${b64(script)}'; script-src-attr 'none'; worker-src blob:; connect-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src 'none'; object-src 'none'; frame-src 'none'; media-src 'none'; base-uri 'none'; form-action 'none'`;
  const output = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ACME suite — local adaptation / review only</title><style>${bundles.css}</style></head><body><div id="root"></div><script type="module">${script}</script></body></html>\n`;
  if (Buffer.byteLength(output) > SUITE_LIMITS.selfBytes) throw Error('ACME suite exceeds its 16 MiB offline export bound.');
  const authored = ['acme.mjs','acme-suite-runtime.jsx','acme-suite-core.mjs','acme-suite-worker.mjs','acme-css-source.mjs','acme-suite.css','acme-icons.mjs','acme-core.mjs','acme-worker.mjs','acme-jobs.mjs','acme-dependencies.lock.json','acme-host-toolchain.lock.json','acme-source-review.json'];
  const provenance = { schema: 'utility-local/1', utility: 'acme-suite', sources: [ACME_SOURCE], originalExecuted: false, adaptedSuiteImplemented: true,
    selection: 'Complete 23-row registry / 17 routes / six manual-only rows, retained header/cards/list/route manual-history/main shell and literal data. Original dependency leads, compiled CSS, unsafe operations, fake boot/About claims, implicit storage and mutable-DOM export are not executed. Legitimate local runtime plus authored bounded operation/modal/lifecycle/file adapters; refusals are not implemented security/network/native tools.',
    retainedBindings: bundles.snapshot.retainedBindings, sourceModuleSha256: bundles.snapshot.moduleSha256, sourceRegions: review.inlineModule.regions, originalStyles: bundles.snapshot.originalStyles,
    dependencies: lock.packages, dependencySourceLock: { file: LOCK, sha256: hash(readFileSync(join(ROOT, LOCK))) },
    hostToolchainIdentity: { file: 'tools/utility-restoration/acme-host-toolchain.lock.json', sha256: hash(readFileSync(join(ROOT, 'tools/utility-restoration/acme-host-toolchain.lock.json'))), scope: 'Exact linux-x64 native package/binary SRI/member identity; not native source reproducibility or independent audit.' },
    authoredInputs: Object.fromEntries(authored.map(name => [name, hash(readFileSync(join(ROOT, 'tools/utility-restoration', name)))])),
    limits: SUITE_LIMITS, worker: { deadlineMilliseconds: 4000, bytes: Buffer.byteLength(bundles.workerCode), sha256: hash(bundles.workerCode) },
    outputs: { 'index.html': { bytes: Buffer.byteLength(output), sha256: hash(output) } },
    acceptance: { localReviewOnly: true, originalExecuted: false, publicCatalogAdded: false, redistributionRightsVerified: false, independentSecurityAudit: false, fullUpstreamPort: false, nativeAcceptance: false, originalDependencyByteEquality: false, actualServerExecuted: false, encryptionImplemented: false, manualOnlyRowsImplemented: false } };
  return new Map([['index.html', output], ['provenance.json', JSON.stringify(provenance, null, 2) + '\n']]);
}
