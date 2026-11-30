#!/usr/bin/env node
// Read-only preview. Root opens the Dalton project, not the whole repository.
import { createServer } from 'node:http';
import { createAppLibraryServer } from './serve-reviewed-apps.mjs';
const port=Number(process.env.PORT??4234);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
const handler=createAppLibraryServer().listeners('request')[0];
createServer((req,res)=>{
  if(new URL(req.url,'http://preview.invalid').pathname==='/'){
    res.writeHead(302,{Location:'/apps/sgv-screensaver/dalton/index.html','Cache-Control':'no-store'}).end();return;
  }
  handler(req,res);
}).listen(port,'0.0.0.0',()=>console.log(`Dalton terrain preview on 0.0.0.0:${port}; actual USGS-derived mesh, read-only public files.`));
