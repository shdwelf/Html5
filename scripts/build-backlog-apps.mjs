#!/usr/bin/env node
/** Six reviewed additions. Imported source bytes are immutable, not a blanket public allowlist. */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
  { slug: 'cybervault', name: 'Cybervault — Local Desktop', source: 'apps/cybervault-1781736948866.html', sha256: '05abf152e2b856ddca71d01cfad13ef1a0df026e46db8030e09eec0163dbca99', family: 'desktop', description: 'Restored desktop, BBS, notes, spreadsheet, games and screensavers. Demo-only entry; misleading financial/network widgets replaced by honest gates or maintained local tools.' },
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
  vpe: { title: 'CyberChef', slug: 'cyberchef', message: 'Use the maintained bundled kitchen rather than the simplified imported widget.' },
  Mpe: { title: 'Wiki in a Jar', slug: 'wikiinajar', message: 'Open the maintained public offline manual. No private workspace or research is bundled here.' },
  Tpe: { title: 'Genealogy is not bundled', message: 'Private family/DNA data is not published by restoring this desktop. Use your separately reviewed private workflow.' },
  Epe: { title: 'YubNub', slug: 'yubnub', message: 'Open the maintained local command workbench. Outbound searches are explicit user actions.' },
  Vpe: { title: 'Haiku research', slug: 'bip39-haiku', message: 'The legacy widget is not a wallet. Open the maintained, research-only BIP-39 tool; do not use generated phrases for funds.' },
  Bpe: { title: 'BIP-39 research', slug: 'zen-wallet', message: 'Unreviewed paper-wallet/address claims are disabled. The maintained local tool is for checksum/haiku research, not funds.' },
  Fpe: { title: 'Banano integration not validated', message: 'No mining, key derivation, rare-account result or financial balance is verified here. The imported simulated wallet is not enabled.' },
  Ype: { title: 'Waves is not connected', message: 'No node has been contacted and no balance is known. Random numbers are not account balances. No signing or transaction capability is enabled.' },
  Wpe: { title: 'No live crypto market connection', message: 'Prices and portfolio values are not queried. The imported random-price display is disabled; nothing here is financial evidence.' },
  oye: { title: 'No live stock market connection', message: 'No market provider or trading account is configured. The imported fabricated-price display is disabled.' },
  Jpe: { title: 'Network Topology', slug: 'network-topology', message: 'Browsers cannot run raw-socket traceroute. Inspect authorized imported observations and exact subnet math instead; no fictional hops are generated.' },
  eye: { title: 'No AI provider connected', message: 'This offline desktop does not call an AI service. The imported canned answer generator is not represented as an assistant connection.' },
  Upe: { title: 'Gopher requires a reviewed backend', message: 'No TCP bridge is configured. This browser cannot contact a gopher server directly; no fake directory is presented as a fetched result.' },
  Ape: { title: 'News is not connected', message: 'Use the separately consented network library edition for live feeds. Restoring this desktop does not authorize provider calls or proxy relays.' },
  aye: { title: 'Z39.50 is not connected', message: 'No Z39.50 backend or catalog account is configured. The imported simulated records are not presented as real search results.' },
});
function gateComponent({ title, message, slug }) {
  const link = slug ? `,globalThis.webxdc?n.jsx("p",{className:"text-sm text-slate-400 mt-5",children:"This companion requires the full app library; it is not bundled inside this standalone archive."}):n.jsx("a",{href:location.hostname.endsWith(".invalid")?"https://app-${slug}.invalid/index.html":"../${slug}/index.html",className:"underline text-lime-300 mt-5 block",children:"Open maintained local tool →"})` : '';
  return `()=>n.jsxs("section",{"data-restoration-gate":${JSON.stringify(title)},className:"p-6 text-slate-200 font-sans overflow-auto",children:[n.jsx("p",{className:"text-xs text-lime-300 mb-3",children:"LOCAL DESKTOP / HONEST CAPABILITY GATE"}),n.jsx("h2",{className:"text-xl mb-4",children:${JSON.stringify(title)}}),n.jsx("p",{className:"text-sm text-slate-400",children:${JSON.stringify(message)}})${link}]})`;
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
    if (node.type === 'VariableDeclarator' && node.id?.name === 'upe') {
      found.add('upe'); edits.push({ start: node.init.start, end: node.init.end, value: '({onUnlock:r})=>n.jsxs("main",{className:"min-h-screen bg-slate-950 text-slate-200 p-8 flex flex-col items-center justify-center gap-5 text-center",children:[n.jsx("p",{className:"text-lime-300 text-xs tracking-widest",children:"RESTORED / LOCAL-ONLY DESKTOP"}),n.jsx("h1",{className:"text-4xl font-bold",children:"Cybervault"}),n.jsx("p",{className:"max-w-xl text-slate-400",children:"This is a desktop demo, not authentication, encryption, a wallet or a live network connection. No PIN, biometric or hardware-key credential is requested. Notes stay in memory and are lost when you leave."}),n.jsx("button",{id:"enter-local-desktop",onClick:r,className:"px-6 py-3 bg-lime-300 text-slate-950 rounded-lg font-bold",children:"Enter local desktop"})]})' });
    }
    if (node.type === 'VariableDeclarator' && node.id?.name === 'Ja') {
      const gates = { cyberChef: 'vpe', wikiInAJar: 'Mpe', gedcomViewer: 'Tpe', yubNub: 'Epe', haikuMiner: 'Vpe', ianColeman: 'Bpe', bananoMiner: 'Fpe', wavesExchange: 'Ype', cryptoMarket: 'Wpe', stockMarket: 'oye', traceroute: 'Jpe', aiAssistant: 'eye', gopherTerminal: 'Upe', newsGlobe: 'Ape', z3950: 'aye' };
      const local = new Set(['ensoGenerator', 'cryptoMonopoly', 'dictionary', 'pimTerminal', 'notepad', 'spreadsheet', 'crossword', 'biorhythm', 'natalChart']);
      const shelf = node.init.elements.map((entry) => {
        const row = Object.fromEntries(entry.properties.filter((part) => part.value?.type === 'Literal').map((part) => [part.key.name, part.value.value]));
        if (!gates[row.id] && !local.has(row.id)) throw new Error('Unreviewed desktop shelf entry.');
        const gate = DESKTOP_GATES[gates[row.id]];
        return { id: row.id, name: gate?.title ?? row.name, icon: row.icon, category: row.category, subtitle: gate ? 'Honest capability gate / maintained companion' : 'Local illustrative desktop widget', description: gate?.message ?? 'Imported local desktop widget. Entertainment and examples are not live network, financial, health or astrology measurements. Notes are session-only; export them explicitly if needed.', githubRepo: '', version: 'restored-local', author: 'Imported source; see provenance.json', isInstalled: true };
      });
      edits.push({ start: node.init.start, end: node.init.end, value: JSON.stringify(shelf) });
    }
    if (node.type === 'VariableDeclarator' && node.id?.name === 'cye') walk(node.init, (part) => {
      if (part.type === 'Property' && part.key?.name === 'title' && part.value?.value === 'Export') edits.push({ start: part.value.start, end: part.value.end, value: JSON.stringify('Export plaintext notes (unencrypted)') });
    });
    if (node.type === 'Property' && ['ping', 'tracert'].includes(node.key?.name ?? node.key?.value)) edits.push({ start: node.value.start, end: node.value.end, value: '()=>["Not executed: this local browser desktop cannot run ICMP ping or raw-socket traceroute.","Use Network Topology to inspect imported observations; no synthetic result is shown as real."]' });
  });
  if (found.size !== Object.keys(DESKTOP_GATES).length + 1) throw new Error('Cybervault capability-gate component drift.');
  for (const edit of edits.sort((a, b) => b.start - a.start)) code = code.slice(0, edit.start) + edit.value + code.slice(edit.end);
  code = replaceOnce(code, '[y,I]=x.useState("bbs")', '[y,I]=x.useState("gui")');
  code = replaceOnce(code, '[g,f]=x.useState(!0),_=180', '[g,f]=x.useState(window.innerWidth>=800),_=180');
  code = replaceOnce(code, 'onClick:()=>g(!0),className:"flex items-center space-x-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg transition cursor-pointer"', 'disabled:!0,title:"External URL importing is disabled; additional apps need source and privacy review.",className:"flex items-center space-x-2 px-4 py-2 text-slate-300 text-xs font-bold border border-slate-600 rounded-xl opacity-70 cursor-not-allowed"');
  code = replaceOnce(code, '"Add to Store from GitHub Action / URL"', '"Additional apps need separate review"');
  code = replaceOnce(code, 'const b=document.documentElement.outerHTML,S=new Blob([`<!DOCTYPE html>${b}`],{type:"text/html"}),D=document.createElement("a");D.href=URL.createObjectURL(S),D.download=`cybervault-${Date.now()}.html`,D.click(),URL.revokeObjectURL(D.href)', 'alert("Runtime HTML export is disabled: it can contain session notes and is not a verified backup. Use the reviewed source/XDC for app code; this desktop retains notes in memory only.")');
  code = replaceOnce(code, 'const le=document.documentElement.outerHTML,R=new Blob([`<!DOCTYPE html>${le}`],{type:"text/html"}),F=document.createElement("a");F.href=URL.createObjectURL(R),F.download=`vault-bbs-${Date.now()}.html`,F.click(),C("Exported HTML5 standalone file.","#0f0")', 'C("Runtime HTML export is disabled: it may expose session notes and is not a verified backup. Use the reviewed app/XDC code instead.","#fa0")');
  code = code.replaceAll('localStorage.', '__restoredStorage.').replaceAll('System Encrypted', 'Screen animation · not encryption').replaceAll('Or use Export HTML5 for offline use.', 'This reviewed desktop is not a verified installable PWA. Use its supplied XDC or reviewed library; session notes are not backed up.');
  code = code.replaceAll('Your physical private keys, genealogy data, news globe subscriptions, and cryptographic passbooks are completely locked in your zero-knowledge active vault.', 'This is a screen animation, not encryption, authentication or a security lock. No financial account, private genealogy data or secret passbook is protected by it.')
    .replaceAll('Secure Vault Lock Status', 'Desktop Status Animation').replaceAll('Cold Status Status', 'Illustrative animation only')
    .replaceAll('Secure Vault App Store', 'Local Desktop App Shelf').replaceAll('Verified standalone GitHub source projects converted into authentic HTML5 web applications', 'Historical imported app shelf; capability gates and maintained local-tool links are authoritative.')
    .replaceAll('"Lock Vault"', '"Exit demo"').replaceAll('"CPU: "', '"DEMO LOAD: "').replaceAll('"Members Only • "', '"Local demo • "').replaceAll('Instantly Lock Vault & Deauthorize Portal', 'Exit local demo (not an OS security lock)');
  code = 'const __restoredSession=new Map();const __restoredStorage={getItem:k=>__restoredSession.get(k)??null,setItem:(k,v)=>__restoredSession.set(k,String(v))};\n' + code;
  parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  // Do not run HTML regexes over the compiled JS: it contains HTML template
  // literals of its own. Restore the reviewed module only after shell edits.
  const moduleSlot = '__REVIEWED_CYBERVAULT_MODULE_SLOT__';
  let html = source.replace(module[0], moduleSlot)
    .replace(/<link\b[^>]*href=["']https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*/giu, '')
    .replace(/<script\b[^>]*src=["']https:\/\/static\.cloudflareinsights\.com\/[^>]*>\s*<\/script>\s*/giu, '')
    .replace(/<link\b[^>]*rel=["']manifest["'][^>]*>\s*/giu, '');
  html = html.replace(/<body\b[^>]*>[\s\S]*?<\/body>/iu, '<body><aside id="desktop-safety" style="position:fixed;bottom:0;left:0;right:0;z-index:2147483647;height:44px;overflow:auto;background:#192d24;color:#d5f5d2;padding:8px 12px;font:11px/1.5 system-ui">LOCAL DEMO · No real authentication, encryption, finance, AI or network tests. Notes are session-only; games/health/astro are illustrative. <a href="./README.md" style="color:#b7f49a">Limitations</a></aside><div id="root"></div></body>');
  html = html.replace(/<title>[\s\S]*?<\/title>/u, '<title>Cybervault — Local Desktop</title>');
  const policy = "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:; worker-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
  html = replaceOnce(html, '<head>', `<head>\n<meta http-equiv="Content-Security-Policy" content="${policy}">`);
  html = replaceOnce(html, '</head>', '<style>#root>.h-screen,#root>main{height:calc(100dvh - 44px)!important;min-height:0!important}</style></head>');
  if (/fonts\.googleapis\.com|cloudflareinsights\.com/u.test(html)) throw new Error('Remote Cybervault resource survived.');
  return replaceOnce(html, moduleSlot, `<script type="module">${code}</script>`).replace(/[\t ]+$/gmu, '');
}
const desktopReadme = `# Cybervault — local desktop restoration

The complete imported desktop is preserved in the source repository. This deterministic build removes external fonts/analytics, removes stale prerendered DOM and adds a no-connections CSP. Desktop windows, BBS, screensavers, local notes, spreadsheet, art and games remain. None is a secure desktop, account boundary, measured health/astrology service or verified financial service.

- The fake PIN/biometric/YubiKey login is replaced by an explicit credential-free demo entry. The screensaver is not encryption or an OS lock.
- Unverified BIP-39/Haiku/Banano financial widgets, fabricated Waves balances/market prices, fake traceroute/ICMP results, canned AI answers, simulated library/Gopher results and automatic news calls are removed from the runnable component graph. They are honest capability gates, not mock successes. Maintained CyberChef, Wiki, YubNub, mnemonic-research and topology tools are linked where available.
- Notes use a session-only Map, not localStorage. Leaving/reloading loses them. This is not a private persistent vault. The explicit note-file export is unencrypted plaintext, labelled accordingly. Runtime-HTML export is deliberately disabled because it can include working notes; app code/XDC is not a session backup.
- No family/DNA data is bundled by this restoration. Importing arbitrary remote app URLs is disabled; additional apps require source/privacy review. External links are explicit user navigation, not permission to send local data. Live services require separate review, consent and a backend when relevant.
- The imported app shelf describes historical demo features; the visible capability gate and this scope are authoritative. Other entertainment/illustrative widgets remain demos, not live measurements.

Original sources and output hashes are recorded in provenance.json. Node/Chromium coverage is not Android physical-device or external security certification.\n`;
function filesFor(app) {
  const files = new Map();
  if (app.family === 'desktop') { files.set('index.html', restoreCybervault(read(app.source))); files.set('README.md', desktopReadme); }
  else {
    const directory = app.family === 'network' ? 'apps/network-topology' : 'apps/poetic-wallet';
    for (const name of ['index.html', 'app.mjs', 'core.mjs', 'styles.css', 'README.md']) files.set(name, read(`${directory}/${name}`));
    if (app.family === 'network' && app.slug === 'netscope') files.set('index.html', files.get('index.html').replace('data-default-panel="topology"', 'data-default-panel="subnet"').replace('<title>Network Topology — Local Evidence Workbench</title>', '<title>NetScope — IPv4/IPv6 Subnet Detective</title>'));
    if (app.family === 'wallet') {
      files.set('index.html', files.get('index.html').replace('data-variant="zen-wallet"', `data-variant="${app.slug}"`).replace('<title>Zen Wallet — Poetic Mnemonic Research</title>', `<title>${app.name}</title>`));
      files.set('core.mjs', files.get('core.mjs').replace("'../../js/bip39-en.js'", "'./bip39-en.js'"));
      const words = read('js/bip39-en.js');
      if (hash(words) !== '1cbd2422cf05837034388f66c1b7bded9ddedb83cc4f673871e48328d706fc16') throw new Error('Canonical wordlist changed; review its identity before rebuilding.');
      files.set('bip39-en.js', words);
    }
  }
  files.set('manifest.toml', `name = ${JSON.stringify(app.name)}\ndescription = ${JSON.stringify(app.description)}\nsource_code_url = "https://github.com/shdwelf/Html5"\n`);
  files.set('provenance.json', JSON.stringify({ schema: 1, source: app.source, sourceSha256: app.sha256, implementation: app.family === 'desktop' ? 'Preserved desktop with reviewed AST capability replacements and privacy/CSP repairs' : 'Maintained replacement using shared local core; not an unchanged imported build', limitations: app.description, outputs: Object.fromEntries([...files].map(([name, value]) => [name, { bytes: Buffer.byteLength(value), sha256: hash(value) }])) }, null, 2) + '\n');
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
  return outputs;
}
export function buildBacklogApps({ check = false } = {}) {
  const outputs = createBacklogBuild();
  for (const [relative, content] of outputs) {
    const path = join(ROOT, relative);
    if (check) { if (!readFileSync(path).equals(content)) throw new Error('Backlog app output stale: ' + relative); }
    else { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, content); }
  }
  return { apps: RESTORED_APPS.length, files: outputs.size, bytes: [...outputs.values()].reduce((sum, value) => sum + value.length, 0) };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log('Reviewed backlog apps: ' + JSON.stringify(buildBacklogApps({ check: process.argv.includes('--check') })));
