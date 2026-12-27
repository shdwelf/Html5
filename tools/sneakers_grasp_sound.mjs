#!/usr/bin/env node
/**
 * Small JavaScript port of the confirmed musical loop in the GRASP `doss.txt`
 * source, not a port of the entire visual/password program.
 *
 * Original:
 *   mark 10
 *     note @loop*20,30,5
 *   loop
 *
 * Inferred loop counter: 1..10. Reverse-engineered NOTE documentation describes
 * the first argument as frequency and a duration plus a following delay, but
 * the timing units/order have not been verified against the matching runtime.
 * This port labels its chosen interpretation: duration=5 units, delay=30 units,
 * and 1 unit=10ms. The second WAV raises frequencies by two octaves for easier
 * listening; the source-register file preserves 20..200 Hz.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const LOOP_COUNT = 10;
export const DEFAULT_UNIT_MS = 10;
export const SOURCE_NOTE_UNITS = 5;
export const SOURCE_DELAY_UNITS = 30;
export const SAMPLE_RATE = 44100;

/** Return the ten source-note events, with timing assumptions made explicit. */
export function buildEvents({ unitMs = DEFAULT_UNIT_MS, octaveShift = 0 } = {}) {
  if (!Number.isFinite(unitMs) || unitMs <= 0) throw new RangeError('unitMs must be a positive number');
  if (!Number.isInteger(octaveShift) || octaveShift < -10 || octaveShift > 10) {
    throw new RangeError('octaveShift must be an integer from -10 through 10');
  }
  const multiplier = 2 ** octaveShift;
  return Array.from({ length: LOOP_COUNT }, (_, index) => ({
    loop: index + 1,
    sourceHz: (index + 1) * 20,
    hz: (index + 1) * 20 * multiplier,
    durationSeconds: SOURCE_NOTE_UNITS * unitMs / 1000,
    delaySeconds: SOURCE_DELAY_UNITS * unitMs / 1000,
  }));
}

/** Build mono signed-16-bit PCM, square-wave tones plus silence after each. */
export function synthesizeWav(events, { sampleRate = SAMPLE_RATE, amplitude = 0.2 } = {}) {
  if (!Number.isInteger(sampleRate) || sampleRate < 8000) throw new RangeError('sampleRate must be an integer >= 8000');
  if (!Number.isFinite(amplitude) || amplitude <= 0 || amplitude > 1) throw new RangeError('amplitude must be in (0, 1]');
  const duration = events.reduce((sum, event) => sum + event.durationSeconds + event.delaySeconds, 0);
  const frameCount = Math.ceil(duration * sampleRate);
  const pcm = Buffer.alloc(frameCount * 2);
  const peak = Math.round(amplitude * 32767);
  let frame = 0;
  for (const event of events) {
    if (!Number.isFinite(event.hz) || event.hz <= 0) throw new RangeError('each event needs a positive frequency');
    const toneFrames = Math.round(event.durationSeconds * sampleRate);
    for (let i = 0; i < toneFrames; i++, frame++) {
      // A DOS PC speaker is closer to a square wave than a sine-wave instrument.
      const phase = (i * event.hz / sampleRate) % 1;
      pcm.writeInt16LE(phase < 0.5 ? peak : -peak, frame * 2);
    }
    frame += Math.round(event.delaySeconds * sampleRate); // Buffer.alloc leaves the gap silent.
  }
  const dataBytes = pcm.length;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataBytes, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits/sample
  header.write('data', 36);
  header.writeUInt32LE(dataBytes, 40);
  return Buffer.concat([header, pcm]);
}

function writePair(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const sourceEvents = buildEvents();
  const audibleEvents = buildEvents({ octaveShift: 2 });
  const sourcePath = path.join(outDir, 'sneakers-grasp-accepted-tone-source-pitch-js.wav');
  const raisedPath = path.join(outDir, 'sneakers-grasp-accepted-tone-plus-2-octaves-js.wav');
  fs.writeFileSync(sourcePath, synthesizeWav(sourceEvents));
  fs.writeFileSync(raisedPath, synthesizeWav(audibleEvents));
  console.log('Source-derived GRASP accepted-tone sequence (timing assumption: 1 unit = 10 ms):');
  console.log(sourceEvents.map(({ loop, sourceHz }) => `${loop}:${sourceHz}Hz`).join('  '));
  console.log(`Wrote ${sourcePath}`);
  console.log(`Wrote ${raisedPath} (two octaves higher for easier listening)`);
}

const here = path.dirname(fileURLToPath(import.meta.url));
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  writePair(path.resolve(here, '../artifacts'));
}
