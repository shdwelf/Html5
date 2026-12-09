# Pi hardware: evidence, comparison and limited native-source audit

This is an **incomplete research handoff with complete catalogue row accounting**,
not a claim to have researched all 356 entries independently or engineered 356
boards. Main report and retained deliverables:

- [`docs/catalogues/pi-research/pi-hardware-research-report.md`](../../docs/catalogues/pi-research/pi-hardware-research-report.md)
- [`pi-hardware-comparison.xlsx`](../../docs/catalogues/pi-research/pi-hardware-comparison.xlsx)
- [`pi-hardware-comparison.csv`](../../docs/catalogues/pi-research/pi-hardware-comparison.csv)
- [`design-source-matrix.csv`](../../docs/catalogues/pi-research/design-source-matrix.csv)
- [`blueberry-native-eagle-and-boms.zip`](../../docs/catalogues/pi-research/blueberry-native-eagle-and-boms.zip)

## Current owner order: sourcing/documents/BOMs FIRST

Finish **chip sourcing, actual whitepapers/technical documents and BOMs for all356
entries /29 groups before further schematics**. PR274 stays unmerged until the
owner's hardware-schematic condition is genuinely met. Then preserve bounded
VLSI/VHDL → National Instruments → MATLAB → actual bootable GEE QCOW2/ISO.
Earlier schematic/HDL tranches below are historical, not permission to skip this
gate. `deferred/render_schematics.py.disabled` is an inert, never-run/tested draft,
not an enabled renderer or a delivered schematic.

New canonical supplement: [`pi-component-evidence.json`](../../docs/catalogues/pi-component-evidence.json).
Its [component report](../../docs/catalogues/pi-research/component-research-report.md)
and [356-row prerequisites](../../docs/catalogues/pi-research/component-coverage.csv)
separate cited chip/platform labels, genuine typed documents, scalar BOM rows,
quantity/MPN/population conflicts and primary distributor leads. **All356 remain
open; no source table is a procurement-complete BOM.** Whitepapers are not
invented by relabelling datasheets, briefs, module/IP descriptions or manuals.

## Canonical inputs

1. `docs/catalogues/pi-hardware-catalogue.csv`: immutable 356-entry/29-group
   identity register, SHA256
   `d667347963b3f59ade905d52a69e7f1f7e1d8d31292b7c7974bfa357bd63d6c5`.
2. `docs/catalogues/pi-price-evidence.json`: public source/offer/check/seller
   evidence, indicative shipping attempts, research-method results and limitations.
3. `docs/catalogues/pi-design-evidence.json`: reviewed source-discovery
   dispositions, repository/file identities, external-source scope and initial
   component checks. File-presence/link discovery is distinct from content audit.
4. `docs/catalogues/pi-eagle-source-lock.json`: exact lengths, Git blob identities
   and SHA256 of 11 public, unchanged Blueberry upstream files.
5. `docs/catalogues/pi-carrier-evidence.json`: separate published-carrier and
   per-entry/both-destination input gaps, not accepted shipment quotes.
6. `docs/catalogues/pi-component-evidence.json` and `pi-component-notices/`:
   partial all-entry component/document evidence, scalar BOM transcriptions and
   exact retained project notices. Original chip PDFs/extracts are not bundled.

Reference/review date is **2026-11-17**. A seller publication, dispatch estimate,
server date or GitHub commit timestamp is not an inventory-observation timestamp.
Live/cached retrieval cannot reconstruct historical as-of stock. Preserve explicit
post-reference conflicts; do not change dates or clocks merely to make them pass.
The original catalogue remains immutable even where an identity-source version
has different chronology from the later design-source review.

Source chronology is no longer forced to the catalogue reference date. Existing
labels keep their original values; a genuinely recorded later review uses an
explicit `recorded-source-review-date` basis rather than mass-redating the ledger.
The legacy projected `review_reference_date` column contains that source label;
`date_basis` explains its meaning. An independent retrieval time must carry an
ISO8601 timezone and a separate `retrieval_timestamp_source` receipt, and is
preserved instead of replaced with a hardcoded null. The historical A/B follow-up's
eight sources remain **reference labels with no independent retrieval time**.
PI0009–PI0013 instead records48 source reviews with an explicit
`recorded-source-review-date` basis; no independent retrieval receipt is invented.
Neither label nor retrieval time proves fresh/as-of stock, clears a date conflict
or supplies either destination quote. Later publisher/server metadata is not
used to invent an observation time.

Scope: one unit per named entry; new versus used/refurbished/open-box, with actual
conditions visible; actual seller consolidation; **Kingshill VI 00850 AND
Frederiksted VI 00840**. Unused surplus stays separately labelled. No FX conversion.

## Rebuild (offline)

Python 3.10+ is required. The projection/auditor/tests use the standard library;
the workbook writer uses the two hash-locked optional dependencies:

```sh
python3 -m venv .cache/pi-research-venv
.cache/pi-research-venv/bin/python -m pip install --require-hashes \
  -r tools/pi-research/requirements.txt
.cache/pi-research-venv/bin/python tools/pi-research/build.py
.cache/pi-research-venv/bin/python tools/pi-research/build.py --check
python3 tests/test_pi_research.py -v
# Optional parser/refusal controls (CI installs these hash-pinned requirements):
.cache/pi-research-venv/bin/python -m pip install --require-hashes \
  -r tools/pi-research/requirements-documents.txt
.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_components.py -v
node --test tests/pi-research-policy.test.mjs
```

An already installed isolated dependency directory can instead be selected with
`PYTHONPATH=/path/to/that/directory`. The build requires openpyxl 3.1.5 and retains
all imported strings as literal text. CSV triggers are apostrophe-escaped;
unknown money fields are empty, ZIPs retain leading zeros. No formulas, macros,
external data connections or executable source payloads are generated.

The retained native ZIP is sufficient to rebuild offline in a clean checkout:
when the default `.cache` source directory is absent the builder materializes
**only** lock-listed source members in a temporary workspace directory, verifies
them, reruns the static audit, and cleans up. It does not call `extractall`, run
upstream code, or retrieve an embedded URL. Source byte mismatches fail closed.

`--check` rebuilds into an ignored temporary directory, compares every output's
content and all manifest input identities, and verifies every retained output's
exact byte length/SHA256. Archive member bytes must agree even if different
Python/zlib builds produce different compressed streams. This does not permit
changed content or a changed retained file to evade its manifest hash. The
workbook writer disables the optional lxml serializer for a stable, locked path.
This is a freshness/data-integrity check, **not** current stock, quote, EAGLE
application, electrical, native-device or manufacturing acceptance. Package ZIP
and workbook metadata are reference-date normalized; hashes are not independent
observation timestamps.

## Optional source retrieval (explicit public GitHub READ)

If the retained ZIP and cached source tree are both missing:

```sh
python3 tools/pi-research/package_sources.py --fetch-missing
# or, after installing the workbook requirements:
python3 tools/pi-research/build.py --fetch-missing
```

This uses `gh api` to fetch only the already pinned public Git blobs, checking
size, Git blob SHA1 and SHA256 before retaining them. GitHub authentication is
provided by the environment, never by a token in source/chat. No git branch,
commit, push, issue, PR, connector object or remote resource is changed. On an
authentication failure reconnect GitHub in Arena; do not paste credentials.

Original CAD/BOMs remain inside the retained ZIP with their original paths and
bytes, rather than duplicating 4.7 MB of upstream XML in the checkout. No firmware,
ULP, executable or extra reference design is acquired/executed.

## Model and subtotal rules

`core.py` validates sources, identities, dates, check accounting and the catalogue
hash, then projects each original row without substitutions or omissions.

- `eligible_merchandise_only` requires a manual primary-page review tied to the
  exact current source, a fixed positive price/ISO currency, exact model and
  configuration, quantity-one ready-stock statement and an extracted product URL.
- Sold/out, delay/preorder, bulk/from/range, source-date/configuration/currency
  conflicts, redirects, unresolved variants and snippets stay in `Offers`, with
  reasons; no invented retail price or item-zero placeholder enters subtotals.
- This flag **never means USVI delivery is established**. All destination freight,
  tax/duty/brokerage/insurance/forwarding/landed fields are unknown in this tranche.
- Model-level floors compare representative configurations, not necessarily the
  same RAM/storage/kit. Only manual matching keys enter `Like for like` within
  the same condition/currency.
- Seller coverage baskets are alternatives across sellers, not additive. Partial
  allocation chooses a model once per condition/currency scenario by item price;
  it does not optimize postage, seller count or delivered cost. EUR/USD and
  new/used scenarios are alternatives, never a grand total.
- Product-page observations, grouped OR/combined-condition checks, individual
  condition queries and retrieval failures remain different categories. The
  watcher uses these same rules and does not perform autonomous web research.

Historical `.cache/pi-prices` writers were one-shot migrations, not replayable
refresh jobs. Their common helper is disabled. Do not rerun them or reassign
source IDs to a new page. Update canonical evidence deliberately, retain old
facts/failure scope and source links, then run validation/tests/build/check. The
fixed expected totals in tests must only change after an independently reviewed
evidence update, never to suppress an unexplained regression.

## Standalone EAGLE audit

```sh
python3 tools/pi-research/audit_eagle.py board.sch board.brd \
  --bom upstream-bom.xlsx --out .cache/my-board-audit
```

The auditor supports native EAGLE XML and this bounded BOM's Strict/Transitional
OOXML or semicolon CSV. It refuses entity/internal-DTD declarations, non-UTF8 XML,
formulas, duplicate identities, ambiguous worksheet sets and oversize inputs.
Managed/unmanaged libraries resolve by `(name, URN)`, not display name alone.
It checks explicit pin-to-pad/contact-net membership, package/library identity,
missing packaged elements and source-BOM quantity/reference agreement. CLI exit2
means findings in these implemented checks; original bytes are not repaired.
Missing CAD-only BOM entries are disclosed separately, not automatically treated
as parts to buy or engineering acceptance. Embedded notices are retained as inert
text. The real Blueberry Strict OOXML is not misclassified as an empty workbook.

**No EAGLE executable was used, no ERC/DRC ran, and no manufacturing design was
approved.** Explicit-net identity does not cover implicit supply semantics,
component values, DNP/assembly options, footprint geometry, copper connectivity,
power integrity, simulation or function. Four-layer upstream says **UNTESTED**.
Two native source pairs are delivered; the other 354 catalogue entries are NOT
represented by placeholder circuits, renamed PDFs or module symbols.

Root BSD-3-Clause is not a blanket relicense of embedded SparkFun/GeekAmmo/other
libraries. Preserve root and embedded notices, and independently review rights
and engineering before derivative design or fabrication.

## Historical bounded Pi 1 Model A follow-up

New source IDs `META-RPI1A-DOGPILE-N`, `META-RPI1A-BARE-U`,
`META-RPI1A-LIBRE-R`, `META-RPI1A-UTILIBRE-O`, `RPI1A-NEW-SEARCH`,
`RPI1A-ADA1344-PRIMARY` and `RPI1A-CORE1344-PRIMARY`, with checks
**C0267–C0273**, record actual separate-condition attempts and two exact primary
page reviews for catalogue row **PI0001**. Dogpile was unavailable; BareSearch/
LibreSearch were empty; all four Utilibre chunks were noisy/nonmatching. These
scoped outcomes are not market-absence findings. A separate new-condition query
led to exact retired/reference pages; Adafruit1344 and Core ADA1344 retain copied
“IN STOCK” body text beneath explicit **No longer stocked / Retired Product**
notices. That boilerplate did not become an eligible current offer, a Model A+
substitution or a destination quote. Core fragment 0 alone was reviewed, not the
entire page. No cart, account, seller contact or recipient submission occurred.

That historical follow-up produced **353 sources / 302 offer-or-lead records / 273
checks / 82 sellers**. Independent new-query row coverage moves **3→4**, secondary-
condition-group query coverage **2→3** (not exhaustive primary verification).
New primary-product-observation coverage moves **60→61** rows. **No eligible
merchandise offer, validated quote, landed total, native design or orderable BOM
was added.** All 356 rows / 29 groups and both destination gaps remain. These new
records keep the **2026-11-17 reference review label** and no independently recorded
retrieval timestamp; no old evidence was mass-redated and other historical date
conflicts are not globally resolved. Next: secondary-condition exact primary
listings for Pi 1 Model A, then separate Pi 1 Model B checks and independent design gaps.

## Historical bounded original Pi 1 A/B follow-up

**PI0001 / PI0002**, new source IDs `META-RPI1B-DOGPILE-N`,
`META-RPI1B-BARE-U`, `META-RPI1B-LIBRE-R`, `META-RPI1B-UTILIBRE-O`,
`RPI1A-PRIDOPIA-PRIMARY`, `RPI1B-EBAY-256054430084-PRIMARY`,
`RPI1B-EBAY-227393741457-PRIMARY` and `RPI1B-EBAY-SEARCH-MIXED`, with
**C0274–C0281**, continue the actual bounded investigation after the ACME local
implementation checkpoint. No earlier source/offer/check ID was overwritten.

- Separate Model B condition attempts: Dogpile unavailable; BareSearch used and
  LibreSearch refurbished empty; **all three** Utilibre open-box chunks reviewed
  without an exact qualifying offer. Empty/noisy results are not market absence.
  Only fragment0/24 of the mixed-condition eBay search was reviewed; it is not an
  independent condition query or complete listing survey.
- Original Model A **Pi1-a /256MB**, Pridopia **GBP20.00 /Out Of Stock**. Condition
  was not stated: the new `unresolved` group is neither new/used nor surplus.
- Two partial primary Model B reviews (**fragments0–2/19 each**), not complete page
  audits: Hollitronic2 **USD34.99 /Used**, conflicting “New No Box” prose and RAM/
  revision gap; kaaar-bftju4zv **USD22.00 /Used /Rev2 /512MB**, ready quantity-one
  stock not confirmed. December delivery metadata conflicts with the Nov17 label.
  Default **23462** USD6 USPS /USD15 UPS are NOT either requested USVI lane.
  All three new offer leads **O0303–O0305 remain excluded** from priced baskets.
- Official documentation commit `adc6175c45fda13ab7f9930436e181811b5dd46a`, root
  `a381fde90e66a4bfe0560e3aabdfdac57ee35228`: the full 39,353-byte model text and
  18,771-byte licence were read after length/Git-blob/SHA256 verification. The
  original A/B identities are distinct from A+/B+. A bounded 1107-entry tree
  listing is not a global native-design absence finding.
- GitHub history led to commit `0e86773f5170f708f306471960dcdb66e263ebed`, root
  `52b76addde87737effb0b5f15e23003ac51720db`: complete 1,308-byte schematics index
  and 523-byte notice verified/read. Linked reduced PDFs for other models are
  not full original A/B native sources. Documentation CC BY-SA text/links do not
  establish blanket circuit/chip/patent/embedded-file rights. **Archive.org is
  still pending**, not queried or called unavailable in this tranche, because
  of the configured network restriction. No native circuit/BOM was acquired.

That historical handoff: **361 sources /305 offer-or-lead records /281 checks /85 sellers**;
method attempts 20→24. Independent new-row query coverage stays4; secondary-group
row coverage3→4. These count separate queries, not exhaustive/primary verification.
Documentation/discovery dispositions 39→41, pending 317→315, but native pairs stay
**two /354 missing**, not41 completed designs. Existing eligible item candidates
and allocation subtotals are unchanged; **zero new eligible offers, destination
quotes, landed totals, native designs, orderable BOMs, ERC/DRC or approvals**.

Maintained **55 Python tests /three corpus-policy Node cases**, build and clean-
source-directory offline `--check` pass, zero failures/skips; all 33 output contents,
retained hashes and manifest inputs match. Workbook read-me counts are now derived
from the projection, not stale 302/39 literals. The original catalogue/register/
source lock/ACME and Blueberry native ZIP remain byte-identical. These are data-
integrity results, not current stock, quote, native CAD or independent review.
Reference labels remain **2026-11-17** with no independent retrieval timestamp;
old dates/facts and unresolved temporal conflicts are preserved. Next: exact
primary condition/revision/ready-stock gaps for these rows, then distinct
**PI0003/PI0004 (A+/B+)**, plus legitimate native-source/history gaps.

## Safety and remaining work

No orders/payments, accounts, seller messages, forwarding bookings, full recipient
address/contact submissions or connected-app writes/uploads are part of these
tools. Prior anonymous cart requests used country/state/city/ZIP only and remain
indicative, not validated quotes. A failed search/mirror is not absence evidence.
All 356 entries remain in a concrete research/design backlog. Proprietary/missing
native designs require authoritative sources and rights, not fabricated CAD.
This work does not certify unrelated app/native/printing/OCR/security/rights or
remote-publication gates, and does not alter the app catalog or Android packages.

## Subsequent A+/B+ tranche — still not completion

Checks **C0282–C0296** add 15 sources for PI0003/PI0004: eight separate
new/used/refurbished/open-box queries, five primary attempts (Newark HTTP500)
and two full official product-page identity reviews. O0306–O0309 retain four
**excluded** leads: DigiKey SC0562 GBP14.94 ex VAT (partial review; quantity-one /
configuration gaps); Adafruit1914 USD29.95 /84 stock statement (future holiday
banner/cached chronology unresolved); QuickBlueCat USD59.97 SOLD lot of two
(never divided into a one-unit price); arcade-factory EUR34 open-box (all three
chunks read; eMMC/16GB, quantity-one/configuration gaps and default Canadian
shipping). O0309's prospective-delivery-only date flag was subsequently removed:
a prospective delivery range alone is not a date conflict. The other gaps still
exclude it. No new USVI quote or eligible merchandise candidate is added.
Exact reviewed chunks, queries, seller identities and contradictions remain in
the canonical ledger.

That checkpoint had **376 sources /309 offer-or-lead records /296 checks /88
sellers**, **43 design/documentation dispositions /313 pending**, and passed
**57 Python /three policy Node cases /33-output offline rebuild**. Those are
historical checkpoint results. Source-review bases were subsequently relabelled
as **reference-review-label**: editorial labels, not recovered independent
retrieval times. Prior history was not wholesale redated; chronology remains
open, and the O0309 correction is disclosed rather than presented as a stock
or shipping approval.

## Pi2/Pi3 condition tranche and separate carrier inputs

PI0005–PI0008 checks **C0297–C0325** add29 sources/checks:16 actual separate
new/used/refurbished/open-box queries, nine product-page observations (including
two redirects) and four bounded official identity/documentation pages.
**O0310–O0314 are all excluded**: SparkFun stock/backorder and unstated-condition
conflicts; VILARGE and GigaParts unavailable products with no qualifying current
price; a SOLD open-box listing; and a DISCONTINUED Seeed product. A linked NEW
alternative cannot price GigaParts' open-box item. PiShop observations corroborate
existing offers rather than duplicating allocation. No eligible offer or native
design was added.

At that checkpoint, price-ledger totals were **405 sources /314 offer-or-lead records /325
checks /91 sellers /49 method attempts**. Design/documentation dispositions are
**47 /309 pending**. Native delivery remains **two original Blueberry pairs
/354 missing**, not four new circuit packages. All **356 research rows remain
open**.

The separate `docs/catalogues/pi-carrier-evidence.json` contains **eight bounded
sources /six conditional carrier references**. Generated
`carrier-source-notes.csv`, `carrier-reference-rates.csv` and
`shipping-input-gaps.csv` preserve **712 entry×destination gaps** across Kingshill
VI00850 and Frederiksted VI00840. USPS retail Small/Medium/Large Flat Rate
**USD14.65/25.80/36.10** are conditional published tariffs only. No entry has a
verified packing assignment, measured outer package, seller-accepted service or
accepted destination charge. The Seeed65g/120×75×20mm/UK-origin text is a seller
logistics lead, not measured shipping packaging or verified origin. There is no
category-weight estimator, assigned shipment count or universal tax/duty model.
Unknown actual freight/tax/duty/landed fields stay blank.

That checkpoint's maintained run passed **63 Python /three hardware policy Node
cases**, and the offline check matches all **36 output contents, retained byte
hashes and manifest inputs**; the real XLSX has **25 sheets**. These are local
integrity results, not a fresh full retained-suite browser/CI receipt, live stock
validation or native/rights/manufacturing approval. Source date labels remain
editorial with no new independent retrieval timestamp; no global chronology
resolution is claimed.

Hardware cannot honestly be marked finished while stock/revision/condition,
both destination quotes, proprietary CAD/BOM access and independent engineering
remain unresolved. Separate business planning drafts must not claim this
research establishes a factory, owned process IP, certifications, export
eligibility or customers.


## Historical Pi4 / Pi5 / Zero condition and source tranche

**PI0009–PI0013 /C0326–C0373** adds48 price source/check records:20 separate
new/used/refurbished/open-box queries, five requested-method attempts,19 primary
item pages, one public seller Store API and three shipping policies. Repeated
query attempts are not extra rows or primary verifications. **O0315–O0328** adds14
offer/lead observations and ten actual seller identities. Baily's existing
`ebay-baily` identity is reused. Dogpile remains unavailable, the three other
requested endpoints were partial/noisy, and searx.space was only a directory;
none establishes market absence. No blocker-relaxation, RFQ or contact link ran.

Six existing-item observations are refreshed **in place with full prior
observations retained**: O0079/O0068/O0087/O0085/O0076/O0167. Old source facts and
labels remain unchanged. A refresh is not an extra unit in allocation. The earlier
stock-unverified PiShop ZeroW rendering and subsequent complete Notify Me/OOS
rendering are both scoped in its observation sequence, without invented times.

- **O0315 used Pi4B/2GB USD40 /stock1** and **O0317 used Pi4B/8GB USD62.99 /stock3**
  at Sickle and Scythe include an HDMI adapter, no PSU/case/SD/cables. Public GET
  Store API corroborates SKU/price/minimum1, not physical RAM/authenticity or
  refurbishment. **O0316 4GB USD47** is excluded for4GB-title/2GB-spec conflict.
- **O0321 used ZeroWv1.1 USD24.99 /last1**, frost*byte, is a merchandise-only bare-
  board candidate. An older description's2available is not the current pane count.
- **O0318 new ZeroV1.3 USD29.95 /2available**, stsumo, differs from the26.95/4available
  snippet and has a December7 update later than this trusted **November17** session
  date; excluded. **O0167 Adafruit6007 USD90 /in-stock/max2** has a future November25
  banner: its current eligibility is withdrawn while the previous observation
  stays intact. New source reviews explicitly use **2026-11-17 /
  recorded-source-review-date**, not a December date from a summary or page.
- Codebun's59-dollar used ZeroV1.3 is missing its camera-connector clasp;
  `functional-condition-gap` excludes it from intact-board subtotals. Thanves'
 190-dollar Pi5/8GB open-box complete kit is not a bare board and lacks an explicit
  ready-stock statement. Baily's47.45-dollar starter bundle is **open-box, not
  refurbished**, and its photo-only contents remain unresolved. Sold/accepted-
  Best-Offer, INR/RFQ refurbished, unselected EUR range and unpriced Rokland open-box
  variants stay excluded. Unknown or undisclosed prices stay blank.

Current totals: **453 price sources /328 offer-or-lead records /373 checks /101
sellers /74 method attempts**; **42 eligible item offers** (three added, one
withdrawn; net+2). Independent new/secondary-group query row coverage moves
**10→15 /10→15**; primary-page row coverage is **68 new /15 secondary**. New priced
row coverage stays33; secondary priced rows move2→4 (**three used /one open-box**,
zero refurbished). USD secondary partial allocation is **four rows /149.99**,
not the sum of both Pi4 RAM alternatives. New USD33rows/2380.76 and new
EUR1row/35.59 are unchanged, alternative scenarios—not a delivered grand total.

Design/documentation dispositions move **47→52 /304 pending**. Four documentation
blobs at commit`adc6175c45fda13ab7f9930436e181811b5dd46a`, root
`a381fde90e66a4bfe0560e3aabdfdac57ee35228`, were byte/Git-blob/SHA256 verified and
read. Three bounded official-org code queries returned0/incomplete=false, then
Archive.org was actually queried: broad15 results, titlePi4=1 reducedPDF,
titlePi5=0, titleZero=1 mechanical case. This is neither global absence nor a
complete all-variant search. The historical original-A/B fallback-not-queried
record retains its original scope. Uploader PDM/viruscheck metadata is not
manufacturer/rights/safety authentication.

The pinned Zero documentation swaps two labels: **RP-008365-DS returns a
mechanical rev1.2 drawing**, while **RP-008366-DS returns the original Zero rev1.3
REDUCED schematic /2016-11-16**. Official Pi4/ZeroW/Zero2W reduced PDFs and Pi5
model/port/mechanical documentation are not native production CAD/BOMs. The
Attribution4.0 sentence versus linked/legal BY-SA4.0 mismatch is retained; no
blanket circuit/patent/trademark/embedded-file rights approval is claimed.
Native delivery remains **two original Blueberry pairs /354 missing**.

The carrier ledger now has **13 sources /six unchanged conditional references /
712 input-gap rows**. Five carrier source IDs also occur in the price ledger;
**do not add the two source counts as unique sources**. New Zero9g/65×30×5mm and
ZeroW9.3g/66×30.5×5mm leads are explicitly device-only. PiShop's support article
states USVI USPS only; Sickle's generic eligible-US/free-standard policy does not
confirm USVI delivery. Neither device sizes, seller addresses nor tariffs establish
packing, origin, fitting boxes or destination charges. Source-specific carrier
review/basis/receipt fields are now separately validated/projected, including the
rate's requirements source; the eight old source labels are not blanket-redated.

**76 Python tests /three hardware-policy Node cases** pass with zero failures or
skips. All **36 output contents, retained hashes and manifest inputs** match the
offline retained-ZIP rebuild; the real XLSX still has **25 sheets**. Controls
reconstruct and assert the historical405/314/325/91 and40-eligible baseline from
retained refresh history, preserve historical tranches by ID, and test condition-
count reporting, damaged-board rejection and independent carrier chronology.
The initial test run had one obsolete historical-test key lookup failure; the
corrected scoped source-ID assertion and complete rerun pass. No research or
engineering gate was weakened to resolve it.

All356 rows stay open: **zero validated freight/landed quotes, orderable BOMs,
new native designs, ERC/DRC or manufacturing approvals**. That historical
price-follow-up suggestion (now subordinate to all356 chip/document/BOM sourcing)
was to investigate
**PI0014–PI0016 /Pi400, Pi500, Pi500+**, preserving keyboard/layout/RAM/kit identity,
with separate condition queries and exact seller/stock/quantity-one evidence,
then legitimate full-native-source/BOM/rights review. Existing Pi4/Pi5/Zero gaps
remain open; later stock or source changes require new truthful observations,
not replaying one-shot writers or mass-redating old evidence.


The focused regression command
`node --test tests/business-banking-policy.test.mjs tests/pi-research-policy.test.mjs tests/backlog-handoff.test.mjs tests/gusd-research-guide.test.mjs tests/wikiinajar.test.mjs`
passes **56/56 Node cases, zero failures/skips**. This total includes the three
hardware-policy cases; they are not counted again as additional cases. One initial
handoff assertion still applied the historical zero-added-offers expectation to
the new tranche; it now explicitly targets the historical tranche by ID while a
separate test asserts the new three-added/one-withdrawn delta. No acceptance gate
was relaxed and no publication or full-suite/native receipt is inferred.


## Component evidence build and optional document reads

The source-prerequisite supplement is now integrated into the ordinary **offline**
builder: seven new CSV projections and `component-research-report.md` expand the
historical36-output/25-sheet handoff to **44 outputs /32 sheets**. The comparison,
design matrix and per-entry backlog explicitly retain the sourcing-before-CAD
status. Earlier price/HDL checkpoint counts and hashes remain historical receipts,
not rewritten as fresh sourcing results. The current manifest locks the component
ledger, exact notices, authored readers, requirements, controls and integrity CI.

The58 acquired files total **29,998,675 bytes**. Each retained identity has an
actual GitHub commit→root-tree→directory→path/blob/size check in addition to Git
blob SHA1 and SHA256. The80 sources,130 platform labels and25 typed technical
records (including two actual whitepaper references) are **partial evidence**;
the original broad index-derived label intake is not independently audited for
each board. Three parsed tables preserve132 lines; only two/90 lines are matched
to catalogue rows. The42-line TINY200r3 table stays unmatched. All356 sourcing,
full procurement BOM and schematic-prerequisite gates remain open.

```sh
# Explicit read-only network permission; never part of the normal offline build:
python3 tools/pi-research/component_sources.py --fetch-missing
# Optional fresh membership verification of already cached pinned files:
python3 tools/pi-research/component_sources.py --verify-pins
# Select individual public, pinned document IDs; do not execute their contents:
python3 tools/pi-research/component_documents.py --id BOM-YUZUKI-CHAMELEON
# PDF page selection is 1-based and bounded (not a complete technical review):
python3 tools/pi-research/component_documents.py --id PAPER-BB-NS2009 --pages 5,18,19
```

These readers require ignored workspace output, reject unsafe paths, bound API
payload/file/cumulative bytes, verify exact source membership before new blobs,
and run no downloaded code/actions. The optional PDF environment uses pypdf6.1.1
with a hash lock, strict parsing, page/text bounds and a tighter decompression
limit. Workbook extraction preflights bounded ZIP/XML, refuses DTD/entities,
macros, real formulas and external connections, and returns bounded finite scalar
cells. Formula-looking literal strings remain inert; there is no Excel engine.
Independent files continue after a refusal, but the CLI exits2 for any blocked
file. No encrypted source is decrypted or silently replaced.

The hardened reader was actually rerun on all three retained BOM source tables;
all source scalar rows matched the canonical transcriptions exactly. The new
AW9364 pages1/2/3/17 were read, but its Confidential footer and conditional notice
are not public redistribution approval or proof of ART-Pi mainboard population.
W25Q128 is a fifth acquired PDF with blocked extraction; previous encrypted/parser
failures stay recorded. The ART-Pi metadata Rev.A/V1.5, wildcard/full chip text and
LED-label conflicts are not silently repaired. These are documents, **not a new
schematic execution or a completed ART-Pi BOM**.

AiPi's S1XLS/S2ZIP official resource links remain unacquired: that host is outside
the workspace outbound-host allowlist. Canonical GitHub organisation
`Ai-Thinker-AIoT`, bounded trees and unsuccessful exact-BOM code searches are
recorded, not substituted for the actual files. Firmware/AT guides and module
specifications never become full-board BOMs. Continue authoritative access,
revision/rights, all populated MPN/package/ratings/tolerance/DNP, lifecycle and
quantity-one/MOQ/carrier research for **all356**, with both USVI lanes unknown until
established. PR274 remains held; no green integrity test overrides this gate.


### Current local validation checkpoint (not remote CI or engineering approval)

The final component build passed **76 maintained hardware Python cases**, **38
component/source/document Python cases** and **62 selected Node cases**, all with
zero failures/skips. The24 hardware/handoff/HDL policy cases are a **subset** of
those62, not another62-case result. The unchanged bounded HDL's37 offline source
controls were rerun separately; no new actual GHDL/Yosys/NI/MATLAB/physical work
was performed. The prior local missing-GHDL and remote CI receipts remain historical.

The cold-source offline `build.py --check` matched all44 retained output contents,
hashes and inputs /32-sheet workbook; all58 cached source files were rehashed
without network access. A failed22-case first policy pass (18pass/fourfail) exposed
stale historical-sheet/hash assertions and a lost concurrent corpus-exclusion
edit. Historical receipts were preserved, a separate component checkpoint added,
explicit exclusions restored and the changed HDL-policy input hash regenerated;
no RTL/source/native bytes or procurement/engineering gates were changed to pass.
Exact commands and current manifest links are in the queue's
`componentResearchCheckpoint`, not substituted into older price/HDL receipts.

Three exact source licence notices are retained, including TINY200's root MIT
notice crediting2019Kendryte. That software/associated-documentation wording is
not an independently authenticated original-author hardware grant. Per-file
rights still require review; it is not a blanket licence for chip PDFs.
