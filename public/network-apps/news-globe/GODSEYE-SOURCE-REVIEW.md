# GodEye — upstream, provider and runtime source review

Reference date: **2026-11-17**. Scope: the satellite, aircraft, earthquake and
vessel provider paths used to design this HTML5 conversion. This is **not** an
exhaustive audit of the much larger upstream project, an endorsement, a legal
opinion, or a claim that the upstream application was run here.

## 1. Authentic upstream and reproducible scope

The source inspected is
[`bilawalsidhu/gods-eye-view`](https://github.com/bilawalsidhu/gods-eye-view),
pinned to commit
[`d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05`](https://github.com/bilawalsidhu/gods-eye-view/commit/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05).
Its GitHub commit metadata reports `2026-11-17T23:59:17Z`.
The [source receipt](./docs/research/godseye/source-review.json) records the
archive SHA-256 and eleven file hashes, URLs and **reading scopes**. A file hash
establishes identity, not that every line was audited. Some files were read only
in relevant authentication, subscription, cache or ingest sections.

An inherited later-HEAD cache/compare is not this pin and is not treated as a
complete current-HEAD review. Likewise, a provider page’s changing banner or
wall clock is not evidence that its displayed state existed on the reference
date. The runtime record keeps any differing sandbox clock separately.

| Path at the pin | What the code actually does | Local conversion decision |
| --- | --- | --- |
| [`server/providers/space/celestrak.js`](https://github.com/bilawalsidhu/gods-eye-view/blob/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05/server/providers/space/celestrak.js), [`src/data/spaceProviderRequests.js`](https://github.com/bilawalsidhu/gods-eye-view/blob/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05/src/data/spaceProviderRequests.js), [`src/layers/satellites/source.js`](https://github.com/bilawalsidhu/gods-eye-view/blob/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05/src/layers/satellites/source.js) | Same-origin backend GP/SATCAT routes, fixed groups, six-hour GP memory/disk cache, TLE body validation, stale headers and cooldowns. The URL builder explicitly requests `FORMAT=tle`. | Keep bounded same-origin transport/caching, but use compressed **CSV OMM** and satellite.js 6.0.2 `json2satrec`, not a fabricated TLE. Three small GP groups, ≥2-hour interval, no `.com` retry. |
| [`server/providers/aircraft/adsb-lol.js`](https://github.com/bilawalsidhu/gods-eye-view/blob/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05/server/providers/aircraft/adsb-lol.js) | Military proxy with 12-second response cache, coalescing, bounded responses and stale/Retry-After handling. | Do not transplant that rapid cadence into a keyless 500-request/IP service. Regional 5-minute and military 10-minute intervals share a 440-attempt rolling-24-hour budget. |
| [`server/providers/aircraft/opensky.js`](https://github.com/bilawalsidhu/gods-eye-view/blob/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05/server/providers/aircraft/opensky.js) | OpenSky server-side OAuth2 credentials/token refresh, adaptive credit governor and stale/source-age handling; multiple auth modes. | **Not implemented here.** No claim that this client is an anonymous unrestricted OpenSky/global-flight feed; adsb.lol has a different schema, coverage and terms. |
| [`server/providers/vessels/ais-live.js`](https://github.com/bilawalsidhu/gods-eye-view/blob/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05/server/providers/vessels/ais-live.js), [`ais-store.js`](https://github.com/bilawalsidhu/gods-eye-view/blob/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05/server/providers/vessels/ais-store.js) | Backend AISStream subscription, shared in-memory vessel/static data, recent-path retention and watchdog/backoff. Static metadata is not a new observed fix. | Optional server-held key; lazy bounded SoCal subscription, transient viewer leases, three position message types only, 1,500-position cap, 2-minute expiry. No static-data restamping, invented voyages or always-on subscription. |
| [`src/layers/earthquakes/source.js`](https://github.com/bilawalsidhu/gods-eye-view/blob/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05/src/layers/earthquakes/source.js), [`records.js`](https://github.com/bilawalsidhu/gods-eye-view/blob/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05/src/layers/earthquakes/records.js) | USGS all-day GeoJSON, explicit validation; missing magnitudes do not establish a threshold. | Keep actual USGS generation/event times separate. Ignore invalid points/missing magnitudes, cap/sort the plotted set, never turn missing magnitude into zero or an HTTP error page into a feed. |

This conversion intentionally omits Cesium/Google 3D tiles, authenticated
OpenSky, CCTV, social/news/AI layers, packaged event imagery, cable databases,
OSM infrastructure extracts and the upstream’s extensive model/dataset library.
Its CSS “sensor” modes are cosmetic. The absence of those systems must not be
presented as equivalent coverage or a security review of them.

## 2. Provider documents versus implementation

### CelesTrak

Primary documents: [usage policy](https://celestrak.org/usage-policy.php),
[GP formats/queries](https://celestrak.org/NORAD/documentation/gp-data-formats.php).
The policy returned an update date of **2026-11-16**.

- GP data update every two hours. Request compressed data, download only what
  is needed, once per update, and prefer CSV to larger JSON. The relay sends
  compression/CSV headers and persists validated GP bodies and original times.
- OMM CSV fields avoid TLE’s five-digit catalog-ID and two-digit-year limits.
  The conversion directly initializes SGP4 from numeric OMM fields and tests a
  synthetic six-digit ID. Predictions are not actual spacecraft telemetry.
- Non-200 responses must stop requests and be surfaced for investigation.
  Other groups stop too. A 500/503/network failure holds for at least 15 minutes;
  a longer `Retry-After` wins. HTTP 3xx/4xx other than 429 latch human review
  across reloads/restarts. No alternate domain is attempted. A browser may hide
  a redirect’s status behind a network error; that is reported, not followed.
- Cached propagation remains a prediction. Models older than 14 days, or
  implausibly future epochs, are not drawn; models older than two days are
  marked aging/stale. These are this viewer’s display limits, not accuracy
  guarantees or permission to use the result operationally.

### adsb.lol

Primary documents: [public API page](https://www.adsb.lol/docs/open-data/api/),
[live API documentation](https://api.adsb.lol/docs).
Both say **500 unkeyed requests/day per IP**, metered `/v2/` routes, `429` with
`Retry-After`, and ODbL data. The API docs state a maximum regional radius of
**250 nautical miles**.

**Document conflict:** the public page says reset at midnight UTC; the API page
says a fixed 24-hour bucket, **not** midnight UTC. The implementation therefore
caps attempts in **any rolling 24-hour window** rather than assuming either
reset alignment. It keeps 440 attempts maximum (including failures) and ≥5/10
minute regional/military cadences. Continuous nominal cost is 288 + 144 = 432.
Legacy midnight counters carry over conservatively. There is still no guarantee
of 500 available requests when other users/services share the outgoing IP.

The browser shows the original query center/250nm coverage even after a pan.
`now` accepts the provider’s seconds or milliseconds without multiplying a
millisecond timestamp twice. Coordinates, seen-position age, source time and
schema are checked. Short dead reckoning is labeled and capped at 30 seconds;
it is not an observed track. No contact is invented for an empty response.
Military registration/receiver coverage is not a complete military picture.

ODbL attribution/database obligations remain separate from MIT app code. No
provider observations are redistributed as canned “live” data.

### USGS

Primary documents: [GeoJSON summary format](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php),
[copyrights and credits](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits).
The all-day feed updates every minute; `metadata.generated` is the feed time,
`properties.time` the event time, and coordinates are longitude/latitude/depth.

The conversion uses actual all-day GeoJSON, checks the outer schema/times,
skips invalid records, and removes a feed that has exceeded its one-hour
maximum display age even if every refresh fails. Fresh HTTP 200 cannot promote
a two-hour-old generation timestamp to current. The cap/sort can omit events;
USGS revisions, reporting delays and network outages remain possible. This is
not an earthquake warning system.

USGS-authored data follow U.S. public-domain guidance with source credit
requested; that guidance does not clear every third-party image, logo or
person’s likeness on a government-hosted site.

### AISStream

Primary document: [developer documentation](https://aisstream.io/documentation),
both returned chunks including the PositionReport schema. A full terms-of-service
page was **not retrieved**; the documentation does not establish unrestricted
redistribution/commercial rights.

The docs prohibit direct browser connections and place the key on the backend.
They require a complete bounded subscription within three seconds, support
`permessage-deflate`, document three subscribed connections/account and three
open connections/IP, one subscription update/second, and no SLA/durable replay.

The local server opens no socket until a consented LIVE AIS request, shares one
subscription, subscribes on open and sends only minimal position snapshots to
the client. It validates MMSI/coordinates, `Valid: false`, unavailable speed/course
sentinels, time and configured bounds. Static-data envelopes do not refresh a
position. Rejected credentials hold for an hour; transport failures back off.
Lease expiry/release closes the last subscription. A socket opening, a
subscription confirmation or zero received records is **not proof of live
vessels**. No key was configured or live AIS session verified here.

## 3. Local boundaries reviewed and tested

- `js/godseye-network.js`: session-epoch consent, credential/referrer omission,
  redirect rejection, bounded streaming and abort/stale-response rejection.
- `js/godseye-feeds.js`: real schemas, CSV/OMM, source/fetch freshness,
  conservative cadence, GP persistence, request coalescing, provider cooldowns
  and rolling budget. No fixture imports or demo observations.
- `tools/godseye-relay.mjs`: fixed upstream URLs/parameters, same-site browser
  checks, per-process coalescing, timeout/byte caps, durable policy state and GP
  cache. This is not authentication; CLI clients can consume its public quota.
- `tools/godseye-ais.mjs`: server-only key/socket, bounds/lease limits, schema
  validation, backoff and last-viewer cleanup. Raw frames/keys are not published.
- `tools/serve-godseye.mjs`: focused public-bundle server, preview-host support,
  dotfile/traversal/symlink-escape denial. It does not expose the repository.
- UI: separate revocable imagery permission; stale/expired/unavailable states;
  original coverage/time labels; clearing on disconnect and in-place expiration
  during outages. Satellite/aircraft motion is not labeled observation.
- Packaging: one inventory for staged browser assets and deterministic XDC;
  adapters, satellite.js 6, licenses, audit and provenance included; backend
  tools, caches and credentials excluded. A static XDC cannot run its relay.

Limits remain: no distributed quota lock, no full Internet-service hardening,
no provider SLA, no certified position accuracy, no browser CORS guarantee,
no Android/device test, and no actual messenger/network validation. Read-only
or deleted state cannot enforce quotas across server restarts; direct-mode
storage is not a synchronized cross-tab/IP quota controller.

## 4. Verification — keep the evidence classes separate

The machine-readable record is
[`runtime-checks.json`](./docs/research/godseye/runtime-checks.json).

| Evidence class | What it establishes | What it does not establish |
| --- | --- | --- |
| Deterministic Node tests | Synthetic schema, SGP4, consent, cancellation, cache/quota/expiry and local HTTP/fake-socket behavior | Provider availability or AIS login |
| Chromium fixture tests | Actual browser rendering and controls with explicitly synthetic responses; local dependencies, no startup requests and revocation behavior | A real-provider UI connection |
| Research-tool fetches | A separate retrieval service reached provider documentation or expected public feed text | Browser CORS, Node egress, complete raw-schema validation or relay success |
| Unmocked browser + genuine relay attempt | Actual app requests through real same-origin routes, or their explicit failures, with no interception/fixtures | Success merely because the local page rendered or Connect was pressed |
| Live AIS | **Not attempted / no key configured** | Vessels, successful account authentication or global AIS coverage |

The scoped checks are **40/40 deterministic tests** and a fresh **8/8 Chromium
fixture groups**. Both the focused server and Vite-served vector globe boot in
real Chromium without startup provider requests or uncaught errors. The Vite
relay middleware and forwarded-preview Host handling were checked separately;
no CI or Android/device success is inferred.

The **unmocked app/relay attempt did not obtain a live feed**: actual same-origin
satellite, regional-aircraft and USGS requests returned **502**, each reporting
an upstream **ECONNRESET**. The shared ADS-B hold also prevented a military
retry; it was not a separate successful provider request. Isolated raw-browser
USGS/aircraft checks failed with **ERR_CONNECTION_CLOSED / Failed to fetch**.
The app displayed **UNAVAILABLE**, with zero substitute contacts. Vector Earth
still rendered and disconnect cleared contacts. AIS stayed off and untested.

Thus **no genuine live-provider app/relay success is claimed**. Restricted
sandbox egress is a blocker to verification, not something a fixture pass or
research-tool response repairs. The recorded runtime clock reported
`2026-11-29`; it is preserved separately from the reference date and is not
historical as-of proof. The explicit `tools/probe-godseye-live.mjs` probe never
mocks, records no track payloads, and is not part of fixture-only test commands.

## 5. License boundary

The upstream [LICENSE](https://github.com/bilawalsidhu/gods-eye-view/blob/d146c4bb5a76bd45ca1f33b29e1d8b5c42c9de05/LICENSE)
is preserved verbatim in [GODSEYE-LICENSE.txt](./GODSEYE-LICENSE.txt). It explicitly
limits MIT to **source code**, not all live data or bundled third-party assets.
Its dataset-specific exceptions must not be elided into “everything is MIT.”
The datasets named there are not copied into this focused conversion. Local
Three.js/satellite.js notices and Natural Earth public-domain notice are also
included. Credit does not replace provider terms, ODbL obligations, permissions
or legal review for a particular redistribution/commercial use.
