#!/usr/bin/env node
/** Restore the supplied CTF dataset as INERT data. Never run the imported JS. */
import { createHash } from 'node:crypto';
import { constants, existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const CTF_SOURCE = Object.freeze({
  file: 'apps/CTF_Problem_Database_Offline.html', bytes: 128737,
  sha256: '64dcf23d944b0360af1e787e74fbce627aa7e3e3d5ec0a6608b11e63833c03ee',
  records: 439, datasetSha256: '6952af5dfefdfc6a2a34026d91499425e76b4c0fcac0e909c73be46cd8e9a540',
});
export const FIELDS = Object.freeze(['cat', 'sub', 'name', 'ctf', 'year', 'diff', 'tech', 'tools', 'flag', 'sol']);
const MAX_TEXT = 1024 * 1024;
export const sha256 = value => createHash('sha256').update(value).digest('hex');
function once(text, before, after) {
  if (text.split(before).length !== 2) throw Error('CTF source repair signature drift');
  return text.replace(before, () => after);
}

/** Two source-specific structural repairs, on a copy only; no inferred solutions. */
export function repairForExtraction(bytes) {
  if (bytes.length !== CTF_SOURCE.bytes || sha256(bytes) !== CTF_SOURCE.sha256) throw Error('CTF original source length/SHA-256 mismatch');
  let text = bytes.toString('utf8');
  text = once(text, 'flag:"JSON flag store tracking",sol:""}\n\n// ── GOOGLE CTF ──', 'flag:"JSON flag store tracking",sol:""},\n\n// ── GOOGLE CTF ──');
  // An inserted block of challenge records split the Babyrust solution. Move
  // its existing tail back before that block. Preserve EVERY record and byte
  // of solution content; do not invent the remainder of a missing solution.
  const tail = '\n]; break\n    return state\n# Flag: inctf{bc9460b17231c7e374be587427cc3f1a}\n\\`\\`\\``},';
  text = once(text, tail, '');
  return once(text, 'state[j:j+4] = [x0,x1,x2,x3\n', 'state[j:j+4] = [x0,x1,x2,x3' + tail + '\n');
}

export function validateRecords(records) {
  if (!Array.isArray(records) || !records.length || records.length > 2000) throw Error('Invalid CTF record count');
  return records.map(record => {
    if (!record || Object.getPrototypeOf(record) !== Object.prototype || Object.keys(record).some(key => !FIELDS.includes(key))) throw Error('Invalid CTF record fields');
    const result = {};
    for (const key of FIELDS) {
      const value = key === 'sol' && !Object.hasOwn(record, key) ? '' : record[key];
      if (key === 'year') {
        if (!Number.isInteger(value) || value < 1900 || value > 2100) throw Error('Invalid CTF year');
      } else if (typeof value !== 'string' || value.length > 32768 || (key !== 'sol' && !value.length)) throw Error('Invalid CTF field: ' + key);
      result[key] = value;
    }
    return result;
  });
}

/** Decode a deliberately tiny data-only JS grammar, not eval / vm / Function. */
export function decodeLiteralDatabase(source) {
  if (typeof source !== 'string' || Buffer.byteLength(source) > MAX_TEXT) throw Error('CTF literal exceeds bound');
  const program = parse('(' + source + '\n)', { ecmaVersion: 'latest' });
  if (program.body.length !== 1 || program.body[0].type !== 'ExpressionStatement' || program.body[0].expression.type !== 'ArrayExpression') throw Error('Require one literal CTF array');
  const array = program.body[0].expression;
  if (!array.elements.length || array.elements.length > 2000) throw Error('Invalid CTF record count');
  const records = array.elements.map(node => {
    if (node?.type !== 'ObjectExpression') throw Error('CTF records must be literal objects');
    const record = {};
    for (const property of node.properties) {
      if (property.type !== 'Property' || property.kind !== 'init' || property.computed || property.method || property.shorthand || property.key.type !== 'Identifier' || !FIELDS.includes(property.key.name) || Object.hasOwn(record, property.key.name)) throw Error('Unsupported or duplicate CTF property');
      const value = property.value;
      if (value.type === 'Literal' && (typeof value.value === 'string' || typeof value.value === 'number')) record[property.key.name] = value.value;
      else if (value.type === 'TemplateLiteral' && value.expressions.length === 0 && value.quasis.length === 1 && value.quasis[0].value.cooked !== null) record[property.key.name] = value.quasis[0].value.cooked;
      else throw Error('CTF values must be inert literals, never expressions');
    }
    return record;
  });
  return validateRecords(records);
}

export function extractDatabase(bytes = readFileSync(join(ROOT, CTF_SOURCE.file))) {
  const text = repairForExtraction(bytes);
  const begin = 'const DB = ', end = ';\n\n// ── APP STATE ──';
  if (text.split(begin).length !== 2 || text.split(end).length !== 2) throw Error('CTF database delimiter drift');
  const start = text.indexOf(begin) + begin.length;
  const records = decodeLiteralDatabase(text.slice(start, text.indexOf(end, start)));
  if (records.length !== CTF_SOURCE.records || sha256(JSON.stringify(records)) !== CTF_SOURCE.datasetSha256) throw Error('CTF extracted dataset identity mismatch');
  return records;
}

/** Escape HTML raw-text terminators as well as JS line separators. */
export function serializeInertData(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/gu, char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
}
export function renderStandalone(records = extractDatabase(), source = CTF_SOURCE) {
  records = validateRecords(records);
  const runtime = join(ROOT, 'tools/ctf-database/runtime');
  const js = readFileSync(join(runtime, 'app.js'), 'utf8');
  const css = readFileSync(join(runtime, 'style.css'), 'utf8');
  if (/<\/script|<\/style/iu.test(js + css)) throw Error('Authored runtime contains an unsafe raw-text terminator');
  const hashDirective = text => "'sha256-" + createHash('sha256').update(text).digest('base64') + "'";
  const data = serializeInertData({ schema: 'ctf-local-database/1', source, records });
  const csp = `default-src 'none'; script-src ${hashDirective(js)} ${hashDirective(data)}; style-src ${hashDirective(css)}; connect-src 'none'; img-src 'none'; font-src 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'`;
  const template = readFileSync(join(runtime, 'index.html'), 'utf8');
  let html = template;
  for (const [key, value] of Object.entries({ CSP: csp, CSS: css, DATA: data, JS: js })) html = once(html, '{{' + key + '}}', value);
  return html;
}
export function createLocalBuild() {
  const records = extractDatabase();
  const html = renderStandalone(records);
  const receipt = {
    schema: 'ctf-local-restoration/1', source: CTF_SOURCE,
    repairs: ['Missing record separator restored.', 'Existing Babyrust solution tail moved before accidentally inserted records.', 'Two absent solution fields normalized to empty strings (record indexes 56 and 59).'],
    dataset: { records: records.length, categories: [...new Set(records.map(row => row.cat))].sort(), sha256: sha256(JSON.stringify(records)) },
    output: { file: 'index.html', bytes: Buffer.byteLength(html), sha256: sha256(html) },
    policy: 'Local review only. Imported descriptions/flags/solutions are unverified assertions, not live research. No exploit execution, cloud calls, telemetry, persistence or publication.',
    acceptance: { browser: 'Run node tests/ctf-database-browser.mjs separately; this builder is not a browser receipt.', android: false, physicalDevice: false, publicCatalogAdded: false, redistributionRightsVerified: false },
  };
  return new Map([['index.html', html], ['provenance.json', JSON.stringify(receipt, null, 2) + '\n']]);
}

/** Fixed ignored output only. Refuse symlink ancestors and nonregular files. */
export function buildLocal({ check = false } = {}) {
  const files = createLocalBuild();
  let directory = ROOT;
  for (const part of ['.cache', 'ctf-database']) {
    directory = join(directory, part);
    if (!existsSync(directory)) {
      // lstat also rejects dangling symlinks instead of following them.
      try { lstatSync(directory); throw Error('Unsafe CTF output path'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      if (check) throw Error('CTF local output missing; build first');
      mkdirSync(directory, { mode: 0o700 });
    }
    const stat = lstatSync(directory);
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw Error('Unsafe CTF output directory');
  }
  for (const [name, text] of files) {
    const output = join(directory, name);
    try {
      const stat = lstatSync(output);
      if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink !== 1) throw Error('Unsafe CTF output file');
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (check) {
      if (!existsSync(output) || readFileSync(output, 'utf8') !== text) throw Error('Stale CTF local output: ' + name);
    } else writeFileSync(output, text, { mode: 0o600, flag: constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW });
  }
  return { directory, records: CTF_SOURCE.records, files: files.size, publicCatalogAdded: false };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.slice(2).some(arg => arg !== '--check') || process.argv.length > 3) throw Error('Usage: node tools/ctf-database/build-local.mjs [--check] (fixed ignored local output only)');
    console.log(JSON.stringify(buildLocal({ check: process.argv.includes('--check') }), null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
