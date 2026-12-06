/** Inert source inspection only. No imported module, generated HTML, project,
 * remote resource or original function is executed by this reviewer.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { parse } from 'acorn';
import { JSDOM } from 'jsdom';
import { ROOT, hash } from './common.mjs';

export const ACME_SOURCE = Object.freeze({ file: 'apps/acme_suite_quine.html', bytes: 498003, sha256: 'ff4de047984c96ae42c71bf37f660b8086d19bf004f52a77f20cb1ade62342b0' });
// Half-open UTF-16 code-unit offsets in the parsed inline script, not byte offsets.
const REGIONS = Object.freeze([
  ['preload-polyfill', 0, 710, 710, '6bdaa92146b5af1dce1a29568421bc11af04b02089860950a3062d05c1c23cd7'],
  ['react-dom-scheduler-lead', 710, 193568, 192858, '2cb34e6bb46fbe90239aa67f4d16b5b0d36d9744c61c7c124a6917f198b659ca'],
  ['registry', 193568, 212431, 18863, 'fbc56cadabda67876a042d854bf917bc53c7f9945bd78c5797bc5b477dd026ac'],
  ['lucide-lead', 212431, 228284, 15853, 'b1f8f72837a305fc41cb3d184d8ef455f423515c65a9738ccadb1f9848ed6508'],
  ['authored-routes', 228284, 357142, 128879, '3524eb32b8efd9012bf8c7f5e0859647e30573a2db491f8e0fa0c1cff6cc70c7'],
  ['startup', 357142, 357241, 99, '62351de6913898694eea16ab75d1082388700433293dd61c2b981e4798a996f2'],
]);

// Authored dispositions of every advertised registry row, not runtime approval.
// First 17 are routed components; last six are manual-only rows in the original.
export const ACME_TOOL_REVIEW = Object.freeze([
  ['phoon', 'PhoonApp', '$b', 'approximate-local', 'Date-to-phase approximation and fixed ASCII/CSS silhouettes, not a high-fidelity canvas or independently validated ephemeris.', 'Validate civil dates/timezone, pin astronomy reference controls, label accuracy and bound rendering.'],
  ['globe', 'GlobeApp', 'Wb', 'illustrative-local', 'Fixed ASCII continents and manually shifted lighting/clip path; no actual current solar-position calculation or orthographic projection.', 'Retain the illustration honestly or implement independently checked solar geometry; never label its slider real-time ephemeris.'],
  ['e', 'EMACSApp', 'Fb', 'local-needs-repair', 'Three textarea buffers auto-read/write localStorage. Displayed Emacs bindings/search are not implemented; buffer misses can retain the previous buffer.', 'Use bounded memory-first buffers, explicit plaintext file import/export and tested advertised bindings. Catch clipboard failures and cancel old status timers.'],
  ['bigcal', 'BigCalApp', 'Ib', 'local-needs-repair', 'Month navigation/notes and copied ASCII table exist. Notes are memory-only; the claimed 78-column layout and Unicode width are not independently verified.', 'Validate Gregorian dates, leap years and row/column widths against independent fixtures; bound notes and implement real saved/reopened text output.'],
  ['closest_fractions', 'ClosestFractionsApp', 'Pb', 'local-needs-repair', 'Twenty-step floating-point continued-fraction convergents, not every closest fraction under an arbitrary maximum denominator; permissive parseFloat and unsafe/infinite intermediates.', 'Strict bounded decimal/rational input, exact integer arithmetic, semiconvergents/best-bound checks and honest errors instead of unconditional converged-success text.'],
  ['factor', 'FactorApp', 'ep', 'local-needs-repair', 'parseInt accepts prefixes; trial division runs on the main thread inside a React transition. 1 is incorrectly labelled composite and its factor tile prime.', 'Strict integer bounds, independent factor/primality controls, bounded worker/cancel/deadline and correct 0/1/error semantics.'],
  ['texttohtml', 'TextToHtmlApp', 'tp', 'local-needs-repair', 'Text becomes HTML without escaping payload markup. DeCSS is regex-only style removal. The displayed pre is inert, but copied output is unsafe to execute.', 'Escape text, define supported document formatting and structural inert CSS stripping, preserve other source as text and never claim DeCSS sanitizes scripts.'],
  ['text_manipulators', 'TextManipulatorsApp', 'lp', 'local-needs-repair', 'Line/paragraph reversal and toy shuffle exist. brev reverses UTF-16 units, not binary bytes. hgrep first uses literal matching then an unescaped user RegExp; output/copy shuffle may differ.', 'Exact byte-file reversal, explicit Unicode semantics, stored-on-action shuffle, bounded literal highlight or isolated bounded regex and independent UTF-8/binary/refusal controls.'],
  ['country', 'CountryLyricsApp', 'ap', 'local-needs-repair', 'Finite supplied English line pools form verses/chorus. This is text generation, not sung audio or a faithful upstream grammar; attribution and source rights are not established.', 'Preserve original line pools, bound verse/output counts, generate on explicit action, export inert text and label unverified fidelity.'],
  ['c_otto_c', 'PalindromicCApp', 'np', 'local-needs-repair', 'An exact-code-unit palindrome checker only, with CR removal. The supplied 112-unit sample first mismatches at offset 3; there is no C compiler or execution.', 'Retain sample provenance and truthful mismatch reporting, define Unicode/CR policy, bound work and never label the sample a proven executable palindrome.'],
  ['saytime', 'SayTimeApp', 'sp', 'environment-gated', 'One-second displayed clock and user-click Web Speech synthesis. No actual SPARC audio, configurable speaking interval or guaranteed local/offline voice.', 'Bound/clean timers and speech on route/background/stop; require an available local voice or a clearly unsupported audio state, no cloud voice fallback.'],
  ['x11_doodles', 'X11DoodlesApp', 'ip', 'illustrative-local', 'Canvas moving ants/rectangles/circles with requestAnimationFrame and unmount cleanup; not literal upstream X11/framebuffer/colony/spline ports.', 'Keep honest browser-demo labels; visible stop/reduced-motion/background cleanup, bounded geometry and real painted-canvas controls.'],
  ['timedate', 'TimeDateApp', 'cp', 'fabricated-suboperation', 'countdown decrements interval ticks; date_offset mixes date-only UTC parsing and local mutation. date_parse adds input.length modulo 14 days to now, not date parsing.', 'Real monotonic elapsed countdown, timezone-stable date arithmetic and strict supported date grammar/refusal; no invented natural-language parse.'],
  ['securepage', 'SecurePageApp', 'rp', 'unsafe-security-claim', 'No cipher/KDF/authentication. HTML and password are embedded as Base64; preview inserts user HTML via dangerouslySetInnerHTML. Non-Latin passwords also break btoa.', 'Block the claimed secure operation. A separately reviewed bounded authenticated format, real KDF/CSPRNG, Unicode handling and inert plaintext display are prerequisites; never market Base64 as encryption.'],
  ['postscript_hacks', 'PostScriptHacksApp', 'up', 'unsafe-markup-suboperation', 'Unescaped fields interpolate into SVG and dangerouslySetInnerHTML. Output is SVG, not PostScript; fake_ids is advertised but absent, while cd_cover is present.', 'Build a fixed allowlisted SVG tree with text nodes/escaped export, label actual format and missing tools, bound dimensions/fields and distinguish novelty art from certified hazard labels or credentials.'],
  ['http_servers', 'HttpSimulatorsApp', 'op', 'fabricated-network-suboperation', 'A thttpd-like text template and interval/Math.random-generated 200 OK, bytes and latency statistics. No HTTP request/server/DNS/TCP benchmark occurs.', 'Validate configuration as local text only and separately verify thttpd/mini_httpd syntax. Refuse a real benchmark/server in the offline app; never fabricate live success.'],
  ['quine', 'QuineApp', 'dp', 'local-needs-repair', 'Shows literal C/JS/Python/HTML samples; no compiler executes them. Self-download serializes current DOM and immediately revokes the URL, retaining startup beacon/fonts and mutable view.', 'Keep samples inert/unverified, export a pristine session-free offline document with full notices, completed-download/readback/reopen tests and owned URL cleanup.'],
  ['ablog', null, null, 'manual-only', 'Registry text/manual only; no weblog generator route.', 'Keep explicitly unimplemented until a bounded real local generator and independent saved-output tests exist.'],
  ['bigint', null, null, 'manual-only', 'Registry text/manual only; no arithmetic/RSA library route.', 'Do not imply a BigInt API, RSA implementation or security approval; review an actual source separately.'],
  ['hgrep', null, null, 'manual-only', 'Standalone registry row has no route; a different in-panel text-manipulator tab attempts highlighting.', 'Do not count the manual row as another implementation. Reconcile the subtool without duplicate app identities.'],
  ['leakfinder', null, null, 'manual-only', 'Registry text/manual only; no malloc/free instrumentation or native C execution.', 'Keep native tooling/environment/source-rights gate explicit, not a fake leak detector.'],
  ['mudecode', null, null, 'manual-only', 'Registry text/manual only; no MIME/UU/Base64 attachment decoder route.', 'Require strict bounded byte parsers and independent malformed/round-trip fixtures before claiming decoding.'],
  ['thumbnail_index', null, null, 'manual-only', 'Registry text/manual only; no local image/gallery generation route.', 'Require explicit local file selection, bounded safe images, inert labels and real exported/reopened gallery tests.'],
].map(([id, component, binding, disposition, finding, next]) => Object.freeze({ id, component, binding, disposition, finding, next })));

function walk(node, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) for (const child of value) walk(child, visit);
    else if (value && typeof value === 'object') walk(value, visit);
  }
}

/** An allowlisted data reader, deliberately not eval/Function/VM/module import.
 * Useful for extracting the pinned registry without invoking any source getter,
 * call, spread, computed property, interpolation or prototype setter.
 */
export function readInertAcmeValue(node, depth = 0) {
  if (!node || depth > 24) throw Error('ACME registry data depth/type refused');
  if (node.type === 'Literal' && (node.value === null || ['string', 'boolean'].includes(typeof node.value) || (typeof node.value === 'number' && Number.isFinite(node.value)))) return node.value;
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis.map(q => q.value.cooked ?? q.value.raw).join('');
  if (node.type === 'ArrayExpression') return node.elements.map(n => readInertAcmeValue(n, depth + 1));
  if (node.type === 'ObjectExpression') {
    const value = Object.create(null);
    for (const property of node.properties) {
      const key = property.key?.type === 'Identifier' ? property.key.name : property.key?.value;
      if (property.type !== 'Property' || property.computed || property.method || property.kind !== 'init' || typeof key !== 'string' || ['__proto__', 'prototype', 'constructor'].includes(key) || Object.hasOwn(value, key)) throw Error('ACME registry property refused');
      value[key] = readInertAcmeValue(property.value, depth + 1);
    }
    return value;
  }
  throw Error('ACME registry executable/unsupported expression refused: ' + node.type);
}

export function verifyAcmeSource(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length !== ACME_SOURCE.bytes || hash(bytes) !== ACME_SOURCE.sha256) throw Error('ACME immutable source length/SHA-256 mismatch');
}

export function inspectAcmeReview() {
  const bytes = readFileSync(resolve(ROOT, ACME_SOURCE.file)); verifyAcmeSource(bytes);
  const dom = new JSDOM(bytes.toString('utf8')); // Default inert parser: no runScripts/resources.
  try {
    const document = dom.window.document, modules = [...document.scripts].filter(n => n.type === 'module' && !n.src);
    if (modules.length !== 1 || document.scripts.length !== 2) throw Error('ACME script layout drift');
    const code = modules[0].textContent, ast = parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
    if (ast.body.length !== 107 || code.length !== 357241 || Buffer.byteLength(code) !== 357262) throw Error('ACME complete inline-module identity drift');
    const regions = REGIONS.map(([id, start, end, length, sha256]) => {
      const source = code.slice(start, end);
      if (Buffer.byteLength(source) !== length || hash(source) !== sha256) throw Error('ACME source region mismatch: ' + id);
      return { id, start, end, bytes: length, sha256 };
    });
    const declarations = ast.body.filter(n => n.type === 'VariableDeclaration').flatMap(n => n.declarations), bindings = new Map(declarations.map(n => [n.id.name, n.init]));
    const registry = readInertAcmeValue(bindings.get('We'));
    if (!Array.isArray(registry) || registry.length !== ACME_TOOL_REVIEW.length || registry.some((row, i) => row.id !== ACME_TOOL_REVIEW[i].id || (row.interactiveComponent ?? null) !== ACME_TOOL_REVIEW[i].component)) throw Error('ACME registry/review coverage drift');
    const dispatches = [];
    walk(bindings.get('fp'), node => {
      if (node.type === 'SwitchStatement' && node.discriminant.type === 'MemberExpression' && node.discriminant.property.name === 'interactiveComponent') for (const branch of node.cases) {
        if (!branch.test) continue;
        const call = branch.consequent.find(n => n.type === 'ReturnStatement')?.argument;
        if (call?.type !== 'CallExpression' || call.arguments[0]?.type !== 'Identifier') throw Error('ACME routed component shape drift');
        dispatches.push([branch.test.value, call.arguments[0].name]);
      }
    });
    const expectedDispatches = ACME_TOOL_REVIEW.filter(r => r.component).map(r => [r.component, r.binding]);
    if (JSON.stringify(dispatches) !== JSON.stringify(expectedDispatches)) throw Error('ACME full route dispatch drift');
    const effects = [];
    const chain = n => n?.type === 'Identifier' ? n.name : n?.type === 'MemberExpression' && !n.computed ? [chain(n.object), n.property.name].filter(Boolean).join('.') : null;
    const sensitive = /^(?:localStorage\.|sessionStorage\.|navigator\.clipboard\.|window\.speechSynthesis\.|URL\.|window\.setInterval$|setInterval$|setTimeout$|requestAnimationFrame$|cancelAnimationFrame$|btoa$|RegExp$|fetch$)/u;
    for (const [binding, init] of bindings) if (init?.start >= 228284) {
      const calls = [], markup = [];
      walk(init, n => {
        if (['CallExpression', 'NewExpression'].includes(n.type)) { const name = chain(n.callee); if (name && sensitive.test(name)) calls.push(name); }
        if (n.type === 'Property' && (n.key.name ?? n.key.value) === 'dangerouslySetInnerHTML') markup.push(n.start);
      });
      if (calls.length || markup.length) effects.push({ binding, calls, dangerousMarkupSinks: markup.length });
    }
    const external = [...document.querySelectorAll('script[src],link[href]')].map(n => ({ tag: n.localName, rel: n.getAttribute('rel'), url: n.src || n.href }));
    const styles = [...document.querySelectorAll('style')].map(n => ({ bytes: Buffer.byteLength(n.textContent), sha256: hash(n.textContent) }));
    const sample = readInertAcmeValue(bindings.get('np').body.body[0].declarations[0].init).replaceAll('\r', '');
    let mismatchIndex = -1;
    for (let i = 0; i < Math.floor(sample.length / 2); i++) if (sample[i] !== sample[sample.length - 1 - i]) { mismatchIndex = i; break; }
    return {
      schema: 'acme-inert-review/1', source: ACME_SOURCE,
      method: 'Pinned bytes + non-executing DOM parser + Acorn AST + allowlisted literal-only registry extraction + authored route-by-route findings. No source function, bundle, generated page or external resource executes.',
      inlineModule: { bytes: Buffer.byteLength(code), codeUnits: code.length, sha256: hash(code), statements: ast.body.length, regions },
      styles, external, authoredEffects: effects,
      coverage: { advertisedRows: registry.length, interactiveRoutes: dispatches.length, manualOnlyRows: registry.length - dispatches.length, authoredRegistryAndRoutesReviewed: true, fullDependencySemanticAudit: false },
      dependencyLeads: [
        { name: 'React / React DOM / Scheduler', embeddedVersionLabel: '19.2.6 (React/DOM literal labels)', sourceRegion: 'react-dom-scheduler-lead', upstreamByteEqualityVerified: false, completeNoticesVerified: false },
        { name: 'Lucide-style React/SVG icon factory and literal paths', embeddedVersionLabel: null, sourceRegion: 'lucide-lead', upstreamByteEqualityVerified: false, completeNoticesVerified: false },
        { name: 'Compiled utility stylesheet with Tailwind-style layers/variables', embeddedVersionLabel: null, sourceRegion: 'first style element', upstreamByteEqualityVerified: false, completeNoticesVerified: false },
      ],
      tools: registry.map((row, i) => ({ ...ACME_TOOL_REVIEW[i], name: row.name })),
      independentDataControl: { palindromicSampleCodeUnits: sample.length, firstMismatchIndex: mismatchIndex, compiledOrExecuted: false },
      remainingGates: [
        'No original execution. Resolve dependency source/integrity/full-notice before adapted local runtime; original-app rights/provenance remain prerequisites for public packaging.',
        'Repair/refuse fabricated network/date/security claims and raw HTML/SVG sinks; remove beacon/fonts/preconnect/modulepreload and replace implicit storage/self-export semantics.',
        'Implement useful bounded local operations, independent algorithm/refusal controls and mandatory actual Chromium export/readback/offline/mobile/cancel checks, not another launcher shell.',
        'Independent security/privacy/accuracy, public catalog/native/device/host acceptance and all other backlog work remain open.',
      ],
      acceptance: { staticReviewOnly: true, originalExecuted: false, runtimeImplemented: false, fullSecurityAudit: false, dependencyIntegrityVerified: false, redistributionRightsVerified: false, publicCatalogAdded: false, nativeAcceptance: false },
    };
  } finally { dom.window.close(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 2) throw Error('ACME inert reviewer takes no arguments; it never executes or repairs the original');
  console.log(JSON.stringify(inspectAcmeReview(), null, 2));
}
