#!/usr/bin/env node
/** Render docs/library-taxonomy.md from library-taxonomy.json, sorted by the
 * classification path (kingdom → phylum → order → genus → species). */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const tax = JSON.parse(readFileSync(join(HERE, 'library-taxonomy.json'), 'utf8'));

const key = it => [it.kingdom, it.phylum, it.order, it.genus, it.species].join(' / ');
const items = [...tax.items].sort((a, b) => key(a).localeCompare(key(b)));

const rows = items.map(it =>
  `| ${it.kingdom} | ${it.phylum} | ${it.order} | ${it.genus} | ${it.species} | ${it.title} | ${it.chapters} |`);

const md = `# Library taxonomy — gpub collection

Biological-style classification of the converted Gempub library
(${items.length} works): every book gets a five-rank path
**kingdom / phylum / order / genus / species** and the shelf is sorted by that
path. Generated from \`tools/gpub-reader/library-taxonomy.json\` by
\`tools/gpub-reader/render-taxonomy.mjs\` — edit the JSON, re-render.

| Kingdom | Phylum | Order | Genus | Species | Work | Chapters |
| --- | --- | --- | --- | --- | --- | --- | --- |
${rows.join('\n')}

## The same system applied to the small-net protocols

The protocols from the investigation, classified with the identical ranks so
they can sit next to the books in one sorted view:

| Kingdom | Phylum | Order | Genus | Species | Notes |
| --- | --- | --- | --- | --- | --- |
| protocol | tcp-tls | gemtext | gemini-family | gemini | full-URL request, 18 status codes, TLS+TOFU mandatory |
| protocol | tcp | gemtext | gemini-family | spartan | host+path request, 4 status codes, "=:" input prompts, uploads |
| protocol | tcp-tls | gemtext | gemini-family | titan | Gemini's upload push (client-cert authorised) |
| protocol | tcp | plain-text | gopher-family | nex | raw path request, zero status codes, port 1900 |
| protocol | tcp | gophermap | gopher-family | gopher | RFC 1436 menus, optional TLS variant |
| protocol | tcp | plain-text | classic-family | finger | RFC 1288 user/profile lookup |

## Reference implementation for serving them

**OrcVole/unseen-servant** (Rust, MIT) is a security-first server that already
speaks exactly this protocol set — Gemini, Titan, Gopher, Spartan, Nex and
Finger — serving one content folder to all of them with a web mirror. Nothing
is executed (no CGI/proxying), Titan pushes are client-certificate authorised
against a named roster, and the four cleartext protocols are structurally
excluded from gated paths. It is the honest reference point if the gpub
library is ever served over the small net; the offline reader/APK stays the
zero-network client side.

## Pluralsight open-source (GitHub investigation)

\`github.com/orgs/pluralsight/repositories\` lists ~128 public repositories.
Notables: **PSOperations** (Swift, Apache-2.0, 654★, archived), **hydra** +
**hydra-notifications** (real-time data replication platform), **intro-to-pytest**
(Python, 399★, archived course material), **classic-design-system**
(maintenance mode, superseded by their TVA project), plus an archived
\`pluralsight-projects\` org (course "Projects", archived Oct 2024). Most repos
are archived course companions; active engineering repos are the hydra family
and the MCP cookbook. None relate to gpub/Gemini — no integration surfaces
for this repo.
`;
writeFileSync(join(ROOT, 'docs', 'library-taxonomy.md'), md);
console.log('rendered docs/library-taxonomy.md with', items.length, 'items');
