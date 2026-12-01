/** Metadata-only ORIGINAL control model. No game bytes, download, credentials
 * or real-file checksums. Sizes used by the pinned plan are declarations only;
 * browser controls replace EVERY file with small original synthetic content. */
import { RAMROD_CORE, RAMROD_ROOT } from '../tools/document-workshop/ramrod-profile.mjs';
export const HOST_WRAPPER = 'cdfwps/Rodger Ramrod [1997]/Rodger Ramrod.bat';
export const controlRow = (name, size = 4, folder = false) => ({
  Path: name, Size: String(size), Folder: folder ? '+' : '-', Attributes: folder ? 'D' : 'A',
  Encrypted: '-', 'Split Before': '-', 'Split After': '-', CRC: '12345678',
});
export function ramrodMetadataFixture() {
  const sizes = { 'MAIN.EXE': 1007839, 'RRR2.DAT': 265609506 };
  return [
    ...RAMROD_CORE.map(name => controlRow(RAMROD_ROOT + name, sizes[name] || 4)),
    ...Array.from({ length: 16 }, (_, i) => controlRow(RAMROD_ROOT + `MUS${i}.DWM`)),
    ...['DOSBOX/DOSBox.exe', 'DOSBOX/SDL.dll', 'DOSBOX/SDL_net.dll', 'DOSBOX/dosbox-0.74.tar.gz', 'DOSBOX/stdout.txt',
      'dosboxRRR.conf', 'dosboxRRR_single.conf', 'RRR00.PCX', 'RRR01.PCX', 'INSTALL.BAT'].map(name => controlRow(RAMROD_ROOT + name)),
    controlRow(HOST_WRAPPER),
    ...['cdfwps', 'cdfwps/Rodger Ramrod [1997]', RAMROD_ROOT.slice(0, -1), RAMROD_ROOT + 'DOSBOX'].map(name => controlRow(name, 0, true)),
  ];
}
