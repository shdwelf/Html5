# SoCal Subsurface: survey marks, not just place names

Research reference label: **2026-11-17**, **not a certified retrieval date**. No independent acquisition timestamp or complete byte-preserved source capture is retained. This is source research and an offline, curated **22-record sample**, **not** a new control survey, a complete California inventory, or confirmation of current monument condition.

## What is delivered

Open `socal-subsurface.html` or the self-contained `socal-subsurface-inlined.html`. **SURVEY MARKS** opens a dedicated register. Survey glyphs also have their own overlay checkbox, are pickable in 3D, appear in the relief/plan views, and can be found through the main search by PID/designation. The register filters by mark family, positioning method and dated report; its JSON export retains each record's datum, epoch, source excerpt and qualifications.

The offline dataset comprises **9 CGS/NGS-family, 4 USGS-family and 9 county/other records**. The USGS-family count includes HOT SPRINGS, whose USGS disk evidence conflicts with the CGS code in an undated history row; that ambiguity is shown, not resolved by guesswork. Geographic coverage emphasizes Glendora/Azusa, with illustrative marks at Mount Wilson, Lookout Mountain, Big Bear, San Jacinto, Palomar/Hot Springs, Santa Cruz Island, Liebre, Diablo Canyon and Mount Whitney. There are deliberate geographic gaps. No result in this sample does **not** mean no marks exist there.

## The two surveys are not interchangeable

- **NOAA National Geodetic Survey (NGS)** is the successor to the **U.S. Coast & Geodetic Survey (CGS/USC&GS)**. Its Integrated Database publishes datasheets with permanent identifiers, horizontal/vertical control and descriptions/recovery history. The custodian of a datasheet need not be the agency that set a mark.
- **U.S. Geological Survey (USGS)** is a different agency. Its Library states that there is no single central repository of all USGS benchmarks. Some USGS marks also have NGS datasheets; that does not reassign their origin to NGS. For missing USGS-set-mark records, the published contact is `tnm_help@usgs.gov`. No email or other contact was sent in this work.
- NGS records also contain county/state/private marks. For example, **GLENDORA C 5 / EV3846** is recorded as monumented by Los Angeles County (CA-037), not by NGS merely because it has an NGS PID.
- **GNIS names, USGS quadrangle names and topo-map symbols are not monument-control records.** An NGS datasheet's `USGS QUAD` field names a map sheet; it is not setting-agency evidence. Existing GNIS points stay in their own gazetteer layer.

Primary references: [NGS datasheet FAQ](https://www.ngs.noaa.gov/datasheets/SurveyMarks_FAQ.shtml), [USGS benchmark introduction](https://libraryguides.usgs.gov/benchmarks/intro), [USGS benchmark FAQ](https://www.usgs.gov/faqs/how-can-i-find-survey-benchmark-and-triangulation-station-information), [NGS DSDATA specification](https://www.ngs.noaa.gov/DATASHEET/dsdata.pdf).

## Discovery and verification method

The user-requested metasearch paths were exercised and logged in `search-log.json`:

1. **searx.space** is an instance-status directory, not a search endpoint. It provided instance discovery.
2. **baresearch.org** returned no results for the attempted benchmark queries. This is logged as a search failure, not negative monument evidence.
3. **libresearch.space** initially returned useful NGS/USGS agency and datasheet links; more specific later queries returned no results.
4. **utilibre.org** is the tools directory; its actual SearXNG endpoint is **search.utilibre.org**. Queries worked but were noisy, including unrelated results.
5. Direct supplementary searches supplied possible PIDs, not accepted coordinates. Every plotted record was then checked against its **individual official NGS datasheet**, not a search snippet.
6. Crucially, the [official NGS map landing page](https://geodesy.noaa.gov/datasheets/ngs_map/) links [NOAA's authoritative ArcGIS item 115c4a38412a470d933d4e44404142da](https://noaa.maps.arcgis.com/home/item.html?id=115c4a38412a470d933d4e44404142da). Its item metadata identifies owner `NGS.GIS_noaa`, NOAA/NGS attribution and CC0/public-domain data. Bounded/name queries of that service located the Glendora/Azusa PIDs that generic metasearch had missed. Service metadata says weekly Sunday updates; this is **not** a guarantee that a particular mark has been recently observed.
7. Coordinates, current-section datum/realization, published epoch if any, height precision/method, marker/setting/stamping, monumenting agency code and dated recovery history were transcribed from individual datasheets into `datasheet-excerpts.json`. Selected source lines are shipped with every offline record. The excerpts are **not full 80-column DSDATA files** and are explicitly labeled as selected/transcribed lines.

The build is network-free and reproducible: `node scripts/build-socal-survey.mjs` generates `js/socal-survey-data.js`; `--check` detects stale generated data and the source SHA-256 is embedded in its metadata. The parser fails on missing current datum-qualified position/height, mixed PIDs, duplicate PIDs, unknown methods, invalid coordinates and future-dated mark history. No runtime API key or network access is needed. URLs open only on an explicit user action.

### Research label, acquisition and source dates are different evidence

The path/reference date **2026-11-17** is a research label, not proof these pages were acquired that day. The retained NGS response headers reported **2026-11-29**. That source-reported date is preserved, but neither a CGI header nor ArcGIS edit metadata independently timestamps this local transcription. There is no retained byte-complete capture/receipt from which to certify an acquisition time: **`recordedOn` and `acquisitionTimestamp` are now null**. The earlier 17-November retrieval claim and the resulting clock-discrepancy inference are withdrawn; no new fetch is claimed by this correction.

The UI/export keep `referenceDate`, unknown acquisition and `sourceReportedDate` separate from **dated mark observations**. The latest mark report in the sample is in 2025. An explicit `historyCutoffDate` bounds accepted history independently of acquisition and source-header dates; the parser rejects later reports or a missing/invalid cutoff instead of silently losing that guard when `recordedOn` is null. None of these dates certifies present-day monument condition.

## Precision and interpretation rules

| Source item | Viewer treatment |
| --- | --- |
| PID vs designation | PID is the identity. Identical WHITNEY designations are not merged. RESET and reference-mark records stay distinct. |
| NAD 83 realization / epoch | Retained verbatim. A realization year is not silently substituted for a missing coordinate epoch. No epoch propagation or WGS 84 conversion is claimed. |
| ADJUSTED position | Source order is shown when available; no numeric accuracy is invented from an order label or decimal count. |
| HD_HELD1 / HD_HELD2 | Retain the source classes (approximately ±3 m / ±10 m per NGS definitions). These are not high-precision horizontal control. |
| SCALED position | Approximate map-derived position. The selected local datasheets report approximately ±180 m in their SPC accuracy lines. Decimal conversion does not improve it. |
| NAVD 88 / VERTCON3 | Modeled conversion of an older NGVD 29 height, not new NAVD 88 leveling. Inherited vertical order is explicitly attached to the superseded height, not presented as a fresh NAVD 88 order. |
| READJUSTED height | Older observations constrained to newer heights in a crustal-motion area; source warns of approximate relation to neighboring heights. |
| SCALED height | Read from a topographic map; never promoted to leveled control because a disk says “BENCH MARK.” |
| GOOD / POOR / MARK NOT FOUND | Dated reports with reporter codes, not today's condition. Not found is not confirmed destruction. No dated recovery remains unknown. |
| Stamping / logo / history | Kept separately. A stamped year is not necessarily the setting year; a recovery agency is not the setter. Conflicting evidence is retained. |
| 3D Y / terrain | Glyphs are enlarged, draped cartographic symbols. Published orthometric height is an attribute, not a terrain constraint or glyph Y. All glyphs move with the shared terrain exaggeration. |
| JSON export | Datum-qualified register, **not RFC 7946 GeoJSON**, which would misleadingly imply WGS 84 coordinates. |

The optional 3DEP grid is absent in a normal checkout and the terrain is then synthetic. Even installing a DEM does not establish datum/epoch agreement with the marks. No routing, monument recovery, property boundaries, construction staking, or underground-utility location should be based on this layer. Do not disturb marks, open road covers, enter restricted land, or treat historical directions as permission. Call 811 before digging.

## Examples that drove the design

- [EV3846 — GLENDORA C 5](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=EV3846): county mark, NAD 83(1992), epoch 1991.35, adjusted horizontal position; NAVD 88 height 791.8 m via VERTCON3. The 2023 report says the station was good but reference mark 2's pedestal was uprooted. Those are different objects.
- [EV3375 — 11 19 D](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=EV3375) / [EV3376 — 11 21 D](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=EV3376): Azusa-area county marks whose horizontal locations are handheld classes HD_HELD2 and HD_HELD1, while their heights are READJUSTED. “Published benchmark” does not mean both axes are survey-precise.
- [EW1864 — WILSON PEAK](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=EW1864): USGS monumentation history in 1890; later CGS work and 2007 MARK NOT FOUND report. [EW1863 — WILSON PEAK RM 3](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=EW1863) is a separate CGS reference-mark PID, with 1956 monumentation despite an 1890 stamping.
- [EV4031 — LOAF](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=EV4031): CGS origin with a USGS recovery in 1970. That recovery does not make it USGS-set.
- [GT1811 — WHITNEY](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=GT1811), [GT1813 — WHITNEY](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=GT1813), [GT1810 — 14502](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=GT1810): distinct CGS/USGS disks meters apart, with different height methods and damage histories. They are not deduplicated or artificially separated on the map.
- [DX4968 — HOT SPRINGS](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=DX4968): USGS logo/description versus undated CGS MONUMENTED history. Classified as a USGS-disk record while **original setter/date remain unresolved**.

## Leads rejected or left open

- The older `maps1.arcgisonline.com/.../NGS_Geodetic_Control/MapServer` describes a **2011** download/reprojection. It is not silently used as current authoritative data.
- [GS0799 — TELESCOPE](https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=GS0799) contains an unvisited target observation and ambiguous monument evidence; investigated but not included as a verified disk inventory record.
- [Bulletin 342 (1908)](https://pubs.usgs.gov/publication/b342), *Results of spirit leveling in California, 1896 to 1907, inclusive*, and [Bulletin 788-D (1928)](https://pubs.usgs.gov/publication/b788D), *Topographic instructions ... Leveling*, provide historical research paths, not ready-to-plot modern coordinates. No historical location descriptions were geocoded into invented control points.
- Missing USGS marks need publication/field-office research; other local monuments may require the county surveyor's own records. NGS expressly notes that not all other-agency marks enter its database.
- Modernized NSRS documentation was inspected, but a rollout plan is not evidence that a datum conversion has occurred for these records. No records were relabeled NATRF2022/NAPGD2022.

## Validation commands

```sh
node scripts/build-socal-survey.mjs --check
npm run build:socal-subsurface
node --test tests/socal-survey.test.mjs
node --test tests/socal-survey-browser.test.mjs tests/socal-subsurface-browser.test.mjs
npm run check:socal-subsurface-inlined
```

The dedicated browser suite covers offline source/staged/inlined builds and **extracted** Webxdc archives, register filters, PID search/reveal, dated-condition dossiers, native-datum JSON export, actual scene picking, exaggeration, and the mobile panel. Test results belong to the execution log, not a claim that source data has been field-verified.
