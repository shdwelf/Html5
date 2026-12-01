import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectCaseZip, readLocalCaseInput, CASE_ZIP_LIMITS } from '../js/casefiles-archive.js';
import { RAMROD } from '../js/krome-catalog.js';
import { zipSync } from '../vendor/fflate/browser.mjs';

const original = new Uint8Array([0xb8, 0x00, 0x4c, 0xcd, 0x21]);
const file = (data, name='control.com') => new File([data], name);

test('oversize and raw-member bounds precede full-buffer allocation and parsing', async () => {
  let prefix=0, full=0, parsed=0;
  const fake={name:'cdfwps.rar',size:78051394,slice(){prefix++;throw Error('must not read');},arrayBuffer(){full++;throw Error('must not read');}};
  await assert.rejects(readLocalCaseInput(fake,{unzip(){parsed++;}}),/16 MiB/u);
  assert.deepEqual([prefix,full,parsed],[0,0,0]);
  fake.size=CASE_ZIP_LIMITS.member+1;fake.name='control.bin';
  fake.slice=()=>({arrayBuffer:async()=>new Uint8Array(8).buffer});
  await assert.rejects(readLocalCaseInput(fake),/Raw input exceeds.*8 MiB/u);
  assert.equal(full,0);
  for(const size of [0,-1,NaN,Infinity,1.5])await assert.rejects(readLocalCaseInput({...fake,size}),/limits|empty/u);
});

test('RAR4/RAR5 and extension-only RAR are refused before raw COM or ZIP/decompiler routing', async () => {
  for(const data of [Uint8Array.from([82,97,114,33,26,7,0]),Uint8Array.from([82,97,114,33,26,7,1,0])]){
    let full=0;
    const fake={name:'renamed.bin',size:data.length,slice:()=>({arrayBuffer:async()=>data.buffer}),arrayBuffer(){full++;throw Error('must not allocate');}};
    await assert.rejects(readLocalCaseInput(fake),/RAR container not supported.*Nothing unpacked/u);
    assert.equal(full,0);
  }
  await assert.rejects(readLocalCaseInput(file(original,'CONTROL.RAR')),/RAR container/u);
  await assert.rejects(readLocalCaseInput(file(original,'control.zip')),/extension does not match/u);
});

test('local raw control stays byte-exact and explicitly unverified without any fetch', async () => {
  const input=await readLocalCaseInput(file(original));
  assert.equal(input.kind,'raw');assert.equal(input.verified,false);assert.deepEqual(input.bytes,original);
  assert.equal(input.sha1,undefined);assert.equal(input.expected,undefined);
});

test('local ZIP shares bounded selected extraction and leaves large data/images metadata-only', async () => {
  const bytes=zipSync({'control.com':original,'READ.ME':new TextEncoder().encode('Original synthetic control.'),'RRR2.DAT':new Uint8Array(4),'image.pcx':new Uint8Array(4)});
  const input=await readLocalCaseInput(file(bytes,'control.zip'));
  assert.equal(input.kind,'zip');assert.equal(input.verified,false);
  assert.deepEqual(Object.keys(input.members),['control.com','READ.ME']);
  assert.equal(input.entries.length,4);assert.equal(input.entries.find(x=>x.name==='RRR2.DAT').selected,false);
  assert.equal(input.sha1,undefined);
  assert.deepEqual(inspectCaseZip(bytes).entries,input.entries);
});

test('local ZIP traversal, duplicates, entry/expansion bounds and changing read length fail closed', async () => {
  for(const name of ['../control.com','/control.com','C:/control.com','a\\control.com']){
    await assert.rejects(readLocalCaseInput(file(zipSync({[name]:original}),'hostile.zip')),/ZIP name/u);
  }
  assert.throws(()=>inspectCaseZip(zipSync({'A.COM':original,'a.com':original})),/ZIP name/u);
  const bytes=zipSync({'control.com':original});
  assert.throws(()=>inspectCaseZip(bytes,{unzip(_bytes,{filter}){filter({name:'huge.dat',originalSize:CASE_ZIP_LIMITS.expanded+1});}}),/expansion bound/u);
  const many=zipSync(Object.fromEntries(Array.from({length:257},(_,i)=>[`${i}.dat`,new Uint8Array(0)])));
  assert.throws(()=>inspectCaseZip(many),/entry/u);
  await assert.rejects(readLocalCaseInput({name:'test.com',size:6,slice:()=>file(original),arrayBuffer:async()=>original.buffer}),/length changed/u);
});

test('cdfwps metadata stays distinct from the demo and does not authorize RAR recovery or redistribution', () => {
  assert.equal(RAMROD.full.item,'cdfwps');assert.equal(RAMROD.full.bytes,78051394);
  assert.notEqual(RAMROD.full.sha1,RAMROD.shareware.sha1);
  assert.match(RAMROD.full.note,/Uploader calls this.*not independently verified/u);
  assert.equal(RAMROD.full.fetchUrl,undefined,'no automatic full-RAR request is wired');
  assert.match(RAMROD.full.note,/READ\.ME forbids full-version redistribution/u);
  assert.match(RAMROD.full.note,/not all-level acceptance/u);
  const rows=RAMROD.full.listedMembers;
  assert.equal(rows.find(r=>r.file==='RRR2.DAT').bytes,265609506);
  assert.equal(rows.find(r=>r.file==='MAIN.EXE').bytes,1007839);
  assert.ok(rows.find(r=>r.file==='RRR2.DAT').bytes>CASE_ZIP_LIMITS.expanded);
});
