import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'acorn';
import { JSDOM } from 'jsdom';
import { ROOT, hash, once } from './common.mjs';
import { createDiceBallCore } from './dice-ball-core.mjs';
import { installDiceBall } from './dice-ball-runtime.mjs';
import { createUtilityI18n, validateUtilityMessages } from './i18n.mjs';
import { DICE_LOCALES, DICE_MESSAGES } from './dice-ball-locales.mjs';

export const DICE_SOURCE = Object.freeze({ file: 'apps/hacker-dice-mystic-8-ball', bytes: 47383, sha256: '8fb4346da59402cf73edc89832d5398b2e21141501e16e05b62f3c8a053fcbc7' });
export const DICE_ALTERNATE = Object.freeze({ file: 'apps/hacker-dice-mystic-8-ball-1', bytes: 26706, sha256: 'eb34fc8636575f906e13ae906c45484711e88bd685b5b04be99b4678045c0658' });
export const DICE_THREE = Object.freeze({
  package: 'three-r128', name: 'three', version: '0.128.0',
  integrity: 'sha512-i0ap/E+OaSfzw7bD1TtYnPo3VEplkl70WX5fZqZnfZsE3k3aSFudqrrC9ldFZfYFkn1zwDmBcdGfiIm/hnbyZA==',
  file: 'node_modules/three-r128/build/three.min.js', bytes: 603445, sha256: '9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2',
  licenseFile: 'node_modules/three-r128/LICENSE', licenseSha256: '7dddf7c5b8fd10ee654db8857d75d104b5557889aa5a91fc4ca545ea7c07062f',
});
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export function readDiceSource(pin = DICE_SOURCE) {
  const bytes = readFileSync(join(ROOT, pin.file));
  if (bytes.length !== pin.bytes || hash(bytes) !== pin.sha256) throw Error('Dice source length/SHA-256 mismatch: ' + pin.file);
  const document = new JSDOM(bytes.toString('utf8')).window.document;
  const scripts = [...document.scripts].filter(node => !node.src);
  if (scripts.length !== 1 || document.querySelectorAll('style').length !== 1) throw Error('Dice complete document structure drift');
  const script = scripts[0].textContent, ast = parse(script, { ecmaVersion: 'latest', sourceType: 'script' });
  const answers = {};
  for (const [binding, mode] of [['standardAnswers', 'standard'], ['hackerAnswers', 'hacker']]) {
    const nodes = ast.body.filter(node => node.type === 'VariableDeclaration').flatMap(node => node.declarations).filter(node => node.id.name === binding);
    if (nodes.length !== 1 || nodes[0].init?.type !== 'ArrayExpression' || nodes[0].init.elements.some(node => node?.type !== 'Literal' || typeof node.value !== 'string')) throw Error('Dice literal answer pool drift');
    answers[mode] = nodes[0].init.elements.map(node => node.value);
  }
  if (answers.standard.length !== 18 || answers.hacker.length !== 9) throw Error('Dice original answer counts drift');
  return { document, script, ast, answers };
}
export function loadDiceDependency(pin = DICE_THREE) {
  const code = readFileSync(join(ROOT, pin.file)), license = readFileSync(join(ROOT, pin.licenseFile));
  const pkg = JSON.parse(readFileSync(join(ROOT, 'node_modules/three-r128/package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8')).packages['node_modules/three-r128'];
  if (code.length !== pin.bytes || hash(code) !== pin.sha256 || hash(license) !== pin.licenseSha256 || pkg.name !== pin.name || pkg.version !== pin.version || pkg.license !== 'MIT' || lock.version !== pin.version || lock.integrity !== pin.integrity) throw Error('Dice pinned dependency/license mismatch; run npm ci, never use a CDN fallback');
  parse(code.toString('utf8'), { ecmaVersion: 'latest', sourceType: 'script' });
  return { code: code.toString('utf8'), license: license.toString('utf8') };
}
function functions(snapshot, replacements) {
  const ranges = [];
  for (const [name, code] of replacements) {
    const found = snapshot.ast.body.filter(node => node.type === 'FunctionDeclaration' && node.id.name === name);
    if (found.length !== 1) throw Error('Dice reviewed function drift: ' + name);
    ranges.push({ start: found[0].start, end: found[0].end, code });
  }
  const init = snapshot.ast.body.filter(node => node.type === 'ExpressionStatement' && snapshot.script.slice(node.start, node.end).includes("window.addEventListener('DOMContentLoaded'"));
  if (init.length !== 1) throw Error('Dice startup binding drift');
  ranges.push({ start: init[0].start, end: init[0].end, code: '' });
  let script = snapshot.script, edge = script.length;
  for (const range of ranges.sort((a, b) => b.start - a.start)) {
    if (range.end > edge) throw Error('Overlapping dice patches');
    script = script.slice(0, range.start) + range.code + script.slice(range.end); edge = range.start;
  }
  return script;
}
export function diceScript(snapshot = readDiceSource()) {
  const original = name => {
    const node = snapshot.ast.body.find(node => node.type === 'FunctionDeclaration' && node.id.name === name);
    if (!node) throw Error('Missing original dice function');
    return snapshot.script.slice(node.start, node.end);
  };
  const patches = new Map();
  for (const [name, args, action] of [
    ['updateOdds', '', 'APP.changeDice()'], ['rollDice', '', 'APP.roll()'], ['resetDiceStats', '', 'APP.resetDiceStats()'],
    ['setBallMode', 'mode', 'APP.setMode(mode)'], ['getAnswerPool', '', 'DICE_CORE.pool()'], ['shakeBall', '', 'APP.shake()'],
    ['addCustomAnswers', '', 'APP.addAnswers()'], ['clearCustomAnswers', '', 'APP.clearAnswers()'],
    ['removeCustomAnswer', 'mode,index', 'DICE_CORE.removeCustom(mode,index); APP.refresh()'],
    ['updateCustomTags', '', 'APP.refresh()'], ['renderHistory', '', 'APP.refresh()'], ['clearHistory', '', 'APP.clearHistory()'],
    ['exportHistory', '', 'APP.exportHistory()'],
  ]) patches.set(name, `function ${name}(${args}){${action}}`);
  for (const name of ['addHistoryEntry', 'onDiceRollComplete', 'init3DEngine']) patches.set(name, '');
  let init3D = once(original('initThreeJS'), 'function initThreeJS()', 'function initThreeJS(context)');
  init3D = once(init3D, '{ canvas: canvas, antialias: true }', '{ canvas: canvas, context: context, antialias: true }');
  patches.set('initThreeJS', init3D);
  let roll3D = once(original('rollDice3D'), 'function rollDice3D(sides)', 'function rollDice3D(sides, result)');
  const resultStart = roll3D.indexOf('            // Determine result');
  if (resultStart < 0) throw Error('Dice completion patch drift');
  roll3D = roll3D.slice(0, resultStart) + '            diceResult = result;\n        }';
  patches.set('rollDice3D', roll3D);
  let animate = once(original('animate'), 'animationId = requestAnimationFrame(animate);', 'animationId = null;\n            if (!APP.animating()) return;\n            animationId = requestAnimationFrame(animate);');
  animate = once(animate, 'renderer.render(scene, camera);', "try { renderer.render(scene, camera); } catch { APP.fallback('feedback.renderReason'); }");
  patches.set('animate', animate);
  let resize = once(original('onWindowResize'), "const canvas = document.getElementById('dice-canvas');", "if (renderKind !== 'webgl' || !renderer) return;\n            const canvas = document.getElementById('dice-canvas');");
  resize = once(resize, 'const width = container.clientWidth;', 'const width = Math.max(1, container.clientWidth);');
  resize = once(resize, 'const height = container.clientHeight;', 'const height = Math.max(1, container.clientHeight);');
  patches.set('onWindowResize', resize);
  let fallback = original('initFallback3D');
  fallback = once(fallback, 'window.rollDice3D = function(sides)', 'rollDice3D = function(sides, result)');
  fallback = once(fallback, 'window.createDice = function(sides)', 'createDice = function(sides)');
  fallback = once(fallback, 'function animateCube() {', 'function animateCube() {\n                    fallbackRollId = null;\n                    if (!APP.animating() || !isRolling3D) return;');
  fallback = fallback.replaceAll('requestAnimationFrame(animateCube);', 'fallbackRollId = requestAnimationFrame(animateCube);');
  const pendingStart = fallback.indexOf('                const result = Math.floor(Math.random() * sides) + 1;');
  const pendingEnd = fallback.indexOf('\n            };', pendingStart);
  if (pendingStart < 0 || pendingEnd < 0) throw Error('CSS completion patch drift');
  fallback = fallback.slice(0, pendingStart) + '                diceResult = result;\n' + fallback.slice(pendingEnd);
  fallback = once(fallback, 'function idleRotate() {', 'function idleRotate() {\n                fallbackIdleId = null;\n                if (!APP.animating()) return;');
  fallback = once(fallback, 'requestAnimationFrame(idleRotate);', 'fallbackIdleId = requestAnimationFrame(idleRotate);');
  fallback = once(fallback, '            idleRotate();', '            resumeCssIdle = idleRotate;\n            idleRotate();');
  patches.set('initFallback3D', fallback);
  let legacy = functions(snapshot, patches);
  legacy = once(legacy, 'let animationId;', 'let animationId = null;');
  legacy = once(legacy, "window.addEventListener('resize', onWindowResize);", '/* Resize is bound once by the reviewed view adapter. */');
  const viewCode = `
let renderKind = 'none', fallbackRollId = null, fallbackIdleId = null, resumeCssIdle = () => {};
function stopMotion() {
  isRolling3D = false; isFalling = false;
  cancelAnimationFrame(fallbackRollId); fallbackRollId = null;
}
function pauseVisuals() {
  stopMotion(); cancelAnimationFrame(animationId); animationId = null;
  cancelAnimationFrame(fallbackIdleId); fallbackIdleId = null;
}
function disposeWebGL() {
  pauseVisuals();
  if (scene) scene.traverse(node => {
    node.geometry?.dispose();
    const materials = node.material ? (Array.isArray(node.material) ? node.material : [node.material]) : [];
    for (const material of materials) material.dispose();
    node.shadow?.map?.dispose();
  });
  renderer?.dispose(); renderer = null; scene = null; diceMesh = null; groundMesh = null;
}
const VIEW = {
  init() {
    const canvas = document.getElementById('dice-canvas');
    let context = null;
    try { context = canvas.getContext('webgl2', { antialias: true }) || canvas.getContext('webgl', { antialias: true }); } catch {}
    if (context) {
      try { renderKind = 'webgl'; initThreeJS(context); }
      catch { disposeWebGL(); renderKind = 'none'; }
    }
    if (renderKind !== 'webgl') this.fallback();
    document.body.dataset.diceEngine = renderKind;
    window.addEventListener('resize', onWindowResize);
  },
  create(sides) { createDice(sides); document.querySelector('.canvas-container').dataset.sides = String(sides); },
  roll(sides, result) { rollDice3D(sides, result); },
  settle(result) { diceResult = result; stopMotion(); },
  stopMotion,
  pause: pauseVisuals,
  resume() {
    if (renderKind === 'webgl' && animationId === null) animate();
    if (renderKind === 'css' && fallbackIdleId === null) resumeCssIdle();
  },
  fallback() {
    if (renderKind !== 'css') { disposeWebGL(); renderKind = 'css'; initFallback3D(); }
    document.body.dataset.diceEngine = 'css';
  },
  dispose() { disposeWebGL(); window.removeEventListener('resize', onWindowResize); }
};
const DICE_CORE = createDiceBallCore({ answers: { standard: standardAnswers, hacker: hackerAnswers } });
let requestedLanguage = null;
try { requestedLanguage = new URL(location.href).searchParams.get('lang'); } catch {}
const I18N = createUtilityI18n({ locales: DICE_LOCALES, messages: DICE_MESSAGES, preferences: [requestedLanguage, ...(navigator.languages ?? [navigator.language])] });
const APP = installDiceBall({ core: DICE_CORE, view: VIEW, pristine: pristineHtml, i18n: I18N });
APP.init();`;
  validateUtilityMessages({ locales: DICE_LOCALES, messages: DICE_MESSAGES });
  const inlineJson = value => JSON.stringify(value).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
  const script = `const pristineHtml = '<!doctype html>\\n' + document.documentElement.outerHTML;\nconst createUtilityI18n = ${createUtilityI18n.toString()};\nconst DICE_LOCALES = ${inlineJson(DICE_LOCALES)};\nconst DICE_MESSAGES = ${inlineJson(DICE_MESSAGES)};\nconst createDiceBallCore = ${createDiceBallCore.toString()};\nconst installDiceBall = ${installDiceBall.toString()};\n${legacy}\n${viewCode}`;
  parse(script, { ecmaVersion: 'latest', sourceType: 'module' });
  if (/<\/script/iu.test(script)) throw Error('Dice unsafe script terminator');
  return script;
}
export function createDiceBuild() {
  const snapshot = readDiceSource(), alternate = readDiceSource(DICE_ALTERNATE), { document } = snapshot;
  const dependency = loadDiceDependency(), script = diceScript(snapshot);
  const handlerIds = new Map([
    ['resetDiceStats()', 'dice-reset'], ['addCustomAnswers()', 'answers-add'], ['clearCustomAnswers()', 'answers-clear'],
    ['clearHistory()', 'history-clear'], ['exportHistory()', 'history-export'],
  ]);
  const allowed = new Set([...handlerIds.keys(), 'updateOdds()', 'rollDice()', "setBallMode('standard')", "setBallMode('hacker')", 'shakeBall()', 'window._threeFailed = true;']);
  for (const node of document.querySelectorAll('*')) for (const attr of [...node.attributes]) if (/^on/iu.test(attr.name)) {
    if (!allowed.has(attr.value)) throw Error('Unreviewed dice handler: ' + attr.value);
    if (handlerIds.has(attr.value)) node.id = handlerIds.get(attr.value);
    node.removeAttribute(attr.name);
  }
  for (const node of document.querySelectorAll('script')) node.remove();
  if (document.querySelector('link,iframe,form,object,embed,base,[src]')) throw Error('Unexpected active dice resource');
  const styles = document.querySelector('style').textContent;
  if (/@import|url\(\s*["']?(?:https?:|\/\/)|<\/style/iu.test(styles)) throw Error('Unexpected dice stylesheet resource');
  document.querySelector('title').textContent = 'Dice & 8-Ball — local reviewed snapshot';
  document.querySelector('.canvas-overlay').textContent = 'Decorative animation · text result is authoritative';
  const options = document.querySelector('#dice-type').options;
  options[3].textContent = 'D10 (cylinder visual proxy)'; options[6].textContent = 'D100 (sphere visual proxy)';
  document.getElementById('dice-type').setAttribute('aria-label', 'Choose die faces');
  const ball = document.getElementById('ball'); ball.setAttribute('role', 'button'); ball.tabIndex = 0; ball.setAttribute('aria-label', 'Shake the entertainment oracle');
  const input = document.getElementById('custom-input'); input.maxLength = 4096; input.setAttribute('aria-label', 'Custom answers for current mode');
  document.querySelector('.input-hint').textContent = 'Comma-separated, memory-only answers. Up to 32 unique answers per mode, 160 characters each / 4,096 total input. Invalid additions are atomic.';
  document.querySelector('#dice-result-text').setAttribute('aria-live', 'polite');
  document.querySelectorAll('.stat-label')[2].textContent = 'Average (all dice since reset)';
  document.querySelectorAll('.stat-label')[3].textContent = 'Selected die theoretical EV';
  const banner = document.createElement('aside'); banner.className = 'dice-review'; banner.setAttribute('role', 'note');
  banner.innerHTML = `<strong>Local restored snapshot — not a public release.</strong><p>Entertainment only. Math.random toy selection is independent of the decorative mesh: no verified physics, face orientation, gambling fairness, prediction or cryptographic security. D10/D100 are visual proxies; CSS uses a decorative cube for every die. Retains the supplied 18 standard answers and 9 group-name answers, not a live service or endorsement.</p><p>History (last 100 entries), statistics and custom answers are session memory only. Reset cancels a pending die; mode/custom edits cancel a pending oracle; Clear History/Stop/backgrounding cancel both. CSV is an explicit plaintext export with escaped formula starts. HTML self-download excludes your session. No import, persistent storage, telemetry or network.</p><p>Original application provenance/redistribution rights, independent security and native/device acceptance remain open. Three.js 0.128.0 is separately pinned and MIT-licensed; that does not license the whole app.</p><div class="dice-toolbar"><button id="dice-stop" type="button">Stop animations / pending results</button><button id="dice-self" type="button">Download offline app (no session)</button><button id="dice-css" type="button">Use CSS fallback</button></div><p id="dice-feedback" role="status" aria-live="polite"></p><details><summary>Three.js MIT notice</summary><pre>${escape(dependency.license)}</pre></details>`;
  document.body.prepend(banner);
  document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr';
  const mark = (node, key) => {
    if (!node || !Object.hasOwn(DICE_MESSAGES.en, key)) throw Error('Dice translated binding drift: ' + key);
    node.dataset.i18n = key; node.textContent = DICE_MESSAGES.en[key];
  };
  const bindings = [
    ['header h1', 'app.title'], ['header .subtitle', 'app.subtitle'], ['#roll-btn', 'action.roll'], ['#dice-reset', 'action.reset'],
    ['.canvas-overlay', 'die.overlay'], ['#canvas-loading', 'die.loading'], ['#mode-standard', 'mode.standard'], ['#mode-hacker', 'mode.hacker'],
    ['.panel h3', 'custom.title'], ['.input-hint', 'custom.hint'], ['#answers-add', 'action.add'], ['#answers-clear', 'action.clearAnswers'],
    ['#history-clear', 'action.clearHistory'], ['#history-export', 'action.csv'], ['#dice-stop', 'action.stop'], ['#dice-self', 'action.self'], ['#dice-css', 'action.css'],
    ['.dice-review strong', 'review.title'], ['.dice-review summary', 'review.notice'],
  ];
  for (const [selector, key] of bindings) {
    const nodes = document.querySelectorAll(selector); if (nodes.length !== 1) throw Error('Dice translated selector drift: ' + selector);
    mark(nodes[0], key);
  }
  ['panel.dice', 'panel.ball', 'panel.history'].forEach((key, i) => mark(document.querySelectorAll('.panel h2')[i], key));
  ['stat.total', 'stat.odds', 'stat.average', 'stat.expected'].forEach((key, i) => mark(document.querySelectorAll('.stat-label')[i], key));
  ['review.toy', 'review.memory', 'review.rights'].forEach((key, i) => mark(banner.querySelectorAll(':scope > p')[i], key));
  for (const option of options) mark(option, 'die.' + option.value);
  const ballHint = ball.nextElementSibling;
  if (ballHint?.textContent.trim() !== 'Click the 8-Ball to consult the oracle.') throw Error('Dice original oracle hint drift');
  mark(ballHint, 'ball.hint');
  for (const [node, attribute, key] of [[document.getElementById('dice-type'), 'aria-label', 'die.label'], [ball, 'aria-label', 'ball.label'], [input, 'aria-label', 'custom.label'], [input, 'placeholder', 'custom.placeholder']]) {
    node.setAttribute('data-i18n-' + attribute, key); node.setAttribute(attribute, DICE_MESSAGES.en[key]);
  }
  input.dir = 'auto';
  const languageRow = document.createElement('div'); languageRow.className = 'dice-language';
  const label = document.createElement('label'); label.htmlFor = 'dice-language'; mark(label, 'locale.label');
  const languageSelect = document.createElement('select'); languageSelect.id = 'dice-language';
  for (const locale of DICE_LOCALES) { const option = document.createElement('option'); option.value = locale.id; option.lang = locale.id; option.textContent = locale.label; languageSelect.append(option); }
  languageRow.append(label, languageSelect);
  const coverage = document.createElement('p'); mark(coverage, 'locale.scope'); banner.prepend(languageRow); banner.append(coverage);
  document.querySelector('style').textContent += '\nhtml,body{max-width:100%;overflow-wrap:anywhere}.container,.panel,.flex-group{min-width:0}.dice-review{max-width:1200px;width:100%;padding:12px;border:1px solid #58a6ff;border-radius:8px;margin:0 0 16px;background:#102331;font:13px/1.5 system-ui,sans-serif}.dice-review p{margin:8px 0}.dice-review pre{white-space:pre-wrap;overflow-wrap:anywhere}.dice-toolbar{display:flex;flex-wrap:wrap;gap:8px}.dice-toolbar button{font-size:13px;white-space:normal;max-width:100%}.tag{max-width:100%;overflow-wrap:anywhere}.tag .remove-tag{padding:0 8px;flex-shrink:0}.ball-answer{overflow-wrap:anywhere;white-space:normal}.ball-window{max-height:100%;overflow:auto;overflow-wrap:anywhere}.history-table td{min-width:0;overflow-wrap:anywhere}:focus-visible{outline:2px solid #79c0ff;outline-offset:3px}.canvas-overlay{max-width:100%;font-size:11px}.dice-review [data-error="true"]{color:#ffb2aa}.dice-language{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px}.dice-language label{font-weight:600}#dice-language{max-width:100%;width:230px;min-width:0;font-size:14px}.tag bdi{min-width:0;overflow-wrap:anywhere}#dice-type{max-width:100%;min-width:0}';
  const codeHash = code => createHash('sha256').update(code).digest('base64');
  const policy = `default-src 'none'; script-src 'sha256-${codeHash(dependency.code)}' 'sha256-${codeHash(script)}'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; font-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; media-src 'none'; base-uri 'none'; form-action 'none'`;
  if (/<\/script/iu.test(dependency.code)) throw Error('Unsafe dependency terminator');
  const meta = document.createElement('meta'); meta.httpEquiv = 'Content-Security-Policy'; meta.content = policy;
  document.head.insertBefore(meta, document.head.querySelector('meta[charset]').nextSibling);
  const library = document.createElement('script'); library.textContent = dependency.code; document.body.append(library);
  const app = document.createElement('script'); app.type = 'module'; app.textContent = script; document.body.append(app);
  const html = '<!doctype html>\n' + document.documentElement.outerHTML + '\n';
  const provenance = {
    schema: 'utility-local/1', utility: 'dice-ball', sources: [DICE_SOURCE, DICE_ALTERNATE],
    selection: 'Complete 47,383-byte 3D/CSS edition selected; separate 26,706-byte canvas/collapsible-panel edition remains unchanged and is not silently counted as another restoration.',
    originalAnswerPoolsEqual: JSON.stringify(snapshot.answers) === JSON.stringify(alternate.answers),
    dependency: DICE_THREE,
    localization: { ...validateUtilityMessages({ locales: DICE_LOCALES, messages: DICE_MESSAGES }), scope: 'Dice/8-Ball UI only, not other utilities, imported/user answers, license text, UTC timestamps or stable CSV schema. Session-only selection; optional lang URL preference then browser language, with English fallback. Authored translations, not independent linguistic review.' },
    authoredInputs: Object.fromEntries(['dice-ball.mjs', 'dice-ball-core.mjs', 'dice-ball-runtime.mjs', 'i18n.mjs', 'dice-ball-locales.mjs'].map(name => [name, hash(readFileSync(join(ROOT, 'tools/utility-restoration', name)))])),
    outputs: { 'index.html': { bytes: Buffer.byteLength(html), sha256: hash(html) } },
    acceptance: { localReviewOnly: true, publicCatalogAdded: false, redistributionRightsVerified: false, independentSecurityAudit: false, nativeAcceptance: false, wageringOrCryptographicRandomness: false },
  };
  return new Map([['index.html', html], ['provenance.json', JSON.stringify(provenance, null, 2) + '\n']]);
}
