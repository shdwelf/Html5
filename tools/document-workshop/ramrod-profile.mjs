/** Private, user-supplied cdfwps conversion profile. This is NOT a downloader,
 * a CASEFILES limit increase, a license grant or a public catalog addition. */
export const RAMROD_RAR_PIN = Object.freeze({
  bytes: 78051394,
  sha1: 'aa7393ee651214879e1fcc3710772a6c285f8ea9',
  sha256: '0b959dcae808bf04c1ea7486c553e1c214303c08f71336e676e931b55bfb3f9e',
});
export const RAMROD_ROOT = 'cdfwps/Rodger Ramrod [1997]/RRR/';
export const RAMROD_PRIVATE_LIMITS = Object.freeze({ entries: 64, expanded: 320 * 1024 ** 2, member: 280 * 1024 ** 2, package: 128 * 1024 ** 2 });
export const RAMROD_CORE = Object.freeze(['DOS4GW.EXE', 'MAIN.EXE', 'READ.ME', 'RRR.BAT', 'RRR.DAT', 'RRR2.DAT', 'STKRUN.EXE']);

export function parseSevenListing(text) {
  // -bd/-bsp0 suppress progress. Refuse rather than guessing through a banner,
  // missing fields, duplicate keys, path newlines or undocumented records.
  if (typeof text !== 'string' || text.length > 128 * 1024) throw Error('7z listing bound exceeded');
  text = text.replace(/^(?:\r?\n)+|(?:\r?\n)+$/gu, '');
  if (!text.startsWith('Path = cdfwps/')) throw Error('Missing cdfwps archive listing');
  return text.split(/\r?\n\s*\r?\n/u).map(block => {
    const row = {};
    for (const line of block.split(/\r?\n/u)) {
      const split = line.indexOf(' = ');
      if (split < 1) throw Error('Malformed 7z listing line');
      const key = line.slice(0, split);
      if (Object.hasOwn(row, key)) throw Error('Duplicate 7z listing field');
      row[key] = line.slice(split + 3);
    }
    return row;
  });
}

export function validateRamrodListing(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > RAMROD_PRIVATE_LIMITS.entries) throw Error('RAR entry bound exceeded');
  let expanded = 0;
  const names = new Set();
  for (const row of rows) {
    const name = row.Path;
    if (typeof name !== 'string' || (!name.startsWith('cdfwps/') && name !== 'cdfwps') ||
        /[\u0000-\u001f\\:]/u.test(name) || name.split('/').some(p => !p || p === '.' || p === '..') ||
        names.has(name.toLowerCase())) throw Error('Unsafe/duplicate RAR name');
    names.add(name.toLowerCase());
    if (!['+', '-'].includes(row.Folder) || row.Attributes !== (row.Folder === '+' ? 'D' : 'A') ||
        row.Encrypted !== '-' || row['Split Before'] !== '-' || row['Split After'] !== '-') throw Error('Encrypted/split/nonregular RAR entry refused');
    if (!/^\d+$/u.test(row.Size)) throw Error('Invalid RAR member length');
    const bytes = Number(row.Size);
    if (!Number.isSafeInteger(bytes) || bytes > RAMROD_PRIVATE_LIMITS.member || row.Folder === '+' && bytes !== 0) throw Error('RAR member bound exceeded');
    if (row.Folder === '-' && !/^[a-fA-F0-9]{8}$/u.test(row.CRC || '')) throw Error('Invalid RAR CRC');
    expanded += bytes;
    if (expanded > RAMROD_PRIVATE_LIMITS.expanded) throw Error('RAR expansion bound exceeded');
  }
  for (const row of rows) {
    const parts = row.Path.split('/');
    for (let i = 1; i < parts.length; i++) {
      const parent = rows.find(r => r.Path.toLowerCase() === parts.slice(0, i).join('/').toLowerCase());
      if (parent && parent.Folder !== '+') throw Error('RAR file/directory parent conflict');
    }
  }
  return { entries: rows.length, files: rows.filter(r => r.Folder === '-').length, expanded };
}

export function planRamrodGame(rows) {
  const summary = validateRamrodListing(rows);
  if (summary.files !== 34 || summary.entries !== 38) throw Error('Pinned archive directory count differs');
  const chosen = rows.filter(row => {
    if (row.Folder !== '-' || !row.Path.startsWith(RAMROD_ROOT)) return false;
    const leaf = row.Path.slice(RAMROD_ROOT.length);
    return RAMROD_CORE.includes(leaf) || /^[A-Z0-9]{1,8}\.DWM$/u.test(leaf);
  }).map(row => ({ source: row.Path, name: row.Path.slice(RAMROD_ROOT.length), bytes: Number(row.Size), crc32: row.CRC.toLowerCase() }));
  for (const name of RAMROD_CORE) if (!chosen.some(row => row.name === name)) throw Error('Missing required DOS game member: ' + name);
  if (chosen.some(row => !/^[a-f0-9]{8}$/u.test(row.crc32))) throw Error('Invalid RAR CRC');
  if (chosen.find(row => row.name === 'RRR2.DAT').bytes !== 265609506 || chosen.find(row => row.name === 'MAIN.EXE').bytes !== 1007839) throw Error('Pinned full-game member sizes differ');
  return { summary, files: chosen.sort((a,b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0) };
}

export const RAMROD_DOS_ONLY_CONF = `[jsdos]
# Local user-supplied DOS game; no bundled Windows host is used.
[sdl]
fullscreen=false
[dosbox]
machine=svga_s3
memsize=16
[cpu]
core=auto
cputype=auto
cycles=max
[mixer]
rate=22050
[sblaster]
sbtype=sb16
sbbase=220
irq=5
dma=1
hdma=5
[speaker]
pcspeaker=true
[dos]
xms=true
ems=true
umb=true
[serial]
serial1=disabled
serial2=disabled
serial3=disabled
serial4=disabled
[ipx]
ipx=false
[autoexec]
@echo off
mount c .
c:
cd RRR
RRR.BAT
`;

// Preserve the source paths (including spaces/brackets); mount the host-side
// VFS path directly, not a guessed DOS 8.3 alias or the Windows wrapper BAT.
export const RAMROD_DOSBOX_CONF = RAMROD_DOS_ONLY_CONF.replace(
  'mount c .\nc:\ncd RRR\n', 'mount c "./cdfwps/Rodger Ramrod [1997]/RRR"\nc:\n');

export function planRamrodArchive(rows, { contents = 'all-files' } = {}) {
  if (!['all-files', 'dos-only'].includes(contents)) throw Error('Contents must be all-files or dos-only');
  const game = planRamrodGame(rows); // Required DOS launch/data members in both modes.
  if (contents === 'dos-only') return { ...game, contents, directories: [], config: RAMROD_DOS_ONLY_CONF };
  return {
    contents, summary: game.summary, config: RAMROD_DOSBOX_CONF,
    files: rows.filter(row => row.Folder === '-').map(row => ({
      source: row.Path, name: row.Path, bytes: Number(row.Size), crc32: row.CRC.toLowerCase(),
    })).sort((a,b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    directories: rows.filter(row => row.Folder === '+').map(row => row.Path + '/').sort(),
  };
}
