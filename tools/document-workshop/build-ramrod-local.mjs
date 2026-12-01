#!/usr/bin/env node
/** Offline, hash-locked conversion of ONE supplied RAR into a PRIVATE player.
 * No network, host executable launch, game patch, copyright grant or CI game
 * acquisition. Outputs may only live in the repository's ignored cache.
 * Practical time/size bounds are NOT an untrusted-archive security sandbox. */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packLocalZip } from './pack-local-zip.mjs';
import { RAMROD_RAR_PIN, RAMROD_PRIVATE_LIMITS, RAMROD_ROOT, parseSevenListing, planRamrodArchive } from './ramrod-profile.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SELF = fileURLToPath(import.meta.url);
export const RUNTIME_FILES = Object.freeze(['emulators.js', 'js-dos.css', 'js-dos.js', 'wdosbox.js', 'wdosbox.wasm', 'wlibzip.js', 'wlibzip.wasm']);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
function json(file, data) { writeFileSync(file, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600 }); }
export function regularFile(file, expectedBytes) {
  const resolved = path.resolve(file), stat = lstatSync(resolved);
  if (!stat.isFile() || stat.isSymbolicLink() || realpathSync(resolved) !== resolved || expectedBytes !== undefined && stat.size !== expectedBytes) throw Error('Expected one regular local file with the pinned byte length');
  return resolved;
}
function privateOutputPath(output) {
  const allowed = path.join(ROOT, '.cache/document-workshop');
  const resolved = path.resolve(output);
  if (path.dirname(resolved) !== allowed || !/^ramrod-[a-z0-9][a-z0-9-]{0,70}$/u.test(path.basename(resolved))) throw Error('Output must be a new .cache/document-workshop/ramrod-NAME directory');
  if (!statSync(allowed).isDirectory() || realpathSync(allowed) !== allowed) throw Error('Cache parent must be an existing real directory');
  return resolved;
}
export function validatePrivateOutput(output) {
  const resolved = privateOutputPath(output);
  if (lstatSync(resolved, { throwIfNoEntry: false })) throw Error('Output already exists; never overwrite earlier evidence');
  return resolved;
}
export function stageRamrodShell(app) {
  mkdirSync(path.join(app, 'js-dos'), { recursive: true, mode: 0o700 });
  const template = path.join(ROOT, 'tools/document-workshop/ramrod-player');
  for (const name of ['index.html', 'player.js', 'player.css', 'webxdc.js', 'manifest.toml', 'README.txt']) {
    copyFileSync(regularFile(path.join(template, name)), path.join(app, name), constants.COPYFILE_EXCL);
  }
  for (const name of RUNTIME_FILES) {
    const source = regularFile(path.join(ROOT, 'public/apps/headline-harry/js-dos', name));
    copyFileSync(source, path.join(app, 'js-dos', name), constants.COPYFILE_EXCL);
  }
}
function filesIn(dir, prefix = '') {
  return readdirSync(path.join(dir, prefix), { withFileTypes: true }).flatMap(entry => {
    const name = prefix + entry.name;
    if (entry.isDirectory()) return filesIn(dir, name + '/');
    if (!entry.isFile() || entry.isSymbolicLink()) throw Error('Nonregular player asset');
    return [{ name, path: path.join(dir, name), store: name.endsWith('.jsdos') }];
  });
}
export function verifyExtractedPlan(extracted, plan) {
  const walk = (prefix = '') => readdirSync(path.join(extracted, prefix), { withFileTypes: true }).flatMap(entry => {
    const name = prefix + entry.name;
    if (entry.isSymbolicLink()) throw Error('Symlink in extracted archive');
    if (entry.isDirectory()) return [name + '/', ...walk(name + '/')];
    if (!entry.isFile()) throw Error('Nonregular extracted archive entry');
    return [name];
  });
  const expected = [...plan.directories, ...plan.files.map(f => f.name)].sort();
  if (JSON.stringify(walk().sort()) !== JSON.stringify(expected)) throw Error('Extracted file/directory inventory differs from the full plan');
  for (const member of plan.files) regularFile(path.join(extracted, member.name), member.bytes);
}

async function worker(output, contents = 'all-files') {
  output = privateOutputPath(output);
  if (!['all-files', 'dos-only'].includes(contents)) throw Error('Contents must be all-files or dos-only');
  if (realpathSync(output) !== output || !lstatSync(output).isDirectory()) throw Error('Invalid private worker directory');
  const source = regularFile(path.join(output, 'source.rar'), RAMROD_RAR_PIN.bytes);
  if (digest(readFileSync(source)) !== RAMROD_RAR_PIN.sha256) throw Error('Private input SHA-256 mismatch');
  const SevenZip = (await import('7z-wasm')).default;
  let log = [], logBytes = 0;
  const capture = line => { logBytes += String(line).length; if (logBytes > 256 * 1024) throw Error('7z diagnostic bound exceeded'); log.push(String(line)); };
  const seven = await SevenZip({ print: capture, printErr: capture, stdin: () => null });
  seven.FS.mkdir('/private');
  seven.FS.mount(seven.NODEFS, { root: output }, '/private'); // Never mount host /.
  let exit = seven.callMain(['l', '-slt', '-ba', '-bd', '-bsp0', '-p-', '/private/source.rar']);
  if (exit !== 0) throw Error('7z listing failed with exit ' + exit);
  const rows = parseSevenListing(log.join('\n'));
  const plan = planRamrodArchive(rows, { contents });
  json(path.join(output, 'archive-listing.json'), { ...plan.summary, rows });
  const directory = contents === 'all-files' ? 'archive-files' : 'dos-files';
  const extracted = path.join(output, directory);
  mkdirSync(extracted, { mode: 0o700 });
  log = []; logBytes = 0;
  // All-files: preserve the validated archive tree, including all directory
  // records. Legacy dos-only explicitly keeps its previous flat selection.
  const command = contents === 'all-files' ? 'x' : 'e';
  const includes = contents === 'all-files' ? [] : plan.files.map(f => f.source);
  exit = seven.callMain([command, '/private/source.rar', '-o/private/' + directory, '-y', '-p-', '-spd', '-bd', '-bsp0', ...includes]);
  writeFileSync(path.join(output, 'extraction.log'), log.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  if (exit !== 0) throw Error('7z extraction/CRC validation failed with exit ' + exit);
  verifyExtractedPlan(extracted, plan);
  const gameEntries = plan.directories.map(name => ({ name, directory: true }));
  const bundleName = name => contents === 'all-files' ? name : 'RRR/' + name;
  for (const member of plan.files) {
    const file = regularFile(path.join(extracted, member.name), member.bytes);
    if (['DOS4GW.EXE', 'MAIN.EXE', 'STKRUN.EXE'].some(name => member.source === RAMROD_ROOT + name) && readFileSync(file).subarray(0, 2).toString() !== 'MZ') throw Error('Expected DOS MZ header');
    gameEntries.push({ name: bundleName(member.name), path: file });
  }
  if (contents === 'all-files') gameEntries.push({ name: '.jsdos/', directory: true });
  gameEntries.push({ name: '.jsdos/dosbox.conf', data: plan.config });
  const app = path.join(output, 'player'); stageRamrodShell(app);
  mkdirSync(path.join(app, 'roms'), { mode: 0o700 });
  const bundle = packLocalZip(path.join(app, 'roms/ramrod.jsdos'), gameEntries, { maxBytes: RAMROD_PRIVATE_LIMITS.package });
  for (const member of plan.files) if (bundle.members.find(row => row.name === bundleName(member.name))?.crc32 !== member.crc32) throw Error('Independent streamed ZIP CRC differs from RAR metadata');
  const legalPath = contents === 'all-files' ? RAMROD_ROOT + 'READ.ME' : 'READ.ME';
  if (!/DO NOT DISTRIBUTE OR\s+COPY FULL VERSION\./u.test(readFileSync(path.join(extracted, legalPath), 'latin1'))) throw Error('Expected full-version redistribution warning not found');
  const included = new Set(plan.files.map(f => f.source));
  const originalMembers = rows.filter(r => r.Folder === '+' ? contents === 'all-files' : included.has(r.Path)).map(row => {
    const name = row.Folder === '+' ? row.Path + '/' : contents === 'all-files' ? row.Path : bundleName(row.Path.slice(RAMROD_ROOT.length));
    const member = bundle.members.find(m => m.name === name);
    if (!member) throw Error('Original archive member missing from built bundle');
    return { ...member, source: row.Path, originalModified: row.Modified || null };
  });
  const receipt = {
    schema: 'private-ramrod-conversion/2', contents,
    source: { ...RAMROD_RAR_PIN, urlReference: 'https://archive.org/download/cdfwps/cdfwps.rar', acquiredFrom: 'Existing user-supplied hash-matching local copy; no new network or magnet transfer', locallyHashed: true },
    archive: plan.summary,
    preservation: { allFiles: contents === 'all-files', originalPaths: contents === 'all-files', files: plan.files.length, directories: plan.directories.length, members: originalMembers,
      timestamps: 'ZIP delivery uses fixed deterministic timestamps; original listing timestamps are recorded in this inventory. This is not a bit-identical RAR container.' },
    extraction: { tool: '7z-wasm 1.2.0 / 7-Zip 24.09', exit, preservedFiles: plan.files.length, preservedDirectories: plan.directories.length, crcChecked: true },
    excluded: rows.filter(row => row.Folder === '-' && !included.has(row.Path)).map(row => row.Path),
    startup: { dosBatch: 'RRR.BAT -> STKRUN.EXE MAIN.EXE -> DOS4GW.EXE', config: plan.config, windowsWrapperExecuted: false, originalInstallerExecuted: false },
    runtime: 'Local js-dos 8.4.1 / DOSBox-WASM, adapted from Headline Harry; no bundled Windows host is invoked',
    headlineHarry: { page: 'public/apps/headline-harry/index.html', pageSha256: digest(readFileSync(path.join(ROOT, 'public/apps/headline-harry/index.html'))), runtimeSource: 'public/apps/headline-harry/js-dos/', pattern: 'Local Dos(container, options), autoStart, noCloud and canvas focus on boot/ready/pointerdown/keydown' },
    runtimeFiles: RUNTIME_FILES.map(name => { const bytes = readFileSync(path.join(app, 'js-dos', name)); return { name, bytes: bytes.length, sha256: digest(bytes) }; }),
    legal: 'READ.ME prohibits full-version redistribution. PRIVATE supplied-file conversion only; no rightsholder license/public-domain status or complete-edition verdict established.',
    bundle,
    acceptance: { preparedOnly: true, emulatorRunByBuilder: false, allLevels: false, exactEdition: false, safety: false, webxdcHost: false, physicalDevice: false },
  };
  json(path.join(app, 'provenance.json'), receipt);
  const outer = packLocalZip(path.join(output, 'ramrod-local-player.xdc'), filesIn(app), { maxBytes: RAMROD_PRIVATE_LIMITS.package });
  json(path.join(output, 'conversion-receipt.json'), { ...receipt, package: outer });
  rmSync(path.join(output, 'source.rar'));
  console.log(JSON.stringify({ output: path.relative(ROOT, output), contents, preservedFiles: plan.files.length, preservedDirectories: plan.directories.length, excluded: receipt.excluded.length, expanded: plan.summary.expanded,
    bundle: { bytes: bundle.bytes, sha256: bundle.sha256 }, package: { bytes: outer.bytes, sha256: outer.sha256 }, gameplayClaim: false }, null, 2));
}

export function parseBuildArgs(args) {
  const result = { contents: 'all-files' }, seen = new Set();
  const fields = new Map([['--authorized-local-rar', 'input'], ['--output', 'output'], ['--contents', 'contents']]);
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (seen.has(key)) throw Error('Duplicate build option'); seen.add(key);
    if (key === '--private-copy') { result.privateCopy = true; continue; }
    const field = fields.get(key);
    if (!field || !args[i + 1] || args[i + 1].startsWith('--')) throw Error('Use --help for the explicit private-copy interface');
    result[field] = args[++i];
  }
  if (!result.privateCopy || !result.input || !result.output || !['all-files', 'dos-only'].includes(result.contents)) throw Error('Require local input, --private-copy, output and contents all-files or dos-only');
  return result;
}
function main(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log('node tools/document-workshop/build-ramrod-local.mjs --authorized-local-rar FILE --private-copy [--contents all-files|dos-only] --output .cache/document-workshop/ramrod-NAME\nDefault all-files preserves all 34 files and 4 directories; dos-only explicitly selects the earlier 23-file subset. No downloads/public redistribution or Webxdc-host acceptance.');
    return;
  }
  const options = parseBuildArgs(args);
  const input = regularFile(options.input, RAMROD_RAR_PIN.bytes);
  if (digest(readFileSync(input)) !== RAMROD_RAR_PIN.sha256) throw Error('Pinned supplied RAR SHA-256 mismatch; refusing before parsing/extraction');
  const output = validatePrivateOutput(options.output);
  mkdirSync(output, { mode: 0o700 });
  try {
    copyFileSync(input, path.join(output, 'source.rar'), constants.COPYFILE_EXCL);
    const child = spawnSync(process.execPath, ['--max-old-space-size=768', SELF, '--private-worker', output, options.contents], { cwd: ROOT, timeout: 180000, killSignal: 'SIGKILL', encoding: 'utf8', maxBuffer: 1024 ** 2 });
    if (child.status !== 0) throw Error('Private conversion failed: ' + (child.error?.message || child.stderr || child.signal || child.status));
    process.stdout.write(child.stdout);
  } catch (error) { rmSync(output, { recursive: true, force: true }); throw error; }
}
if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  try {
    if ([4,5].includes(process.argv.length) && process.argv[2] === '--private-worker') await worker(process.argv[3], process.argv[4]);
    else main(process.argv.slice(2));
  } catch (error) { console.error('REFUSED:', error.message); process.exitCode = 1; }
}
