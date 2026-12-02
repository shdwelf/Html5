// Original receive-only DSP. No hardware, USB, firmware execution or transmit.
export const MAX_COMPLEX = 2_000_000;
export const MAX_FILE_BYTES = 16_000_000;
export function number(value, min, max, label = 'Value') {
  const n = typeof value === 'number' || typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${label} must be between ${min} and ${max}.`);
  return n;
}
export function validateIQ(iq) {
  if (!(iq instanceof Float32Array) || !iq.length || iq.length % 2 || iq.length > MAX_COMPLEX * 2) throw new Error('Expected bounded interleaved complex I/Q samples.');
  for (const n of iq) if (!Number.isFinite(n) || Math.abs(n) > 1) throw new Error('I/Q values must be finite and normalized to −1…1.');
  return iq;
}
export function decodeIQ(input, format = 'cs8') {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!bytes.length || bytes.byteLength > MAX_FILE_BYTES) throw new Error('Select a nonempty I/Q file no larger than 16 MB.');
  const width = ({ cs8: 1, cs16le: 2, cf32le: 4 })[format];
  if (!width || bytes.length % (width * 2)) throw new Error('Unsupported format or incomplete I/Q pair.');
  const count = bytes.length / width;
  if (count > MAX_COMPLEX * 2) throw new Error('Capture exceeds two million complex samples.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = new Float32Array(count);
  for (let i = 0; i < count; i++) out[i] = width === 1 ? view.getInt8(i) / 128 : width === 2 ? view.getInt16(i * 2, true) / 32768 : view.getFloat32(i * 4, true);
  return validateIQ(out);
}
export function encodeCS8(iq) {
  validateIQ(iq);
  const out = new Int8Array(iq.length); let clipped = 0;
  for (let i = 0; i < iq.length; i++) {
    const value = Math.round(iq[i] * 128);
    if (value > 127 || value < -128) clipped++;
    out[i] = Math.max(-128, Math.min(127, value));
  }
  return { bytes: new Uint8Array(out.buffer), clipped };
}
export function syntheticIQ({ sampleRate = 12000, seconds = 8, kind = 'broadcast' } = {}) {
  number(sampleRate, 1000, 20000000, 'Sample rate'); number(seconds, 0.01, 30, 'Duration');
  const count = Math.floor(sampleRate * seconds);
  if (count > MAX_COMPLEX) throw new Error('Synthetic capture too large.');
  if (!['broadcast', 'tones', 'chirp'].includes(kind)) throw new Error('Unknown synthetic scene.');
  const out = new Float32Array(count * 2); let state = 0x51a3, phase = 0;
  const noise = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 0x100000000 - 0.5; };
  for (let i = 0; i < count; i++) {
    const t = i / sampleRate;
    let re = 0, im = 0;
    const tone = (frequency, amplitude) => { re += Math.cos(2 * Math.PI * frequency * t) * amplitude; im += Math.sin(2 * Math.PI * frequency * t) * amplitude; };
    if (kind === 'broadcast') {
      tone(900, 0.32 * (1 + 0.55 * Math.sin(2 * Math.PI * 180 * t)));
      tone(-2400, 0.19 * (1 + 0.25 * Math.sin(2 * Math.PI * 430 * t)));
      tone(3900 + 50 * Math.sin(t * 3), 0.09);
    } else if (kind === 'tones') { tone(1500, 0.45); tone(-3000, 0.22); }
    else { phase += 2 * Math.PI * (Math.sin(t * 0.9) * sampleRate * 0.35) / sampleRate; re = 0.65 * Math.cos(phase); im = 0.65 * Math.sin(phase); }
    out[i * 2] = re + noise() * 0.035; out[i * 2 + 1] = im + noise() * 0.035;
  }
  return out;
}
// Radix-2 complex FFT, Hann window, coherent-gain correction, fftshift.
// Relative dBFS; not a calibrated receiver power measurement in dBm.
export function spectrum(iq, size = 1024, offset = 0) {
  if (!(iq instanceof Float32Array) || iq.length % 2 || iq.length > MAX_COMPLEX * 2) throw new Error('Invalid FFT input.');
  if (!Number.isInteger(size) || size < 32 || size > 4096 || (size & (size - 1))) throw new Error('FFT size must be a power of two, 32…4096.');
  if (!Number.isInteger(offset) || offset < 0 || offset * 2 >= iq.length) throw new Error('FFT offset is outside the capture.');
  const re = new Float64Array(size), im = new Float64Array(size); let gain = 0;
  for (let i = 0; i < size; i++) {
    const window = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (size - 1)); gain += window;
    const j = (offset + i) * 2;
    const a = iq[j] ?? 0, b = iq[j + 1] ?? 0;
    if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error('Non-finite FFT input.');
    re[i] = a * window; im[i] = b * window;
  }
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= size; len *= 2) {
    const step = -2 * Math.PI / len;
    for (let start = 0; start < size; start += len) for (let j = 0; j < len / 2; j++) {
      const cos = Math.cos(step * j), sin = Math.sin(step * j), a = start + j, b = a + len / 2;
      const r = re[b] * cos - im[b] * sin, q = re[b] * sin + im[b] * cos;
      re[b] = re[a] - r; im[b] = im[a] - q; re[a] += r; im[a] += q;
    }
  }
  const out = new Float32Array(size);
  for (let i = 0; i < size; i++) { const k = (i + size / 2) % size; out[i] = Math.max(-140, 20 * Math.log10(Math.hypot(re[k], im[k]) / gain + 1e-12)); }
  return out;
}
export function demodulateAM(iq, sampleRate, offsetHz = 0) {
  validateIQ(iq); number(sampleRate, 1000, 20000000, 'Sample rate'); number(offsetHz, -sampleRate / 2, sampleRate / 2, 'Channel offset');
  const out = new Float32Array(iq.length / 2); let a = 0, b = 0, mean = 0; const alpha = 1 - Math.exp(-2 * Math.PI * Math.min(1800, sampleRate * 0.12) / sampleRate);
  for (let i = 0; i < out.length; i++) {
    const phase = 2 * Math.PI * offsetHz * i / sampleRate, cos = Math.cos(phase), sin = Math.sin(phase);
    a += alpha * (iq[2 * i] * cos + iq[2 * i + 1] * sin - a);
    b += alpha * (iq[2 * i + 1] * cos - iq[2 * i] * sin - b);
    const envelope = Math.hypot(a, b); mean += 0.005 * (envelope - mean);
    // Local-monitor fade/limiter only. Never applied to the I/Q export path.
    out[i] = Math.max(-1, Math.min(1, (envelope - mean) * 1.8)) * Math.min(1, i / (sampleRate * 0.01));
  }
  return out;
}
export function parseKiwiFrame(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < 3 || bytes.length > 65536) throw new Error('Invalid Kiwi frame length.');
  const tag = String.fromCharCode(...bytes.subarray(0, 3));
  if (tag === 'MSG') {
    if (bytes.length < 4) throw new Error('Truncated Kiwi MSG.');
    return { type: 'message', text: new TextDecoder().decode(bytes.subarray(4)) };
  }
  if (tag !== 'SND') return { type: 'ignored', tag };
  if (bytes.length < 24) throw new Error('Truncated Kiwi I/Q packet.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), flags = bytes[3];
  if (!(flags & 8) || (flags & 16)) throw new Error('Expected uncompressed stereo I/Q, not mono/compressed audio.');
  if (flags & 128) throw new Error('Camping/little-endian Kiwi streams are not supported.');
  // 3-byte tag + flags/sequence/RSSI (7) + IQ GPS header (10).
  const start = 20;
  if ((bytes.length - start) % 4) throw new Error('Incomplete Kiwi complex sample.');
  const iq = new Float32Array((bytes.length - start) / 2);
  for (let i = 0; i < iq.length; i++) iq[i] = view.getInt16(start + i * 2, false) / 32768;
  return { type: 'iq', iq, sequence: view.getUint32(4, true), rssi: view.getUint16(8, false) / 10 - 127, adcOverflow: Boolean(flags & 2), gpsSeconds: view.getUint32(12, true) };
}
export class VirtualHackRF {
  constructor({ sampleRate = 12000, centerHz = 10000000, capacity = 262144 } = {}) {
    this.sampleRate = number(sampleRate, 1000, 20000000, 'Sample rate'); this.centerHz = number(centerHz, 0, 6000000000, 'Center frequency');
    if (!Number.isInteger(capacity) || capacity < 1024 || capacity > MAX_COMPLEX) throw new Error('Invalid ring capacity.');
    this.ring = new Float32Array(capacity * 2); this.capacity = capacity; this.total = 0; this.count = 0; this.position = 0; this.state = 'idle';
  }
  startRx() { this.state = 'receiving'; }
  stopRx() { this.state = 'idle'; }
  startTx() { throw new Error('Transmit is not implemented. This is a receive-only I/Q file adapter, not USB/firmware emulation.'); }
  ingest(iq) { validateIQ(iq); if (this.state !== 'receiving') throw new Error('Start receive before ingesting samples.'); for (let i = 0; i < iq.length; i += 2) { this.ring[this.position * 2] = iq[i]; this.ring[this.position * 2 + 1] = iq[i + 1]; this.position = (this.position + 1) % this.capacity; this.count = Math.min(this.capacity, this.count + 1); this.total++; } }
  read(count = this.count) {
    if (!Number.isInteger(count) || count < 1 || count > this.count) throw new Error('Read exceeds available I/Q samples.');
    const out = new Float32Array(count * 2), start = (this.position - count + this.capacity) % this.capacity;
    for (let i = 0; i < count; i++) { const k = (start + i) % this.capacity; out[i * 2] = this.ring[k * 2]; out[i * 2 + 1] = this.ring[k * 2 + 1]; }
    return out;
  }
  getDeviceInfo() { return { name: 'Virtual HackRF · I/Q file adapter', rxOnly: true, usbEmulation: false, firmwareExecution: false, state: this.state, sampleRate: this.sampleRate, centerHz: this.centerHz, samples: this.count, totalSamples: this.total }; }
}
export function sigmfMetadata({ sampleRate, centerHz, samples, source = 'unknown', clipped = 0 }) {
  number(sampleRate, 1000, 20000000, 'Sample rate'); number(centerHz, 0, 6000000000, 'Center frequency'); number(samples, 1, MAX_COMPLEX, 'Sample count');
  return { global: { 'core:datatype': 'ci8', 'core:sample_rate': sampleRate, 'core:version': '1.2.6', 'core:description': `Receive-only capture; source: ${String(source).slice(0, 160)}. No USB/firmware emulation. ${clipped} quantized components clipped. Upsampling does not restore RF bandwidth.` }, captures: [{ 'core:sample_start': 0, 'core:frequency': centerHz }], annotations: [{ 'core:sample_start': 0, 'core:sample_count': samples }] };
}
