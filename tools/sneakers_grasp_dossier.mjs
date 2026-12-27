#!/usr/bin/env node
/**
 * Source-derived JavaScript port of the complete GRASP `doss.txt` dossier.
 *
 * This is the whole script's control flow, eight character records, prose,
 * navigation, photo/background toggles, password/hint sequence, text helpers,
 * randomized CLASSIFIED notes, and deterministic ACCESS GRANTED notes. It is
 * not a GRASPRT emulator: graphics, fonts, timing, keyboard polling, palette,
 * NOTE playback, and the parent `int5rtn`/`menu` programs are emitted through a
 * small host adapter and have not been verified against the matching runtime.
 * The adapter receives original GRASP operation names and source arguments.
 */
import { DOSSIER_DATA, DOSSIER_LAYOUTS } from './sneakers_grasp_dossier_data.mjs';

export const SOURCE_SHA256 = 'ce4df1262920b15fa3b4e764ce7ef11c928e8052f66986bc8f559d5634f2e941';
export const SOURCE_BYTES = 19697;

/** Records and branches transcribed from the eight file labels in doss.txt. */
export const CHARACTERS = Object.freeze([
  { file: 0, label: 'ROBERT', data: 'bishop', portrait: 'rob1', unlockedPortrait: 'robert', caption: 'bishop', code: 'BISHOP', quoteCount: 6, backgroundCount: 8, background: 'rbio1', bioA: 'rbio1', bioACount: 8, bioB: 'rbio2', bioBCount: 8, status: 'AT LARGE.', name: 'Martin Bishop' },
  { file: 1, label: 'SIDNEY', data: 'crease', portrait: 'sid1', unlockedPortrait: 'sidney', caption: 'crease', code: 'CREASE', quoteCount: 1, backgroundCount: 5, background: 'cbio1', bioA: 'cbio1', bioACount: 5, bioB: 'cbio2', bioBCount: 8, status: 'SECURITY CLEARANCE REVOKED.', name: 'Donald Crease' },
  { file: 2, label: 'DAN', data: 'roskow', portrait: 'dan1', unlockedPortrait: 'dan', caption: 'roskow', code: 'ROSKOW', quoteCount: 1, backgroundCount: 7, background: 'dbio1', bioA: 'dbio1', bioACount: 7, bioB: 'dbio2', bioBCount: 8, status: 'RELEASED ON GOOD BEHAVIOR.', name: 'Darren Roskow' },
  { file: 3, label: 'RIVER', data: 'arbogast', portrait: 'riv1', unlockedPortrait: 'river', caption: 'arbogast', code: 'ARBOGAST', quoteCount: 2, backgroundCount: 5, background: 'abio1', bioA: 'abio1', bioACount: 5, bioB: 'abio2', bioBCount: 7, status: 'DELINQUENT.', name: 'Carl Arbogast' },
  { file: 4, label: 'DAVID', data: 'emergy', portrait: 'dav1', unlockedPortrait: 'david', caption: 'emergy', code: 'EMERGY', quoteCount: 0, backgroundCount: 5, background: 'wbio1', bioA: 'wbio1', bioACount: 5, bioB: 'wbio2', bioBCount: 7, status: 'RECKLESS DRIVER.', name: 'Irwin Emery' },
  { file: 5, label: 'BEN', data: 'cosmo', portrait: 'ben1', unlockedPortrait: 'ben', caption: 'cosmo', code: 'COSMO', quoteCount: 2, backgroundCount: 5, background: 'bbio1', bioA: 'bbio1', bioACount: 5, bioB: 'bbio2', bioBCount: 5, status: 'MISSING.', name: 'Cosmo' },
  { file: 6, label: 'MARY', data: 'liz', portrait: 'mary1', unlockedPortrait: 'mary', caption: 'liz', code: 'LIZ', quoteCount: 3, backgroundCount: 6, background: 'lbio1', bioA: 'lbio1', bioACount: 6, bioB: 'lbio2', bioBCount: 5, status: 'NO PRIOR ARREST RECORD.', name: 'Liz Ogilvy' },
  { file: 7, label: 'JAMES', data: 'abbott', portrait: 'jam1', unlockedPortrait: 'james', caption: null, code: 'ABBOTT', quoteCount: 0, backgroundCount: 0, background: 'jbio1', bioA: 'jbio1', bioACount: 0, bioB: 'jbio2', bioBCount: 3, status: 'CLASSIFIED', name: 'Abbott' },
]);

const byFile = new Map(CHARACTERS.map(character => [character.file, character]));
const ascii = value => String(value).codePointAt(0);

/**
 * A stateful, host-independent translation of `doss.txt`.
 *
 * host.execute(op, ...args) is optional. With no host, calls are retained in
 * `trace` for tests/review. A rendering host can resolve databegin() labels via
 * DOSSIER_DATA and implement the GRASP primitives it supports.
 */
export class GraspDossierPort {
  constructor({ host = {}, random = Math.random } = {}) {
    this.host = host;
    this.random = random;
    this.trace = [];
    this.state = {
      started: false,
      access: 1,
      file: 0,
      bio: 1,
      pic: 0,
      help: 0,
      password: '',
      passwordRound: 0,
      mode: 'new',
      screen: null,
    };
  }

  _op(name, ...args) {
    const call = Object.freeze({ op: name, args });
    this.trace.push(call);
    this.host.execute?.(name, ...args);
    return call;
  }

  _global(name, value) { this._op('global', name, value); }
  _data(label) { this._op('databegin', label); }
  _line(...args) { this._op('putline', ...args); }
  _line1(...args) { this._op('putline1', ...args); }
  _wait(...args) { this._op('waitkey', ...args); }

  /** Initial `doss` entry and `top` screen. Globals follow the source defaults. */
  start() {
    if (!this.state.started) {
      this.state.started = true;
      this.state.access = 1;
      this.state.file = 0;
      this._op('video', 'i');
      this._global('access', 1);
      this._op('load', 'int5rtn');
      this._op('call', '@int5rtn');
      this._global('cur', 1);
      this._op('merge', 'boxdrw');
      this._op('bsetup');
      this._op('pload', 'black.pal', 127);
      this._op('set', 'file', 0);
      this._op('set', 'space', 'off');
      this._op('set', 'esc', 'off');
    }
    this._renderTop();
    return this.snapshot();
  }

  /** Re-enter the dossier from its parent menu without resetting global access. */
  enterFromMenu() {
    if (!this.state.started) return this.start();
    this.state.file = 0;
    this.state.mode = 'dossier';
    this._renderTop();
    return this.snapshot();
  }

  snapshot() {
    return Object.freeze({ ...this.state, screen: this.state.screen && { ...this.state.screen } });
  }

  _renderTop() {
    const { file, access } = this.state;
    this.state.mode = 'dossier';
    this.state.bio = 1;
    this.state.pic = 0;
    this._op('label', 'top');
    this._op('pload', 'dossback', 1);
    this._op('cload', 'botbar', 1, 1);
    this._op('psetbuf', 1);
    this._op('putup', 0, 0, 1);
    this._op('palette', 1);
    if (access > 1) {
      if (file === 0) this._printData('txt1b');
      if (file === 7) this._printData('txt1c');
      if (file > 0 && file < 7) this._printData('txt1a');
    }
    this._op('psetbuf');
    this._op('pfade', 0, 1);
    this._op('pfree', 1);
    this._op('cfree', 1);

    this._printData('txt2', 7);
    this._printData(file === 2 || file === 4 ? 'txt3a' : 'txt3');
    this._printData('txt4');
    this._printData('txt5');
    if (access === 1 || (access === 2 && file === 7)) {
      this._printData('txt6');
    }
    if ((access > 1 && file < 7) || (access === 3 && file === 7)) {
      this._printData('txt8');
    }
    this._op('cgetbuf', 120, 296, 30, 639, 180, 1);
    const character = byFile.get(file);
    if (!character) throw new RangeError(`GRASP file index ${file} has no character label`);
    if (file === 7) this._renderJames(character);
    else this._renderCharacter(character);
  }

  _printData(label, fontColor = undefined) {
    this._data(label);
    if (fontColor !== undefined) this._op('set', 'fontcol', fontColor);
    this._line1('@', '@', '@');
  }

  _renderCharacter(character) {
    this._global('fontcol', 15);
    this._global('bio', 1);
    this._global('pic', 0);
    this._op('cload', character.portrait, 1, 1);
    if (character.file === 2) this._op('putup', 24, 126, 1);
    else this._op('cfade', 18, 24, 126, 1);
    this._op('cfree', 1);
    if (this.state.access === 1) this._botbar();
    this._op('bsetup');
    this._info(character);
    this._line(84, 95, '@');
    if (this.state.access >= 2) {
      this._op('cload', character.unlockedPortrait, 1, 1);
      this._op('cfade', 18, 24, 126, 1, 15);
      this._op('cfree', 1);
    }
    this.state.screen = { view: 'character', file: character.file, name: character.name, code: character.code, access: this.state.access, bio: 1, pic: 0 };
  }

  _renderJames(character) {
    this._global('bio', 1);
    this._op('cload', character.portrait, 1, 1);
    this._op('putup', 24, 126, 1);
    this._op('cfree', 1);
    this._op('bsetup');
    if (this.state.access < 3) this._info({ ...character, code: 'ABBOTT', quoteCount: 0, backgroundCount: 0, background: 'jbio1' }, { codename: 'abbott', background: 'jbio1' });
    else this._info({ ...character, code: 'ABBOTT3', quoteCount: 0, backgroundCount: 3, background: 'jbio2' }, { codename: 'abbott3', background: 'jbio2' });
    if (this.state.access === 3) this._op('putline3', 84, 95, 'CAMEO');
    else {
      this._op('dataskip', -1);
      this._line(84, 95, '@');
    }
    if (this.state.access === 3) {
      this._op('cload', 'james', 1, 1);
      this._op('cfade', 18, 24, 126, 1, 15);
      this._op('cfree', 1);
    }
    this.state.screen = { view: 'character', file: 7, name: 'Abbott', code: this.state.access === 3 ? 'ABBOTT3' : 'ABBOTT', access: this.state.access, bio: 1, pic: 0 };
    if (this.state.access > 1) {
      this._op('call', 'chkkey');
      return;
    }
    this._beginPasswordChallenge();
  }

  /** Translates `Info`; source-side counts and coordinates are retained verbatim. */
  _info(character, { codename = character.data, background = character.background } = {}) {
    this._data(codename);
    this._line1(390, 320, '@');
    if (this.state.access >= 2) {
      if (character.file === 2 || character.file === 4) this._line1(390, 300, '@');
      else this._line1('@textx', '@texty', '@');
    }
    let ty = character.file === 2 || character.file === 4 ? 275 : 295;
    if (this.state.access === 1) this._op('dataskip', 1);
    this._line(360, '@ty', '@');
    if (character.quoteCount >= 1) {
      this._op('mark', character.quoteCount);
      this._op('set', 'ty', '@ty-17');
      this._line(300, '@ty', '@');
      this._op('loop');
    }
    this._data(background);
    this._op('set', 'ty', 165);
    this._line(400, '@ty', '@');
    if (character.backgroundCount > 0) {
      this._op('mark', character.backgroundCount);
      this._op('set', 'ty', '@ty-17');
      this._line(300, '@ty', '@');
      this._op('loop');
    }
    this._op('label', 'done');
    this._op('return');
  }

  _botbar() {
    this._op('cload', 'botbar', 1, 1);
    this._op('putup', 0, 0, 1);
    this._data('txt0');
    this._line1('@', '@', '@');
    this._op('cfree', 1);
  }

  _picture(character) {
    this._op('cload', character.unlockedPortrait, 1, 1);
    this._op('cfade', 18, 24, 126, 1, 15);
    this._op('cfree', 1);
    this.state.pic = 1;
    this._global('pic', 1);
    this._op('cload', 'botbar', 1, 1);
    this._op('putup', 0, 0, 1);
    this._op('cfree', 1);
    this._data('txt1');
    this._line1('@', '@', '@');
  }

  _dobio(count, label) {
    this._op('putup', 0, 0, 120);
    this._op('local', 'ty', 165);
    this._data(label);
    this._line(400, '@ty', '@');
    if (count > 0) {
      this._op('mark', count);
      this._op('local', 'ty', '@ty-17');
      this._line(300, '@ty', '@');
      this._op('loop');
    }
    this._op('return');
  }

  _toggleBio({ photoPath = false } = {}) {
    const character = byFile.get(this.state.file);
    if (this.state.file === 7) {
      if (this.state.bio === 1) {
        this._dobio(7, 'jbio3');
        this.state.bio = 2;
        this._global('bio', 2);
      } else {
        this._dobio(3, 'jbio2');
        this.state.bio = 1;
        this._global('bio', 1);
      }
      this.state.screen = { ...this.state.screen, bio: this.state.bio };
      return;
    }
    const toSecond = this.state.bio === 1;
    const label = toSecond ? character.bioB : character.bioA;
    const count = toSecond ? character.bioBCount : character.bioACount;
    if (photoPath && toSecond && this.state.pic === 0) {
      this._picture(character);
      this._data(character.caption);
      if (character.file === 2 || character.file === 4) {
        this._line1(390, 320, '@');
        this._line1(390, 300, '@');
      } else this._line1(390, 320, '@$@');
    }
    this._dobio(count, label);
    this.state.bio = toSecond ? 2 : 1;
    this._global('bio', this.state.bio);
    this.state.screen = { ...this.state.screen, bio: this.state.bio, pic: this.state.pic };
  }

  _classifiedSounds() {
    // Source: MARK 2 containing MARK 8 NOTE loops, then a second MARK 8.
    // `random(20,200)` bounds are delegated; this does not model the PC speaker.
    this._op('mark', 2);
    for (let blink = 0; blink < 2; blink++) {
      this._op('set', 'fontcol', 5);
      this._line1(400, 165, '"CLASSIFIED"');
      this._op('mark', 8);
      for (let note = 0; note < 8; note++) this._randomNote();
      this._op('loop');
      this._op('set', 'fontcol', 15);
      this._line1(400, 165, '"CLASSIFIED"');
      this._wait(10);
    }
    this._op('loop');
    this._op('set', 'fontcol', 5);
    this._line1(400, 165, '"CLASSIFIED"');
    this._op('mark', 8);
    for (let note = 0; note < 8; note++) this._randomNote();
    this._op('loop');
  }

  _randomNote() {
    const raw = this.random(20, 200);
    const frequency = (raw / 10) * 10;
    this._op('note', frequency, 30, 5);
    return frequency;
  }

  _beginPasswordChallenge() {
    this.state.mode = 'password';
    this._wait(200);
    this._classifiedSounds();
    this._wait(100);
    this._op('pload', 'dossback');
    this._op('pfade', 18, 1);
    this._op('pfree', 1);
    this._op('cgetbuf', 120, 0, 0, 639, 122, 1);
    this._promptRound(1);
  }

  _promptRound(round) {
    this.state.passwordRound = round;
    this.state.password = '';
    if (round === 1) {
      this._op('call', 'getpw');
      this._showMessage('msg1');
      this._op('color', 4);
      this._op('text', 260, 145, '"_"');
      this._global('str', '""');
      this._global('help', 0);
      this.state.help = 0;
      this._wait(500, 'goop1');
      this._op('label', 'gt1');
    } else if (round === 2) {
      this._op('call', 'getpw');
      this._showMessage('msg2');
      this._op('color', 4);
      this._op('text', 260, 145, '"_"');
      this._global('str', '""');
      this._global('help', 0);
      this.state.help = 0;
      this._wait(500, 'goop2');
      this._op('label', 'gt2');
    } else {
      this._op('call', 'getpw');
      this._op('mark', 4);
      this._global('fontcol', 4);
      this._line1(281, 63, '"NECESSARY"');
      this._line1(172, 46, '"MOTTO"');
      this._wait(20);
      this._global('fontcol', 15);
      this._line1(281, 63, '"NECESSARY"');
      this._line1(172, 46, '"MOTTO"');
      this._wait(10);
      this._op('loop');
      this._global('fontcol', 4);
      this._line1(281, 63, '"NECESSARY"');
      this._line1(172, 46, '"MOTTO"');
      this._op('color', 4);
      this._global('str', '""');
      this._op('getkey', 'key');
      this._op('getstr', 260, 145, 16, '"str"');
    }
    if (round < 3) {
      this._op('color', 4);
      this._op('getstr', 260, 145, 16, '"str"');
    }
    this.state.mode = 'password';
    this.state.screen = { ...this.state.screen, view: 'password', round, help: this.state.help, prompt: 'Enter Password #2:' };
  }

  _showMessage(label) {
    const lines = DOSSIER_DATA[label];
    this._data(label);
    this._op('local', 'numlin', '@');
    this._op('putup', 0, 0, 120);
    this._op('color', 5);
    this._op('rect', 120, 20, 519, '20+(17*(@numlin+1))');
    this._op('local', 'ty', '20+(17*@numlin)-8');
    this._op('color', 15);
    this._op('fstyle', 8, 1);
    this._op('mark', lines?.length ?? 0);
    for (const line of lines ?? []) {
      this._op('ntext', 136, '@ty', JSON.stringify(line), 1);
      this._op('local', 'ty', '@ty-17');
    }
    this._op('loop');
    this._op('fstyle', 0);
    this._op('return');
  }

  requestHint() {
    if (this.state.mode !== 'password' || this.state.passwordRound > 2) return false;
    const round = this.state.passwordRound;
    this._op('color', 15);
    this._op('fstyle', 8, 1);
    this._op('ntext', 136, 26, JSON.stringify(round === 1
      ? '(If you want a hint, press ENTER)'
      : '(If you are still stuck, press ENTER again.)'), 1);
    this._op('fstyle', 0);
    this._wait();
    this._global('help', 1);
    this.state.help = 1;
    this.state.screen = { ...this.state.screen, help: 1 };
    return true;
  }

  /** Feed a key into the source `getstr` routine, or into `chkkey` navigation. */
  onKey(key) {
    const name = String(key).toUpperCase();
    if (this.state.mode === 'password') {
      this._op('gscurs');
      this._op('getkey', 'key');
      if (name === 'ENTER' || name === 'RETURN' || name === '13') return this.submitPassword(this.state.password);
      if (name === 'BACKSPACE' || name === '8') {
        if (this.state.password.length) {
          this._op('local', 'lw', 'width(right(@str,1))');
          this._op('color', 15);
          this._op('rect', '@textx-@lw', '@texty', '@textx+(@fontxsize*2)', '@texty+@fontysize');
          this._op('text', '@textx-@lw', '@texty', '""');
          this._op('color', 4);
          this._op('set', 'str', 'left(@str,len(@str)-1)');
          this.state.password = this.state.password.slice(0, -1);
        }
        return this.state.password;
      }
      if (String(key).length === 1) {
        const code = ascii(key);
        if (code > 31 && code <= 122 && this.state.password.length < 16) {
          const entered = code >= 97 ? String.fromCharCode(code - 32) : key;
          this._op('color', 15);
          this._op('rect', '@textx', '@texty', '@textx+@fontxsize', '@texty+@fontysize');
          this._op('color', 4);
          this._op('text', '@key');
          this._op('set', 'str', `@@4$${entered}`);
          this.state.password += entered;
        }
      }
      return this.state.password;
    }
    if (this.state.mode !== 'dossier') return false;
    if (name === 'LEFT' || name === 'ARROWLEFT') {
      if (this.state.access === 1 || this.state.file === 0) return false;
      this.state.file -= 1;
      this._renderTop();
      return true;
    }
    if (name === 'RIGHT' || name === 'ARROWRIGHT') {
      if (this.state.file >= 7 || !(this.state.pic === 1 || this.state.access > 1)) return false;
      this.state.file += 1;
      this._renderTop();
      return true;
    }
    if (name === 'SPACE' || name === ' ') {
      if (this.state.access === 1 && this.state.file < 7) this._toggleBio({ photoPath: true });
      else if (this.state.file < 7 || this.state.access === 3) this._toggleBio();
      return true;
    }
    if (name === 'ESC' || name === 'ESCAPE') return this._quit();
    return false;
  }

  /**
   * Submit one exact source password attempt. Input is normalized as getstr
   * does (ASCII lower-case to upper-case; no trimming; maximum 16 characters).
   */
  submitPassword(input) {
    if (this.state.mode !== 'password') return false;
    const normalized = [...String(input)].filter(ch => ascii(ch) > 31 && ascii(ch) <= 122).slice(0, 16)
      .map(ch => ascii(ch) >= 97 ? String.fromCharCode(ascii(ch) - 32) : ch).join('');
    this.state.password = normalized;
    this._global('str', JSON.stringify(normalized));
    this._op('call', 'valid');
    if (normalized === 'STORY NOTES CAME') return this._grant(3);
    if (normalized === 'NECESSARY MOTTO') return this._grant(2);

    const round = this.state.passwordRound;
    if (round < 3) {
      if (this.state.help === 0) this._noway();
      this._promptRound(round + 1);
      return { accepted: false, nextRound: round + 1, access: this.state.access };
    }
    if (this.state.help === 0) this._noway();
    // Faithful but surprising source behavior: after the third invalid entry,
    // the script displays its final clue and unconditionally sets access = 2.
    this._op('color', 15);
    this._op('rect', 200, 140, 439, 190);
    this._op('set', 'fontcol', 5);
    this._op('putline3', 250, 170, '"Enter Password #2:"');
    this._op('color', 4);
    this._op('text', 250, 145, '":"');
    this._op('set', 'fontcol', 15);
    this._showMessage('msg3');
    this._wait(50);
    this._op('ntext2', 260, 145, '"NECESSARY MOTTO"', 10);
    return this._grant(2);
  }

  _noway() {
    this._op('color', 15);
    this._op('rect', 200, 140, 439, 190);
    this._op('putline3', 255, 170, '"PASSWORD INCORRECT"');
    this._op('putline3', 255, 145, '"ACCESS DENIED . . ."');
    this._wait(200);
  }

  _grant(level) {
    this.state.access = level;
    this._op('putup', 0, 0, 120);
    this._op('cgetbuf', 120, 0, 0, 639, 222, 1);
    this._showMessage('msg4');
    this._wait();
    this._op('color', 15);
    this._op('putup', 0, 0, 120);
    this._op('cfree', 120);
    this._op('rect', 200, 140, 439, 190);
    this._op('set', 'fontcol', 5);
    this._op('putline3', 255, 170, '"ACCESS GRANTED TO"');
    this._op('putline3', 255, 145, '"SECURITY LEVEL #"$@access');
    this._op('mark', 10);
    for (let loop = 1; loop <= 10; loop++) this._op('note', loop * 20, 30, 5);
    this._op('loop');
    this._wait(200);
    this.state.mode = 'menu';
    this.state.password = '';
    this.state.passwordRound = 0;
    this.state.help = 0;
    this._returnToMenu();
    return { accepted: true, access: level };
  }

  _returnToMenu() {
    this._op('when', 'esc');
    this._op('pfree', 1, '-', 126);
    this._op('cfree', 1, '-', 127);
    this._op('ffree', 1, '-', 127);
    this._op('link', 'menu', 'menu');
    this.state.screen = { view: 'menu', access: this.state.access };
  }

  _quit() {
    if (this.state.access === 1) return false;
    this._returnToMenu();
    this.state.mode = 'menu';
    return true;
  }
}

export { DOSSIER_DATA, DOSSIER_LAYOUTS };
