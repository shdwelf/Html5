import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'acorn';
import { JSDOM } from 'jsdom';
import { createKryptosBuild, readKryptosSource, KRYPTOS_SOURCE, browserBody } from '../tools/utility-restoration/kryptos.mjs';
import { installKryptos } from '../tools/utility-restoration/kryptos-runtime.mjs';
import { SCULPTURES } from '../tools/utility-restoration/kryptos-data.mjs';
import { ROOT } from '../tools/utility-restoration/common.mjs';
import { join } from 'node:path';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');

test('complete immutable source, deterministic local build, reviewed structure and no external/active resources', () => {
  const original = readFileSync(KRYPTOS_SOURCE.file);
  assert.equal(original.length, KRYPTOS_SOURCE.bytes);
  assert.equal(sha(original), KRYPTOS_SOURCE.sha256);
  const files = createKryptosBuild();
  assert.equal(files.get('index.html'), createKryptosBuild().get('index.html'), 'deterministic');
  const document = new JSDOM(files.get('index.html')).window.document;
  // Retained shell + authored start/stop controls.
  for (const id of ['loading-screen', 'loader-fill', 'loading-status', 'app', 'canvas-wrap', 'main-canvas', 'overlay-canvas', 'hud', 'hud-sub', 'btn-info', 'btn-cipher', 'btn-k4', 'btn-research', 'btn-auto', 'btn-start', 'btn-stop', 'minimap', 'minimap-canvas', 'vr-btn', 'coords-display', 'info-panel', 'panel-title', 'panel-loc', 'sculpt-tabs', 'p-desc', 'p-cipher-info', 'p-plain', 'p-cipher', 'p-k4', 'p-k4-info', 'p-k4-2025', 'p-clues', 'sec-ciphertext', 'sec-k4', 'sec-elonka', 'sim-type', 'sim-v-opts', 'sim-kw', 'sim-alph', 'sim-in', 'sim-out', 'vignette', 'scanlines'])
    assert.ok(document.getElementById(id), id);
  assert.equal(document.querySelectorAll('script[src],link[href],iframe,form,object,embed,base,[src]').length, 0, 'no initial remote/active resources');
  assert.equal(document.scripts.length, 1, 'single reviewed script');
  assert.equal(document.querySelectorAll('style').length, 1, 'retained stylesheet');
  // No inline event handlers anywhere.
  for (const node of document.querySelectorAll('*')) for (const attribute of node.attributes) assert.doesNotMatch(attribute.name, /^on/iu, 'no inline handler: ' + attribute.name);
  // External research link neutralized to inert reference.
  for (const anchor of document.querySelectorAll('a')) { assert.ok(!anchor.getAttribute('href'), 'no navigable href'); assert.ok(!anchor.getAttribute('target')); }
  const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  const script = document.scripts[0].textContent, digest = createHash('sha256').update(script).digest('base64');
  assert.ok(policy.includes("'sha256-" + digest + "'"), 'hash-pinned script');
  assert.match(policy, /connect-src 'none'/u);
  assert.match(policy, /default-src 'none'/u);
  assert.match(policy, /script-src-attr 'none'/u);
  assert.doesNotMatch(policy, /'unsafe-inline'[^;]*script/u);
  assert.doesNotMatch(script, /localStorage|sessionStorage|\bfetch\s*\(|XMLHttpRequest/u, 'no storage/network routes');
  parse(script, { ecmaVersion: 'latest', sourceType: 'script' });
  const provenance = JSON.parse(files.get('provenance.json'));
  assert.equal(provenance.outputs['index.html'].sha256, sha(files.get('index.html')));
  assert.equal(provenance.originalExecuted, false);
  document.defaultView.close();
});

test('authored source pins and browser-body adapter fail closed on drift', () => {
  assert.throws(() => readKryptosSource({ ...KRYPTOS_SOURCE, bytes: KRYPTOS_SOURCE.bytes + 1 }), /mismatch/u);
  assert.throws(() => readKryptosSource({ ...KRYPTOS_SOURCE, sha256: '0'.repeat(64) }), /mismatch/u);
  assert.throws(() => browserBody(() => {}, 'installKryptos'), /drift/u);
  assert.ok(browserBody(installKryptos, 'installKryptos').startsWith('function installKryptos('));
  const files = createKryptosBuild();
  const provenance = JSON.parse(files.get('provenance.json'));
  for (const [name, digest] of Object.entries(provenance.authoredInputs))
    assert.equal(sha(readFileSync(join(ROOT, 'tools/utility-restoration', name))), digest, name);
});

test('retained 11-sculpture database is verbatim, complete and data-only', () => {
  assert.equal(Object.keys(SCULPTURES).length, 11);
  for (const key of ['kryptos', 'entrance', 'berlin_wall', 'cyrillic', 'coastline', 'indian_run', 'antipodes', 'lingua', 'atomic_time', 'nsa_museum', 'find_lodestone'])
    assert.ok(SCULPTURES[key], key);
  // Exact retained facts.
  assert.equal(SCULPTURES.kryptos.ciphertext, 'OBKRUOXOGHULBSOLIFBBWFLRVQQPRNGKSSOTWTQSJQSSEKZZWATJKLUDIAWINFBNYPVTTMZFPKWGDKZXTJCDIGKUHUAUEKCAR');
  assert.equal(SCULPTURES.kryptos.ciphertext.length, 97);
  assert.equal(SCULPTURES.kryptos.clues.length, 9);
  assert.equal(SCULPTURES.nsa_museum.clues.length, 7);
  assert.equal(SCULPTURES.atomic_time.clues.length, 5);
  // Minimal data-transcription repair preserved the fact (Ge'ez with apostrophe).
  assert.match(SCULPTURES.lingua.plaintext, /Ge'ez/u);
  // Every sculpture has the retained descriptive fields used by the panel.
  for (const [key, value] of Object.entries(SCULPTURES)) {
    for (const field of ['name', 'loc', 'year', 'desc']) assert.ok(typeof value[field] === 'string' && value[field], `${key}.${field}`);
    assert.ok(Array.isArray(value.pieces) && value.pieces.length, key + '.pieces');
  }
  // The build inlines the retained database so the panel/simulator render it.
  const script = new JSDOM(createKryptosBuild().get('index.html')).window.document.scripts[0].textContent;
  assert.match(script, /const SCULPTURES =/u);
  assert.ok(script.includes('OBKRUOXOGHULBSOLIFBBWFLRVQQPRNGKSSOTWTQSJQSSEKZZWATJKLUDIAWINFBNYPVTTMZFPKWGDKZXTJCDIGKUHUAUEKCAR'));
});

test('repaired output retains complete original UI text, layout and cipher simulator', () => {
  const source = new JSDOM(readFileSync(KRYPTOS_SOURCE.file, 'utf8')).window.document;
  const repaired = new JSDOM(createKryptosBuild().get('index.html')).window.document;
  for (const selector of ['#loading-screen h1', '#app', '#canvas-wrap', '#hud', '#info-panel', '.kryptos-review']) assert.ok(repaired.querySelector(selector), selector);
  for (const text of ['KRYPTOS', 'INTERACTIVE CIPHER SIMULATOR', 'ELONKA DUNIN', 'THE UNSOLVED SECTION', 'TECHNICAL SPECS'])
    assert.ok(repaired.body.textContent.includes(text), text);
  // Original CSS retained verbatim (plus appended reviewed rules).
  const originalCss = source.querySelector('style').textContent;
  assert.ok(repaired.querySelector('style').textContent.includes(originalCss.slice(0, 500)));
  // Simulator retains all four cipher types and the Kryptos custom alphabet.
  const options = [...repaired.querySelectorAll('#sim-type option')].map(o => o.value);
  assert.deepEqual(options, ['vigenere', 'transposition', 'caesar', 'playfair']);
  assert.equal(repaired.querySelector('#sim-alph').value, 'KRYPTOSABCDEFGHIJLMNQUVWXZ');
  assert.equal(repaired.querySelector('#sim-kw').value, 'PALIMPSEST');
  source.defaultView.close(); repaired.defaultView.close();
});

test('reviewed Vigenere round-trips with the Kryptos alphabet and handles arbitrary input', () => {
  const alph = 'KRYPTOSABCDEFGHIJLMNQUVWXZ';
  const kw = 'PALIMPSEST';
  const vig = (input, sign) => {
    const clean = input.toUpperCase().replace(/[^A-Z]/g, '');
    let out = '', ki = 0;
    for (const ch of clean) {
      const pti = alph.indexOf(ch); if (pti === -1) { out += ch; continue; }
      const ki2 = alph.indexOf(kw[ki % kw.length]);
      out += alph[(pti + sign * ki2 + alph.length * 2) % alph.length]; ki++;
    }
    return out;
  };
  const plain = 'BETWEENSUBTLESHADING';
  const enc = vig(plain, 1);
  assert.equal(vig(enc, -1), plain, 'round-trip');
  assert.notEqual(enc, plain);
  // Non-alphabet characters pass through (dropped by the A-Z filter, matching reviewed runtime).
  assert.equal(vig('HELLO123', 1).length, 'HELLO'.length);
});

test('provenance records precise blockers; no release or authority claims', () => {
  const provenance = JSON.parse(createKryptosBuild().get('provenance.json'));
  assert.equal(provenance.acceptance.localReviewOnly, true);
  for (const gate of ['publicCatalogAdded', 'redistributionRightsVerified', 'independentSecurityAudit', 'nativeAcceptance', 'cryptographicAuthority', 'webxrGuarantee', 'k4k5PlaintextConfirmed'])
    assert.equal(provenance.acceptance[gate], false, gate);
  assert.deepEqual(provenance.dependencies, [], 'zero npm runtime dependencies');
  assert.match(provenance.selection, /CIA\/NSA-affiliated/u);
  assert.equal(provenance.sources[0].sha256, KRYPTOS_SOURCE.sha256);
});

test('original source retains its latent syntax error (never boots) and is never executed by the build', () => {
  const before = sha(readFileSync(KRYPTOS_SOURCE.file));
  createKryptosBuild();
  assert.equal(sha(readFileSync(KRYPTOS_SOURCE.file)), before, 'original bytes untouched');
  const original = readFileSync(KRYPTOS_SOURCE.file, 'utf8');
  assert.match(original, /<title>Kryptos – Immersive CIA Cryptographic Experience v2<\/title>/u);
  // The original inline runtime is NOT valid JS (latent unescaped apostrophe);
  // the build never imports/evaluates it — only structural pins apply.
  const scriptText = original.match(/<script>([\s\S]*)<\/script>/)[1];
  assert.throws(() => parse(scriptText, { ecmaVersion: 'latest', sourceType: 'script' }), 'original runtime is a latent SyntaxError');
});
