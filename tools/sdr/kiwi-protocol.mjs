// Original, limited public Kiwi IQ-mode client. No password/admin/camping API.
import { parseKiwiFrame, number } from '../../apps/sdr-workbench/dsp.mjs';
export function kiwiURL(base, stamp = Math.floor(Date.now() / 1000)) {
  const url = new URL(base);
  if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('Receiver must be a ws(s) base URL without credentials, query or fragment.');
  url.pathname = url.pathname.replace(/\/$/, '') + `/${stamp >>> 0}/SND`;
  return url;
}
export class KiwiIQSession {
  constructor(frequencyKhz, send, onRate) { this.frequency = number(frequencyKhz, 0, 30000, 'Frequency kHz'); this.send = send; this.onRate = onRate; this.sampleRate = null; this.ready = false; }
  open() { this.send('SET auth t=kiwi p='); }
  keepalive() { this.send('SET keepalive'); }
  receive(bytes) {
    const frame = parseKiwiFrame(bytes);
    if (frame.type === 'message') {
      const params = new Map(frame.text.split(/\s+/).map(token => { const i = token.indexOf('='); return i < 0 ? [token, ''] : [token.slice(0, i), token.slice(i + 1)]; }));
      if (params.has('redirect')) throw new Error('Receiver requested a redirect; redirects are not followed.');
      if (params.has('too_busy') || params.has('down') || params.has('camp_disconnect')) throw new Error('Receiver unavailable or all operator slots are occupied.');
      if (params.has('badp') && params.get('badp') !== '0') throw new Error('Receiver refused public access; no password or limit bypass is attempted.');
      if (params.has('freq_offset') && Number(params.get('freq_offset')) !== 0) throw new Error('Receiver frequency-offset configurations are not supported; provenance would be ambiguous.');
      if (params.has('audio_rate')) { const rate = number(params.get('audio_rate'), 1000, 384000, 'Kiwi audio rate'); this.send(`SET AR OK in=${Math.round(rate)} out=44100`); }
      if (params.has('sample_rate')) {
        const rate = number(params.get('sample_rate'), 1000, 384000, 'Kiwi sample rate');
        if (this.ready && this.sampleRate !== rate) throw new Error('Mid-stream sample-rate change is not supported; reconnect.');
        if (!this.ready) {
          this.sampleRate = rate;
          const cutoff = Math.min(5000, Math.floor(rate * 0.45));
          for (const command of ['SET squelch=0 max=0', 'SET genattn=0', 'SET gen=0 mix=-1', 'SET compression=0', 'SET ident_user=SignalLab-RX', `SET mod=iq low_cut=${-cutoff} high_cut=${cutoff} freq=${this.frequency.toFixed(3)}`, 'SET agc=1 hang=0 thresh=-100 slope=6 decay=1000 manGain=50']) this.send(command);
          this.ready = true; this.onRate(rate); this.keepalive();
        }
      }
      return null;
    }
    if (frame.type !== 'iq') return null;
    if (!this.ready) throw new Error('Receiver sent I/Q before a valid advertised sample rate.');
    return frame;
  }
}
