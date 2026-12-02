#!/usr/bin/env node
/** Deterministic, dependency-free network-catalog build; no firmware/binaries. */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const SDR_FILES = Object.freeze(['app.mjs', 'dsp.mjs', 'icon.svg', 'index.html', 'manifest.toml', 'sources.mjs', 'styles.css', 'vault.mjs']);
export function buildSdrWorkbench({ check = false } = {}) {
  const source = join(ROOT, 'apps/sdr-workbench'), target = join(ROOT, 'public/network-apps/sdr-workbench');
  if (!check) mkdirSync(target, { recursive: true });
  for (const name of SDR_FILES) {
    const input = join(source, name), output = join(target, name);
    if (check) { if (!existsSync(output) || !readFileSync(input).equals(readFileSync(output))) throw new Error(`Stale Signal Lab asset ${name}; run npm run build:sdr.`); }
    else copyFileSync(input, output);
  }
  if (readdirSync(target).some(name => !SDR_FILES.includes(name))) throw new Error('Unreviewed extra Signal Lab public asset.');
  return SDR_FILES.length;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(`Signal Lab: ${buildSdrWorkbench({ check: process.argv.includes('--check') })} assets ${process.argv.includes('--check') ? 'verified' : 'built'}.`);
