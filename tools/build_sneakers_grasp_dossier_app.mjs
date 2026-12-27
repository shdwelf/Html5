#!/usr/bin/env node
/** Build a single-file, offline HTML5 host for the source-derived GRASP dossier port.
 * The page exposes authored control flow/data and traces source-named operations;
 * it does not claim to execute GRASPRT or reproduce its graphics/audio/timing.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { CHARACTERS, GraspDossierPort, SOURCE_BYTES, SOURCE_SHA256 } from './sneakers_grasp_dossier.mjs';
import { DOSSIER_DATA } from './sneakers_grasp_dossier_data.mjs';

const OUT = new URL('../public/apps/sneakers-grasp-dossier/index.html', import.meta.url);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const safeJson = value => JSON.stringify(value).replace(/</gu, '\\u003c').replace(/\u2028/gu, '\\u2028').replace(/\u2029/gu, '\\u2029');

export function createDossierApp() {
  const fixture = readFileSync(new URL('../tests/fixtures/sneakers/doss.txt', import.meta.url));
  if (fixture.length !== SOURCE_BYTES || sha(fixture) !== SOURCE_SHA256) throw Error('Dossier source fixture pin mismatch');
  const characterData = safeJson(CHARACTERS);
  const dossierData = safeJson(DOSSIER_DATA);
  const portSource = GraspDossierPort.toString();
  if (!portSource.startsWith('class GraspDossierPort {')) throw Error('Dossier port source adapter drift');
  const body = `const CHARACTERS=Object.freeze(${characterData});\nconst DOSSIER_DATA=Object.freeze(${dossierData});\nconst byFile=new Map(CHARACTERS.map(row=>[row.file,row]));\nconst ascii=value=>String(value).codePointAt(0);\n${portSource}\n${appRuntime()}`;
  if (/<\/script/iu.test(body)) throw Error('App script raw-text delimiter');
  parse(body, { ecmaVersion: 'latest', sourceType: 'script' });
  const csp = `default-src 'none'; script-src 'sha256-${createHash('sha256').update(body).digest('base64')}'; script-src-attr 'none'; style-src 'unsafe-inline'; img-src 'none'; font-src 'none'; connect-src 'none'; worker-src 'none'; frame-src 'none'; media-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`;
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="color-scheme" content="dark light"><title>Sneakers GRASP dossier · local port</title><style>${styles()}</style></head><body><main class="shell"><header><p class="eyebrow">SNEAKERS · LOCAL SOURCE PORT</p><h1>Character dossier</h1><p class="lede">A runnable HTML5 interface for the recovered JavaScript control-flow/data port. All behavior stays in this page; nothing is uploaded or stored.</p></header><aside class="notice"><strong>Scope, not emulation:</strong> this page runs the authored JavaScript port and shows its extracted dossier text plus GRASP-named operation trace. It is <b>not</b> GRASPRT 4.00d: original graphics, palette, font metrics, keyboard timing, audio, runtime semantics, and parent menu programs are not reproduced or validated.</aside><section class="controls" aria-label="Dossier controls"><button id="start" type="button">Start / restart</button><button id="previous" type="button">← Previous</button><button id="space" type="button">SPACE · photo / biography</button><button id="next" type="button">Next →</button><button id="hint" type="button">Ask for hint</button><button id="menu" type="button">Return / reopen menu</button></section><section class="statusbar" aria-live="polite"><span id="mode">Not started</span><span id="access">Access 1</span><span id="prompt"></span></section><section class="record" aria-labelledby="record-title"><div class="record-head"><div><p class="eyebrow" id="record-index">SOURCE FILE</p><h2 id="record-title">Start the dossier</h2></div><p id="record-status"></p></div><div class="columns"><section><h3>Codename / quote data</h3><pre id="quote-data"></pre></section><section><h3>Background data</h3><pre id="background-data"></pre></section></div><div class="columns"><section><h3>Biography A</h3><pre id="bio-a"></pre></section><section><h3>Biography B</h3><pre id="bio-b"></pre></section></div><p class="caption" id="caption"></p></section><section id="password-panel" class="password" hidden><h2>Password prompt</h2><p id="password-message"></p><label for="password">Enter the source prompt response (up to 16 ASCII characters)</label><div class="password-row"><input id="password" maxlength="16" autocomplete="off" spellcheck="false"><button id="submit" type="button">Submit</button></div><p class="small">The source's successful phrases and unusual final-attempt fallback are preserved by the port. This is an educational reproduction of the script logic, not account authentication.</p></section><details class="trace"><summary>Source-operation trace <span id="trace-count">(0)</span></summary><p class="small">Operations are logged as labels and raw call arguments; no graphics or sound are generated. Random note values in this demonstration use a fixed test value.</p><ol id="trace-list"></ol></details><footer><p>Source: recovered <code>doss.txt</code>, ${SOURCE_BYTES.toLocaleString()} bytes, SHA-256 <code>${SOURCE_SHA256}</code>. The source was analyzed statically and is not executed.</p><p>Navigation: Left / Right; Space toggles the source's photo/biography route; Escape attempts return to the parent menu. Keyboard controls are optional; use the buttons at any time.</p></footer></main><script>${body}</script></body></html>\n`;
}

function appRuntime() {
  return `(() => {
  const $ = id => document.getElementById(id);
  let port = new GraspDossierPort({ random: () => 73 });
  let started = false;
  const text = (id, value) => { $(id).textContent = value || ''; };
  const lines = value => Array.isArray(value) ? value.join('\\n') : '';
  function update() {
    const state = port.snapshot();
    text('mode', started ? (state.mode === 'password' ? 'Password challenge' : state.mode === 'menu' ? 'Parent menu handoff' : 'Dossier') : 'Not started');
    text('access', 'Access ' + state.access + ' · file ' + state.file + '/7');
    const character = CHARACTERS.find(row => row.file === state.file);
    const active = character && state.started;
    text('record-index', active ? 'SOURCE FILE ' + (state.file + 1) + ' · ' + character.label : 'SOURCE FILE');
    text('record-title', active ? character.name + ' · ' + character.code : 'Start the dossier');
    text('record-status', active ? character.status : '');
    text('quote-data', active ? lines(DOSSIER_DATA[character.data]) : '');
    text('background-data', active ? lines(DOSSIER_DATA[character.background]) : '');
    text('bio-a', active ? lines(DOSSIER_DATA[character.bioA]) : '');
    text('bio-b', active ? lines(DOSSIER_DATA[character.bioB]) : '');
    text('caption', active ? (character.caption ? 'Portrait/caption labels in source: ' + character.portrait + ' → ' + character.caption + ' → ' + character.unlockedPortrait : 'Portrait labels in source: ' + character.portrait + ' → ' + character.unlockedPortrait) + ' · selected bio ' + state.bio + ' · photo flag ' + state.pic : '');
    $('password-panel').hidden = state.mode !== 'password';
    text('prompt', state.mode === 'password' ? 'Enter Password #' + state.passwordRound : state.mode === 'menu' ? 'Access granted: ' + state.access : '');
    text('password-message', state.passwordRound === 1 ? 'The first message gives the available phrase context.' : state.passwordRound === 2 ? 'Second attempt. The source has a separate hint action.' : 'Final attempt. The original source displays its final clue and fallback.');
    $('previous').disabled = !started || state.mode !== 'dossier' || state.access === 1 || state.file === 0;
    $('next').disabled = !started || state.mode !== 'dossier' || state.file >= 7 || (state.access === 1 && state.pic !== 1);
    $('space').disabled = !started || state.mode !== 'dossier';
    $('hint').disabled = state.mode !== 'password' || state.passwordRound > 2;
    $('menu').disabled = !started || state.access === 1;
    $('trace-count').textContent = '(' + port.trace.length + ')';
    const list = $('trace-list');
    list.replaceChildren(...port.trace.slice(-160).map(call => { const li = document.createElement('li'); li.textContent = call.op + '(' + call.args.map(value => typeof value === 'string' ? JSON.stringify(value) : String(value)).join(', ') + ')'; return li; }));
  }
  function start() { if (!started) { port.start(); started = true; } else if (port.state.mode === 'menu') port.enterFromMenu(); else { port = new GraspDossierPort({ random: () => 73 }); port.start(); } update(); }
  $('start').addEventListener('click', start);
  $('previous').addEventListener('click', () => { port.onKey('LEFT'); update(); });
  $('next').addEventListener('click', () => { if (!port.onKey('RIGHT')) text('prompt', 'Source navigation is locked until the photo/SPACE action or higher access.'); update(); });
  $('space').addEventListener('click', () => { port.onKey('SPACE'); update(); });
  $('hint').addEventListener('click', () => { port.requestHint(); update(); });
  $('menu').addEventListener('click', () => { if (port.state.mode === 'menu') port.enterFromMenu(); else port.onKey('ESC'); update(); });
  $('submit').addEventListener('click', () => { const result = port.submitPassword($('password').value); $('password').value = ''; if (result && result.accepted) text('prompt', 'Access granted: ' + result.access); else if (result && result.nextRound) text('prompt', 'Password incorrect · next attempt ' + result.nextRound); update(); });
  window.addEventListener('keydown', event => { if (event.target === $('password')) { if (event.key === 'Enter') { event.preventDefault(); $('submit').click(); } return; } const keys = { ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', ' ': 'SPACE', Escape: 'ESC' }; if (keys[event.key]) { event.preventDefault(); if (!started && keys[event.key] === 'SPACE') return; port.onKey(keys[event.key]); update(); } });
  update();
})();`;
}

function styles() {
  return `:root{color-scheme:dark;--bg:#10141b;--panel:#191f29;--line:#354253;--gold:#e6bc66;--ink:#edf1f4;--muted:#adb9c4}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top,#233040,var(--bg) 65%);color:var(--ink);font:16px/1.55 system-ui,sans-serif}.shell{max-width:1120px;margin:auto;padding:clamp(1rem,4vw,3rem)}header{margin-bottom:1.25rem}.eyebrow{color:var(--gold);font:700 .75rem/1.3 ui-monospace,monospace;letter-spacing:.13em;text-transform:uppercase}h1,h2,h3{line-height:1.2}h1{font-size:clamp(2rem,6vw,3.75rem);margin:.2rem 0}.lede{max-width:72ch;color:var(--muted)}.notice{border:1px solid #776333;background:#282419;padding:1rem;border-radius:.7rem;margin:1rem 0 1.4rem}.controls{display:flex;flex-wrap:wrap;gap:.55rem}.controls button,.password button{background:#252f3b;color:var(--ink);border:1px solid var(--line);border-radius:.5rem;padding:.65rem .85rem;font:inherit;cursor:pointer}.controls button:hover,.password button:hover{border-color:var(--gold)}button:disabled{opacity:.45;cursor:not-allowed}.statusbar{display:flex;gap:1rem;flex-wrap:wrap;background:#0d1117;border:1px solid var(--line);border-radius:.55rem;padding:.65rem .85rem;margin:1rem 0;color:var(--gold);font: .9rem ui-monospace,monospace}.record,.password,.trace{background:rgba(25,31,41,.96);border:1px solid var(--line);border-radius:.8rem;padding:1.1rem;margin:1rem 0}.record-head{display:flex;justify-content:space-between;gap:1rem;align-items:start;border-bottom:1px solid var(--line);margin-bottom:1rem}.record-head h2{margin:.1rem 0 1rem}.record-head>p{color:var(--gold);text-align:right}.columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.columns section{min-width:0}.columns h3{font-size:1rem;color:var(--gold)}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#10151d;border:1px solid #2b3643;border-radius:.5rem;padding:.75rem;min-height:3rem;color:#e5e9ec;font: .9rem/1.55 ui-monospace,monospace}.caption,.small,footer{color:var(--muted);font-size:.88rem}.password label{display:block;margin:.8rem 0 .3rem}.password-row{display:flex;gap:.5rem}.password input{flex:1;min-width:0;background:#0e131a;color:var(--ink);border:1px solid var(--line);border-radius:.45rem;padding:.65rem;font:inherit}.trace summary{cursor:pointer;color:var(--gold);font-weight:700}.trace ol{max-height:34rem;overflow:auto;font: .8rem/1.5 ui-monospace,monospace}.trace li{overflow-wrap:anywhere;margin:.25rem 0}footer{border-top:1px solid var(--line);padding-top:1rem;margin-top:1.5rem}code{overflow-wrap:anywhere}@media(max-width:700px){.columns{grid-template-columns:1fr}.record-head{display:block}.record-head>p{text-align:left}.password-row{flex-direction:column}}`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const content = Buffer.from(createDossierApp());
  const target = new URL(OUT);
  if (process.argv.includes('--check')) {
    const current = readFileSync(target);
    if (!current.equals(content)) { console.error('Dossier app is stale. Run node tools/build_sneakers_grasp_dossier_app.mjs'); process.exitCode = 1; }
    else console.log(`Dossier app current (${content.length} bytes; sha256 ${sha(content)})`);
  } else {
    mkdirSync(new URL('.', target), { recursive: true });
    writeFileSync(target, content);
    console.log(`Wrote ${target.pathname} (${content.length} bytes; sha256 ${sha(content)})`);
  }
}
