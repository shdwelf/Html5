# News Globe · GodEye Earth

News Globe now uses `js/godseye-earth.js`, the **same local Three.js renderer,
vector basemap, coordinate transform and camera controls used by GodEye**. It is
not an iframe, a screenshot of GodEye or a second CDN globe. Natural Earth and
Three.js notices are included in the app bundle; GodEye's upstream code-only
MIT attribution is preserved in `GODSEYE-LICENSE.txt`.

## Run and deploy

```sh
npm ci
node scripts/build-news-globe-network.mjs
node tools/serve-news-globe.mjs
```

Open port **4176**. The server binds to `0.0.0.0`, accepts forwarded preview
hosts and serves only the reviewed News Globe bundle. It is not a feed proxy.
The library entry is `public/network-apps/news-globe/index.html`; package the
**whole directory**, not just its HTML. The canonical authoring source remains
`apps/news-globe.html`. The network Android profile copies this complete bundle
onto its isolated per-app origin; public/offline/private inventories do not
change. No Android/device or messenger runtime verification is claimed here.

For GodEye's independent feeds and same-origin relay, follow
[GodEye setup](./GODSEYE.md). News's local globe does not silently enable those
satellite/aircraft/vessel layers or reuse their consent.

## Explicit, revocable network use

- Starts **disconnected every session**. Earth, local country geometry and
  retained article snapshots do not require a CDN or provider connection.
- **Connect news** requests the commit-pinned Plenary OPML directory, then
  selected feeds through **rss2json**, an independent RSS-conversion service.
  GitHub and rss2json see the requesting IP; rss2json receives the source feed
  URL. This is a service dependency, not a way around restricted sandbox egress.
- RSS URLs and user-opened article links must pass the credential-free HTTPS
  hostname validator. This is a syntax/local-host guard, not DNS attestation,
  publisher verification, a server-side SSRF guarantee, or a health check.
- rss2json currently documents **20 feeds and source-cache updates every six
  hours on Free**, not real-time news. Selection is capped at 20, duplicate URLs
  are removed, and successful feeds are not requested again within six hours.
  Requests are bounded, timed out and aborted on disconnect. Rate-limit holds
  honor a longer `Retry-After` and persist with per-feed cadence across reloads.
  Clearing the article cache does **not** clear this provider policy state.
- Default extras are **off**. The inherited multilingual URL directory is a
  historical discovery list, **not** an assertion that every entry is alive,
  trustworthy or covered by the conversion service. Invalid/non-HTTPS entries
  are excluded; enabling extras still respects the 20-feed selection cap.
- Only the specifically reviewed BBC HTTP URL is replaced with its HTTPS
  equivalent. There is no blanket HTTP-to-HTTPS rewrite. Unavailable OPML uses
  a clearly reported cached directory or the documented HTTPS fallback list;
  this substitutes **source URLs**, never articles or observations.
- No automatic Nominatim queries, device geolocation, remote thumbnails,
  tracking pixels, public CORS-proxy fallbacks, API keys or fixture contacts.
  Unmatched headlines remain readable without a plotted location.

## What the display means

Pins are **approximate text matches** to a small local gazetteer. A country
centroid/capital or ambiguous name is not an event's surveyed location. They
must not be interpreted as satellite/aircraft detections or operational news
verification. Pins age out after at most 24 hours; cached source timestamps are
not reset on restore. If publication time is unknown, a pin expires from the
original receipt time instead; reload does not renew it. Older retained stories
can still be read without an active map pin. Fetch/receipt time is separate
from publisher time. An
unknown or timezone-free publisher time stays explicitly unverified; the raw
publisher string is retained rather than being relabeled as "now".

The day/night shader is an approximate clock-based astronomical model, **not
live imagery**. Rotation, camera fly-to, article hit testing, overlapping-story
selection, ticker and detail/source links remain local. If WebGL is unavailable,
the news list and consent controls remain usable without an external renderer.
Disconnect aborts pending requests and labels retained stories **cached/offline**.
A service error is shown as unavailable; synthetic articles are never inserted.

## Updates, references and tests

The optional update checker is consent-gated. Candidate remote HTML can be
**downloaded for manual review**, never auto-executed or applied via a blob URL:
a modular app requires its matching asset directory. A candidate hash/version
is not a signature or publisher authentication.

See the [link/source review and bibliography](./GODSEYE-NEWS-SOURCE-REVIEW.md)
and [GodEye provider audit](./GODSEYE-SOURCE-REVIEW.md).

```sh
node scripts/build-news-globe-network.mjs --check
node tools/check-godseye-news-links.mjs
node --test tests/news-globe.test.mjs tests/godseye-*.test.mjs
node tests/news-globe-browser.mjs
```

Deterministic/browser fixtures validate local behavior, not live provider
availability, CORS, subscription rights or story accuracy. This sandbox's
restricted egress has **not** established a successful genuine GodEye or News
feed in the application. Research-page retrieval is separate from app transport.
