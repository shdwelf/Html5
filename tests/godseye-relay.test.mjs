// Local HTTP / synthetic-provider integration tests. These DO NOT contact providers.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventEmitter } from 'node:events';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import path from 'node:path';
import { createGodseyeRelay } from '../tools/godseye-relay.mjs';
import { createGodseyeServer } from '../tools/serve-godseye.mjs';
import { AisRelay, aisPosition, aisBox, AISSTREAM_RETIREMENT_AT } from '../tools/godseye-ais.mjs';
import { ADSB_DAILY_BUDGET } from '../js/godseye-feeds.js';
const NOW = Date.parse('2026-11-17T12:00:00Z');
const SESSION_A = '00000000-0000-4000-8000-000000000001', SESSION_B = '00000000-0000-4000-8000-000000000002';
const CSV = 'OBJECT_NAME,NORAD_CAT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT\nSYNTHETIC TEST ONLY,100057,2026-11-17T11:00:00,15.49,.0007,51.6,209.2,72.8,287.3,.00009,.00004,0\n';
const quake = now => ({ type: 'FeatureCollection', metadata: { generated: now }, features: [] });
const air = now => ({ now, ac: [] });
const tick = () => new Promise(resolve => setImmediate(resolve));
function temporary(t) { const dir = mkdtempSync(path.join(tmpdir(), 'godseye-relay-test-')); t.after(() => rmSync(dir, { recursive: true, force: true })); return dir; }
async function harness(t, options = {}) {
  const clock = options.clock ?? (() => NOW);
  const relay = createGodseyeRelay({ cacheDir: temporary(t), ais: new AisRelay({ apiKey: '', clock }), clock, ...options });
  const server = createServer((req, res) => { relay.handle(req, res).catch(error => { res.writeHead(500); res.end(error.message); }); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { await relay.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, relay, get: async (url, init) => { const response = await fetch(base + url, init); return { response, data: await response.json() }; } };
}

test('relay is inert at startup and has a fixed provider allowlist, strict parameters, methods and cross-site rejection', async t => {
  const calls = [];
  const h = await harness(t, { fetchImpl: async (...args) => { calls.push(args); throw new Error('should not fetch'); } });
  assert.equal(calls.length, 0);
  for (const url of ['/api/godseye/unknown', '/api/godseye/aircraft?url=http://127.0.0.1/secrets', '/api/godseye/satellites?group=active', '/api/godseye/aircraft?lat=91&lon=0', '/api/godseye/aircraft?lat=&lon=0', '/api/godseye/aircraft?lat=1&lat=2&lon=3', '/api/godseye/quakes?url=https://evil.test']) assert.ok((await h.get(url)).response.status >= 400, url);
  assert.equal((await h.get('/api/godseye/quakes', { method: 'POST' })).response.status, 405);
  assert.equal((await h.get('/api/godseye/quakes', { headers: { Origin: 'https://evil.test' } })).response.status, 403);
  assert.equal((await h.get('/api/godseye/quakes', { headers: { 'sec-fetch-site': 'cross-site' } })).response.status, 403);
  assert.equal(calls.length, 0);
  const absent = await h.get('/api/godseye/vessels', { headers: { 'x-godseye-session': SESSION_A } });
  assert.equal(absent.response.status, 503); assert.match(absent.data.error, /AISSTREAM_API_KEY/); assert.equal(absent.data.data, undefined);
});

test('valid USGS snapshots are cached with original source/fetch times, and HTTP 200 error pages fail schema validation', async t => {
  let now = NOW, calls = 0;
  const h = await harness(t, { clock: () => now, fetchImpl: async (_url, options) => { calls++; assert.equal(options.redirect, 'error'); assert.equal(options.credentials, 'omit'); return new Response(JSON.stringify(quake(now))); } });
  const a = await h.get('/api/godseye/quakes'), b = await h.get('/api/godseye/quakes');
  assert.equal(a.response.status, 200); assert.equal(a.data.cached, false); assert.equal(a.data.sourceAt, NOW);
  assert.equal(b.data.cached, true); assert.equal(b.data.fetchedAt, NOW); assert.equal(calls, 1);
  now += 60001; assert.equal((await h.get('/api/godseye/quakes')).data.fetchedAt, now); assert.equal(calls, 2);
  const broken = await harness(t, { fetchImpl: async () => new Response('<html>not a feed</html>') });
  const error = await broken.get('/api/godseye/quakes');
  assert.equal(error.response.status, 502); assert.match(error.data.error, /invalid JSON/);
  assert.equal(error.data.data, undefined);
});

test('CelesTrak GP cache and its two-hour interval survive process restarts; never redirect or switch domains', async t => {
  const cacheDir = temporary(t), urls = [];
  const fetchImpl = async (url, options) => { urls.push(url); assert.equal(options.redirect, 'error'); return new Response(CSV); };
  const a = await harness(t, { cacheDir, fetchImpl });
  const first = await a.get('/api/godseye/satellites?group=stations');
  assert.equal(first.response.status, 200); assert.equal(first.data.cached, false);
  assert.match(urls[0], /^https:\/\/celestrak.org\/.+GROUP=stations&FORMAT=CSV$/);
  await a.relay.close(); // Flush the atomically written durable cache.
  const b = await harness(t, { cacheDir, fetchImpl });
  const saved = await b.get('/api/godseye/satellites?group=stations');
  assert.equal(saved.response.status, 200); assert.equal(saved.data.cached, true); assert.equal(saved.data.fetchedAt, NOW); assert.equal(urls.length, 1);
});

test('provider failures stop all CelesTrak groups, persist Retry-After and expose no error page as data', async t => {
  let calls = 0;
  const cacheDir = temporary(t);
  const h = await harness(t, { cacheDir, fetchImpl: async () => { calls++; return new Response('PRIVATE ERROR PAGE', { status: 429, headers: { 'retry-after': '86400' } }); } });
  const a = await h.get('/api/godseye/satellites?group=stations');
  assert.equal(a.response.status, 429); assert.equal(a.response.headers.get('retry-after'), '86400'); assert.doesNotMatch(JSON.stringify(a.data), /PRIVATE ERROR PAGE/);
  assert.equal((await h.get('/api/godseye/satellites?group=weather')).response.status, 503); assert.equal(calls, 1);
  await h.relay.close();
  const restarted = await harness(t, { cacheDir, fetchImpl: async () => { calls++; return new Response(CSV); } });
  const b = await restarted.get('/api/godseye/satellites?group=gps-ops');
  assert.equal(b.response.status, 503); assert.equal(b.response.headers.get('retry-after'), '86400'); assert.equal(calls, 1);
  let started; const bothStarted = new Promise(resolve => { started = resolve; }), finishes = new Map();
  const concurrent = await harness(t, { fetchImpl: async url => new Promise(resolve => { finishes.set(new URL(url).searchParams.get('GROUP'), resolve); if (finishes.size === 2) started(); }) });
  const first = concurrent.get('/api/godseye/satellites?group=stations');
  const second = concurrent.get('/api/godseye/satellites?group=weather');
  await bothStarted;
  finishes.get('stations')(new Response('rate limit', { status: 429, headers: { 'retry-after': '86400' } }));
  await first;
  finishes.get('weather')(new Response('later short failure', { status: 503 }));
  const later = await second;
  assert.equal(later.response.headers.get('retry-after'), '86400', 'a concurrent short failure cannot shorten the earlier provider hold');
  assert.equal((await concurrent.get('/api/godseye/satellites?group=gps-ops')).response.headers.get('retry-after'), '86400');
  assert.equal(finishes.size, 2);
});

test('an upstream outage serves only a marked, time-bounded last-good cache, never an invented current snapshot', async t => {
  let now = NOW, down = false;
  const h = await harness(t, { clock: () => now, fetchImpl: async () => down ? new Response('down', { status: 503 }) : new Response(JSON.stringify(quake(now))) });
  await h.get('/api/godseye/quakes'); now += 60001; down = true;
  const stale = await h.get('/api/godseye/quakes');
  assert.equal(stale.response.status, 200); assert.equal(stale.response.headers.get('x-feed-cache'), 'STALE');
  assert.equal(stale.data.stale, true); assert.equal(stale.data.fetchedAt, NOW); assert.equal(stale.data.sourceAt, NOW); assert.match(stale.data.error, /503/);
  now += 3600001;
  assert.notEqual((await h.get('/api/godseye/quakes')).response.status, 200);
});

test('shared ADS-B cadence and budget cannot be bypassed by panning, different clients, military calls or restarts', async t => {
  let now = NOW, calls = 0;
  const cacheDir = temporary(t);
  const h = await harness(t, { cacheDir, clock: () => now, fetchImpl: async () => { calls++; return new Response(JSON.stringify(air(now))); } });
  const point = '/api/godseye/aircraft?lat=34.1&lon=-118';
  assert.equal((await h.get(point)).response.status, 200);
  assert.equal((await h.get(point)).data.cached, true);
  const pan = await h.get('/api/godseye/aircraft?lat=52.5&lon=13.4');
  assert.equal(pan.response.status, 429); assert.equal(pan.response.headers.get('retry-after'), '300'); assert.equal(calls, 1);
  assert.equal((await h.get('/api/godseye/military')).response.status, 200); assert.equal(calls, 2);
  await h.relay.close();
  const stateFile = path.join(cacheDir, 'state.json'), state = JSON.parse(readFileSync(stateFile));
  assert.equal(state.adsb.count, 2);
  state.adsb = { version: 2, attempts: Array(ADSB_DAILY_BUDGET).fill(now), count: ADSB_DAILY_BUDGET }; writeFileSync(stateFile, JSON.stringify(state));
  now += 600001;
  const b = await harness(t, { cacheDir, clock: () => now, fetchImpl: async () => { calls++; return new Response(JSON.stringify(air(now))); } });
  assert.equal((await b.get(point)).response.status, 429); assert.equal(calls, 2);
  now += 86400000;
  assert.equal((await b.get(point)).response.status, 200); assert.equal(calls, 3);
});

test('concurrent viewers share a request; revoking one does not cancel the other, revoking all aborts upstream', async t => {
  let calls = 0, finish, upstreamSignal, began;
  let started = new Promise(resolve => { began = resolve; });
  const h = await harness(t, { fetchImpl: async (_url, options) => {
    calls++; upstreamSignal = options.signal; began();
    return new Promise((resolve, reject) => {
      finish = () => resolve(new Response(JSON.stringify(quake(NOW))));
      options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
    });
  } });
  const a = new AbortController(), b = new AbortController();
  const first = fetch(h.base + '/api/godseye/quakes', { signal: a.signal }).catch(error => error);
  await started;
  const second = fetch(h.base + '/api/godseye/quakes', { signal: b.signal });
  await tick(); await tick();
  a.abort(); await first; await tick();
  assert.equal(upstreamSignal.aborted, false); finish(); assert.equal((await second).status, 200); assert.equal(calls, 1);
  // A different, uncached feed with its sole consumer revoked must be cancelled.
  started = new Promise(resolve => { began = resolve; });
  const c = new AbortController();
  const only = fetch(h.base + '/api/godseye/satellites?group=stations', { signal: c.signal }).catch(error => error);
  await started; c.abort(); await only;
  for (let i = 0; i < 10 && !upstreamSignal.aborted; i++) await tick();
  assert.equal(upstreamSignal.aborted, true);
});

test('timeouts and declared oversized responses fail closed with a cooldown instead of a hot retry loop', async t => {
  let calls = 0;
  const h = await harness(t, { timeout: 25, fetchImpl: async (_url, options) => { calls++; return new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true })); } });
  const timed = await h.get('/api/godseye/satellites?group=stations');
  assert.equal(timed.response.status, 504); assert.ok(Number(timed.response.headers.get('retry-after')) >= 900);
  assert.equal((await h.get('/api/godseye/satellites?group=weather')).response.status, 503); assert.equal(calls, 1);
  const huge = await harness(t, { fetchImpl: async () => new Response('{}', { headers: { 'content-length': String(20 * 1024 * 1024) } }) });
  assert.equal((await huge.get('/api/godseye/quakes')).response.status, 502);
});

class FakeSocket extends EventEmitter {
  static created = [];
  constructor(url, options) { super(); this.url = url; this.options = options; this.sent = []; this.terminated = 0; FakeSocket.created.push(this); }
  send(text) { this.sent.push(JSON.parse(text)); }
  terminate() { this.terminated++; this.emit('close'); }
}
const aisEnvelope = now => ({ MessageType: 'PositionReport', MetaData: { MMSI: 123456789, ShipName: 'SYNTHETIC TEST ONLY', time_utc: new Date(now).toISOString().replace('T', ' ').replace('Z', '000000 +0000 UTC') }, Message: { PositionReport: { UserID: 123456789, Latitude: 33.72, Longitude: -118.26, Sog: 10, Cog: 90 } } });

test('AIS is server-only and lazy, one bounded subscription is shared, and revoking the last lease closes it', () => {
  FakeSocket.created = []; let now = NOW;
  const relay = new AisRelay({ apiKey: 'SYNTHETIC-NOT-A-REAL-KEY', WebSocketImpl: FakeSocket, clock: () => now });
  try {
    assert.equal(FakeSocket.created.length, 0);
    assert.equal(relay.snapshot(SESSION_A).vessels.length, 0);
    const socket = FakeSocket.created[0]; socket.emit('open');
    assert.equal(socket.url, 'wss://stream.aisstream.io/v0/stream'); assert.equal(socket.sent.length, 1);
    assert.equal(socket.sent[0].APIKey, 'SYNTHETIC-NOT-A-REAL-KEY'); assert.equal(socket.sent[0].BoundingBoxes.length, 1);
    socket.emit('message', Buffer.from(JSON.stringify(aisEnvelope(now))));
    const snapshot = relay.snapshot(SESSION_B);
    assert.equal(snapshot.connected, true); assert.equal(snapshot.vessels.length, 1); assert.equal(FakeSocket.created.length, 1);
    assert.doesNotMatch(JSON.stringify(snapshot), /SYNTHETIC-NOT-A-REAL-KEY/);
    relay.release(SESSION_A); assert.equal(socket.terminated, 0);
    relay.release(SESSION_B); assert.equal(socket.terminated, 1); assert.equal(relay.vessels.size, 0);
    relay.snapshot(SESSION_A); const newer = FakeSocket.created[1]; newer.emit('open');
    socket.emit('message', Buffer.from(JSON.stringify(aisEnvelope(now)))); assert.equal(relay.vessels.size, 0, 'revoked socket generation cannot insert positions');
    now += 65001; relay.prune(); assert.equal(newer.terminated, 1);
  } finally { relay.close(); }
});

test('AIS schema rejects unavailable/out-of-bounds fixes, labels receipt-time fallback, and does not reconnect rapidly after rejection', () => {
  const row = aisPosition(aisEnvelope(NOW), NOW); assert.equal(row.ts, NOW); assert.equal(row.timeBasis, 'position');
  const missingTime = aisEnvelope(NOW); delete missingTime.MetaData.time_utc;
  assert.equal(aisPosition(missingTime, NOW).timeBasis, 'received');
  assert.equal(aisPosition(aisEnvelope(NOW - 121000), NOW), null);
  const bad = aisEnvelope(NOW); bad.Message.PositionReport.Latitude = 91; assert.equal(aisPosition(bad, NOW), null);
  assert.throws(() => aisBox('[[0,-180],[90,180]]'));
  FakeSocket.created = []; const relay = new AisRelay({ apiKey: 'NOT-A-REAL-KEY', WebSocketImpl: FakeSocket, clock: () => NOW });
  try {
    relay.snapshot(SESSION_A); const socket = FakeSocket.created[0]; socket.emit('open');
    socket.emit('message', Buffer.from('{"error":"invalid key NOT-A-REAL-KEY"}'));
    assert.throws(() => relay.snapshot(SESSION_A), /server-side key/);
    assert.equal(FakeSocket.created.length, 1); assert.doesNotMatch(relay.lastError, /NOT-A-REAL-KEY/);
  } finally { relay.close(); }
});

test('focused app server accepts preview hosts, serves only its public bundle and denies dotfiles/traversal/symlink escapes', async t => {
  const dir = temporary(t), root = path.join(dir, 'public'); mkdirSync(root);
  writeFileSync(path.join(root, 'index.html'), '<!doctype html><title>synthetic server test</title>');
  writeFileSync(path.join(dir, 'secret.txt'), 'DO NOT SERVE'); symlinkSync(path.join(dir, 'secret.txt'), path.join(root, 'escape.txt'));
  const app = createGodseyeServer({ root, cacheDir: path.join(dir, 'cache'), fetchImpl: async () => { throw new Error('no provider requests expected'); }, ais: new AisRelay({ apiKey: '' }) });
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve)); t.after(() => app.close());
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const index = await fetch(base + '/', { headers: { Host: '4175-sandbox.e2b.app' } });
  assert.equal(index.status, 200); assert.match(index.headers.get('content-type'), /text\/html/);
  for (const url of ['/.git/config', '/.env', '/%2e%2e%2fsecret.txt', '/escape.txt', '/tools/godseye-relay.mjs']) assert.equal((await fetch(base + url)).status, 404);
});

test('CelesTrak non-rate-limit HTTP 4xx requires human review even after a restart and two days', async t => {
  let now = NOW, calls = 0;
  const cacheDir = temporary(t), fetchImpl = async () => { calls++; return new Response('forbidden', { status: 403 }); };
  const a = await harness(t, { cacheDir, clock: () => now, fetchImpl });
  const first = await a.get('/api/godseye/satellites?group=stations');
  assert.equal(first.response.status, 403); assert.match(first.data.error, /Operator review/);
  await a.relay.close(); now += 2 * 86400000;
  const b = await harness(t, { cacheDir, clock: () => now, fetchImpl });
  const held = await b.get('/api/godseye/satellites?group=weather');
  assert.equal(held.response.status, 503); assert.match(held.data.error, /Operator review/); assert.equal(calls, 1);
});

test('new HTTP 200 data with an expired source time is unavailable rather than restamped as a current feed', async t => {
  const h = await harness(t, { fetchImpl: async () => new Response(JSON.stringify(quake(NOW - 2 * 3600000))) });
  const result = await h.get('/api/godseye/quakes');
  assert.equal(result.response.status, 502); assert.match(result.data.error, /timestamp.*too old/); assert.equal(result.data.data, undefined);
  const invalid = aisEnvelope(NOW); invalid.Message.PositionReport.Valid = false;
  assert.equal(aisPosition(invalid, NOW), null);
});


test('AISStream retirement day closes existing leases/sockets and never opens a replacement even with an existing key', () => {
  let now = AISSTREAM_RETIREMENT_AT - 1000;
  FakeSocket.created = [];
  const relay = new AisRelay({ apiKey: 'SYNTHETIC-KEY-NOT-REAL', WebSocketImpl: FakeSocket, clock: () => now });
  try {
    relay.snapshot(SESSION_A);
    const socket = FakeSocket.created[0]; socket.emit('open');
    assert.equal(relay.connected, true);
    now = AISSTREAM_RETIREMENT_AT;
    relay.prune();
    assert.equal(relay.connected, false); assert.equal(relay.leases.size, 0); assert.equal(relay.vessels.size, 0); assert.equal(socket.terminated, 1);
    assert.throws(() => relay.snapshot(SESSION_B), error => error.status === 410 && /2026-12-31/.test(error.message) && !error.message.includes('SYNTHETIC-KEY'));
    assert.equal(FakeSocket.created.length, 1, 'no retired-service retries or automatic alternate provider');
  } finally { relay.close(); }
  const restarted = new AisRelay({ apiKey: 'SYNTHETIC-KEY-NOT-REAL', WebSocketImpl: FakeSocket, clock: () => now + 86400000 });
  try { assert.throws(() => restarted.snapshot(SESSION_A), error => error.status === 410); assert.equal(FakeSocket.created.length, 1); }
  finally { restarted.close(); }
});
