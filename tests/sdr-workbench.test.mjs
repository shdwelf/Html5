import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { MAX_COMPLEX, VirtualHackRF, decodeIQ, encodeCS8, syntheticIQ, spectrum, demodulateAM, parseKiwiFrame, sigmfMetadata, number } from '../apps/sdr-workbench/dsp.mjs';
import { encryptCapture, decryptCapture } from '../apps/sdr-workbench/vault.mjs';
import { kiwiIQ, kiwiMessage } from './fixtures-sdr.mjs';
import { KiwiIQSession, kiwiURL } from '../tools/sdr/kiwi-protocol.mjs';
import { buildSdrWorkbench, SDR_FILES } from '../scripts/build-sdr-workbench.mjs';
globalThis.crypto ??= webcrypto;
const tone = (frequency, amplitude = 0.5, size = 1024, sampleRate = 8192) => Float32Array.from({ length: size * 2 }, (_, i) => amplitude * (i % 2 ? Math.sin : Math.cos)(2 * Math.PI * frequency * Math.floor(i / 2) / sampleRate));
test('CS8 is signed interleaved I then Q, not unsigned bytes or audio', () => {
  const decoded = decodeIQ(new Uint8Array([128, 127, 0, 255])); assert.deepEqual([...decoded], [-1, 127 / 128, 0, -1 / 128]);
  const encoded = encodeCS8(new Float32Array([-1, 1, 0, -1 / 128])); assert.deepEqual([...encoded.bytes], [128, 127, 0, 255]); assert.equal(encoded.clipped, 1);
  assert.throws(() => decodeIQ(new Uint8Array(3)), /incomplete/); assert.throws(() => decodeIQ(new Uint8Array(2), 'wav'), /Unsupported/); assert.throws(() => decodeIQ(new Uint8Array((MAX_COMPLEX + 1) * 2)), /two million/); assert.throws(() => decodeIQ(new Uint8Array(16000001)), /16 MB/);
});
test('16-bit and float little-endian imports normalize, reject nonfinite and out-of-range components', () => {
  const bytes = new Uint8Array(8), view = new DataView(bytes.buffer); view.setInt16(0, -32768, true); view.setInt16(2, 16384, true); view.setInt16(4, 32767, true); view.setInt16(6, -1, true); assert.deepEqual([...decodeIQ(bytes, 'cs16le')], [-1, .5, 32767 / 32768, -1 / 32768]);
  view.setFloat32(0, -.25, true); view.setFloat32(4, .75, true); assert.deepEqual([...decodeIQ(bytes, 'cf32le')], [-.25, .75]);
  view.setFloat32(0, Infinity, true); assert.throws(() => decodeIQ(bytes, 'cf32le'), /finite/); view.setFloat32(0, 1.1, true); assert.throws(() => decodeIQ(bytes, 'cf32le'), /normalized/);
});
test('complex FFT preserves positive/negative frequency orientation and coherent-gain dBFS', () => {
  for (const freq of [-2048, 1024]) { const bins = spectrum(tone(freq)); const peak = bins.indexOf(Math.max(...bins)); assert.equal(peak, 512 + freq / 8); assert.ok(Math.abs(bins[peak] - 20 * Math.log10(.5)) < .01); }
  assert.throws(() => spectrum(tone(1000), 1000), /power of two/); assert.throws(() => spectrum(tone(1000), 1024, -1), /outside/); assert.throws(() => spectrum(tone(1000), 1024, 1024), /outside/);
  const invalid = tone(1000); invalid[0] = NaN; assert.throws(() => spectrum(invalid), /finite/);
});
test('synthetic scenes are deterministic, bounded and original; AM envelope recovers modulation', () => {
  assert.deepEqual(syntheticIQ({ seconds: .1 }), syntheticIQ({ seconds: .1 }));
  for (const kind of ['broadcast', 'tones', 'chirp']) assert.equal(syntheticIQ({ seconds: .1, kind }).length, 2400);
  assert.throws(() => syntheticIQ({ sampleRate: 20000000 }), /too large/); assert.throws(() => syntheticIQ({ kind: 'radio recording' }), /Unknown/);
  const iq = new Float32Array(24000), fs = 12000;
  for (let i = 0; i < 12000; i++) { const a = .4 * (1 + .5 * Math.sin(2 * Math.PI * 200 * i / fs)), p = 2 * Math.PI * 1000 * i / fs; iq[i * 2] = a * Math.cos(p); iq[i * 2 + 1] = a * Math.sin(p); }
  const audio = demodulateAM(iq, fs, 1000); let sum = 0, energy = 0;
  for (let i = 1000; i < audio.length; i++) { sum += audio[i] * Math.sin(2 * Math.PI * 200 * i / fs); energy += audio[i] ** 2; }
  assert.ok(sum > 1000); assert.ok(energy > 100); assert.ok(Math.max(...audio) <= 1); assert.equal(audio[0], 0);
});
test('software virtual device is bounded, chronological, receive-only and never claims USB emulation', () => {
  const device = new VirtualHackRF({ capacity: 1024 }); assert.throws(() => device.ingest(tone(1000)), /Start receive/); device.startRx();
  const iq = Float32Array.from({ length: 6000 }, (_, i) => (i % 128) / 128); device.ingest(iq); assert.equal(device.count, 1024); assert.equal(device.total, 3000); assert.deepEqual(device.read(), iq.slice(-2048)); assert.deepEqual(device.read(2), iq.slice(-4));
  assert.throws(() => device.read(1025), /exceeds/); assert.throws(() => device.startTx(), /not implemented/); device.stopRx(); assert.throws(() => device.ingest(iq), /Start receive/);
  assert.equal(device.getDeviceInfo().usbEmulation, false); assert.equal(device.getDeviceInfo().firmwareExecution, false); assert.equal(device.getDeviceInfo().rxOnly, true);
});
test('sample rate and SigMF provenance are not fabricated into HackRF hardware rates', () => {
  const meta = sigmfMetadata({ sampleRate: 12000.125, centerHz: 7100000, samples: 512, source: 'owned receiver' }); assert.equal(meta.global['core:datatype'], 'ci8'); assert.equal(meta.global['core:sample_rate'], 12000.125); assert.equal(meta.captures[0]['core:frequency'], 7100000); assert.equal(meta.annotations[0]['core:sample_count'], 512); assert.match(meta.global['core:description'], /No USB/);
  for (const bad of [NaN, Infinity, null, '', {}, -1]) assert.throws(() => number(bad, 0, 30000));
});
test('Kiwi parser verifies flags, lengths, sequence, GPS and big-endian signed quadrature', () => {
  const p = parseKiwiFrame(kiwiIQ({ sequence: 0xffffffff, flags: 10 })); assert.equal(p.type, 'iq'); assert.equal(p.sequence, 0xffffffff); assert.equal(p.rssi, -70); assert.equal(p.gpsSeconds, 1700000000); assert.equal(p.adcOverflow, true); assert.deepEqual([...p.iq], [.5, -.25, -1, 32767 / 32768]);
  assert.equal(parseKiwiFrame(kiwiMessage('sample_rate=12000')).text, 'sample_rate=12000');
  for (const flags of [0, 16, 24]) assert.throws(() => parseKiwiFrame(kiwiIQ({ flags })), /audio/); assert.throws(() => parseKiwiFrame(kiwiIQ({ flags: 136 })), /Camping/); assert.throws(() => parseKiwiFrame(kiwiIQ().subarray(0, 25)), /Incomplete/); assert.throws(() => parseKiwiFrame(new Uint8Array(70000)), /length/);
});
test('Kiwi handshake uses IQ mode only, actual advertised rate and fixed commands, never browser command forwarding', () => {
  const commands = [], rates = [], session = new KiwiIQSession(7100.125, s => commands.push(s), r => rates.push(r)); session.open(); assert.equal(commands[0], 'SET auth t=kiwi p=');
  assert.throws(() => session.receive(kiwiIQ()), /before/); assert.equal(session.receive(kiwiMessage('audio_rate=12000 sample_rate=12000.125 badp=0')), null); assert.deepEqual(rates, [12000.125]);
  assert.ok(commands.includes('SET compression=0')); assert.ok(commands.includes('SET mod=iq low_cut=-5000 high_cut=5000 freq=7100.125')); assert.ok(commands.includes('SET AR OK in=12000 out=44100')); assert.equal(session.receive(kiwiIQ()).type, 'iq');
  for (const message of ['redirect=http%3A%2F%2Flocalhost', 'too_busy=4', 'badp=1', 'freq_offset=1', 'sample_rate=NaN', 'sample_rate=24000']) assert.throws(() => session.receive(kiwiMessage(message)));
  assert.equal(kiwiURL('wss://rx.example/base/', 123).href, 'wss://rx.example/base/123/SND'); for (const bad of ['http://rx.example', 'ws://user:pass@rx.example', 'ws://rx.example/?target=x']) assert.throws(() => kiwiURL(bad));
});
test('vault encryption round-trips authenticated ciphertext with unique salt/nonce; metadata is visible but authenticated', async () => {
  const bytes = encodeCS8(tone(1024)).bytes, meta = sigmfMetadata({ sampleRate: 8192, centerHz: 10000000, samples: 1024, source: 'synthetic test' }), pass = 'synthetic-control-only';
  const a = await encryptCapture(bytes, meta, pass), b = await encryptCapture(bytes, meta, pass); assert.notDeepEqual(a, b); assert.equal(new TextDecoder().decode(a.subarray(0, 8)), 'SDRIQ01\n');
  const result = await decryptCapture(a, pass); assert.deepEqual(result.bytes, bytes); assert.deepEqual(result.metadata, meta); assert.ok(new TextDecoder().decode(a).includes('synthetic test'));
  await assert.rejects(decryptCapture(a, 'wrong-control-pass'), /Authentication failed/);
  const tampered = a.slice(); tampered[tampered.length - 1] ^= 1; await assert.rejects(decryptCapture(tampered, pass), /Authentication failed/);
  const headerModified = a.slice(), index = new TextDecoder().decode(a).indexOf('synthetic test'); headerModified[index] = 'S'.charCodeAt(0); await assert.rejects(decryptCapture(headerModified, pass), /Authentication failed/);
  await assert.rejects(encryptCapture(bytes, meta, 'short'), /12/); await assert.rejects(decryptCapture(new Uint8Array(100), pass), /vault/);
});
test('public app build is exact, passive at startup and does not bundle firmware or external libraries', () => {
  assert.equal(buildSdrWorkbench({ check: true }), SDR_FILES.length);
  const html = readFileSync(new URL('../apps/sdr-workbench/index.html', import.meta.url), 'utf8'), script = readFileSync(new URL('../apps/sdr-workbench/app.mjs', import.meta.url), 'utf8');
  assert.match(html, /connect-src 'self'/); assert.doesNotMatch(html, /<(?:script|link|img)[^>]+(?:src|href)="https?:/); assert.doesNotMatch(script, /localStorage|indexedDB|serviceWorker|eval\(|innerHTML/); assert.doesNotMatch(script, /localhost|127\.0\.0\.1/);
});
