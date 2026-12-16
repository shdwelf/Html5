# Deep Dive: The kr0mecorp `hidden.html` Riddle and +ORC's Recovered `found` Pages

*A provenance walkthrough of two intertwined 1990s reverse-engineering riddles — the **kr0mecorp** "four numbers" riddle (Tripod, 1998, still open) and **+ORC's** heraldic riddle (1996, "solved" 1997 by Hackmore Readrite) — culminating in the **2026-12-14 recovery of Basilisk's four-part `found` series**, long believed lost, from Wayback captures on two Australian mirrors. Written to pair with this repo's **[casefiles.html](./casefiles.html)** recovery console and the **Intelligence Lecture Hall** in the [Cipher Machines & Cryptology suite](./apps/Cipher-Machines-and-Cryptology-Suite-2026-08-02%20(1).html).*

> **Transport copies:** [Base64](./kr0mecorp-deep-dive.md.b64) · [uuencode](./kr0mecorp-deep-dive.md.uue) — byte-exact; decode with `base64 -d` / any uudecode, or the CyberChef kitchen's `From Base64` / `UUDecode` recipes. Search tooling reference: [docs/github-wiki/Search-Engines-Catalog.md](./docs/github-wiki/Search-Engines-Catalog.md).

---

## 0. Scope & honesty note

1. All 1997–2003 quotations below are taken **verbatim from live Wayback Machine captures fetched on 2026-12-14**; capture timestamps and SHA-1 (base32) digests are given so each can be re-pulled and hash-checked. Where the digest differs across mirrors, both are listed.
2. The kr0mecorp `hidden.html` riddle remains **unsolved and unverifiable**: its target host died with the Monolith redirect service in December 1998, so no candidate answer can ever be checked against the original gate.
3. The +ORC heraldic riddle has a **published period solution** (Hackmore Readrite's, as narrated by Basilisk/DN) — but it identifies a *candidate* page, not +ORC's identity. +ORC himself answered mail in late 1997; nothing here settles who he was.
4. Earlier notes in this repo said the `found/found.html` page "is 404 on the live host and was never Wayback-captured." **That is wrong** — corrected in §4. The pages were captured, on the *original* 1998–99 host, starting 3 Dec 1998.

---

## 1. What kr0mecorp was

A 1995–98 hacking crew on Tripod (`members.tripod.com/~retrotech`), mirrored at `kr0mecorp.home.ml.org`, tied to "channel 66" underground radio/TV (its own letters page carries mail from Attacker, the Webfringe admin, and L0rd Binary; the April 1999 closing page thanks AEON Laboratories for "help with channel 66"). Njord of Kr0me Corp wrote the **phAse zero** backdoor (Delphi, Sept 1998, default port 555/TCP), which survived in ISS advisories and Full Disclosure listings decades later. The site closed by April 1999.

`hidden.html` (10 captures, 6 Dec 1998 – 2012; the 6 Dec 1998 capture is hash-verified in this repo, digest `MMOS2TQI5722PUSYVTROIMSZEYIJH5G4`) presents the riddle proper.

## 2. The hidden.html riddle

Preamble: *"Solve the following riddle and you will come up with four numbers forming an IP address."* — with the warning that *"the order of the numbers is also given by the riddle."*

> Follow the path of the one who hath her face covered;
> clothed in white, holding in her left hand, four keys.
>
> One is the red Servant, contrary to the King;
> One is the white Jayre; dying, and recreated;
>
> One is the Camelion; something more sublime
> than the King, the last One; but fugitive.

Footer: **`Kv QW n df`** — unexplained; possibly the riddle's own signature.

**Readings on record.** The heraldic reading maps the figures to helm metals/visors (the same vocabulary as the +ORC riddle, §3). The alchemical reading (this repo's casefiles work, 2026) maps the veiled lady in white to the *albedo*, the King to gold, the red Servant to sulphur "contrary" to the King, the dying-and-recreated figure to the lunar/silver phase, and the Camelion to *mercurius* (the alchemists' chameleon; "fugitive" echoing Maier's *Atalanta Fugiens*). Order-corrected atomic candidates: **47·26·47·80** (silver, iron, silver, mercury), with the King (79) only the measuring figure, never an octet. Doubled silver is the acknowledged weak point. A period "solution" attempt read the figures against the site's own logo letters (K, r, C, O; the red r; the invisible white O; 0-as-O chameleon; "me" last) and lands on the `ml.org` address at the page bottom — which yields a URL, not four octets.

**Verdict: open.** Nobody publicly confirmed an answer; every later capture of `hidden.html` (2004–2012) is a 404; and because the gate host died with Monolith (15 Dec 1998), no answer can be validated even in principle. Lord Shinva's Hacking Encyclopedia Vol. 14 uses `kr0mecorp.home.ml.org` only as a proxy-tutorial example; the open web preserves no solution.

## 3. The sister case: +ORC's 1996 heraldic riddle

Fravia "copied this strainer from another 'gate' to +ORC in february 1996," in his own words, *"it should permit to open the gate below, but I could not crack it (and I tried hard)... good luck."* He also reported a second copy on a Japanese site. The riddle:

> "Gold, with six bars, or with the visor raised (in full face) for royalty"
> "Silver, with five bars, (in full face) for a duke or marquis"
> "Silver, with four bars, with visor raised (in profile) for an earl, viscount or baron"
> "Steel, without bars, and with visor open (in full face) for a knight or a baronet"
> "Steel, with visor closed (in profile) for a squire or a gentleman"
>
> *And now try to correct this link `http://131.92.15.128/+ORC` to reach +ORC (?)*

+ORC warned the hunters: *"If you (when you'll) solve the riddle do not be deceived: you'll find a 'dead' page with another riddle. Like 'Matrioshkas', that's not nice of mine is it?"*

## 4. The recovered `found` pages (new, 2026-12-14)

Basilisk ("DN", David Nicholls, Australia) narrated the cracking of the §3 riddle in a four-part series under `byzantium/found/`. Earlier notes here claimed the series was never captured. **Wrong**: it survives on *two* mirrors, and the **original host is identified** — it was `home.aone.net.au/byzantium` in 1998–99, later `challis.com.au/byzantium` (2000–03 captures). The current `dcnicholls.com/byzantium` host only carries 2024-onward captures of an unrelated ferns site, so period citations to "dcnicholls.com/byzantium" should be read as the aone/challis lineage.

| Part | Page | Dated | Key captures (status 200) | SHA-1 (base32) digest |
|---|---|---|---|---|
| 1 | `found.html` | 28 Feb 1998 | aone 1999-02-03 … 2008; challis 2003-05-17 | `MOCZRPIJW33XTQWJDAW7YAPUSCE3DWB4` (identical both mirrors; variant `IGHX4NNXA5O4RI42NRURXDYHNGJMGIUE` in some 1999–2000 aone captures) |
| 2 | `found1.html` | 30 Nov 1997 | aone 1999-02-03; challis 2003-05-29 | `BEW5TO35DRKBV7IW725HS4O75WUDJYJ7` |
| 3 | `found2.html` | 12 Dec 1997 | **aone 1998-12-03** … 2008 | `V2QNCQQLRENJQKDEY7AEB27BYQLOOFEQ` (1998, 2001+); `LTBVQWEMZ4JMULPD47IJ6X34N4WX6B2C` (1999–2000 — page revised between Dec 1998 and Feb 1999) |
| 4 | `found4.html` | undated | challis 2003-05-29 | `ZBGEGLGWLERAII27WMVEFTUWNMPCS4UZ` |

**No `found3.html` exists** in any capture on either mirror. Contemporaries on the Searchlores messageboard asked the same question ("Well, then, where is found3.html? drat..."). The four parts are `found`, `found1`, `found2`, `found4`.

Live links (as fetched 2026-12-14):

- Part 1: <https://web.archive.org/web/19990203053958/http://www.home.aone.net.au/byzantium/found/found.html>
- Part 2: <https://web.archive.org/web/20030529175505/http://www.challis.com.au/byzantium/found/found1.html>
- Part 3 (1998 capture): <https://web.archive.org/web/19981203024550/http://www.home.aone.net.au/byzantium/found/found2.html>
- Part 4: <https://web.archive.org/web/20030529175349/http://www.challis.com.au/byzantium/found/found4.html>

### 4.1 Part 1 — the announcement (28 Feb 1998)

"It looks like +ORC's fabled lost page has been found. It turned up through some dedicated sleuthing by Hackmore Readrite, and a couple of unexpected accidents. A mixture of skill, inspiration and luck. Very Zen. But the question that's still worrying people is 'is it really the +ORC page?' On balance, I think it is." Hackmore first mailed a zip of the page image "with the interesting bits removed — like the URL. Fortunately there was enough for me to find the real thing. So I'll pass on the favour, with a little clue: **'IPOL-009-008-007'**." The page already names the next stage: "And then, of course, we have the next Riddle — +ORC's 'matrioshka' — the riddle-within-the-riddle."

### 4.2 Part 2 — what was known (30 Nov 1997)

The riddle verbatim (§3), the `131.92.15.128/+ORC` link, Fravia's account of copying the strainer in February 1996, +ORC's Matrioshka warning, and **+daQ's story**: a mathematics professor, "born in USA, schooled in Germany," specialty **topology**, who "replied with a very lengthy accurate description that nearly matched word for word ORC's explanation about PGP" — last contact 12 May, one day before Fravia's last contact with +ORC on 13 May. The strong consensus recorded: +ORC is Dutch and probably spent time in the US.

### 4.3 Part 3 — how it was found, and the URL (12 Dec 1997)

The decisive page. DN reconstructs the hunt from Hackmore's redacted zip: the Gremlin GIF captioned **"IPOL-009-008-007"**, references to "BlakAdder", a stale link to Fravia's dead GeoCities page, and the hosting line "This page hosted by \*\*\*\*\* Get your own Free Home Page", which AltaVista confirmed as GeoCities-only. "So I called up the main Geocities page, and, as it turned out, followed Hackmore's earlier path, and did a search on 'ORC'. Guess what turned up? Yes, the same page that Hackmore had sent the image from. Found it!"

> **And here it is!** `http://www.geocities.com/SiliconValley/Lakes/6310/`

Then the corroboration nobody could have faked — **+ORC answered mail**. Verbatim from the page:

> To Hackmore
> So you are trying to find gates.
> I'm afraid there are not many left.
> The (other) Aussi guy did not have
> much luck either until now.
> I believe I will send him (and you)
> a list of the two remaining ones soon,
> just tell me you give it up.
> on the other hand...
> accidit in puncto quod non speratur in anno
> work well
> +ORC

The Latin — *it happens in an instant what was not expected in a year* — is a documented maxim of Emperor Ferdinand I of Austria (RedHerring's correction of DN's earlier reading is recorded on the page). Part 3's sign-off clue: **"Two dead Tapus in Georgia"**, and the note that the GeoCities IP (209.1.224.11) has no obvious relation to the riddle numbers — given here as `131.95.15.128`, a variant (95 vs 92) of the Part 2/Part 4 text.

### 4.4 Part 4 — Hackmore's full solution (captured 29 May 2003)

The heraldry becomes arithmetic. Quoting Hackmore's 9 November message verbatim:

> "Gold, with six bars, or with the visor raised (in full face)" — Read "full face" as if looking straight at something — you don't know what, if anything, lies behind it. Read "visor raised" as something else showing, perhaps behind the "full face."
> "Silver, with five bars, (in full face)" — Only a full "face here", nothing behind it
> "Silver, with four bars, with visor raised (in profile)" — Read "in profile" as seeing the whole thing from the side, which would include the markings, and visor raised means there's something else, so we add to what we already have.
>
> 131 — The main server, not much you could do with this
> 92 — look at it sideways, you see 92, plus the emblem (4 bars) = 96
> 15 — look at it straight on, (= 1), cant see what's behind it (= 5) because it's "full face".
> 128 — look at it straight on, (= 1), visor raised, something else is showing, (= 2), which equals 12, divisible by 6, which equals 2, which is the number of other changes you've made. We loose the "8" character.
>
> So we end up with **131.96.1.12**... the EXACT IP address of Tapu's web-page, which links to Geocities, so we must assume our elusive web-site is located here, even though the link doesn't get us where we're going. From here, it's just a simple search for "orc", which brings up 145 web-sites, all dealing with warcraft games, except one. `http://www.geocities.com/SiliconValley/Lakes/6310`

DN's corroborating detail: the two "Tapu" mirrors at Georgia State (`http://www.gsu.edu/webfs01/eng/engjcp/public_html/ref.html` and `http://www.gsu.edu/~engjcp/ref.html`) were fossil April-1997 mirrors that got **password-protected under the traffic** the saga drove to them. And the near-smoking-gun: **+ORC mentioned "two remaining gates" in his reply *before* Hackmore had told anyone about the two Tapu sites** — "Not a proof, not quite a smoking gun, but very very curious."

DN is honest about the weak points: he played the same number game and reached "only a children's clinic in Munich"; the solution is "not clear cut… Following ORC's maxim of feeling the solution to problems, Hackmore did just that."

## 5. The candidate page: LoLander (GeoCities SiliconValley/Lakes/6310)

The page Hackmore reached is itself archived — earliest capture **18 Feb 1999** (digest `WBEZYVXTYEAS4IDIGA4GYWML65VQ3SKX`): <https://web.archive.org/web/19990218194652/http://www.geocities.com/SiliconValley/Lakes/6310/>

What it was: *"LoLander's Home Page — Like the infamous [BlakAdder], he is still to be identified!"* A beginner cracking page: +ORC's lessons 1 through C.3 (`howto1.htm` … `howtoc3.htm`, including "Lesson 9.3 … __+HCU 1__" and "Lesson C.3, Cracking as an art: Instant access revealed"), Ed!son's tutorial (`edison.zip`, lost — 410 by 2011), Art of Assembly, SoftICE/W32Dasm pointers via filez.com, contact `lolander@geocities.com`, and the Gremlin GIF captioned **IPOL-009-008-007**. Assets that survive: `alan.jpg` (100 214 bytes, captured 1 Nov 2002), `gate.jpg` (43 411 bytes, captured 10 Nov 2003). The page was stale in period exactly as DN described: it linked Fravia's GeoCities page that died in March of that year.

Discrepancy on record: the secondary "+ORC (The Old Red Cracker)" page ([archive.ph/s6FFO](https://archive.ph/s6FFO), snapshotted 2013) says the LoLander copy "used to be available at `http://www.geocities.com/SiliconValley/Horizon/6682/`". All four primary `found` pages name **Lakes/6310**; Horizon/6682 was a copy. The same secondary page preserves the period consensus that "+Hackmore Readwrite" was the only person ever to claim solving the gate riddle, that a second alleged gate existed at `geocities.com/TimesSquare/Stadium/9490` (Nosferatu, later discounted), and Fravia's own verdict: "+ORC is dead. Died in Egypt. RIP." — community lore, not established fact.

## 6. The eclipse footer — numbers checked, still unreconciled

The 24 Aug 1998 ROT-1 footer (previous session's finding) named the next **penumbral lunar eclipse** and "six o'clock, gmt". The ephemeris is now verified against NASA GSFC/EclipseWise (Saros 147):

| Contact | UTC (UT1) |
|---|---|
| Penumbral begins (P1) | 1998-09-06 09:16:15 |
| Greatest eclipse | 1998-09-06 11:10:08 |
| Penumbral ends (P4) | 1998-09-06 13:04:06 |

Duration 3 h 47 m 51 s; penumbral magnitude 0.81217; umbral magnitude −0.15437. "Six o'clock" matches **no contact**: not in UTC, and not in the author's Australian local time (P1 = 17:16 AWST / 19:16 AEST; greatest = 19:10 AWST / 21:10 AEST). Options left open: the author meant a *local* six o'clock somewhere else; the time refers to the gate's opening rather than the eclipse; or the footer text was itself a decoy layer. Unresolved.

## 7. Search-endpoint postmortem (which engines actually find this)

Correcting the premise that "1 of the 49 shown run their own crawler": the catalog lists **14 own-index engines** (Brave, Mojeek, Marginalia, Stract, Right Dao, Yep, Wiby, Google, Bing, Yandex, Baidu, Seznam, Naver, Gigablast(dead)) plus own-index verticals (grep.app, Sourcegraph, OpenAlex, Semantic Scholar). But raw index ownership was not the deciding factor for this 1998 small-web target:

- **Decisive:** the **Wayback CDX API** (full enumeration of `home.aone.net.au/byzantium/found/*`, `challis.com.au/byzantium/found/*`, `geocities.com/SiliconValley/Lakes/6310/*` — including digests for hash verification) and **archive.ph** (the 2013 `s6FFO` snapshot of the +ORC page that surfaced the `home.aone.net.au/byzantium/found/found.html` link and the Horizon/6682 mirror claim).
- **Useful live web:** the Searchlores-board mirror at `ebmb.de` — contemporaries discussing `found2.html`/`found3.html`/`found4.html`, the `challis.com.au` pointer, and the "+ORC details zip".
- **Useless:** Google/Bing-style exact-phrase work on the live web (the targets 404); consistent with the catalog note that for dead small-web pages only the archive corpora and small-web engines matter — and in the event, CDX did all the work.

Period-consistent footnote: DN says he "ran all the distinctive words and phrases through 13 search engines on 3 continents. Not a sausage." — in 1997, GeoCities internal pages were barely indexed ("very few of the Geocities sites are indexed by the 'bots"); the find came from **GeoCities' own internal search**. Plus ça change: the right corpus beats the biggest index.

## 8. Encodings

Transport copies of this document regenerate as follows (byte-exact round-trip verified with `base64 -d` and a strict uudecode):

- `kr0mecorp-deep-dive.md.b64` — `base64` (76-column)
- `kr0mecorp-deep-dive.md.uue` — classic uuencode, mode 644, filename `kr0mecorp-deep-dive.md`

Verify: `base64 -d kr0mecorp-deep-dive.md.b64 | cmp - kr0mecorp-deep-dive.md` and `uudecode -o - kr0mecorp-deep-dive.md.uue | cmp - kr0mecorp-deep-dive.md`.

## 9. Remaining work

1. **`nederlander.jpg`** — the "little clue" image on `found.html` (the Dutch angle: "Nederlander" = Dutchman). **Located 2026-12-14**: 7 good captures on aone (2002-11-05 … 2005-06-24, all status 200, identical digest `5KSZ2QIHZZ7KZNFQ5DIJDNJEMQD7YEYN`, ~3.7 KB JPEG): <https://web.archive.org/web/20021105144542im_/http://www.home.aone.net.au/byzantium/found/nederlander.jpg>. Not yet mirrored into this repo (binary fetch blocked in the current sandbox); the challis copy remains 301/404-only.
2. **The 1998-12-03 vs 1999-02-03 `found2.html` revision** — two digests (`V2QN…`, `LTBV…`). **Checked 2026-12-14**: the article text is identical; the 3-byte difference is page furniture (counter/date bytes), not an editorial change. No action needed.
3. **The "two remaining gates"** +ORC promised to list. No such list has surfaced; the Searchlores-board mirror (ebmb.de) is the best place to keep digging, plus Fravia-archive mirrors.
4. **`found3.html`** — treat as never-published unless a capture turns up elsewhere (challis/aone CDX exhausted; try the OoCities GeoCities scrape of any DN mirror and Common Crawl's oldest indexes).
5. **`edison.zip` and `INDEX.htm` (BlakAdder page) on the LoLander site** — 410 by 2011; try the GeoCities torrent/scrape corpus (OoCities, geocities.ws, the Archive Team GeoCities grab).
6. **Eclipse footer** — the "six o'clock" mismatch in §6; check the Aug 1998 capture text again for a local-time reading.
7. **kr0mecorp `hidden.html`** — structural tests only (does 47.26.47.80 fit any 1998 allocation Njord/Kr0me could plausibly have used?); the answer remains unverifiable by construction.

## Sources

- Wayback Machine captures fetched 2026-12-14: `found.html` (aone 1999-02-03; challis 2003-05-17), `found1.html` (challis 2003-05-29), `found2.html` (aone 1998-12-03 and 30 later captures), `found4.html` (challis 2003-05-29), LoLander page (geocities 1999-02-18), plus CDX enumerations for all five URL families.
- "+ORC (The Old Red Cracker)", archive.ph snapshot `s6FFO` (page dated 2013-09-17).
- Ebenezer's Messageboard (Searchlores board mirror), thread `961673223` — <http://www.ebmb.de/http/mbs/board.php?num=962791357&thread=961673223>.
- Penumbral lunar eclipse 1998-09-06: NASA GSFC Lunar Eclipses 1991–2000 (eclipse.gsfc.nasa.gov/LEdecade/LEdecade1991.html) and EclipseWise LE1998Sep06Nprime (contact times used above).
- This repo: `casefiles.html` (hash-gated kr0me recovery console), Cipher Machines & Cryptology suite → Intelligence Lecture Hall (kr0mecorp record), `docs/github-wiki/Search-Engines-Catalog.md`.
