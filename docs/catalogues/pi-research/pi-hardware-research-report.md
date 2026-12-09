# Pi hardware: price, USVI shipping and design-source research

**Reference/review date: 2026-11-17. Status: incomplete research, complete row accounting.**

**Current owner priority: finish chip sourcing + actual whitepapers/technical
references + BOMs for all356 entries BEFORE further schematics.** See the
[new component research report](component-research-report.md),
[all356 sourcing prerequisites](component-coverage.csv), [BOM lines](component-bom-lines.csv),
[typed technical documents](component-technical-documents.csv) and
[primary component observations](component-sourcing.csv). Labels/tables/green CI
are not procurement or engineering approval. PR274 remains held for the owner's
hardware-schematic merge condition; after sourcing/schematics preserve bounded
VLSI/VHDL → NI → MATLAB → actual bootable GEE QCOW2/ISO.

The original **356 entries / 29 groups** are all present in the comparison and
backlog. This is **not 356 finished investigations, 356 buyable computers, 356 EAGLE
designs, or a complete delivered-cost comparison**. Prices and stock statements
can change or be cached. No accepted address-validated shipping quote or landed
total has been established for either destination.

## Deliverables

- [Excel workbook](pi-hardware-comparison.xlsx) — filterable comparison, all offers and sources,
  destination/condition coverage, actual-seller baskets, partial allocations,
  shipping evidence, design matrix, component leads, BOMs and per-row backlog.
- [356-row comparison CSV](pi-hardware-comparison.csv).
- [1,424-row destination/condition coverage](destination-condition-coverage.csv).
- [Carrier rate references](carrier-reference-rates.csv), [bounded source notes](carrier-source-notes.csv)
  and [712 per-entry/destination shipping-input gaps](shipping-input-gaps.csv). These
  references are separate from prices, quote evidence and landed totals.
- [All offer/lead records and exclusions](offers.csv), [evidence](evidence-sources.csv)
  and [research checks](research-checks.csv).
- [Seller coverage baskets](seller-coverage-baskets.csv),
  [their exact item rows](seller-basket-items.csv),
  [partial one-per-entry allocation](partial-allocation.csv), and
  [allocation totals](partial-allocation-totals.csv).
- [356-row design matrix](design-source-matrix.csv),
  [reviewed repository file identities](design-source-files.csv),
  [component-source leads](component-source-leads.csv) and [ordered open work](research-backlog.csv).
- [Native EAGLE/BOM source package](blueberry-native-eagle-and-boms.zip) — BOTH Blueberry source pairs,
  original BOMs/licenses/README files and limited static audit outputs.
- [Machine-readable validation](validation.json) and [output hashes](delivery-manifest.json).

Only public hardware/source information is included. No supplied document,
recipient street address/contact details, private inventory, private account/session
identifier or authentication material is part of this handoff.

## Scope and date rules

Quantity **one per named entry**; new versus used/refurbished/open-box scenarios
remain separate. Unused surplus is recorded under its actual condition, not
silently promoted to factory new or refurbished. Actual marketplace seller
accounts are separate businesses; eBay/RobotShop are not a single shipping basket.

Destinations are **Kingshill VI 00850** and **Frederiksted VI 00840**, not a single
“Frederiksted 00850” address. Neither ZIP substitutes for an address-validated
carrier transaction.

Reference/review date 2026-11-17, from session date, not a seller publication timestamp. Live or cached retrieval cannot reconstruct historical as-of inventory. Source publication/update/dispatch dates are separate claims; explicit later-dated conflicts remain excluded pending revalidation. Per-source review_date_basis distinguishes a reference label from a separately recorded source-review date. An independent retrieval timestamp requires its own explicit timezone and receipt; none is retained for these real source records. Rebuild time, local/server clocks and source publication/dispatch metadata never fill that gap.

Per-source editorial labels and separately recorded review dates retain their
explicit basis. The legacy `review_reference_date` offer column is not an
independently timed stock observation. A retrieval timestamp needs its own
timezone and receipt; absent receipts remain blank, never filled from a build,
server, publication or dispatch date. No independent retrieval time is retained
for the current real source records.

Post-reference publication/update dates are preserved as source claims and
excluded where they create an explicit unresolved as-of conflict. Recording a
review or retrieval time cannot erase that conflict. No historical
inventory reconstruction is claimed. Design-source pins use reported
at/before-reference commits where needed; immutable catalogue identity-source
links can point to separately versioned documents and are not price timestamps.

## Honest coverage

| Measure | Recorded | Meaning |
| --- | --- | --- |
| Catalogue dispositions | 356 entries /29 groups | All original rows retained; not all individually researched |
| Price evidence | 453 sources; 328 offer-or-lead records; 373 checks; 101 sellers | Includes sold, unresolved, grouped and failed checks |
| Reviewed merchandise candidates | 42 offer records; 33 new rows; 4 used/open-box rows | Item price/configuration/quantity-one stock stated; not delivered offers |
| Independent exact-model condition queries | 15 new rows; 15 used/refurbished-group rows | Combined-condition/grouped queries do not count; not exhaustive market coverage |
| Individual primary product-page observations | 68 new rows; 15 used/refurbished rows | May be unavailable/sold; not independent condition searches |
| Destination-condition accounting | 1424 rows | 356×2 condition groups×2 ZIPs; all accepted landed totals unknown |
| Design-source dispositions | 52 reviewed/discovery rows; 304 pending | Many are file/index/link discovery only |
| Native EAGLE | 2 pairs delivered; 354 not delivered | Existing original Blueberry sources; no ERC/DRC or manufacturing approval |

A row marked pending means **not yet established**, not “unavailable,” “no design
exists,” or “free.” Mixed-condition OR searches and broad seller catalogues are
useful leads but do not establish independent per-row new/used/refurbished checks.
The workbook exposes both kinds rather than inflate 356 into completed research.
Secondary-condition merchandise candidates cover 4 rows: 3 with used offers, 1 with open-box offers and 0 with refurbished offers. These condition counts may overlap on a row; do not add them as extra units. No eligible ready-stock refurbished offer enters a subtotal. Quote-only and excluded listings remain visible in Offers without an invented buyable price.

## Bounded follow-up evidence (not completed research)

| Rows | Source IDs | Check IDs | Finding / limits |
| --- | --- | --- | --- |
| PI0001, PI0002 | META-RPI1B-DOGPILE-N, META-RPI1B-BARE-U, META-RPI1B-LIBRE-R, META-RPI1B-UTILIBRE-O, RPI1A-PRIDOPIA-PRIMARY, RPI1B-EBAY-256054430084-PRIMARY, RPI1B-EBAY-227393741457-PRIMARY, RPI1B-EBAY-SEARCH-MIXED | C0274, C0275, C0276, C0277, C0278, C0279, C0280, C0281 | Pridopia original Model A is GBP20.00/Out Of Stock with unstated condition. Two original Model B primary listings are partial/date-conflicted and stay out of all item baskets; default mainland shipping is not either USVI quote. Separate Model B condition queries have honest unavailable/empty/noisy outcomes. GitHub current/historical documentation identity/discovery is not native CAD or a BOM; Archive.org fallback is pending, not claimed performed. |
| PI0003, PI0004 | RPI1AP-QUERY-N, RPI1AP-QUERY-U, RPI1AP-QUERY-R, RPI1BP-QUERY-N, RPI1BP-QUERY-U, RPI1BP-QUERY-R, RPI1AP-QUERY-O, RPI1BP-QUERY-O, RPI1AP-DK-SC0562, RPI1BP-ADA1914, RPI1BP-EBAY117441820618, RPI1BP-NEWARK68X0156, RPI1BP-EBAY116769560189, RPI1AP-OFFICIAL, RPI1BP-OFFICIAL | C0282, C0283, C0284, C0285, C0286, C0287, C0288, C0289, C0290, C0291, C0292, C0293, C0294, C0295, C0296 | Eight actual separate condition queries; five primary attempts (one HTTP500), two official identity pages; four excluded offers. Sold lot, later-dated Adafruit banner, configuration/quantity-one gaps remain ineligible. Official A+/B+ documentation is not native CAD/BOM; no new destination quote, landed total, eligible offer or approval. All356 entries remain open; hardware research is not complete. |
| PI0005, PI0006, PI0007, PI0008 | RPI2B-Q2-N, RPI2B-Q2-U, RPI3AP-Q2-N, RPI3AP-Q2-U, RPI3B-Q2-N, RPI3B-Q2-U, RPI3BP-Q2-N, RPI3BP-Q2-U, RPI2B-Q2-R, RPI2B-Q2-O, RPI3AP-Q2-R, RPI3AP-Q2-O, RPI3B-Q2-R, RPI3B-Q2-O, RPI3BP-Q2-R, RPI3BP-Q2-O, RPI3B-PS-CORROBORATE, RPI3BP-PS-CORROBORATE, RPI3AP-SPARKFUN-15139, RPI2B-EBAY405815746463-REDIRECT, RPI2B-EBAY116745427854-REDIRECT, RPI3B-VILARGE-OOS-REFRESH, RPI3B-GIGAPARTS-OOS, RPI3BP-EBAY334587872906-SOLD, RPI3AP-SEEED-102110207, RPI2B-OFFICIAL-IDENTITY, RPI3AP-OFFICIAL-IDENTITY, RPI3B-OFFICIAL-IDENTITY, RPI3BP-OFFICIAL-IDENTITY | C0297, C0298, C0299, C0300, C0301, C0302, C0303, C0304, C0305, C0306, C0307, C0308, C0309, C0310, C0311, C0312, C0313, C0314, C0315, C0316, C0317, C0318, C0319, C0320, C0321, C0322, C0323, C0324, C0325 | Sixteen actual separate new/used/refurbished/open-box queries, nine product-page observations (two redirects), four bounded official identity pages, five excluded offer records and three new actual sellers. PiShop O0083/O0155 corroborated, not duplicated. No new eligible item offer, address-validated freight/landed quote, native CAD/BOM, rights approval or engineering acceptance. See separate carrier reference/gap tables for conditional tariffs and unestablished weights/outer packaging. All356 research rows remain open. |
| PI0009, PI0010, PI0011, PI0012, PI0013 | RPI4B-Q3-N, RPI4B-Q3-U, RPI4B-Q3-R, RPI4B-Q3-O, RPI5-Q3-N, RPI5-Q3-U, RPI5-Q3-R, RPI5-Q3-O, RPIZERO-Q3-N, RPIZERO-Q3-U, RPIZERO-Q3-R, RPIZERO-Q3-O, RPIZW-Q3-N, RPIZW-Q3-U, RPIZW-Q3-R, RPIZW-Q3-O, RPIZ2W-Q3-N, RPIZ2W-Q3-U, RPIZ2W-Q3-R, RPIZ2W-Q3-O, META-RPI45Z-DOGPILE-N, META-RPI45Z-BARE-U, META-RPI45Z-LIBRE-R, META-RPI45Z-UTILIBRE-O, META-RPI45Z-SEARX-DIRECTORY, RPI4B-PS4GB-PRIMARY-REVIEW, RPI5-PS2GB-PRIMARY-REVIEW, RPIZERO-PS-PRIMARY-REVIEW, RPIZW-PS-PRIMARY-REVIEW, RPIZ2W-PS-PRIMARY-REVIEW, RPI5-ADA6007-PRIMARY-REVIEW, RPI4B-SICKLE2GB-PRIMARY, RPI4B-SICKLE4GB-PRIMARY, RPI4B-SICKLE8GB-PRIMARY, RPIZERO-EBAY168833558035-PRIMARY, RPI5-EBAY198834317102-KIT, RPIZERO-EBAY198604362911-DAMAGED, RPIZW-EBAY206716390541-PRIMARY, RPIZW-EBAY227590488772-OPENBOX, RPIZERO-EBAY137815050885-SOLD, RPIZ2W-EBAY206654182299-SOLD, RPI4B-COMPILED-REFURB-INR, RPI5-REPAIRTECH-REFURB-RANGE, RPIZ2W-ROKLAND-VARIANTS, RPI4B-SICKLE-STORE-API, RPI45Z-PS-SHIPPING-POLICY, RPI45Z-PS-USVI-SUPPORT, RPI4B-SICKLE-SHIPPING | C0326, C0327, C0328, C0329, C0330, C0331, C0332, C0333, C0334, C0335, C0336, C0337, C0338, C0339, C0340, C0341, C0342, C0343, C0344, C0345, C0346, C0347, C0348, C0349, C0350, C0351, C0352, C0353, C0354, C0355, C0356, C0357, C0358, C0359, C0360, C0361, C0362, C0363, C0364, C0365, C0366, C0367, C0368, C0369, C0370, C0371, C0372, C0373 | Twenty separate condition queries plus five requested-method attempts, nineteen primary item pages, one public seller API and three shipping policies; 14 new offer/lead records and six existing-item refreshes. Three new eligible USED item offers across Pi4B and ZeroW; prior Adafruit6007 current eligibility withdrawn for future-banner conflict (old observation preserved). Kits, damaged-camera unit, sold items, unselected/refurbished/range/currency and cached-date conflicts remain excluded. Five new bounded design dispositions with byte-verified official documentation, actual GitHub then Archive.org fallback and corrected swapped Zero document labels; no full native CAD/BOM/rights, destination freight/landed quote or engineering acceptance. All356 rows stay open. |

These use per-source reference/review labels, not independently recorded retrieval
timestamps. Partial fragments, unavailable/condition-unknown products, conflicting
condition prose and later-dated delivery metadata remain explicitly qualified.
No default mainland postage is reused for either destination. New documentation
dispositions are not full native designs, BOMs or rights/engineering approval.

### Pi4 / Pi5 / Zero follow-up: what changed

PI0009–PI0013 adds **C0326–C0373 /48 price-ledger sources**, including20
separate condition queries. Repeated queries are not extra models or primary
verifications. **O0315–O0328** retain14 distinct offer/lead observations;
O0079/O0068/O0087/O0085/O0076/O0167 are same-seller-item refreshes with their
previous observations retained, **not extra units**.

- Sickle and Scythe's seller-tested **USED Pi4B/2GB USD40 /stock1** (O0315) and
  **8GB USD62.99 /stock3** (O0317) include an HDMI adapter. Published Store API
  SKU/price/minimum1 corroborates the pages, not actual RAM/authenticity or USVI
  delivery. The **4GB USD47** title conflicts with2GB specifications and remains
  excluded. Tested/cleaned used is not independently refurbished.
- frost*byte's **USED ZeroWv1.1 USD24.99 /last1** (O0321) is a bare-board
  merchandise candidate. The older seller description's2available is not the
  current pane count. Country-of-origin and dispatch-location text are unverified.
- Primary stsumo ZeroV1.3 **USD29.95 /2available**, not the search26.95/4available,
  has a **December7 update after the trusted November17 session date** and is
  excluded (O0318). Adafruit6007 **USD90 /in-stock/max2** has a future November25
  banner: current O0167 eligibility is withdrawn, not silently dated December.
  Its prior observation stays in history. No independent retrieval time exists.
- Codebun's **USD59 used ZeroV1.3** discloses a missing camera-connector clasp;
  it is not an intact/full-function candidate. Thanves' **USD190 open-box Pi5/8GB
  kit** is not a bare board and explicit ready stock remains unverified. Baily's
  **USD47.45 starter bundle is open-box, not refurbished**; photo-only contents
  remain unresolved. Sold listings, an INR/RFQ refurbished lead, an unselected
  EUR refurbished range and Rokland's unpriced open-box option stay excluded.
- PiShop Zero/W/2W and Pi5/2GB show back-in-stock notifications. Pi4/4GB
  SC0194-versus-SC0193 and Zero2W SC1176-versus-SC1146 labels remain unresolved.
  No refreshed price is counted twice at the same seller/configuration.

New source reviews explicitly use **2026-11-17 /recorded-source-review-date**;
old labels and explicit future/cached-metadata conflicts are preserved. A
prospective delivery estimate alone is not a publication/update conflict. These
changes add three used item offers and withdraw one earlier item offer; they
add **zero destination freight/landed quotes, orderable BOMs or native designs**.

## What enters a merchandise subtotal

An offer must have an explicitly reviewed primary page, exact named model,
identified configuration, fixed positive item price in a confirmed ISO currency,
quantity-one availability and a stated ready-stock status. Sold/out-of-stock,
quote-only, delayed/preorder, bulk-only, range/from prices, currency ambiguities,
wrong-model substitutes, redirected items and unresolved date/configuration
conflicts remain in `Offers` with exclusions; they do not enter subtotals.

This is **merchandise-only eligibility**, NOT a claim that the vendor will deliver
to either USVI address. A representative model-level floor can use different RAM,
storage or kit configurations at different sellers; compare exact rows in
`Offers`, not just the wide model-level floor.

### Like-for-like item-price observations

| Configuration key | Seller | Currency | Item price | Evidence |
| --- | --- | --- | --- | --- |
| pi5-1gb-board | PiShop.us | USD | 45.00 | [O0154](https://www.pishop.us/product/raspberry-pi-5-1gb/) |
| pi5-1gb-board | Adafruit | USD | 49.50 | [O0166](https://www.adafruit.com/product/6447) |
| pi5-8gb-board | PiShop.us | USD | 175.00 | [O0069](https://www.pishop.us/product/raspberry-pi-5-8gb/) |
| pi5-8gb-board | Adafruit | USD | 200.00 | [O0168](https://www.adafruit.com/product/5813) |

These limited same-currency/configuration observations do not establish a landed
winner, exact PCB subrevision match or global cheapest price. Other Pi 5 RAM
options remain separate offer records, not extra catalogue entries to buy.

### Actual-seller coverage baskets — alternatives, NOT additive

| Seller | Condition | Currency | Entries | Item subtotal | 00850 / 00840 freight |
| --- | --- | --- | --- | --- | --- |
| Adafruit | new | USD | 1 | 49.50 | unknown / unknown |
| ameriDroid | new | USD | 5 | 572.90 | unknown / unknown |
| Arace Tech | new | USD | 1 | 69.00 | unknown / unknown |
| Botstore via RobotShop | new | USD | 1 | 9.28 | unknown / unknown |
| BPI-Shop | new | USD | 4 | 332.69 | unknown / unknown |
| DFRobot | new | USD | 1 | 89.00 | unknown / unknown |
| frost*byte via eBay | used | USD | 1 | 24.99 | unknown / unknown |
| jeremy8721 via eBay | open-box | USD | 1 | 40.00 | unknown / unknown |
| Rolorolo (rolorolo19) via eBay | used | USD | 1 | 45.00 | unknown / unknown |
| FriendlyELEC | new | USD | 9 | 974.99 | unknown / unknown |
| OpenELAB | new | EUR | 1 | 35.59 | unknown / unknown |
| PiShop.us | new | USD | 11 | 279.90 | unknown / unknown |
| Radwell | new | USD | 1 | 53.00 | unknown / unknown |
| Sickle and Scythe | used | USD | 1 | 40.00 | unknown / unknown |

Each basket uses one representative configuration per named entry at that seller.
**Do not sum this table:** sellers cover overlapping catalogue rows, currencies
and conditions. Source stock is not reserved, simultaneous basket availability is
not verified, and consolidated postage is unknown. Retail shipping promotions
and generic “US free shipping” thresholds are not automatically USVI eligible.

### Partial one-per-entry allocation

| Condition | Currency | Entries priced | Missing of 356 | Sellers | Item subtotal | Landed 00850 / 00840 |
| --- | --- | --- | --- | --- | --- | --- |
| new | EUR | 1 | 355 | 1 | 35.59 | unknown / unknown |
| new | USD | 33 | 323 | 8 | 2380.76 | unknown / unknown |
| used_refurbished | USD | 4 | 352 | 4 | 149.99 | unknown / unknown |

Within a condition/currency scenario each entry is chosen once by minimum reviewed
**item price**, not a delivered-cost or seller-count optimizer. EUR/USD scenarios
are alternatives; the EUR AiPi row overlaps the USD scenario. New and secondary-
condition totals are not additive. These are **not complete 356-item baskets**.
No FX rate, tax-zero assumption, shipping allocation or customs rate is invented.

Included modules must not be charged again as incremental kit contents: PicoCalc
includes Pico H, TechNexion PICO kits contain a SoM and carrier, and Clockwork core
options differ. Such delayed/unresolved kits are not promoted into these ready-
stock baskets. A bare carrier price is not the price of a complete CPU system.

## Shipping: policy, indicative display, validated quote

1. **Published policy/tariff:** establishes only the stated rule and geography.
2. **ZIP-only indicative display:** a service/price response without a complete
   validated delivery address or reliable destination echo.
3. **Address-validated quote:** an exact seller/SKU/quantity/basket/destination
   transaction with all applicable charges and quote timing. **None obtained.**

| Seller | Requested destination | Item | Service | Displayed USD | Accepted quote? |
| --- | --- | --- | --- | --- | --- |
| ameriDroid | Kingshill VI00850 | O0294 | USPS Ground Advantage | 15.59 | NO — indicative only |
| ameriDroid | Kingshill VI00850 | O0294 | USPS Priority Mail Express | 71.10 | NO — indicative only |
| ameriDroid | Frederiksted VI00840 | O0294 | USPS Ground Advantage | 15.59 | NO — indicative only |
| ameriDroid | Frederiksted VI00840 | O0294 | USPS Priority Mail Express | 71.10 | NO — indicative only |
| Arace Tech | Kingshill VI00850 | O0054 | Small Parcel - Std Speed (7-20d) - Tax incl. (goods < $60) | 20 | NO — indicative only |
| Arace Tech | Frederiksted VI00840 | O0054 | Small Parcel - Std Speed (7-20d) - Tax incl. (goods < $60) | 20 | NO — indicative only |

For ameriDroid, the recorded single-item ROCK 4D 6 GB basket is USD 138.95; Ground
USD 15.59 would arithmetically display USD 154.54 before other unknown charges.
For Arace, ROCK 5C 2 GB is USD 69 and the displayed USD 20 service label says
“goods<$60 /tax incl.”, conflicting with the basket value and general DDU policy.
Neither display is accepted as destination-validated freight or a landed total.
Matching displayed prices for two ZIP requests **do not prove lane equivalence**.

PiShop/Adafruit published policies explicitly mention USVI with service conditions;
OpenELAB publishes a USVI EUR 6.95 tariff at orders ≤ EUR 60 / free above EUR 60. These
are policy evidence, not an accepted quote for these exact baskets. VAT/export
handling, packed weight/dimensions, lithium restrictions, signature requirements,
shipping origin, carrier handoff and returns still matter. Marketplace non-USVI
postage displays are not reused as USVI freight. See `Seller policies` and linked
source records for limits; a generic US threshold is not a territory promise.

### Published carrier references — not basket quotes or a packing model

| Service | Published retail USD | Inside inches | Quote? | Evidence |
| --- | --- | --- | --- | --- |
| Priority Mail Small Flat Rate Box, Retail | 14.65 | 8-5/8 x 5-3/8 x 1-5/8 | NO | [USPS-N123-2026-10](https://pe.usps.com/text/dmm300/Notice123.htm) |
| Priority Mail Medium Flat Rate Boxes, Retail | 25.80 | 11 x 8-1/2 x 5-1/2 OR 13-5/8 x 11-7/8 x 3-3/8 | NO | [USPS-N123-2026-10](https://pe.usps.com/text/dmm300/Notice123.htm) |
| Priority Mail Large Flat Rate Box, Retail | 36.10 | 12 x 11-3/4 x 5-1/2 | NO | [USPS-N123-2026-10](https://pe.usps.com/text/dmm300/Notice123.htm) |
| Ground Advantage | unknown | unknown | NO | [USPS-GA-FAQ](https://faq.usps.com/s/article/USPS-Ground-Advantage) |
| Express Saver / Expedited import with Consignee Payment Option, guide-level only | unknown | unknown | NO | [UPS-VI-2026-GUIDE](https://assets.ups.com/adobe/assets/urn:aaid:aem:8882ad24-7197-4a81-8b9a-93563d1c4e82/original/as/rate-service-guide-vi-us-en.pdf) |
| International service families, postcode-specific eligibility unresolved | unknown | unknown | NO | [FEDEX-VI-2026-GUIDE](https://www.fedex.com/content/dam/fedex/international/rates/fedex-rates-all-en-vi-2026.pdf) |

The USPS Notice123 domestic Retail table, effective2026-10-04, corroborates the
Small/Medium/Large Flat Rate postage values **USD14.65 /25.80 /36.10**. This does
**not** establish that any catalogue SKU plus protective packing fits, that a
seller offers that service, or that a full address is accepted. These values
never populate per-offer/destination freight or landed totals. Actual packaging
must close within its normal folds and comply with weight/content rules. No
“61 quotable rows,”250-row replacement catalogue or lowest-postage winner follows.

USPS Ground Advantage geography/pricing, the UPS2026 USVI guide opening and
FedEx2026 USVI service sections were reviewed within the scopes in `Carrier sources`.
They establish general service/input requirements, not exact seller/postcode
acceptance, an all-in rate or delivery dates. UPS billable-weight and multibox
rules require actual shipments, not assumed seller consolidation. Future-effective
2027 rates and dynamic later-dated banners are not retroactive rate evidence.

`Shipping input gaps` retains356 entries × both destinations = **712 rows**.
All measured outer-package weights/dimensions, verified warehouse/origin,
package counts, packing fit and address-validated quotes remain unestablished.
Seeed SKU102110207 lists a **65g /120×75×20mm** gross-logistics lead for Pi3A+,
but scope, padding and actual shipping carton are unverified; it remains a lead,
not a measured shipment or a new ready-stock offer. PiShop's original Zero
**9g /65×30×5mm** and ZeroW **9.3g /66×30.5×5mm** are explicitly DEVICE-only
leads, not padded packages or Flat Rate assignments. The later per-source policy
review explicitly lists **USVI USPS only** for PiShop. Sickle's generic eligible-US
free-standard policy does not establish USVI eligibility. Neither a policy/contact
address nor seller item-location text proves dispatch origin. Source-specific
review dates/bases and any retrieval receipt are separate from the carrier
ledger's original reference label; no source was blanket-redated. No
category-weight/value averages were imported.

The historical2022 BIR booklet describes business-use excise on invoice plus5%
markup with category rates and exemptions (including an other-items4% catch-all).
It does **not** support a universal2.5% rate or applying4% to every row. Historical,
unofficial duty-credit text likewise does not establish an extra6% on every
shipment. Current purpose/category/origin/credit/exemption determinations remain
with BIR/CBP and the tax adviser; no per-SKU rate or tax amount is adopted.

All accepted **freight, tax, duty, brokerage, insurance, forwarding and landed
fields stay blank/unknown** unless established for the transaction. No order,
payment, account, full street address/contact submission, seller message,
forwarding booking or connected-app upload/write was made.

## Design-source matrix and EAGLE work

Every row has an explicit design disposition. There are **52 reviewed/discovery
dispositions**, not completed electronic designs; the other 304 still require
individual source discovery. Exact revision/native format, complete schematic,
BOM, rights, library identities and orderable parts must be established before
any reconstruction or conversion. A filename alone is not design validation.

### Native EAGLE delivered: two original Blueberry pairs

Source: [petit-miner/Blueberry-PI pinned commit](https://github.com/petit-miner/Blueberry-PI/tree/8e5f529aa944d0ec7fb9a602106b28ec3f422d60).
**11 original files / 4,742,612 bytes**
are preserved unchanged inside the source ZIP. Source-lock lengths, Git blob SHA1
and SHA256 were verified. Commit and root tree are separately identified.

| Design | Sch parts /sheets | Board elements /signals | Source BOM lines /units | CAD-only refs | Explicit-net mismatches |
| --- | --- | --- | --- | --- | --- |
| 2-layer | 356 /4 | 173 /137 | 61 /168 | H1,H2,H3,H4,LOGO2 | 0 |
| 4-layer | 412 /6 | 202 /172 | 85 /202 | none | 0 |

Both pairs have zero detected XML/library/reference identity errors, missing
packaged parts and explicit pin-to-pad/contact-net mismatches in this auditor.
Two-layer source BOM has 0 explicit-MPN lines; four-layer has 2. Two-layer H1–H4 and
LOGO2 are disclosed CAD-only elements, not silently added to a purchasing list.

**This is NOT an EAGLE application-open, ERC/DRC, implicit-supply analysis,
component-value/assembly reconciliation, footprint geometry, layout/power review,
simulation or manufacturing acceptance. Four-layer author says UNTESTED.** No
new full hardware design has been invented to fill a source gap. Original sources
were retrieved and audited, not claimed as newly engineered work.

Retain root BSD-3-Clause and embedded library-specific notices, including
SparkFun/GeekAmmo CC BY-SA descriptions. Root licensing is not a blanket
relicense of every embedded library. No imported ULP, firmware or executable ran.

### Important non-EAGLE and partial-source findings

- Original Raspberry Pi A/B now have pinned official model-identity documentation
  and a separately pinned 2021 schematics-index/notice review. The original models
  are distinct from A+/B+; no complete original native circuit/BOM was acquired.
  Linked reduced PDF references for other models are not substitutes. Documentation
  CC BY-SA wording/link scope does not establish external circuit rights. For
  that historical original-A/B tranche, Archive.org was not queried; its pending
  fallback record is preserved rather than rewritten as a completed search.
- The distinct Pi4/Pi5/Zero tranche really performed **GitHub then Archive.org**:
  three bounded official-org code queries (one phrase/extension each) returned0
  with incomplete_results=false. Archive's broad query returned15items; exact
  title queries returned Pi4=1 reducedPDF, Pi5=0, Zero=1 mechanical case. These
  are scoped searches, not global absence or a complete all-revision native audit.
  The Pi4 archive item's15-file metadata lists a reducedPDF, not nativeCAD/BOM;
  uploader public-domain/viruscheck labels do not authenticate rights or safety.
- Pi4, ZeroW and Zero2W official documents are **reduced schematics**, not full
  native circuits. In pinned Zero documentation the labels are swapped:
  **RP-008365-DS is mechanical rev1.2**, while **RP-008366-DS is the Zero rev1.3
  reduced schematic (2016-11-16)**. Content, not a link label or an extracted
  .opj title, determines format. Pi5 model/port/mechanical documentation likewise
  does not establish native production CAD or an orderable BOM. Verified
  documentation licence text says Attribution4.0 but links/contains BY-SA4.0;
  that mismatch and circuit/patent/trademark/embedded-library rights remain open.
- Original Raspberry Pi Pico/H and W/WH official design links identify **Cadence
  Allegro**, not EAGLE; permission text is recorded. Pico 2 license text is not proof
  of a downloaded PCB source. Pico symbols/minimal reference designs are not the
  finished production board.
- BPI-Pico-RP2040 V0.2 and BPI-PicoW-S3 V0.4 repositories expose schematic PDFs; their
  file hashes are pinned, not converted or fully BOM-audited designs.
- WalnutPi 2B filename says **reduced** schematic; CM2 available PDF is an **IO carrier**,
  not the full compute module. Clockwork PDF sets likewise separate mainboard,
  core, adapter, keypad and battery assemblies.
- ROCK 4D V1.11 official PDF was partially inspected, not fully net-reviewed;
  legacy `radxa/oshw` rock_pro/rock2 files are different products, not ROCK 3/4/5.
- AiPi manufacturer lists separate S1/S2 schematic, PCB ZIP and BOM links; files,
  format and per-file rights remain unverified. Luckfox's shared Pi schematic
  still needs A/AW/B/BW and core/population matching.
- Atomic Pi publishes processor-I/O and breakout resources. A breakout BOM/Gerber
  is not the full Atom processor board. TechNexion's carrier files are not the
  proprietary SoM internals.
- Blackberry handheld maker BOMs/assembly instructions and mechanical STEP files
  are not full electronic EAGLE designs. Zhou Xu's Pi Zero W build and Taylor Hay's
  Pi 4/8 GB build are different assemblies, not an official BlackBerry SBC family.
- ArchiveOrangePi5Plus metadata identifies a candidate PDF; file retrieval,
  authenticity, rights and complete contents are unverified. A mirror or failed
  fetch is not authoritative absence evidence.

### Component sourcing is NOT a completed costed BOM

Four early checks are in `Component leads`:

- SN74ALVC244PW exact DigiKey page: advertised quantity-one USD 1.19, **stock 0**;
  no three-unit purchasable cost is accepted for U2–U4.
- PWR cut-tape candidate: USD 0.82, **stock 0**; different ordering suffix/packaging
  is not an approved substitute. Reel MOQ 2000 is not a one-board requirement.
- Diodes BSS138 family is identified, but upstream **BSS138TA** exact ordering code
  remains unresolved. PCN2561 affects specified -79 variants, not proof TA is EOL.
- ADV7611 family/order suffix and HDMI-adopter procurement eligibility are
  unresolved; no bypass or generic substituted part is approved.

Passives need package/rating/tolerance, connectors need exact order codes, modules
need internal versus assembly scope, and DNP/holes/logos must be classified. No
complete orderable-BOM total, assembly quote or fabrication release is provided.

## Requested search methods and retrieval limits

| Method/source | Outcome | Evidence |
| --- | --- | --- |
| META-DOGPILE-1 | service-unavailable | https://www.dogpile.com/search?q=%22LicheePi%22+%22schematic%22+%22BOM%22 |
| META-SEARX-DIR | directory-only | https://searx.space/ |
| META-BARE-BLUE | empty-results | https://baresearch.org/search?q=%22Blueberry-PI%22+schematic+BOM |
| META-BARE-M1 | empty-results | https://baresearch.org/search?q=%22BPI-M1%22+%22price%22 |
| META-LIBRE-PICO | empty-results | https://libresearch.space/search?q=%22Raspberry+Pi+Pico%22+schematic+BOM |
| META-UTILIBRE-BLUE | irrelevant-results | https://search.utilibre.org/search?q=%22Blueberry-PI%22+schematic+BOM |
| META-UTILIBRE-M1 | irrelevant-results | https://search.utilibre.org/search?q=%22BPI-M1%22+%22used%22 |
| META-ONONOKI-BLUE | irrelevant-results | https://searx.ononoki.org/search?q=%22Blueberry-PI%22+schematic+BOM |
| ARCHIVE-BPI-DESIGNS | results-inspected-no-design-accepted | https://archive.org/advancedsearch.php?q=title%3A%28%22Banana+Pi%22%29+AND+%28schematic+OR+hardware%29&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator&rows=20&output=json |
| ARCHIVE-OPI5P-METADATA | metadata-only-content-retrieval-failed | https://archive.org/metadata/20250328_20250328_1237 |
| META-RPI1A-DOGPILE-N | service-unavailable | https://www.dogpile.com/search?q=%22Raspberry%20Pi%201%20Model%20A%22%20new%20buy |
| META-RPI1A-BARE-U | empty-results | https://baresearch.org/search?q=%22Raspberry%20Pi%201%20Model%20A%22%20used%20buy&categories=general&language=en |
| META-RPI1A-LIBRE-R | empty-results | https://libresearch.space/search?q=%22Raspberry%20Pi%201%20Model%20A%22%20refurbished%20buy&categories=general&language=en |
| META-RPI1A-UTILIBRE-O | no-exact-model-open-box-offer-established | https://search.utilibre.org/search?q=%22Raspberry%20Pi%201%20Model%20A%22%20open-box%20buy&categories=general&language=en |
| META-RPI1B-DOGPILE-N | service-unavailable | https://www.dogpile.com/search?q=%22Raspberry%20Pi%201%20Model%20B%22%20new%20buy |
| META-RPI1B-BARE-U | empty-results | https://baresearch.org/search?q=%22Raspberry%20Pi%201%20Model%20B%22%20used%20buy&categories=general&language=en |
| META-RPI1B-LIBRE-R | empty-results | https://libresearch.space/search?q=%22Raspberry%20Pi%201%20Model%20B%22%20refurbished%20buy&categories=general&language=en |
| META-RPI1B-UTILIBRE-O | no-exact-model-open-box-offer-established | https://search.utilibre.org/search?q=%22Raspberry%20Pi%201%20Model%20B%22%20open-box%20buy&categories=general&language=en |
| META-RPI45Z-DOGPILE-N | unavailable-results-not-absence | https://www.dogpile.com/serp?q=Raspberry+Pi+4+Model+B+new+board |
| META-RPI45Z-BARE-U | partial-noisy-results-not-individual-verification | https://baresearch.org/search?q=%22Raspberry+Pi+5%22+used+board |
| META-RPI45Z-LIBRE-R | partial-noisy-malformed-links-not-followed | https://libresearch.space/search?q=%22Raspberry+Pi+Zero%22+refurbished |
| META-RPI45Z-UTILIBRE-O | partial-noisy-results-not-individual-verification | https://search.utilibre.org/search?q=%22Raspberry+Pi+Zero+W%22+open+box |
| META-RPI45Z-SEARX-DIRECTORY | directory-not-product-search | https://searx.space/ |

The SearX directory is not a hardware search result. Empty/irrelevant/failed
transport is not a “no hardware/design exists” finding. Dogpile's unavailable
response was recorded rather than fabricated results. GitHub repository trees
are source-file discovery; Archive metadata is a later fallback, not a license.

## Ordered remainder and acceptance

The [356-row backlog](research-backlog.csv) preserves every make/model. **First**
resolve the [all356 chip/document/BOM prerequisites](component-coverage.csv).
Family labels, mirrored/source BOM transcriptions and stock leads remain partial.
No remaining schematic work starts, and no PR merge is authorized, by this build.
The following older price/shipping/design tasks remain open under that priority:

1. Run actual separate exact-model new and used/refurbished research, resolve
   identity/PCB revision and preserve query/failure evidence without grouped
   searches masquerading as independent verification.
2. Read exact seller/configuration pages; establish condition, item price,
   currency, ready stock, MOQ, kit contents and returns. Reject wrong-model,
   accessory, “from”, sold and unavailable offers from priced baskets.
3. Consolidate actual-seller baskets and validate BOTH destination lanes for the
   exact contents. Preserve taxes/customs/brokerage/insurance/forwarding unknowns;
   a reader can seek address-validated quotes without disclosing details here.
4. Establish authoritative complete design/BOM/native CAD and rights. If missing,
   keep a source gap; do not fabricate proprietary circuits or rename PDFs.
5. Pin original bytes, map every library/pin/package and assembly option, identify
   orderable MPNs, review conversion losses and run real CAD ERC/DRC. Independent
   engineering, licensing, functional and manufacturing approval remain required.

Repository app-restoration work is a **separate backlog**. This hardware tranche
does not mark `dependency-bound-utilities-portals`, native/device, rights,
security, remote-publication,76-page/OCR or printing gates complete. Historical
merge/CI receipts do not certify this uncommitted research change.

Rebuild/check commands and exact validation scope: [tools README](../../../tools/pi-research/README.md).
The baseline catalogue SHA256 remains `d667347963b3f59ade905d52a69e7f1f7e1d8d31292b7c7974bfa357bd63d6c5`.
