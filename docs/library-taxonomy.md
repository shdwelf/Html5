# Library taxonomy — gpub collection

Biological-style classification of the converted Gempub library
(38 works): every book gets a five-rank path
**kingdom / phylum / order / genus / species** and the shelf is sorted by that
path. Generated from `tools/gpub-reader/library-taxonomy.json` by
`tools/gpub-reader/render-taxonomy.mjs` — edit the JSON, re-render.

| Kingdom | Phylum | Order | Genus | Species | Work | Chapters |
| --- | --- | --- | --- | --- | --- | --- | --- |
| imago | imago | imago-photographica | ozora | ozora asuka | 大空明日香《Asuka》 | 1 |
| imago | imago | imago-photographica | urabon | urabon aihara-taiken | 【Urabon】相原由美《体験gal》（1985） | 1 |
| imago | imago | imago-photographica | urabon | urabon yamamoto-maiko | 【Urabon】山本順子《舞姫》（1983） | 1 |
| littera | computatio | computatio-cultura | digest | digest 2600-v31 | 2600: The Hacker Digest, Volume 31 | 91 |
| littera | culinaria | culinaria-memoria | tassajara | tassajara stories | Tassajara Stories | 15 |
| littera | culinaria | culinaria-opera | esalen | esalen cookbook | Esalen Cookbook | 137 |
| littera | culinaria | culinaria-opera | tassajara | tassajara complete | The Complete Tassajara Cookbook | 31 |
| littera | culinaria | culinaria-opera | tassajara | tassajara cookbook | Tassajara Cookbook (Lunches) | 21 |
| littera | culinaria | culinaria-opera | tassajara | tassajara dinners | Tassajara Dinners & Desserts | 17 |
| littera | culinaria | culinaria-panis | tassajara | tassajara bread-book | The Tassajara Bread Book | 32 |
| littera | fictio | fictio-historica | yoshikawa | yoshikawa musashi | The Complete Musashi | 19 |
| littera | fictio | fictio-iuvenilis | dixon | dixon hardy-boys | Hardy Boys complete series (58 books) | 1268 |
| littera | fictio | fictio-mysterium | christie | christie complete | Agatha Christie COMPLETE COLLECTION | 2078 |
| littera | fictio | fictio-mysterium | christie | christie marple | The Complete Miss Marple Collection | 363 |
| littera | fictio | fictio-suspensum | bell | bell spy | Spy | 7 |
| littera | fictio | fictio-suspensum | mactavish | mactavish royal-diamonds | Royal Diamonds | 91 |
| littera | sacra | scriptura-anglica | biblia | biblia asv | American Standard Version | 1190 |
| littera | sacra | scriptura-anglica | biblia | biblia bsb | Holy Bible, Berean Standard Bible | 1190 |
| littera | sacra | scriptura-anglica | biblia | biblia dbt | Darby Bible Translation | 1190 |
| littera | sacra | scriptura-anglica | biblia | biblia erv | English Revised Version | 1190 |
| littera | sacra | scriptura-anglica | biblia | biblia kjv | King James Bible | 1190 |
| littera | sacra | scriptura-anglica | biblia | biblia web | World English Bible (WEB) | 68 |
| littera | sacra | scriptura-anglica | biblia | biblia ylt | Young's Literal Translation | 1190 |
| littera | sapientia | doctrina-zen | nhat-hanh | nhat-hanh how-to-fight | How to Fight | 80 |
| littera | sapientia | doctrina-zen | nhat-hanh | nhat-hanh miracle | The Miracle of Mindfulness | 20 |
| littera | sapientia | doctrina-zen | nhat-hanh | nhat-hanh old-path | Old Path White Clouds | 84 |
| littera | sapientia | doctrina-zen | suzuki | suzuki not-always-so | Not Always So | 16 |
| littera | sapientia | doctrina-zen | suzuki | suzuki zen-mind | Zen Mind, Beginner's Mind | 27 |
| littera | sapientia | doctrina-zen | zenmisc | zenmisc hidden-zen | Hidden Zen | 23 |
| littera | sapientia | doctrina-zen | zenmisc | zenmisc mountain-record | Mountain Record of Zen Talks (stub source) | 1 |
| littera | sapientia | doctrina-zen | zenmisc | zenmisc sound-one-hand | The Sound of the One Hand | 20 |
| littera | sapientia | doctrina-zen | zenmisc | zenmisc spirit-of-zen | The Spirit of Zen | 64 |
| littera | sapientia | doctrina-zen | zenmisc | zenmisc writings-masters | Writings from the Zen Masters | 85 |
| littera | sapientia | doctrina-zen | zenmisc | zenmisc zen-right-now | Zen Is Right Now | 10 |
| littera | sapientia | practica-habitus | babauta | babauta zen-habits | Essential Zen Habits | 54 |
| littera | scientia | oeconomia-civitas | adams101 | adams101 social-security | Social Security 101 | 48 |
| littera | scientia | scientia-astronomia | collins | collins astronomy-101 | Astronomy 101 | 64 |
| littera | scientia | scientia-historia | adams101 | adams101 davinci-101 | 101 Things You Didn't Know About Da Vinci | 113 |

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

`github.com/orgs/pluralsight/repositories` lists ~128 public repositories.
Notables: **PSOperations** (Swift, Apache-2.0, 654★, archived), **hydra** +
**hydra-notifications** (real-time data replication platform), **intro-to-pytest**
(Python, 399★, archived course material), **classic-design-system**
(maintenance mode, superseded by their TVA project), plus an archived
`pluralsight-projects` org (course "Projects", archived Oct 2024). Most repos
are archived course companions; active engineering repos are the hydra family
and the MCP cookbook. None relate to gpub/Gemini — no integration surfaces
for this repo.
