#!/usr/bin/env node
// Same-origin, bounded, receive-only relay. Owner-supplied allowlist only.
// This does not circumvent the hosting environment's outbound network policy.
import { createServer } from 'node:http';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, join, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { KiwiIQSession, kiwiURL } from './kiwi-protocol.mjs';
const APP_ROOT = fileURLToPath(new URL('../../apps/sdr-workbench/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.toml': 'text/plain' };
const ASSETS = new Set(['index.html', 'styles.css', 'app.mjs', 'dsp.mjs', 'vault.mjs', 'sources.mjs', 'icon.svg', 'manifest.toml']);
export function parseReceivers(text = '[]') {
  if (typeof text !== 'string' || text.length > 10000) throw new Error('Receiver allowlist is too large.');
  const list = JSON.parse(text);
  if (!Array.isArray(list) || list.length > 8) throw new Error('Use an explicit allowlist of at most eight receivers.');
  const seen = new Set();
  return list.map(r => {
    if (!r || Object.keys(r).sort().join(',') !== 'id,label,url' || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(r.id) || seen.has(r.id) || typeof r.label !== 'string' || r.label.length < 1 || r.label.length > 80 || /[\x00-\x1f]/.test(r.label) || typeof r.url !== 'string' || r.url.length > 500) throw new Error('Invalid receiver allowlist entry.');
    const url = kiwiURL(r.url); if (url.hostname.endsWith('.local') || url.hostname === 'localhost') throw new Error('Only public receiver addresses are supported.');
    seen.add(r.id); return Object.freeze({ id: r.id, label: r.label, url: r.url });
  });
}
export function isPublicAddress(address) {
  if (isIP(address) === 4) {
    const n = address.split('.').reduce((a, b) => a * 256 + Number(b), 0);
    const blocked = [[0,8],[0x0a000000,8],[0x64400000,10],[0x7f000000,8],[0xa9fe0000,16],[0xac100000,12],[0xc0000000,24],[0xc0000200,24],[0xc0586300,24],[0xc0a80000,16],[0xc6120000,15],[0xc6336400,24],[0xcb007100,24],[0xe0000000,3]];
    return !blocked.some(([base, bits]) => Math.floor(n / 2 ** (32 - bits)) === Math.floor(base / 2 ** (32 - bits)));
  }
  if (isIP(address) !== 6 || address.includes('%')) return false;
  const a = address.toLowerCase(), first = parseInt(a.split(':')[0], 16);
  if (!Number.isFinite(first) || first < 0x2000 || first > 0x3fff) return false; // Reject local, link-local, mapped IPv4, multicast and unspecified.
  if (/^2001:(?:0{0,3}[01]?[0-9a-f]{0,2}:|0?db8:)/.test(a) || /^2002:/.test(a) || /^3fff:/.test(a)) return false;
  return true;
}
export async function resolvePublicReceiver(url) {
  const host = url.hostname.replace(/^\[|\]$/g, ''), literal = isIP(host);
  const records = literal ? [{ address: host, family: literal }] : await lookup(host, { all: true, verbatim: true });
  if (!records.length || records.some(r => !isPublicAddress(r.address))) throw new Error('Receiver resolves to a private, reserved or otherwise unsupported address.');
  const record = records[0];
  // Pin the validated answer for the connection, preserving Host and TLS SNI.
  return (_hostname, options, callback) => callback(null, options?.all ? [record] : record.address, record.family);
}
function safeOrigin(req, configured) {
  const origin = req.headers.origin; if (!origin || origin === 'null') return false;
  try { const u = new URL(origin); return u.origin === origin && (configured ? origin === configured : ['http:', 'https:'].includes(u.protocol) && u.host === req.headers.host); } catch { return false; }
}
function tokenMatches(value, token) { return typeof value === 'string' && value.length === token.length && timingSafeEqual(Buffer.from(value), Buffer.from(token)); }
export function createSignalLabServer({ receivers = [], publicOrigin = '', root = APP_ROOT, resolveReceiver = resolvePublicReceiver, makeUpstream = (url, options) => new WebSocket(url, options), maxSessionMs = 300000, handshakeMs = 20000 } = {}) {
  receivers = parseReceivers(JSON.stringify(receivers));
  if (publicOrigin && new URL(publicOrigin).origin !== publicOrigin) throw new Error('SDR_PUBLIC_ORIGIN must be an exact origin, without a trailing slash.');
  const base = resolve(root), token = randomBytes(24).toString('hex'), active = new Map(), reservations = new Set(); let pending = 0;
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
    try {
      const url = new URL(req.url, 'http://signal.invalid');
      if (url.pathname === '/api/sdr/config') {
        res.setHeader('Content-Type', 'application/json'); res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ schema: 'signal-lab-config/1', token, sessionLimitSeconds: 300, receivers: receivers.map(({ id, label }) => ({ id, label })) })); return;
      }
      const name = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html';
      if (!ASSETS.has(name)) throw new Error('Not an app asset');
      const file = await realpath(join(base, name)); if (!file.startsWith(base + sep) || !(await stat(file)).isFile()) throw new Error('Not an app file');
      const bytes = await readFile(file); res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Content-Length': bytes.length }); res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not a Signal Lab public asset.'); }
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false, handleProtocols: protocols => protocols.has('sdr-rx-v1') ? 'sdr-rx-v1' : false });
  server.on('upgrade', async (req, socket, head) => {
    const reject = (code = 403) => { if (!socket.destroyed) socket.end(`HTTP/1.1 ${code} Rejected\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); };
    let receiver, url, freq, reserved = false;
    const releasePending = () => { if (reserved) { reserved = false; reservations.delete(receiver.id); pending = Math.max(0, pending - 1); } };
    try {
      url = new URL(req.url, 'http://signal.invalid');
      if (req.method !== 'GET' || url.pathname !== '/api/sdr/kiwi' || !safeOrigin(req, publicOrigin) || req.headers['sec-websocket-protocol'] !== 'sdr-rx-v1') throw new Error('Origin/protocol denied');
      if ([...url.searchParams.keys()].sort().join(',') !== 'consent,freq,id,token' || url.searchParams.get('consent') !== 'rx' || !tokenMatches(url.searchParams.get('token'), token)) throw new Error('Consent/token denied');
      receiver = receivers.find(r => r.id === url.searchParams.get('id')); freq = url.searchParams.get('freq');
      if (!receiver || !/^(?:\d{1,5})(?:\.\d{1,3})?$/.test(freq) || Number(freq) > 30000) throw new Error('Unknown receiver/frequency');
      if (active.size + pending >= 2 || reservations.has(receiver.id)) { reject(429); return; }
      pending++; reservations.add(receiver.id); reserved = true; socket.once('close', releasePending);
      const upstreamURL = kiwiURL(receiver.url);
      let timeout;
      const resolvedLookup = await Promise.race([resolveReceiver(upstreamURL), new Promise((_, fail) => { timeout = setTimeout(() => fail(new Error('DNS timeout')), 5000); })]).finally(() => clearTimeout(timeout));
      if (socket.destroyed) { releasePending(); return; }
      wss.handleUpgrade(req, socket, head, client => {
        reserved = false; pending--; socket.off('close', releasePending); active.set(client, receiver.id);
        let upstream, deadline, keepalive, sessionTimer, ended = false, packetCount = 0, windowStart = Date.now();
        const cleanup = () => { if (ended) return; ended = true; clearTimeout(deadline); clearInterval(keepalive); clearTimeout(sessionTimer); active.delete(client); reservations.delete(receiver.id); upstream?.terminate(); };
        const fail = message => { if (client.readyState === WebSocket.OPEN) { client.send(JSON.stringify({ type: 'error', message })); client.close(1011, 'Receive session stopped'); } cleanup(); };
        client.on('close', cleanup); client.on('error', cleanup);
        client.on('message', () => { fail('Browser-to-radio command forwarding is not supported.'); });
        try {
          upstream = makeUpstream(upstreamURL, { lookup: resolvedLookup, followRedirects: false, handshakeTimeout: handshakeMs, maxPayload: 65536, perMessageDeflate: false });
          const session = new KiwiIQSession(Number(freq), command => { if (upstream.readyState === WebSocket.OPEN) upstream.send(command); }, sampleRate => { clearTimeout(deadline); client.send(JSON.stringify({ type: 'rate', sampleRate })); });
          deadline = setTimeout(() => fail('Receiver did not negotiate an I/Q sample rate in time.'), handshakeMs);
          sessionTimer = setTimeout(() => { if (client.readyState === WebSocket.OPEN) client.close(1000, 'Five-minute receive limit'); cleanup(); }, maxSessionMs);
          upstream.on('open', () => { if (ended) return; session.open(); keepalive = setInterval(() => { if (upstream.readyState === WebSocket.OPEN) session.keepalive(); }, 1000); });
          upstream.on('message', (data, isBinary) => {
            if (ended) return;
            try {
              if (Date.now() - windowStart >= 1000) { windowStart = Date.now(); packetCount = 0; }
              if (++packetCount > 200 || !isBinary || data.length > 65536 || client.bufferedAmount > 1048576) throw new Error('Unsupported frame rate, encoding, or slow browser; receiver slot released.');
              const frame = session.receive(data); if (frame) client.send(data, { binary: true });
            } catch (e) { fail(e.message); }
          });
          upstream.on('unexpected-response', (_request, response) => { response.resume(); fail('Receiver rejected the WebSocket upgrade. Redirects and authentication bypasses are not followed.'); });
          upstream.on('error', () => fail('Allowlisted receiver connection failed; no proxy fallback is used.'));
          upstream.on('close', () => { if (!ended) fail('Receiver closed the stream.'); });
        } catch { fail('Could not initialize receiver connection.'); }
      });
    } catch {
      releasePending();
      reject();
    }
  });
  // Tests and owner shutdown can release every upstream slot explicitly.
  server.stopReceivers = () => { for (const client of active.keys()) client.terminate(); wss.close(); };
  server.on('close', () => server.stopReceivers());
  return server;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4258); if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  const server = createSignalLabServer({ receivers: parseReceivers(process.env.SDR_RECEIVERS || '[]'), publicOrigin: process.env.SDR_PUBLIC_ORIGIN || '' });
  server.listen(port, '0.0.0.0', () => console.log(`Signal Lab on 0.0.0.0:${port}. Receive-only; no upstream contacted until explicit permitted connect.`));
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => { server.stopReceivers(); server.close(() => process.exit(0)); });
}
