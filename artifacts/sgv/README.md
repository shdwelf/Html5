# San Gabriel Valley · a field atlas in a real JAR

`wiki.in.a.jar` is the **new 2026, focused public field-atlas edition** of the
repository’s ACME/TJWS Java server. It is an actual executable JAR with compiled
JVM classes and bundled web assets, not a renamed ZIP/XDC or a full-repository
backup. No private school, family, cloud or wallet research is in this edition.

## Read it

Install Java 11 or later, move this directory wherever you want, then run:

```sh
java -jar wiki.in.a.jar 3003
```

Open `http://127.0.0.1:3003/`. Choose **San Gabriel Valley Field Atlas** on the
wiki main page (or use the sidebar): the illustrated eight-page DjVu opens
inside the wiki. The top navigation opens the animated **Field Atlas**,
**DjVu Reader** for your own local files, **Azusa Canyon** / conceptual VRML97,
and **Dalton → Baldy** / actual USGS DEM and metric VRML97.
The DjVu contains **five color plant/animal studies, two schematic maps and
bibliography notes**. The DjVu pages are static; the HTML screensaver is animated.

All art, maps, decoder and 3D dependencies are inside the JAR. No account, GPS,
feed, native DjVu plugin or network connection is needed to read the collection.
External source links are optional. The local file reader does not upload files.
Its ebook desk also converts bounded local TXT/Markdown/HTML, unencrypted EPUB/FB2,
CBZ and raster files into real **lossy 900×1350 / 150-DPI DjVu**, with the GPL
encoder and exact corresponding source bundled. Keep the original accessible
book: no OCR, DRM removal or source-layout preservation is implied. The separate
MIT djvu-rs decoder can immediately render the result for inspection.
The atlas is stored once in the wiki's `media/` and shared by both companions.

The default bind is loopback. `--bind 0.0.0.0` is for an explicitly trusted-network
preview, not public hosting of private wiki edits. Read-only server mode is the
default; browser wiki edits stay in the browser profile and can be exported.

## Evidence and limits

- Species selection is chiefly grounded in Dick Swinney’s Glendora work;
  bibliography includes James P. Smith Jr. and Jeffrey B. Froke through Humboldt.
  This does not establish a Swinney–Humboldt affiliation or a current census.
- Artwork is original and deliberately stylized, not an identification key.
  Red-crowned parrots are explicitly marked **introduced / feral**.
- The two illustrated DjVu maps are **schematic**, and Azusa Canyon terrain / river / road geometry is
  **authored, in arbitrary units, not surveyed or georeferenced**. No navigation,
  dam engineering or current-access accuracy is implied.
- The separate **Dalton → Baldy** world uses actual retained USGS 3DEP elevation:
  32,960 exact display-grid heights, 65,190 faces, one unit = one meter and 1×
  vertical scale. Thirty-meter export spacing is not source accuracy. Its 13
  official City GIS trail features, 25 evidence-qualified cards and historical
  Tanbark facility-map reproduction keep unsupported geometry unplaced. **SDEF
  is closed to public recreation**; no public through-route is drawn.
- Arroyo Seco’s house lead is in **Los Angeles**. Lummis Home is only a candidate.
- **Castle Park, not Medieval Times**, is the souvenir lead. Sherman Oaks and
  Riverside are separate venues. No exact letter-opener identification or park
  gift-shop provenance has been established.

Full text and sources: [field-atlas notes](../../docs/san-gabriel-valley-field-atlas.md)
and [Dalton terrain/evidence report](../../docs/dalton-canyon-terrain.md).
`release.json` records measured JAR/DjVu sizes, digests and source-snapshot scope.
Verify the JAR locally with `sha256sum -c SHA256SUMS`.
[verification.json](./verification.json) preserves the earlier scoped review
with its own historical artifact identities and test counts; it is not silently
re-dated to match a later rebuild. The [current follow-up validation receipt](../../docs/research/metasearch-readiness/validation.json)
separately identifies the later rebuilt JAR/XDC and actually executed checks.
A test of one edition is not proof of another; no Android APK/device,
live-provider or messenger-host success is inferred.

## Rebuild / verify

From the repository root, with Node dependencies installed and a JDK available:

```sh
JAVA_HOME=/path/to/jdk node scripts/build-sgv-delivery.mjs
node --test tests/sgv-atlas.test.mjs tests/dalton-terrain.test.mjs tests/godseye-*.test.mjs
node tests/dalton-terrain-browser.mjs
node tests/sgv-atlas-browser.mjs
node tests/sgv-wiki-xdc-browser.mjs       # separately validates the classic XDC
JAVA_HOME=/path/to/jdk SGV_JAR_INTEGRATION=1 node --test tests/sgv-jar.test.mjs
```

The shared builder stages the atlas in both the classic browser wiki/XDC and
new Java editions. Other generated Java/TiddlyWiki variants remain in ignored
`dist/wiki-field-atlas/`. The historical **0.8 patch** is a separate build which
requires the original distribution ZIP; this deliverable is **not** that release.
