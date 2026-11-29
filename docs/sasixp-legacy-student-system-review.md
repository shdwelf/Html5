# SASIxp: legacy student-information system investigation

**Scope:** public product documentation, period reporting, file-format leads and a safe preservation plan. No school login, student-record query, database download, license bypass, password recovery or installer execution was performed. The [source register](research/sasixp/source-register.json) records reading limits and failed fetches; this is not an authenticated raw-web archive.

## Findings

1. **SASIxp is the historical school student-information product, not SAS statistical software and not a Windows XP requirement.** A 1996 period review of MACRO Educational Systems' product explicitly expands “xp” as **cross platform** and describes Macintosh, Windows and Windows 95 clients. [S01]
2. It was a modular administrative environment rather than just a gradebook: student information, attendance, scheduling, grades and reporting belonged to a wider suite. Its distinctive interface had a configurable desktop, draggable application “atoms,” stacked screens and a visual query/report builder. These are useful recognition clues, **not a tested recreation of the original program**. [S01]
3. Later vendor-branded documentation is explicitly **NCS Pearson** material; a 2004 Pearson press release lists SASIxp among its existing products. That release's “more than 16,000 schools” figure describes **Pearson School Systems' products collectively**, not a newly verified SASIxp-only installation count. [S02, S04]
4. A June 2008 contemporary report describes a free PowerSchool Premier license/transition program for SASI customers, with migrations planned over two years. It does **not** establish one universal last-use date, prove every district migrated, or verify the often-repeated exact 2011 end-of-life date. [S05]

## Separate the application, add-ons, database and export tools

| Layer | What was actually inspected | What is not established |
| --- | --- | --- |
| Core SASIxp | Period product review covering cross-platform UI and administrative functions. [S01] | A runnable core installer, original source tree, later build's exact runtime, or open-source license. |
| Louisiana Transcripts add-on | NCS Pearson manual, part 609 500 270B: first edition April 2001, revisions August 2001/December 2002; release-4.5 context. [S02] | Specifications for every SASIxp module, every state, or all core-client platforms. |
| Database/storage | The add-on manual covers dBASE IV configuration and names tables needed by that reporter. [S02] | A single universal database engine, schema, field layout or suffix convention across all deployments. |
| Third-party extraction bridge | Discovery Software's own support/release-history page describes DBF, SQL Server/Oracle-specific fixes, deleted-record handling and permission checks. [S03] | An official SASIxp core installer, current support promise, proof the program is safe to execute, or permission to read another user's records. |
| Later software lineage | Edupoint's leadership biographies describe SASIxp engineering experience. [S06] | The complete acquisition chain, license entitlement, or the right to redistribute a former commercial application. |

**Important technical correction:** the manual's Delphi Enterprise 6 / Borland Database Engine / Quick Report description applies to **Louisiana Transcripts**, not proof that the entire SASIxp core was written in Delphi. Likewise, a Windows-only version of an extraction bridge is not evidence that the original core was Windows-only. [S02, S03]

## Concrete format leads

The inspected Louisiana manual identifies:

| Logical table | Meaning in that manual |
| --- | --- |
| `ASCH` | School |
| `ASTU` | Student |
| `ACRS` | Course master |
| `ACHS` | Course history |
| `ATBL` | Type/code tables, including `CCT` and `CHS` contexts |

These are **recognition/schema leads**, not a complete data dictionary or a sufficient join specification. A matching filename alone does not identify a database, district, person, valid graduation record or SASI version. The manual's transcript date can come from a student field **or an operator-selected date**, so a sample transcript date does not establish a commencement ceremony date. [S02]

The bridge's release history is particularly useful for preservation: some integrations changed DBF access libraries; field arrays, memo copying, missing/renamed custom fields, deleted records and table/field permissions all mattered. Its separate SQL/Oracle entries show why a blanket “open the DBF files and everything is recovered” claim would be unjustified. The page's October 2013 bridge release is not proof of continuing Pearson core support. [S03]

## Relationship to the Glendora school-record backlog

The preceding [Glendora records guide](glendora-unified-records-guide-2026-11-17.md) remains a separate, source-bounded school/archives investigation. Searches for `SASIxp` together with `Glendora` / `Glendora Unified` did **not locate an adoption, purchase, installation or migration document** in the bounded results inspected here. That is **not evidence that the district never used it**.

No SASIxp deployment, school attendance, staff role, private record or personal biography is assigned to the user on the strength of product documentation. Nothing here resolves the open 2001 commencement date, yearbook access or personal field-trip chronology. Those require period-specific institutional records, not a product demo's sample data.

Useful next public-record targets, without requesting anyone's student data, are:

- dated district technology plans, board purchase/maintenance items and migration contracts that explicitly name the product;
- period training materials, blank report samples and data-retention/migration descriptions;
- an authorized custodian's description of **which years/formats survive**, before any request for one's own education record through the proper channel.

No organization was contacted and no record request was submitted.

## Preservation/build backlog: what can proceed safely

1. **Inventory authorized media first.** If lawful original media or a user-owned export is later available, preserve an unmodified offline copy, file sizes/hashes, visible product version, OS target and license notices. Do not collect credentials, master license strings or student rows in public evidence.
2. **Schema before content.** A proposed local read-only inspector should initially show format/header/schema information, not automatically render student, contact, medical or disciplinary values. Memo/index/encoding and school/year/code-table relationships need explicit treatment. Synthetic records only in repository tests.
3. **Separate deliverables.** An archival dossier, an offline synthetic UI study, a read-only data-format reader and execution of a licensed original are different projects. A visual reconstruction must not be presented as the authentic SASIxp application.
4. **Runtime and licensing remain open.** No authorized core installer/source/license package was verified, downloaded or run. A search hit advertising reverse engineering or a public file-share installer is not sufficient provenance, authorization or malware review. No default-login testing, password bypass or license emulation is part of this investigation.
5. **No automatic cloud/database integration.** No school endpoint, connected personal app or live SIS is connected to this repository as a consequence of this research.

## Source/reading limits

- **S01:** [“SASIxp: this SIS has personality”](https://www.thefreelibrary.com/SASIxp:+this+SIS+has+personality.-a019011044), period review syndicated by The Free Library; the first text chunk and its 1996 citation context were read. Website-generated retrieval-date strings are not independent acquisition receipts. Performance/marketing claims were not benchmarked.
- **S02:** [NCS Pearson, SASIxp Louisiana Transcripts User's Guide](http://www.esplink.net/downloads/trans-ug.pdf), three returned text chunks, including technical appendix. Vendor-authored manual on a third-party host; not a newly authenticated vendor download. No full manual is redistributed here; screen-image/OCR details are not treated as independently verified UI data.
- **S03:** [Discovery Software SASI bridge support and release history](https://apps.discoverysoftware.com/support/bridges/sasixp.html), both text chunks read. Its linked `SASIGuide.pdf` fetch failed; the MSI was **not fetched or executed**.
- **S04:** [Pearson's 30 August 2004 altonaEd acquisition release](https://librarytechnology.org/pr/27569/pearson-school-systems-acquires-altonaed-), retained by Library Technology Guides; complete returned text read. SiPs' web architecture must not be silently assigned to SASIxp.
- **S05:** [THE Journal, 19 June 2008 transition report](https://thejournal.com/articles/2008/06/19/pearson-gives-sasi-customers-powerschool-premier-free.aspx), article body in the first chunk read; unrelated modern recommendations not used.
- **S06:** [Edupoint leadership biographies](https://www.edupoint.com/Company/Leadership), relevant first chunk read, not the entire current site or every biography.

Encyclopedia mirrors, generated summaries and forum comments were discovery leads, not the authority for exact corporate dates, database specifications, passwords or license status. A Low End Mac article was located by search but its full-page fetch failed; no detailed runtime conclusion is based on it.

**Completion level:** a source-linked investigation and bounded implementation/preservation plan. **Not completed:** original-app installation, database recovery, emulator compatibility, a SASIxp APK/Webxdc, proof of Glendora use or personal-record research.
