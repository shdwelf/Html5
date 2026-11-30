// Public-source field studies. Occurrence evidence is historical, not a 2026 census.
export const COLLECTION = Object.freeze({
  title: "San Gabriel Valley · Field Atlas",
  edition: "2026-11-17",
  scope: "An illustrated selection from the valley's foothills, washes and urban canopy, grounded chiefly in Dick Swinney's Glendora records. Not a complete valley inventory or an identification guide.",
  artCredit: "Original, stylized SVG illustrations made for this repository; not specimen photographs or copies of a naturalist's artwork.",
  djvu: "../media/san-gabriel-valley-field-atlas.djvu",
});

export const SOURCES = Object.freeze([
  { id: "S01", title: "Dick Swinney · Glendora Natural History", url: "http://www.glendoranaturalhistory.com/", note: "Local compilation; primarily Glendora, northern foothills and South Hills, not the whole San Gabriel Valley." },
  { id: "S02", title: "Swinney · South Hills Nature Trail", url: "http://www.glendoranaturalhistory.com/Glendora_South_Hills_Nature_Trail.html", note: "Local plant descriptions, including oak, sycamore, walnut, buckwheat, sagebrush, white sage and toyon. Historical trail text is not current access advice." },
  { id: "S03", title: "Swinney · Mammals of Glendora", url: "http://www.glendoranaturalhistory.com/Glendora_Mammals.html", note: "Historical coyote and gray fox records; no present-day abundance is inferred." },
  { id: "S04", title: "Swinney · Butterflies of Glendora", url: "http://www.glendoranaturalhistory.com/Glendora_Butterflies.html", note: "Western tiger and pale swallowtail records. A depicted plant/animal pairing is an artistic composition, not a documented host relationship." },
  { id: "S05", title: "Swinney · Reptiles of Glendora", url: "http://www.glendoranaturalhistory.com/Glendora_Reptiles.html", note: "Documents Sceloporus occidentalis. Older names elsewhere in the list must not be treated as current taxonomy." },
  { id: "S06", title: "SDSU Herbarium · Swinney specimens", url: "https://herbarium.sdsu.edu/swinney/", note: "Direct institutional account of Dick Swinney's San Gabriel flora and processed herbarium vouchers. Does not establish a Humboldt affiliation." },
  { id: "S07", title: "James P. Smith Jr. · California Floras, Manuals, and Checklists", url: "https://digitalcommons.humboldt.edu/botany_jps/70/", note: "Humboldt bibliography: repository citation 2019; retrieved PDF title page revised August 2026. Southern California section lists Orlando Mistretta, 2020, Field Guide to the Flora of the San Gabriel Mountains, Occasional Publication 18, 340 pp. An exact Swinney entry has not been verified." },
  { id: "S08", title: "Jeffrey B. Froke · Feral Amazona parrots (1981)", url: "https://digitalcommons.humboldt.edu/etd/2409/", note: "Humboldt State University MS thesis, Populations, Movements, Foraging and Nesting of Feral Amazona Parrots in Southern California. Explicitly studies the San Gabriel Valley; introduced birds, not native fauna." },
  { id: "S09", title: "Swinney · Glendora parrot roosting observations", url: "http://www.glendoranaturalhistory.com/Glendora_Parrot_Roosting_Observations.html", note: "Historical 2007 observations include red-crowned and lilac-crowned parrots. This atlas omits street-level roost locations and does not direct visitors to nests." },
  { id: "S10", title: "Swinney · Plants of Glendora's South Hills", url: "http://www.glendoranaturalhistory.com/Glendora_Vascular_Plants-South_Hills.html", note: "Identifies the 1994 Glendora Foothills Plant Checklist as a source and explains the local collection history. The complete printed checklist was not examined." },
]);

export const SCENES = Object.freeze([
  {
    id: "oak", number: "01", title: "Under the live oaks", habitat: "FOOTHILL WOODLAND", time: "Evening light", accent: "#cba272",
    subtitle: "A canopy, a shadow, a quiet passage.",
    description: "Coast live oak and toyon frame a gray fox study. These species appear in Swinney's local records; the scene is imagined, not a record of a particular encounter.",
    plants: [{ common: "Coast live oak", scientific: "Quercus agrifolia" }, { common: "Toyon", scientific: "Heteromeles arbutifolia" }],
    animals: [{ common: "Gray fox", scientific: "Urocyon cinereoargenteus" }],
    sources: ["S02", "S03", "S06"], status: "Locally documented species · stylized woodland study",
  },
  {
    id: "wash", number: "02", title: "Along the sycamores", habitat: "RIPARIAN CORRIDOR", time: "Morning light", accent: "#9abeb0",
    subtitle: "Pale bark. Broad leaves. A flash of yellow.",
    description: "California sycamore and a western tiger swallowtail share a wash-side composition. Historical occurrence supports the selection, not an asserted feeding or breeding association.",
    plants: [{ common: "California sycamore", scientific: "Platanus racemosa" }],
    animals: [{ common: "Western tiger swallowtail", scientific: "Papilio rutulus" }],
    sources: ["S02", "S04"], status: "Artistic pairing · not a host-plant claim",
  },
  {
    id: "scrub", number: "03", title: "The sage-scented slope", habitat: "COASTAL SAGE SCRUB", time: "Late afternoon", accent: "#d4a179",
    subtitle: "Buckwheat silhouettes against the last warm light.",
    description: "California sagebrush and California buckwheat anchor a coyote silhouette. The foothill palette is an original illustration, not a survey of current vegetation cover.",
    plants: [{ common: "California sagebrush", scientific: "Artemisia californica" }, { common: "California buckwheat", scientific: "Eriogonum fasciculatum" }],
    animals: [{ common: "Coyote", scientific: "Canis latrans" }],
    sources: ["S02", "S03"], status: "Historical local records · not a current wildlife census",
  },
  {
    id: "walnut", number: "04", title: "Stone, sage & walnut", habitat: "SOUTH HILLS MOSAIC", time: "High summer", accent: "#bcc28e",
    subtitle: "A small blue-bellied life in a large landscape.",
    description: "California walnut, white sage and a western fence lizard form a warm hillside study. Observe wildlife without handling it; the illustration is not a field-identification key.",
    plants: [{ common: "California walnut", scientific: "Juglans californica" }, { common: "White sage", scientific: "Salvia apiana" }],
    animals: [{ common: "Western fence lizard", scientific: "Sceloporus occidentalis" }],
    sources: ["S02", "S05"], status: "Stylized illustration · observe, do not collect",
  },
  {
    id: "parrots", number: "05", title: "An introduced chorus", habitat: "URBAN CANOPY / HISTORICAL STUDY", time: "Before roost", accent: "#a1bc80",
    subtitle: "The valley's soundscape has a human history, too.",
    description: "Red-crowned parrots are shown as introduced urban wildlife, not native birds. Froke's 1981 Humboldt thesis supplies a valley-scale research lead; Swinney's 2007 notes document local observations. Neither is a 2026 population count.",
    plants: [{ common: "Coast live oak", scientific: "Quercus agrifolia" }],
    animals: [{ common: "Red-crowned parrot · introduced", scientific: "Amazona viridigenalis" }],
    sources: ["S08", "S09"], status: "INTRODUCED / FERAL · explicitly separate from native fauna",
  },
]);

export function sceneById(id) { return SCENES.find((scene) => scene.id === id) || SCENES[0]; }
export function sourcesFor(scene) { return SOURCES.filter((source) => scene.sources.includes(source.id)); }
