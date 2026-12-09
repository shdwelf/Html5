# Session 19 — Order-of-Battle Resource Intake and the Two Hewitt Questions, 9 December 2026

> **Subject:** (1) intake and scoping of the owner-uploaded order-of-battle
> reference; (2) Maurice Frederick Hewitt (1913–2007, ASN **19067302**) in the
> European theater; (3) the family question whether "the army against Pancho
> Villa" touches this line.
> **Method:** the owner-uploaded Drive resource was pulled read-only into the
> ignored `google_drive/` workspace path, identified from its own title and
> imprint pages, and scope-checked (contents + index) without reproducing its
> text; open-web primary/secondary sources were re-checked for the individual
> questions. Nothing from the book is republished here — bibliographic facts
> and scope findings only.

---

## 1. The uploaded resource, identified and scoped

Two identical uploads sit in Drive (same name, same 51,974,630 bytes,
uploaded 2026-12-09 ~18:52–18:53 UTC):

- **Michael E. Haskew, *Order of Battle: Western Allied Forces of WWII*,**
  Amber Books Ltd, London, first published 2009, ISBN 978-1-906626-54-9.
  The scan is a 99-page image-only PDF (two-page spreads; no text layer;
  Acrobat 8.13 image conversion, 2010). Only one copy was retrieved; the
  duplicate was not re-downloaded.

Scope, from its own contents and index pages:

- Campaign chapters: Pre-War British & Commonwealth Forces; Defence of
  Poland 1939; Scandinavia and the Low Countries; Battle of France 1940;
  North Africa 1940–43; The Balkans 1941–45; Sicily and Italy 1943–45;
  Northwest Europe 1942–45; Invading the Reich 1945; glossary; **unit
  index**.
- The index of units lists **ground formations only** — armies, corps,
  divisions, brigades with commanders, HQs and subordinate brigades. The
  only air entries are campaign-level (e.g. the Allied Expeditionary Air
  Force in the Northwest Europe chapter, and the 1st Airborne Task Force
  as a ground-combat formation).
- **Not in scope:** numbered USAAF air forces, bomb groups/squadrons, and
  all individual service members. The book cannot name or place any
  individual soldier or airman.

**Consequence for the casefile:** the book is a unit-level *ground* order of
battle. It can corroborate which army/corps/division fought in which European
campaign, but it cannot answer a personnel question, and it contains nothing
about the USAAF bomb-group structure the Hewitt brothers' story runs through.

**Rights:** © 2009 Amber Books. The scan stays out of Git (`google_drive/` is
ignored), is used as a factual lookup reference only, and no page images or
text are reproduced in the repository.

## 2. Maurice Frederick Hewitt in the European theater — still open at person level

What the primary record already proves (session-14, NARA AAD RG 64 enlistment
card): **HEWITT, MAURICE F — ASN 19067302**, Air Corps, enlisted Los Angeles
**4 January 1942**, born 1913, married, civilian occupation *carpenter*, no
MOS on the card.

- The order-of-battle book adds **nothing person-level** (§1) and its ground
  OB does not intersect the Air Corps personnel question.
- The family lead "radio operator on the European deployment" remains
  **neither confirmed nor refuted**. The documented European-theater airman
  of the family remains **brother Sam** (session-15/16): TSgt Melvin Samuel
  Hewitt, ASN 19179305, 301st Bombardment Group (Heavy) — whose group path
  itself runs through the ETO: England, 8th Air Force, Jul–Aug 1942 (combat
  from Sep 1942), then 12th AF in North Africa (Nov 1942), then 15th AF in
  Italy (Nov 1943). Independent corroboration this session: the B-17 serial
  register records B-17G **42-31701**, 32nd BS/301st BG, MIA on the
  **26 June 1944 Vienna** raid with "Radio Operator: Hewitt", 10 POW,
  **MACR 6353**, crashed at Uggarn/Ugarn, Austria — matching Sam's RG 389
  POW card.
- **What would resolve Maurice's theater/unit:** his OMPF (NPRC; 1973-fire
  survivor check needed) and the morning reports of any unit he appears in.
  An order-of-battle book is the wrong instrument for a named private-grade
  airman; it becomes useful only *after* a unit is known, to map that unit's
  campaigns.

## 3. "In the Army against Pancho Villa" — impossible for Maurice; checked the right generation

The Punitive Expedition ran **March 1916 – February 1917** (Pershing, into
Mexico after Villa's Columbus raid). **Maurice was born 27 March 1913**
(session-17 correction) — he was **two to three years old**. No reading of
the family story can put him in that campaign.

The right generation is his father's:

- **Clifford LeRoy Hewitt** (21 Jul 1880, San Francisco – 23 Nov 1966,
  Baldwin Park; FamilySearch KZB1-VVX, corroborated in session-12) was
  **35–36** during the expedition — a married building contractor with a
  large and growing family (children from 1905 on), living in the Bay Area
  and later Los Angeles County.
- Bounded open-web checks this session found **no military service record
  for Clifford** — no California National Guard 1916 Mexican-border
  mobilization hit, no Punitive Expedition roster hit. (The 1916 newspaper
  rosters that do name Hewitts — e.g. Sgt Roy R. Hewitt and Pvt Elmer E.
  Hewitt of the 3rd Oregon Infantry — are an unrelated Oregon line.)
- Clifford's brothers are the same search class: Harry Leslie (1879),
  Archibald Worth (1883) and Fred Lyle Hewett (1892) were all of military
  age in 1916–17; nothing found for any of them in this bounded pass.
- **What exists and is next:** the September 1918 third WWI draft
  registration covered men aged 18–45, so a registration card for Clifford
  (then 38, Los Angeles County) should exist in NARA M1509 — but a draft
  card is registration, not service, and cannot by itself answer the
  Pancho Villa question. The decisive primary sources for the question are
  the California State Archives' National Guard Mexican-border muster rolls
  and any federal service record; both are offline lookups.

**Finding:** the "army against Pancho Villa" story, if it belongs to this
family at all, belongs to the father's generation or earlier, and no sourced
attachment has been found. It is recorded here as a **searched-and-empty**
result, not as a disproof of the family memory.

## 4. Fit against the Vincennes command viewer

Checked explicitly: `apps/vincennes-command-viewer.html` is a Pacific naval
vector-plot tool (Nimitz Graybook fixes for CL-64/CA-44 plus the Besugo
contact). The uploaded order of battle is a European/Mediterranean **ground**
formations reference with no ship positions, no track data and no Pacific
content, so **no data from it enters the viewer's dataset**; recording the
book in this register is the correct integration. If a Western-Allied ground
OB panel is ever wanted, it should be a new viewer fed by a separately
rights-cleared data build, not an addition to the naval plot.

## 5. Sources this session

1. Owner-uploaded Drive scan: Haskew, *Order of Battle: Western Allied
   Forces of WWII* (Amber Books, 2009; ISBN 978-1-906626-54-9) — identity,
   contents and index scope only.
2. FamilySearch public person page, Clifford LeRoy Hewitt (KZB1-VVX) —
   dates, places, occupation, family.
3. NARA M1509 pamphlet (WWI draft registration system description) — for
   the third-registration coverage dates.
4. 301bg.com group history page and the B-17 42-31701 serial register entry
   (MACR 6353) — corroboration of Sam Hewitt's crew position and loss.
5. *The Sunday Oregonian*, 13 Aug 1916, 3rd Oregon Infantry roster — the
   unrelated Hewitts, recorded as a ruled-out match.
