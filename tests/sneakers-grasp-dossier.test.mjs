import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  CHARACTERS,
  DOSSIER_DATA,
  DOSSIER_LAYOUTS,
  GraspDossierPort,
  SOURCE_BYTES,
  SOURCE_SHA256,
} from '../tools/sneakers_grasp_dossier.mjs';

const fixture = new URL('./fixtures/sneakers/doss.txt', import.meta.url);
const source = readFileSync(fixture);
const sha256 = createHash('sha256').update(source).digest('hex');
const all = (port, op) => port.trace.filter(call => call.op === op);

function enterJames(port) {
  port.start();
  for (let file = 0; file < 7; file++) {
    assert.equal(port.snapshot().file, file);
    assert.equal(port.onKey('SPACE'), true);
    assert.equal(port.snapshot().pic, 1);
    assert.equal(port.onKey('RIGHT'), true);
  }
  assert.equal(port.snapshot().file, 7);
  assert.equal(port.snapshot().mode, 'password');
}

test('the port is pinned to the complete recovered doss.txt source bytes', () => {
  assert.equal(source.length, SOURCE_BYTES);
  assert.equal(sha256, SOURCE_SHA256);
  assert.equal(sha256, 'ce4df1262920b15fa3b4e764ce7ef11c928e8052f66986bc8f559d5634f2e941');
  assert.match(source.toString('latin1'), /Character Dossier/);
  assert.match(source.toString('latin1'), /link menu menu/);
  assert.match(source.toString('latin1'), /note @loop\*20,30,5/);
});

test('all eight source file labels, bio data records, messages, and status tails are represented', () => {
  assert.equal(CHARACTERS.length, 8);
  assert.deepEqual(CHARACTERS.map(row => row.file), [0, 1, 2, 3, 4, 5, 6, 7]);
  for (const character of CHARACTERS) {
    assert.ok(DOSSIER_DATA[character.data], `${character.data} quote/codename data`);
    assert.ok(DOSSIER_DATA[character.background], `${character.background} background data`);
    assert.ok(DOSSIER_DATA[character.bioA], `${character.bioA} first bio`);
    assert.ok(DOSSIER_DATA[character.bioB], `${character.bioB} second bio`);
  }
  for (const label of ['txt0', 'txt1', 'txt1a', 'txt1b', 'txt1c', 'txt2', 'txt3', 'txt3a', 'txt4', 'txt5', 'txt6', 'txt8', 'msg1', 'msg2', 'msg3', 'msg4']) {
    assert.ok(Array.isArray(DOSSIER_DATA[label]), `${label} is included`);
  }
  assert.equal(DOSSIER_DATA.rbio1.at(-1), 'AT LARGE.');
  assert.equal(DOSSIER_DATA.cbio1.at(-1), 'SECURITY CLEARANCE REVOKED.');
  assert.equal(DOSSIER_DATA.msg1.length, 5);
  assert.equal(DOSSIER_DATA.msg4.length, 9);
  assert.deepEqual(DOSSIER_LAYOUTS.txt0.rows[0].coordinates, [16, 2]);
  assert.deepEqual(DOSSIER_LAYOUTS.txt6.rows.map(row => row.coordinates), [[24, 60], [24, 40]]);
  assert.equal(DOSSIER_LAYOUTS.msg1.count, 5);
});

test('startup and locked navigation follow the original left/right/photo rules', () => {
  const hostCalls = [];
  const port = new GraspDossierPort({ host: { execute: (...args) => hostCalls.push(args) } });
  const first = port.start();
  assert.equal(first.access, 1);
  assert.equal(first.file, 0);
  assert.equal(first.mode, 'dossier');
  assert.equal(port.onKey('LEFT'), false);
  assert.equal(port.onKey('RIGHT'), false);
  assert.equal(port.onKey('ESC'), false);
  assert.equal(port.onKey('SPACE'), true);
  assert.equal(port.snapshot().pic, 1);
  assert.equal(port.snapshot().bio, 2);
  assert.equal(port.onKey('RIGHT'), true);
  assert.equal(port.snapshot().file, 1);
  assert.equal(port.snapshot().pic, 0); // the source character label resets local bio/pic state
  assert.ok(hostCalls.some(([op, label]) => op === 'load' && label === 'int5rtn'));
  assert.ok(hostCalls.some(([op, file]) => op === 'cload' && file === 'rob1'));
});

test('the access-1 James sequence preserves the 24 random CLASSIFIED notes and raw NOTE arguments', () => {
  const port = new GraspDossierPort({ random: () => 73 });
  enterJames(port);
  const notes = all(port, 'note');
  assert.equal(notes.length, 24);
  assert.ok(notes.every(({ args }) => args[0] === 73 && args[1] === 30 && args[2] === 5));
  assert.equal(port.snapshot().passwordRound, 1);
  assert.equal(port.snapshot().screen.prompt, 'Enter Password #2:');
  const firstNoteAt = port.trace.findIndex(call => call.op === 'note');
  const lastNoteAt = port.trace.map(call => call.op).lastIndexOf('note');
  assert.equal(port.trace.slice(firstNoteAt - 3, lastNoteAt + 2).filter(call => call.op === 'mark' && call.args[0] === 8).length, 3);
  assert.equal(all(port, 'waitkey').filter(({ args }) => args[0] === 10).length, 2);
});

test('the two accepted phrases grant distinct access levels and the success routine keeps source NOTE calls', () => {
  for (const [phrase, level] of [['necessary motto', 2], ['story notes came', 3]]) {
    const port = new GraspDossierPort({ random: () => 40 });
    enterJames(port);
    const result = port.submitPassword(phrase);
    assert.deepEqual(result, { accepted: true, access: level });
    assert.equal(port.snapshot().mode, 'menu');
    assert.equal(port.snapshot().access, level);
    const successNotes = all(port, 'note').slice(-10).map(({ args }) => args);
    assert.deepEqual(successNotes, Array.from({ length: 10 }, (_, index) => [(index + 1) * 20, 30, 5]));
    assert.ok(all(port, 'link').some(({ args }) => args[0] === 'menu' && args[1] === 'menu'));
  }
});

test('wrong answers advance through all three rounds; the source fallback then grants level 2', () => {
  const port = new GraspDossierPort({ random: () => 50 });
  enterJames(port);
  assert.equal(port.requestHint(), true);
  assert.equal(port.snapshot().help, 1);
  assert.deepEqual(port.submitPassword('nope'), { accepted: false, nextRound: 2, access: 1 });
  assert.equal(port.snapshot().passwordRound, 2);
  assert.equal(all(port, 'putline3').filter(({ args }) => args[2] === '"PASSWORD INCORRECT"').length, 0);
  assert.deepEqual(port.submitPassword('still wrong'), { accepted: false, nextRound: 3, access: 1 });
  assert.equal(port.snapshot().passwordRound, 3);
  assert.deepEqual(port.submitPassword('not the phrase'), { accepted: true, access: 2 });
  assert.equal(port.snapshot().mode, 'menu');
});

test('level-3 James biography, unlocked arrow navigation, and ESC return are represented', () => {
  const port = new GraspDossierPort({ random: () => 30 });
  enterJames(port);
  port.submitPassword('STORY NOTES CAME');
  port.enterFromMenu();
  assert.equal(port.snapshot().access, 3);
  for (let file = 0; file < 6; file++) {
    assert.equal(port.onKey('RIGHT'), true);
  }
  assert.equal(port.snapshot().file, 6);
  assert.equal(port.onKey('RIGHT'), true);
  assert.equal(port.snapshot().file, 7);
  assert.equal(port.snapshot().mode, 'dossier');
  assert.equal(port.onKey('SPACE'), true);
  assert.equal(port.snapshot().bio, 2);
  assert.ok(all(port, 'databegin').some(({ args }) => args[0] === 'jbio3'));
  assert.equal(port.onKey('ESC'), true);
  assert.equal(port.snapshot().mode, 'menu');
});

test('getstr input uppercases ASCII, keeps spaces significant, caps at 16, and supports backspace', () => {
  const port = new GraspDossierPort({ random: () => 30 });
  enterJames(port);
  for (const ch of 'necessary motto') port.onKey(ch);
  assert.equal(port.snapshot().password, 'NECESSARY MOTTO');
  port.onKey('BACKSPACE');
  assert.equal(port.snapshot().password, 'NECESSARY MOTT');
  port.onKey('o');
  assert.equal(port.snapshot().password, 'NECESSARY MOTTO');
  port.onKey('ENTER');
  assert.equal(port.snapshot().access, 2);
  assert.equal(port.snapshot().mode, 'menu');

  const second = new GraspDossierPort({ random: () => 30 });
  enterJames(second);
  assert.deepEqual(second.submitPassword(' necessary motto'), { accepted: false, nextRound: 2, access: 1 });
});

test('the msg helper emits every source record including blank final entries', () => {
  const port = new GraspDossierPort({ random: () => 30 });
  enterJames(port);
  const firstMessageText = all(port, 'ntext');
  assert.equal(firstMessageText.length, DOSSIER_DATA.msg1.length);
  assert.equal(firstMessageText.at(-1).args[2], '""');
});
