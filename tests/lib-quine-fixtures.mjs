/** ORIGINAL synthetic projects and an independent native-zlib ZIP writer.
 * No uploaded/private project, installed npm script or imported source runs. */
import { crc32, deflateRawSync } from 'node:zlib';
export const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGNQzrsEQQxwFgBPLghTsAiVdQAAAABJRU5ErkJggg==', 'base64');
export const projectFrom = (files, name = 'synthetic-project') => ({ name, files: Object.entries(files).map(([name, text]) => ({ name, bytes: typeof text === 'string' ? new TextEncoder().encode(text) : new Uint8Array(text) })) });
export const reactFiles = Object.freeze({
  'demo/package.json': JSON.stringify({ name: 'Synthetic module counter', dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0', 'lucide-react': '0.468.0', clsx: '2.1.1', 'tailwind-merge': '3.4.0' }, scripts: { preinstall: 'THIS IS INERT DATA, NEVER A COMMAND', build: 'ALSO NEVER RUN' }, devDependencies: { vite: '6.0.0', tailwindcss: '4.1.17' } }),
  'demo/index.html': '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Synthetic</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>',
  'demo/src/main.tsx': `import {createRoot} from 'react-dom/client';import {StrictMode} from 'react';import Main from './App';import './index.css';createRoot(document.getElementById('root')!).render(<StrictMode><Main/></StrictMode>);`,
  'demo/src/App.tsx': `import {useState} from 'react';import {Counter as RenamedCounter} from '@/components/Counter';import {renamed,seed} from './data';import clsx from 'clsx';import {twMerge} from 'tailwind-merge';import {Check} from 'lucide-react';import picture from './pixel.png';import config from './config.json';import raw from './message.txt?raw';const local='outer';export default function App(){const[n,setN]=useState<number>(seed+config.delta);const[lazy,setLazy]=useState('unloaded');return <main className={twMerge(clsx('bg-blue-500 p-4 text-white',false&&'hidden'))}><h1 id="heading">{renamed}</h1><RenamedCounter value={n} onPress={()=>setN(v=>v+1)}/><button id="lazy" onClick={()=>import('./lazy').then(module=>setLazy(module.message))}>{lazy}</button><p id="raw">{raw}</p><img id="pixel" src={picture} alt="synthetic pixel"/><Check id="icon"/><span id="scope">{local}</span></main>}`,
  'demo/src/components/Counter.tsx': `type Props={value:number,onPress:()=>void};const local='inner';export function Counter({value,onPress}:Props){return <button id="counter" onClick={onPress} data-scope={local}>Tally {value}</button>;}`,
  'demo/src/data/index.ts': `export {label as renamed} from './labels';export * from './numbers';`,
  'demo/src/data/labels.ts': `export const label:string='Working real modules';`,
  'demo/src/data/numbers.ts': `export const seed:number=5;`,
  'demo/src/config.json': '{"delta":2,"__proto__":{"inert":true}}',
  'demo/src/message.txt': 'SYNTHETIC_PROJECT_ONLY <img src=x onerror=parent.pwned=1>',
  'demo/src/lazy.ts': `export const message:string='lazy module ready';`,
  'demo/src/pixel.png': pixel,
  'demo/src/index.css': '@import "tailwindcss";@import "./theme.css";#pixel{width:12px;height:12px}#heading{background-image:url("./pixel.png")}',
  'demo/src/theme.css': '#counter{border:3px solid rgb(12, 34, 56)}',
  'demo/vite.config.ts': `throw Error('INERT_CONFIG_SENTINEL');process.exit(99);`,
  'demo/src/Unused.ts': `throw Error('UNREACHABLE_SOURCE_SENTINEL');`,
});
export const classicFiles = Object.freeze({
  'site/index.html': '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Synthetic HTML</title><link rel="stylesheet" href="css/app.css"></head><body><button id="classic-button" onclick="this.textContent=\'classic clicked\'">classic ready</button><p id="classic-value"></p><img id="classic-image" src="img/pixel.png" alt="synthetic"><script src="js/app.js"></script></body></html>',
  'site/css/app.css': '@import "./theme.css";#classic-image{width:14px;height:14px;background-image:url("../img/pixel.png")}#classic-button{color:rgb(17,34,51)}',
  'site/css/theme.css': 'body{background:rgb(240, 245, 250)}',
  'site/js/app.js': `window.CLASSIC_SYNTHETIC_RUNS=(window.CLASSIC_SYNTHETIC_RUNS||0)+1;document.getElementById('classic-value').textContent='classic script ran';`,
  'site/img/pixel.png': pixel,
});
export function makeZip(files, { method = 8, descriptor = false, flags = 0x800, host = 3, attrs = (0x81a4 << 16) >>> 0 } = {}) {
  const entries = Array.isArray(files) ? files : Object.entries(files).map(([name, bytes]) => ({ name, bytes }));
  const locals = [], centrals = []; let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name), bytes = Buffer.from(e.bytes ?? ''), m = e.method ?? method, compressed = m === 8 ? deflateRawSync(bytes) : bytes;
    const f = (e.flags ?? flags) | (descriptor ? 8 : 0), crc = crc32(bytes), local = Buffer.alloc(30), central = Buffer.alloc(46), extra = Buffer.from(e.extra || []);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt16LE(f, 6); local.writeUInt16LE(m, 8);
    if (!descriptor) { local.writeUInt32LE(crc, 14); local.writeUInt32LE(compressed.length, 18); local.writeUInt32LE(bytes.length, 22); }
    local.writeUInt16LE(name.length, 26); local.writeUInt16LE(extra.length, 28);
    const trailer = descriptor ? Buffer.alloc(16) : Buffer.alloc(0); if (descriptor) { trailer.writeUInt32LE(0x08074b50); trailer.writeUInt32LE(crc, 4); trailer.writeUInt32LE(compressed.length, 8); trailer.writeUInt32LE(bytes.length, 12); }
    central.writeUInt32LE(0x02014b50); central.writeUInt16LE(((e.host ?? host) << 8) | 20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(f, 8); central.writeUInt16LE(m, 10);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(compressed.length, 20); central.writeUInt32LE(bytes.length, 24); central.writeUInt16LE(name.length, 28); central.writeUInt16LE(extra.length, 30);
    central.writeUInt32LE(e.attrs ?? attrs, 38); central.writeUInt32LE(offset, 42);
    locals.push(local, name, extra, compressed, trailer); centrals.push(central, name, extra); offset += local.length + name.length + extra.length + compressed.length + trailer.length;
  }
  const directory = Buffer.concat(centrals), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}
