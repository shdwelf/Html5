#!/usr/bin/env node
/** Reviewed local apps and ONE original tabbed suite. Legacy wallet brands are aliases, not unique restorations. */
import { createHash } from 'node:crypto';
import { CYBERVAULT_COMPANIONS, createCybervaultCompanionFiles, companionReceipt, isGeneratedCybervaultOutput } from './lib/cybervault-companions.mjs';
import { prepareEbookBrowserDependencies } from './lib/ebook-browser-dependencies.mjs';
import { repairNatalComponent, NATAL_HELPERS, NATAL_STYLES } from './lib/cybervault-natal.mjs';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { createWorkbenchFiles, repairSymbol, WORKBENCH_SOURCE, WORKBENCH_SHA256 } from './lib/haiku-workbench.mjs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { zipSync } from '../vendor/fflate/index.mjs';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const hash = (value) => createHash('sha256').update(value).digest('hex');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
export const RESTORED_APPS = Object.freeze([
  { slug: 'network-topology', name: 'Network Topology', source: 'apps/network-topology-scanner (1).html', sha256: 'a4e4341d6dffa675ab5ab85ff5946f4ed526b60e00263e9301da1e919c6031ca', family: 'network', description: 'Local topology from imported JSON/Nmap evidence; schematic graph, port observations and real SVG/JSON exports. No LAN scanning or guessed devices.' },
  { slug: 'netscope', name: 'NetScope', source: 'apps/netscope.html', sha256: '5348549f5dfd7c030a354675d2db63362b6ef4e176687686f93f6d23c3f984ed', family: 'network', description: 'Exact local IPv4/IPv6 subnet detective, gateway membership and imported observations. No Nmap execution, browser port-state inference or bypass claims.' },
  { slug: 'cybervault', name: 'Cybervault — Local Desktop', source: 'apps/cybervault-1781736948866.html', sha256: '05abf152e2b856ddca71d01cfad13ef1a0df026e46db8030e09eec0163dbca99', family: 'desktop', description: 'Working desktop opens the complete original Haiku Workbench, with art, fantasy cards, Fridge Magnets, Files, Cryptomonopoly and Banano Lab bundled offline. Notes and spreadsheet remain; unavailable external services are explicitly gated.' },
  { slug: 'haiku-workbench', name: 'Haiku Workbench — Gen2 Tabbed Suite', source: WORKBENCH_SOURCE, sha256: WORKBENCH_SHA256, family: 'suite', description: 'One original tabbed app: Ensō Forge, Art Studio + fantasy card mint, Cryptomonopoly, Fridge Magnets, Files and Poetry. Adds bounded mnemonic research and vector-tested offline Banano derivation; real exports/imports, not separate branded clones. Not for funds.' },
]);
export const LEGACY_WALLET_ALIASES = Object.freeze([
  { slug: 'zen-wallet', name: 'Zen Wallet — Research Only', source: 'apps/Zen_Walletv1.html', sha256: 'ce2d08025444eff68116290641841fb2c69d5f4d013162abada05ba9cdd08f8c', family: 'wallet', description: 'Research-only, bounded BIP-39 haiku search and authenticated encrypted-file exchange. Canonical bundled wordlist; no cookies or secret persistence. Not for funds.' },
  { slug: 'bip39-haiku', name: 'BIP-39 Haiku — Research Only', source: 'apps/HAIKU_WALLETv3.html', sha256: 'a1e97aa8a5c83cef3efa8cf51c9c5d51983e1b87b8e0ef95b9337013fc3cc1de', family: 'wallet', description: 'Standard 12-word checksum experiments with heuristic 5–7–5 filtering, cancellation and encrypted session export. Shared maintained engine, not the legacy wallet build. Not for funds.' },
  { slug: 'haikuie', name: 'Haikuie — Research Only', source: 'apps/HAIKUIEv6.html', sha256: 'a7fd15f9e5cba47f00460a13e54674fd5457ef646f27574d87c887218cdfd95a', family: 'wallet', description: 'Runnable maintained replacement for the broken flattened Haikuie script. Local mnemonic research, fail-closed vault import and memory-only sessions. Not for funds.' },
]);
function replaceOnce(text, before, after) {
  if (text.split(before).length !== 2) throw new Error('Reviewed source patch drift: ' + before.slice(0, 90));
  return text.replace(before, () => after);
}
function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  visit(node);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach((child) => walk(child, visit));
    else if (value && typeof value === 'object') walk(value, visit);
  }
}
const DESKTOP_GATES = Object.freeze({
  Tpe: { title: 'Genealogy is not bundled', message: 'Private family/DNA data is not published by restoring this desktop. Use your separately reviewed private workflow.' },
  Ype: { title: 'Waves is not connected', message: 'No node has been contacted and no balance is known. Random numbers are not account balances. No signing or transaction capability is enabled.' },
  Wpe: { title: 'No live crypto market connection', message: 'Prices and portfolio values are not queried. The imported random-price display is disabled; nothing here is financial evidence.' },
  oye: { title: 'No live stock market connection', message: 'No market provider or trading account is configured. The imported fabricated-price display is disabled.' },
  eye: { title: 'No AI provider connected', message: 'This offline desktop does not call an AI service. The imported canned answer generator is not represented as an assistant connection.' },
  Upe: { title: 'Gopher requires a reviewed backend', message: 'No TCP bridge is configured. This browser cannot contact a gopher server directly; no fake directory is presented as a fetched result.' },
  Ape: { title: 'News is not connected', message: 'Use the separately consented network library edition for live feeds. Restoring this desktop does not authorize provider calls or proxy relays.' },
  aye: { title: 'Z39.50 is not connected', message: 'No Z39.50 backend or catalog account is configured. The imported simulated records are not presented as real search results.' },
});
const LOCAL_COMPONENTS = Object.freeze({ vpe: 'cyberchef', Mpe: 'wikiinajar', Epe: 'yubnub', Jpe: 'network-topology' });
const COMPANION_ROUTES = Object.fromEntries(CYBERVAULT_COMPANIONS.map(app => [app.id, app.slug]));
function companionFrame(slug) {
  return `()=>n.jsx("iframe",{"data-local-companion":${JSON.stringify(slug)},title:${JSON.stringify(CYBERVAULT_COMPANIONS.find(app => app.slug === slug).name)},src:"./companions/${slug}/index.html",className:"h-full w-full border-0 flex-1",style:{minHeight:0},referrerPolicy:"no-referrer"})`;
}
const SUITE_ROUTES = Object.freeze({ haikuWorkbench: 'workbench', ensoGenerator: 'enso', cryptoMonopoly: 'monopoly', haikuMiner: 'research', ianColeman: 'workbench', bananoMiner: 'banano' });
const SUITE_COMPONENTS = Object.freeze({ Dpe: 'enso', Ppe: 'monopoly', Vpe: 'research', Bpe: 'workbench', Fpe: 'banano' });
function suiteFrame(route) {
  return `()=>n.jsx("iframe",{title:"Original tabbed Haiku Workbench",src:"./workbench/index.html#tool=${route}",className:"h-full w-full border-0 flex-1",style:{minHeight:"480px"},referrerPolicy:"no-referrer"})`;
}
function gateComponent({ title, message }) {
  return `()=>n.jsxs("section",{"data-restoration-gate":${JSON.stringify(title)},className:"p-6 text-slate-200 font-sans overflow-auto",children:[n.jsx("p",{className:"text-xs text-lime-300 mb-3",children:"LOCAL DESKTOP / HONEST CAPABILITY GATE"}),n.jsx("h2",{className:"text-xl mb-4",children:${JSON.stringify(title)}}),n.jsx("p",{className:"text-sm text-slate-400",children:${JSON.stringify(message)}})]})`;
}
export function restoreCybervault(source) {
  const module = source.match(/<script type="module"[^>]*>([\s\S]*?)<\/script>/u);
  if (!module) throw new Error('Cybervault module missing.');
  let code = module[1]; const tree = parse(code, { ecmaVersion: 'latest', sourceType: 'module' }), edits = [], found = new Set();
  walk(tree, (node) => {
    if (node.type === 'VariableDeclarator' && DESKTOP_GATES[node.id?.name]) {
      const name = node.id.name; if (found.has(name)) throw new Error('Ambiguous Cybervault component ' + name); found.add(name);
      edits.push({ start: node.init.start, end: node.init.end, value: gateComponent(DESKTOP_GATES[name]) });
    }
    if (node.type === 'VariableDeclarator' && LOCAL_COMPONENTS[node.id?.name]) {
      const name = node.id.name; if (found.has(name)) throw new Error('Ambiguous local companion ' + name); found.add(name);
      edits.push({ start: node.init.start, end: node.init.end, value: companionFrame(LOCAL_COMPONENTS[name]) });
    }
    if (node.type === 'VariableDeclarator' && SUITE_COMPONENTS[node.id?.name]) {
      const name = node.id.name; if (found.has(name)) throw new Error('Ambiguous suite route component ' + name); found.add(name);
      edits.push({ start: node.init.start, end: node.init.end, value: suiteFrame(SUITE_COMPONENTS[name]) });
    }
    if (node.type === 'VariableDeclarator' && node.id?.name === 'Vl') {
      const rows = node.init.elements.map((entry) => Object.fromEntries(entry.properties.map((part) => [part.key.name, part.value.value])));
      for (const app of CYBERVAULT_COMPANIONS) {
        const row = rows.find(row => row.id === app.id);
        if (row) row.name = app.name;
        else rows.push({ id: app.id, name: app.name, icon: app.icon, category: app.category });
      }
      rows.unshift({ id: 'haikuWorkbench', name: 'Haiku Workbench', icon: 'CircleDot', category: 'Art' });
      for (const row of rows) if (row.id === 'bananoMiner') row.name = 'Banano Lab';
      edits.push({ start: node.init.start, end: node.init.end, value: JSON.stringify(rows) });
    }
    if (node.type === 'VariableDeclarator' && node.id?.name === 'upe') {
      found.add('upe'); edits.push({ start: node.init.start, end: node.init.end, value: '({onUnlock:r})=>n.jsxs("main",{className:"min-h-screen bg-slate-950 text-slate-200 p-8 flex flex-col items-center justify-center gap-5 text-center",children:[n.jsx("p",{className:"text-lime-300 text-xs tracking-widest",children:"RESTORED / LOCAL-ONLY DESKTOP"}),n.jsx("h1",{className:"text-4xl font-bold",children:"Cybervault"}),n.jsx("p",{className:"max-w-xl text-slate-400",children:"This is a desktop demo, not authentication, encryption, a wallet or a live network connection. No PIN, biometric or hardware-key credential is requested. Notes stay in memory and are lost when you leave."}),n.jsx("button",{id:"enter-local-desktop",onClick:r,className:"px-6 py-3 bg-lime-300 text-slate-950 rounded-lg font-bold",children:"Enter local desktop"})]})' });
    }
    if (node.type === 'VariableDeclarator' && node.id?.name === 'Ja') {
      const gates = { cyberChef: 'vpe', wikiInAJar: 'Mpe', gedcomViewer: 'Tpe', yubNub: 'Epe', haikuMiner: 'Vpe', ianColeman: 'Bpe', bananoMiner: 'Fpe', wavesExchange: 'Ype', cryptoMarket: 'Wpe', stockMarket: 'oye', traceroute: 'Jpe', aiAssistant: 'eye', gopherTerminal: 'Upe', newsGlobe: 'Ape', z3950: 'aye' };
      const local = new Set(['ensoGenerator', 'cryptoMonopoly', 'dictionary', 'pimTerminal', 'notepad', 'spreadsheet', 'crossword', 'biorhythm', 'natalChart']);
      const shelf = node.init.elements.map((entry) => {
        const row = Object.fromEntries(entry.properties.filter((part) => part.value?.type === 'Literal').map((part) => [part.key.name, part.value.value]));
        if (!gates[row.id] && !local.has(row.id) && !COMPANION_ROUTES[row.id]) throw new Error('Unreviewed desktop shelf entry.');
        const gate = DESKTOP_GATES[gates[row.id]], route = SUITE_ROUTES[row.id];
        return { id: row.id, name: row.id === 'bananoMiner' ? 'Banano Lab' : gate?.title ?? row.name, icon: row.icon, category: row.category, subtitle: route ? 'Tab in the original integrated Haiku Workbench' : gate ? 'Unavailable service / reviewed companion' : 'Local desktop tool', description: route ? 'Opens the existing tab in the single bundled suite. Real local rendering, file exports and imports; no sibling app or remote service is needed. Not for funds.' : gate?.message ?? 'Local desktop tool. Notes are session-only; explicit note exports are plaintext. Games/health/astro are illustrative, not financial or medical measurements.', githubRepo: '', version: 'local', author: 'See provenance.json', isInstalled: true };
      });
      for (const app of CYBERVAULT_COMPANIONS) {
        const entry = { id: app.id, name: app.name, icon: app.icon, category: app.category, subtitle: 'Bundled offline · opens inside this desktop', description: app.description, githubRepo: '', version: 'reviewed local copy', author: 'See companions and provenance.json', isInstalled: true };
        const index = shelf.findIndex(row => row.id === app.id);
        if (index >= 0) shelf[index] = entry; else shelf.push(entry);
      }
      shelf.unshift({ id: 'haikuWorkbench', name: 'Haiku Workbench — Original Tabbed Suite', icon: 'CircleDot', category: 'Entertainment', subtitle: 'One app · original Art / Cards / Magnets / Files tabs', description: 'Original Gen2 suite: Art Studio, fantasy cards, Ensō, Cryptomonopoly, Fridge Magnets and Files. Integrated bounded research and real offline Banano generation. This complete copy is bundled in the archive.', githubRepo: '', version: 'Gen2 + reviewed repairs', author: 'See provenance.json', isInstalled: true });
      edits.push({ start: node.init.start, end: node.init.end, value: JSON.stringify(shelf) });
    }
    if (node.type === 'VariableDeclarator' && node.id?.name === 'cye') walk(node.init, (part) => {
      if (part.type === 'Property' && part.key?.name === 'title' && part.value?.value === 'Export') edits.push({ start: part.value.start, end: part.value.end, value: JSON.stringify('Export plaintext notes (unencrypted)') });
    });
    if (node.type === 'Property' && ['ping', 'tracert'].includes(node.key?.name ?? node.key?.value)) edits.push({ start: node.value.start, end: node.value.end, value: '()=>["Not executed: this local browser desktop cannot run ICMP ping or raw-socket traceroute.","Use Network Topology to inspect imported observations; no synthetic result is shown as real."]' });
  });
  if (found.size !== Object.keys(DESKTOP_GATES).length + Object.keys(SUITE_COMPONENTS).length + Object.keys(LOCAL_COMPONENTS).length + 1) throw new Error('Cybervault capability/working-suite component drift.');
  for (const edit of edits.sort((a, b) => b.start - a.start)) code = code.slice(0, edit.start) + edit.value + code.slice(edit.end);
  code = repairSymbol(code, '_ye', (body) => replaceOnce(replaceOnce(body, '[r,k]=x.useState(!1)', '[r,k]=x.useState(!0)'), 'enabled:!0,timeoutMinutes:2', 'enabled:!1,timeoutMinutes:2'));
  code = repairSymbol(code, 'gye', (body) => {
    body = replaceOnce(body, 'id:"win_appStore",title:"App Store",icon:"PackagePlus",isOpen:!0,isMinimized:!1,isMaximized:!1', 'id:"win_workbench",title:"Haiku Workbench — Original Tabbed Suite",icon:"CircleDot",isOpen:!0,isMinimized:!1,isMaximized:!0');
    body = replaceOnce(body, 'appName:"appStore"}]),[I,N]=x.useState("win_appStore")', 'appName:"haikuWorkbench",customAppUrl:"studio"}]),[I,N]=x.useState("win_workbench")');
    body = replaceOnce(body, 'x.useEffect(()=>{const b=Z=>', 'x.useEffect(()=>{const resize=()=>{if(window.innerWidth<800)f(false)};window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize)},[]);x.useEffect(()=>{const b=Z=>');
    body = replaceOnce(body, 'm=x.useCallback((b,S)=>{const D=h.find', `m=x.useCallback((b,S)=>{const route=${JSON.stringify(SUITE_ROUTES)}[b];if(route){b="haikuWorkbench";S=route}const D=h.find`);
    body = replaceOnce(body, 'if(D){v(D.id);return}const Z=`win_${b}_${Date.now()}`', 'if(D){if(route)y(rows=>rows.map(row=>row.id===D.id?{...row,customAppUrl:route}:row));v(D.id);return}const Z=`win_${b}_${Date.now()}`');
    body = replaceOnce(body, 'case"appStore":return n.jsx(ype,{onLaunchApp:m});', 'case"haikuWorkbench":return n.jsx("iframe",{id:"cybervault-workbench",title:"Original tabbed Haiku Workbench",src:"./workbench/index.html#tool="+encodeURIComponent(b.customAppUrl||"workbench"),className:"w-full h-full flex-1 border-0",style:{minHeight:0},referrerPolicy:"no-referrer"});case"appStore":return n.jsx(ype,{onLaunchApp:m});');
    const cases = CYBERVAULT_COMPANIONS.map(app => `case${JSON.stringify(app.id)}:return (${companionFrame(app.slug)})();`).join('');
    // Intercept every maintained companion before the imported switch cases.
    body = replaceOnce(body, 'switch(b.appName){', 'switch(b.appName){' + cases);
    return body;
  });
  code = replaceOnce(code, '[y,I]=x.useState("bbs")', '[y,I]=x.useState("gui")');
  code = replaceOnce(code, '[g,f]=x.useState(!0),_=180', '[g,f]=x.useState(window.innerWidth>=800),_=180');
  code = replaceOnce(code, 'onClick:()=>g(!0),className:"flex items-center space-x-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg transition cursor-pointer"', 'disabled:!0,title:"External URL importing is disabled; additional apps need source and privacy review.",className:"flex items-center space-x-2 px-4 py-2 text-slate-300 text-xs font-bold border border-slate-600 rounded-xl opacity-70 cursor-not-allowed"');
  code = replaceOnce(code, '"Add to Store from GitHub Action / URL"', '"Additional apps need separate review"');
  code = replaceOnce(code, 'const b=document.documentElement.outerHTML,S=new Blob([`<!DOCTYPE html>${b}`],{type:"text/html"}),D=document.createElement("a");D.href=URL.createObjectURL(S),D.download=`cybervault-${Date.now()}.html`,D.click(),URL.revokeObjectURL(D.href)', 'alert("Runtime HTML export is disabled: it can contain session notes and is not a verified backup. Use the reviewed source/XDC for app code; this desktop retains notes in memory only.")');
  code = replaceOnce(code, 'const le=document.documentElement.outerHTML,R=new Blob([`<!DOCTYPE html>${le}`],{type:"text/html"}),F=document.createElement("a");F.href=URL.createObjectURL(R),F.download=`vault-bbs-${Date.now()}.html`,F.click(),C("Exported HTML5 standalone file.","#0f0")', 'C("Runtime HTML export is disabled: it may expose session notes and is not a verified backup. Use the reviewed app/XDC code instead.","#fa0")');
  code = code.replaceAll('localStorage.', '__restoredStorage.').replaceAll('System Encrypted', 'Screen animation · not encryption').replaceAll('Or use Export HTML5 for offline use.', 'This reviewed desktop is not a verified installable PWA. Use its supplied XDC or reviewed library; session notes are not backed up.')
    .replaceAll('"Export HTML5"', '"About app backups"').replaceAll('"Install"', '"Offline package info"').replaceAll('"Ready"', '"Local entry"');
  code = code.replaceAll('Your physical private keys, genealogy data, news globe subscriptions, and cryptographic passbooks are completely locked in your zero-knowledge active vault.', 'This is a screen animation, not encryption, authentication or a security lock. No financial account, private genealogy data or secret passbook is protected by it.')
    .replaceAll('Secure Vault Lock Status', 'Desktop Status Animation').replaceAll('Cold Status Status', 'Illustrative animation only')
    .replaceAll('Secure Vault App Store', 'Local Desktop App Shelf').replaceAll('Verified standalone GitHub source projects converted into authentic HTML5 web applications', 'Reviewed local apps open inside this desktop. Only unavailable remote/private services have capability notes.')
    .replaceAll('"Lock Vault"', '"Exit demo"').replaceAll('"CPU: "', '"DEMO LOAD: "').replaceAll('"Members Only • "', '"Local demo • "').replaceAll('Instantly Lock Vault & Deauthorize Portal', 'Exit local demo (not an OS security lock)');
  code = repairSymbol(code, 'xye', body => repairNatalComponent(body, replaceOnce));
  code = NATAL_HELPERS + '\nconst __restoredSession=new Map();const __restoredStorage={getItem:k=>__restoredSession.get(k)??null,setItem:(k,v)=>__restoredSession.set(k,String(v))};\n' + code;
  parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  // Do not run HTML regexes over the compiled JS: it contains HTML template
  // literals of its own. Restore the reviewed module only after shell edits.
  const moduleSlot = '__REVIEWED_CYBERVAULT_MODULE_SLOT__';
  let html = source.replace(module[0], moduleSlot)
    .replace(/<link\b[^>]*href=["']https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*/giu, '')
    .replace(/<script\b[^>]*src=["']https:\/\/static\.cloudflareinsights\.com\/[^>]*>\s*<\/script>\s*/giu, '')
    .replace(/<link\b[^>]*rel=["']manifest["'][^>]*>\s*/giu, '');
  html = html.replace(/<body\b[^>]*>[\s\S]*?<\/body>/iu, '<body><aside id="desktop-safety" style="position:fixed;bottom:0;left:0;right:0;z-index:2147483647;height:44px;overflow:auto;background:#192d24;color:#d5f5d2;padding:8px 12px;font:11px/1.5 system-ui">LOCAL DESKTOP · No real authentication or account security. Original suite + seven local apps bundled. Notes: session-only; Files: local plaintext. No financial/network/AI connection. <a href="./README.md" style="color:#b7f49a">Limits &amp; backups</a></aside><div id="root"></div></body>');
  html = html.replace(/<title>[\s\S]*?<\/title>/u, '<title>Cybervault — Local Desktop</title>');
  const policy = "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:; worker-src 'none'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
  html = replaceOnce(html, '<head>', `<head>\n<meta http-equiv="Content-Security-Policy" content="${policy}">`);
  html = replaceOnce(html, '</head>', '<style>#root>.h-screen,#root>main{height:calc(100dvh - 44px)!important;min-height:0!important}' + NATAL_STYLES + '</style></head>');
  if (/fonts\.googleapis\.com|cloudflareinsights\.com/u.test(html)) throw new Error('Remote Cybervault resource survived.');
  return replaceOnce(html, moduleSlot, `<script type="module">${code}</script>`).replace(/[\t ]+$/gmu, '');
}
const desktopReadme = `# Cybervault — working local desktop + original tabbed suite

Cybervault now boots directly into a live, maximized **Haiku Workbench** window, not a text-only entry page or an app shelf full of capability notes. The complete original Gen2 suite is bundled under workbench/ in this archive. Its Art Studio, fantasy card mint, Ensō Forge, Cryptomonopoly, Fridge Magnets, Files and Poetry remain tabs in ONE app. The sidebar's related shortcuts focus that same window/tab rather than opening renamed standalone clones. Banano Lab reuses its existing legacy seed/index derivation for bounded rare-attribute search and encrypted files. Offline art is independently drawn; the pinned source-default trait model is not proof of live-service parity or official artwork.

- Open Art Studio → Arcane Seed Cards to forge/download SVG/PNG/metadata/ZIP and save a card to Files. Files supports bounded import, upload/download, small-text edits, rename/delete and plaintext image/ZIP backups. See workbench/README.md for exact limits and original-source provenance.
- Haiku Research is the single consolidated bounded mnemonic experiment and authenticated encrypted-file workflow. Zen Wallet/BIP-39 Haiku/Haikuie are compatibility aliases, not three independently restored apps. Not for funds.
- Notes and spreadsheet are local interactive windows. Notes use a session-only Map, not browser persistence. Leaving/reloading loses them. Explicit note-file exports are UNENCRYPTED plaintext. Files is separate, ordinary plaintext IndexedDB storage; the research tools do not automatically write secrets there.
- **Natal Chart:** the original date-seeded illustrative chart now has a responsive square canvas, PNG/JSON downloads and an explicit session-only Files inbox. Send → Haiku Workbench → Files → Import writes unique PNG/JSON files under /vault/natal. Importing birth data is plaintext local persistence, not chat sharing or encryption. The imported planet positions/houses are pseudorandom entertainment, not a computed ephemeris; no birth time/coordinates are calculated.
- There is no fake PIN, biometric or YubiKey authentication. Exit demo and screensavers are not security locks. Automatic inactivity screensaving is disabled so typing inside the embedded suite cannot unexpectedly destroy a session.
- Fabricated Waves/market prices/balances, fake traceroute/ICMP results, canned AI answers, simulated library/Gopher results and automatic news calls remain disabled. Unavailable services have honest gates; they have not been relabeled as working connections. Reviewed CyberChef, Wiki, YubNub and topology companions are bundled in full as real in-desktop frames (including DjVu Reader/Converter, Postcard Forge and NetScope). No sibling install or internet connection is needed for their local features.
- No private family/DNA imports are bundled; the original historical-person demonstration selector remains. Arbitrary remote-app URL imports remain disabled. Runtime HTML export remains disabled because mounted notes are not a safe backup. Use the distributed XDC for application code and the tools' explicit export flows for your work.

## Bundled companion builds

The seven reviewed companions under **companions/** are full local copies, including runtime dependencies, public manual assets, licenses and the DjVu GPL corresponding source. Selecting their sidebar or App Shelf entries opens the real app inside a desktop window, not a “try externally” notice. There is no private genealogy corpus or live service added.

These regenerable duplicate files and the expanded **cybervault.xdc** are intentionally not stored in Git. After installing locked dependencies, run **node scripts/build-backlog-apps.mjs --prepare-companions** to prepare them without rewriting tracked desktop outputs, then **node scripts/build-backlog-apps.mjs --check** to verify every source byte. A normal **node scripts/build-backlog-apps.mjs** also rebuilds the desktop. CI prepares/checks the archive and retains it as an artifact. The public/browser inventory stays 106; companions are subtools, not new catalog identities. Standalone app data is not automatically migrated into the desktop’s separate storage context.

External fonts/analytics and stale prerendered DOM are removed. The desktop denies background connections; only the reviewed same-origin suite may be framed. Browser previews do not fabricate Webxdc capabilities. Actual host sharing needs separate explicit consent in the suite and sends to that conversation's participants. Nothing here is a custody wallet, verified financial/medical service or CMVP-validated deployment.

Original bytes remain in the repository. provenance.json records source and output hashes; workbench/provenance.json records the integrated suite repairs. Node/Chromium results do not establish Android physical-device acceptance or an independent security audit.\n`;
function filesFor(app) {
  if (app.family === 'suite') return createWorkbenchFiles();
  const files = new Map();
  if (app.family === 'desktop') {
    files.set('index.html', restoreCybervault(read(app.source))); files.set('README.md', desktopReadme);
    for (const [name, content] of createWorkbenchFiles()) files.set('workbench/' + name, content);
    const companions = createCybervaultCompanionFiles();
    for (const [name, content] of companions) files.set(name, content);
    files.set('companions.json', JSON.stringify({ schema: 1, offline: true, apps: companionReceipt(companions) }, null, 2) + '\n');
  } else {
    for (const name of ['index.html', 'app.mjs', 'core.mjs', 'source-desk.mjs', 'news-evidence.mjs', 'styles.css', 'README.md']) files.set(name, read(`apps/network-topology/${name}`));
    if (app.slug === 'netscope') files.set('index.html', files.get('index.html').replace('data-default-panel="topology"', 'data-default-panel="subnet"').replace('<title>Network Topology — Local Evidence Workbench</title>', '<title>NetScope — IPv4/IPv6 Subnet Detective</title>'));
  }
  files.set('manifest.toml', `name = ${JSON.stringify(app.name)}\ndescription = ${JSON.stringify(app.description)}\nsource_code_url = "https://github.com/shdwelf/Html5"\n`);
  files.set('provenance.json', JSON.stringify({ schema: 1, source: app.source, sourceSha256: app.sha256, implementation: app.family === 'desktop' ? 'Original desktop with a complete bundled original Gen2 suite, guarded component repairs and privacy/CSP boundaries' : 'Maintained local core; not an unchanged imported build', limitations: app.description, outputs: Object.fromEntries([...files].map(([name, value]) => [name, { bytes: Buffer.byteLength(value), sha256: hash(value) }])) }, null, 2) + '\n');
  return files;
}
export function createBacklogBuild() {
  const outputs = new Map();
  for (const app of RESTORED_APPS) {
    if (hash(readFileSync(join(ROOT, app.source))) !== app.sha256) throw new Error('Imported source changed; review provenance before rebuilding: ' + app.source);
    const files = filesFor(app), zip = {};
    for (const [name, value] of files) {
      outputs.set(`public/apps/${app.slug}/${name}`, Buffer.from(value));
      zip[name] = [new Uint8Array(Buffer.from(value)), { mtime: new Date(2000, 0, 1, 0, 0, 0) }];
    }
    outputs.set(`${app.slug}.xdc`, Buffer.from(zipSync(zip, { level: 9 })));
  }
  for (const alias of LEGACY_WALLET_ALIASES) {
    if (hash(readFileSync(join(ROOT, alias.source))) !== alias.sha256) throw new Error('Original legacy source changed: ' + alias.source);
    const target = '../haiku-workbench/index.html#tool=research';
    const files = new Map([
      ['index.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><title>Legacy compatibility alias — Haiku Workbench</title><script type="module" src="./redirect.mjs"></script></head><body><main><h1>One original tabbed Haiku Workbench</h1><p>This old ${alias.slug} address is a compatibility alias, not a distinct wallet restoration. The three identical branded replacements have been consolidated.</p><a href="${target}">Open the integrated research tab →</a></main></body></html>\n`],
      ['redirect.mjs', `location.replace(${JSON.stringify(target)});\n`],
      ['manifest.toml', 'name = "Legacy alias — Haiku Workbench"\n'],
      ['README.md', `# ${alias.slug}: compatibility alias\n\nThis is not a separate app. Open the original integrated Haiku Workbench. Historical source ${alias.source} remains unchanged (SHA-256 ${alias.sha256}). The ${alias.slug}.xdc download is a portable copy of the same complete suite, not a redirect that breaks offline.\n`],
    ]);
    files.set('provenance.json', JSON.stringify({ schema: 1, source: alias.source, sourceSha256: alias.sha256, disposition: 'compatibility-alias-not-unique-app', canonicalSlug: 'haiku-workbench', outputs: Object.fromEntries([...files].map(([name, value]) => [name, { bytes: Buffer.byteLength(value), sha256: hash(value) }])) }, null, 2) + '\n');
    for (const [name, value] of files) outputs.set(`public/apps/${alias.slug}/${name}`, Buffer.from(value));
    const zip = {};
    for (const [name, value] of createWorkbenchFiles()) zip[name] = [new Uint8Array(Buffer.from(value)), { mtime: new Date(2000, 0, 1, 0, 0, 0) }];
    zip['LEGACY-ALIAS.txt'] = [new TextEncoder().encode(`${alias.slug} is a legacy filename for the SAME Haiku Workbench suite. Not a distinct wallet restoration.\n`), { mtime: new Date(2000, 0, 1, 0, 0, 0) }];
    outputs.set(`${alias.slug}.xdc`, Buffer.from(zipSync(zip, { level: 9 })));
  }
  return outputs;
}
export function buildBacklogApps({ check = false, prepareCompanions = false } = {}) {
  prepareEbookBrowserDependencies({ check });
  // The tracked wiki projection also references its own ignored PDF.js tree.
  // Prepare only these locked assets, not tracked wiki HTML/docs, on fresh CI.
  prepareEbookBrowserDependencies({ check, outDirectory: join(ROOT, 'public/apps/wikiinajar/djvu-reader/ebook') });
  const outputs = createBacklogBuild();
  const generatedRoot = join(ROOT, 'public/apps/cybervault/companions');
  if (!check) rmSync(generatedRoot, { recursive: true, force: true });
  else {
    const expected = [...outputs.keys()].filter(path => path.startsWith('public/apps/cybervault/companions/')).sort();
    const actual = [];
    const walk = (dir, prefix) => { for (const entry of readdirSync(dir, { withFileTypes: true })) { const path = prefix + entry.name; if (entry.isDirectory()) walk(join(dir, entry.name), path + '/'); else actual.push(path); } };
    walk(generatedRoot, 'public/apps/cybervault/companions/');
    if (JSON.stringify(actual.sort()) !== JSON.stringify(expected)) throw new Error('Cybervault companion file set is incomplete/stale; prepare the reviewed copies.');
  }
  for (const [relative, content] of outputs) {
    if (prepareCompanions && !isGeneratedCybervaultOutput(relative)) continue;
    const path = join(ROOT, relative);
    if (check) { if (!readFileSync(path).equals(content)) throw new Error('Backlog app output stale: ' + relative); }
    else { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, content); }
  }
  for (const alias of LEGACY_WALLET_ALIASES) for (const name of ['app.mjs', 'core.mjs', 'styles.css', 'bip39-en.js']) {
    const path = join(ROOT, `public/apps/${alias.slug}/${name}`);
    if (existsSync(path)) { if (check) throw new Error('Stale branded clone file: ' + path); else unlinkSync(path); }
  }
  return { apps: RESTORED_APPS.length, legacyAliases: LEGACY_WALLET_ALIASES.length, files: outputs.size, bytes: [...outputs.values()].reduce((sum, value) => sum + value.length, 0) };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log('Reviewed backlog apps: ' + JSON.stringify(buildBacklogApps({ check: process.argv.includes('--check'), prepareCompanions: process.argv.includes('--prepare-companions') })));
