#!/usr/bin/env node
// Keep just the requested, bounded actual JAR; large repository editions stay in dist/.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const run=file=>execFileSync(process.execPath,[path.join(ROOT,file)],{cwd:ROOT,stdio:'inherit'});
run('scripts/build-ebook-converter.mjs');
run('scripts/build-azusa-canyon.mjs');
run('scripts/build-dalton-canyon.mjs');
run('scripts/build-sgv-atlas.mjs');
execFileSync(process.execPath,[path.join(ROOT,'tools/wiki-workspace/build.mjs'),'--field-atlas'],{cwd:ROOT,stdio:'inherit'});
const source=path.join(ROOT,'dist/wiki-field-atlas'),out=path.join(ROOT,'artifacts/sgv');mkdirSync(out,{recursive:true});
const jar=readFileSync(path.join(source,'wiki.in.a.jar'));
if(jar[0]!==0x50||jar[1]!==0x4b||jar.length>24*1024*1024)throw new Error('Unexpected field-atlas JAR or size; do not publish a full-repository build here.');
const sha256=createHash('sha256').update(jar).digest('hex');
const catalog=JSON.parse(readFileSync(path.join(source,'repository.json'),'utf8'));
const atlas=JSON.parse(readFileSync(path.join(ROOT,'assets/sgv/atlas-manifest.json'),'utf8'));
const dalton=JSON.parse(readFileSync(path.join(ROOT,'public/apps/sgv-screensaver/dalton/manifest.json'),'utf8'));
copyFileSync(path.join(source,'wiki.in.a.jar'),path.join(out,'wiki.in.a.jar'));
writeFileSync(path.join(out,'SHA256SUMS'),`${sha256}  wiki.in.a.jar\n`);
writeFileSync(path.join(out,'release.json'),JSON.stringify({edition:'San Gabriel Valley field atlas / new 2026 ACME-TJWS JAR',date:'2026-11-17',file:'wiki.in.a.jar',bytes:jar.length,sha256,sourceSnapshot:catalog.snapshot,sourcePages:catalog.totals.pages,scope:catalog.scope,atlas:{file:atlas.file,pages:atlas.pageCount,bytes:atlas.bytes,sha256:atlas.sha256},dalton:{path:'wiki/field-atlas/dalton/index.html',vertices:dalton.vertices,faces:dalton.faces,verticalExaggeration:1,trailFeatures:dalton.trailFeatures,rasterSha256:dalton.files['usgs-3dep.tif'].sha256,vrmlSha256:dalton.files['dalton-baldy.wrl'].sha256},runtime:'Java 11+; no native DjVu plugin, JDK, network feeds or external asset server needed to read.',build:'JAVA_HOME=/path/to/jdk node scripts/build-sgv-delivery.mjs',validation:'Run SGV_JAR_INTEGRATION=1 node --test tests/sgv-jar.test.mjs; building is not itself a browser/device test.'},null,2)+'\n');
console.log(`Required JAR retained: artifacts/sgv/wiki.in.a.jar (${jar.length} bytes)\nSHA-256 ${sha256}`);
