import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEvents,
  synthesizeWav,
  SOURCE_DELAY_UNITS,
  SOURCE_NOTE_UNITS,
} from '../tools/sneakers_grasp_sound.mjs';

test('GRASP MARK 10 / NOTE loop maps @loop 1..10 to 20..200 Hz', () => {
  const events = buildEvents();
  assert.equal(events.length, 10);
  assert.deepEqual(events.map(e => e.sourceHz), [20, 40, 60, 80, 100, 120, 140, 160, 180, 200]);
  assert.deepEqual(events.map(e => e.loop), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(events.every(e => e.durationSeconds === 0.05 && e.delaySeconds === 0.3));
  assert.equal(SOURCE_NOTE_UNITS, 5);
  assert.equal(SOURCE_DELAY_UNITS, 30);
});

test('two-octave listening render keeps event order and multiplies each pitch by four', () => {
  const source = buildEvents();
  const raised = buildEvents({ octaveShift: 2 });
  assert.deepEqual(raised.map(e => e.hz), source.map(e => e.hz * 4));
});

test('WAV writer emits a valid mono 16-bit PCM container and silent inter-note gaps', () => {
  const events = buildEvents();
  const wav = synthesizeWav(events);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.toString('ascii', 36, 40), 'data');
  assert.equal(wav.readUInt16LE(20), 1); // PCM
  assert.equal(wav.readUInt16LE(22), 1); // mono
  assert.equal(wav.readUInt16LE(34), 16);
  const sampleRate = wav.readUInt32LE(24);
  const firstGapStart = 44 + Math.round(events[0].durationSeconds * sampleRate) * 2;
  const firstGapEnd = firstGapStart + Math.round(events[0].delaySeconds * sampleRate) * 2;
  assert.ok(wav.subarray(firstGapStart, firstGapEnd).every(byte => byte === 0));
});
