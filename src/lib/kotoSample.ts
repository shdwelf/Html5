/** Original deterministic koto-style pluck synthesis; no recording or third-party sample. */
const SAMPLE_RATE = 22_050;
const NOTES = [74, 69, 71, 76, 74, 71, 69, 64, 67, 69, 71, 74, 76, 71, 69, 74];
const NOTE_SECONDS = 0.56;
const GAP_SECONDS = 0.16;

function hz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Build a playable mono PCM WAV, deliberately generated only after user action. */
export function createKotoSampleWav(): Uint8Array {
  const noteSamples = Math.round(NOTE_SECONDS * SAMPLE_RATE);
  const gapSamples = Math.round(GAP_SECONDS * SAMPLE_RATE);
  const dry = new Float32Array(NOTES.length * (noteSamples + gapSamples));
  const partials = [1, 0.64, 0.4, 0.27, 0.18, 0.13, 0.09, 0.06];
  NOTES.forEach((midi, noteIndex) => {
    const start = noteIndex * (noteSamples + gapSamples);
    const fundamental = hz(midi);
    for (let i = 0; i < noteSamples; i++) {
      const t = i / SAMPLE_RATE;
      const attack = 1 - Math.exp(-t / 0.0024);
      const decay = Math.exp(-t * 4.7);
      let sample = 0;
      for (let partial = 1; partial <= partials.length; partial++) {
        const bend = 1 - 0.0025 * (t / NOTE_SECONDS);
        const inharmonic = 1 + 0.00011 * partial * partial;
        sample += partials[partial - 1] * Math.sin(2 * Math.PI * fundamental * partial * inharmonic * bend * t);
      }
      dry[start + i] += sample * attack * decay * 0.19;
    }
  });

  // A quiet, fixed three-tap room tail keeps the plucks audible on small speakers.
  const wet = new Float32Array(dry.length);
  wet.set(dry);
  for (const [delaySeconds, gain] of [[0.073, 0.15], [0.137, 0.075], [0.211, 0.035]] as const) {
    const delay = Math.round(delaySeconds * SAMPLE_RATE);
    for (let i = delay; i < wet.length; i++) wet[i] += dry[i - delay] * gain;
  }
  let peak = 0;
  for (const sample of wet) peak = Math.max(peak, Math.abs(sample));
  const scale = peak > 0 ? Math.min(1, 0.78 / peak) : 1;
  const dataBytes = wet.length * 2;
  const wav = new Uint8Array(44 + dataBytes);
  const view = new DataView(wav.buffer);
  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) wav[offset + i] = text.charCodeAt(i);
  };
  ascii(0, 'RIFF'); view.setUint32(4, 36 + dataBytes, true); ascii(8, 'WAVE');
  ascii(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, 1, true); view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true); view.setUint16(32, 2, true);
  view.setUint16(34, 16, true); ascii(36, 'data'); view.setUint32(40, dataBytes, true);
  for (let i = 0; i < wet.length; i++) {
    const value = Math.max(-1, Math.min(1, wet[i] * scale));
    view.setInt16(44 + i * 2, Math.round(value * 32767), true);
  }
  dry.fill(0); wet.fill(0);
  return wav;
}
