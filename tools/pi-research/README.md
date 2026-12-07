# Pi hardware: evidence, comparison and limited native-source audit

This is an **incomplete research handoff with complete catalogue row accounting**,
not a claim to have researched all 356 entries independently or engineered 356
boards. Main report and retained deliverables:

- [`docs/catalogues/pi-research/pi-hardware-research-report.md`](../../docs/catalogues/pi-research/pi-hardware-research-report.md)
- [`pi-hardware-comparison.xlsx`](../../docs/catalogues/pi-research/pi-hardware-comparison.xlsx)
- [`pi-hardware-comparison.csv`](../../docs/catalogues/pi-research/pi-hardware-comparison.csv)
- [`design-source-matrix.csv`](../../docs/catalogues/pi-research/design-source-matrix.csv)
- [`blueberry-native-eagle-and-boms.zip`](../../docs/catalogues/pi-research/blueberry-native-eagle-and-boms.zip)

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
preserved instead of replaced with a hardcoded null. All eight current follow-up
sources explicitly remain **reference labels with no independent retrieval time**.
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

## Current bounded original Pi 1 A/B follow-up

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

Current handoff: **361 sources /305 offer-or-lead records /281 checks /85 sellers**;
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
