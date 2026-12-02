import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { createSignalLabServer, parseReceivers, isPublicAddress, resolvePublicReceiver } from '../tools/sdr/server.mjs';
import { kiwiFixture } from './fixtures-sdr.mjs';
import { parseKiwiFrame } from '../apps/sdr-workbench/dsp.mjs';
const delay = ms => new Promise(r => setTimeout(r, ms));
async function listen(server) { server.listen(0, '127.0.0.1'); await once(server, 'listening'); const origin = `http://127.0.0.1:${server.address().port}`; return { server, origin, config: await (await fetch(origin + '/api/sdr/config')).json(), async close() { server.stopReceivers(); await new Promise(r => server.close(r)); } }; }
function urlFor(lab, overrides = {}) { const u = new URL(lab.origin.replace('http:', 'ws:') + '/api/sdr/kiwi'); u.search = new URLSearchParams({ id: 'owned-fixture', freq: '7100.125', token: lab.config.token, consent: 'rx', ...overrides }); return u; }
async function rejected(url, { origin, protocol = 'sdr-rx-v1' } = {}) {
  return new Promise((resolve, reject) => { const c = new WebSocket(url, protocol, { origin }); const timer = setTimeout(() => { c.terminate(); reject(new Error('Denied upgrade did not finish')); }, 2000); c.on('error', () => {}); c.once('unexpected-response', (_req, res) => { clearTimeout(timer); res.resume(); c.terminate(); resolve(res.statusCode); }); c.once('open', () => { clearTimeout(timer); c.terminate(); reject(new Error('Unexpected accepted WebSocket')); }); });
}
async function waitFor(fn, message = 'Timed out') { const end = Date.now() + 2500; while (Date.now() < end) { const value = fn(); if (value) return value; await delay(15); } throw new Error(message); }
test('allowlists cannot carry credentials, duplicate IDs, user-controlled URLs or invalid labels', () => {
  assert.deepEqual(parseReceivers(), []); const r = { id: 'owned', label: 'Owned receiver', url: 'wss://rx.example/' }; assert.equal(parseReceivers(JSON.stringify([r]))[0].id, 'owned');
  for (const list of [[r,r],[{...r,id:'../etc'}],[{...r,url:'file:///etc/passwd'}],[{...r,url:'ws://user:pass@rx.example'}],[{...r,url:'ws://localhost/'}],[{...r,secret:'x'}],[{...r,label:'bad\nlabel'}]]) assert.throws(() => parseReceivers(JSON.stringify(list)));
});
test('SSRF boundary rejects loopback, private, metadata, mapped, link-local and documentation ranges', async () => {
  for (const address of ['127.0.0.1','10.1.2.3','0.0.0.0','169.254.169.254','172.31.1.1','192.168.2.2','100.64.1.1','198.18.0.1','192.0.2.1','198.51.100.1','203.0.113.1','224.1.1.1','255.255.255.255','::1','::','fd00::1','fe80::1','::ffff:8.8.8.8','2001:db8::1','2001:0db8::1','2001:0000::1','2002:808:808::1','3fff::1']) assert.equal(isPublicAddress(address), false, address);
  for (const address of ['8.8.8.8','1.1.1.1','2001:4860:4860::8888','2606:4700:4700::1111']) assert.equal(isPublicAddress(address), true, address);
  await assert.rejects(resolvePublicReceiver(new URL('ws://127.0.0.1:8073/')), /private/);
  const lookup = await resolvePublicReceiver(new URL('wss://8.8.8.8/')); assert.equal(await new Promise((r,j) => lookup('ignored-host.example', {}, (e,a) => e ? j(e) : r(a))), '8.8.8.8');
});
test('default server serves only exact public app assets and makes no live connection', async () => {
  const lab = await listen(createSignalLabServer());
  try { assert.deepEqual(lab.config.receivers, []); assert.equal((await fetch(lab.origin + '/')).status, 200); for (const path of ['/.git/config','/package.json','/tools/sdr/server.mjs','/%2e%2e%2fpackage.json','/api/sdr/kiwi','/missing','/styles.css/extra']) assert.equal((await fetch(lab.origin + path)).status, 404, path);
    assert.equal((await fetch(lab.origin + '/', {method:'POST'})).status, 405); const response = await fetch(lab.origin + '/api/sdr/config'); assert.equal(response.headers.get('access-control-allow-origin'), null); assert.equal(response.headers.get('cache-control'), 'no-store'); assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  } finally { await lab.close(); }
});
test('same-origin consent/token/protocol and fixed receiver IDs gate every upstream request', async () => {
  const fixture = await kiwiFixture(), lab = await listen(createSignalLabServer(fixture));
  try {
    assert.equal(await rejected(urlFor(lab), {origin:'https://evil.example'}), 403);
    assert.equal(await rejected(urlFor(lab, {token:'bad'}), {origin:lab.origin}), 403);
    assert.equal(await rejected(urlFor(lab, {consent:''}), {origin:lab.origin}), 403);
    assert.equal(await rejected(urlFor(lab, {id:'ws://169.254.169.254'}), {origin:lab.origin}), 403);
    assert.equal(await rejected(urlFor(lab, {freq:'7100 SET tx=1'}), {origin:lab.origin}), 403);
    assert.equal(await rejected(urlFor(lab), {origin:lab.origin, protocol:'other'}), 403); assert.equal(fixture.connections, 0);
  } finally { await lab.close(); await fixture.close(); }
});
test('real WebSocket fixture negotiates complex IQ at the source rate and never forwards browser commands', async () => {
  const fixture = await kiwiFixture(), lab = await listen(createSignalLabServer(fixture)); let client;
  try {
    const messages = []; client = new WebSocket(urlFor(lab), 'sdr-rx-v1', {origin:lab.origin}); client.on('error', () => {}); client.on('message', (data,binary) => messages.push(binary ? parseKiwiFrame(data) : JSON.parse(data.toString())));
    await once(client, 'open'); const frame = await waitFor(() => messages.find(x => x.type === 'iq')); assert.equal(messages[0].type, 'rate'); assert.equal(messages[0].sampleRate, 12000); assert.equal(frame.iq.length, 1024); assert.ok(frame.iq[0] > .6); assert.equal(frame.iq[1], 0); assert.equal(fixture.connections, 1);
    assert.ok(fixture.commands.includes('SET mod=iq low_cut=-5000 high_cut=5000 freq=7100.125')); assert.ok(fixture.urls[0].match(/^\/\d+\/SND$/));
    assert.equal(await rejected(urlFor(lab), {origin:lab.origin}), 429);
    client.send('SET xmit=1'); await waitFor(() => messages.some(x => x.type === 'error')); await waitFor(() => fixture.closed === 1); assert.equal(fixture.commands.includes('SET xmit=1'), false);
  } finally { client?.terminate(); await lab.close(); await fixture.close(); }
});
test('private-address resolution fails before any upstream dial', async () => {
  let dials = 0; const lab = await listen(createSignalLabServer({ receivers:[{id:'private',label:'Not permitted',url:'ws://127.0.0.1:8073/'}], makeUpstream: () => {dials++;throw new Error('must not dial');} }));
  try { assert.equal(await rejected(urlFor(lab,{id:'private'}), {origin:lab.origin}), 403); assert.equal(dials,0); } finally { await lab.close(); }
});
test('compressed audio is rejected rather than mislabeled IQ, and timed sessions release slots', async () => {
  const fixture = await kiwiFixture({invalid:true}), lab = await listen(createSignalLabServer({...fixture,maxSessionMs:150})); let client;
  try {
    const messages=[]; client=new WebSocket(urlFor(lab),'sdr-rx-v1',{origin:lab.origin}); client.on('error',()=>{});client.on('message',(d,b)=>messages.push(b?{type:'iq'}:JSON.parse(d.toString())));await once(client,'open');await waitFor(()=>messages.find(x=>x.type==='error'));assert.equal(messages.some(x=>x.type==='iq'),false);assert.match(messages.find(x=>x.type==='error').message,/audio/);await waitFor(()=>fixture.closed===1);
  }finally{client?.terminate();await lab.close();await fixture.close();}
  const valid=await kiwiFixture(), timed=await listen(createSignalLabServer({...valid,maxSessionMs:150}));let c;
  try{c=new WebSocket(urlFor(timed),'sdr-rx-v1',{origin:timed.origin});c.on('error',()=>{});await once(c,'open');const [code]=await once(c,'close');assert.equal(code,1000);await waitFor(()=>valid.closed===1);}finally{c?.terminate();await timed.close();await valid.close();}
});
