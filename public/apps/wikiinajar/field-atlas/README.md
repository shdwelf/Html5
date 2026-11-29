# San Gabriel Valley · Field Atlas

Open `index.html` through the HTML5 Library or a static web server. All artwork,
controls and content are local; only deliberately followed source links need
network access. No analytics, location or microphone permissions, storage,
account, OS screen lock, or automatic wake lock is used.

- Five original plant-and-animal studies, automatic 15/30/60-second scene
  changes, Pause, manual navigation, Fullscreen and reduced-motion handling.
- Two original **schematic** maps: regional place relationships and the lower
  Gateway-to-Morris reach. Neither is surveyed cartography or navigation.
- `companion.html`: accessible text and source-linked static illustrated pages.
- `san-gabriel-valley-field-atlas.djvu`: eight real color-image DjVu pages,
  including both maps and bibliography. DjVu itself does not animate.

Canonical artwork/data: `js/sgv-{collection,illustrations}.js`. Rebuild:
`node scripts/build-sgv-atlas.mjs --encode` (pinned browser dependencies,
ImageMagick `convert`, and DjVuLibre `c44`/`djvm` required). Without `--encode`,
the script re-stages the checked-in DjVu and regenerates the companion HTML.
The dedicated DjVu Reader carries the same atlas bytes and a local decoder.

Dick Swinney's Glendora records are historical local occurrence evidence,
not a complete current San Gabriel Valley inventory. Humboldt bibliography
and thesis references are precisely distinguished. No Swinney/Humboldt
employment or degree affiliation is asserted. Introduced parrots are labeled.
Original stylized illustrations are not specimen photographs, identification
keys or assertions of a particular plant/animal ecological association.
