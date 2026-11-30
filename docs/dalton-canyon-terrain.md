# Big Dalton Canyon → Tanbark → Mount Baldy

## Working terrain, not another conceptual shell

The Dalton experience is a **nested part of the existing SGV collection**, at
`public/apps/sgv-screensaver/dalton/index.html`. It does not create another
catalog app or rename the original Workbench. Open it from the SGV screensaver,
or run `npm run serve:dalton` for a read-only preview bound to `0.0.0.0:4234`.
The preview opens the project at its root and serves public files only.

The viewer provides real local WebGL terrain, orbit/pinch/zoom, five regional
camera frames, trail/place/mesh controls, a north-up derived map, search/category
filters, 25 evidence-qualified cards and an explicitly started 18-second card
sequence. It starts with **Dalton Hotshots, then Mail Box BBS / John Hentsch**.
The sequence is editorial storytelling, **not a walking route**. There is no
made-up trip through SDEF. Playback is off initially, stops when the document is
hidden, and never bypasses the user's reduced-motion preference with autoplay.

The static source register, actual historical map reproduction and downloads
remain readable without WebGL. With JavaScript disabled, use `research.html`
and the ordinary download links. Source websites require a connection; viewer
assets do not. Serve the directory over local HTTP/HTTPS; `file://` module/fetch
restrictions are not claimed to work. No geolocation, accounts, analytics,
remote fonts, network feeds or personal data import is required.

## Actual elevation and exact geometry

| Property | Retained evidence |
| --- | --- |
| Provider | USGS National Map 3DEP bare-earth elevation ImageServer |
| Requested WGS84 envelope | west −117.86, south 34.145, east −117.595, north 34.315 |
| GeoTIFF | 819 × 635, one-band Float32, EPSG:32611 / UTM zone 11 north |
| Returned bounds, meters | E 420690–445260; N 3778380–3797430 |
| Export spacing | 30 × 30 m; bilinear service resampling, raster function `None` |
| Raster extrema | 258.6865234375–3065.367431640625 m |
| Display grid | 206 × 160 = **32,960 exact source-pixel-center heights** |
| Triangles | **65,190**, identical browser and VRML connectivity |
| Decimation | every fourth source row/column, plus the last; usual 120 m, final intervals 60 m |
| Local origin | E 432975 m, N 3787905 m; x east, y elevation, z south |
| Vertical exaggeration | **1×**, one world unit = one meter |
| GeoTIFF SHA-256 | `7d789e4d8425961ef83c661ab1ef0ccab6276373fdded0a2f4a43fcfffc8a9e2` |
| Float32 display-grid SHA-256 | `826fa8cb50429a2e32666d16c8bf35b080769f0087397bbeb0ef5c7c4cd894cb` |

These are **service-export and display spacings**, not native lidar resolution,
local accuracy or survey control. Twenty-nine intersecting source-catalog
records all report NAVD88; they are **candidate source records**, not verified
per-pixel contributor selection. The GeoTIFF band has no encoded vertical-unit
value. Meter interpretation follows the elevation service, not a newly measured
vertical datum. No datum reconciliation or independent ground-truth check has
been performed. NGVD29 altitudes on historical gage pages are not substituted
into the elevation surface.

`dem-grid.f32` retains the exact little-endian Float32 values. The standalone
VRML97 `IndexedFaceSet` writes full numeric values, **not millimeter-rounded
terrain**. The browser uses those same values and shared triangle-generation
code. The source raster is not filled, smoothed into an invented surface,
vertically exaggerated or replaced when unavailable. Shading and elevation tint
are visualization, **not aerial imagery, vegetation cover or reconstruction of
historical land cover**. The older Azusa Canyon world remains clearly labeled
**authored arbitrary-unit conceptual geometry**; it is not relabeled as DEM.

### Acquisition, preservation and the two clocks

Raw source responses, receipts, hashes and GeoTIFF live under
`assets/sgv/dalton-dem/`. The chain is recorded separately in
`assets/sgv/dalton-evidence-chain.json`:

1. Original successful acquisition: run
   [46463795204](https://github.com/shdwelf/Html5/actions/runs/46463795204), source
   commit `2c1e8b54d3f9693bfc8c2d8fdce57583914f94bf`.
2. Direct sandbox artifact download failed at a signed blob URL. A later fresh
   acquisition run failed; it is **not** the retained dataset.
3. Successful preservation run
   [46464620267](https://github.com/shdwelf/Html5/actions/runs/46464620267) reused
   the original successful same-branch artifact, independently verified it and
   committed bounded evidence as `42b4d7fe25be9d4d3bc7cb21af19f546a07d09f9`.
4. Local rasterio verification independently reopened the actual GeoTIFF,
   checked header/affine/bounds/extrema/NoData, recomputed exact mesh equality,
   and checked receipt URLs/hashes and City feature geometry.

The atlas has a **2026-11-17 editorial reference label**. GitHub and the retained
runner/server receipts report **2026-11-30** acquisition timestamps; USGS text
reports data published as of November 23 and an attribution dated November 24.
Those observations are retained verbatim and **not represented as an as-of-
November-17 dataset**. The preservation-run identity is not substituted for the
original acquisition identity. Original receipt bytes/manifests are immutable;
new explanatory metadata is outside that original hash manifest.

## Official trails, not invented connections

Thirteen City of Glendora GIS features were acquired in EPSG:4326. Their XY
vertices are converted to UTM11N with a bounded WGS84 transverse-Mercator
implementation, independently checked against rasterio/PROJ coordinates to
within 1 mm. That **numerical agreement is not source positional accuracy**.

Display draping splits line segments at terrain-grid and diagonal crossings so
lines follow the same display triangles. Lines have a disclosed **12 m symbolic
vertical lift** for legibility; this is not measured trail elevation or width.
The separate official City trail sign lists **14 trails**. Its names, segment
lengths and usage are retained alongside—not substituted for—the GIS attributes.
For example, Colby has `1.5 Miles` in the GIS and 0.7 miles on the sign. The
unreturned **Swinney Trail is listed but has no invented line**.

Poop-Out is hiking-only on the sign, **not equestrian**. Lower Monroe and Colby
have signed multi-use segments. Longer road descriptions and historical
proposed horse connections do not justify extending GIS linework to Tanbark or
Baldy. Signed use does not guarantee current access.

## Five place points; twenty deliberately unplaced stories

Only these source-qualified public anchors receive terrain point symbols:

- Dalton Camp / Hotshots: approximate OSM-derived public-station point. OSM
  contributors / ODbL attribution is retained. It is not a footprint or access
  invitation.
- Big Dalton Dam: Library of Congress HAER catalog coordinate, not surveyed
  crest, arches, chambers or infrastructure geometry.
- Historic USGS Dalton Creek gage 11086000 and Little Dalton Creek gage 11086500:
  **map-interpolated locations, source accuracy ±5 arc seconds**. These are not
  live flow readings, seismographs or debris-basin boundaries.
- Tanbark: the 1988 Forest Service report's **whole-arc-minute coordinate**.
  Coarse regional anchor, explicitly labeled as such—not a building location.

The evidence-qualified register covers the Girl Scout Hut, remembered Boy Scout
hut, archery range, chair, Goatman tunnels, beekeeper setup, dam/debris basins,
Caltech/Benioff instruments, horse-trail leads, SDEF, Tanbark, resort, both Sierra
Club facilities, MBZC and trout-pool history. Unsupported building, entrance,
pond, lift, route and private-home geometry is **not invented**.

Important distinctions:

- Hotshots history describes 1953 organization and CCC/Tanbark moves before the
  1970 facility. It does not prove a remembered BBS's adjacency.
- The Mail Box BBS/operator pairing is a **directory-indexed lead**; the relevant
  full-directory passage has not been independently inspected in retained
  evidence. No address, phone number or guessed BBS building is republished.
- The documented Girl Scout facility does not identify the remembered Boy Scout
  hut. YMCA / Camp Miller is a separate lead, not an assumed match.
- The 1951 Caltech auxiliary station, early-1952 Benioff strain instrument in a
  Flood Control District tunnel, and SDEF's Fern Canyon/hydrologic instruments
  are separate histories. The experimental tape recorder described in 1951 was
  in Pasadena. None establishes a Goatman identity or tunnel entrance.
- Harwood Lodge and the higher San Antonio Ski Hut are different facilities.
  The dedicated hut page's 1936/8300-ft account differs from a general directory;
  this discrepancy is disclosed rather than averaged.
- MBZC is confirmed as an institution; conflicting secondary coordinates were
  not turned into compound geometry. The 2020 trout-pool closure announcement
  is historical evidence, not verification of present operating status or proof
  of any Dalton pond remembered separately.

### Beekeeper and fairground follow-up

The user's two fairground leads are retained without merging the venues or
assuming that a fair exhibitor kept the remembered canyon hives:

- **Pomona: LA County Fair / Fairplex.** LACBA's [2016 Bee Booth report](https://www.losangelescountybeekeepers.com/blog/2016/9/7/bee-booth-2016-labor-day-weekend.html)
  locates the booth across from the Big Red Barn at the Pomona fairgrounds,
  1101 West McKinley Avenue. Its [2019 report](https://www.losangelescountybeekeepers.com/blog/2019/10/4/cts7g57st5l3whdqpl27htqxhhon23)
  credits **LACBA and Beekeepers Association of Southern California (BASC)**
  volunteers. These inspected records name the LA County Fair, not a Pomona
  State Fair, and establish no Dalton affiliation.
- **Antelope Valley: Lancaster.** The [official fair page](https://avfair.com/about-us-cloned-287679/)
  identifies the venue at 2551 West Avenue H. The [county ACWM resource sheet](https://file.lacounty.gov/SDSInter/acwm/235365_PollinatorInformationResources8-15.pdf)
  lists **Antelope Valley Beekeepers, LACBA and BASC separately**; the
  [local vector-control district](https://www.avmosquito.org/bee-resources)
  refers readers to AV Beekeepers. [Lee's Bees](http://www.lees-bees.com/Raw-Honey.html)
  self-reports comb-honey awards at the August 2016 AV Fair. This is not an
  independently checked award result, an association exhibit record or a
  canyon-keeper identification. A direct AV Beekeepers fetch failed; that is
  not evidence that the organization or its historical records do not exist.
- **A direct Big Dalton historical observation:** [My Own 100 Hikes, posted
  23 April 2010](https://myown100hikes.blogspot.com/2010/04/hike-49-big-dalton-canyon.html?m=1),
  reports a hike on **21 April** and stacks of hive boxes in a debris basin
  reached from a side road. The page links a hive photograph; its image bytes
  were not separately downloaded or visually inspected here. This personal
  eyewitness record supports historical hive presence, not a named basin,
  operator, permit, association or match to the user's childhood time window.
- **A separate Monroe lead:** [Dan's 27 February 2011 account](https://danshikingblog.blogspot.com/2011/03/lower-monroe-road-hike-february-27-2011.html?m=1)
  describes an apiary site near the ridge north of his “Summit 3397,” explicitly
  with **no beehives present**. It is not assumed to be the debris-basin site.

The source cabinet now has **34 sources for the same 25 cards**. The beekeeper
card advances from an unsupported recollection to qualified historical leads,
but remains one of **20 unplaced cards**. No hive marker, basin polygon, summit
coordinate, keeper identity or current route/access claim is invented. Regional
Henry Dalton bee history and an obsolete club-registration listing do not
identify this apiary. Next useful records are dated fair booth/exhibitor files,
association newsletters or public agency apiary permits matching the relevant
years; none has yet supplied that link.

### The actual historical facility map

`assets/sgv/dalton-history-maps/tanbark-facilities.jpg` is a **700 × 416 historical
map reproduction**, not generated artwork. The source is the Fire Imaging
legacy SDEF map page, which reports modification on 29 April 2003. After a
direct image fetch returned HTTP 500, image search retrieved the viewed
reproduction. Its bytes are **not claimed to match a current origin response**.
The accompanying manifest records this method, original image reference, hash,
attribution and limits. Individual cartographer/reuse license is not stated in
the viewed image; no public-domain status is invented.

Visible labels include the lysimeter tunnel and instrument building, soil
storage building, barracks, mess hall, fire-climate building, lab/office, CCC
bunkhouse and support structures. **The labeled lysimeter tunnel is not thereby
identified with Benioff's tunnel or the remembered Goatman tunnels.**

The map has no established scale/control points here. It remains an
**unrectified historical schematic**, readable in `research.html#tanbark-map`.
No building footprints, 3D structures, current inventory or underground links
are traced from it. The 1999 facilities plan's count of 23 structures is a
historical source claim, not a count independently established from this image.

## Access and research boundaries

**SDEF is closed to public recreation** under the cited Forest Service notice,
subject to its specified permits/official-duty exemptions. An old map is not
access permission. No public canyon-to-Baldy through-route is modeled. Dam,
fire-facility, religious-community and operator rules still apply. Do not enter
flood-control or research tunnels.

The source register preserves citations and explicitly separates oral-history
leads from established facts. Ida Meacham's published civic/trail contribution
is documented; public canyon roles for the other named-person leads remain
unverified. The street-number leads have not been associated with people or
plotted as private residences. No resident dossier, personal police history or
allegation is included.

Searx.space is a search-instance directory, not itself the result of a search
across every instance. BareSearch/Utilibre attempts did not establish the
remaining identifications. **No LexisNexis subscriber search was performed.**
Public WildCAD examples are dispatch records, not police convictions or a
comprehensive canyon incident history. These gaps remain open rather than being
presented as negative findings.

## Build, verify and keep

```sh
# Entire viewer generation and normal tests use retained local data only.
npm run build:dalton
npm run check:dalton
npm run test:dalton

# Independent GeoTIFF validation (optional pinned acquisition/verification deps).
python3 -m pip install --target .cache/dalton-python -r tools/requirements-dalton.txt
PYTHONPATH=.cache/dalton-python python3 tools/verify-dalton-dem.py assets/sgv/dalton-dem
PYTHONPATH=.cache/dalton-python python3 -m unittest discover -s tests -p 'test_*dalton.py' -v

# Read-only preview, default 0.0.0.0:4234.
npm run serve:dalton

# Existing SGV / wiki deliveries include this nested companion.
npm run build:sgv
npm run build:wikiinajar
JAVA_HOME=/path/to/jdk npm run build:sgv-delivery
```

The browser and VRML share source-height and triangle code. Node tests parse
real VRML97 with Three's loader and compare **every resulting triangle vertex**
to the source Float32 grid. Negative tests corrupt copies of the retained data,
including rehashed false samples, NoData and wrong transforms; no synthetic DEM
is used as the deliverable. Chromium tests deny external requests and exercise
actual rendering, mobile geometry, controls, search/tour, real completed file
downloads, static research reading and honest failure paths.

Generated files are hash-listed in the nested `manifest.json`. Key downloads:

- `dalton-baldy.wrl`: standalone VRML97, local geometry, no remote `Inline` or
  texture dependency.
- `usgs-3dep.tif`: exact retained service export.
- `dem-grid.f32` + `scene.json`: exact sample grid, metric frame and source-qualified
  overlays.
- `dalton-map.svg`: self-contained north-up shaded map derived from the same grid.
- `dem-provenance.json`, `source-catalog.json`, `evidence-chain.json` and
  `historical-map-provenance.json`: distinct source and preservation records.

This is browser/format/evidence acceptance only. It does **not** establish
Android instrumentation, physical-device performance, messenger/Webxdc-host
acceptance, private-recipient delivery, current land access or surveyed facility
accuracy. PR260's separate native acceptance gates are unchanged.
