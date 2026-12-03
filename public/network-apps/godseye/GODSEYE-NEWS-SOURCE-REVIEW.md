# GodEye / News Globe — link review and bibliographic supplement

Reference/access date: **17 November 2026**. This supplements (does not rewrite)
[the original GodEye source review](./GODSEYE-SOURCE-REVIEW.md). Source-page
retrieval and GitHub blob identity checks are **not successful live app-feed
requests**. Changing provider banners, article dates and sandbox wall clocks
are not historical as-of evidence. No provider measurements or news stories
are repackaged here as fixtures or proof of a connection.

## Repairs and remaining limits

| Item | Finding and action | What remains unverified |
| --- | --- | --- |
| News Earth's D3/topojson/world-atlas CDN dependency | Removed. GodEye and News now import one local `js/godseye-earth.js`; News's generated bundle includes all modules, Three.js, country geometry and notices. | Android/device performance and external host deployments. |
| News BBC HTTP self-test/fallback | It contradicted the app's HTTPS validator. Removed the automatic self-test; the specifically reviewed BBC feed URL is explicitly mapped to HTTPS. | Genuine RSS-to-JSON transport in this app; the research retrieval is a different service. |
| News source directory | Full News OPML blob read through GitHub API at the pin below. It contains ten entries, four HTTP and six HTTPS. BBC alone has a reviewed HTTPS correction; other HTTP entries stay excluded. | Every publisher, response schema, redirect, conversion-service eligibility and current coverage. |
| News false-live expectations | rss2json's Free plan advertises a six-hour cache update and 20 feeds. Enforce that cadence/cap, honor Retry-After and label snapshots instead of asserting real-time coverage. Timezone-free publication strings are not assumed UTC or restamped. | Service availability, CORS, website/IP quota sharing or paid-plan eligibility. |
| Automatic geocoding | Removed automatic periodic Nominatim fallback. The first-party policy discourages periodic bulk work and requires application-wide limits/identification/cache; simply waiting 1.1 seconds per browser did not establish compliance. | No Nominatim transport or remote geocoder is claimed. |
| Optional GodEye basemap | Replace unpinned unpkg/moving-branch alternatives with one commit-pinned GitHub asset; full JPEG blob identity checked through GitHub API. Remains independently opt-in and **not live imagery**. | Browser fetch/CORS, imagery provenance beyond the repository's description, or universal third-party rights. |
| GodEye provider routes | CelesTrak GP CSV, adsb.lol regional/military and USGS all-day URLs still match the retrieved first-party docs. Do not replace them with guessed mirrors. HTML responses or absent local relay routes now explain missing backend deployment, rather than masquerading as JSON or a provider-specific 404 latch. | Genuine runtime success. Previously recorded ECONNRESET/connection-closed outcomes were not proof of dead URLs. CelesTrak is not browser-CORS compatible; a static APK/XDC cannot supply a Node relay. |
| AISStream lifecycle | Retrieved docs now announce shutdown on **31 December 2026 UTC**, with **new key creation disabled**. Existing keys stay server-side. Stop/clear the optional socket on the retirement day and return explicit HTTP 410 thereafter; do not invent a replacement. | No authenticated AIS session or vessel coverage has been verified. No replacement selected or redistribution rights established. |

Existing CelesTrak human-review latches, retry holds, cached epochs, adsb.lol
rolling-24-hour budget and consent are preserved, not reset to force a green
connection. The restricted sandbox cannot reach genuine providers through the
app. No public proxy, new egress route or simulated fallback was introduced.

The offline link checker covers browser imports, HTML assets/audit links,
literal local basemap URLs and Markdown link targets in **both complete staged
bundles**. Its result is only a local deployment-link check, not an Internet-wide
HTTP-health claim. The inherited optional historical news directory is explicitly
not a verified-live catalog. See [News setup](./NEWS-GLOBE.md) and
[GodEye setup](./GODSEYE.md).

## Bibliographic references

The following are the sources actually used for this follow-up. Publication
dates are omitted (`n.d.`) where not supplied. Reading scopes are explicit;
none imply a full third-party application/security audit.

- **[GN-01]** Kelso, T. S. “CelesTrak Usage Policy.” Updated 16 November 2026. https://celestrak.org/usage-policy.php (accessed 17 November 2026; both returned chunks). Compression/CSV, two-hour GP cadence, stop/report non-200 responses; at least 15-minute hold for server failures.
- **[GN-02]** Kelso, T. S. “A New Way to Obtain GP Data (aka TLEs).” 27 May 2020; page displays update 23 June 2026. https://celestrak.org/NORAD/documentation/gp-data-formats.php (accessed 17 November 2026; query/format sections in chunks 0–1). CSV/OMM, uppercase query keys, SGP4 defaults and catalog-ID limits, not browser connectivity evidence.
- **[GN-03]** CelesTrak. “Stations GP CSV query.” n.d. https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=CSV (URL checked against GN-02, **not newly fetched as an app-feed success**). The same documented query uses `GROUP=gps-ops` or `GROUP=weather`; existing cache/cooldowns remain authoritative.
- **[GN-04]** adsb.lol. “API documentation.” n.d. https://api.adsb.lol/docs (accessed 17 November 2026; complete returned document). `/v2/mil`, 250-nautical-mile regional queries, keyless quota, Retry-After and ODbL. It says fixed 24-hour bucket, not midnight UTC; the earlier public-page conflict remains resolved conservatively by the rolling budget.
- **[GN-05]** U.S. Geological Survey. “GeoJSON Summary Format.” n.d. https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php (accessed 17 November 2026; complete returned document). Longitude/latitude/depth, feed generation versus event time, minute updates.
- **[GN-06]** U.S. Geological Survey. “Past Day: All Earthquakes.” n.d. https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson (URL listed by GN-05, **not a new runtime-success claim**).
- **[GN-07]** AIS Stream. “Developer documentation.” n.d. https://aisstream.io/documentation (accessed 17 November 2026; returned chunk 0, including shutdown/authentication/operation sections). Shutdown and disabled-new-key notice, server-only secret, no direct browser connection. The old source receipt is retained as a historical reading; this lifecycle notice is an additive finding, not a retroactive proof of earlier access.
- **[GN-08]** Plenary app contributors. “Awesome RSS Feeds,” repository. n.d. https://github.com/plenaryapp/awesome-rss-feeds (GitHub commit/tree metadata inspected 17 November 2026).
- **[GN-09]** Plenary app contributors. `News.opml`, commit `9ab2482cae9031a5a39635c887fcfc8ece7e130a` (GitHub reports 5 October 2026). https://github.com/plenaryapp/awesome-rss-feeds/blob/9ab2482cae9031a5a39635c887fcfc8ece7e130a/recommended/with_category/News.opml (entire **3,171-byte** blob read through GitHub API). SHA-256 `0ba596c7c664c151235e8b2a1446d905b95419d504489fbde9338ed93b20c63d`. A directory entry is discovery, not publisher authentication.
- **[GN-10]** Plenary app contributors. Raw transport URL for GN-09. https://raw.githubusercontent.com/plenaryapp/awesome-rss-feeds/9ab2482cae9031a5a39635c887fcfc8ece7e130a/recommended/with_category/News.opml (client target, not separately proved accessible through the sandbox app).
- **[GN-11]** rss2json. “API Documentation.” n.d. https://rss2json.com/docs (accessed 17 November 2026; complete returned document). API URL, `rss_url`, errors, plan/website/IP limits and Retry-After; its sample publication time has no timezone.
- **[GN-12]** rss2json. “Plans and pricing.” n.d. https://rss2json.com/plans (accessed 17 November 2026; complete returned document). Displayed Free: 20 feeds, 10,000 successful requests/day, source-cache update every six hours. This is not a service guarantee or a subscription purchase.
- **[GN-13]** rss2json. API endpoint. https://api.rss2json.com/v1/api.json (configured with escaped `rss_url`, as documented in GN-11; **no successful app request asserted**).
- **[GN-14]** OpenStreetMap Foundation. “Nominatim Usage Policy.” n.d. https://operations.osmfoundation.org/policies/nominatim/ (accessed 17 November 2026; complete returned document). Identification, application-wide limits, caching and restrictions on periodic/bulk queries. Used to remove automatic fallback, not to claim permission for it.
- **[GN-15]** BBC News. “World RSS.” n.d. https://feeds.bbci.co.uk/news/world/rss.xml (research retrieval returned RSS content; **not** an app/CORS/rss2json test). Returned article/feed dates differ from the session reference date and are not republished as historical news evidence.
- **[GN-16]** The Guardian. “World news RSS.” n.d. https://www.theguardian.com/world/rss (present in the fully read pinned GN-09 directory; current publisher transport not verified here).
- **[GN-17]** Al Jazeera. “All news RSS.” n.d. https://www.aljazeera.com/xml/rss/all.xml (retained fallback source URL; **not independently retrieved in this follow-up**, so no health/authenticity upgrade).
- **[GN-18]** Vasturiano / three-globe contributors. `earth-blue-marble.jpg`, commit `a85ad71600c701bd70843a2272621626a6bec31f` (GitHub reports 18 October 2026). https://github.com/vasturiano/three-globe/blob/a85ad71600c701bd70843a2272621626a6bec31f/example/img/earth-blue-marble.jpg (entire **1,461,877-byte** JPEG retrieved through GitHub git-blob API). SHA-256 `228deba2e4b600146bdcb6cfa359b8ead6aacc2b1c13550a29cd82824cfa1c01`. Identity does not itself establish rights or genuine live imagery.
- **[GN-19]** three-globe contributors. Raw optional-imagery transport URL for GN-18. https://raw.githubusercontent.com/vasturiano/three-globe/a85ad71600c701bd70843a2272621626a6bec31f/example/img/earth-blue-marble.jpg (client target, not a new successful browser/CORS request).

## Validation evidence scope

Commands and focused results are recorded after execution in the delivery
summary. Tests use synthetic adapters with external requests denied. The
pre-existing `docs/research/godseye/runtime-checks.json` is retained with its
original limitations; a source review must not change its failed genuine-feed
outcomes to success. No new genuine provider probe is claimed merely because
this follow-up reads current documentation or GitHub blobs.
