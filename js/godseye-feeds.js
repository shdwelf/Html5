// Real-provider schemas and conservative scheduling, shared by browser and relay.
// No demo observations, random contacts, fixtures or substitute providers here.
export const FEED_POLICY = Object.freeze({
  satellites: Object.freeze({ provider: 'CelesTrak', ttl: 2 * 3600_000, maxStale: 14 * 86400_000 }),
  aircraft: Object.freeze({ provider: 'adsb.lol', ttl: 5 * 60_000, maxStale: 10 * 60_000 }),
  military: Object.freeze({ provider: 'adsb.lol', ttl: 10 * 60_000, maxStale: 15 * 60_000 }),
  quakes: Object.freeze({ provider: 'USGS', ttl: 60_000, maxStale: 3600_000 }),
  vessels: Object.freeze({ provider: 'AISStream', ttl: 30_000, maxStale: 120_000 }),
});
export const SAT_GROUP_IDS = Object.freeze(['stations', 'gps-ops', 'weather']);
export const ADSB_DAILY_BUDGET = 440; // 288 regional + 144 military/day, below the documented 500/IP.

// A successful HTTP request does not make an old source current. Apply these limits
// to cached responses AND already-rendered layers while a provider is unavailable.
export function orbitalEpochUsable(epochAt, now = Date.now()) {
  return Number.isFinite(epochAt) && epochAt <= now + 86400_000 && now - epochAt <= FEED_POLICY.satellites.maxStale;
}
export function feedFreshness(kind, snapshot, now = Date.now()) {
  const policy = FEED_POLICY[kind];
  if (!policy || !snapshot) return { usable: false, stale: false };
  const fetched = snapshot.fetchedAt, source = snapshot.sourceAt;
  const fetchValid = Number.isFinite(fetched) && fetched <= now + 60_000 && now - fetched <= policy.maxStale;
  const sourceValid = source === null && kind === 'vessels' || (kind === 'satellites'
    ? orbitalEpochUsable(source, now)
    : Number.isFinite(source) && source <= now + 60_000 && now - source <= policy.maxStale);
  const usable = !!(fetchValid && sourceValid);
  const agingSource = kind === 'satellites' ? 2 * 86400_000 : policy.ttl + 60_000;
  return { usable, stale: usable && !!(snapshot.stale || now - fetched > policy.ttl || source !== null && now - source > agingSource) };
}

export function feedRequest(kind, { group, lat = 34.10, lon = -118.00 } = {}, relay = false) {
  if (!FEED_POLICY[kind]) throw new Error('Unknown feed.');
  if (kind === 'satellites' && !SAT_GROUP_IDS.includes(group)) throw new Error('Unknown satellite group.');
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('Invalid map center.');
  const point = `lat/${lat.toFixed(2)}/lon/${lon.toFixed(2)}/dist/250`;
  const urls = {
    satellites: `https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=CSV`,
    aircraft: `https://api.adsb.lol/v2/${point}`,
    military: 'https://api.adsb.lol/v2/mil',
    quakes: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',
  };
  if (kind === 'vessels' && !relay) throw new Error('Live AIS requires the same-origin relay and a server-side AISStream key.');
  const suffix = kind === 'satellites' ? `?group=${group}` : kind === 'aircraft' ? `?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}` : '';
  return {
    url: relay ? `/api/godseye/${kind}${suffix}` : urls[kind],
    // One regional snapshot per interval, even if the camera moves. Show its original coverage.
    key: kind === 'satellites' ? `${kind}:${group}` : kind,
    format: relay || kind !== 'satellites' ? 'json' : 'text',
    query: kind === 'satellites' ? { group } : kind === 'aircraft' ? { lat: +lat.toFixed(2), lon: +lon.toFixed(2), radiusNm: 250 } : {},
  };
}

export function epochMilliseconds(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  // readsb deployments use both seconds and milliseconds. Never multiply a millisecond epoch again.
  return number < 100_000_000_000 ? number * 1000 : number;
}
export function retryDelay(raw, now = Date.now(), fallback = 15 * 60_000) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  const seconds = Number(raw);
  const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(raw) - now;
  // Do not shorten a provider's Retry-After to a few seconds/minutes.
  return Number.isFinite(delay) && delay > 0 ? Math.max(1000, delay) : fallback;
}
// Concurrent provider failures must not shorten a longer Retry-After or erase a
// human-review latch established by another group/viewer already in flight.
export function mergeProviderHold(previous, current) {
  const keepPreviousReason = previous && (previous.reviewRequired && !current.reviewRequired ||
    !!previous.reviewRequired === !!current.reviewRequired && previous.until > current.until);
  return {
    ...(keepPreviousReason ? previous : current),
    until: Math.max(Number(previous?.until) || 0, current.until),
    reviewRequired: !!(previous?.reviewRequired || current.reviewRequired),
  };
}
export function reserveAdsbBudget(previous, now = Date.now()) {
  const windowMs = 86400_000;
  let attempts;
  if (Array.isArray(previous?.attempts)) {
    attempts = previous.attempts.filter(at => Number.isFinite(at) && at > now - windowMs).sort((a, b) => a - b);
  } else {
    // Legacy UTC-day counters cannot identify individual request times. Carry a
    // potentially overlapping count for a full window rather than resetting it.
    const legacyDay = Date.parse(previous?.day);
    const count = Number.isInteger(previous?.count) && legacyDay + 2 * windowMs > now
      ? Math.max(0, Math.min(ADSB_DAILY_BUDGET, previous.count)) : 0;
    attempts = Array(count).fill(now);
  }
  if (attempts.length >= ADSB_DAILY_BUDGET) {
    throw Object.assign(new Error('adsb.lol rolling 24-hour request budget exhausted; no fallback observations supplied.'), {
      status: 429, retryAfter: String(Math.max(1, Math.ceil((attempts[0] + windowMs - now) / 1000))),
    });
  }
  attempts.push(now);
  return { version: 2, attempts, count: attempts.length };
}

// RFC4180 CSV (quoted commas, escaped quotes, CRLF), with bounded rows/columns/input.
export function parseGpCsv(text, cap = 512) {
  if (typeof text !== 'string' || text.length > 16 * 1024 * 1024 || !Number.isInteger(cap) || cap < 1 || cap > 20_000) throw new Error('Invalid GP CSV size/limit.');
  const rows = [];
  let row = [], value = '', quoted = false, closed = false;
  const field = () => { row.push(value); value = ''; closed = false; if (row.length > 40) throw new Error('Too many GP columns.'); };
  const line = () => { field(); if (row.some(Boolean)) rows.push(row); row = []; if (rows.length > 20_000) throw new Error('Too many GP rows.'); };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') { value += '"'; i++; }
        else { quoted = false; closed = true; }
      } else value += char;
    } else if (char === '"') {
      if (value || closed) throw new Error('Invalid quoted GP field.');
      quoted = true;
    } else if (char === ',') field();
    else if (char === '\n' || char === '\r') { line(); if (char === '\r' && text[i + 1] === '\n') i++; }
    else { if (closed) throw new Error('Invalid trailing GP field text.'); value += char; }
  }
  if (quoted) throw new Error('Unterminated GP field.');
  if (value || row.length || closed) line();
  const header = rows.shift()?.map(name => name.replace(/^\uFEFF/, '').trim());
  const numeric = ['MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT'];
  if (!header || new Set(header).size !== header.length || !['OBJECT_NAME', 'NORAD_CAT_ID', 'EPOCH', ...numeric].every(name => header.includes(name))) throw new Error('Missing/duplicate OMM GP columns.');
  const output = [];
  for (const fields of rows) {
    if (fields.length !== header.length) continue;
    const item = Object.fromEntries(header.map((key, i) => [key, fields[i]]));
    const epoch = item.EPOCH.endsWith('Z') ? item.EPOCH : item.EPOCH + 'Z';
    if (!/^\d{1,9}$/.test(item.NORAD_CAT_ID) || Number(item.NORAD_CAT_ID) < 1 || !/^\d{4}-\d\d-\d\dT/.test(epoch) || !Number.isFinite(Date.parse(epoch))) continue;
    for (const key of numeric) item[key] = item[key].trim() === '' ? NaN : Number(item[key]);
    if (!numeric.every(key => Number.isFinite(item[key])) || item.MEAN_MOTION <= 0 || item.MEAN_MOTION > 20 || item.ECCENTRICITY < 0 || item.ECCENTRICITY >= 1 || item.INCLINATION < 0 || item.INCLINATION > 180) continue;
    item.OBJECT_NAME = item.OBJECT_NAME.slice(0, 120);
    item.EPOCH = epoch;
    output.push(item);
    if (output.length >= cap) break;
  }
  if (!output.length) throw new Error('No usable GP orbital records.');
  return output;
}

export function normalizeAircraft(payload, { military = false, max = 4096, now = Date.now() } = {}) {
  if (!Array.isArray(payload?.ac) || payload.ac.length > 100_000) throw new Error('Invalid adsb.lol aircraft payload.');
  const sourceAt = epochMilliseconds(payload.now);
  if (sourceAt === null || sourceAt > now + 60_000 || sourceAt < now - 24 * 3600_000) throw new Error('Invalid, future or old aircraft snapshot timestamp.');
  const records = [];
  for (const ac of payload.ac) {
    if (!Number.isFinite(ac?.lat) || !Number.isFinite(ac?.lon) || Math.abs(ac.lat) > 90 || Math.abs(ac.lon) > 180 || !/^~?[0-9a-f]{6}$/i.test(String(ac.hex))) continue;
    const age = ac.seen_pos ?? ac.seen;
    if (!Number.isFinite(age) || age < 0 || age > 600) continue;
    const num = key => typeof ac[key] === 'number' && Number.isFinite(ac[key]) ? ac[key] : null;
    records.push({
      hex: String(ac.hex).toLowerCase(), mil: military,
      flight: String(ac.flight || ac.r || '').trim().slice(0, 32) || null,
      type: String(ac.t || '').slice(0, 16) || null,
      lat: ac.lat, lon: ac.lon,
      altFt: num('alt_baro') ?? num('alt_geom'), gs: num('gs'), track: num('track'),
      vs: num('baro_rate') ?? num('geom_rate'), ts: sourceAt - age * 1000,
    });
    if (records.length >= max) break;
  }
  return { records, sourceAt };
}

export function normalizeQuakes(payload, max = 1200, now = Date.now()) {
  if (payload?.type !== 'FeatureCollection' || !Array.isArray(payload.features) || payload.features.length > 100_000 || !Number.isFinite(payload.metadata?.generated) || payload.metadata.generated > now + 60_000 || payload.metadata.generated < now - 86400_000) throw new Error('Invalid/old USGS GeoJSON snapshot.');
  const records = payload.features.filter(f => f?.geometry?.type === 'Point' && Array.isArray(f.geometry.coordinates) && f.geometry.coordinates.length >= 3)
    .map(f => ({ mag: f.properties?.mag, place: String(f.properties?.place || 'unknown region').slice(0, 200), time: f.properties?.time, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], depth: f.geometry.coordinates[2] }))
    .filter(q => [q.mag, q.time, q.lat, q.lon, q.depth].every(Number.isFinite) && q.time <= now + 60_000 && Math.abs(q.lat) <= 90 && Math.abs(q.lon) <= 180)
    .sort((a, b) => b.mag - a.mag).slice(0, max);
  return { records, sourceAt: payload.metadata.generated };
}

export function normalizeVessels(payload, max = 1500, now = Date.now()) {
  if (!Array.isArray(payload?.vessels) || payload.vessels.length > 10_000 || typeof payload.connected !== 'boolean') throw new Error('Invalid AIS snapshot.');
  const records = payload.vessels.filter(s => s && /^\d{9}$/.test(String(s.mmsi)) && [s.lat, s.lon, s.ts].every(Number.isFinite) && Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180 && s.ts <= now + 60_000 && s.ts >= now - 120_000)
    .slice(0, max).map(s => ({
      id: String(s.mmsi), name: String(s.name || '').trim().slice(0, 100), lat: s.lat, lon: s.lon, ts: s.ts,
      kn: Number.isFinite(s.kn) && s.kn >= 0 && s.kn < 102.3 ? s.kn : null,
      course: Number.isFinite(s.course) && s.course >= 0 && s.course < 360 ? s.course : null,
      timeBasis: s.timeBasis === 'position' ? 'position' : 'received',
    }));
  return { records, sourceAt: records.length ? Math.max(...records.map(s => s.ts)) : null, connected: payload.connected, coverage: String(payload.coverage || '').slice(0, 180) };
}

export function validateFeed(kind, data, now = Date.now()) {
  if (kind === 'satellites') {
    const records = parseGpCsv(data);
    return { records, sourceAt: Math.max(...records.map(s => Date.parse(s.EPOCH))) };
  }
  if (kind === 'aircraft' || kind === 'military') return normalizeAircraft(data, { military: kind === 'military', now });
  if (kind === 'quakes') return normalizeQuakes(data, 1200, now);
  if (kind === 'vessels') return normalizeVessels(data, 1500, now);
  throw new Error('Unknown feed.');
}

export class LiveFeedClient {
  constructor({ gate, relay = true, storage, clock = Date.now } = {}) {
    this.gate = gate;
    this.relay = relay;
    this.storage = storage;
    this.clock = clock;
    this.cache = new Map();
    this.pending = new Map();
    this.metadata = new Map(); // Also works when browser storage is unavailable.
    this.session = null;
  }
  stored(key) {
    if (this.metadata.has(key)) return this.metadata.get(key);
    try { return JSON.parse(this.storage?.getItem('godseye.live.v3.' + key) || 'null'); }
    catch { return null; }
  }
  store(key, value) {
    this.metadata.set(key, value);
    try { this.storage?.setItem('godseye.live.v3.' + key, JSON.stringify(value)); }
    catch { /* Best effort persistence. The relay owns the shared durable quota/cache. */ }
  }
  connect() { this.session = globalThis.crypto?.randomUUID?.() || null; }
  async releaseVessels() {
    const session = this.session;
    this.session = null;
    if (!session || !this.relay) return;
    try {
      // Local revocation only: this endpoint cannot initiate any upstream request.
      await this.gate.load('/api/godseye/vessels/release', 'json', {
        method: 'POST', timeout: 3000, keepalive: true, headers: { 'x-godseye-session': session },
      });
    } catch { /* Unload/offline fallback: backend leases expire after 65 seconds. */ }
  }
  async read(kind, params = {}) {
    if (!this.gate.allowed) throw new Error('Live feeds are stopped.');
    const request = feedRequest(kind, params, this.relay);
    const policy = FEED_POLICY[kind];
    const now = this.clock(), epoch = this.gate.epoch;
    let cached = this.cache.get(request.key);
    if (!cached && kind === 'satellites') {
      const persisted = this.stored(request.key);
      if (persisted?.kind === kind && typeof persisted.data === 'string' && Number.isFinite(persisted.fetchedAt) && persisted.fetchedAt <= now && now - persisted.fetchedAt <= policy.maxStale) {
        try { const checked = validateFeed(kind, persisted.data, now); cached = { ...persisted, sourceAt: checked.sourceAt }; this.cache.set(request.key, cached); } catch { /* Corrupt cache is not a feed. */ }
      }
    }
    if (cached && feedFreshness(kind, cached, now).usable && cached.fetchedAt <= now && now - cached.fetchedAt < policy.ttl && !cached.stale) return { ...cached, cached: true, stale: feedFreshness(kind, cached, now).stale };
    const hold = this.stored('hold:' + policy.provider);
    if (hold?.reviewRequired || hold?.until > now) {
      if (cached && feedFreshness(kind, cached, now).usable) return { ...cached, stale: true, error: hold.message };
      throw new Error(hold.message + (hold.reviewRequired ? ' Operator review is required before any retry.' : ' Retry after ' + new Date(hold.until).toISOString()));
    }
    const pending = this.pending.get(request.key);
    if (pending?.epoch === epoch) return pending.promise;
    let promise;
    promise = (async () => {
      try {
        if (!this.relay && policy.provider === 'adsb.lol') {
          this.store('adsb-budget', reserveAdsbBudget(this.stored('adsb-budget'), now));
        }
        const response = await this.gate.load(request.url, request.format, {
          timeout: 20_000,
          headers: kind === 'vessels' && this.session ? { 'x-godseye-session': this.session } : {},
        });
        if (!this.gate.active(epoch)) throw new Error('Live request cancelled.');
        const data = this.relay ? response?.data : response;
        if (this.relay && (response?.version !== 1 || response.kind !== kind || !Number.isFinite(response.fetchedAt) || response.fetchedAt > this.clock() + 60_000)) throw new Error('Invalid relay envelope.');
        const checked = validateFeed(kind, data, this.clock());
        const entry = {
          kind, data, fetchedAt: this.relay ? response.fetchedAt : this.clock(), sourceAt: checked.sourceAt,
          source: policy.provider, upstream: this.relay ? response.upstream : request.url,
          query: this.relay ? response.query : request.query,
          cached: this.relay ? !!response.cached : false, stale: this.relay ? !!response.stale : false,
          error: this.relay ? String(response.error || '').slice(0, 200) : '',
        };
        const freshness = feedFreshness(kind, entry, this.clock());
        if (!freshness.usable) throw new Error('Provider snapshot is too old to display or has an invalid/future timestamp.');
        entry.stale ||= freshness.stale;
        this.cache.set(request.key, entry);
        if (kind === 'satellites') this.store(request.key, entry);
        return entry;
      } catch (error) {
        // A response from a revoked epoch must never cache data, impose a new cooldown,
        // or publish an old success after the operator immediately reconnects.
        if (!this.gate.active(epoch)) throw error;
        const minimum = policy.provider === 'CelesTrak' ? 15 * 60_000 : policy.ttl;
        const review = policy.provider === 'CelesTrak' && error.status >= 300 && error.status < 500 && error.status !== 429;
        const delay = Math.max(minimum, retryDelay(error.retryAfter, this.clock(), review ? 86400_000 : minimum));
        const hold = mergeProviderHold(this.stored('hold:' + policy.provider), { until: this.clock() + delay, reviewRequired: review, message: `${policy.provider}: ${String(error.message).slice(0, 180)}${review ? ' Operator review required; automatic retries stopped.' : ''}` });
        this.store('hold:' + policy.provider, hold);
        if (cached && feedFreshness(kind, cached, this.clock()).usable) return { ...cached, stale: true, error: hold.message };
        throw error;
      }
    })().finally(() => { if (this.pending.get(request.key)?.promise === promise) this.pending.delete(request.key); });
    this.pending.set(request.key, { epoch, promise });
    return promise;
  }
}
