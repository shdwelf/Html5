# Search Engines Catalog

Field guide to search endpoints. **Type**: `own` = runs its own crawler/index, `metasearch` = aggregates other engines, `proxy` = repackages one upstream index, `archive`/`scholarly`/`code`/`ftp`/`gopher`/`gemini`/`usenet` = specialty corpora.

> **Own-crawler count — correction.** "1 of the 49 shown run their own crawler" is off by an order of magnitude: **14 of the 49 run their own general-web crawler** (13 live — Google, Bing, Yandex, Baidu, Seznam, Naver, Brave, Mojeek, Marginalia, Stract, Right Dao, Yep, Wiby — plus the dead Gigablast). DuckDuckGo runs DuckDuckBot on top of Bing, and Qwant abandoned its own index in 2020. The specialty corpora each index their own collection by definition. The "1" figure holds nowhere: it is **0** among the 22 metasearch/proxy resellers, not 1 among the 49. Everything that is not one of those 14 is a reseller — fine for privacy, useless when the upstream index drops a page.
>
> **Field test (kr0mecorp/+ORC hunt, Dec 2026):** for recovering dead 1990s small-web pages, the decisive endpoints were the **Wayback CDX API** (full capture enumeration + digests) and **archive.today**; live Google/Bing exact-phrase search was useless — the targets 404 and the engines had dropped them. Details in `kr0mecorp-deep-dive.md` §7.

## Metasearch & proxies

| Name | Type | Index | URL | Status | Note |
|---|---|---|---|---|---|
| Dogpile | metasearch | aggregates Google, Bing, Yandex, DDG | https://www.dogpile.com/ | live | the one from your list; owned by System1, no own index |
| MetaGer | metasearch | aggregates, German nonprofit | https://metager.org/ | live | association-run, ad-free, strongest ethics of the metasearchers |
| Startpage | proxy | Google | https://www.startpage.com/ | live | Google results, no Google logging |
| DuckDuckGo | proxy | Bing + own crawler | https://duckduckgo.com/ | live | html.duckduckgo.com and lite. forms scrape cleanly; the html. endpoint 500s often |
| Qwant | proxy | Bing (was own) | https://www.qwant.com/ | live | dropped its own index in 2020 |
| Ecosia | proxy | Bing + Google | https://www.ecosia.org/ | live | tree-planting framing, resold index |
| Whoogle | proxy | Google | https://whoogle.dcs0.hu/ | live | self-hostable Google proxy |
| Presearch | metasearch | aggregates | https://presearch.com/ | live | token-incentivised; likely the "pretershuman" in your list |
| 4get | metasearch | aggregates | https://4get.ca/ | live | lightweight PHP proxy front-end |
| LibreY | metasearch | aggregates | https://librey.org/ | live | SearXNG alternative, same idea |
| SearXNG — baresearch.org | metasearch | aggregates 260+ | https://baresearch.org/ | live | US; the instance on your list |
| SearXNG — libresearch.space | metasearch | aggregates | https://libresearch.space/ | live | CA; returned useful results where others 500d |
| SearXNG — search.utilibre.org | metasearch | aggregates, Bing-heavy | https://search.utilibre.org/ | live | 403s on format=json; plain HTML works |
| SearXNG — searx.space | directory | lists instances | https://searx.space/ | live | 74 online instances indexed, uptime and TLS graded |
| SearXNG self-host | metasearch | yours | https://docs.searxng.org/ | live | docker one-liner; the only way to keep instance quality stable |

## Independent crawlers (own index)

| Name | Type | Index | URL | Status | Note |
|---|---|---|---|---|---|
| Brave Search | own | own index | https://search.brave.com/ | live | largest genuinely independent index after Google/Bing |
| Mojeek | own | own index since 2004 | https://www.mojeek.com/ | live | the only long-running fully independent crawler; small but real |
| Marginalia | own | own index, non-commercial bias | https://search.marginalia.nu/ | live | small-web and text-heavy pages; ideal for docs and personal sites |
| Stract | own | own index, open source | https://stract.com/ | live | independent, source on GitHub |
| Right Dao | own | own index | https://rightdao.com/ | live | small index, fast |
| Yep | own | own index | https://yep.com/ | live | Ahrefs-backed |
| Wiby | own | own curated index | https://wiby.me/ | live | hand-curated old-web pages only |
| Google | own | own index | https://www.google.com/ | live | baseline, increasingly unusable for exact-phrase work |
| Bing | own | own index | https://www.bing.com/ | live | baseline, powers most of the proxies above |
| Yandex | own | own index | https://yandex.com/ | live | strong on non-English and image reverse search |
| Baidu | own | own index | https://www.baidu.com/ | live | Chinese-language coverage |
| Seznam | own | own index | https://www.seznam.cz/ | live | Czech, independent |
| Naver | own | own index | https://www.naver.com/ | live | Korean, independent |
| Gigablast | own | own index | https://gigablast.com/ | dead | crawler went offline 2022; captures only |

## Archives

| Name | Type | Index | URL | Status | Note |
|---|---|---|---|---|---|
| Wayback CDX API | archive | Internet Archive | https://web.archive.org/cdx/search/cdx?url= | live | the tool used above — returns JSON capture lists per URL |
| archive.today | archive | snapshot archive | https://archive.ph/ | live | on-demand captures, blocks crawlers aggressively |
| Common Crawl index | archive | web corpus | https://index.commoncrawl.org/ | live | petabyte-scale crawl index, not a search UI |

## Scholarly

| Name | Type | Index | URL | Status | Note |
|---|---|---|---|---|---|
| BASE | scholarly | aggregates repositories | https://www.base-search.net/ | live | 300M+ academic records |
| CORE | scholarly | aggregates OA papers | https://core.ac.uk/ | live | open-access full text |
| OpenAlex | scholarly | own metadata index | https://openalex.org/ | live | replaced MS Academic Graph |
| Semantic Scholar | scholarly | own index | https://www.semanticscholar.org/ | live | citation graph |

## Code

| Name | Type | Index | URL | Status | Note |
|---|---|---|---|---|---|
| grep.app | code | own code index | https://grep.app/ | live | literal code search across GitHub |
| Sourcegraph | code | own code index | https://sourcegraph.com/search | live | regex, multi-repo |
| GitHub code search | code | own | https://github.com/search?type=code | live | needs login for full results |

## FTP / gopher / gemini / usenet / api

| Name | Type | Index | URL | Status | Note |
|---|---|---|---|---|---|
| FilePursuit | ftp/web files | open dir index | https://filepursuit.com/ | live | indexes open FTP and directory listings |
| Napalm FTP Indexer | ftp | open FTP index | https://www.searchftp.com/ | live | largest public FTP index |
| Veronica-2 | gopher | gopherspace index | gopher://gopher.floodgap.com/7/v2/vs | degraded | Floodgap proxy now demands a username and password |
| Gopherpedia | gopher | Wikipedia over gopher | https://gopherpedia.com/ | live | works unauthenticated; Wikipedia scope only |
| tlgs | gemini | geminispace index | gemini://tlgs.one/ | live | reachable via portal.mozz.us with a custom User-Agent |
| Kennedy | gemini | geminispace index | gemini://kennedy.gemi.dev/ | live | HTTPS front end times out intermittently |
| SmolNet Portal | gemini proxy | HTTPS bridge | https://portal.mozz.us/ | live | captcha unless a User-Agent with an email is sent |
| NZBIndex | usenet | NZB index | https://www.nzbindex.com/ | live | binary Usenet |
| Binsearch | usenet | NZB index | https://binsearch.info/ | live | older, still up |
| Google Programmable Search | api | Google | https://developers.google.com/custom-search/ | live | 100 queries/day free, hard ceiling |

---

*Encoded copies of this page: [Base64](catalogs/Search-Engines-Catalog.md.b64) · [uuencode](catalogs/Search-Engines-Catalog.md.uue) — decode with the CyberChef kitchen's `From Base64` / `UUDecode` recipes.*
