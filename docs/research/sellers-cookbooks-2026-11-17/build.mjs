#!/usr/bin/env node
/** Standalone research reader. Built-ins only; does not fetch, send, or edit any book. */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const esc = (value) => String(value).replace(/[&<>"']/gu, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const slug = (value) => value.toLowerCase().replace(/[^a-z0-9\s-]/gu, '').trim().replace(/\s+/gu, '-');
function href(value) {
  assert.ok(/^(?:https:\/\/|#[\w-]+$|[\w./-]+(?:#[\w-]+)?$)/u.test(value) && !value.startsWith('//'), `Unsafe link: ${value}`);
  return esc(value);
}
const link = (url, label) => `<a href="${href(url)}">${esc(label)}</a>`;

// The deliberately small Markdown subset used by report.md; raw HTML is never passed through.
export function inline(value) {
  const parts = []; let pos = 0;
  for (const match of value.matchAll(/`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/gu)) {
    parts.push(esc(value.slice(pos, match.index)));
    parts.push(match[1] !== undefined ? `<code>${esc(match[1])}</code>` : match[2] !== undefined ? link(match[3], match[2]) : `<strong>${esc(match[4])}</strong>`);
    pos = match.index + match[0].length;
  }
  return parts.join('') + esc(value.slice(pos));
}
export function renderReport(markdown) {
  const lines = markdown.split('\n'), html = [];
  const boundary = (line) => /^(?:#{1,6} |\||> |- |\d+\. )/u.test(line);
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('# ')) { i++; continue; } // the document's one h1 is in the reader masthead
    const heading = line.match(/^(#{2,6}) (.+)$/u);
    if (heading) { html.push(`<h${heading[1].length} id="${slug(heading[2])}">${inline(heading[2])}</h${heading[1].length}>`); i++; continue; }
    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++].trim().slice(1, -1).split('|').map((x) => x.trim()));
      assert.ok(rows.length > 2 && rows[1].every((x) => /^:?-+:?$/u.test(x)), 'Malformed report table');
      html.push(`<div class="table-wrap" tabindex="0" role="region" aria-label="Research table"><table><thead><tr>${rows[0].map((x) => `<th scope="col">${inline(x)}</th>`).join('')}</tr></thead><tbody>${rows.slice(2).map((row) => `<tr>${row.map((x) => `<td>${inline(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (line.startsWith('> ')) {
      const text = [];
      while (i < lines.length && lines[i].startsWith('> ')) text.push(lines[i++].slice(2));
      html.push(`<blockquote><p>${inline(text.join(' '))}</p></blockquote>`); continue;
    }
    if (/^(?:- |\d+\. )/u.test(line)) {
      const ordered = /^\d/u.test(line), marker = ordered ? /^\d+\. /u : /^- /u, items = [];
      while (i < lines.length && marker.test(lines[i])) items.push(`<li>${inline(lines[i++].replace(marker, ''))}</li>`);
      html.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`); continue;
    }
    const text = [line]; i++;
    while (i < lines.length && lines[i].trim() && !boundary(lines[i])) text.push(lines[i++]);
    html.push(`<p>${inline(text.join(' '))}</p>`);
  }
  return html.join('\n');
}

function locationText(recipe) {
  const at = recipe.source_location;
  return at.printed_page ? `Printed p. ${at.printed_page}. ${at.basis}.` : `Contents entry starts at printed p. ${at.contents_entry_starts_at_printed_page}; standalone extract PDF pp. ${at.standalone_pdf_pages}. ${at.basis}.`;
}
const mdCell = (text) => String(text).replace(/\|/gu, '\\|').replace(/\n/gu, ' ');

export function validate(sources, recipes, searches, receipt) {
  const ids = (items) => new Set(items.map((x) => x.id));
  for (const list of [sources.sources, sources.works, recipes.recipes, searches.queries]) assert.equal(ids(list).size, list.length, 'Duplicate evidence ID');
  const sourceIds = ids(sources.sources), workIds = ids(sources.works);
  assert.equal(sources.reference_date, recipes.reference_date);
  assert.equal(sources.reference_date, searches.reference_date);
  assert.equal(sources.reference_date, receipt.reference_date);
  assert.equal(sources.sellers_cookbook.title, null, 'Update the report explicitly if a Sellers edition is established');
  assert.equal(sources.sellers_cookbook.recipe_page_verified, false);
  assert.equal(receipt.direct_gutenberg_fetch_succeeded, false);
  assert.equal(receipt.visual_page_collation, false);
  for (const work of sources.works) for (const id of work.source_ids) assert.ok(sourceIds.has(id), `Missing work source ${id}`);
  for (const recipe of recipes.recipes) {
    assert.ok(workIds.has(recipe.work_id));
    assert.ok(recipe.ingredients.length && recipe.procedure_summary.length && recipe.editorial_notes.length);
    assert.ok(recipe.contributor_credit && recipe.source_location.basis && recipe.status && recipe.yield);
    assert.equal(recipe.sellers_connection_established, false);
    assert.equal(recipe.hewitt_connection_established, false);
    for (const id of recipe.source_ids) assert.ok(sourceIds.has(id), `Missing recipe source ${id}`);
  }
  return true;
}

export async function build({ check = false } = {}) {
  const json = async (name) => JSON.parse(await readFile(join(HERE, name), 'utf8'));
  const [sources, recipes, searches, receipt, report] = await Promise.all([
    json('source-register.json'), json('recipe-register.json'), json('search-log.json'), json('mirror-receipt.json'), readFile(join(HERE, 'report.md'), 'utf8'),
  ]);
  validate(sources, recipes, searches, receipt);
  const workById = new Map(sources.works.map((work) => [work.id, work]));
  const sourceById = new Map(sources.sources.map((source) => [source.id, source]));
  const historical = recipes.recipes.filter((r) => r.work_id !== 'W03').length;
  const sourceLinks = (ids) => ids.map((id) => link(`#${id}`, id)).join(' · ');
  const mdSources = (ids) => ids.map((id) => `[${id}](${sourceById.get(id).url})`).join(', ');
  const cards = recipes.recipes.map((recipe) => {
    const work = workById.get(recipe.work_id);
    return `<article class="recipe-card" id="${recipe.id}">
<div class="card-top"><span class="eyebrow">${esc(recipe.id)} / ${recipe.work_id === 'W03' ? 'Published school team' : 'Historical California'}</span><span class="tag">${recipe.work_id === 'W03' ? 'Six-serving home version' : 'Documentary · untested'}</span></div>
<h3>${esc(recipe.title)}</h3><p class="credit">${esc(recipe.contributor_credit)}</p>
<p class="work">${link(`#${work.id}`, work.title)} · ${esc(work.publication_date_display)}</p>
<p class="evidence">${esc(locationText(recipe))} <strong>No Sellers or Hewitt connection established.</strong></p>
<p class="yield"><strong>Yield:</strong> ${esc(recipe.yield)}</p>
<div class="recipe-grid"><section aria-labelledby="${recipe.id}-ingredients"><h4 id="${recipe.id}-ingredients">Ingredient record</h4><ul class="ingredients">${recipe.ingredients.map((x) => `<li><b>${esc(x.quantity)}</b><span>${esc(x.item)}</span></li>`).join('')}</ul></section>
<section aria-labelledby="${recipe.id}-method"><h4 id="${recipe.id}-method">${recipe.work_id === 'W03' ? 'Method · newly worded summary' : 'What the printed recipe describes'}</h4>${recipe.procedure_summary.map((x) => `<p>${esc(x)}</p>`).join('')}</section></div>
<aside class="editor-note"><h4>Before this goes to print</h4><ul>${recipe.editorial_notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="status"><strong>Evidence status:</strong> ${esc(recipe.status)}.</p></aside>
<p class="card-links">${link(recipe.source_url, 'Source / page navigation')}${recipe.alternate_source_url ? ' · ' + link(recipe.alternate_source_url, 'Cross-check source') : ''} · Evidence: ${sourceLinks(recipe.source_ids)}</p>
</article>`;
  }).join('\n');
  const sampler = `# Published recipe sampler — working source cards\n\nReference date: ${recipes.reference_date}.\n\n**${recipes.recipes.length} candidates: ${historical} historical California entries and ${recipes.recipes.length - historical} published school-team home recipes. No Sellers or Hewitt-family connection has been established for any of them.**\n\n${recipes.editorial_policy}\n\nRead the [investigation report](report.md), [source register](source-register.json) and [standalone reader](index.html) alongside these cards.\n\n` + recipes.recipes.map((recipe) => {
    const work = workById.get(recipe.work_id);
    return `## ${recipe.id} — ${recipe.title}\n\n**Published in:** ${work.creator}. ${work.title}. ${work.publication_date_display}.\n\n**Recipe credit:** ${recipe.contributor_credit}.\n\n**Source location:** ${locationText(recipe)}\n\n**Evidence status:** ${recipe.status}.\n\n**Connection:** none established to Sellers Elementary or the Hewitt family.\n\n**Yield:** ${recipe.yield}.\n\n| Quantity | Ingredient |\n| --- | --- |\n${recipe.ingredients.map((x) => `| ${mdCell(x.quantity)} | ${mdCell(x.item)} |`).join('\n')}\n\n### ${recipe.work_id === 'W03' ? 'Method — newly worded summary' : 'What the printed recipe describes'}\n\n${recipe.procedure_summary.join('\n\n')}\n\n### Before publication\n\n${recipe.editorial_notes.map((x) => `- ${x}`).join('\n')}\n\n[Source / page navigation](${recipe.source_url})${recipe.alternate_source_url ? ` · [Cross-check source](${recipe.alternate_source_url})` : ''}. Evidence: ${mdSources(recipe.source_ids)}.\n`;
  }).join('\n---\n\n');
  const works = sources.works.map((work) => `<article class="work-entry" id="${work.id}"><span class="eyebrow">${esc(work.id)} · ${work.id === 'W04' ? 'Restricted / separate unverified lead' : 'Published source'}</span><h3>${esc(work.title)}</h3><p>${esc(work.creator)}. ${esc(work.publication_date_display)}.</p><p><strong>Edition:</strong> ${esc(work.edition_consulted ?? 'Catalog-level identification only; no recipe page verified.')}</p><p><strong>Access:</strong> ${esc(work.access)}.</p><p><strong>Reuse:</strong> ${esc(work.rights)}</p><p>Evidence: ${sourceLinks(work.source_ids)}</p></article>`).join('\n');
  const queries = searches.queries.map((query) => `<article class="query-entry" id="${query.id}"><h3><span class="source-id">${esc(query.id)}</span> ${esc(query.service)}</h3>${query.query ? `<p class="query">${esc(query.query)}</p>` : ''}<p>${esc(query.outcome)}</p><p class="evidence">${esc(query.method)} · ${esc(query.evidence_level)}${query.url ? ' · ' + link(query.url, 'Recorded route') : ' · Exact endpoint not retained / not applicable'}</p></article>`).join('\n');
  const bibliography = sources.sources.map((source) => `<li id="${source.id}"><h3><span class="source-id">${esc(source.id)}</span> ${link(source.url, source.title)}</h3><p class="evidence">${esc(source.method)}${source.publication_date ? ' · Published ' + esc(source.publication_date) : ''}</p><p>${esc(source.finding)}</p></li>`).join('\n');
  const nav = [
    ['findings', '01', 'What is established'], ['the-sellers-trail', '02', 'The Sellers trail'], ['separate-lead-the-national-pta-cookbook-1968', '03', 'Separate Duarte lead'], ['published-recipes-for-the-book', '04', 'Published materials'], ['recipe-sampler', '05', `${recipes.recipes.length} recipe cards`], ['search-notebook', '06', 'Metasearch notebook'], ['next-retrieval-steps', '07', 'What to request next'], ['bibliography', '08', 'Sources & editions'],
  ].map(([id, num, title]) => `<a href="#${id}"><span>${num}</span>${esc(title)}</a>`).join('');
  const css = `
:root{color-scheme:light;--paper:#f7f4ec;--card:#fffdf8;--ink:#263b32;--muted:#52655a;--line:#d5d9c9;--accent:#94602e;--soft:#ebece1;--warn:#f6ecd9}
*{box-sizing:border-box}html{scroll-padding-top:1.5rem}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.75 Georgia,'Times New Roman',serif;overflow-wrap:anywhere}a{color:inherit;text-decoration-color:#849484;text-underline-offset:.18em}a:hover{color:#7d4c24}a:focus-visible,.table-wrap:focus-visible{outline:3px solid #a2662e;outline-offset:5px}a,code{overflow-wrap:anywhere}h1,h2,h3,h4,p,ul,ol{margin-top:0}h1,h2,h3,h4{line-height:1.22}h1{font-size:clamp(2.5rem,5.3vw,4.5rem);letter-spacing:-.04em;font-weight:500;max-width:15ch;margin-bottom:1.3rem}h2{font-size:1.9rem;letter-spacing:-.025em;margin:3.6rem 0 1.2rem;padding-top:1.4rem;border-top:1px solid var(--line)}h3{font-size:1.3rem;font-weight:500;margin:1.8rem 0 .7rem}h4{font:700 .75rem/1.4 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.09em;margin-bottom:.8rem}p{margin-bottom:1rem}li{padding-left:.2rem;margin-bottom:.5rem}code{font:.82em/1.6 ui-monospace,monospace;background:#e9ecdf;padding:.12em .25em;border-radius:3px}strong{font-weight:700}blockquote{margin:1.5rem 0;border-left:3px solid var(--accent);padding:1rem 1.3rem;background:var(--card)}blockquote p:last-child{margin-bottom:0}.skip{position:absolute;left:1rem;top:-5rem;background:var(--ink);color:white;padding:.8rem;z-index:2}.skip:focus{top:.5rem}
.masthead{padding:1.4rem clamp(1.1rem,4vw,4rem);display:flex;justify-content:space-between;gap:1rem;border-bottom:1px solid var(--line);font:600 .69rem/1.5 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase}.brand{display:flex;align-items:center;gap:.7rem}.brand-mark{font:1.5rem/1 Georgia,serif;color:var(--accent)}.date{color:var(--muted);text-align:right}.layout{max-width:1460px;margin:0 auto;display:grid;grid-template-columns:245px minmax(0,1fr);gap:4.5rem;padding:0 clamp(1.2rem,4vw,4rem)}.rail{padding-top:3rem}.rail-inner{position:sticky;top:2rem}.eyebrow{font:600 .67rem/1.6 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.14em;color:var(--muted)}.rail nav{margin:1.5rem 0 2rem;display:flex;flex-direction:column}.rail nav a{padding:.7rem 0;border-bottom:1px solid var(--line);display:grid;grid-template-columns:2rem minmax(0,1fr);gap:.4rem;text-decoration:none;font:500 .79rem/1.55 system-ui,sans-serif}.rail nav a span{font:italic .9rem/1.3 Georgia,serif;color:var(--accent)}.rail-note{font:.75rem/1.7 system-ui,sans-serif;color:var(--muted)}main{min-width:0;max-width:940px;padding-bottom:4rem}.hero{padding:3rem 0 1.7rem}.hero .eyebrow{display:block;margin-bottom:1.6rem}.dek{font-size:1.2rem;line-height:1.65;max-width:49ch;color:var(--muted)}.tag{border:1px solid #c5c8b9;border-radius:3px;padding:.25rem .6rem;display:inline-block;font:600 .63rem/1.5 system-ui,sans-serif;color:var(--muted);letter-spacing:.045em}.status-banner{padding:1rem 1.2rem;border-left:3px solid var(--accent);background:var(--warn);font:.83rem/1.75 system-ui,sans-serif}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem;margin:1.7rem 0}.metric{border-top:1px solid var(--line);padding-top:.7rem}.metric b{display:block;font:400 2rem/1.1 Georgia,serif}.metric span{font:.71rem/1.6 system-ui,sans-serif;color:var(--muted)}.file-links{display:flex;flex-wrap:wrap;gap:.4rem 1rem;font:.76rem/1.6 system-ui,sans-serif}.report>p:first-child{font:.75rem/1.8 system-ui,sans-serif;color:var(--muted)}.table-wrap{max-width:100%;overflow:auto;border:1px solid var(--line);border-radius:4px;margin:1.5rem 0;background:var(--card)}table{width:100%;border-collapse:collapse;text-align:left;font:.78rem/1.6 system-ui,sans-serif}th,td{padding:.85rem 1rem;border-bottom:1px solid var(--line);vertical-align:top;min-width:8rem}th{font-weight:650;background:var(--soft)}tr:last-child td{border-bottom:none}
.recipe-index{columns:2;column-gap:2rem;padding-left:1.3rem;font:.88rem/1.6 system-ui,sans-serif}.recipe-index li{break-inside:avoid}.recipe-card{background:var(--card);border:1px solid var(--line);border-top:3px solid #a6ac97;border-radius:4px;padding:1.7rem;margin:1.5rem 0 2rem;scroll-margin-top:1.5rem}.card-top{display:flex;flex-wrap:wrap;gap:.6rem 1rem;align-items:center;justify-content:space-between}.recipe-card h3{font-size:2rem;letter-spacing:-.025em;margin:1.1rem 0 .75rem}.credit{font:.85rem/1.7 system-ui,sans-serif}.work{font-size:.9rem;color:var(--muted)}.evidence{font:.73rem/1.7 system-ui,sans-serif;color:var(--muted)}.yield{font:.8rem/1.6 system-ui,sans-serif;border-top:1px solid var(--line);padding-top:1rem;margin-top:1.1rem}.recipe-grid{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:2rem;font-size:.94rem}.recipe-grid section{min-width:0}.ingredients{padding:0;list-style:none;font:.78rem/1.65 system-ui,sans-serif}.ingredients li{display:grid;grid-template-columns:minmax(5rem,.8fr) minmax(0,1.3fr);gap:.8rem;border-bottom:1px solid #e6e6da;padding:.5rem 0;margin:0}.ingredients b{font-weight:600}.editor-note{background:#f0f1e7;padding:1.1rem 1.2rem;margin-top:1.3rem;font:.77rem/1.75 system-ui,sans-serif}.editor-note ul{padding-left:1rem;margin-bottom:.8rem}.editor-note h4{color:#5c613f}.editor-note .status{margin-bottom:0}.card-links{font:.73rem/1.7 system-ui,sans-serif;margin:1.1rem 0 0}.work-entry,.query-entry{padding:1rem 0;border-bottom:1px solid var(--line)}.work-entry h3{font-size:1.35rem;margin-top:.5rem}.work-entry p,.query-entry p{font-size:.88rem}.query-entry h3{font:600 .84rem/1.6 system-ui,sans-serif;margin:0 0 .5rem}.source-id{font:500 .7rem/1.4 ui-monospace,monospace;background:var(--soft);padding:.15rem .35rem;margin-right:.5rem}.query{font:italic .9rem/1.6 Georgia,serif!important;color:var(--muted)}.sources{list-style:none;padding:0}.sources>li{padding:1.1rem 0;border-bottom:1px solid var(--line);margin:0}.sources h3{font:600 .83rem/1.65 system-ui,sans-serif;margin:0 0 .5rem}.sources p{font-size:.85rem;margin-bottom:.5rem}.receipt{background:var(--soft);padding:1.2rem;font-size:.85rem;margin:1.5rem 0}.footer{font:.73rem/1.8 system-ui,sans-serif;color:var(--muted);border-top:1px solid var(--line);padding-top:1.5rem;margin-top:3rem}
@media(max-width:1100px){.layout{gap:2.5rem;grid-template-columns:205px minmax(0,1fr)}.recipe-grid{gap:1.2rem}.ingredients li{grid-template-columns:minmax(4.6rem,.75fr) minmax(0,1.25fr)}}
@media(max-width:820px){.layout{display:block;max-width:760px}.rail{padding-top:1.2rem}.rail-inner{position:static}.rail nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 1rem;margin:.5rem 0 0}.rail-note,.rail .eyebrow{display:none}.hero{padding-top:2rem}.hero .eyebrow{margin-bottom:1rem}.masthead{padding:1rem 1.2rem}.date{max-width:12rem}h2{font-size:1.65rem}}
@media(max-width:560px){body{font-size:16px;line-height:1.75}.recipe-grid{display:block}.recipe-grid section+section{margin-top:1.5rem}.recipe-card{padding:1.1rem}.recipe-card h3{font-size:1.75rem}.recipe-index{columns:1}.metrics{gap:.8rem}.metric span{font-size:.65rem}.dek{font-size:1.05rem}.status-banner{padding:.85rem 1rem}.brand{max-width:11rem}.masthead{letter-spacing:.08em;font-size:.58rem}.rail nav a{font-size:.68rem;grid-template-columns:1.4rem minmax(0,1fr)}h1{font-size:2.75rem}}
@media print{body{background:white;color:#111;font-size:10pt;line-height:1.5}.masthead{padding:0 0 .2in}.layout{display:block;padding:0;max-width:none}.rail,.skip,.file-links{display:none}main{max-width:none;padding:0}.hero{padding:1rem 0}h1{font-size:30pt;max-width:none}h2{break-after:avoid;margin-top:1.5rem;font-size:20pt}h3,h4{break-after:avoid}.recipe-card{border:1px solid #ccc;padding:1rem;break-before:page}.recipe-grid{display:block}.recipe-grid section+section{margin-top:1rem}.ingredients li{grid-template-columns:8rem minmax(0,1fr);break-inside:avoid}.editor-note{background:#f5f5f5}.table-wrap{overflow:visible}th,td{min-width:0;padding:.4rem;font-size:9pt}.source-id{background:none}.sources>li,.query-entry{break-inside:avoid}a{color:inherit;text-decoration:underline}.tag,.status-banner{background:none}.credit,.evidence,.editor-note,.card-links{font-size:9pt}}
`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="description" content="Sellers Elementary cookbook investigation, ten separately attributed published recipes, metasearch log and source register. Sellers edition remains unverified."><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>Sellers cookbook investigation · Published recipe notebook</title><style>${css}</style></head>
<body><a class="skip" href="#main">Skip to research</a><header class="masthead"><span class="brand"><span class="brand-mark" aria-hidden="true">§</span>Community cookbook notebook</span><span class="date">Glendora, California<br>Research reference · 17 November 2026</span></header>
<div class="layout"><aside class="rail"><div class="rail-inner"><span class="eyebrow">Research contents</span><nav aria-label="Research contents">${nav}</nav><p class="rail-note">A source-led working file.<br>School identity ≠ cookbook identification.<br>Published ≠ cleared for every reuse.</p><p class="rail-note">No sign-in, scripts, tracking or automatic external requests.</p></div></aside>
<main id="main"><section class="hero" aria-labelledby="title"><span class="eyebrow">Local history / School food / California print</span><h1 id="title">The Sellers cookbook trail.</h1><p class="dek">An open investigation, with ${recipes.recipes.length} published recipe candidates for the book—each kept with its own author, edition and evidence.</p><div class="status-banner"><strong>Sellers cookbook: not yet identified.</strong> Margaret R. Sellers Elementary in Glendora is the confirmed school. No Sellers edition, recipe page or Hewitt contribution has been verified.</div><div class="metrics"><div class="metric"><b>01</b><span>school identified</span></div><div class="metric"><b>00</b><span>Sellers editions verified</span></div><div class="metric"><b>${String(recipes.recipes.length).padStart(2, '0')}</b><span>attributed recipe candidates</span></div></div><div class="file-links">${link('report.md', 'Investigation · Markdown')}${link('recipe-sampler.md', 'Recipe sampler · Markdown')}${link('source-register.json', 'Source register · JSON')}</div></section>
<article class="report" aria-label="Investigation report">${renderReport(report)}</article>
<section id="recipe-sampler" aria-labelledby="recipe-heading"><h2 id="recipe-heading">${recipes.recipes.length} published recipe cards</h2><p>${esc(recipes.editorial_policy)}</p><p class="status-banner"><strong>${historical} historical California entries; ${recipes.recipes.length - historical} published school-team home recipes.</strong> These are research cards, not a discovered Sellers cookbook and not kitchen-tested adaptations.</p><ol class="recipe-index">${recipes.recipes.map((r) => `<li>${link('#' + r.id, r.title)}</li>`).join('')}</ol>${cards}</section>
<section id="search-notebook" aria-labelledby="search-heading"><h2 id="search-heading">Metasearch notebook</h2><p>${esc(searches.scope_note)}</p><p class="file-links">${link('search-log.json', 'Full query log · JSON')}</p>${queries}</section>
<section id="bibliography" aria-labelledby="bibliography-heading"><h2 id="bibliography-heading">Editions & source notes</h2><p>Original print, derivative OCR, catalog metadata, modern pages and restricted leads are different kinds of evidence. The source notes retain those distinctions.</p>${works}<div class="receipt"><strong>Pinned mirror receipt.</strong> GITenberg commit <code>${esc(receipt.commit)}</code>; ${receipt.files.length} retrieved files with SHA-256 hashes. The mirror and selected original-scan OCR were read; no claim of complete visual collation is made. ${link('mirror-receipt.json', 'View retrieval receipt')}.</div><ol class="sources">${bibliography}</ol></section>
<footer class="footer">A standalone editorial research packet. No existing book or private manuscript was changed. No correspondence was sent. Historical contributor credits belong with their recipes; none is represented here as Sellers or Hewitt-family authorship.<br>${link('#main', 'Back to the beginning')}</footer></main></div></body></html>\n`;
  const outputs = new Map([['index.html', html], ['recipe-sampler.md', sampler]]);
  for (const [name, content] of outputs) {
    const path = join(HERE, name);
    if (check) assert.equal(await readFile(path, 'utf8'), content, `${name} is stale; run the research builder`);
    else await writeFile(path, content);
  }
  return { recipes: recipes.recipes.length, sources: sources.sources.length, queries: searches.queries.length, outputs: [...outputs.keys()] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await build({ check: process.argv.includes('--check') });
  console.log(`${process.argv.includes('--check') ? 'Checked' : 'Built'} ${result.outputs.join(', ')} — ${result.recipes} recipes, ${result.sources} source notes, ${result.queries} search entries.`);
}
