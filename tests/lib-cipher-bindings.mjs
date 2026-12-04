/** Evaluate only reviewed pure declarations from the REPAIRED payload, never the import's boot/telemetry. */
import vm from 'node:vm';
import { parse } from 'acorn';
import { createCipherCore } from '../tools/utility-restoration/cipher-core.mjs';
import { cipherScript } from '../tools/utility-restoration/cipher.mjs';
let cache;
export function cipherBindings(names) {
  if(!cache){const js=cipherScript(),ast=parse(js,{ecmaVersion:'latest',sourceType:'module'}),bindings=new Map();for(const s of ast.body){if(s.type==='VariableDeclaration')for(const d of s.declarations)if(d.id.type==='Identifier'&&d.init)bindings.set(d.id.name,{node:d.init,code:js.slice(d.init.start,d.init.end),start:d.start,expression:true});if(['FunctionDeclaration','ClassDeclaration'].includes(s.type))bindings.set(s.id.name,{node:s,code:js.slice(s.start,s.end),start:s.start});}cache={js,bindings};}
  const selected=new Set();
  function visit(name){if(selected.has(name)||name==='suite')return;const b=cache.bindings.get(name);if(!b)throw Error('Missing selected declaration '+name);if(['N','T','t','window','document'].includes(name))throw Error('Pure control attempted to pull a UI/runtime dependency '+name);selected.add(name);function walk(n,parent,key){if(!n||typeof n!=='object')return;if(n.type==='Identifier'&&cache.bindings.has(n.name)&&!(parent?.type==='MemberExpression'&&key==='property'&&!parent.computed)&&!(parent?.type==='Property'&&key==='key'&&!parent.computed))visit(n.name);for(const[k,v]of Object.entries(n))if(Array.isArray(v))v.forEach(c=>walk(c,n,k));else if(v&&typeof v==='object')walk(v,n,k);}walk(b.node);}
  names.forEach(visit);
  const code=[...selected].sort((a,b)=>cache.bindings.get(a).start-cache.bindings.get(b).start).map(name=>{const b=cache.bindings.get(name);return b.expression?`const ${name}=${b.code};`:b.code}).join('\n')+'\n'+(selected.has('ii')?'Object.assign(ii,Object.fromEntries([...Object.entries(ax),...Object.entries(hd)].map(([k,v])=>[v,k])));\n':'')+`({${names.join(',')}})`;
  const context=vm.createContext({suite:createCipherCore(),TextEncoder,TextDecoder,Uint8Array,Uint32Array,DataView,BigInt,crypto:globalThis.crypto,btoa,atob},{codeGeneration:{strings:false,wasm:false}});
  return new vm.Script(code,{filename:'reviewed-cipher-pure-controls.js'}).runInContext(context,{timeout:1000});
}
