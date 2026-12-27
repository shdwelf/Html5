# Greeran Book research chronology and source notes

**Working research log; not book prose and not author-approved for distribution.**
Entries are sorted by the date of the underlying item or document where known. “Accessed 2026-11-17” is the research-session date, not a claim about when a page or recording was created. Catalog descriptions and personal recollections are leads, not independent verification. Do not copy or package copyrighted scans, recordings, or maps without a rights review.

## Chronological notes

### 1988 — Masaaki Hatsumi, *Essence of Ninjutsu*
The Internet Archive record identifies the 1988 English-language book, published by Contemporary Books and contributed by Boston Public Library. The item is marked access-restricted and borrowing for patrons with print disabilities; it is not a downloadable public-domain text. Treat it as a catalog/reference lead and do not reproduce the scan or OCR.

- [Internet Archive catalog item](https://archive.org/details/essenceofninjuts00hats)

### 1994 — Thomas Bros. Maps: historical GIS-format lead
A contemporaneous GIS discussion says Thomas Bros. Maps offered GIS graphics separately from its consumer map products, in Arc/Info coverage or export, DXF, and ASCII formats, under license; those data included points, lines, and areas. This is evidence that Thomas Bros. had vector GIS products, **not** evidence that a particular Thomas Guide CD-ROM contains those vector files or that a user may redistribute them.

- [1994 comp.infosystems.gis discussion](https://groups.google.com/g/comp.infosystems.gis/c/lUMgW5NA1cE)
- [Thomas Bros. GIS product description (secondary reseller copy)](http://www.mapbooks4u.com/site/579673/page/470241)

### 1995 — Alice and Bob in cryptographic protocol examples
Informational RFC 1824 explicitly says its example users are called “A, B, C or Alice and Bob.” A 2000 snapshot of *The New Hacker’s Dictionary* defines Alice and Bob as archetypal protocol participants. These are explanatory roles, not names that identify particular film characters or people in the press-kit data.

- [RFC 1824, §1.1](https://www.rfc-editor.org/rfc/rfc1824.html)
- [Project Gutenberg, *The New Hacker’s Dictionary* 4.2.2](https://www.gutenberg.org/files/3008/3008-h/3008-h.htm#AliceandBob)

### 1996-04-01 — “Dead beef” PGP key-identification discussion
Raph Levien’s contemporaneous sci.crypt post describes a PGP public-key identity/key-ID collision demonstration and says the issue is key-management identity confusion, not a break of PGP message encryption. The thread discusses fingerprint checks and the limits of key-ID matching. This establishes a historically relevant meaning for “dead beef attack,” not that the film’s `0xDEADBEEF` label intentionally references it or acts as a real key ID. The repo’s standalone decoder treats the string as fictional display/content and cannot interpret it as an OpenPGP artifact.

- [sci.crypt thread](https://groups.google.com/g/sci.crypt/c/JSSM6NbfweQ/m/A572NzAPmxMJ)
- [RFC 9580, OpenPGP](https://www.rfc-editor.org/rfc/rfc9580.html), §5.5.4 on key IDs and fingerprints

### 2004 — Thomas Guide Digital Edition CD-ROM lead
An archived reseller listing identifies a Sacramento & Solano 2004 standalone CD, item “956 CD Only,” and describes address lookup, saved locations, copying map views into other documents, and printing. It says the disc must be in a local CD-ROM drive and may not be shared on a network. It does **not** establish the disc’s actual file inventory, vector layers, or reusable GIS export. A separate archived reseller “copy restrictions” page says it clarifies the Software License Agreement and reproduces terms marked © 2004: map outputs keep the Rand McNally/Thomas Bros. notice, duplication is for the licensee and not for resale, and copies/impressions are capped at 250 per map in 30 days unless a separate release is obtained. This is only a retailer’s reproduction, not the authenticated full license for that specific disc or a public web/data reuse grant. The live reseller pages now return a platform migration notice. Do not obtain/run unknown binaries; exact packaging/license and a safe read-only media inventory remain open. Separately licensed TBM GIS products do not prove consumer CD-ROM vector export.

- [Archived Sacramento & Solano 2004 CD-only listing](https://web.archive.org/web/20260810041816id_/http://www.mapbooks4u.com/site/579673/product/956%20CD%20Only)
- [Archived reseller copy-restrictions excerpt](https://web.archive.org/web/20170502083332id_/http://www.mapbooks4u.com/site/579673/page/1422135)
- [Thomas Guide CD-ROM compatibility/product notes](http://www.mapbooks4u.com/page/150909/)

### 2009 — GeoCities preservation and the Library of Congress claim
The Internet Archive’s GeoCities Special Collection page says it ran special crawls in the months before closure, using public directories and links, and explicitly warns that coverage is not guaranteed. A Library of Congress blog post describes Archive Team’s preservation and the Internet Archive’s public access to the GeoCities dataset. These records support “the Internet Archive and Archive Team preserved GeoCities material”; they do **not** establish that the Internet Archive transferred the user’s specific site or the general GeoCities archive to the Library of Congress.

The Library of Congress catalog record found for “Tripod” is a broad Tripod web archive from the September 11, 2001 Web Archive, dated 2000–2002. It is not evidence that the user’s particular Geocities page was mirrored there, nor that LoC received the whole Internet Archive GeoCities collection. The exact supplied Geocities URL was checked against Wayback CDX: the root has 11 HTTP-200 captures from 1999-02-04 through 2002-11-29; its digest varies across captures. Later 2009 records are HTTP 404. The captured root identifies “the Shadow Elf’s Homepage” and links to a banner and `index2.htm`; sampled `index2.htm` captures (1999-02-09 and 2002-02-13) return an old-browser compatibility error rather than a usable mirror. This establishes archived captures of that exact root, not a complete site or ownership/license status. The current workspace does not contain the claimed Tripod mirror URL; exact-title/path searches did not identify it. A capture-to-capture Tripod hash comparison therefore remains blocked until the exact mirror URL is supplied. No archived page or image was downloaded or embedded, and capture availability does not grant redistribution rights.

- [Internet Archive GeoCities Special Collection](https://archive.org/web/geocities.php)
- [Library of Congress, “Interface, Exhibition & Artwork: Geocities…”](https://blogs.loc.gov/thesignal/2014/01/interface-exhibition-artwork-geocities-deleted-city-and-the-future-of-interfaces-to-digital-collections/)
- [Library of Congress Tripod collection record](https://www.loc.gov/item/lcwaN0021249/)
- [Wayback CDX results for the exact supplied root URL](https://web.archive.org/cdx/search/cdx?url=www.geocities.com%2FSiliconValley%2FPark%2F8099%2F&output=json&fl=timestamp%2Coriginal%2Cmimetype%2Cstatuscode%2Cdigest%2Clength)
- [Wayback capture: 1999-02-04 root](https://web.archive.org/web/19990204033556/http://www.geocities.com/SiliconValley/Park/8099/)
- [Wayback capture: 2002-08-11 root](https://web.archive.org/web/20020811094628/http://www.geocities.com/SiliconValley/Park/8099/)
- User-supplied Geocities lead: `http://www.geocities.com/SiliconValley/Park/8099/`

### 2026-11-17 — exact GeoCities capture and mirror check
The CDX endpoint lists 11 successful root-page captures and additional redirect/error rows; the sampled pages and variable digests are evidence of changing captures, not a content-completeness proof. The index page samples expose no Tripod mirror. Exact match work is paused on one missing input: the claimed Tripod URL. Until it is provided or found in a primary contemporaneous source, do not infer the mirror host/path, compare unrelated Tripod sites, or state that the LoC record refers to this page. No HTML, images, or other archived assets were retained in the repository.

### 2010-01-20 — James Clum, *NINJUTSU: Enduring Legacy*
Google Books lists James Clum, Lulu.com, January 20, 2010, 260 pages, with a preview of the title page, contents, and references. The listing describes techniques and lineages; it is bibliographic metadata, not independent corroboration of the book’s historical claims. The current Lulu author listing also confirms an author profile and a publication catalog, but a product listing alone is not permission to reproduce content.

- [Google Books record](https://books.google.com/books/about/NINJUTSU_Enduring_Legacy.html?id=NSN_AgAAQBAJ)
- [James Clum story page at Bushindo University](https://stories.bushindouniversity.com/story.php?s=shihan-james-clum-usa) — self-published testimonial page; it describes the course as Clum’s entry point into Bujinkan/Ninjutsu, not as a source for the book’s historical claims.
- [Lulu author spotlight](https://www.lulu.com/spotlight/mulc72709)

### 2013-05-22 — Internet Archive record added for *Essence of Ninjutsu*
The item record’s upload date is 2013-05-22, distinct from the book’s 1988 publication date. The current record identifies Boston Public Library as donor, marks `Access-restricted-item: true`, and says no suitable downloadable files are displayed; do not treat the catalog page as permission to extract or reproduce the scan/OCR.

- [Internet Archive item](https://archive.org/details/essenceofninjuts00hats)

### 2021–2023 — Internet Archive records for restricted ninjutsu books
The Internet Archive cataloged John Man’s *Ninja: 1,000 Years of the Shadow Warrior* and Stephen Turnbull’s *Ninja: The True Story of Japan’s Secret Warrior Cult*. Both book records are access-restricted. Catalog metadata can guide research but should not replace consultation of the books or independent source criticism.

- [John Man, *Ninja*](https://archive.org/details/ninja1000yearsof0000manj_c6b2)
- [Stephen Turnbull, *Ninja: The True Story…*](https://archive.org/details/ninjatruestoryof0000turn)

### 2026-11-17 — research-session findings and open work

- Project Gutenberg-domain searches did not identify a directly relevant, evidence-rich ninjutsu primary source. `self.gutenberg.org` results are the separately branded “Project Gutenberg Self-Publishing” site and should not be conflated with `gutenberg.org`. GitHub found a CC-licensed *Kogakure* book project as a secondary research lead and unrelated projects; inspect each license and claims before citing or reusing.
- The national-anthems dataset currently supplies title/credit text only; its pinned Factbook source has no national-instrument field. No track, instrumental arrangement, or per-country rights register was added. Anthem playback and a national-instrument rendition remain gated on verified instrument metadata, a suitable rights-cleared recording/arrangement (or an explicitly labeled original arrangement), source attribution, and offline playback tests.
- Format conclusion: Gempub/GPUB is a reflowable Gemtext-in-ZIP book format; DjVu is a page-image/document format with text/foreground/background compression; SVG or other vector artwork should be kept as vector files when source rights and renderer support permit. Do not expect Gempub to preserve the page facsimile or DjVu to carry editable vector street geometry. Compare actual output sizes and visual legibility on the same source before choosing a release format.

### 2026-11-17 — ordered source pass (requested sequence)

This is a research-order ledger kept separate from the date-sorted notes above. “Not found” means not located in the pages/search routes checked here; it is not proof that a copy, record, or rights-holder does not exist.

1. **James Clum (starting lead).** The Lulu author page self-describes Clum as a California martial artist/writer and lists his own Bujinkan/Aiki-Jujutsu publications. A Bushindo page is a promotional testimonial, not independent credential verification. Search snippets from martial-arts association/profile pages do not agree on rank/date details; do not settle those differences from promotional bios. Start with bibliographic/source trails rather than treating an honorific or lineage claim as independently established.
   - [Lulu author profile](https://www.lulu.com/spotlight/mulc72709)
   - [Bushindo testimonial](https://stories.bushindouniversity.com/story.php?s=shihan-james-clum-usa)
   - [IBDA profile search lead](http://ninjutsu.com/ibda/ibda-master-council/james-clum-shihan/) — direct page fetch failed in this pass; not independently checked.
2. **Google Books — *NINJUTSU: Enduring Legacy*.** The record lists James Clum, Lulu.com, 20 January 2010, 260 pages, ISBN 9780557285495. Its description says the book covers Gyokko Ryu and Togakure Ryu methods and calls this a second edition. The visible preview links expose a title page, contents, and references page, not the complete book. This verifies the catalog’s bibliographic description, not the historical accuracy of its martial-lineage claims. Do not copy preview pages.
   - [Google Books record and selected-page preview](https://books.google.com/books/about/NINJUTSU_Enduring_Legacy.html?id=NSN_AgAAQBAJ)
3. **Lulu — publisher/author trail.** The current Lulu spotlight page shows Clum’s author bio and other catalog listings, but the browsed list and exact-title search did not surface a live *Enduring Legacy* product page. This does not prove the book is unavailable or that it was never sold through Lulu: Google Books still attributes the 2010 edition to Lulu. The Lulu page’s licensing or prices for other books must not be transferred to this title. Availability, current edition, and this title’s applicable rights remain unresolved.
   - [Lulu author profile](https://www.lulu.com/spotlight/mulc72709)
4. **Internet Archive — *Essence of Ninjutsu*.** The item is *Essence of Ninjutsu: The Nine Traditions* by Masaaki Hatsumi, 1988, Contemporary Books; the record identifies Boston Public Library as donor and says it is available only to eligible print-disabled patrons. The 2013-05-22 `Addeddate` is an IA record/upload date, not the work’s publication date. No public download or reuse permission was established; no scan/OCR was copied.
   - [Internet Archive catalog/reader item](https://archive.org/details/essenceofninjuts00hats)
5. **Project Gutenberg — direct catalog searches.** The official `gutenberg.org/ebooks/search/` catalog returned no records for `ninja`, `ninjutsu`, `shinobi`, or `Iga ninja`; a combined `Japan military feudal ninja` search also returned no records. General web search surfaced `self.gutenberg.org`/World Library Foundation “Self-Publishing” encyclopedia pages, not Project Gutenberg eBooks; keep the domains and editorial status distinct. No Gutenberg ninjutsu source was established in this pass.
   - [Gutenberg “ninja” search](https://www.gutenberg.org/ebooks/search/?query=ninja)
   - [Gutenberg “ninjutsu” search](https://www.gutenberg.org/ebooks/search/?query=ninjutsu)
   - [Gutenberg “shinobi” search](https://www.gutenberg.org/ebooks/search/?query=shinobi)
   - [Gutenberg “Iga ninja” search](https://www.gutenberg.org/ebooks/search/?query=Iga+ninja)
6. **GitHub — Kogakure book/site lead.** `kogakure/book-kogakure` is a modern author-compiled book/site project by Stefan Imhoff, with translations attributed to Peter Carlsson; it is secondary, not an independently verified historical source. Its README states CC BY-NC 4.0 for that book, while crediting a third-party cover photo; check each asset and version separately. Its visible `literature.bib` lists Hatsumi’s German *Essenz des Ninjutsu: Die neun Traditionen* (2001) and Itoh’s *Ninjutsu no Gokui* (2014) as references—leads, not findings. A separate newer release, *木隠 kogakure* 1.0.1 (10 November 2026), labels text CC BY-NC-SA 4.0 and images as © Stefan Imhoff/all rights reserved. Do not conflate the older book’s license with the new edition or treat either text license as permission to reuse all images.
   - [Older book repository/README](https://github.com/kogakure/book-kogakure)
   - [Older repository bibliography file](https://raw.githubusercontent.com/kogakure/book-kogakure/master/literature.bib)
   - [Current site’s license table](https://github.com/kogakure/website-astro-kogakure.de)
   - [Release 1.0.1 and asset checksums](https://github.com/kogakure/kogakure-book-releases/releases/tag/v1.0.1)
## Next research and implementation gates

1. The exact user-provided Geocities root is now checked against Wayback CDX and sampled captures. The claimed Tripod mirror remains unverified because its exact URL is absent from the current workspace; compare capture hashes only after locating that precise target. The LoC item is a broad Tripod archive record, not proof it received this site or the GeoCities collection.
2. The archived Sacramento/Solano 2004 item-956 listing and a reseller-reproduced 2004 copy-restrictions excerpt have now been inspected. Still verify the exact physical disc’s packaging/license and file inventory through authorized access; do not execute it. No documented vector export was found, and separately licensed TBM GIS products are not proof of consumer-CD vector files.
3. **Scope correction:** koto audio is a Haiku Vault attachment test input only, not intended book content. Do not transcribe or include the researched score and do not continue the unrelated “Kobayashi Maru” title search. The sample/license and implementation trail now live in [`docs/research/haiku-vault-audio-attachments-2026-11-17.md`](research/haiku-vault-audio-attachments-2026-11-17.md).
4. For distribution, keep memoir recollections attributed and unverified; request author review. Do not convert research leads or online catalog descriptions into asserted biography.

## Source/format checks

- [Gempub/GPUB 1.0.1 specification](https://gpub.colorfield.space/gempub/v1.0.1/gempub-1.0.1-specification.html): ZIP container; required `index.gmi`; Gemtext chapters; JPG/PNG only in the base spec; image link text is alt text; supports reading order/navigation.
- [The National Archives PRONOM: DjVu](https://pronom.nationalarchives.gov.uk/fmt/255): identifies DjVu as a raster image/document format and describes JB2 masks plus IW44 continuous-tone foreground/background encoding.
- [DjVuLibre](https://djvu.sourceforge.net/): describes DjVu’s page-image/document role and compression components. Its comparative size claims are publisher claims, not a benchmark on this book.
