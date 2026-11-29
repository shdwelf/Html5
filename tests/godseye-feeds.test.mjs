// Deterministic adapter tests: SYNTHETIC observations, not a live-provider check.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as satellite from '../vendor/satellite-v6/satellite.es.js';
import { PublicFeedGate } from '../js/godseye-network.js';
import { FEED_POLICY, ADSB_DAILY_BUDGET, LiveFeedClient, feedRequest, epochMilliseconds, retryDelay, parseGpCsv, normalizeAircraft, normalizeQuakes, normalizeVessels, feedFreshness, orbitalEpochUsable, reserveAdsbBudget, mergeProviderHold } from '../js/godseye-feeds.js';

const NOW = Date.parse('2026-11-17T12:00:00Z');
const HEADER = 'OBJECT_NAME,NORAD_CAT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT';
const gp = (name = 'SYNTHETIC TEST ONLY', id = '100057') => `${HEADER}\r\n${name},${id},2026-11-17T11:00:00.000000,15.49,.0007,51.6,209.2,72.8,287.3,.00009,.00004,0\r\n`;
const air = (now = NOW) => ({ now, ac: [{ hex: 'abc123', lat: 34.1, lon: -118, seen_pos: 1.25, flight: 'TEST ONLY ', gs: 100, track: 90 }] });
const quake = (now = NOW) => ({ type: 'FeatureCollection', metadata: { generated: now }, features: [{ geometry: { type: 'Point', coordinates: [-118, 34, 10] }, properties: { mag: 3, time: now - 1000, place: 'SYNTHETIC TEST ONLY' } }] });
const storage = () => { const map = new Map(); return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) }; };
function client(fetcher, options = {}) {
  const gate = new PublicFeedGate({ base: 'https://viewer.example.test/index.html', fetcher });
  const result = new LiveFeedClient({ gate, relay: false, clock: () => NOW, ...options });
  return { gate, result };
}

test('only canonical providers, bounded region and three GP groups; no legacy domain or open proxy', () => {
  assert.equal(feedRequest('satellites', { group: 'stations' }).url, 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=CSV');
  assert.equal(feedRequest('aircraft', { lat: 34.1, lon: -118 }, true).url, '/api/godseye/aircraft?lat=34.10&lon=-118.00');
  assert.equal(feedRequest('military').url, 'https://api.adsb.lol/v2/mil');
  assert.equal(feedRequest('quakes').url, 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson');
  for (const call of [() => feedRequest('foo'), () => feedRequest('satellites', { group: 'active' }), () => feedRequest('aircraft', { lat: 91 }), () => feedRequest('aircraft', { lon: Infinity }), () => feedRequest('vessels')]) assert.throws(call);
  assert.equal(FEED_POLICY.satellites.ttl, 7200000);
  assert.equal(FEED_POLICY.aircraft.ttl, 300000);
  assert.equal(FEED_POLICY.military.ttl, 600000);
  assert.equal(86400000 / FEED_POLICY.aircraft.ttl + 86400000 / FEED_POLICY.military.ttl, 432);
  assert.ok(ADSB_DAILY_BUDGET < 500);
});

test('GP CSV handles quoted commas/quotes/CRLF and six-digit catalog IDs without fabricating a TLE', () => {
  const rows = parseGpCsv(gp('"TEST, ""STATION"""'));
  assert.equal(rows[0].OBJECT_NAME, 'TEST, "STATION"');
  assert.equal(rows[0].NORAD_CAT_ID, '100057');
  assert.equal(rows[0].EPOCH, '2026-11-17T11:00:00.000000Z');
  const record = satellite.json2satrec(rows[0]);
  assert.equal(record.satnum, '100057');
  assert.equal(record.error, 0);
  const position = satellite.propagate(record, new Date(NOW)).position;
  assert.ok(position && [position.x, position.y, position.z].every(Number.isFinite));
  assert.ok(Math.hypot(position.x, position.y, position.z) > 6370);
  for (const data of ['<html>403</html>', 'a,b\n1,2', gp().replace(',15.49,', ',NaN,'), gp().replace(',.0007,', ',1.1,'), gp().replace(',100057,', ',bad,'), gp().replace(',2026-11', ',bad-11'), gp('"unterminated'), gp('bad"quote')]) assert.throws(() => parseGpCsv(data));
  assert.throws(() => parseGpCsv(gp(), 0));
  assert.throws(() => parseGpCsv('x'.repeat(16 * 1024 * 1024 + 1)), /size/);
});

test('vendored satellite.js is the pinned MIT OMM-capable distribution', () => {
  const provenance = JSON.parse(readFileSync(new URL('../vendor/satellite-v6/PROVENANCE.json', import.meta.url)));
  const source = readFileSync(new URL('../vendor/satellite-v6/satellite.es.js', import.meta.url));
  assert.equal(provenance.version, '6.0.2');
  assert.equal(createHash('sha256').update(source).digest('hex'), provenance.sha256);
  assert.match(readFileSync(new URL('../vendor/satellite-v6/LICENSE.md', import.meta.url), 'utf8'), /MIT/);
});

test('adsb.lol seconds AND milliseconds normalize correctly; invalid, stale and unlocated contacts do not become points', () => {
  const ms = normalizeAircraft(air(), { now: NOW });
  const sec = normalizeAircraft(air(NOW / 1000), { now: NOW });
  assert.equal(epochMilliseconds(null), null);
  assert.equal(epochMilliseconds(''), null);
  assert.equal(ms.sourceAt, NOW);
  assert.deepEqual(sec, ms);
  assert.equal(ms.records[0].ts, NOW - 1250);
  assert.equal(ms.records[0].flight, 'TEST ONLY');
  const malformed = { now: NOW, ac: [null, { hex: 'abc123', lat: null, lon: 0 }, { hex: 'abc123', lat: 91, lon: 0 }, { hex: 'BAD', lat: 0, lon: 0 }, { hex: 'abc123', lat: 34, lon: -118, seen_pos: 601 }, { hex: 'abc123', lat: 34, lon: -118, seen_pos: -1 }, { hex: 'abc123', lat: 34, lon: -118 }] };
  assert.equal(normalizeAircraft(malformed, { now: NOW }).records.length, 0);
  assert.equal(normalizeAircraft({ now: NOW, ac: [] }, { now: NOW }).records.length, 0, 'empty real coverage is not fabricated');
  assert.equal(normalizeAircraft(air(), { military: true, now: NOW }).records[0].mil, true);
  for (const input of [{}, { now: NOW, ac: null }, air(NOW * 1000), air(NOW - 2 * 86400000), air(NOW + 61000)]) assert.throws(() => normalizeAircraft(input, { now: NOW }));
});

test('USGS and AIS normalization reject schema errors, null coordinates, stale positions and AIS sentinel values', () => {
  const q = quake(); q.features.push(null, { geometry: null }, { geometry: { type: 'Point', coordinates: [null, 34, 1] }, properties: { time: NOW } });
  assert.equal(normalizeQuakes(q, 1200, NOW).records.length, 1);
  assert.throws(() => normalizeQuakes({ features: [] }, 1200, NOW));
  assert.throws(() => normalizeQuakes(quake(NOW + 61000), 1200, NOW));
  const vessels = normalizeVessels({ connected: true, vessels: [{ mmsi: '123456789', lat: 34, lon: -118, ts: NOW, kn: 102.3, course: 360, timeBasis: 'position' }, { mmsi: '987654321', lat: 34, lon: -118, ts: NOW - 121000 }] }, 1500, NOW);
  assert.equal(vessels.records.length, 1);
  assert.equal(vessels.records[0].kn, null);
  assert.equal(vessels.records[0].course, null);
  assert.throws(() => normalizeVessels({ vessels: [] }, 1500, NOW));
});

test('a client has no startup requests, requires consent for cached data too, and coalesces concurrent reads', async () => {
  let calls = 0, finish;
  const { gate, result } = client(() => { calls++; return new Promise(resolve => { finish = () => resolve(new Response(JSON.stringify(air()))); }); });
  assert.equal(calls, 0);
  await assert.rejects(result.read('aircraft'), /stopped/);
  assert.equal(calls, 0);
  gate.enable();
  const a = result.read('aircraft'), b = result.read('aircraft');
  finish();
  assert.deepEqual(await a, await b);
  assert.equal(calls, 1);
  const cached = await result.read('aircraft', { lat: 52.5, lon: 13.4 });
  assert.equal(cached.cached, true);
  assert.equal(cached.query.lat, 34.1, 'panning does not relabel the old coverage');
  assert.equal(calls, 1);
  gate.disable();
  await assert.rejects(result.read('aircraft'), /stopped/);
});

test('CelesTrak cache survives reloads without remembering permission or redownloading within two hours', async () => {
  let now = NOW, calls = 0;
  const disk = storage();
  const fetcher = async () => { calls++; return new Response(gp()); };
  const a = client(fetcher, { storage: disk, clock: () => now });
  a.gate.enable(); await a.result.read('satellites', { group: 'stations' }); a.gate.disable();
  const b = client(fetcher, { storage: disk, clock: () => now });
  await assert.rejects(b.result.read('satellites', { group: 'stations' }), /stopped/);
  b.gate.enable();
  assert.equal((await b.result.read('satellites', { group: 'stations' })).cached, true);
  assert.equal(calls, 1);
  now += 7200001;
  await b.result.read('satellites', { group: 'stations' });
  assert.equal(calls, 2);
});

test('Retry-After is not shortened; CelesTrak errors stop every group and never try .com', async () => {
  assert.equal(retryDelay('86400', NOW), 86400000);
  assert.equal(retryDelay(new Date(NOW + 7200000).toUTCString(), NOW), 7200000);
  assert.equal(retryDelay(null, NOW, 1234), 1234);
  const long = { until: NOW + 86400000, message: 'long Retry-After', reviewRequired: false };
  const short = { until: NOW + 900000, message: 'later short failure', reviewRequired: false };
  assert.deepEqual(mergeProviderHold(long, short), long, 'out-of-order failures never shorten a hold');
  assert.equal(mergeProviderHold({ ...short, reviewRequired: true }, long).reviewRequired, true);
  assert.equal(mergeProviderHold({ ...short, reviewRequired: true }, long).message, short.message, 'the human-review reason is preserved');
  const urls = [];
  const { gate, result } = client(async url => { urls.push(url); return new Response('rate limited', { status: 429, headers: { 'retry-after': '86400' } }); }, { storage: storage() });
  gate.enable();
  await assert.rejects(result.read('satellites', { group: 'stations' }), /429/);
  await assert.rejects(result.read('satellites', { group: 'weather' }), /Retry after/);
  assert.equal(urls.length, 1);
  assert.equal(new URL(urls[0]).hostname, 'celestrak.org');
});

test('the direct keyless daily budget works even with no browser storage', async () => {
  let calls = 0;
  const { gate, result } = client(async () => { calls++; return new Response(JSON.stringify(air())); });
  result.store('adsb-budget', { day: '2026-11-17', count: ADSB_DAILY_BUDGET });
  gate.enable();
  await assert.rejects(result.read('aircraft'), /budget/);
  assert.equal(calls, 0);
});

test('a failed refresh explicitly marks a last-good snapshot STALE instead of refreshing its timestamps', async () => {
  let now = NOW, fail = false;
  const { gate, result } = client(async () => fail ? new Response('down', { status: 503 }) : new Response(JSON.stringify(quake())), { clock: () => now });
  gate.enable(); const first = await result.read('quakes');
  now += 60001; fail = true;
  const stale = await result.read('quakes');
  assert.equal(stale.stale, true); assert.match(stale.error, /503/);
  assert.equal(stale.fetchedAt, first.fetchedAt); assert.equal(stale.sourceAt, first.sourceAt);
});

test('immediate disconnect/reconnect cannot publish or cache a response from the old epoch', async () => {
  const finishes = [];
  const { gate, result } = client(async () => new Promise(resolve => finishes.push(resolve)));
  gate.enable(); const old = result.read('quakes');
  gate.disable(); gate.enable(); const fresh = result.read('quakes');
  assert.equal(finishes.length, 2);
  finishes[0](new Response(JSON.stringify(quake())));
  await assert.rejects(old, /cancelled/);
  assert.equal(result.cache.size, 0);
  finishes[1](new Response(JSON.stringify(quake())));
  await fresh;
  assert.equal(result.cache.size, 1); assert.equal(result.pending.size, 0);
});

test('relay cache metadata remains cache metadata; malformed/old envelopes cannot claim live success', async () => {
  const calls = [];
  const envelope = { version: 1, kind: 'quakes', fetchedAt: NOW - 5000, data: quake(), upstream: feedRequest('quakes').url, query: {}, cached: true, stale: true, error: 'upstream unavailable' };
  const { gate, result } = client(async url => { calls.push(url); return new Response(JSON.stringify(envelope)); }, { relay: true });
  gate.enable(); const output = await result.read('quakes');
  assert.equal(output.fetchedAt, NOW - 5000); assert.equal(output.cached, true); assert.equal(output.stale, true);
  assert.equal(new URL(calls[0]).origin, 'https://viewer.example.test');
  const bad = client(async () => new Response(JSON.stringify({ ...envelope, fetchedAt: NOW + 86400000 })), { relay: true });
  bad.gate.enable(); await assert.rejects(bad.result.read('quakes'), /Invalid relay/);
});

test('same-origin relay requests are consent-gated too; only local revocation can POST after disconnect', async () => {
  let calls = 0;
  const gate = new PublicFeedGate({ base: 'https://viewer.example.test/', fetcher: async (_url, opts) => { calls++; assert.equal(opts.credentials, 'omit'); return new Response('{}'); } });
  await assert.rejects(gate.load('/api/godseye/quakes'), /disconnected/);
  assert.equal(calls, 0);
  await gate.load('/api/godseye/vessels/release', 'json', { method: 'POST' });
  await assert.rejects(gate.load('/not-revocation', 'json', { method: 'POST' }), /Only GET/);
  gate.enable(); await gate.load('/api/godseye/quakes'); gate.disable();
  assert.equal(calls, 2);
});

test('freshness limits use both source and fetch times, including orbital-model epochs and empty AIS', () => {
  const snapshot = { sourceAt: NOW, fetchedAt: NOW, stale: false };
  assert.deepEqual(feedFreshness('quakes', snapshot, NOW), { usable: true, stale: false });
  assert.deepEqual(feedFreshness('quakes', snapshot, NOW + 60001), { usable: true, stale: true });
  assert.equal(feedFreshness('quakes', snapshot, NOW + 3600001).usable, false);
  assert.equal(feedFreshness('quakes', { ...snapshot, sourceAt: NOW - 3600001 }, NOW).usable, false, 'newly fetched is not necessarily current');
  assert.equal(feedFreshness('aircraft', { ...snapshot, sourceAt: NOW + 60001 }, NOW).usable, false);
  assert.equal(feedFreshness('aircraft', { ...snapshot, fetchedAt: NOW + 60001 }, NOW).usable, false);
  assert.deepEqual(feedFreshness('vessels', { ...snapshot, sourceAt: null }, NOW), { usable: true, stale: false });
  assert.equal(feedFreshness('quakes', { ...snapshot, sourceAt: null }, NOW).usable, false);
  assert.equal(orbitalEpochUsable(NOW - 14 * 86400000, NOW), true);
  assert.equal(orbitalEpochUsable(NOW - 14 * 86400000 - 1, NOW), false);
  assert.equal(orbitalEpochUsable(NOW + 86400001, NOW), false);
  assert.deepEqual(feedFreshness('satellites', { ...snapshot, sourceAt: NOW - 3 * 86400000 }, NOW), { usable: true, stale: true });
});

test('old source data cannot be promoted by a fresh fetch or a falsified persisted GP sourceAt', async () => {
  const a = client(async () => new Response(JSON.stringify(quake(NOW - 2 * 3600000))));
  a.gate.enable(); await assert.rejects(a.result.read('quakes'), /too old/);
  assert.equal(a.result.cache.size, 0);
  const disk = storage();
  const expired = gp().replace('2026-11-17T11:00:00.000000', '2026-10-01T11:00:00.000000');
  disk.setItem('godseye.live.v3.satellites:stations', JSON.stringify({ kind: 'satellites', fetchedAt: NOW, sourceAt: NOW, data: expired }));
  const b = client(async () => new Response('down', { status: 503 }), { storage: disk });
  b.gate.enable(); await assert.rejects(b.result.read('satellites', { group: 'stations' }), /503/);
});

test('missing observation ages and magnitudes are not fabricated as zero', () => {
  const data = air();
  data.ac[0].seen_pos = null;
  assert.equal(normalizeAircraft(data, { now: NOW }).records.length, 0);
  data.ac[0].seen_pos = '0';
  assert.equal(normalizeAircraft(data, { now: NOW }).records.length, 0);
  const events = quake(); events.features[0].properties.mag = null;
  assert.equal(normalizeQuakes(events, 1200, NOW).records.length, 0);
});

test('adsb.lol budget is rolling 24 hours, not a midnight reset; legacy counters carry over conservatively', () => {
  const beforeMidnight = Date.parse('2026-11-17T23:59:00Z');
  const full = { version: 2, attempts: Array(ADSB_DAILY_BUDGET).fill(beforeMidnight) };
  assert.throws(() => reserveAdsbBudget(full, beforeMidnight + 120000), /rolling 24-hour/);
  assert.equal(reserveAdsbBudget(full, beforeMidnight + 86400000).count, 1);
  assert.throws(() => reserveAdsbBudget({ day: '2026-11-17', count: ADSB_DAILY_BUDGET }, beforeMidnight + 120000), /budget/);
  let state;
  for (let i = 0; i < ADSB_DAILY_BUDGET; i++) state = reserveAdsbBudget(state, NOW + i);
  assert.equal(state.count, ADSB_DAILY_BUDGET);
  assert.throws(() => reserveAdsbBudget(state, NOW + 500), error => error.status === 429 && Number(error.retryAfter) > 0);
});

test('CelesTrak HTTP 403 latches operator review across reloads and time; it never rotates hostnames', async () => {
  let now = NOW, calls = 0;
  const disk = storage();
  const fetcher = async () => { calls++; return new Response('not a feed', { status: 403 }); };
  const a = client(fetcher, { storage: disk, clock: () => now });
  a.gate.enable(); await assert.rejects(a.result.read('satellites', { group: 'stations' }), /403/);
  now += 2 * 86400000;
  const b = client(fetcher, { storage: disk, clock: () => now });
  b.gate.enable(); await assert.rejects(b.result.read('satellites', { group: 'weather' }), /Operator review/);
  assert.equal(calls, 1);
});
