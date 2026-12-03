# God’s Eye View — public-feed viewer

An offline vector globe with **opt-in real-provider adapters**, adapted for the
HTML5 network library and webxdc from
[Bilawal Sidhu’s God’s Eye View](https://github.com/bilawalsidhu/gods-eye-view).
This is a focused Three.js conversion, **not the upstream Cesium application**.
The [source review](./GODSEYE-SOURCE-REVIEW.md) explains the differences, provider
policies and the limits of the verification. The [follow-up source/link review](./GODSEYE-NEWS-SOURCE-REVIEW.md)
records the later deployment repairs and AIS lifecycle notice.

The same local `js/godseye-earth.js` renderer now powers
[News Globe](./NEWS-GLOBE.md). News locations are inferred article places, not
GodEye observations or a live sensor overlay.

**No simulated satellites, aircraft, earthquakes or vessels are substituted.**
A moving globe, an enabled connection button or a passed fixture test is not
proof of a working live feed. See the per-layer status, source time, fetch time
and coverage. This is not a navigation, surveillance, emergency or safety system.

## Run the browser version with its relay

From the repository root, using Node 22+:

```sh
npm ci
node scripts/build-godseye-network.mjs --xdc
node tools/serve-godseye.mjs
```

Open the server on port **4175**. It binds to `0.0.0.0` and serves **only** the
reviewed public GodEye bundle, not the repository, cache or server environment.
The browser uses relative `/api/godseye/…` URLs, so a forwarded preview does not
try to reach the browser user’s `localhost`. `PORT` can select a different port.
The Vite development/preview server also installs the same fixed-provider relay.

The HTML5 network library links to
`public/network-apps/godseye/index.html`. Its backend routes must be mounted at
that library’s **origin root**. A static host alone does not supply those routes.
The public/offline and private library inventories do not include GodEye.

1. It starts **DISCONNECTED**. Local Three.js, country outlines and vector Earth
   work without any provider request. Layer toggles do not grant permission.
2. Leave **Same-origin relay** selected and press **CONNECT PUBLIC FEEDS**.
   This requests the enabled satellite, regional aircraft and earthquake feeds.
   MIL AIR and LIVE AIS start off; enable them separately when needed.
3. Imagery has its own **unchecked** permission. It is a remote NASA basemap
   hosted by third parties, not live satellite imagery. Unchecking it aborts its
   pending downloads and restores vector Earth without disconnecting data feeds.
   One commit-pinned GitHub JPEG is used; no moving-CDN fallback is attempted.
4. **DISCONNECT PUBLIC FEEDS** revokes pending data/imagery work, clears rendered
   contacts and tracking, and asks the relay to release this viewer’s AIS lease.
   Another consenting viewer’s shared request/subscription is not revoked.
   Permission is not remembered on reload.

**Direct HTTPS** is a separate, explicit option for static hosts. It depends on
each provider’s CORS behavior. CelesTrak does not support this browser use; its
relay is recommended. Live AIS never uses a direct browser connection. There is
no public CORS proxy, hostname rotation, guessed substitute endpoint or hidden
demo fallback when direct mode fails.

## Sources, refresh cadence and display limits

These are local conservative policies, **not provider service guarantees**.
Polling pauses in hidden tabs. A cache hit keeps its original timestamps.

| Layer | Actual provider / coverage | Minimum refresh | Maximum display age |
| --- | --- | --- | --- |
| SATELLITES | CelesTrak GP **CSV**, stations / operational GPS / weather groups; capped and deduplicated | 2 hours per group; disk/browser GP cache | 14 days for fetch and each orbital epoch; aging models are marked stale |
| AIRCRAFT | adsb.lol v2, **250 nautical miles around the requested map center**, not worldwide | 5 minutes | 10 minutes for snapshot and individual position reports |
| MIL AIR | adsb.lol `/v2/mil`, provider-flagged military-registered transponders, not all military activity | 10 minutes | 15 minutes; only positioned records are plotted |
| QUAKES | USGS `all_day.geojson`, reported events in the past day | 1 minute | 1 hour for feed generation/fetch; event time is separate |
| LIVE AIS | Optional server-side AISStream, bounded receiver coverage, default Southern California / LA approaches | 30-second browser snapshots | 2 minutes for each reported position |

- **Satellites are predictions, not telemetry.** CSV OMM fields initialize
  `satellite.js` **6.0.2** with `json2satrec`, then SGP4 predicts positions. No
  fabricated TLE conversion or five-digit catalog-number truncation is used.
  The layer shows fetch time and newest/oldest included GP epochs; the selected
  object shows its own epoch. Individual expired orbits stop being drawn.
- **Aircraft are delayed snapshots**, not continuous trajectories. The camera
  can move while the last query’s actual coverage stays displayed. Any short
  motion is explicitly labeled dead reckoning, capped at 30 seconds from the
  report; it is not an observed path. Missing ages/coordinates are not zeroes.
- **USGS generation time is not earthquake occurrence time.** Revisions, gaps
  and filtering/caps remain possible. An empty valid feed is not an error or a
  reason to invent events; a missing magnitude is not displayed as magnitude 0.
- **AIS reports are not complete shipping coverage.** Missing/sentinel values,
  invalid fixes, stale/out-of-bounds positions and unrecognized message types
  do not become vessels. When no position timestamp is available, receipt-time
  fallback is explicitly labeled. No route, voyage history or invented movement
  is substituted.
- A last-good result can be **STALE** only within its display limit. An expired
  layer is **EXPIRED**, its contacts are removed even during an outage, and a
  new successful HTTP response cannot make an old source timestamp current.
  With no usable data the status is **UNAVAILABLE**, not “live.”

### Quotas, failures and cache ownership

The relay accepts only fixed `/api/godseye/{satellites,aircraft,military,quakes,vessels}`
routes, documented bounded parameters and GET requests. The sole POST endpoint
is AIS revocation; it cannot initiate a provider connection. Responses are
schema/timestamp validated, streams and deadlines are bounded, credentials and
referrers are omitted, redirects are rejected, and concurrent consumers share
work. It is **not an authenticated service or an open proxy**. Put access control
and request-rate limiting in front of an Internet-facing installation.

CelesTrak asks for compressed CSV, no more than one GP download per two hours,
and an immediate stop on failures. Any failure stops the other GP groups for
at least 15 minutes and honors a longer `Retry-After`. HTTP 3xx/4xx other than
429 latch **operator review required**; they do not silently restart next day.
A browser redirect failure cannot expose the redirected response’s status, so
it is reported as a network failure and held off rather than following it.

Only after investigating/resolving a latched provider-policy/URL problem may an
operator clear that specific hold: stop the server, remove **only**
`holds.CelesTrak` from `.cache/godseye-relay/state.json`, then restart. In direct
mode, clear only `godseye.live.v3.hold:CelesTrak` in that origin’s local storage.
Do not clear caches/holds repeatedly to defeat a provider restriction.

The two adsb.lol polls nominally cost **432 requests per 24 hours** if both run
continuously. The shared cap is **440 attempts in a rolling 24-hour window**,
counting failures, below the documented 500 unkeyed requests/IP. This avoids
assuming a midnight reset: provider documentation currently disagrees about
window alignment. A pan, toggle, reload or a new viewer does not raise the relay
budget or bypass its cadence. A 429 honors `Retry-After`. Other traffic behind
the same public IP can still exhaust the provider’s quota.

Quota state, cooldowns and GP catalogs are stored under
`.cache/godseye-relay/` (ignored). Only public GP catalogs persist; aircraft,
quakes and vessel positions are not written to disk. Browser storage contains
GP caches and scheduling metadata, **not permission, API keys or device GPS**.
The relay’s coordinator is **one process + one cache directory**, not a global
lock across replicas/IPs. Do not run independent instances behind one IP and
assume their quotas combine. A read-only/lost cache falls back to memory and
cannot preserve limits across restarts. Direct-mode storage is best effort,
per client, and not a coordinated cross-tab/IP quota controller.

## Optional live AIS (server configuration only)

**Lifecycle warning:** AISStream's retrieved documentation announces shutdown on
**31 December 2026 UTC** and says **new API-key creation is disabled**. Do not
plan a new deployment around obtaining a key. The local conservative cutoff is
**2026-12-31T00:00:00Z**: close the socket, clear positions/leases and return
HTTP **410 Gone**. This is a scheduled cutoff, not a claim that the service is
already shut down on the session's 17 November reference date. No replacement
provider or working authenticated session has been verified.

Before that cutoff, without configuration LIVE AIS honestly reports that the
server-side `AISSTREAM_API_KEY` is absent. No key is needed for the other
providers. **Only an existing, legitimately issued key** may be configured
through the server deployment's secret/environment mechanism — **never in
HTML, JavaScript, URLs, chat, a screenshot or a committed `.env` file**.

- `AISSTREAM_API_KEY`: existing server-only AISStream account key; no new-key availability implied.
- `GODSEYE_AIS_BBOX`: optional JSON `[[south,west],[north,east]]`; default
  `[[32,-121],[35,-116]]`. Boxes must be ordered, within world bounds and at most
  100 square degrees; this implementation does not support antimeridian boxes.
- One lazy, compressed WSS subscription is shared by consenting vessel viewers.
  It subscribes immediately on open, requests the three position-report types,
  and keeps at most 1,500 positions. Keys/raw frames are not exposed or logged.
- Viewer leases expire after 65 seconds; revoking the last one closes the
  upstream socket and clears positions. Socket failures use progressively
  longer holds; rejected credentials hold off for an hour. Only a later
  consented snapshot can initiate a retry before the retirement cutoff. Events
  are not durably replayed; cached reports cannot outlive the cutoff.

**No live AIS session has been verified here.** A synthetic WebSocket test is
not proof of provider authentication, available coverage or account permission.

## Controls and webxdc

- Drag / wheel / pinch: orbit and zoom. Click a plotted contact to inspect and
  track it; the card distinguishes predictions, reports and report ages.
- `1`–`6`: STANDARD / CRT / NVG / FLIR / NOIR / SNOW visual effects. These are
  CSS treatments, **not real infrared, night-vision or sensor products**.
- `R`: reset globe. `Esc`: release tracking.
- Commands: `help`, `go tokyo`, `fly lax`, `track ISS`, `track DLH123`,
  `sats|flights|mil|quakes|ships on|off`, `style flir`, `share`, `reset`.
- **SHARE** sends the current camera/style/tracked-target view through
  `webxdc.sendUpdate`; it is an explicit disclosure to the chat. EYES lists
  shared views. The plain-browser stub is not a messenger integration test.

`godseye.xdc` contains the same self-contained **client** as the browser bundle.
A normal offline webxdc host cannot run Node or the relay; real feed access
also depends on host networking and CORS. Installing the archive does not
magically provide a backend or authorize remote requests. No device/APK test
is implied.

## Build and check

```sh
node scripts/build-godseye-network.mjs --xdc
node scripts/build-godseye-network.mjs --xdc --check
sh tools/pack_godseye.sh                 # same builder/inventory, not a second implementation
node scripts/build-html5-browser-catalog.mjs --check
node --test tests/godseye-*.test.mjs
node tests/sgv-atlas-browser.mjs         # real Chromium, synthetic GodEye provider fixtures
node tools/probe-godseye-live.mjs        # explicit real-network attempt, never part of fixture tests
```

The [runtime check record](./docs/research/godseye/runtime-checks.json) separates
deterministic tests, tool retrieval, an unmocked browser, and the genuine relay
attempt. **Actual app/relay live-provider success is not established in this
sandbox**; restricted egress is not repaired by passing mock tests. Source
availability elsewhere also does not prove browser CORS or runtime access.

## Attribution and rights

- Concept/source: Bilawal Sidhu, God’s Eye View; upstream MIT text is preserved
  in [GODSEYE-LICENSE.txt](./GODSEYE-LICENSE.txt). The conversion is not endorsed
  by upstream or any provider. The upstream MIT grant covers **code only**.
- satellite.js 6.0.2: MIT, `vendor/satellite-v6/{LICENSE.md,PROVENANCE.json}`.
- Three.js / OrbitControls: MIT, `vendor/THREE_LICENSE`.
- Natural Earth outlines: public domain, `vendor/world/UNLICENSE`.
- CelesTrak orbital data: credit CelesTrak and observe its usage policy; public
  availability is not a blanket license to relicense all provider material.
- adsb.lol community receiver data: **ODbL 1.0**. Credit the source; database
  redistribution/derivatives have obligations distinct from this app’s code.
- USGS-authored data: U.S. public-domain guidance with credit requested;
  third-party material and logos can have separate restrictions.
- AISStream and optional remote imagery retain their providers’ terms; no
  blanket redistribution/commercial clearance is asserted. Third-party source
  datasets, imagery tiles and observation snapshots are not bundled as fixtures.
