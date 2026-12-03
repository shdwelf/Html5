// Optional, server-only AISStream transport. Never import this module in a browser.
import WebSocket from 'ws';

export const AISSTREAM_RETIREMENT_AT = Date.parse('2026-12-31T00:00:00Z');
const LEASE_MS = 65_000;
const MAX_VESSELS = 1500;
const POSITION_TYPES = new Set(['PositionReport', 'StandardClassBPositionReport', 'ExtendedClassBPositionReport']);
const DEFAULT_BOX = [[32, -121], [35, -116]]; // Bounded Southern California / LA approaches, not global coverage.
const sessionPattern = /^[A-Za-z0-9_-]{20,80}$|^[a-f\d-]{36}$/i;
function failure(status, message, retryAfter = 60) {
  return Object.assign(new Error(message), { status, retryAfter: String(retryAfter) });
}
export function aisBox(value) {
  const box = value ? JSON.parse(value) : DEFAULT_BOX;
  if (!Array.isArray(box) || box.length !== 2 || !box.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) || box[0][0] < -90 || box[1][0] > 90 || box[0][1] < -180 || box[1][1] > 180 || box[0][0] >= box[1][0] || box[0][1] >= box[1][1] || (box[1][0] - box[0][0]) * (box[1][1] - box[0][1]) > 100) throw new Error('GODSEYE_AIS_BBOX must be a bounded [[south,west],[north,east]] JSON box, at most 100 square degrees.');
  return box;
}
export function aisPosition(envelope, receivedAt = Date.now()) {
  if (!POSITION_TYPES.has(envelope?.MessageType)) return null;
  const report = envelope.Message?.[envelope.MessageType];
  if (!report || report.Valid === false) return null;
  const metadata = envelope.MetaData;
  const mmsi = String(metadata?.MMSI ?? report?.UserID ?? '');
  const lat = report?.Latitude, lon = report?.Longitude;
  if (!/^\d{9}$/.test(mmsi) || ![lat, lon].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  // AISStream time_utc can contain nanoseconds and the suffix "+0000 UTC".
  const raw = typeof metadata?.time_utc === 'string' ? metadata.time_utc.trim() : '';
  const normalized = raw.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1').replace(/\s*\+0000\s+UTC$/, 'Z');
  const parsed = Date.parse(normalized);
  if (Number.isFinite(parsed) && (parsed > receivedAt + 60_000 || parsed < receivedAt - 120_000)) return null;
  return {
    mmsi, name: String(metadata?.ShipName || '').trim().slice(0, 100), lat, lon,
    ts: Number.isFinite(parsed) ? parsed : receivedAt,
    timeBasis: Number.isFinite(parsed) ? 'position' : 'received',
    kn: Number.isFinite(report.Sog) && report.Sog >= 0 && report.Sog < 102.3 ? report.Sog : null,
    course: Number.isFinite(report.Cog) && report.Cog >= 0 && report.Cog < 360 ? report.Cog : null,
  };
}

export class AisRelay {
  constructor({ apiKey = process.env.AISSTREAM_API_KEY || '', box = aisBox(process.env.GODSEYE_AIS_BBOX), WebSocketImpl = WebSocket, clock = Date.now } = {}) {
    this.apiKey = apiKey;
    this.box = box;
    this.WebSocketImpl = WebSocketImpl;
    this.clock = clock;
    this.leases = new Map();
    this.vessels = new Map();
    this.socket = null;
    this.timer = null;
    this.connected = false;
    this.cooldownUntil = 0;
    this.failures = 0;
    this.lastError = '';
  }
  validSession(session) { return typeof session === 'string' && sessionPattern.test(session); }
  prune() {
    const now = this.clock();
    if (now >= AISSTREAM_RETIREMENT_AT) { this.close(); return; }
    for (const [id, until] of this.leases) if (until <= now) this.leases.delete(id);
    for (const [id, row] of this.vessels) if (row.ts < now - 120_000) this.vessels.delete(id);
    if (!this.leases.size) this.stop();
  }
  release(session) {
    if (this.validSession(session)) this.leases.delete(session);
    this.prune();
  }
  stop() {
    const socket = this.socket;
    this.socket = null;
    this.connected = false;
    this.vessels.clear();
    clearInterval(this.timer);
    this.timer = null;
    if (socket) {
      try { socket.terminate(); } catch { /* Already closed. */ }
    }
  }
  close() { this.leases.clear(); this.stop(); }
  snapshot(session) {
    if (this.clock() >= AISSTREAM_RETIREMENT_AT) { this.close(); throw failure(410, 'Live AIS unavailable: AISStream announced shutdown on 2026-12-31 UTC. No replacement provider configured.', 86400); }
    if (!this.apiKey) throw failure(503, 'Live AIS unavailable: AISSTREAM_API_KEY is not configured on the server. AISStream has disabled new keys and announced shutdown on 2026-12-31 UTC.', 300);
    if (!this.validSession(session)) throw failure(400, 'Live AIS requires a transient viewer session, not an API key in the browser.');
    this.prune();
    if (!this.leases.has(session) && this.leases.size >= 64) throw failure(503, 'AIS viewer lease limit reached.');
    if (this.clock() < this.cooldownUntil) throw failure(503, this.lastError || 'AISStream connection cooling down.', Math.ceil((this.cooldownUntil - this.clock()) / 1000));
    this.leases.set(session, this.clock() + LEASE_MS);
    if (!this.socket) this.open();
    const vessels = [...this.vessels.values()];
    return {
      connected: this.connected, state: this.connected ? 'connected' : 'connecting', vessels,
      coverage: `${this.box[0].join(',')} to ${this.box[1].join(',')} (AISStream receiver coverage only)`,
    };
  }
  open() {
    if (this.clock() >= AISSTREAM_RETIREMENT_AT) { this.close(); return; }
    // The constructor and the HTTP server never call this until a consented vessel GET.
    const socket = new this.WebSocketImpl('wss://stream.aisstream.io/v0/stream', {
      handshakeTimeout: 12_000, maxPayload: 1024 * 1024, perMessageDeflate: true,
    });
    this.socket = socket;
    const current = () => this.socket === socket;
    socket.on('open', () => {
      if (this.clock() >= AISSTREAM_RETIREMENT_AT) { this.close(); return; }
      if (!current() || !this.leases.size) return;
      this.connected = true;
      this.lastError = '';
      // Subscribe immediately (provider requires this within three seconds). Key stays server-side.
      socket.send(JSON.stringify({ APIKey: this.apiKey, BoundingBoxes: [this.box], FilterMessageTypes: [...POSITION_TYPES] }));
    });
    socket.on('message', bytes => {
      if (this.clock() >= AISSTREAM_RETIREMENT_AT) { this.close(); return; }
      if (!current() || bytes.length > 64 * 1024) return;
      let envelope;
      try { envelope = JSON.parse(bytes.toString()); } catch { return; }
      if (envelope?.error || envelope?.Error) {
        this.lastError = 'AISStream rejected the subscription. Check the server-side key/account.';
        this.cooldownUntil = this.clock() + 3600_000;
        this.stop();
        return;
      }
      const row = aisPosition(envelope, this.clock());
      if (!row || row.lat < this.box[0][0] || row.lat > this.box[1][0] || row.lon < this.box[0][1] || row.lon > this.box[1][1]) return;
      if (this.vessels.get(row.mmsi)?.ts > row.ts) return;
      this.failures = 0;
      this.vessels.delete(row.mmsi);
      this.vessels.set(row.mmsi, row);
      while (this.vessels.size > MAX_VESSELS) this.vessels.delete(this.vessels.keys().next().value);
    });
    const failed = () => {
      if (!current()) return;
      this.connected = false;
      this.socket = null;
      this.cooldownUntil = Math.max(this.cooldownUntil, this.clock() + [60_000, 120_000, 300_000, 900_000][Math.min(this.failures++, 3)]);
      this.lastError ||= 'AISStream connection unavailable; no simulated vessels supplied.';
      try { socket.terminate(); } catch { /* Already closed. */ }
    };
    socket.on('error', failed);
    socket.on('close', failed);
    this.timer ||= setInterval(() => this.prune(), 5000);
    this.timer.unref?.();
  }
}
