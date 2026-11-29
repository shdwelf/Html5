// Fixed-provider same-origin relay. No URL parameter, credentials endpoint, open proxy,
// automatic startup polling, CORS bypass service or simulated fallback.
import path from 'node:path';
import { promises as fs, readFileSync } from 'node:fs';
import { FEED_POLICY, SAT_GROUP_IDS, feedRequest, reserveAdsbBudget, retryDelay, validateFeed, feedFreshness, mergeProviderHold } from '../js/godseye-feeds.js';
import { AisRelay } from './godseye-ais.mjs';

const PREFIX = '/api/godseye/';
const MAX_BYTES = 16 * 1024 * 1024;
function failure(status, message, retryAfter) { return Object.assign(new Error(message), { status, retryAfter: retryAfter === undefined ? undefined : String(retryAfter) }); }
function readJson(file) {
  try { const raw = readFileSync(file); return raw.length <= 20 * 1024 * 1024 ? JSON.parse(raw.toString('utf8')) : null; }
  catch { return null; }
}
function json(res, status, body, headers = {}) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(JSON.stringify(body));
}
export function sameSite(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  if (!req.headers.origin) return true; // Native CLI requests have no Origin.
  try {
    const origin = new URL(req.headers.origin);
    const hosts = [req.headers.host, req.headers['x-forwarded-host']?.split(',')[0]?.trim()].filter(Boolean);
    return ['http:', 'https:'].includes(origin.protocol) && hosts.includes(origin.host);
  } catch { return false; }
}
export function relayRequest(raw) {
  if (raw.length > 2048) throw failure(414, 'Feed request is too long.');
  const url = new URL(raw, 'http://relay.invalid');
  const kind = url.pathname.slice(PREFIX.length);
  if (!Object.hasOwn(FEED_POLICY, kind)) throw failure(404, 'Unknown GodEye feed.');
  const allowed = kind === 'satellites' ? ['group'] : kind === 'aircraft' ? ['lat', 'lon'] : [];
  if ([...url.searchParams.keys()].some(key => !allowed.includes(key)) || allowed.some(key => url.searchParams.getAll(key).length !== 1)) throw failure(400, 'Only documented feed parameters are allowed; arbitrary URLs are not accepted.');
  const params = kind === 'satellites' ? { group: url.searchParams.get('group') } : kind === 'aircraft' ? { lat: Number(url.searchParams.get('lat')), lon: Number(url.searchParams.get('lon')) } : {};
  if (kind === 'satellites' && !SAT_GROUP_IDS.includes(params.group)) throw failure(400, 'Unknown CelesTrak group.');
  if (kind === 'aircraft' && allowed.some(key => !url.searchParams.get(key)?.trim())) throw failure(400, 'A numeric map center is required.');
  try { return { kind, ...feedRequest(kind, params, kind === 'vessels') }; }
  catch { throw failure(400, 'Invalid feed parameters.'); }
}
async function responseBody(response, signal) {
  if (Number(response.headers.get('content-length')) > MAX_BYTES) throw failure(502, 'Provider response exceeds the 16 MiB limit.');
  const chunks = [];
  let bytes = 0;
  if (!response.body) throw failure(502, 'Provider returned no response body.');
  const reader = response.body.getReader();
  try {
    for (;;) {
      signal.throwIfAborted();
      const item = await reader.read();
      if (item.done) break;
      bytes += item.value.length;
      if (bytes > MAX_BYTES) { await reader.cancel(); throw failure(502, 'Provider response exceeds the 16 MiB limit.'); }
      chunks.push(item.value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks, bytes).toString('utf8');
}

export function createGodseyeRelay({ cacheDir = path.resolve('.cache/godseye-relay'), fetchImpl = globalThis.fetch, clock = Date.now, ais = new AisRelay(), timeout = 18_000 } = {}) {
  const stateFile = path.join(cacheDir, 'state.json');
  const persisted = readJson(stateFile);
  const state = persisted?.version === 1 ? persisted : { version: 1, adsb: null, holds: {}, next: {} };
  state.holds ||= {};
  state.next ||= {};
  const cache = new Map(), flights = new Map();
  let writes = Promise.resolve(), closed = false;
  const save = (file, value) => {
    const data = JSON.stringify(value);
    writes = writes.catch(() => {}).then(async () => {
      await fs.mkdir(cacheDir, { recursive: true });
      const temporary = file + '.tmp-' + process.pid;
      await fs.writeFile(temporary, data, { mode: 0o600 });
      await fs.rename(temporary, file);
    });
    // Read-only disks keep working in memory; do not emit response bodies or secrets to logs.
    writes.catch(() => {});
  };
  const saveState = () => save(stateFile, state);
  function remember(key, entry) {
    cache.delete(key);
    cache.set(key, entry);
    while (cache.size > 64) cache.delete(cache.keys().next().value);
  }
  function cachedEntry(request) {
    let entry = cache.get(request.url);
    if (!entry && request.kind === 'satellites') {
      const disk = readJson(path.join(cacheDir, `satellites-${request.query.group}.json`));
      if (disk?.version === 1 && disk.kind === request.kind && typeof disk.data === 'string' && Number.isFinite(disk.fetchedAt) && disk.fetchedAt <= clock() && clock() - disk.fetchedAt <= FEED_POLICY.satellites.maxStale) {
        try { const checked = validateFeed(request.kind, disk.data, clock()); entry = { ...disk, sourceAt: checked.sourceAt }; remember(request.url, entry); } catch { /* Reject corrupt/unvalidated disk data. */ }
      }
    }
    return entry;
  }
  function reserve(request) {
    const now = clock(), policy = FEED_POLICY[request.kind];
    if (policy.provider !== 'adsb.lol') return;
    if (Number(state.next[request.kind]) > now) throw failure(429, 'Shared adsb.lol polling interval: pan does not force another provider request.', Math.ceil((state.next[request.kind] - now) / 1000));
    state.adsb = reserveAdsbBudget(state.adsb, now);
    state.next[request.kind] = now + policy.ttl;
    saveState();
  }
  async function upstream(request, signal) {
    signal.throwIfAborted();
    const policy = FEED_POLICY[request.kind];
    reserve(request);
    try {
      const response = await fetchImpl(request.url, {
        signal, redirect: 'error', credentials: 'omit',
        headers: { 'User-Agent': 'Html5-GodEye/1.0 (+https://github.com/shdwelf/Html5)', Accept: request.kind === 'satellites' ? 'text/csv' : 'application/json', 'Accept-Encoding': 'gzip, deflate, br' },
      });
      if (response.status !== 200) {
        void response.body?.cancel().catch(() => {});
        // Do not relay error pages or private response headers.
        const error = failure(response.status, `${policy.provider} upstream HTTP ${response.status}.`, response.headers.get('retry-after') || undefined);
        throw error;
      }
      const text = await responseBody(response, signal);
      signal.throwIfAborted();
      let data;
      try { data = request.kind === 'satellites' ? text : JSON.parse(text); }
      catch { throw failure(502, `${policy.provider} returned invalid JSON.`); }
      let normalized;
      try { normalized = validateFeed(request.kind, data, clock()); }
      catch { throw failure(502, `${policy.provider} returned an invalid or old feed schema.`); }
      if (normalized.sourceAt !== null && clock() - normalized.sourceAt > policy.maxStale) throw failure(502, `${policy.provider} source timestamp is too old to display.`);
      const stale = request.kind !== 'satellites' && clock() - normalized.sourceAt > (request.kind === 'quakes' ? 180_000 : 120_000);
      const entry = { version: 1, kind: request.kind, provider: policy.provider, upstream: request.url, query: request.query, fetchedAt: clock(), sourceAt: normalized.sourceAt, data, stale, cached: false, error: stale ? 'Provider supplied an aging snapshot; check the source timestamp.' : '' };
      const freshness = feedFreshness(request.kind, entry, clock());
      if (!freshness.usable) throw failure(502, `${policy.provider} source/fetch timestamp is expired or invalid.`);
      entry.stale ||= freshness.stale;
      remember(request.url, entry);
      if (request.kind === 'satellites') save(path.join(cacheDir, `satellites-${request.query.group}.json`), entry);
      return entry;
    } catch (error) {
      if ((signal.aborted && !signal.reason?.providerTimeout) || closed) throw error;
      if (signal.reason?.providerTimeout) error = failure(504, `${policy.provider} upstream request timed out.`);
      const review = policy.provider === 'CelesTrak' && error.status >= 300 && error.status < 500 && error.status !== 429;
      const base = policy.provider === 'CelesTrak' ? (review ? 86400_000 : 15 * 60_000) : policy.ttl;
      const delay = Math.max(base, retryDelay(error.retryAfter, clock(), base));
      const networkCode = ['ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT'].includes(error.cause?.code) ? ` (${error.cause.code})` : '';
      const message = error.status ? error.message : `${policy.provider} upstream connection failed${networkCode}. Check egress/provider availability; no simulated data supplied.`;
      const hold = mergeProviderHold(state.holds[policy.provider], { until: clock() + delay, reviewRequired: review, message: message + (review ? ' Operator review required; automatic retries stopped.' : '') });
      state.holds[policy.provider] = hold;
      saveState();
      throw failure(error.status >= 400 && error.status <= 599 ? error.status : 502, hold.message, Math.ceil((hold.until - clock()) / 1000));
    }
  }
  async function subscribe(request, signal) {
    let flight = flights.get(request.url);
    if (flight?.controller.signal.aborted) { flights.delete(request.url); flight = null; }
    if (!flight) {
      if (flights.size >= 16) throw failure(503, 'Too many provider requests are in progress.', 30);
      const controller = new AbortController();
      flight = { controller, clients: new Set(), settled: false };
      // Count/reserve before the first await; different map centers cannot evade the quota.
      const timer = setTimeout(() => controller.abort(Object.assign(new Error('Provider request timed out.'), { providerTimeout: true })), timeout);
      timer.unref?.();
      flight.promise = Promise.resolve().then(() => upstream(request, controller.signal)).finally(() => {
        clearTimeout(timer);
        flight.settled = true;
        if (flights.get(request.url) === flight) flights.delete(request.url);
      });
      flight.promise.catch(() => {});
      flights.set(request.url, flight);
    }
    const token = Symbol();
    flight.clients.add(token);
    let abort;
    const revoked = new Promise((_, reject) => {
      abort = () => reject(new Error('Viewer request cancelled.'));
      signal.addEventListener('abort', abort, { once: true });
    });
    try { signal.throwIfAborted(); return await Promise.race([flight.promise, revoked]); }
    finally {
      signal.removeEventListener('abort', abort);
      flight.clients.delete(token);
      if (!flight.clients.size && !flight.settled) flight.controller.abort();
    }
  }
  async function snapshot(request, signal) {
    const policy = FEED_POLICY[request.kind], now = clock();
    const entry = cachedEntry(request);
    if (entry && feedFreshness(request.kind, entry, now).usable && now - entry.fetchedAt < policy.ttl) return { ...entry, cached: true, stale: feedFreshness(request.kind, entry, now).stale };
    const hold = state.holds[policy.provider];
    if (hold?.reviewRequired || hold?.until > now) {
      if (entry && feedFreshness(request.kind, entry, now).usable) return { ...entry, cached: true, stale: true, error: hold.message };
      throw failure(503, hold.message, hold.until > now ? Math.ceil((hold.until - now) / 1000) : undefined);
    }
    try { return await subscribe(request, signal); }
    catch (error) {
      if (signal.aborted) throw error;
      if (entry && feedFreshness(request.kind, entry, clock()).usable) return { ...entry, cached: true, stale: true, error: error.message };
      throw error;
    }
  }
  async function handle(req, res, next = () => json(res, 404, { error: 'Not found.' })) {
    if (!req.url?.startsWith(PREFIX)) return next();
    if (closed) return json(res, 503, { error: 'Relay is shutting down.' });
    if (!sameSite(req)) return json(res, 403, { error: 'Cross-site provider requests are not allowed.' });
    if (req.url === PREFIX + 'vessels/release') {
      if (req.method !== 'POST') return json(res, 405, { error: 'Use POST for AIS revocation.' }, { Allow: 'POST' });
      ais.release(req.headers['x-godseye-session']);
      return json(res, 200, { released: true });
    }
    if (req.method !== 'GET') return json(res, 405, { error: 'Only GET is supported.' }, { Allow: 'GET' });
    const controller = new AbortController();
    const abort = () => { if (!res.writableEnded) controller.abort(); };
    res.on('close', abort);
    let request;
    try {
      request = relayRequest(req.url);
      let result;
      if (request.kind === 'vessels') {
        const data = ais.snapshot(req.headers['x-godseye-session']);
        const checked = validateFeed('vessels', data, clock());
        result = { version: 1, kind: 'vessels', provider: 'AISStream', upstream: 'wss://stream.aisstream.io/v0/stream', query: { coverage: data.coverage }, fetchedAt: clock(), sourceAt: checked.sourceAt, data, cached: false, stale: false };
      } else result = await snapshot(request, controller.signal);
      if (!controller.signal.aborted) json(res, 200, result, { 'X-Feed-Provider': result.provider, 'X-Feed-Cache': result.stale ? 'STALE' : result.cached ? 'HIT' : 'MISS' });
    } catch (error) {
      if (!controller.signal.aborted) json(res, error.status >= 400 && error.status <= 599 ? error.status : 502, { error: error.status ? error.message : 'Provider request timed out or was unavailable. No simulated data supplied.' }, error.retryAfter ? { 'Retry-After': String(error.retryAfter) } : {});
    } finally { res.off('close', abort); }
  }
  async function close() {
    closed = true;
    for (const flight of flights.values()) flight.controller.abort();
    ais.close();
    await writes.catch(() => {});
  }
  return { handle, close };
}

export function godseyeRelayPlugin(options) {
  const install = server => {
    const relay = createGodseyeRelay(options);
    server.middlewares.use((req, res, next) => { relay.handle(req, res, next).catch(() => json(res, 500, { error: 'Feed relay unavailable.' })); });
    server.httpServer?.once('close', () => { void relay.close(); });
  };
  return { name: 'godseye-fixed-provider-relay', configureServer: install, configurePreviewServer: install };
}
