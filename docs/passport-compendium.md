# Passport Compendium — with a focus on the oversized passport

*Compiled 2026-12-15. Companion to the [Search-Engines Catalog](github-wiki/Search-Engines-Catalog.md) and the preservation work in [`xena-preservation-archive/`](../xena-preservation-archive/). Field-research notes, not legal advice.*

---

## 1. What a standard passport looks like

The modern machine-readable passport (MRP) follows **ICAO Doc 9303**. Its defining physical format is **TD3**: a booklet of nominal **125 × 88 mm** — the same footprint as a credit-card-height booklet folded once. The data page carries a two-line Machine Readable Zone (MRZ) of 44 characters per line, a portrait photo, and (since roughly 2006) an embedded contactless chip and antenna for the eMRTD. Covers are national — burgundy for most EU states, navy for the United States, black for New Zealand, and so on — with the national coat of arms and the biometric-passport symbol (a rectangle enclosing a circle) stamped on the front.

## 2. What an *oversized* passport looks like

An **oversized passport** is any travel document issued larger than the ICAO TD3 booklet. In practice the term covers three distinct things, and they look quite different from one another:

### 2.1 The oversized/jumbo passport booklet (the common case)
This is the one people most often mean. It looks **exactly like a standard passport — same cover, same data page, same MRZ — but fatter**. It is not wider or taller; it is **thicker**, because it carries extra visa pages.

- **United States** — the standard book is **28 pages**; the oversize (no longer issued to the public after 2021, previously free on request) was **52 pages**. Before 2021 a traveller anticipating many stamps could request the large book at no extra charge. Since 1 January 2021 the US issues only the 28-page book to the general public, and the added-page service was discontinued years earlier.
- **Frequent-traveller variants elsewhere** — several states issue 48-, 60- or 64-page versions of the ordinary booklet (e.g. some UK business passports historically ran to 94 pages). Visually: the spine bulges, the cover no longer closes flat, and the whole book is noticeably heavier.

So *the* oversized passport, in the everyday sense, **looks like a normal passport that has been eating well** — identical footprint, roughly double the thickness.

### 2.2 The oversize *format* document (TD1/TD2 vs TD3)
ICAO defines three card/booklet sizes. TD3 (125 × 88 mm) is the passport. Smaller documents exist (TD1 ID-card, 85.6 × 54 mm; TD2, 105 × 74 mm), but there is **no ICAO size larger than TD3 for a passport booklet**. When a document is physically larger than TD3 it is almost always an older or special-purpose travel document, not an oversized modern passport:

- **Older / pre-MRP passports** — many states issued larger booklets (closer to A6 or quarto) before Doc 9303 standardisation. These look like small hardback notebooks, often with a pasted-in photo and handwritten or typed data.
- **Refugee / stateless / alien travel documents** (1951 Convention and 1954 Convention documents) — frequently issued in a larger format than TD3, sometimes as a folded sheet or a larger booklet, and often green- or grey-covered.

### 2.3 The single-sheet / emergency document
Larger still is the **emergency or one-way travel document** — a single sheet (or a few stapled sheets), roughly A4/Letter, issued by an embassy when a passport is lost. It looks nothing like a passport: no cover, no MRZ in many cases, a laminated or stamped photo, and it is usually valid for one journey only.

## 3. How to tell them apart at a glance

| Document | Footprint | Thickness | MRZ | Chip |
|---|---|---|---|---|
| Standard e-passport | 125 × 88 mm | ~3–4 mm (28 pp) | 2 × 44 | yes (biometric symbol) |
| Oversized/jumbo passport | 125 × 88 mm | **~6–8 mm (48–94 pp)** | 2 × 44 | yes |
| Pre-MRP large booklet | larger than TD3 | varies | none | no |
| Convention travel document | often larger than TD3 | thin booklet | usually | sometimes |
| Emergency single-sheet | ~A4 | one sheet | sometimes | no |

The reliable test for "oversized passport" in the modern sense is **footprint unchanged, page count up**. Anything physically *larger* than 125 × 88 mm is an older format or a special document, not a jumbo passport.

## 4. Why the oversized book exists at all

Visa and border stamps consume a full page, and some countries require a full blank facing page. A heavy traveller can fill 28 pages in a couple of years. The jumbo book deferred renewal; it was a convenience, not a different class of document, and carries identical legal weight to the standard book.

## 5. Notes & caveats

- **US change, 2021:** the Department of State ended the 52-page book for routine issuance and had already stopped the add-pages service (2016); worn or full books must now be renewed rather than expanded.
- **Terminology drift:** "oversized passport" is colloquial. Officials say "large/frequent-traveller book," "jumbo passport," or name the page count. There is no ICAO category called oversized.
- **Not a security feature:** extra pages do not change the MRZ, chip, or cryptographic validation. Authenticity is checked against the data page and chip, not the page count.

---

*This compendium is a field guide compiled from ICAO Doc 9303 conventions and common issuance practice. For any specific country's current offering, consult that state's passport authority.*
