#!/usr/bin/env node
/** Offline arithmetic over the supplied WAX CSV. No wallet API, signing, prices or balance lookup. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ACCOUNT = 'ypfaw.wam';
export const INPUT_SHA256 = '7e6d53caaa4d1411a09e3d630402bb8aec26698bd382758d1118779502f6f824';
export const COLUMNS = Object.freeze(['Datetime', 'Sender', 'Receiver', 'WAX Amount', 'Memo']);
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = 'docs/research/wax-ypfaw-wam/';
const SCALE = 100000000n;
const MAX_ASSET = (1n << 62n) - 1n;
const validAccount = (value) => typeof value === 'string' && /^[a-z1-5.]{1,12}$/u.test(value) && !value.endsWith('.');

function csvRows(text) {
  if (typeof text !== 'string' || Buffer.byteLength(text, 'utf8') > 65536 || text.includes('\0')) throw new Error('CSV must be text of at most 64 KiB without NUL bytes.');
  const rows = []; let row = [], field = '', quoted = false, closed = false;
  const fieldEnd = () => { row.push(field); field = ''; closed = false; if (row.length > 5) throw new Error('Unexpected extra CSV column.'); };
  const rowEnd = () => { fieldEnd(); rows.push(row); row = []; if (rows.length > 1001) throw new Error('Too many CSV rows.'); };
  text = text.replace(/^\uFEFF/u, '');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (char === ',') fieldEnd();
    else if (char === '\n') rowEnd();
    else if (char === '\r' && text[i + 1] === '\n') { rowEnd(); i++; }
    else if (closed) throw new Error('Unexpected characters after a closing CSV quote.');
    else if (char === '"') { if (field) throw new Error('Unexpected CSV quote.'); quoted = true; }
    else if (char === '\r') throw new Error('Bare carriage returns are not supported.');
    else field += char;
  }
  if (quoted) throw new Error('Unclosed CSV quote.');
  if (field || row.length || closed) rowEnd();
  return rows;
}

export function waxUnits(value) {
  if (typeof value !== 'string' || !/^(?:0|[1-9]\d{0,17})\.\d{8}$/u.test(value)) throw new Error('WAX amounts require exactly eight decimals, without exponent notation or signs.');
  const [whole, fraction] = value.split('.');
  const units = BigInt(whole) * SCALE + BigInt(fraction);
  if (units <= 0n || units > MAX_ASSET) throw new Error('WAX amount is outside the positive Antelope asset range.');
  return units;
}

export function formatWax(units) {
  if (typeof units !== 'bigint') throw new Error('Use integer base units, not floating point.');
  const negative = units < 0n; if (negative) units = -units;
  return `${negative ? '-' : ''}${units / SCALE}.${String(units % SCALE).padStart(8, '0')}`;
}

export function legacyRamFee(units) {
  if (typeof units !== 'bigint' || units < 2n || units > MAX_ASSET) throw new Error('A RAM sale must produce at least two base units.');
  return (units + 199n) / 200n;
}

export function parseTransfers(text) {
  const [headers, ...rows] = csvRows(text);
  if (JSON.stringify(headers) !== JSON.stringify(COLUMNS)) throw new Error('Unexpected transfer-export columns or ordering.');
  return rows.map((cells, index) => {
    if (cells.length !== COLUMNS.length) throw new Error(`Row ${index + 1} has an unexpected column count.`);
    const [datetime, sender, receiver, amount, memo] = cells;
    // Appending Z here validates the calendar fields only. The returned clock
    // remains the original timezone-free string; no UTC meaning is invented.
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}$/u.test(datetime) || !Number.isFinite(Date.parse(datetime + 'Z')) || new Date(datetime + 'Z').toISOString() !== datetime + 'Z') throw new Error(`Row ${index + 1} has an invalid or unexpectedly zoned datetime.`);
    if (!validAccount(sender) || !validAccount(receiver)) throw new Error(`Row ${index + 1} has an invalid account name.`);
    waxUnits(amount);
    if (Buffer.byteLength(memo, 'utf8') > 256 || /[\u0000-\u001F\u007F]/u.test(memo)) throw new Error(`Row ${index + 1} has an unsupported memo.`);
    return { row: index + 1, datetime, sender, receiver, amount, memo };
  });
}

export function auditTransfers(text, account = ACCOUNT) {
  if (!validAccount(account)) throw new Error('Invalid subject account.');
  const rows = parseTransfers(text);
  let incoming = 0n, outgoing = 0n;
  for (const row of rows) {
    if (row.sender !== account && row.receiver !== account) throw new Error('An unrelated account row cannot be included in this account audit.');
    if (row.receiver === account) incoming += waxUnits(row.amount);
    if (row.sender === account) outgoing += waxUnits(row.amount);
  }
  const gross = rows.filter((row) => row.sender === 'eosio.ram' && row.receiver === account && row.memo === 'sell ram');
  const fee = rows.filter((row) => row.sender === account && row.receiver === 'eosio.ramfee' && row.memo === 'sell ram fee');
  const recovery = rows.filter((row) => row.sender === account && row.receiver === 'wam' && row.memo === 'recover ram funds');
  const matchesPattern = rows.length === 3 && gross.length === 1 && fee.length === 1 && recovery.length === 1;
  return {
    schemaVersion: 1, account, basis: 'Supplied transfer CSV only; not a full-history or current-balance calculation',
    decimals: 8, rowCount: rows.length, uniqueTransactionCount: null,
    timestampPolicy: 'CSV has no timezone suffix. Original strings retained; no conversion or UTC assumption.',
    totals: { incomingWAX: formatWax(incoming), outgoingWAX: formatWax(outgoing), netChangeWAX: formatWax(incoming - outgoing), netChangeBaseUnits: String(incoming - outgoing) },
    ramRecovery: matchesPattern ? {
      interpretation: 'Three legs consistent with RAM sale, rounded system fee and a subsequent recovery transfer; no human intent established',
      grossWAX: gross[0].amount, feeWAX: fee[0].amount, toWamWAX: recovery[0].amount,
      expectedFeeWAX: formatWax(legacyRamFee(waxUnits(gross[0].amount))),
      roundedHalfPercentFeeMatches: legacyRamFee(waxUnits(gross[0].amount)) === waxUnits(fee[0].amount),
      afterFeeWAX: formatWax(waxUnits(gross[0].amount) - waxUnits(fee[0].amount)),
    } : null,
    limitations: ['CSV lacks transaction IDs, block numbers, token contract, signer and timezone.', 'A row is not necessarily a separate transaction; action notifications must not be counted as extra value transfers.', 'Net change does not establish an opening balance, closing balance, complete holdings, human ownership, consent, profit or loss.'],
    rows,
  };
}

export function buildWaxWalletAudit({ check = false } = {}) {
  const inputPath = DIRECTORY + 'ypfaw.wam_transfers.csv';
  const input = readFileSync(resolve(ROOT, inputPath));
  const sha256 = createHash('sha256').update(input).digest('hex');
  if (sha256 !== INPUT_SHA256 || input.length !== 283) throw new Error('Supplied CSV identity changed. Review evidence before changing the pin.');
  const result = { input: { path: inputPath, bytes: input.length, sha256 }, ...auditTransfers(input.toString('utf8')) };
  function writeOrCheck(path, value) {
    const output = JSON.stringify(value, null, 2) + '\n';
    const target = resolve(ROOT, path);
    if (check) {
      if (readFileSync(target, 'utf8') !== output) throw new Error(`Stale WAX evidence file: ${path}. Run node tools/audit-wax-wallet.mjs.`);
    } else writeFileSync(target, output);
  }
  writeOrCheck(DIRECTORY + 'audit.json', result);
  const paths = [
    inputPath, DIRECTORY + 'audit.json', DIRECTORY + 'source-register.json',
    DIRECTORY + 'observations.json', DIRECTORY + 'system-source-receipt.json',
    DIRECTORY + 'system-delegate_bandwidth.cpp', DIRECTORY + 'system-sellram-excerpt.cpp',
    DIRECTORY + 'system-contract-MIT-LICENSE.txt', 'docs/greeran-wax-wallet-source-review.md',
  ];
  writeOrCheck(DIRECTORY + 'evidence-manifest.json', {
    schemaVersion: 1, account: ACCOUNT, draftReferenceDate: '2026-11-17', acquisitionTimestamp: null,
    scope: 'Byte-integrity inventory for retained evidence and the report. Not an authentication signature, raw HTTP archive, complete history or verified chain proof.',
    clockPolicy: 'Provider-reported 2026-11-28 head times are not authenticated acquisition timestamps or verified current state. The 2026-11-17 draft reference label does not establish a provider clock error.',
    files: paths.map((path) => {
      const bytes = readFileSync(resolve(ROOT, path));
      return { path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
    }),
  });
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = buildWaxWalletAudit({ check: process.argv.includes('--check') });
  console.log(`${result.account}: ${result.rowCount} supplied rows; incoming ${result.totals.incomingWAX}, outgoing ${result.totals.outgoingWAX}, net change ${result.totals.netChangeWAX} WAX. This is not a current balance.`);
}
