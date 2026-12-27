# San Gabriel Valley · field atlas and local viewers

Edition and source review: **17 November 2026**. This is an original illustrated selection, not a complete flora, animal census, species-identification key, measured map or travel guide.

## Open the work

- Public HTML5 library: `public/apps/index.html` → **San Gabriel Valley · Field Atlas**, **DjVu Reader**, **Azusa Canyon**, **Vincennes Command Viewer**.
- Network HTML5 library: `public/apps/network.html` → **God’s Eye View · Public Feeds**. It starts disconnected; layer selection alone does not grant network permission.
- Art Studio: `art-studio.html` → **07 / Field Studio**. Five studies, two maps, an independently authored contour heart, SVG/PNG export and qualified place references. This panel never receives mnemonic, entropy, wallet or fingerprint state. It is not an imitation of Leonard Cohen’s art or Unified Heart emblem.
- Classic browser wiki/XDC: **San Gabriel Valley Field Atlas** page; local Field Atlas, DjVu Reader, Azusa Canyon and **Dalton → Baldy** navigation links.
- Actual Java edition: `artifacts/sgv/wiki.in.a.jar` is the generated focused, public field-atlas edition. Build with `JAVA_HOME=/path/to/jdk node scripts/build-sgv-delivery.mjs`, or download the `sgv-field-atlas-jar-<head>` artifact from a successful SGV review run. The regenerable JAR is no longer duplicated in Git; its current checksum/release receipt stays beside it. Run with Java 11+: `java -jar artifacts/sgv/wiki.in.a.jar 3003`, then open `http://127.0.0.1:3003/`. It includes its web apps, decoder, illustrated DjVu, reference notes and an exact-source vault. It is a new 2026 ACME/TJWS server build, **not** the 2008 0.8 JAR or a repackaged XDC. It does not contain the full repository or private research.

Use an HTTP(S) server, rather than opening ES-module apps as bare file URLs. The default Java bind is loopback. `--bind 0.0.0.0` is available for a trusted-network preview; do not expose private wiki edits on an untrusted network. No cloud document, account, park or archive has been contacted on anyone’s behalf.

## The actual DjVu

`assets/sgv/san-gabriel-valley-field-atlas.djvu` is a bundled **DJVM** with eight color **IW44/BG44 image pages** (1500 × 1200 native pixels at 150 dpi). It is not text with a renamed extension. `assets/sgv/atlas-manifest.json` records its size, SHA-256 and page order.

| Page | Study |
| --- | --- |
| 1 | Coast live oak, toyon and gray fox |
| 2 | Sycamore and western tiger swallowtail — artistic pairing, not a host-plant claim |
| 3 | Sagebrush, buckwheat and coyote |
| 4 | California walnut, white sage and western fence lizard |
| 5 | Red-crowned parrots — **introduced / feral**, not native fauna |
| 6 | Valley / foothill orientation diagram |
| 7 | Gateway-to-Morris Canyon diagram |
| 8 | Bibliography and evidence limits |

The **HTML screensaver is animated**; the **DjVu companion is static**. Accessible text and source links are also supplied in `companion.html`. Original vector source is in `js/sgv-illustrations.js`; local records and citations are in `js/sgv-collection.js`. Animals and landscapes are intentionally stylized, not photographs or copies of source artwork. Historical occurrence does not establish current abundance.

### Dick Swinney and Humboldt references

- [Glendora Natural History](http://www.glendoranaturalhistory.com/), compiled by Dick Swinney, is principally about Glendora and nearby foothills, not the entire valley. The [South Hills Nature Trail](http://www.glendoranaturalhistory.com/Glendora_South_Hills_Nature_Trail.html), [mammals](http://www.glendoranaturalhistory.com/Glendora_Mammals.html), [butterflies](http://www.glendoranaturalhistory.com/Glendora_Butterflies.html), [reptiles](http://www.glendoranaturalhistory.com/Glendora_Reptiles.html) and [2007 parrot notes](http://www.glendoranaturalhistory.com/Glendora_Parrot_Roosting_Observations.html) support the collection. Residential roost addresses are not reproduced.
- Swinney’s [Plants of Glendora’s South Hills](http://www.glendoranaturalhistory.com/Glendora_Vascular_Plants-South_Hills.html) explicitly cites his **1994 Glendora Foothills Plant Checklist**, describes 477 taxa in that checklist, and gives the online list’s revision history (1991, 1993, 2005). The online introduction was read; the complete printed checklist was **not** examined. Its historical names are not automatically current taxonomy.
- [SDSU Herbarium’s Swinney account](https://herbarium.sdsu.edu/swinney/) independently documents his San Gabriel botanical collections and processed vouchers. It does **not** establish a Humboldt affiliation.
- James P. Smith Jr., [*California Floras, Manuals, and Checklists*](https://digitalcommons.humboldt.edu/botany_jps/70/): Humboldt repository record dated **2019**; retrieved PDF title page revised **August 2026**. The inspected regional bibliography lists Orlando Mistretta (2020), *Field Guide to the Flora of the San Gabriel Mountains*, Occasional Publication 18, 340 pp. A specific Swinney entry in this bibliography remains **unverified**.
- Jeffrey B. Froke (1981), [*Populations, Movements, Foraging and Nesting of Feral Amazona Parrots in Southern California*](https://digitalcommons.humboldt.edu/etd/2409/), Humboldt State University MS thesis. Its abstract explicitly includes the San Gabriel Valley; it concerns introduced birds, not a 2026 count.

## Azusa Canyon / VRML

`public/apps/azusa-canyon/azusa-canyon-gateway-morris.wrl` is a standalone **VRML97** model: IndexedFaceSet terrain, river and road ribbons, symbolic dam, labels and viewpoints. The browser previews the same geometry with local Three.js. There are **3,036 terrain vertices and 5,850 terrain faces**.

**For this Azusa model, all terrain and intermediate alignments are authored in arbitrary units. No DEM, surveyed road centerline or measured dam design supplies this world.** A reference coordinate at Morris Dam does not georeference this model. Its scope ends at Morris Dam, not San Gabriel Dam or the East Fork. No reservoir crossing, property permission or present access is represented.

Anchors: [City of Azusa Gateway Center](https://www.azusaca.gov/Facilities/Facility/Details/San-Gabriel-Canyon-Gateway-Center-22); [ASCE Morris Dam](https://www.asce.org/about-civil-engineering/history-and-heritage/historic-landmarks/morris-dam) (1932–34 construction); [JPL 1943 test-facility history](https://www.jpl.nasa.gov/blog/2015/12/morris-dam-test-facility-1943/); [Library of Congress HAER CA-169](https://www.loc.gov/item/ca2094/) for the Variable Angle Launcher Complex. None supplies this model’s terrain.

## Big Dalton → Baldy / actual USGS terrain

Open **Dalton → Baldy** from the existing SGV collection, or
`public/apps/sgv-screensaver/dalton/index.html`. This separate world uses the
retained **819 × 635 Float32 USGS 3DEP export** in EPSG:32611 at 30m grid spacing,
not the artistic Azusa terrain. Its browser and VRML share **32,960 exact source
heights and 65,190 faces**, at typical 120m decimated spacing and **1× vertical
scale**. Export/display spacing is not native source resolution or accuracy.

Twenty-five evidence-qualified cards start with **Dalton Hotshots, then Mail
Box BBS / John Hentsch**. Thirteen official City GIS trail features are drawn;
the City sign's separate 14-trail usage/length register is not silently merged
with it. The actual historical Tanbark facility schematic is retained as an
**ungeoreferenced search-retrieved reproduction**, not current building geometry.
Five source-qualified public place points are marked; unsupported huts, archery,
apiary, chair, tunnel entrances, private homes and resort structures are not
invented. **SDEF is closed to public recreation**; no public through-route is
implied. The BBS's remembered adjacency remains unverified.

See [the terrain/evidence report](dalton-canyon-terrain.md) for raster hashes,
original acquisition versus preservation runs, immutable runner/provider dates,
trail-source discrepancies, historical-map limits and reproducible tests.
The eight illustrated DjVu pages and the older authored Azusa world are unchanged.

## Los Angeles places, Castle Park and the souvenir lead

The Arroyo Seco house lead belongs in **Los Angeles**. The city’s Recreation and Parks Department lists [Lummis Home and Gardens / El Alisal](https://recreation.parks.lacity.gov/historic/lummis-home-and-gardens), 200 East Avenue 43, Los Angeles. That makes it a public historic-house **candidate**, not an identification of an unnamed house.

**Castle Park, not Medieval Times**, is the intended souvenir venue. Two venues must remain separate:

- [Sherman Oaks Castle Park](https://recreation.parks.lacity.gov/castlepark/) is a City of Los Angeles Recreation and Parks facility (miniature golf, arcade and batting cages).
- [Castle Park in Riverside](https://castlepark.com/) is a different venue. The location of the historical gift-shop lead remains unresolved.

Neither official site establishes a particular pewter Excalibur letter opener’s manufacturer, sale date or presence in a park shop. Directly examined comparison products:

| Product | What the page actually supports | What it does not support |
| --- | --- | --- |
| [St Justin PK07](https://stjustin.co.uk/product/excalibur-letter-opener/) | Manufacturer describes solid pewter, amethyst-colour crystal, 195 mm overall / 32 mm hilt width | Any Castle Park sale, historical production date or exact match |
| [By The Sword EPK](https://www.by-the-sword.com/p-3317-excalibur-letter-opener-epk.aspx) | Retailer describes a steel blade, pewter-based white-metal hilt, antique-silver plating, 6.5 in overall | A wholly solid-pewter object or Castle Park provenance |

A Westair search snippet for an 11 cm pewter Excalibur sword is **discovery only**: its page failed to fetch; it is not established as a letter opener. Medieval Times comparisons do not transfer provenance to Castle Park. “Pewter” can describe alloy, hilt or finish. Photos of both sides, dimensions, makers’ marks, packaging or a dated receipt/catalog would help discriminate the candidates. No park inquiry has been sent.

Other qualified public references: [Adams Pack Station history](https://adamspackstation.com/history/) is Chantry Flat / **Big Santa Anita**, not Big Dalton; [Glendora Historical Society / Rubel Castle](https://www.glendorahistory.org/castle) and the [historic-district nomination](https://www.glendorahistoricalsociety.org/rubel_castle_historic_district.pdf) support Rubelia / Rubel Pharms aliases; [CMC’s 2009 *Drawn from the Heart* exhibition](https://www.cmc.edu/news/cohen-art-on-display-at-cmc) and Cohen’s [2019 *Happens to the Heart* release](https://www.leonardcohen.com/leonard-cohens-happens-to-the-heart-debuts-today) are distinct leads, not Unified Heart provenance. Mt Baldy, Arroyo Seco, Big Dalton and Big Santa Anita are not interchangeable.

### Discovery tools and access gaps

The research used the requested [SearX instance directory](https://searx.space/), [BareSearch](https://baresearch.org/), [LibreSearch](https://libresearch.space/) and [Utilibre](https://search.utilibre.org/), plus [Internet Archive](https://archive.org/) queries. Empty/noisy results are not proof that an item or record never existed. Archive exact-name searches did not establish the Castle Park gift-shop item. [Gutenberg’s *The Wild Flowers of California*](https://www.gutenberg.org/ebooks/38886) was a reading lead whose page could not be retrieved; it is not cited as examined supporting literature.

## Rebuild

```sh
npm ci
node scripts/build-azusa-canyon.mjs
node scripts/build-dalton-canyon.mjs     # retained actual USGS DEM; no new requests
node scripts/build-sgv-atlas.mjs         # stage canonical DjVu and local dependencies
node scripts/build-godseye-network.mjs --xdc
node scripts/build-vincennes-xdc.mjs
npm run build:app-catalog
npm run build:wikiinajar
JAVA_HOME=/path/to/jdk node tools/wiki-workspace/build.mjs --field-atlas
# New executable output: dist/wiki-field-atlas/wiki.in.a.jar
```

To rerasterize/re-encode the eight color pages, install ImageMagick and DjVuLibre’s `c44` / `djvm`, then run `node scripts/build-sgv-atlas.mjs --encode`. `C44` and `DJVM` can select encoder paths. The encoder source pin is recorded in the atlas manifest; no native encoder or Java runtime is needed to **read** the finished collection. The historical 0.8 patch builder also copies the atlas as an image document if supplied its original release ZIP; that legacy package has not been rebuilt in this pass.

The current Android/browser inventories are **108 public / 112 network / 2 private**, including the network-only Signal Lab, the owner-approved Sneakers dossier, and the owner-approved Steven Greeran support resume. Offline volumes are **40/68**. New bundles keep every runtime dependency under their own per-app origin. No microphone policy, private allowlist or offline network permission was widened. These are source/staging changes, not a newly built or device-tested APK.
