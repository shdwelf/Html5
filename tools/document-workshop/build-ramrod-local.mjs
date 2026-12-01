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
import { RAMROD_RAR_PIN, RAMROD_PRIVATE_LIMITS, RAMROD_DOSBOX_CONF, parseSevenListing, planRamrodGame } from './ramrod-profile.mjs';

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
async function worker(output) {
  // The internal entrypoint cannot bypass the ignored-output policy either.
  output = privateOutputPath(output);
  if (realpathSync(output) !== output || !lstatSync(output).isDirectory()) throw Error('Invalid private worker directory');
  const source = regularFile(path.join(output, 'source.rar'), RAMROD_RAR_PIN.bytes);
  if (digest(readFileSync(source)) !== RAMROD_RAR_PIN.sha256) throw Error('Private input SHA-256 mismatch');
  const SevenZip = (await import('7z-wasm')).default;
  let log = [], logBytes = 0;
  const capture = line => { logBytes += String(line).length; if (logBytes > 256 * 1024) throw Error('7z diagnostic bound exceeded'); log.push(String(line)); };
  const seven = await SevenZip({ print: capture, printErr: capture, stdin: () => null });
  // A narrow NodeFS mount: never expose the host / to the archive tool.
  seven.FS.mkdir('/private');
  seven.FS.mount(seven.NODEFS, { root: output }, '/private');
  let exit = seven.callMain(['l', '-slt', '-ba', '-bd', '-bsp0', '-p-', '/private/source.rar']);
  if (exit !== 0) throw Error('7z listing failed with exit ' + exit);
  const listing = log.join('\n');
  const plan = planRamrodGame(parseSevenListing(listing));
  json(path.join(output, 'archive-listing.json'), { ...plan.summary, rows: parseSevenListing(listing) });
  const extracted = path.join(output, 'dos-files');
  mkdirSync(extracted, { mode: 0o700 });
  log = []; logBytes = 0;
  // Exact paths and flat extraction eliminate archive-controlled host paths;
  // only the explicitly selected DOS files can be written to the new folder.
  exit = seven.callMain(['e', '/private/source.rar', '-o/private/dos-files', '-y', '-p-', '-spd', '-bd', '-bsp0', ...plan.files.map(f => f.source)]);
  writeFileSync(path.join(output, 'extraction.log'), log.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  if (exit !== 0) throw Error('7z extraction/CRC validation failed with exit ' + exit);
  if (JSON.stringify(readdirSync(extracted).sort()) !== JSON.stringify(plan.files.map(f => f.name).sort())) throw Error('Unexpected extracted DOS file');
  const gameEntries = [];
  for (const member of plan.files) {
    const file = regularFile(path.join(extracted, member.name), member.bytes);
    if (member.name.endsWith('.EXE') && readFileSync(file).subarray(0, 2).toString() !== 'MZ') throw Error('Expected DOS MZ header');
    gameEntries.push({ name: 'RRR/' + member.name, path: file });
  }
  gameEntries.push({ name: '.jsdos/dosbox.conf', data: RAMROD_DOSBOX_CONF });
  const app = path.join(output, 'player');
  stageRamrodShell(app);
  mkdirSync(path.join(app, 'roms'), { mode: 0o700 });
  const bundle = packLocalZip(path.join(app, 'roms/ramrod.jsdos'), gameEntries, { maxBytes: RAMROD_PRIVATE_LIMITS.package });
  for (const member of plan.files) if (bundle.members.find(row => row.name === 'RRR/' + member.name)?.crc32 !== member.crc32) throw Error('Independent streamed ZIP CRC differs from RAR metadata');
  // Check the actual legal text; keep its bytes private in the game bundle.
  const legal = readFileSync(path.join(extracted, 'READ.ME'), 'latin1');
  if (!/DO NOT DISTRIBUTE OR\s+COPY FULL VERSION\./u.test(legal)) throw Error('Expected full-version redistribution warning not found');
  const receipt = {
    schema: 'private-ramrod-conversion/1',
    source: { ...RAMROD_RAR_PIN, acquiredFrom: 'User-provided Drive archive; no magnet or automatic remote fetch', locallyHashed: true },
    archive: plan.summary,
    extraction: { tool: '7z-wasm 1.2.0 / 7-Zip 24.09', exit, selectedDosFiles: plan.files.length, crcChecked: true },
    excluded: ['Windows DOSBox.exe', 'SDL DLLs', 'DOSBox source archive/log', 'host wrapper/configs and INSTALL.BAT', 'old PCX screenshots'],
    launch: 'mount c .; c:; cd RRR; RRR.BAT -> STKRUN.EXE MAIN.EXE',
    runtime: 'Existing local js-dos 8.4.1 / DOSBox-WASM, not Ghidra-WASM; no host executable invoked',
    runtimeFiles: RUNTIME_FILES.map(name => { const bytes = readFileSync(path.join(app, 'js-dos', name)); return { name, bytes: bytes.length, sha256: digest(bytes) }; }),
    legal: 'Included READ.ME expressly prohibits full-version redistribution. PRIVATE supplied-file conversion only; no rightsholder license or public-domain status established.',
    bundle,
    acceptance: { preparedOnly: true, emulatorRunByBuilder: false, allLevels: false, exactEdition: false, safety: false, webxdcHost: false, physicalDevice: false },
  };
  json(path.join(app, 'provenance.json'), receipt);
  const outer = packLocalZip(path.join(output, 'ramrod-local-player.xdc'), filesIn(app), { maxBytes: RAMROD_PRIVATE_LIMITS.package });
  json(path.join(output, 'conversion-receipt.json'), { ...receipt, package: outer });
  rmSync(path.join(output, 'source.rar'));
  console.log(JSON.stringify({ output: path.relative(ROOT, output), selected: plan.files.length, expanded: plan.summary.expanded, bundle: { bytes: bundle.bytes, sha256: bundle.sha256 }, package: { bytes: outer.bytes, sha256: outer.sha256 }, gameplayClaim: false }, null, 2));
}
function main(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log('node tools/document-workshop/build-ramrod-local.mjs --authorized-local-rar FILE --private-copy --output .cache/document-workshop/ramrod-NAME\nOne pinned user-supplied RAR only. No downloads or public redistribution. A .xdc is ZIP-shaped delivery, not messenger-host acceptance.');
    return;
  }
  if (args.length !== 5 || args[0] !== '--authorized-local-rar' || args[2] !== '--private-copy' || args[3] !== '--output') throw Error('Use --help for the explicit private-copy interface');
  const input = regularFile(args[1], RAMROD_RAR_PIN.bytes);
  if (digest(readFileSync(input)) !== RAMROD_RAR_PIN.sha256) throw Error('Pinned supplied RAR SHA-256 mismatch; refusing before parsing/extraction');
  const output = validatePrivateOutput(args[4]);
  mkdirSync(output, { mode: 0o700 });
  try {
    copyFileSync(input, path.join(output, 'source.rar'), constants.COPYFILE_EXCL);
    const child = spawnSync(process.execPath, ['--max-old-space-size=768', SELF, '--private-worker', output], { cwd: ROOT, timeout: 180000, killSignal: 'SIGKILL', encoding: 'utf8', maxBuffer: 1024 ** 2 });
    if (child.status !== 0) throw Error('Private conversion failed: ' + (child.error?.message || child.stderr || child.signal || child.status));
    process.stdout.write(child.stdout);
  } catch (error) {
    // Only this newly created cache directory, never an existing path, is removed.
    rmSync(output, { recursive: true, force: true });
    throw error;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  try {
    if (process.argv.length === 4 && process.argv[2] === '--private-worker') await worker(process.argv[3]);
    else main(process.argv.slice(2));
  } catch (error) { console.error('REFUSED:', error.message); process.exitCode = 1; }
}
