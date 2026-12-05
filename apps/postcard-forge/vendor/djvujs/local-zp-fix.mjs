// SPDX-License-Identifier: GPL-2.0-only
// Build-time correction; keep the imported src/ZPCodec.js byte-for-byte intact.
import { createHash } from 'node:crypto';
export const ZP_CARRY_FIX_REVISION = 1;
export const ZP_SOURCE_SHA256 = 'd86e9a6109ec505ed9ba30d79c4c53e268a8228704081a9ff5783ee4477ae342';
export function patchZpEncoder(source) {
  const bytes = Buffer.from(source);
  if (createHash('sha256').update(bytes).digest('hex') !== ZP_SOURCE_SHA256) throw new Error('ZP carry fix requires the exact locked upstream ZPCodec.js source.');
  let text = bytes.toString('utf8');
  for (const [before, after] of [
    ['b = (this.buffer >> 24);', 'b = (this.buffer >>> 24); // local fix: unsigned carry byte, as in DjVuLibre'],
    ["throw new Exception('ZPEncoder::zemit() error!');", "throw new Error('ZPEncoder::zemit() error!');"],
  ]) {
    if (text.split(before).length !== 2) throw new Error('ZP carry fix source shape changed.');
    text = text.replace(before, after);
  }
  return text;
}
