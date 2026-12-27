#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createKotoSampleWav } from '../src/lib/kotoSample.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(ROOT, 'artifacts/koto-vault-demo.wav');
mkdirSync(path.dirname(output), { recursive: true });
writeFileSync(output, createKotoSampleWav());
console.log(`Wrote original synthesized Vault demo: ${output}`);
