import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PublicFeedGate } from '../js/godseye-network.js';
const base='https://viewer.example.test/index.html';

test('GodEye starts disconnected: local data works but remote feeds make zero requests',async()=>{
  const calls=[];const gate=new PublicFeedGate({base,fetcher:async function(url,options){assert.equal(this,globalThis,'browser fetch must retain its global receiver');calls.push({url,options});return new Response('{"ok":true}');}});
  assert.equal(gate.allowed,false);await assert.rejects(gate.load('https://feed.example.test/data'),/disconnected/);assert.equal(calls.length,0);
  assert.deepEqual(await gate.load('./countries.json'),{ok:true});assert.equal(calls.length,1);assert.equal(gate.pending.size,0);
});

test('explicit enabling permits credential-free HTTPS with no cookies/referrer/redirects; formats remain local',async()=>{
  const calls=[];const gate=new PublicFeedGate({base,fetcher:async(url,options)=>{calls.push({url,options});return new Response('hello',{headers:{'content-type':'text/plain'}});}});
  const epoch=gate.enable();assert.equal(gate.active(epoch),true);
  assert.equal(await gate.load('https://feed.example.test/data','text'),'hello');
  assert.equal(await (await gate.load('https://feed.example.test/data','blob')).text(),'hello');
  assert.equal(calls[0].options.credentials,'omit');assert.equal(calls[0].options.referrerPolicy,'no-referrer');assert.equal(calls[0].options.redirect,'error');
  for(const target of ['http://feed.example.test/data','https://user:pass@feed.example.test/data','https://user:pass@viewer.example.test/local','data:text/plain,hi'])await assert.rejects(gate.load(target),/credential-free HTTPS/);
  assert.equal(calls.length,2);gate.disable();assert.equal(gate.active(epoch),false);assert.equal(gate.pending.size,0);
});

test('disconnect aborts an in-flight fetch and rejects a stale response even after reconnection',async()=>{
  let complete,signal;const gate=new PublicFeedGate({base,fetcher:async(_,options)=>{signal=options.signal;return new Promise(resolve=>{complete=resolve;});}});
  gate.enable();const pending=gate.load('https://feed.example.test/data');assert.equal(gate.pending.size,1);
  gate.disable();assert.equal(signal.aborted,true);gate.enable();complete(new Response('{"stale":true}'));await assert.rejects(pending,/cancelled/);assert.equal(gate.pending.size,0);gate.disable();
});

test('both declared length and streaming overflow are bounded, without publishing a partial feed',async()=>{
  let cancelled=false;
  const gate=new PublicFeedGate({base,maxBytes:8,fetcher:async()=>new Response(new ReadableStream({start(controller){controller.enqueue(new Uint8Array(5));controller.enqueue(new Uint8Array(5));},cancel(){cancelled=true;}}))});
  gate.enable();await assert.rejects(gate.load('https://feed.example.test/data'),/size limit/);assert.equal(cancelled,true);assert.equal(gate.pending.size,0);
  gate.fetcher=async()=>new Response('small',{headers:{'content-length':'999'}});await assert.rejects(gate.load('https://feed.example.test/data'),/size limit/);assert.equal(gate.pending.size,0);gate.disable();
});

test('HTTP failures, malformed JSON, unsupported formats and timeouts fail closed and clean up',async()=>{
  const gate=new PublicFeedGate({base,fetcher:async()=>new Response('unavailable',{status:503})});gate.enable();
  await assert.rejects(gate.load('https://feed.example.test/data'),/HTTP 503/);
  gate.fetcher=async()=>new Response('not json');await assert.rejects(gate.load('https://feed.example.test/data'),SyntaxError);
  await assert.rejects(gate.load('https://feed.example.test/data','script'),/Unsupported feed format/);
  gate.fetcher=async(_,options)=>new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(new Error('synthetic abort')),{once:true}));
  await assert.rejects(gate.load('https://feed.example.test/data','text',{timeout:10}),/synthetic abort/);assert.equal(gate.pending.size,0);gate.disable();
});

test('a static-host HTML fallback or missing relay route has actionable deployment diagnostics, not a false provider 404 latch', async () => {
  for (const status of [200, 404, 405]) {
    const gate = new PublicFeedGate({ base, fetcher: async () => new Response('<!doctype html><title>static fallback</title>', { status, headers: { 'content-type': 'text/html' } }) });
    gate.enable();
    await assert.rejects(gate.load('/api/godseye/satellites?group=stations'), error => {
      assert.equal(error.status, 503); assert.equal(error.code, 'GODSEYE_RELAY_UNAVAILABLE');
      assert.match(error.message, /backend|mount/); assert.match(error.message, /static/); return true;
    });
    assert.equal(gate.pending.size, 0);
  }
});

test('a real relay JSON provider error retains its status/Retry-After and is not relabeled as missing deployment', async () => {
  const gate = new PublicFeedGate({ base, fetcher: async () => new Response('{"error":"CelesTrak upstream HTTP 404. Operator review required."}', { status: 404, headers: { 'content-type': 'application/json', 'retry-after': '86400' } }) });
  gate.enable();
  await assert.rejects(gate.load('/api/godseye/satellites?group=stations'), error => error.status === 404 && error.retryAfter === '86400' && !error.code && /Operator review/.test(error.message));
});
