# Source-check bibliography

> **Citation policy.** This is the normalized bibliography for the repository's source-check notes. It preserves the source hierarchy already stated in those notes: primary records, first-party pages, reporting, community reconstructions, and discovery-only material are **not** treated as interchangeable evidence.

## Scope and use

This index covers the following source-check documents:

- [`docs/source-check-2026-09-28.md`](source-check-2026-09-28.md)
- [`docs/source-check-2026-09-29.md`](source-check-2026-09-29.md)
- [`docs/source-check-2026-09-29-vincennes.md`](source-check-2026-09-29-vincennes.md)
- [`docs/los-alamos-source-check-2026-09-30.md`](los-alamos-source-check-2026-09-30.md)
- [`docs/for-dummies-source-check.md`](for-dummies-source-check.md)
- [`docs/spectre-press-source-check.md`](spectre-press-source-check.md)
- [`research/jim-sanborn-source-check.md`](../research/jim-sanborn-source-check.md)
- [`public/apps/sanborn-restaurant-4dwm/research-source-check.md`](../public/apps/sanborn-restaurant-4dwm/research-source-check.md)
- [`docs/convention-venues.md`](convention-venues.md)
- [`docs/cyberchef-matrix-deep-dive.md`](cyberchef-matrix-deep-dive.md)
- [`docs/dss-casefiles-riddle-warrick.md`](dss-casefiles-riddle-warrick.md)
- [`docs/lecture-hall-research-2026-09-20.md`](lecture-hall-research-2026-09-20.md)
- [`docs/lecture-hall-research-2026-09-27.md`](lecture-hall-research-2026-09-27.md)
- [`docs/los-alamos-domain-deep-dive-2026-09-30.md`](los-alamos-domain-deep-dive-2026-09-30.md)

Entries use a compact Chicago-style web-reference form: author or responsible
organization; title; publisher or collection where useful; publication date where
the source supplies one; stable locator; and an access date. `n.d.` means that a
publication date was not displayed in the source record. The two Sanborn notes have
substantially identical source lists, so their shared references appear once here.

The bibliography has two safeguards:

1. Every distinct literal `http://` or `https://` source URL in the fourteen notes is
   represented below at least once. The current corpus contains **118 unique literal
   URLs**.
2. Sources that a note names only as a database, a source family, or an unlocatable
   record are retained in [Incomplete or family-level references](#incomplete-or-family-level-references)
   rather than silently supplied with a guessed citation.

Run `node tools/check-source-check-bibliography.mjs` after editing a source-check
note or this bibliography. It fails if a literal URL is not represented here or if
the declared source-check corpus changes.

**Citation audit date:** 3 October 2026. This is an index of sources used by the
repository; it is not a fresh fact-check and does not upgrade the authority or
publication status of any item.

## Cryptography curriculum and archive provenance

- **[CR-01]** Los Alamos National Laboratory. “Information Science and Technology Discoveries.” n.d. https://www.lanl.gov/engage/discoveries/information-science-and-technology-discoveries (accessed 3 October 2026).
- **[CR-02]** Cornell Chronicle. “Online Physics Archive Moving from Los Alamos to Cornell.” 17 July 2001. https://news.cornell.edu/stories/2001/07/online-physics-archive-moving-los-alamos-cornell (accessed 3 October 2026).
- **[CR-03]** arXiv. “Cryptography and Security (cs.CR).” Category archive. n.d. https://arxiv.org/archive/cs.CR (accessed 3 October 2026).
- **[CR-04]** Debris-Alazard, Thomas. “Code-based Cryptography: Lecture Notes.” *arXiv*, 2304.03541, 7 April 2023. https://arxiv.org/abs/2304.03541 (accessed 3 October 2026).
- **[CR-05]** De Feo, Luca. “Mathematics of Isogeny Based Cryptography.” *arXiv*, 1711.04062, 11 November 2017. https://arxiv.org/abs/1711.04062 (accessed 3 October 2026).
- **[CR-06]** Weger, Violetta, Niklas Gassner, and Joachim Rosenthal. “A Survey on Code-Based Cryptography.” *arXiv*, 2201.07119, version 5, 17 July 2024. https://arxiv.org/abs/2201.07119 (accessed 3 October 2026).
- **[CR-07]** Lyubashevsky, Vadim. “Basic Lattice Cryptography: The Concepts Behind Kyber (ML-KEM) and Dilithium (ML-DSA).” *IACR Cryptology ePrint Archive*, Paper 2024/1287, 2024. https://eprint.iacr.org/2024/1287 (accessed 3 October 2026).
- **[CR-08]** Menezes, Alfred. “A Gentle Introduction to Lattice-Based Cryptography.” *IACR Cryptology ePrint Archive*, Paper 2026/1098, 2026. https://eprint.iacr.org/2026/1098 (accessed 3 October 2026).
- **[CR-09]** International Association for Cryptologic Research. “IACR Cryptology Schools.” n.d. https://www.iacr.org/schools/ (accessed 3 October 2026).
- **[CR-10]** International Association for Cryptologic Research. “CRYPTO 2025 Program.” 2025. https://crypto.iacr.org/2025/program.php (accessed 3 October 2026).
- **[CR-11]** Tal Rabin. “Readings, W4261 Introduction to Cryptography.” Columbia University, 2019. https://www.cs.columbia.edu/~tal/4261/F19/readings.html (accessed 3 October 2026).
- **[CR-12]** Ball, Marshall. “Introduction to Cryptography, Fall 2025, CSCI-GA 3210.” New York University, 2025. https://cs.nyu.edu/~mmb586/courses/Fall25-GradCrypto/index.html (accessed 3 October 2026).
- **[CR-13]** Goyal, Vipul. “15-356/15-856: Introduction to Cryptography.” Carnegie Mellon University, n.d. https://www.cs.cmu.edu/~goyal/15356/ (accessed 3 October 2026).
- **[CR-14]** Boneh, Dan, and Victor Shoup. *A Graduate Course in Applied Cryptography*, version 0.6. January 2023. https://toc.cryptobook.us/ (accessed 3 October 2026).
- **[CR-15]** Menezes, Alfred J., Paul C. van Oorschot, and Scott A. Vanstone. *Handbook of Applied Cryptography*. CRC Press, 1996; author-hosted edition. https://cacr.uwaterloo.ca/hac/ (accessed 3 October 2026).
- **[CR-16]** International Association for Cryptologic Research. “Book Reviews.” n.d. https://iacr.org/books/ (accessed 3 October 2026).

## Kryptos / K4 recovery and reconstruction

- **[K4-01]** Scientific American. “A Solution to the CIA’s Kryptos Code Is Found After 35 Years.” 2025. https://www.scientificamerican.com/article/a-solution-to-the-cias-kryptos-code-is-found-after-35-years/ (accessed 3 October 2026).
- **[K4-02]** *Wired*. “Crypto Guys Bought the Answer to the CIA’s Mysterious Kryptos Sculpture.” 2025. https://www.wired.com/story/crypto-guys-bought-the-answer-to-the-cias-mysterious-kryptos-sculpture/ (accessed 3 October 2026).
- **[K4-03]** Cipher Museum. “Kryptos.” n.d. https://ciphermuseum.com/ciphers/kryptos.html (accessed 3 October 2026).
- **[K4-04]** Verawren. “The Answer That Isn’t a Solution.” *Substack*, 2025. https://verawren.substack.com/p/the-answer-that-isnt-a-solution (accessed 3 October 2026).
- **[K4-05]** RR Auction. “Jim Sanborn’s Complete Kryptos Archive Sells for $962,500 at Auction.” 2025. https://content.rrauction.com/jim-sanborns-complete-kryptos-archive-sells-for-962500-at-auction/ (accessed 3 October 2026).
- **[K4-06]** Washington Post. “Kryptos Auction Sale Sanborn CIA.” 21 November 2025. https://www.washingtonpost.com/entertainment/2025/11/21/kryptos-auction-sale-sanborn-cia/ (accessed 3 October 2026).
- **[K4-07]** Paradigm. “Kryptos.” 12 June 2026. https://www.paradigm.xyz/writing/kryptos (accessed 3 October 2026).
- **[K4-08]** Economic Times. “A Famous 10-Foot CIA Sculpture Just Changed Hands, and the Crypto Firm That Bought Its Last Secret Says It Hasn’t Peeked.” 2026. https://economictimes.indiatimes.com/news/international/us/a-famous-10-foot-cia-sculpture-just-changed-hands-and-the-crypto-firm-that-bought-its-last-secret-says-it-hasnt-peeked-because-the-mystery-of-kryptos-is-still-the-point/articleshow/131702353.cms (accessed 3 October 2026).
- **[K4-09]** solvekryptos.com. “Kryptos.” n.d. https://solvekryptos.com/ (accessed 3 October 2026). **Community reconstruction; not artist authentication.**
- **[K4-10]** solvekryptos.com. “About Kryptos.” n.d. https://solvekryptos.com/about (accessed 3 October 2026). **Community reconstruction; not artist authentication.**
- **[K4-11]** solvekryptos.com. “Resources.” n.d. https://solvekryptos.com/resources (accessed 3 October 2026). **Community reconstruction; not artist authentication.**
- **[K4-12]** Boxentriq. “Kryptos Cipher Solutions.” n.d. https://www.boxentriq.com/guides/kryptos-cipher-solutions (accessed 3 October 2026). **Secondary/community guide.**
- **[K4-13]** *Wired*. “Mission Impossible: The Code Even the CIA Can’t Crack.” April 2009. https://www.wired.com/2009/04/ff-kryptos/ (accessed 3 October 2026).
- **[K4-14]** Popular Mechanics. “CIA Kryptos Puzzle.” 2020. https://www.popularmechanics.com/technology/security/a30750852/cia-kryptos-puzzle/ (accessed 3 October 2026).
- **[K4-15]** Puzzling Stack Exchange. “Unsolved Mysteries: Kryptos.” n.d. https://puzzling.stackexchange.com/questions/25931/unsolved-mysteries-kryptos (accessed 3 October 2026). **Community discussion; not an authenticated text.**
- **[K4-16]** Grandi, Giangiacomo. “The International Q-Code.” n.d. https://www.giangrandi.org/electronics/radio/qcode.shtml (accessed 3 October 2026).
- **[K4-17]** In Morse Code. “Q Codes.” n.d. https://inmorsecode.com/learn/q-codes/ (accessed 3 October 2026).
- **[K4-18]** Radio Hobbyist. “Ham Radio Q Codes.” n.d. https://radio-hobbyist.com/ham-radio-q-codes/ (accessed 3 October 2026).
- **[K4-19]** Grokipedia. “Kryptos.” n.d. https://grokipedia.com/page/Kryptos (accessed 3 October 2026). **Tertiary reference; used only as corroborative context in the source check.**

## USS *Vincennes*, naval history, terrain, and DjVu

- **[VN-01]** United States Department of Defense. *Formal Investigation into the Circumstances Surrounding the Downing of Iran Air Flight 655 on 3 July 1988: Internal Report*. 1988. Wikisource transcription. https://en.wikisource.org/wiki/Formal_Investigation_into_the_Circumstances_Surrounding_the_Downing_of_Iran_Air_Flight_655_on_3_July_1988/Internal_Report (accessed 3 October 2026).
- **[VN-02]** United States Department of Defense. *Formal Investigation into the Circumstances Surrounding the Downing of Iran Air Flight 655 on 3 July 1988*. 1988. PDF mirror hosted by *Time*. https://time.com/wp-content/uploads/2014/03/dodvincennes.pdf (accessed 3 October 2026).
- **[VN-03]** Yale Journal of International Law. “Volume 16, Number 2” (PDF reproducing ICAO Figure 1 used by the reconstruction). 1991. https://openyls.law.yale.edu/server/api/core/bitstreams/6def3043-a413-4592-a489-255762a9fbf8/content (accessed 3 October 2026). **Secondary reproduction of a primary figure.**
- **[VN-04]** Islamic Republic of Iran. *Memorial: Case Concerning the Aerial Incident of 3 July 1988 (Islamic Republic of Iran v. United States of America).* International Court of Justice, 1990. https://www.icj-cij.org/public/files/case-related/79/6629.pdf (accessed 3 October 2026).
- **[VN-05]** Evans, David, Lieutenant Colonel, U.S. Marine Corps (Retired). “Vincennes: A Case Study.” *Proceedings* 119, no. 8 (August 1993). https://www.usni.org/magazines/proceedings/1993/august/vincennes-case-study (accessed 3 October 2026).
- **[VN-06]** Naval Postgraduate School. *NPS-AS-93-008* (PDF record used for the track-number account). 1993. https://apps.dtic.mil/sti/tr/pdf/ADA259045.pdf (accessed 3 October 2026). **Direct retrieval was unavailable during the original source check; retain the record locator.**
- **[VN-07]** Naval History and Heritage Command. *The Battles of Savo Island, 9 August 1942, and the Eastern Solomons, 23–25 August 1942*. *Combat Narratives*. 2017 reprint of the Office of Naval Intelligence narrative. https://www.history.navy.mil/content/dam/nhhc/browse-by-topic/War%20and%20Conflict/WWII-Pacific-Battles/Savo%20Web.pdf (accessed 3 October 2026).
- **[VN-08]** Naval History and Heritage Command. “H-Gram 038-2.” n.d. https://www.history.navy.mil/about-us/leadership/director/directors-corner/h-gram-038/h-038-2.html (accessed 3 October 2026).
- **[VN-09]** Nimitz, Chester W., and James M. Steele. *Nimitz “Graybook”: Command Summary of Fleet Admiral Chester W. Nimitz*. U.S. Naval War College Archives, digital record MSC334_01_17_01, 1941–1945. https://www.usnwcarchives.org/repositories/2/digital_objects/22 (accessed 3 October 2026).
- **[VN-10]** United States Navy. *Battle Experience: Battle of Leyte Gulf*. HyperWar transcription, n.d. https://www.ibiblio.org/hyperwar/USN/rep/Leyte/BatExp/Leyte-BE-78.1.html (accessed 3 October 2026).
- **[VN-11]** U.S. Geological Survey. “Where Can I Get Global Elevation Data?” n.d. https://www.usgs.gov/faqs/where-can-i-get-global-elevation-data (accessed 3 October 2026).
- **[VN-12]** LizardTech / Celartem. *DjVu Reference*, version 3, November 2005. Unofficial HTML transcription. https://www.sndjvu.org/spec.html (accessed 3 October 2026).
- **[VN-13]** Wikipedia contributors. “DjVu.” *Wikipedia, The Free Encyclopedia*. n.d. https://en.wikipedia.org/wiki/DjVu (accessed 3 October 2026). **Orientation only; not the format authority.**
- **[VN-14]** Wikipedia contributors. “Iran Air Flight 655.” *Wikipedia, The Free Encyclopedia*. n.d. https://en.wikipedia.org/wiki/Iran_Air_Flight_655 (accessed 3 October 2026). **Orientation only; not the primary incident record.**

## Los Alamos / Project Y badge collection

- **[PY-01]** Los Alamos National Laboratory. “Historic Badges.” n.d. https://www.lanl.gov/about/history-innovation/badges (accessed 3 October 2026). **Current first-party public doorway.**
- **[PY-02]** Los Alamos National Laboratory. “Historic Badges.” Earlier path retained in Commons metadata. n.d. https://about.lanl.gov/history-innovation/badges/ (accessed 3 October 2026). **Historical locator, not preferred canonical URL.**
- **[PY-03]** Ali, Alee Rizwan. *Project Y Badge Photo Collection [Slides]*. Technical report LA-UR-22-20541, Los Alamos National Laboratory, 24 January 2022. https://www.osti.gov/biblio/1841894; https://doi.org/10.2172/1841894 (accessed 3 October 2026).
- **[PY-04]** Piccolo, Angiola Teresina. *LANL Today Story Project Y Badge Photos*. Technical report LA-UR-23-21584, Los Alamos National Laboratory, 15 February 2023. https://www.osti.gov/biblio/1957895; https://doi.org/10.2172/1957895 (accessed 3 October 2026).
- **[PY-05]** Wikimedia Commons contributors. “Los Alamos badge file pages and media delivery records.” n.d. https://commons.wikimedia.org/; https://upload.wikimedia.org/ (accessed 3 October 2026). **Per-file catalog and delivery layer; review each file page’s metadata and rights notice.**
- **[PY-06]** Los Alamos National Laboratory. “Wartime Staff.” Historic path cited by older badge records. n.d. https://www.lanl.gov/history/wartime/staff.shtml (accessed 3 October 2026). **Now a not-found page; retained only as a provenance trail.**
- **[PY-07]** Los Alamos National Laboratory. “Before and After: Newly Restored Badge Photos from the Lab’s Original Workforce.” *The Vault*, August 2021. https://www.lanl.gov/media/publications/the-vault/0821-before-and-after (accessed 3 October 2026).
- **[PY-08]** Piccolo, Angie. “Guarding Science.” *The Vault*, Los Alamos National Laboratory, 29 August 2022. https://www.lanl.gov/media/publications/the-vault/0822-guarding-science (accessed 3 October 2026).
- **[PY-09]** Lewis, Nicholas. “The Metropolis Collection.” *The Vault*, Los Alamos National Laboratory, 29 August 2022. https://www.lanl.gov/media/publications/the-vault/0822-metropolis (accessed 3 October 2026).
- **[PY-10]** Wellerstein, Alex. “The Faces of Project Y.” *Restricted Data*, 31 August 2012. https://blog.nuclearsecrecy.com/2012/08/31/the-faces-of-project-y/ (accessed 3 October 2026). **Secondary contextual source; names were extracted from filenames.**
- **[PY-11]** Bulletin Staff. “The Faces That Made the Bomb.” *Bulletin of the Atomic Scientists*, 19 June 2013. https://thebulletin.org/multimedia/the-faces-that-made-the-bomb/ (accessed 3 October 2026). **Curated contextual montage, not a roster or rights record.**
- **[PY-12]** Linn, Mott. “LANL Badge Restorations.” *Manhattan Project National Historical Park*, National Park Service, 9 February 2021. https://www.nps.gov/mapr/learn/news/lanl-badge-restorations.htm (accessed 3 October 2026). **Archived government corroboration.**
- **[PY-13]** Los Alamos National Laboratory PhotoShelter. Badge-image asset service cited by Commons file records. n.d. https://lanl.photoshelter.com/ (accessed 3 October 2026). **Source trail only; do not make it a runtime dependency.**
- **[PY-14]** Atomic Heritage Foundation / National Museum of Nuclear Science & History. “Human Computers at Los Alamos” and named profile/oral-history pages. n.d. https://ahf.nuclearmuseum.org/ (accessed 3 October 2026). **Biographical lead, not image-rights authority.**
- **[PY-15]** PICRYL and GetArchive. Badge-image mirror/search records. n.d. https://picryl.com/; https://getarchive.net/ (accessed 3 October 2026). **Discovery-only mirrors; verify against LANL, OSTI, or Commons.**

## *For Dummies*, CES, and RSA references

- **[FD-01]** GlowScripts. “Almost 1,000 ‘For Dummies’ eBooks.” *GitHub Gist* 1177334, 2011. https://gist.github.com/GlowScripts/1177334/f2da40d3932d126bc524f191a9f8e4d66deaac34 (accessed 3 October 2026).
- **[FD-02]** Dummies Custom Solutions. “Custom For Dummies: Your Smart Content Marketing Solution.” n.d. https://www.dummies.com/custom-solutions-archive/ (accessed 3 October 2026).
- **[FD-03]** Cisco. *Phishing For Dummies, Cisco Special Edition*. 2023. https://www.cisco.com/c/dam/en/us/products/security/phishing-dummies-ebook.pdf (accessed 3 October 2026).
- **[FD-04]** Qorvo. “New Qorvo eBook Series Explains the Internet of Things (IoT).” 5 December 2016. https://www.qorvo.com/newsroom/news/2016/new-qorvo-ebook-series-explains-the-internet-of-things-iot (accessed 3 October 2026).
- **[FD-05]** Qorvo. “Internet of Things For Dummies.” Download page. n.d. https://www.qorvo.com/design-hub/ebooks/internet-of-things-for-dummies (accessed 3 October 2026).
- **[FD-06]** EDN. “New Qorvo E-Book Series Explains the Internet of Things (IoT).” 2016. https://www.edn.com/new-qorvo-e-book-series-explains-the-internet-of-things-iot/ (accessed 3 October 2026).
- **[FD-07]** RSA Conference. “Cryptography For Dummies.” n.d. https://www.rsaconference.com/library/blog/cryptography-for-dummies (accessed 3 October 2026).
- **[FD-08]** RSA Conference. “Hacking For Dummies, 5th Edition.” n.d. https://www.rsaconference.com/blogs/hacking-for-dummies-5th-edition (accessed 3 October 2026).
- **[FD-09]** Open Library. Catalog search results for custom and special-edition *For Dummies* titles. n.d. https://openlibrary.org/ (accessed 3 October 2026). **Catalog evidence only; retain ISBN and edition when citing an individual booklet.**
- **[FD-10]** Library of Congress. Library catalog / JSON API. n.d. https://www.loc.gov/ (accessed 3 October 2026). **The source check records an inconclusive search, not a negative bibliographic finding.**
- **[FD-11]** OCLC. WorldCat search interface. n.d. https://search.worldcat.org/ (accessed 3 October 2026). **The source check records a consent/API barrier, not absence of records.**
- **[FD-12]** Internet Archive. Advanced Search and text collection. n.d. https://archive.org/advancedsearch.php (accessed 3 October 2026).

## Spectre Press and kimsoft.com

- **[SP-01]** Spectre Press. “Home.” 3 June 2002 capture. *Internet Archive Wayback Machine*. https://web.archive.org/web/20020603180041/http://www.spectrepress.com/ (accessed 3 October 2026).
- **[SP-02]** Spectre Press. “Games.” 7 June 2002 capture. *Internet Archive Wayback Machine*. https://web.archive.org/web/20020607074738/http://www.spectrepress.com/games.htm (accessed 3 October 2026).
- **[SP-03]** Spectre Press. “Tools.” 7 June 2002 capture. *Internet Archive Wayback Machine*. https://web.archive.org/web/20020607074905/http://www.spectrepress.com/tools.htm (accessed 3 October 2026).
- **[SP-04]** Spectre Press. “The Official Home Of.” 17 September 2026 capture. *Internet Archive Wayback Machine*. https://web.archive.org/web/20260917035715/https://www.spectrepress.com/ (accessed 3 October 2026).
- **[SP-05]** Spectre Press. Original domain root. http://www.spectrepress.com/ (accessed 3 October 2026). **Historic original locator; use the dated captures above for evidentiary content.**
- **[SP-06]** RPGGeek. “Spectre Press.” Publisher record 21702. n.d. https://rpggeek.com/rpgpublisher/21702/spectre-press (accessed 3 October 2026). **Secondary catalog entry.**
- **[SP-07]** Korea WebWeekly / Korean Nationalists Association. “Korea WebWeekly.” 7 December 1998 capture. *Internet Archive Wayback Machine*. https://web.archive.org/web/19981207023156/http://kimsoft.com/korea.htm (accessed 3 October 2026).
- **[SP-08]** Korea WebWeekly / Korean Nationalists Association. “Korea WebWeekly.” 24 February 1999 capture. *Internet Archive Wayback Machine*. https://web.archive.org/web/19990224142042/http://www.kimsoft.com/korea.htm (accessed 3 October 2026).
- **[SP-09]** Precis Intermedia. “Welcome to Precis Intermedia.” n.d. https://www.pigames.net/store/default.php (accessed 3 October 2026). **Current domain-chain context, not a replacement for the archived Spectre pages.**

## Jim Sanborn, installation practice, and the Zola context

- **[JS-01]** Sanborn, Jim. “Main / Installations.” Official artist site. n.d. https://jimsanborn.net/main.html (accessed 3 October 2026). **Primary catalog for work titles and artist-published information.**
- **[JS-02]** Smithsonian Archives of American Art. “Oral History Interview with Jim Sanborn, 2009.” 2009. https://www.aaa.si.edu/collections/interviews/oral-history-interview-jim-sanborn-15700 (accessed 3 October 2026). **First-person process evidence.**
- **[JS-03]** Atomic Heritage Foundation / National Museum of Nuclear Science & History. “Jim Sanborn’s Interview.” Oral-history transcript. n.d. https://ahf.nuclearmuseum.org/voices/oral-histories/jim-sanborns-interview/ (accessed 3 October 2026). **First-person evidence for *Atomic Time*.**
- **[JS-04]** Lafayette College Art Galleries. “Jim Sanborn: Looted.” 12 February 2020. https://galleries.lafayette.edu/2020/02/12/jim-sanborn-looted/ (accessed 3 October 2026). **Institutional exhibition research.**
- **[JS-05]** Democrat and Chronicle. “Jim Sanborn Rochester NY Lights Memorial Art Gallery.” 8 February 2017. https://www.democratandchronicle.com/story/news/2017/02/08/jim-sanborn-rochester-ny-lights-memorial-art-gallery/97553284/ (accessed 3 October 2026).
- **[JS-06]** The Washington Times. “Zola Embraces Its Bond with New Spy Museum.” 26 September 2002. https://www.washingtontimes.com/news/2002/sep/26/20020926-090917-2487r/ (accessed 3 October 2026). **Contemporaneous restaurant-context reporting.**
- **[JS-07]** The Hill. “Zola: A Twist of Intrigue.” 3 February 2016. https://thehill.com/capital-living/cover-stories/163895-zola-a-twist-of-intrigue/ (accessed 3 October 2026). **Later restaurant-context reporting.**
- **[JS-08]** Dunin, Elonka. “Selected Works: Jim Sanborn.” n.d. https://www.elonka.com/kryptos/sanborn/old/list.html (accessed 3 October 2026). **Secondary fan-maintained lead; not a construction drawing.**
- **[JS-09]** MIT List Visual Arts Center. “Paleos, 1994.” n.d. https://listart.mit.edu/art-artists/paleos-1994 (accessed 3 October 2026).
- **[JS-10]** Atomic Heritage Foundation / National Museum of Nuclear Science & History. “Critical Assembly Exhibition Opens.” n.d. https://ahf.nuclearmuseum.org/critical-assembly-exhibition-opens/ (accessed 3 October 2026).
- **[JS-11]** Randolph-Macon College. “Kryptographer.” 2026. https://www.rmc.edu/news/kryptographer/ (accessed 3 October 2026). **Later institutional corroboration, not fabrication documentation.**

## Convention venues and event chronology

- **[CV-01]** Black Hat. “Black Hat Conference.” *Wikipedia, The Free Encyclopedia*. n.d. https://en.wikipedia.org/wiki/Black_Hat_(conference) (accessed 3 October 2026). **Orientation only; event dates are corroborated with organizer or reporting sources below.**
- **[CV-02]** Review-Journal. “Expanded Mandalay Bay Convention Center Ready to Welcome Even More Crowds.” n.d. https://www.reviewjournal.com/business/tourism/expanded-mandalay-bay-convention-center-ready-to-welcome-even-more-crowds/ (accessed 3 October 2026).
- **[CV-03]** Pro Global Events. “Mandalay Bay Convention Center.” n.d. https://www.proglobalevents.com/blog/mandalay-bay-convention-center/ (accessed 3 October 2026). **Venue-industry secondary source.**
- **[CV-04]** No Cover Vegas. “Black Hat 2026 Guide.” 2026. https://nocovervegas.com/guides/blackhat-2026 (accessed 3 October 2026). **Event-discovery source.**
- **[CV-05]** Splunk. “Black Hat and DEF CON Conference.” n.d. https://www.splunk.com/en_us/blog/learn/blackhat-defcon-conference.html (accessed 3 October 2026). **Vendor explainer.**
- **[CV-06]** No Cover Vegas. “Black Hat USA.” n.d. https://nocovervegas.com/conventions/black-hat-usa (accessed 3 October 2026). **Event-discovery source.**
- **[CV-07]** DEF CON. “DEF CON Archives.” n.d. https://defcon.org/html/links/dc-archives.html (accessed 3 October 2026). **Organizer archive.**
- **[CV-08]** News 3 Las Vegas. “Hacker Conference DEF CON Moves from Caesars to Las Vegas Convention Center.” n.d. https://news3lv.com/news/local/hacker-conference-def-con-moves-from-caesars-to-las-vegas-convention-center-lvcc-southern-nevada (accessed 3 October 2026).
- **[CV-09]** Wikiwand. “AVN Adult Entertainment Expo.” n.d. https://www.wikiwand.com/en/articles/AVN_Adult_Entertainment_Expo (accessed 3 October 2026). **Tertiary orientation source.**
- **[CV-10]** *Las Vegas Sun*. “Why Vegas Porn Convention Decided to Meet a Week After CES.” 17 January 2012. https://lasvegassun.com/news/2012/jan/17/why-vegas-porn-convention-decided-meet-week-after-/ (accessed 3 October 2026).
- **[CV-11]** *Fast Company*. “CES and AEE: The Weird Tech Trade Show / Porn Overlap.” 2022. https://www.fastcompany.com/90732919/ces-aee-weird-tech-trade-show-porn (accessed 3 October 2026).
- **[CV-12]** Grokipedia. “Venetian Expo.” n.d. https://grokipedia.com/page/Venetian_Expo (accessed 3 October 2026). **Tertiary orientation source.**
- **[CV-13]** Wikipedia contributors. “W Las Vegas.” *Wikipedia, The Free Encyclopedia*. n.d. https://en.wikipedia.org/wiki/W_Las_Vegas (accessed 3 October 2026). **Orientation only.**
- **[CV-14]** The Meeting Magazines. “Ducasse Debuts Rivea and Skyfall Lounge at Delano Las Vegas.” n.d. https://www.themeetingmagazines.com/news/ducasse-debuts-rivea-skyfall-lounge-delano-las-vegas/ (accessed 3 October 2026).
- **[CV-15]** Vital Vegas. “Skyfall Lounge Closes for Renovation at W Las Vegas.” 2026. https://www.casino.org/vitalvegas/skyfall-lounge-closes-for-renovation-at-w-las-vegas/ (accessed 3 October 2026). **Contemporary local reporting.**
- **[CV-16]** Las Vegas Convention and Visitors Authority. *Las Vegas Convention Center Expansion: West Hall Fact Sheet*. 2021. https://www.multivu.com/players/English/8909751-lvcva-las-vegas-convention-center-expansion-informa-market-world-of-concrete/docs/WestHallFactSheet_1623197150059-907052717.pdf (accessed 3 October 2026).
- **[CV-17]** Review-Journal. “Best Convention Center in the World Reopens after Massive Renovation.” n.d. https://www.reviewjournal.com/business/conventions/best-convention-center-in-the-world-reopens-after-massive-renovation-3604125/ (accessed 3 October 2026).
- **[CV-18]** PR Newswire. “$1 Billion Las Vegas Convention Center Expansion Debuts with First Major Convention Post-Pandemic.” 2021. https://www.prnewswire.com/news-releases/1-billion-las-vegas-convention-center-expansion-debuts-with-first-major-convention-post-pandemic-301308548.html (accessed 3 October 2026).
- **[CV-19]** American Society of Civil Engineers. “New Hall Opens at Las Vegas Convention Center.” *Civil Engineering Source*, January 2021. https://www.asce.org/publications-and-news/civil-engineering-source/civil-engineering-magazine/article/2021/01/new-hall-opens-at-las-vegas-convention-center (accessed 3 October 2026).
- **[CV-20]** Wikipedia contributors. “Venetian Expo.” *Wikipedia, The Free Encyclopedia*. n.d. https://en.wikipedia.org/wiki/Venetian_Expo (accessed 3 October 2026). **Orientation only.**
- **[CV-21]** Review-Journal. “Signs Beginning to Change as Sands Adopts the Venetian Expo Name.” n.d. https://www.reviewjournal.com/business/conventions/signs-beginning-to-change-as-sands-adopts-the-venetian-expo-name-2431639/ (accessed 3 October 2026).
- **[CV-22]** Review-Journal. “Sands Expo Changing Name to the Venetian Expo on Sept. 2.” n.d. https://www.reviewjournal.com/business/tourism/sands-expo-changing-name-to-the-venetian-expo-on-sept-2-2400580/ (accessed 3 October 2026).
- **[CV-23]** SparkOC. “Anaheim Convention Center.” n.d. https://sparkoc.com/venue/anaheim-convention-center/ (accessed 3 October 2026). **Venue-industry secondary source.**
- **[CV-24]** Anaheim Convention Center. *ACC Specification Guide 2025*. 2025. https://assets.simpleviewinc.com/simpleview/image/upload/v1/clients/anaheimca/ACC_Spec_Guide_2025_v8_final_reduced_77890cd3-63c3-48e9-886d-703bc25dfb33.pdf (accessed 3 October 2026).
- **[CV-25]** PR Newswire. “Anaheim Convention Center Officially Opens ACC North Building.” 2017. https://www.prnewswire.com/news-releases/anaheim-convention-center-officially-opens-acc-north-building-300526058.html (accessed 3 October 2026).
- **[CV-26]** Visit Anaheim. “ACC North Officially Opens.” 2017. https://www.visitanaheim.org/articles/post/acc-north-officially-opens/ (accessed 3 October 2026).
- **[CV-27]** Yahoo Finance. “MD&M West Returns with Focus ….” 2025. https://finance.yahoo.com/news/md-m-west-returns-focus-200000600.html (accessed 3 October 2026). **Syndicated event announcement.**
- **[CV-28]** MD+DI. “Informa Markets Engineering Advanced Manufacturing Events Unify to MD&M Brand.” 2024. https://www.mddionline.com/manufacturing/informa-markets-engineering-advanced-manufacturing-events-unify-to-md-m-brand (accessed 3 October 2026).
- **[CV-29]** MD&M East. “MD&M East.” n.d. https://www.mdmeast.com/ (accessed 3 October 2026). **Organizer event page.**
- **[CV-30]** MD+DI. “MD&M East.” n.d. https://www.mddionline.com/events/md-m-east (accessed 3 October 2026).
- **[CV-31]** Convention Calendar. “MD&M East, Jacob Javits Center.” n.d. https://conventioncalendar.com/us/ny/new-york-city/jacob-javits-center/mdm-east-399792 (accessed 3 October 2026). **Calendar secondary source.**
- **[CV-32]** Cvent. “Renaissance Las Vegas Hotel.” Venue profile. n.d. https://www.cvent.com/venues/las-vegas/hotel/renaissance-las-vegas-hotel/venue-de267c7f-28aa-454f-8b00-c57040b11c07 (accessed 3 October 2026).
- **[CV-33]** HotelPlanner. “Renaissance Las Vegas.” Hotel profile. n.d. https://www.hotelplanner.com/Hotels/283886/Reservations-Renaissance-Las-Vegas-Las-Vegas-3400-Paradise-Rd-89169 (accessed 3 October 2026). **Booking-directory secondary source.**
- **[CV-34]** Dunin, Elonka. “Jim Sanborn.” n.d. https://www.elonka.com/kryptos/sanborn.html (accessed 3 October 2026). **Secondary fan-maintained lead.**
- **[CV-35]** Wikipedia contributors. “Lingua (Sculpture).” *Wikipedia, The Free Encyclopedia*. n.d. https://en.wikipedia.org/wiki/Lingua_(sculpture) (accessed 3 October 2026). **Orientation only.**
- **[CV-36]** Grokipedia. “AVN Adult Entertainment Expo.” n.d. https://grokipedia.com/page/AVN_Adult_Entertainment_Expo (accessed 3 October 2026). **Tertiary orientation source.**

## CyberChef matrix-cipher sources

- **[CM-01]** Wikipedia contributors. “Hill Cipher.” *Wikipedia, The Free Encyclopedia*. n.d. https://en.wikipedia.org/wiki/Hill_cipher (accessed 3 October 2026). **Used for its documented teaching vector; not a substitute for a primary historical source.**
- **[CM-02]** Wikipedia contributors. “Two-Square Cipher.” *Wikipedia, The Free Encyclopedia*. n.d. https://en.wikipedia.org/wiki/Two-square_cipher (accessed 3 October 2026). **Used for the vertical-convention vector.**
- **[CM-03]** American Cryptogram Association. *Two-Square Cipher*. Cipher-information sheet. n.d. https://www.cryptogram.org/downloads/aca.info/ciphers/TwoSquare.pdf (accessed 3 October 2026).
- **[CM-04]** dCode. “Two-Square Cipher.” n.d. https://www.dcode.fr/two-square-cipher (accessed 3 October 2026). **Second-convention corroboration.**
- **[CM-05]** Wikipedia contributors. “Transposition Cipher.” *Wikipedia, The Free Encyclopedia*. n.d. https://en.wikipedia.org/wiki/Transposition_cipher (accessed 3 October 2026). **Used for the irregular-columnar vector.**
- **[CM-06]** Wikipedia contributors. “Transposition Cipher: Myszkowski Transposition.” *Wikipedia, The Free Encyclopedia*. n.d. https://en.wikipedia.org/wiki/Transposition_cipher#Myszkowski_transposition (accessed 3 October 2026).
- **[CM-07]** American Cryptogram Association. *Myszkowski Cipher*. Cipher-information sheet. n.d. https://www.cryptogram.org/downloads/aca.info/ciphers/Myszkowski.pdf (accessed 3 October 2026).
- **[CM-08]** American Cryptogram Association. *Grille Cipher*. Cipher-information sheet. n.d. https://www.cryptogram.org/downloads/aca.info/ciphers/Grille.pdf (accessed 3 October 2026).
- **[CM-09]** The Black Chamber. “Grille Transposition.” 18 November 2020. https://theblackchamber552383191.wordpress.com/2020/11/18/grille-transposition/ (accessed 3 October 2026). **Independent walkthrough.**
- **[CM-10]** American Cryptogram Association. *Phillips Cipher*. Cipher-information sheet. n.d. https://www.cryptogram.org/downloads/aca.info/ciphers/Phillips.pdf (accessed 3 October 2026).
- **[CM-11]** CryptoCrack. “Phillips.” n.d. https://sites.google.com/site/cryptocrackprogram/user-guide/cipher-types/substitution/phillips (accessed 3 October 2026).
- **[CM-12]** Central Washington University. *Kryptos Challenge: Phillips Cipher*. Classroom worksheet. n.d. https://www.cwu.edu/academics/math/_documents/kryptos-challenges/cwu-kryptos-challenge-phillips-cipher.pdf (accessed 3 October 2026).

## Intelligence Lecture Hall / Cicada 3301 sources

- **[LH-01]** Cicada 3301. “Message from 3301/Cicada.” *Pastebin*, 4 April 2017. https://pastebin.com/yEiTHhvF (accessed 3 October 2026). **Primary transcription retained by the source check.**
- **[LH-02]** Uncovering Cicada Wiki. “PGP Signed Message April 2017.” n.d. https://uncovering-cicada.fandom.com/wiki/PGP_Signed_Message_April_2017 (accessed 3 October 2026). **Community transcription and discovery record, not a replacement for LH-01.**
- **[LH-03]** Callas, Jon, et al. *OpenPGP Message Format*. RFC 4880. Internet Engineering Task Force, November 2007. https://www.rfc-editor.org/rfc/rfc4880.html (accessed 3 October 2026).
- **[LH-04]** aadishgoel. “Welcome.txt.” *Cicada-3301* repository, GitHub. n.d. https://github.com/aadishgoel/Cicada-3301/blob/master/Welcome.txt (accessed 3 October 2026). **Archive copy; preserve a byte digest when relying on it.**
- **[LH-05]** scream314. “2014.md.” *cicada3301* repository, GitHub. n.d. https://github.com/scream314/cicada3301/blob/master/2014.md (accessed 3 October 2026). **Community archive.**
- **[LH-06]** scream314. “liber_primus.md.” *cicada3301* repository, GitHub. n.d. https://github.com/scream314/cicada3301/blob/master/liber_primus.md (accessed 3 October 2026). **Community transcription.**
- **[LH-07]** Uncovering Cicada Wiki. “What Happened Part 1 (2014).” n.d. https://uncovering-cicada.fandom.com/wiki/What_Happened_Part_1_(2014) (accessed 3 October 2026). **Community archive.**
- **[LH-08]** Uncovering Cicada Wiki. “The Leaked Email.” n.d. https://uncovering-cicada.fandom.com/wiki/The_Leaked_Email (accessed 3 October 2026). **Disputed community record; not independent proof of authorship or organizational identity.**

## Incomplete or family-level references

The following were deliberately retained because the source-check corpus names
them, but it does not preserve enough bibliographic metadata for a conventional
item-level citation. These are **not** invitations to fill gaps with assumptions.
They are a remediation queue for a future pass.

| Key | Source label as used in the check | Citation status / handling |
| --- | --- | --- |
| [FL-01] | Google Drive folder embedded in LA-UR-23-21584 | No stable folder identifier was retained in the source-check notes. Cite [PY-04] and the specific folder URL only when recovered from the report. |
| [FL-02] | `cdn.lanl.gov` image assets | Delivery URLs, not bibliographic records. Cite the containing LANL page or Commons file page instead. |
| [FL-03] | Legacy `ProjectYBadges/...` GIF URLs | Individual historic asset paths were described but not enumerated. Cite [PY-06] plus the Commons file page for a particular image. |
| [FL-04] | Aerodrome data for Bandar Abbas runway 21L | Provider, edition, and retrieval URL are not recorded in the Vincennes source check. Do not promote the coordinate to a fully cited external datum without those fields. |
| [FL-05] | Island gazetteer data; UNESCO tentative-list documentation; 2015 Allen survey reporting | The check supplies source classes but no item-level locators. Preserve the values as the model’s cited-control-point inputs and add provider/record IDs before external republication. |
| [FL-06] | DjVuLibre `DjVuText.cpp` | The source check identifies the implementation as the only zone-tree description but gives no pinned commit or file URL. Pin a revision before representing the parser as implementation-conformant. |
| [FL-07] | Internet Archive derivative pipeline | A process/source family, not a single bibliographic work. Cite the relevant item’s `_djvu.xml` derivative when a real document is used. |
| [FL-08] | Open Library and Library of Congress query result sets | Search interfaces were used to verify catalog presence/absence; the check does not preserve a query URL or result snapshot. Cite a specific catalog record for a specific edition. |
| [FL-09] | Precís Intermedia / `pigames.net` domain-chain pages | The source check describes the current relationship but does not preserve a fixed dated capture for every observed page. Cite [SP-09] only for current context and archive a snapshot for time-sensitive claims. |
| [FL-10] | `HS98` | Explicitly unresolved in the source check; no bibliographic reference is claimed. |

## Source-note map

Use this map when adding an in-text citation to a particular research thread.
It records topic coverage without implying that every entry in a section supports
every claim in that note.

| Source-check note | Primary bibliography ranges |
| --- | --- |
| `docs/source-check-2026-09-28.md` | CR-01–CR-16 |
| `docs/source-check-2026-09-29.md` | K4-01–K4-19 |
| `docs/source-check-2026-09-29-vincennes.md` | VN-01–VN-14; FL-04–FL-07 |
| `docs/los-alamos-source-check-2026-09-30.md` | PY-01–PY-15; FL-01–FL-03 |
| `docs/for-dummies-source-check.md` | FD-01–FD-12; FL-08 |
| `docs/spectre-press-source-check.md` | SP-01–SP-09; FL-09–FL-10 |
| `research/jim-sanborn-source-check.md` | JS-01–JS-11 |
| `public/apps/sanborn-restaurant-4dwm/research-source-check.md` | JS-01–JS-11 |
| `docs/convention-venues.md` | CV-01–CV-36 |
| `docs/cyberchef-matrix-deep-dive.md` | CM-01–CM-12 |
| `docs/dss-casefiles-riddle-warrick.md` | No literal web locator is retained in this note; see its digest-pinned local evidence and the incomplete-record policy. |
| `docs/lecture-hall-research-2026-09-20.md` | No literal web locator is retained in this note; its follow-up links are indexed at LH-01–LH-08. |
| `docs/lecture-hall-research-2026-09-27.md` | LH-01–LH-08 |
| `docs/los-alamos-domain-deep-dive-2026-09-30.md` | PY-01–PY-15; FL-01–FL-03 |


## GodEye / News Globe follow-up — 17 November 2026

This **separate supplemental corpus** indexes
[`GODSEYE-NEWS-SOURCE-REVIEW.md`](../GODSEYE-NEWS-SOURCE-REVIEW.md).
It does not change the original fourteen-note / 118-URL corpus or retroactively
re-date its 3 October audit. The original
[GodEye source review](../GODSEYE-SOURCE-REVIEW.md) and
[News Globe manual](../NEWS-GLOBE.md) retain their own provenance/limitations.
The supplement contains **19 unique literal URLs**. Research-tool retrieval,
GitHub blob identity, documented API syntax and actual app transport are kept
separate; **no successful genuine feed connection is established here**.

- **[GN-01]** Kelso, T. S. “CelesTrak Usage Policy.” Updated 16 November 2026. https://celestrak.org/usage-policy.php (accessed 17 November 2026; both returned chunks). Compression/CSV, two-hour GP cadence, stop/report non-200 responses; at least 15-minute hold for server failures.
- **[GN-02]** Kelso, T. S. “A New Way to Obtain GP Data (aka TLEs).” 27 May 2020; page displays update 23 June 2026. https://celestrak.org/NORAD/documentation/gp-data-formats.php (accessed 17 November 2026; query/format sections in chunks 0–1). CSV/OMM, uppercase query keys, SGP4 defaults and catalog-ID limits, not browser connectivity evidence.
- **[GN-03]** CelesTrak. “Stations GP CSV query.” n.d. https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=CSV (URL checked against GN-02, **not newly fetched as an app-feed success**). The same documented query uses `GROUP=gps-ops` or `GROUP=weather`; existing cache/cooldowns remain authoritative.
- **[GN-04]** adsb.lol. “API documentation.” n.d. https://api.adsb.lol/docs (accessed 17 November 2026; complete returned document). `/v2/mil`, 250-nautical-mile regional queries, keyless quota, Retry-After and ODbL. It says fixed 24-hour bucket, not midnight UTC; the earlier public-page conflict remains resolved conservatively by the rolling budget.
- **[GN-05]** U.S. Geological Survey. “GeoJSON Summary Format.” n.d. https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php (accessed 17 November 2026; complete returned document). Longitude/latitude/depth, feed generation versus event time, minute updates.
- **[GN-06]** U.S. Geological Survey. “Past Day: All Earthquakes.” n.d. https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson (URL listed by GN-05, **not a new runtime-success claim**).
- **[GN-07]** AIS Stream. “Developer documentation.” n.d. https://aisstream.io/documentation (accessed 17 November 2026; returned chunk 0, including shutdown/authentication/operation sections). Shutdown and disabled-new-key notice, server-only secret, no direct browser connection. The old source receipt is retained as a historical reading; this lifecycle notice is an additive finding, not a retroactive proof of earlier access.
- **[GN-08]** Plenary app contributors. “Awesome RSS Feeds,” repository. n.d. https://github.com/plenaryapp/awesome-rss-feeds (GitHub commit/tree metadata inspected 17 November 2026).
- **[GN-09]** Plenary app contributors. `News.opml`, commit `9ab2482cae9031a5a39635c887fcfc8ece7e130a` (GitHub reports 5 October 2026). https://github.com/plenaryapp/awesome-rss-feeds/blob/9ab2482cae9031a5a39635c887fcfc8ece7e130a/recommended/with_category/News.opml (entire **3,171-byte** blob read through GitHub API). SHA-256 `0ba596c7c664c151235e8b2a1446d905b95419d504489fbde9338ed93b20c63d`. A directory entry is discovery, not publisher authentication.
- **[GN-10]** Plenary app contributors. Raw transport URL for GN-09. https://raw.githubusercontent.com/plenaryapp/awesome-rss-feeds/9ab2482cae9031a5a39635c887fcfc8ece7e130a/recommended/with_category/News.opml (client target, not separately proved accessible through the sandbox app).
- **[GN-11]** rss2json. “API Documentation.” n.d. https://rss2json.com/docs (accessed 17 November 2026; complete returned document). API URL, `rss_url`, errors, plan/website/IP limits and Retry-After; its sample publication time has no timezone.
- **[GN-12]** rss2json. “Plans and pricing.” n.d. https://rss2json.com/plans (accessed 17 November 2026; complete returned document). Displayed Free: 20 feeds, 10,000 successful requests/day, source-cache update every six hours. This is not a service guarantee or a subscription purchase.
- **[GN-13]** rss2json. API endpoint. https://api.rss2json.com/v1/api.json (configured with escaped `rss_url`, as documented in GN-11; **no successful app request asserted**).
- **[GN-14]** OpenStreetMap Foundation. “Nominatim Usage Policy.” n.d. https://operations.osmfoundation.org/policies/nominatim/ (accessed 17 November 2026; complete returned document). Identification, application-wide limits, caching and restrictions on periodic/bulk queries. Used to remove automatic fallback, not to claim permission for it.
- **[GN-15]** BBC News. “World RSS.” n.d. https://feeds.bbci.co.uk/news/world/rss.xml (research retrieval returned RSS content; **not** an app/CORS/rss2json test). Returned article/feed dates differ from the session reference date and are not republished as historical news evidence.
- **[GN-16]** The Guardian. “World news RSS.” n.d. https://www.theguardian.com/world/rss (present in the fully read pinned GN-09 directory; current publisher transport not verified here).
- **[GN-17]** Al Jazeera. “All news RSS.” n.d. https://www.aljazeera.com/xml/rss/all.xml (retained fallback source URL; **not independently retrieved in this follow-up**, so no health/authenticity upgrade).
- **[GN-18]** Vasturiano / three-globe contributors. `earth-blue-marble.jpg`, commit `a85ad71600c701bd70843a2272621626a6bec31f` (GitHub reports 18 October 2026). https://github.com/vasturiano/three-globe/blob/a85ad71600c701bd70843a2272621626a6bec31f/example/img/earth-blue-marble.jpg (entire **1,461,877-byte** JPEG retrieved through GitHub git-blob API). SHA-256 `228deba2e4b600146bdcb6cfa359b8ead6aacc2b1c13550a29cd82824cfa1c01`. Identity does not itself establish rights or genuine live imagery.
- **[GN-19]** three-globe contributors. Raw optional-imagery transport URL for GN-18. https://raw.githubusercontent.com/vasturiano/three-globe/a85ad71600c701bd70843a2272621626a6bec31f/example/img/earth-blue-marble.jpg (client target, not a new successful browser/CORS request).


## Metasearch / Archive.org / readiness follow-up — 17 November 2026

This **second supplemental corpus** indexes
[`docs/metasearch-archive-readiness-review.md`](metasearch-archive-readiness-review.md),
with public machine-readable identities in
`docs/research/metasearch-readiness/review.json` and
`tools/mobile-backlog/readiness-sources.json`. It does not change the fourteen
original notes / 118 URLs or the separate 19-URL GodEye/News supplement.
The entries below distinguish failed/noisy discovery, first-party listings,
contributed metadata, pinned blob identity and unperformed runtime operations.
The session reference/access date is **17 November 2026**; later dynamic-page
and reported remote-commit dates are recorded as returned, not a calendar or
historical-as-of assertion.

**Supplement URL count: 49 unique literal URLs.**

- **[MR-01]** Dogpile. “Galaxy A03s SM-A037U1 kernel-source search.” n.d. https://www.dogpile.com/search?q=Galaxy%20A03s%20SM-A037U1%20kernel%20source (Discovery attempt; returned “Search results are temporarily unavailable.” No source result or compatibility finding.)
- **[MR-02]** searx.space contributors. “SearXNG public-instance directory.” n.d. https://searx.space/ (Only chunk 0 of 19 read; returned listing reported 77 online instances. Directory measurements are not a privacy, availability or relevance guarantee.)
- **[MR-03]** BareSearch. “A037U1 search.” n.d. https://baresearch.org/search?q=A037U1 (Complete returned no-results page. Earlier exact-model bootloader query was also empty; not evidence that support cannot exist.)
- **[MR-04]** LibreSearch. “SM-A037U1 bootloader search.” n.d. https://libresearch.space/search?q=%22SM-A037U1%22+bootloader (Chunk 0 of 5 only; snippets contained opaque malformed go/v1 outbound wrappers and mixed dates. Wrappers not followed, snippets not accepted as source verification.)
- **[MR-05]** LibreSearch. “Buscador OSINT search.” n.d. https://libresearch.space/search?q=%22Buscador%22+OSINT (Complete returned no-results page; not a negative finding about VM availability.)
- **[MR-06]** Utilibre. “Requested SearXNG information path.” n.d. https://utilibre.org/SearXNG/ (Retrieval failed; retained as requested locator, not silently declared permanently dead.)
- **[MR-07]** Utilibre. “English tools catalog.” n.d. https://utilibre.org/en/ (Root redirected here; chunk 0 of 2 read. Tools catalog, not itself the search endpoint.)
- **[MR-08]** Utilibre SearXNG instance. “A037U1 search.” n.d. https://search.utilibre.org/search?q=A037U1 (Complete returned page contained unrelated Microsoft Teams results. Exact-device relevance was not established; earlier quoted-model query was also off-topic.)
- **[MR-09]** SearXNG contributors. “Search API (rendered documentation).” n.d. https://docs.searxng.org/dev/search_api.html (Complete returned document; title displayed a later 2026.12.1 build. Pinned GitHub documentation below supplies reproducible text instead of adopting that date as the session calendar.)
- **[MR-10]** Samsung Electronics. “Open Source Release Center: SM-A037U1 search.” n.d. https://opensource.samsung.com/uploadSearch?searchValue=SM-A037U1 (Complete returned two-row model/version/description table. Lists an Android 13 source archive with A037U1UESBDYI1 explicitly in its filename; archive bytes, licenses and instructions not acquired.)
- **[MR-11]** Samsung Electronics. “Galaxy A03s SM-A037U1 XAA update history.” n.d. https://doc.samsungmobile.com/SM-A037U1/XAA/doc.html (Current retrieval chunk 0 of 5 only. Top entry A037U1UESBDYI1, release 2025-10-06, patch 2025-07-01; not a current device probe, OTA guarantee or stock image pin.)
- **[MR-12]** Internet Archive. “Exact SM-A037U1 advanced search.” n.d. https://archive.org/advancedsearch.php?q=%22SM-A037U1%22&output=json&rows=10&page=1 (Complete returned search metadata; numFound 1. Discovery of a contributed stock-firmware item, not authentication of its bytes.)
- **[MR-13]** fwatlas.com (contributor); Internet Archive (host). “Samsung SM-A037U1 firmware A037U1UESBDYI1: item metadata.” n.d. https://archive.org/metadata/fwatlas-samsung-sm-a037u1-a037u1uesbdyi1 (Complete returned JSON. ZIP listed as 4,337,675,874 bytes, six internal files reported, MD5/SHA-1 supplied. No firmware downloaded, ZIP inventory independently read, Samsung signature or restoration verified.)
- **[MR-14]** Internet Archive. “Title search for edgeLinux, antsle or Buscador software.” n.d. https://archive.org/advancedsearch.php?q=%28title%3A%28edgeLinux%29+OR+title%3A%28antsle%29+OR+title%3A%28Buscador%29%29+AND+mediatype%3Asoftware&output=json&rows=20&page=1 (Complete response: three unrelated titles (one old file-search utility and two C64 items), not suitable VM/ISO candidates. Scoped query only, not proof of archive-wide absence.)
- **[MR-15]** Internet Archive. “Buscador AND OSINT search: projected metadata.” n.d. https://archive.org/advancedsearch.php?q=%22Buscador%22+AND+%22OSINT%22&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=mediatype&fl%5B%5D=date&output=json&rows=10&page=1 (Complete projected response: seven results, five GitHub mirrors/lists and two videos. None identifies an authenticated Buscador VM. The initial unprojected response was only chunk 0 of 30; it was not represented as fully read.)
- **[MR-16]** Internet Archive community contributor. “Damn Small Linux 2024: item metadata.” n.d. https://archive.org/metadata/dsl-2024 (Both returned chunks read; 39 outer files. RC7 LZ4 size/MD5/SHA-1 agree with the existing publisher-acquired pin. Metadata refresh only, no new ISO acquisition, VM install or disk boot.)
- **[MR-17]** shdwelf. “Html5 repository.” n.d. https://github.com/shdwelf/Html5 (GitHub repository API confirms public/default main. Selected local-HEAD blobs and current remote main metadata are separately identified below; not an entire repository security audit.)
- **[MR-18]** shdwelf/Html5 contributors. “Observed remote main commit.” n.d. https://github.com/shdwelf/Html5/commit/be3bb8b62cfa83687e6e5d797be85ef5de32d11d (Commit metadata only. GitHub reports 2026-12-03T10:59:34Z, later than the 17 November session reference date; this is recorded as returned, not a historical-as-of claim or a new merge.)
- **[MR-19]** SearXNG contributors. “docs/dev/search_api.rst at b99cf7496eeb837e4c60a17eacaa60fe946fc4e4.” n.d. https://github.com/searxng/searxng/blob/b99cf7496eeb837e4c60a17eacaa60fe946fc4e4/docs/dev/search_api.rst (complete returned documentation text; 2,687 bytes; SHA-256 cf7cd0cf55cb06e2e2d4f33e022884c6046abb9c6de247ff02d204c1a5d034c9. The limiter .rst is an automodule stub, not the limiter implementation.)
- **[MR-20]** SearXNG contributors. “docs/admin/settings/settings_search.rst at b99cf7496eeb837e4c60a17eacaa60fe946fc4e4.” n.d. https://github.com/searxng/searxng/blob/b99cf7496eeb837e4c60a17eacaa60fe946fc4e4/docs/admin/settings/settings_search.rst (complete returned documentation text; 2,895 bytes; SHA-256 f846392bc66ef29069297e3c23ac925a31ded79635f89097641486c95013906c. The limiter .rst is an automodule stub, not the limiter implementation.)
- **[MR-21]** SearXNG contributors. “docs/admin/searx.limiter.rst at b99cf7496eeb837e4c60a17eacaa60fe946fc4e4.” n.d. https://github.com/searxng/searxng/blob/b99cf7496eeb837e4c60a17eacaa60fe946fc4e4/docs/admin/searx.limiter.rst (complete returned documentation text; 170 bytes; SHA-256 d08ef1c11a23bcd73f576c05aacd6343e7ba62a8b0a9265b54305c6c5738ed2b. The limiter .rst is an automodule stub, not the limiter implementation.)
- **[MR-22]** shdwelf/Html5 contributors. “GODSEYE.md at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/GODSEYE.md (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 12,799 bytes; SHA-256 841e8cae33eaa7ddc84ff0bff4d5b8631b9d26c69570b11925b1141dcf572051. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-23]** shdwelf/Html5 contributors. “GODSEYE-SOURCE-REVIEW.md at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/GODSEYE-SOURCE-REVIEW.md (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 15,107 bytes; SHA-256 b6e6820afbe56fdd99d503047b8e3a499ccba10a57a3ee9bca2be0b2b6bad208. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-24]** shdwelf/Html5 contributors. “js/godseye-feeds.js at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/js/godseye-feeds.js (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 18,577 bytes; SHA-256 6b261f5dd29e050800f46cbf41db3733c87b9f5fef065db85a57f92f2419ca74. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-25]** shdwelf/Html5 contributors. “apps/news-globe.html at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/apps/news-globe.html (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 134,634 bytes; SHA-256 5d6c86073e31f3ae34cd277bbfb4d28716f57dbdc28af555084b1d542a635671. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-26]** shdwelf/Html5 contributors. “scripts/build-html5-offline-launcher-assets.mjs at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/scripts/build-html5-offline-launcher-assets.mjs (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 18,049 bytes; SHA-256 4a3952317ce802951a99a1f7153da28fc9ee9a40a4f8a2921f2b0a2ceb4cbe63. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-27]** shdwelf/Html5 contributors. “tools/mobile-backlog/a03s-sources.json at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/tools/mobile-backlog/a03s-sources.json (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 3,182 bytes; SHA-256 6367ca3231dc580540ff073630affa85607145497381aee7ad8486c37230f161. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-28]** shdwelf/Html5 contributors. “tools/mobile-backlog/octoplus-971.json at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/tools/mobile-backlog/octoplus-971.json (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 6,061 bytes; SHA-256 03a9080b2d473e00d0cc0ec003ddb127f0a189aa19d4bcd165d94c9df4051dba. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-29]** shdwelf/Html5 contributors. “tools/mobile-backlog/preflight.py at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/tools/mobile-backlog/preflight.py (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 11,017 bytes; SHA-256 f0415a11f865f06f2c33547ee54438aca2475e054e789b34d038fdb72e052ac4. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-30]** shdwelf/Html5 contributors. “tools/vm-backlog/dsl-rc7.json at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/tools/vm-backlog/dsl-rc7.json (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 871 bytes; SHA-256 d3ec569677af454778e045b866dc6d214f73a4319f3843c1e48a202283c5a1e5. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-31]** shdwelf/Html5 contributors. “docs/source-check-bibliography.md at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/docs/source-check-bibliography.md (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 40,166 bytes; SHA-256 e97e16dc9b44032e08104e43140d98b0a006b5c04a5a124949aeb63b8527f487. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-32]** shdwelf/Html5 contributors. “tools/check-source-check-bibliography.mjs at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/tools/check-source-check-bibliography.mjs (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 3,336 bytes; SHA-256 921dd5b31ba3133f9ee67cf91f9dc135eddaea382f80f9ddb230b36fc9e88018. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-33]** sounddrill31/android_device_samsung_a03s. “AndroidProducts.mk at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/AndroidProducts.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 145 bytes; SHA-256 20fca05f2cb53886a181dfe27c33556c8c4ed1fa3642f553bb58878ed8742f85. Not executed or accepted for SM-A037U1.)
- **[MR-34]** sounddrill31/android_device_samsung_a03s. “BoardConfig.mk at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/BoardConfig.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 6,178 bytes; SHA-256 fd381e43473f42a05dd93e24fcd553ba4a45a852d6f6c0bc1a0a3589ac47160b. Not executed or accepted for SM-A037U1.)
- **[MR-35]** sounddrill31/android_device_samsung_a03s. “README.md at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/README.md (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 1,602 bytes; SHA-256 b0364b1f1bd0ec882692babc80a94b8da6ddfac42a43e3168ec804e39b58cb37. Not executed or accepted for SM-A037U1.)
- **[MR-36]** sounddrill31/android_device_samsung_a03s. “aosp.dependencies at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/aosp.dependencies (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 2 bytes; SHA-256 4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945. Not executed or accepted for SM-A037U1.)
- **[MR-37]** sounddrill31/android_device_samsung_a03s. “aosp_a03s.mk at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/aosp_a03s.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 1,422 bytes; SHA-256 51f2716bd56110efd7383b8496d3d12d6f87b7c4b43a57f52e3681dce8c8270e. Not executed or accepted for SM-A037U1.)
- **[MR-38]** sounddrill31/android_device_samsung_a03s. “configs/vintf/manifest.xml at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/configs/vintf/manifest.xml (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 3,078 bytes; SHA-256 a53f76bd117656eccaa033a0ebca80b0020945b48b3eb1d162e0548c894dd1f9. Not executed or accepted for SM-A037U1.)
- **[MR-39]** sounddrill31/android_device_samsung_a03s. “device.mk at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/device.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 3,257 bytes; SHA-256 f641f5098cbec0bcd9dae404d255595459c365be2df80ea33b517c38fb36d13c. Not executed or accepted for SM-A037U1.)
- **[MR-40]** sounddrill31/android_device_samsung_a03s. “lineage.dependencies at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/lineage.dependencies (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 2 bytes; SHA-256 4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945. Not executed or accepted for SM-A037U1.)
- **[MR-41]** twrpdtgen/android_device_samsung_a03s. “AndroidProducts.mk at 3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70.” n.d. https://github.com/twrpdtgen/android_device_samsung_a03s/blob/3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70/AndroidProducts.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 304 bytes; SHA-256 6179848daa0cd7fa278aa0bf464cc727d5468568f828b4d211ef74d4a61d2ce9. Not executed or accepted for SM-A037U1.)
- **[MR-42]** twrpdtgen/android_device_samsung_a03s. “BoardConfig.mk at 3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70.” n.d. https://github.com/twrpdtgen/android_device_samsung_a03s/blob/3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70/BoardConfig.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 3,367 bytes; SHA-256 5fb000a0110dcdbdb5b5093078ef2cd688cc86a824d3b34456869afc079ed129. Not executed or accepted for SM-A037U1.)
- **[MR-43]** twrpdtgen/android_device_samsung_a03s. “README.md at 3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70.” n.d. https://github.com/twrpdtgen/android_device_samsung_a03s/blob/3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70/README.md (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 217 bytes; SHA-256 94d818a448b1003dc3b734c4a03f4f378af252efa1e1f629d7dff31fcc022d5c. Not executed or accepted for SM-A037U1.)
- **[MR-44]** twrpdtgen/android_device_samsung_a03s. “device.mk at 3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70.” n.d. https://github.com/twrpdtgen/android_device_samsung_a03s/blob/3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70/device.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 193 bytes; SHA-256 70df38582b6badb2635778d2f109597d4aaad26e732072b6302a26773db1cf47. Not executed or accepted for SM-A037U1.)
- **[MR-45]** Arlilliana/first-try-at-custom-android-os. “Repository metadata / empty commit lookup.” n.d. https://github.com/Arlilliana/first-try-at-custom-android-os (GitHub API size 0; commit lookup returned HTTP 409 “Git Repository is empty.” Model words in a description are not implementation source.)
- **[MR-46]** DevZillion/android_kernel_samsung_a03s. “README at 145549bdb7e16932d832663cb84c58faa29a4e74.” n.d. https://github.com/DevZillion/android_kernel_samsung_a03s/blob/145549bdb7e16932d832663cb84c58faa29a4e74/README (entire README/build script when small; Makefile version identity/excerpts only; 800 bytes; SHA-256 ba2a21a59904f26e4c36190bbe49f2492c8cd5023748173a677f8a468836d3fc. Not executed or accepted for SM-A037U1.)
- **[MR-47]** DevZillion/android_kernel_samsung_a03s. “Makefile at 145549bdb7e16932d832663cb84c58faa29a4e74.” n.d. https://github.com/DevZillion/android_kernel_samsung_a03s/blob/145549bdb7e16932d832663cb84c58faa29a4e74/Makefile (entire README/build script when small; Makefile version identity/excerpts only; 64,254 bytes; SHA-256 d8744a3158e6023305bd3a80432dcd3bcd6f6d70aa862fb802577e04f426eb3d. Not executed or accepted for SM-A037U1.)
- **[MR-48]** DevZillion/android_kernel_samsung_a03s. “build_kernel.sh at 145549bdb7e16932d832663cb84c58faa29a4e74.” n.d. https://github.com/DevZillion/android_kernel_samsung_a03s/blob/145549bdb7e16932d832663cb84c58faa29a4e74/build_kernel.sh (entire README/build script when small; Makefile version identity/excerpts only; 563 bytes; SHA-256 076acf9c1ffceae52b5e5039ffc26991bba5e10363170540e07fe4a2f770a3ca. Not executed or accepted for SM-A037U1.)
- **[MR-49]** DevZillion/android_kernel_samsung_a03s. “arch/arm64/configs/a03s_cis_open_defconfig at 145549bdb7e16932d832663cb84c58faa29a4e74.” n.d. https://github.com/DevZillion/android_kernel_samsung_a03s/blob/145549bdb7e16932d832663cb84c58faa29a4e74/arch/arm64/configs/a03s_cis_open_defconfig (variant/board/project definitions only; not full config or driver audit; 151,801 bytes; SHA-256 321edc5faa38e41bb939e623cef59c2b713c7fb5ba14dfba04884a8a5e56477a. Not executed or accepted for SM-A037U1.)
