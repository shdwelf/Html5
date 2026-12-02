import { MAX_FILE_BYTES, VirtualHackRF, decodeIQ, encodeCS8, syntheticIQ, spectrum, demodulateAM, parseKiwiFrame, sigmfMetadata, number } from './dsp.mjs';
import { encryptCapture, decryptCapture } from './vault.mjs';
import { SOURCES } from './sources.mjs';
const $ = id => document.getElementById(id);
let device, replay, sourceName = '', sourceKind = 'synthetic', replayPosition = 0, inputMode = 'demo', paused = false, socket = null, epoch = 0, lastSequence = null, lostPackets = 0;
let audioContext, audioSource, audioGain, audioEnabled = false, lastDraw = 0, captureSequence = 0;
const captures = [], scenes = { broadcast: 'Shortwave AM', tones: 'Two-tone calibration', chirp: 'Sweeping carrier' };
let serverConfig = null;
function status(message, error = false) { $('status').textContent = message; $('status').classList.toggle('error', error); }
function el(tag, className, text) { const n = document.createElement(tag); if (className) n.className = className; if (text !== undefined) n.textContent = text; return n; }
function tab(name) {
  for (const button of document.querySelectorAll('[data-tab]')) { const active = button.dataset.tab === name; button.classList.toggle('active', active); button.setAttribute('aria-selected', String(active)); }
  for (const panel of document.querySelectorAll('.tab-panel')) panel.hidden = panel.id !== `panel-${name}`;
  for (const button of document.querySelectorAll('.rail [data-jump]')) button.classList.toggle('rail-active', button.dataset.jump === name);
}
for (const button of document.querySelectorAll('[data-tab],[data-jump]')) button.addEventListener('click', () => tab(button.dataset.tab || button.dataset.jump));
function stopAudio() { try { audioSource?.stop(); } catch {} audioSource = null; audioEnabled = false; $('audio').textContent = '◖  Enable local audio'; }
async function playAudio() {
  if ($('demod').value === 'off') throw new Error('Select AM envelope monitoring to play audio.');
  if (!device?.count) throw new Error('No I/Q buffer available.');
  stopAudio(); audioContext ??= new AudioContext(); await audioContext.resume();
  const iq = device.read(), signal = demodulateAM(iq, device.sampleRate, Number($('offset').value));
  const rate = Math.max(8000, Math.min(48000, device.sampleRate)), length = Math.max(1, Math.floor(signal.length * rate / device.sampleRate));
  const buffer = audioContext.createBuffer(1, length, rate), out = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) { const p = i * device.sampleRate / rate, j = Math.floor(p), f = p - j; out[i] = (signal[j] || 0) * (1 - f) + (signal[j + 1] || 0) * f; }
  audioSource = audioContext.createBufferSource(); audioGain = audioContext.createGain(); audioGain.gain.value = Number($('gain').value); audioSource.buffer = buffer; audioSource.loop = sourceKind !== 'kiwi'; audioSource.connect(audioGain).connect(audioContext.destination);
  const current = audioSource; current.onended = () => { if (audioSource === current) stopAudio(); }; audioSource.start(); audioEnabled = true; $('audio').textContent = '■  Stop local audio';
  status(sourceKind === 'kiwi' ? 'Playing an AM monitor snapshot of the current live buffer. The live source rate is unchanged.' : 'Local AM monitor enabled. Audio resampling is for playback only; I/Q exports keep the original rate.');
}
$('audio').addEventListener('click', () => { if (audioEnabled) stopAudio(); else playAudio().catch(e => status(e.message, true)); });
$('gain').addEventListener('input', () => { if (audioGain) audioGain.gain.value = Number($('gain').value); });
$('demod').addEventListener('change', () => { if (audioEnabled) { if ($('demod').value === 'off') stopAudio(); else playAudio().catch(e => status(e.message, true)); } });
$('offset').addEventListener('input', () => { const value = Number($('offset').value); $('offset-label').textContent = `${value >= 0 ? '+' : ''}${value} Hz local offset`; });
$('offset').addEventListener('change', () => { if (audioEnabled) playAudio().catch(e => status(e.message, true)); });
function clearWaterfall() { const c = $('waterfall').getContext('2d'); c.fillStyle = '#101c26'; c.fillRect(0, 0, $('waterfall').width, $('waterfall').height); }
function updateDevice() {
  const rate = device.sampleRate;
  $('frequency').textContent = (device.centerHz / 1e6).toFixed(6);
  $('metric-rate').replaceChildren(document.createTextNode((rate / 1000).toLocaleString('en', { maximumFractionDigits: 2 }) + ' '), el('small', '', 'kS/s'));
  $('metric-samples').replaceChildren(document.createTextNode(device.count >= 1000 ? (device.count / 1000).toFixed(1) + 'k ' : device.count + ' '), el('small', '', 'samples'));
  $('plot-span').textContent = `${(rate / 1000).toFixed(1)} kHz span`;
  $('freq-axis').replaceChildren(...[-0.5, -0.25, 0, 0.25, 0.5].map(x => el('span', '', x ? `${x > 0 ? '+' : '−'}${(Math.abs(x) * rate / 1000).toFixed(1)} kHz` : '0')));
  const limit = Math.floor(rate * 0.45); $('offset').min = String(-limit); $('offset').max = String(limit); $('offset').value = String(Math.max(-limit, Math.min(limit, Number($('offset').value)))); $('offset').dispatchEvent(new Event('input'));
  $('plot-source').replaceChildren(el('i'), document.createTextNode(sourceName));
  $('session-label').textContent = sourceKind === 'kiwi' ? 'LIVE · AUTHORIZED RX' : sourceKind === 'synthetic' ? 'SYNTHETIC DEMO' : 'LOCAL I/Q REPLAY';
}
function resetDevice(rate = 12000, center = 10000000) { stopAudio(); device?.stopRx(); device = new VirtualHackRF({ sampleRate: rate, centerHz: center }); device.startRx(); replayPosition = 0; lastSequence = null; lostPackets = 0; clearWaterfall(); }
function stopLive() { epoch++; if (socket) { socket.onclose = null; socket.close(1000, 'User stopped receiver'); socket = null; } $('connect').textContent = 'Connect receiver'; }
function loadIQ(iq, { sampleRate, centerHz, name, kind = 'file' }) { resetDevice(sampleRate, centerHz); replay = iq; sourceName = name; sourceKind = kind; device.ingest(iq); updateDevice(); }
function loadDemo() { stopLive(); const scene = $('scene').value; loadIQ(syntheticIQ({ kind: scene }), { sampleRate: 12000, centerHz: 10000000, name: `Synthetic / ${scenes[scene]}`, kind: 'synthetic' }); status('Synthetic scene ready. No external receiver has been contacted.'); }
$('load-demo').addEventListener('click', loadDemo);
for (const button of document.querySelectorAll('[data-input]')) button.addEventListener('click', () => {
  if (inputMode !== button.dataset.input) { stopLive(); stopAudio(); }
  inputMode = button.dataset.input;
  for (const b of document.querySelectorAll('[data-input]')) b.classList.toggle('selected', b === button);
  for (const name of ['demo', 'file', 'kiwi']) $(`input-${name}`).hidden = name !== inputMode;
});
$('iq-file').addEventListener('change', async event => {
  const file = event.target.files[0], serial = ++epoch; if (!file) return;
  try {
    if (file.size > MAX_FILE_BYTES) throw new Error('File exceeds 16 MB.');
    const sampleRate = number($('file-rate').value, 1000, 20000000, 'Original sample rate'), centerHz = number($('file-center').value, 0, 6000000, 'Original center frequency (kHz)') * 1000, format = $('file-format').value;
    const bytes = await file.arrayBuffer(); if (serial !== epoch) return;
    loadIQ(decodeIQ(bytes, format), { sampleRate, centerHz, name: `Local / ${file.name.slice(0, 90)}` });
    status(`Loaded ${file.name.slice(0, 90)} as ${format}, ${sampleRate} S/s. Center ${centerHz} Hz and rate are user-provided, not inferred from raw bytes.`);
  } catch (e) { status(e.message, true); }
  finally { event.target.value = ''; }
});
$('pause').addEventListener('click', () => { paused = !paused; $('pause').textContent = paused ? '▶' : 'Ⅱ'; $('pause').setAttribute('aria-label', paused ? 'Resume display' : 'Pause display'); status(paused ? 'Display paused. Live receive (if connected) continues into the bounded ring.' : 'Display resumed.'); });
function draw(now) {
  requestAnimationFrame(draw); if (paused || document.hidden || now - lastDraw < 80 || !device?.count) return; lastDraw = now;
  const size = Number($('fft-size').value), data = replay || device.read(Math.min(device.count, size));
  if (replay) replayPosition = (replayPosition + Math.max(1, Math.floor(device.sampleRate * 0.08))) % Math.max(1, replay.length / 2 - size);
  const bins = spectrum(data, size, replay ? replayPosition : 0), c = $('spectrum'), ctx = c.getContext('2d'), w = c.width, h = c.height, left = 36, right = w - 8, top = 16, bottom = h - 14;
  ctx.fillStyle = '#131b1e'; ctx.fillRect(0, 0, w, h); ctx.font = '9px monospace'; ctx.textAlign = 'right';
  for (let db = 0; db >= -100; db -= 20) { const y = top + (-db / 110) * (bottom - top); ctx.strokeStyle = '#27372f'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke(); ctx.fillStyle = '#627a70'; ctx.fillText(db.toString(), left - 9, y + 3); }
  for (let i = 0; i <= 8; i++) { const x = left + i * (right - left) / 8; ctx.strokeStyle = i === 4 ? '#4b6253' : '#25352e'; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); }
  const path = new Path2D();
  for (let i = 0; i < bins.length; i++) { const x = left + i * (right - left) / (bins.length - 1), y = top + Math.max(0, Math.min(110, -bins[i])) / 110 * (bottom - top); if (i === 0) path.moveTo(x, y); else path.lineTo(x, y); }
  const fill = new Path2D(path); fill.lineTo(right, bottom); fill.lineTo(left, bottom); fill.closePath(); const grad = ctx.createLinearGradient(0, top, 0, bottom); grad.addColorStop(0, '#a7ecb324'); grad.addColorStop(1, '#a7ecb302'); ctx.fillStyle = grad; ctx.fill(fill); ctx.strokeStyle = '#a7e8b7'; ctx.lineWidth = 1.35; ctx.stroke(path);
  const offset = Number($('offset').value), channelX = left + (offset / device.sampleRate + 0.5) * (right - left); ctx.strokeStyle = '#e4c497b0'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(channelX, top); ctx.lineTo(channelX, bottom); ctx.stroke(); ctx.setLineDash([]);
  const wf = $('waterfall'), wc = wf.getContext('2d', { willReadFrequently: true }); wc.drawImage(wf, 0, 0, wf.width, wf.height - 2, 0, 2, wf.width, wf.height - 2);
  const row = wc.createImageData(wf.width, 2);
  const colors = [[9, 21, 31], [20, 47, 69], [25, 83, 115], [34, 144, 145], [113, 199, 153], [212, 230, 141], [245, 209, 132]];
  for (let x = 0; x < wf.width; x++) {
    const v = Math.max(0, Math.min(1, (bins[Math.floor(x * bins.length / wf.width)] + 105) / 105)), scaled = v * (colors.length - 1), n = Math.min(colors.length - 2, Math.floor(scaled)), f = scaled - n;
    for (let y = 0; y < 2; y++) { const i = (y * wf.width + x) * 4; for (let k = 0; k < 3; k++) row.data[i + k] = Math.round(colors[n][k] * (1 - f) + colors[n + 1][k] * f); row.data[i + 3] = 255; }
  }
  wc.putImageData(row, 0, 0);
  const peak = Math.max(...bins); $('metric-peak').replaceChildren(document.createTextNode(peak.toFixed(1) + ' '), el('small', '', 'dBFS'));
}
function addCapture(iq, { sampleRate, centerHz, source }) {
  if (captures.length >= 6) throw new Error('Six memory snapshots maximum. Delete or clear captures first.');
  const { bytes, clipped } = encodeCS8(iq), id = ++captureSequence;
  captures.push({ id, bytes, metadata: sigmfMetadata({ sampleRate, centerHz, samples: iq.length / 2, source, clipped }), source, name: `capture-${String(id).padStart(3, '0')}` }); renderCaptures();
}
$('capture').addEventListener('click', () => { try { if (!device?.count) throw new Error('No I/Q available.'); addCapture(device.read(), { sampleRate: device.sampleRate, centerHz: device.centerHz, source: sourceName + (sourceKind === 'kiwi' ? `; ${lostPackets} session sequence gaps, no gap filling` : '') }); status('Buffer snapshot saved in memory. Open Captures to replay, download or encrypt it.'); } catch (e) { status(e.message, true); } });
function download(bytes, filename, type = 'application/octet-stream') { const url = URL.createObjectURL(new Blob([bytes], { type })), a = el('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); }
function validateVaultMetadata(meta, length) {
  if (!meta || typeof meta !== 'object' || meta.global?.['core:datatype'] !== 'ci8') throw new Error('Vault is not a supported signed 8-bit I/Q capture.');
  const sampleRate = number(meta.global['core:sample_rate'], 1000, 20000000, 'Vault sample rate'), centerHz = number(meta.captures?.[0]?.['core:frequency'], 0, 6000000000, 'Vault center');
  if (length % 2 || length / 2 !== meta.annotations?.[0]?.['core:sample_count']) throw new Error('Vault metadata/sample count mismatch.');
  return { sampleRate, centerHz };
}
function renderCaptures() {
  $('capture-tab-count').textContent = String(captures.length); const list = $('capture-list'); list.replaceChildren();
  if (!captures.length) { list.append(el('p', 'empty-state', 'No captures yet. Save a receiver buffer to begin.')); return; }
  for (const cap of captures) {
    const row = el('article', 'capture-row card'), info = el('div'), actions = el('div', 'capture-actions');
    info.append(el('h3', '', `${cap.name} · ${(cap.bytes.length / 1024).toFixed(1)} KiB`), el('p', '', `${cap.metadata.global['core:sample_rate']} S/s · ${cap.bytes.length / 2} complex samples · ${cap.source}`));
    for (const [name, label] of [['replay', 'Replay'], ['raw', '↓ CS8'], ['meta', '↓ SigMF'], ['vault', 'Encrypt'], ['delete', 'Delete']]) {
      const button = el('button', 'secondary', label); button.dataset.action = name; button.dataset.capture = String(cap.id); actions.append(button);
      button.addEventListener('click', async () => {
        try {
          if (name === 'delete') { captures.splice(captures.indexOf(cap), 1); renderCaptures(); }
          else if (name === 'raw') download(cap.bytes, `${cap.name}.sigmf-data`);
          else if (name === 'meta') download(JSON.stringify(cap.metadata, null, 2) + '\n', `${cap.name}.sigmf-meta`, 'application/json');
          else if (name === 'replay') { stopLive(); loadIQ(decodeIQ(cap.bytes), { sampleRate: cap.metadata.global['core:sample_rate'], centerHz: cap.metadata.captures[0]['core:frequency'], name: `Replay / ${cap.name}` }); tab('receiver'); status('Replaying a local CS8 snapshot. No radio was contacted.'); }
          else {
            button.disabled = true; const pass = $('passphrase').value; $('passphrase').value = ''; $('vault-status').textContent = 'Encrypting locally…';
            const encrypted = await encryptCapture(cap.bytes, cap.metadata, pass); download(encrypted, `${cap.name}.sdriq`); $('vault-status').textContent = 'Encrypted capture downloaded. Sample bytes are encrypted; authenticated frequency/source metadata is visible in the header. Save the passphrase separately.';
          }
        } catch (e) { $('vault-status').textContent = e.message; }
        finally { button.disabled = false; }
      });
    }
    row.append(info, actions); list.append(row);
  }
}
$('clear-captures').addEventListener('click', () => { captures.length = 0; $('passphrase').value = ''; $('vault-status').textContent = 'Capture list cleared from app memory. This does not erase downloads or guarantee physical memory erasure.'; renderCaptures(); });
$('vault-file').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return; const pass = $('passphrase').value; $('passphrase').value = '';
  try {
    if (file.size > 4004124) throw new Error('Vault exceeds 4 MB plus bounded header.');
    $('vault-status').textContent = 'Authenticating and decrypting locally…'; const result = await decryptCapture(await file.arrayBuffer(), pass), meta = validateVaultMetadata(result.metadata, result.bytes.length);
    addCapture(decodeIQ(result.bytes), { ...meta, source: 'Local authenticated vault import' }); $('vault-status').textContent = 'Vault authenticated and opened into memory. No upload occurred.';
  } catch (e) { $('vault-status').textContent = e.message; }
  finally { event.target.value = ''; }
});
for (const item of SOURCES) { const card = el('article', 'card source-card'); card.append(el('p', 'eyebrow', item.category), el('h3', '', item.title), el('p', '', item.body)); for (const [label, href] of item.links) { const a = el('a', '', label + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; card.append(a); } $('source-cards').append(card); }
async function getConfig() {
  try {
    const response = await fetch('/api/sdr/config', { credentials: 'same-origin', cache: 'no-store' }); if (!response.ok) throw new Error('Static preview');
    const config = await response.json(); if (config.schema !== 'signal-lab-config/1' || !Array.isArray(config.receivers)) throw new Error('Invalid server configuration');
    serverConfig = config; $('receiver').replaceChildren();
    if (!config.receivers.length) $('receiver').append(new Option('No receiver configured · demo available', ''));
    else for (const receiver of config.receivers) $('receiver').append(new Option(receiver.label, receiver.id));
    $('connect').disabled = !config.receivers.length; $('live-note').textContent = config.receivers.length ? 'Connect uses the same-origin allowlisted relay. One receiver slot; five-minute session limit. No password bypass or public proxy.' : 'This server has no authorized live receiver configured. Demo, file replay and capture exports work. See tools/sdr/README.md to configure an owned receiver; no live acceptance is claimed.';
  } catch {
    $('receiver').replaceChildren(new Option('Static preview · no live relay', '')); $('connect').disabled = true; $('live-note').textContent = 'This static/offline build has no live relay. Demo and local capture tools work without it. Start the dedicated Signal Lab server to configure an authorized KiwiSDR.';
  }
}
$('connect').addEventListener('click', () => {
  if (socket) { stopLive(); status('Live receiver disconnected; last buffer retained.'); return; }
  try {
    if (!$('consent').checked) throw new Error('Confirm receiver permission before connecting.');
    const receiver = serverConfig?.receivers.find(r => r.id === $('receiver').value); if (!receiver) throw new Error('No allowlisted receiver available.');
    const frequency = number($('kiwi-frequency').value, 0, 30000, 'Center frequency (kHz)');
    const url = new URL('/api/sdr/kiwi', location.href); url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'; url.search = new URLSearchParams({ id: receiver.id, freq: String(frequency), consent: 'rx', token: serverConfig.token }).toString();
    const serial = ++epoch; socket = new WebSocket(url, 'sdr-rx-v1'); socket.binaryType = 'arraybuffer'; $('connect').textContent = 'Disconnect'; status('Opening authorized receiver. Waiting for actual I/Q sample-rate metadata…');
    socket.onmessage = event => {
      if (serial !== epoch) return;
      try {
        if (typeof event.data === 'string') {
          const message = JSON.parse(event.data);
          if (message.type === 'rate') { resetDevice(message.sampleRate, frequency * 1000); replay = null; sourceKind = 'kiwi'; sourceName = `KiwiSDR / ${receiver.label}`; updateDevice(); status(`Connected: ${receiver.label}. Uncompressed complex I/Q at ${device.sampleRate} S/s. Five-minute receive limit.`); }
          else if (message.type === 'error') { status(String(message.message).slice(0, 240), true); }
        } else {
          const frame = parseKiwiFrame(event.data); if (frame.type !== 'iq') return;
          if (sourceKind !== 'kiwi') throw new Error('I/Q arrived before verified sample-rate metadata.');
          if (lastSequence !== null) lostPackets += Math.min(10000, (frame.sequence - lastSequence - 1) >>> 0); lastSequence = frame.sequence;
          device.ingest(frame.iq); updateDevice(); $('buffer-note').textContent = `${lostPackets} sequence gaps · ${frame.rssi.toFixed(1)} dBm reported RSSI${frame.adcOverflow ? ' · ADC overflow' : ''}`;
        }
      } catch (e) { status(e.message, true); stopLive(); }
    };
    socket.onerror = () => { if (serial === epoch) status('Receiver connection failed. Check the allowlist, operator availability and server network policy. No fallback proxy is used.', true); };
    socket.onclose = event => { if (serial !== epoch) return; socket = null; $('connect').textContent = 'Connect receiver'; status(event.code === 1000 ? 'Receiver session ended; last bounded I/Q buffer retained.' : 'Receiver closed or could not negotiate supported I/Q. Last buffer retained.', event.code !== 1000); };
  } catch (e) { status(e.message, true); }
});
setInterval(() => { $('clock').textContent = new Date().toISOString().slice(11, 19) + ' UTC'; }, 1000);
window.addEventListener('pagehide', () => { stopLive(); stopAudio(); audioContext?.close(); });
loadDemo(); getConfig(); requestAnimationFrame(draw);
