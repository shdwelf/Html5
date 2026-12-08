#!/usr/bin/env node
/** Offline, draft-only banking addendum. No network, account validation or filings. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { zipSync } from 'fflate';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const DIRECTORY = 'docs/business-structure-pack';
export const DOCUMENTS = Object.freeze([
  'documents/04-ach-banking-checklist.md',
  'documents/05-calpers-direct-deposit-worksheet.md',
]);
const ENTITY_IDS = ['cayman-company', 'us-manufacturing-corporation', 'hosting-llc', 'pcb-association-c6', 'chess-social-club-c7'];
const SOURCE_IDS = ['FED-ACH', 'TCH-EPN', 'TCH-EPN-FAQ', 'NACHA-ABOUT', 'CALPERS-DD', 'CALPERS-DD-FORM'];
const ATTEMPT_IDS = ['FED-ROUTING-LOOKUP'];
const TOOL = 'tools/business-pack/build-banking-addendum.mjs';
export const sha256 = data => createHash('sha256').update(data).digest('hex');
const jsonBytes = data => Buffer.from(JSON.stringify(data, null, 2) + '\n');
const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function validatePolicy(policy, registry) {
  requireThat(policy.schema === 1 && policy.status === 'draft-only' && policy.complete_business_pack === false, 'Draft-only, incomplete-pack status required');
  requireThat(policy.decision_basis?.includes('ach-all'), 'Explicit ach-all decision required');
  const standard = policy.standard;
  requireThat(standard?.required_capability === 'verified-account-level-ACH-credit-receipt', 'Account-level ACH credit receipt required');
  requireThat(same(standard.permitted_operators, ['FedACH', 'EPN']), 'Both interoperable ACH operators must remain permitted');
  for (const key of ['direct_chips_participation_required', 'direct_epn_participation_required', 'clearing_house_ownership_required', 'wire_instructions_alone_satisfy_ach', 'bank_brand_alone_satisfies_entity_or_product_match', 'account_opening_or_payer_acceptance_guaranteed', 'ach_origination_inferred_from_receiving_capability']) {
    requireThat(standard[key] === false, `Unsupported bank requirement/approval: ${key}`);
  }
  requireThat(standard.documented_indirect_access_allowed === true, 'Documented authorized indirect access remains permitted');
  requireThat(Array.isArray(policy.entities) && same(policy.entities.map(e => e.id), ENTITY_IDS), 'All five distinct entities required');
  for (const entity of policy.entities) {
    requireThat(same(Object.keys(entity).sort(), ['assessment_status', 'description', 'id', 'requires_ach_credit_receipt']), `No hidden entity-specific exception: ${entity.id}`);
    requireThat(entity.requires_ach_credit_receipt === true && entity.assessment_status === 'unassessed', `Entity is not assessed or exempt from ACH checks: ${entity.id}`);
  }
  requireThat(Array.isArray(policy.independent_gates) && policy.independent_gates.length === 8 && policy.independent_gates.every(g => typeof g === 'string' && g.trim()), 'Independent account gates required');
  requireThat(policy.qualified_account_count === 0 && Array.isArray(policy.bank_assessments) && policy.bank_assessments.length === 0, 'No qualified bank/account evidence has been supplied');
  const personal = policy.personal_retirement;
  requireThat(personal?.separate_from_entity_banking === true && personal.case_data_included === false && personal.bank_rejection_reason_verified === false && personal.entity_accounts_are_personal_pension_workarounds === false && personal.worksheet === DOCUMENTS[1], 'Keep personal retirement separate; no verified case or entity workaround');
  requireThat(same(Object.keys(personal).sort(), ['bank_rejection_reason_verified', 'case_data_included', 'entity_accounts_are_personal_pension_workarounds', 'separate_from_entity_banking', 'worksheet']), 'Do not add private customer case data');
  requireThat(same(policy.documents, DOCUMENTS), 'Only the two explicitly scoped draft documents are included');
  requireThat(same(policy.source_ids, SOURCE_IDS) && same(policy.access_attempt_source_ids, ATTEMPT_IDS), 'Bounded banking sources and failed attempt must stay distinct');
  requireThat(registry.schema === 1 && Array.isArray(registry.sources), 'Source register required');
  const sources = new Map(registry.sources.map(s => [s.id, s]));
  requireThat(sources.size === registry.sources.length, 'Source IDs must be unique');
  for (const id of [...SOURCE_IDS, ...ATTEMPT_IDS]) {
    const source = sources.get(id);
    requireThat(source && typeof source.review_scope === 'string' && source.review_scope.trim() && source.finding?.trim(), `Missing source/scope: ${id}`);
    const url = new URL(source.url);
    requireThat(url.protocol === 'https:' && !url.username && !url.password, `Official HTTPS source link required: ${id}`);
    requireThat(source.independent_retrieval_timestamp === null, `Do not invent an independent retrieval timestamp: ${id}`);
    if (ATTEMPT_IDS.includes(id)) {
      requireThat(source.status === 'access-failed' && same(source.chunks_reviewed, []), `An access failure is not reviewed directory evidence: ${id}`);
    } else {
      requireThat(source.status.startsWith('primary-') && Array.isArray(source.chunks_reviewed) && source.chunks_reviewed.length > 0, `Reviewed public-source scope required: ${id}`);
    }
  }
  return sources;
}

export function escapeHTML(text) {
  return String(text).replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Authored subset only: headings, paragraphs, lists, tables, code, bold, HTTPS links. Raw HTML is text. */
function inline(text) {
  let result = '', position = 0;
  const tokens = /\[([^\]\n]+)\]\(([^\s)]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`/gu;
  for (const match of text.matchAll(tokens)) {
    result += escapeHTML(text.slice(position, match.index));
    if (match[1] !== undefined) {
      let url;
      try { url = new URL(match[2]); } catch { /* unsupported link stays literal text */ }
      result += url?.protocol === 'https:' && !url.username && !url.password
        ? `<a href="${escapeHTML(url.href)}" rel="noreferrer noopener">${escapeHTML(match[1])}</a>`
        : escapeHTML(match[0]);
    } else if (match[3] !== undefined) result += `<strong>${escapeHTML(match[3])}</strong>`;
    else result += `<code>${escapeHTML(match[4])}</code>`;
    position = match.index + match[0].length;
  }
  return result + escapeHTML(text.slice(position));
}

export function renderMarkdown(markdown) {
  const lines = markdown.replace(/\r\n/gu, '\n').split('\n');
  const cells = line => line.trim().replace(/^\|/u, '').replace(/\|$/u, '').split('|').map(s => s.trim());
  const block = line => /^(?:#{1,4} |[-*] |```|\|)/u.test(line);
  const output = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const heading = /^(#{1,4}) (.+)$/u.exec(line);
    if (heading) {
      const level = heading[1].length + 1;
      output.push(`<h${level}>${inline(heading[2])}</h${level}>`); i++; continue;
    }
    if (line.startsWith('```')) {
      const code = []; i++;
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
      requireThat(i < lines.length, 'Unclosed authored code fence');
      output.push(`<pre><code>${escapeHTML(code.join('\n'))}</code></pre>`); i++; continue;
    }
    if (line.startsWith('|') && lines[i + 1]?.startsWith('|') && cells(lines[i + 1]).every(c => /^:?-{3,}:?$/u.test(c))) {
      const headers = cells(line), rows = []; i += 2;
      while (i < lines.length && lines[i].startsWith('|')) {
        const row = cells(lines[i++]);
        requireThat(row.length === headers.length, 'Authored table column mismatch');
        rows.push(`<tr>${row.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`);
      }
      output.push(`<table><thead><tr>${headers.map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`);
      continue;
    }
    if (/^[-*] /u.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*] /u.test(lines[i])) {
        const item = lines[i++].slice(2);
        items.push(item.startsWith('[ ] ') ? `<li class="check">&#x2610; ${inline(item.slice(4))}</li>` : `<li>${inline(item)}</li>`);
      }
      output.push(`<ul>${items.join('')}</ul>`); continue;
    }
    const paragraph = [line]; i++;
    while (i < lines.length && lines[i].trim() && !block(lines[i])) paragraph.push(lines[i++]);
    output.push(`<p>${inline(paragraph.join(' '))}</p>`);
  }
  return output.join('\n');
}

const STYLE = `
:root{color-scheme:light;--ink:#182d40;--muted:#506376;--line:#d8e2e9;--teal:#08786f}*{box-sizing:border-box}body{margin:0;background:#edf2f5;color:var(--ink);font:16px/1.65 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{max-width:1000px;margin:40px auto;background:#fff;padding:42px 54px;box-shadow:0 10px 40px #10263612}.eyebrow{color:var(--teal);font-weight:750;font-size:12px;letter-spacing:.13em;text-transform:uppercase}h1{font-size:38px;line-height:1.15;margin:12px 0 18px;letter-spacing:-.025em}h2{font-size:27px;line-height:1.3;margin:0 0 18px}h3{font-size:19px;line-height:1.4;margin:28px 0 10px}p{margin:12px 0}strong{font-weight:700}a{color:#096a9b;text-underline-offset:3px;overflow-wrap:anywhere}.notice{background:#f0f7f5;border-left:4px solid var(--teal);padding:14px 18px}.status{display:flex;gap:10px;flex-wrap:wrap;margin:22px 0}.status span{border:1px solid var(--line);padding:5px 10px;border-radius:5px;font-size:13px;font-weight:650}nav{border-block:1px solid var(--line);padding:14px 0;margin:24px 0}nav a{margin-right:20px}article{padding-top:18px;margin-top:25px;border-top:2px solid var(--line)}li{margin:9px 0}li.check{list-style:none;margin-left:-1.2em}table{width:100%;border-collapse:collapse;font-size:13px;line-height:1.5;margin:18px 0}th,td{padding:10px;border:1px solid var(--line);text-align:left;vertical-align:top}th{background:#f1f5f7}code{font:13px/1.5 ui-monospace,monospace;overflow-wrap:anywhere}pre{white-space:pre-wrap}.source{border-top:1px solid var(--line);padding:14px 0;font-size:13px}.source h3{margin:4px 0;font-size:15px}.muted,footer{color:var(--muted);font-size:13px}footer{margin-top:30px;border-top:1px solid var(--line);padding-top:16px}@media(max-width:650px){main{margin:0;padding:24px 20px;box-shadow:none}h1{font-size:30px}table{font-size:11px}th,td{padding:6px}}@page{size:A4;margin:16mm 14mm 17mm}@media print{body{background:white;font:10pt/1.5 system-ui,sans-serif}main{max-width:none;margin:0;padding:0;box-shadow:none}h1{font-size:25pt}h2{font-size:18pt}h3{font-size:12pt;break-after:avoid}h2,h4{break-after:avoid}article{break-before:page;border:0;padding-top:0}nav,.print-help{display:none}.notice{background:none;border:1px solid var(--line);border-left:3px solid var(--teal)}p,li{orphans:3;widows:3}tr{break-inside:avoid}thead{display:table-header-group}a{color:inherit}table{font-size:8pt}.source{break-inside:avoid}footer{font-size:8pt}}
`;

function renderHTML(policy, documents, selectedSources) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>Draft ACH Banking Addendum — Entity Checklist &amp; CalPERS Worksheet</title><style>${STYLE}</style></head>
<body><main><header><div class="eyebrow">Draft only · Banking addendum</div><h1>ACH banking, without the CHIPS-only restriction.</h1><p>One account-level verification standard for all five proposed entities, plus a separate blank personal CalPERS worksheet.</p><div class="status"><span>5 separate entities</span><span>0 qualified accounts</span><span>No nonprofit exception</span></div><div class="notice"><strong>Not the complete formation pack.</strong> No bank application, adopted resolution, tax approval or verified pension case. Complete placeholders privately and obtain the relevant professional review.</div><p class="print-help muted">Offline printable document: use your browser’s Print / Save as PDF. This file has no scripts, input fields or remote assets.</p></header>
<nav aria-label="Contents"><a href="#entity-banking">Entity banking checklist</a><a href="#calpers">CalPERS worksheet</a><a href="#sources">Source scope</a></nav>
${documents.map((d, i) => `<article id="${i === 0 ? 'entity-banking' : 'calpers'}">${renderMarkdown(d)}</article>`).join('\n')}
<article id="sources"><h2>Selected public sources and limits</h2><p>Six successfully read official public sources and one failed access attempt. No bank-specific routing lookup or legal as-of certification. These scope notes are not an independently timestamped archive.</p>
${selectedSources.map(s => `<section class="source"><div class="eyebrow">${escapeHTML(s.id)} · ${escapeHTML(s.status)}</div><h3><a href="${escapeHTML(s.url)}" rel="noreferrer noopener">${escapeHTML(s.title)}</a></h3><p>${escapeHTML(s.review_scope)}</p><p>${escapeHTML(s.finding)}</p></section>`).join('\n')}
</article><footer>Blank draft templates only. Keep customer identifiers, KYC material and private bank/benefit correspondence out of this repository. The selected ACH standard does not establish account eligibility, successful payment or professional approval. All ${policy.entities.length} entity assessments remain unassessed.</footer></main></body></html>\n`;
}

export function buildArtifacts(root = ROOT) {
  const directory = join(root, DIRECTORY);
  const read = path => readFileSync(join(directory, path));
  const policy = JSON.parse(read('banking-policy.json'));
  const registry = JSON.parse(read('sources.json'));
  const sources = validatePolicy(policy, registry);
  const sourceSubset = {
    schema: 1,
    scope: 'Banking addendum only: six successfully read official public sources and one failed directory-access attempt. No bank-specific lookup, case evidence, independent retrieval timestamp or current-law legal opinion.',
    sources: [...policy.source_ids, ...policy.access_attempt_source_ids].map(id => sources.get(id)),
  };
  const documents = DOCUMENTS.map(path => read(path).toString('utf8'));
  const html = Buffer.from(renderHTML(policy, documents, sourceSubset.sources));
  const sourceBytes = jsonBytes(sourceSubset);
  const bundleReadme = `# Draft ACH banking addendum\n\nDRAFT ONLY — not the full formation/business document pack. No bank/case approval, executed instrument, application or message submission. Complete placeholders privately and obtain professional review.\n\nThe selected standard is verified account-level ACH receipt through FedACH or EPN for all five proposed entities, including both separate nonprofits. The earlier direct-CHIPS requirement is superseded; direct EPN participation and Clearing House ownership are not required either. All account assessments remain unassessed.\n\n- [Entity ACH checklist and draft inquiry](documents/04-ach-banking-checklist.md)\n- [Separate blank CalPERS worksheet and draft messages](documents/05-calpers-direct-deposit-worksheet.md)\n- [Printable offline HTML](banking-addendum.html) — use browser Print / Save as PDF.\n- [Machine-readable policy](banking-policy.json)\n- [Selected public-source notes](banking-sources.json) — six read sources and one failed access attempt, not bank-specific evidence.\n- SHA256SUMS.txt covers the other six files in this directory.\n\nKeep customer identifiers, banking/benefit documents, signatures and KYC material out of public repositories. Personal pension receipts are separate from entity receipts; no rejection cause is established here. This bundle contains only public sources and blank templates, with no private case information.\n`;
  const payloads = new Map([
    ['README.md', Buffer.from(bundleReadme)], ['banking-policy.json', read('banking-policy.json')],
    ['banking-sources.json', sourceBytes], ['banking-addendum.html', html],
    ...DOCUMENTS.map(path => [path, read(path)]),
  ]);
  const sums = [...payloads].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([path, bytes]) => `${sha256(bytes)}  ${path}\n`).join('');
  payloads.set('SHA256SUMS.txt', Buffer.from(sums));
  const zipInput = {};
  for (const [path, bytes] of [...payloads].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    zipInput[`banking-addendum/${path}`] = [bytes, { level: 9, mtime: new Date(1980, 0, 1, 0, 0, 0) }];
  }
  const files = new Map([
    ['banking-addendum.html', html], ['banking-sources.json', sourceBytes], ['banking-addendum.zip', Buffer.from(zipSync(zipInput))],
  ]);
  const inputPaths = [TOOL, ...['README.md', 'banking-policy.json', 'sources.json', ...DOCUMENTS].map(path => `${DIRECTORY}/${path}`)];
  const manifest = {
    schema: 1, scope: 'Draft banking addendum only, not the full business/formation pack.',
    complete_business_pack: false, bank_account_or_retirement_case_approved: false,
    qualified_accounts: 0, entity_assessments: 5, individual_markdown_documents: 2,
    selected_reviewed_public_sources: 6, failed_directory_access_attempts: 1,
    zip_members: [...payloads.keys()].sort().map(path => `banking-addendum/${path}`),
    inputs: inputPaths.map(path => { const bytes = readFileSync(join(root, path)); return { path, bytes: bytes.length, sha256: sha256(bytes) }; }),
    files: [...files].map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: sha256(bytes) })),
  };
  files.set('banking-delivery-manifest.json', jsonBytes(manifest));
  return files;
}

export function checkArtifacts(files, directory) {
  return [...files].flatMap(([path, bytes]) => !existsSync(join(directory, path)) ? [`${path}:missing`] : Buffer.compare(readFileSync(join(directory, path)), bytes) ? [`${path}:stale`] : []);
}

function main(args) {
  let check = false, out = join(ROOT, DIRECTORY);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--check') check = true;
    else if (args[i] === '--out' && args[i + 1] && !args[i + 1].startsWith('--')) out = resolve(args[++i]);
    else throw new Error(`Unknown or incomplete argument: ${args[i]}`);
  }
  const files = buildArtifacts();
  if (check) {
    const failures = checkArtifacts(files, out);
    requireThat(failures.length === 0, `Banking addendum needs rebuilding:\n${failures.join('\n')}`);
    console.log('Draft banking addendum: 4 outputs fresh; no bank/case approval inferred.');
  } else {
    for (const [path, bytes] of files) { mkdirSync(dirname(join(out, path)), { recursive: true }); writeFileSync(join(out, path), bytes); }
    console.log('Built draft banking addendum: 2 Markdown templates, 7 ZIP members, 4 outputs; full business pack incomplete.');
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
