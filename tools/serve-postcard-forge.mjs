#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
import { createServer } from 'node:http';
import { readFileSync,realpathSync,statSync } from 'node:fs';
import { extname,resolve,sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT=fileURLToPath(new URL('../apps/postcard-forge/',import.meta.url));
const archive=fileURLToPath(new URL('../postcard-forge.xdc',import.meta.url));
export function createPostcardServer(){
  return createServer((req,res)=>{
    try{
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'allow':'GET, HEAD'}).end();return;}
      const path=decodeURIComponent(new URL(req.url,'http://preview.invalid').pathname),parts=path.split('/');
      if(parts.some(p=>p.startsWith('.')||p.includes('\\')||/[\u0000-\u001f]/u.test(p)))throw new Error('Denied path.');
      const candidate=path==='/postcard-forge.xdc'?archive:resolve(ROOT,'.'+(path==='/'?'/index.html':path));
      const actual=realpathSync(candidate),base=realpathSync(ROOT);
      if(actual!==archive&&!actual.startsWith(base+sep))throw new Error('Outside the public studio.');
      if(!statSync(actual).isFile())throw new Error('No directory listing.');
      const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.toml':'text/plain','.md':'text/plain; charset=utf-8','.xdc':'application/zip'}[extname(actual)]||'application/octet-stream';
      const bytes=readFileSync(actual);res.writeHead(200,{'content-type':mime,'content-length':bytes.length,'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'});res.end(req.method==='HEAD'?undefined:bytes);
    }catch{res.writeHead(404,{'content-type':'text/plain'}).end('Not found. This server exposes only the public standalone postcard app.\n');}
  });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||4241);if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT.');
  createPostcardServer().listen(port,'0.0.0.0',()=>console.log('Postcard Forge on 0.0.0.0:'+port+' — no accounts, writes, public proxy or private repository files.'));
}
