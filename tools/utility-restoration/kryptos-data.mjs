/** Verbatim retained 11-sculpture Kryptos reference database (inert curated data, informational only). One minimal data-transcription repair: the source single-quoted Ge\'ez string was syntactically unterminated; the apostrophe is escaped here so the retained bytes parse. No factual content is changed. */
export const SCULPTURES = {
 "kryptos": {
  "name": "Kryptos (Main)",
  "loc": "CIA HQ Courtyard, Langley, VA",
  "year": "1990",
  "desc": "The centerpiece: ~1,800 encrypted letters on curved copper screen. Four sections (K1–K4). K1–K3 solved 1998–1999. K4 plaintext found in Smithsonian archives Sept 2025 (Kobek & Byrne). Auction closed Nov 2025: $962,500. K5 confirmed.",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 7,
    "h": 1.2,
    "d": 3.5,
    "color": 9127187
   },
   {
    "type": "screen",
    "x": 0,
    "y": 1.2,
    "z": 0.15,
    "w": 5.5,
    "h": 3.8,
    "d": 0.35,
    "color": 12088115,
    "curved": true
   },
   {
    "type": "granite",
    "x": 0,
    "y": 1.2,
    "z": -1.8,
    "w": 4.5,
    "h": 0.9,
    "d": 2.2,
    "color": 6710886
   },
   {
    "type": "water",
    "x": 0,
    "y": -0.15,
    "z": 0,
    "w": 8,
    "h": 0.3,
    "d": 4.5,
    "color": 1718876
   },
   {
    "type": "lodestone",
    "x": 0.8,
    "y": 0.6,
    "z": -0.5,
    "w": 0.6,
    "h": 0.6,
    "d": 0.6,
    "color": 1118481
   }
  ],
  "cipherInfo": "<span class=\"ktag\">K1: Vigen&egrave;re</span><span class=\"ktag\">Key: PALIMPSEST</span><span class=\"ktag\">K2: Vigen&egrave;re</span><span class=\"ktag\">Key: ABSCISSA</span><span class=\"ktag\">K3: Double Columnar Transposition</span><span class=\"ktag\">K4: UNKNOWN (plaintext found 2025)</span><span class=\"ktag\">K5: Confirmed (post-K4)</span><span class=\"ktag\">Alphabet: KRYPTOSABCDEFGHIJLMNQUVWXZ</span>",
  "plaintext": "K1: BETWEEN SUBTLE SHADING AND THE ABSENCE OF LIGHT LIES THE NUANCE OF IQLUSION\nK2: IT WAS TOTALLY INVISIBLE HOWS THAT POSSIBLE THEY USED THE EARTHS MAGNETIC FIELD X THE INFORMATION WAS GATHERED AND TRANSMITTED UNDERGRUUND TO AN UNKNOWN LOCATION X DOES LANGLEY KNOW ABOUT THIS... (refers to WW=William Webster, coordinates 38 57 6.5 N, 77 08 44 W)\nK3: SLOWLY DESPARATLY SLOWLY THE REMAINS OF PASSAGE DEBRIS... (paraphrase of Howard Carter's diary, King Tut's tomb)",
  "ciphertext": "OBKRUOXOGHULBSOLIFBBWFLRVQQPRNGKSSOTWTQSJQSSEKZZWATJKLUDIAWINFBNYPVTTMZFPKWGDKZXTJCDIGKUHUAUEKCAR",
  "k4plain": "[Plaintext RECOVERED from Smithsonian archives Sept 2025 — NOT cryptanalytically solved; the method was never publicly broken]\nCommunity reconstruction (solvekryptos.com), anchors EAST/NORTHEAST/BERLIN/CLOCK fixed, rest reconstructed:\n\"THE COMPASS ROSE IS HERE X EAST NORTHEAST THIS IS YOUR POSITION X COMMISSION BERLIN CLOCK WHICH IS NORTHEAST OF HERE X\"\n\nMisspellings: this reading is CLEAN English. It is a reconstruction, not a transcription of Sanborn's strips — an artist-authentic variant could carry a deliberate misspelling, as K1 (IQLUSION), K2 (UNDERGRUUND), K3 (DESPARATLY) and the Morse slab (DIGETAL) all do.\n\nQ-signal thread: the Morse entrance slab reads \"T IS YOUR POSITION\" and the K4 reading says \"THIS IS YOUR POSITION\" — both expand the army/CW radiotelegraph Q-signal QTH (\"what is / my position\"). K3 is bracketed by X and Q, the Morse slab carries RQ, and K3 ends in Q. So Q here is a radio Q-signal / navigational motif, NOT an \"army encryption device\" (Scheidt built classical hand systems).\n\nSanborn has not published the full text; it is sealed at the Smithsonian until 2075. Submit solutions at Paradigm's Kryptos site ($1/submission, SHA-256→HMAC verifier); nobody, including Paradigm, sees the answer.",
  "clues": [
   "K4 Clue (2010): \"NYPVTT\" (positions 64-69) → \"BERLIN\"",
   "K4 Clue (2014): \"MZFPK\" (positions 70-74) → \"CLOCK\" — Sanborn: \"delve into that particular clock... several interesting clocks in Berlin\"",
   "K4 Clue (Jan 2020): \"QQPRNGKSS\" (positions 26-34) → \"NORTHEAST\"",
   "K4 Clue (Aug 2020): \"FLRV\" (positions 22-25) → \"EAST\"",
   "K4 Clue (2020): the word \"KNOWLEDGE\" appears in K4",
   "K4 (2025): Sanborn confirmed Berlin Clock = WELTZEITUHR (World Clock, Alexanderplatz), NOT the Mengenlehreuhr",
   "K4 (2025): Two events influenced K4 plaintext: Sanborn's 1986 Egypt trip & fall of Berlin Wall (1989)",
   "K4 (2025): Plaintext found by Kobek & Byrne in Smithsonian archives (not cryptanalytically solved)",
   "K5: Confirmed by Sanborn — \"riddle within a riddle\" — revealed after K4"
  ]
 },
 "entrance": {
  "name": "CIA Entrance: Morse Slabs",
  "loc": "CIA HQ Entrance Plaza, Langley, VA",
  "year": "1990",
  "desc": "At the entrance to CIA's New Headquarters Building, Sanborn installed large granite slabs with copper sheets sandwiched between them. The copper bears International Morse code messages. One slab has a carved compass rose pointing toward a buried lodestone. These entrance elements increase in 'complexity' leading toward the courtyard Kryptos — 'as if it were a fossil'.",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 10,
    "h": 0.8,
    "d": 2.5,
    "color": 9127187
   },
   {
    "type": "screen",
    "x": 0,
    "y": 0.8,
    "z": 0.1,
    "w": 8,
    "h": 1.2,
    "d": 0.08,
    "color": 12088115,
    "curved": false
   },
   {
    "type": "granite",
    "x": -2.5,
    "y": 0.8,
    "z": 0.3,
    "w": 2.5,
    "h": 2.5,
    "d": 1.2,
    "color": 5592405
   },
   {
    "type": "granite",
    "x": 2.5,
    "y": 0.8,
    "z": 0.3,
    "w": 2.5,
    "h": 2.5,
    "d": 1.2,
    "color": 5592405
   }
  ],
  "cipherInfo": "<span class=\"ktag\">Morse Code</span><span class=\"ktag\">Compass Rose</span><span class=\"ktag\">Lodestone direction</span><span class=\"ktag\">SOS</span><span class=\"ktag\">LUCID MEMORY</span>",
  "plaintext": "Morse code fragments (published by Jim Gillogly rubbings):\n\"VIRTUALLY INVISIBLE\"\n\"SHADOW FORCES\"\n\"LUCID MEMORY\"\n\"T IS YOUR POSITION\"\n\"SOS\"\n\"DIGETAL INTERPRETATU\" (deliberate misspelling)\n\"RQ\" or \"YR\" (palindrome)",
  "ciphertext": "[Morse code: ··· --- ···  / -··-· ··-·· ··-·· -·-·- ·  / - ··· ··-·-·--·  /  (partial list)]",
  "clues": [
   "Morse code on copper sheets between granite entrance slabs",
   "Compass rose carved on granite — \"north\" points ~220° (south-southwest) = toward lodestone",
   "Similar compasses appear on Sanborn's \"Invisible Forces\" (Arlington) and \"Find the Lodestone\" (Bethesda)",
   "The entrance sequence is intentionally the simplest code (Morse), increasing in complexity toward K4"
  ]
 },
 "berlin_wall": {
  "name": "Berlin Wall Slabs",
  "loc": "CIA HQ Grounds, Langley, VA",
  "year": "1992",
  "desc": "Three slabs from the Berlin Wall, gifted to CIA by the German government. Dedicated in 1992 (two years after Kryptos). Some researchers believe the coordinates in K2 (38 57 6.5 N, 77 08 44 W) may originally have been intended to point to this monument's location. The actual monument coordinates differ by ~4 seconds.",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 8,
    "h": 1.2,
    "d": 2,
    "color": 5592405
   },
   {
    "type": "granite",
    "x": -2,
    "y": 1.2,
    "z": 0,
    "w": 3.5,
    "h": 3,
    "d": 0.6,
    "color": 8947848
   },
   {
    "type": "granite",
    "x": 2,
    "y": 1.2,
    "z": 0,
    "w": 3.5,
    "h": 3,
    "d": 0.6,
    "color": 8947848
   }
  ],
  "cipherInfo": "<span class=\"ktag\">Historical artifact</span><span class=\"ktag\">Berlin Wall</span><span class=\"ktag\">Germany gift to CIA</span>",
  "plaintext": "\"[Not encrypted - Berlin Wall concrete segments with original graffiti]\"",
  "ciphertext": "N/A",
  "clues": [
   "K2 plaintext references \"BERLIN\" — may relate to these slabs on CIA grounds",
   "Sanborn: fall of Berlin Wall was \"big news\" during Kryptos development",
   "Monument coordinates: 38 57 2.5 N, 77 08 40 W (differs from K2 coords by ~4 seconds)",
   "Some researchers: K2 coordinates originally planned for this monument location"
  ]
 },
 "cyrillic": {
  "name": "Cyrillic Projector",
  "loc": "University of North Carolina, Charlotte",
  "year": "made early 1990s; installed 1997",
  "desc": "Sister sculpture to Kryptos. One side has Russian Cyrillic encrypted text; the other has Kryptos ciphertext. The Cyrillic side was solved in 2003 by a team organized by Elonka Dunin. The Kryptos side remains partially mysterious. Also includes an extract from a classified KGB document.",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 5,
    "h": 1,
    "d": 2.5,
    "color": 4473924
   },
   {
    "type": "cylinder",
    "x": 0,
    "y": 1.5,
    "z": 0,
    "w": 2,
    "h": 3.2,
    "d": 0,
    "color": 12632256
   }
  ],
  "cipherInfo": "<span class=\"ktag\">Cyrillic alphabet</span><span class=\"ktag\">Kryptos text</span><span class=\"ktag\">Solved 2003 (Elonka Dunin team)</span>",
  "plaintext": "Cyrillic side: SOLVED (2003, Elonka Dunin team)",
  "ciphertext": "[Russian Cyrillic encrypted text — KGB document extract]",
  "clues": [
   "Solved by Elonka Dunin's team in 2003",
   "Combines Kryptos themes with Cold War Russian imagery",
   "Sometimes exhibited alongside Kryptos discussions"
  ]
 },
 "coastline": {
  "name": "Coastline",
  "loc": "NOAA HQ, Silver Spring, MD",
  "year": "1993",
  "desc": "Large granite wave simulation with computer-controlled pneumatically operated wave generator (Variwave). Water flows over granite in real-time, representing ocean forces. Part of Sanborn's 'making the invisible visible' theme. Real-time wave height data via modem connection.",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 9,
    "h": 1.5,
    "d": 5.5,
    "color": 7039851
   },
   {
    "type": "wave",
    "x": 0,
    "y": 1.5,
    "z": 0,
    "w": 8,
    "h": 2.2,
    "d": 4.5,
    "color": 2771562
   },
   {
    "type": "water",
    "x": 0,
    "y": -0.15,
    "z": 0,
    "w": 10,
    "h": 0.3,
    "d": 6,
    "color": 1718876
   }
  ],
  "cipherInfo": "<span class=\"ktag\">Wave simulation</span><span class=\"ktag\">Variwave generator</span><span class=\"ktag\">Real-time data</span>",
  "plaintext": "\"[Not encrypted - kinetic water sculpture]\"",
  "ciphertext": "N/A",
  "clues": [
   "Variwave multisequential wave generator (real-time ocean wave simulation)",
   "Computer-controlled, modem connection for real-time wave height data from actual oceans",
   "Located at NOAA Museum of the Sea"
  ]
 },
 "indian_run": {
  "name": "Indian Run Park",
  "loc": "U.S. Courthouse, Beltsville, MD",
  "year": "1994",
  "desc": "Features granite, copper water features, Iroquois text on a bronze cylinder, and 5,000–10,000 arrowheads buried on-site in 'Seneca Red' gravel. Explores Native American history, language, and hidden narratives in the landscape.",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 6,
    "h": 1.2,
    "d": 4,
    "color": 7035723
   },
   {
    "type": "cylinder",
    "x": 0,
    "y": 1.2,
    "z": 0,
    "w": 1.5,
    "h": 2.5,
    "d": 0,
    "color": 12088115
   },
   {
    "type": "granite",
    "x": 2,
    "y": 0.8,
    "z": 1,
    "w": 3,
    "h": 0.5,
    "d": 2,
    "color": 9139029
   }
  ],
  "cipherInfo": "<span class=\"ktag\">Iroquois text</span><span class=\"ktag\">Onondaga text</span><span class=\"ktag\">Arrowheads buried</span>",
  "plaintext": "\"[Iroquois and Onondaga text on bronze cylinder]\"",
  "ciphertext": "N/A",
  "clues": [
   "Bronze cylinder with Iroquois and Onondaga text (Native American languages)",
   "5,000–10,000 arrowheads buried on-site",
   "Explores hidden narratives in American landscape"
  ]
 },
 "antipodes": {
  "name": "Antipodes",
  "loc": "Hirshhorn Museum, Washington D.C.",
  "year": "1997",
  "desc": "Copper and petrified wood sculpture exploring deep time and the Earth's antipodes (points directly opposite on the globe). Publicly accessible. The cipher on Antipodes repeats part of Kryptos text with slight differences — a link between the works.",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 4,
    "h": 1,
    "d": 3,
    "color": 6636321
   },
   {
    "type": "sphere",
    "x": 0,
    "y": 1.5,
    "z": 0,
    "w": 0,
    "h": 0,
    "d": 1.2,
    "color": 12088115
   },
   {
    "type": "petrified",
    "x": 0.8,
    "y": 1.5,
    "z": 0.5,
    "w": 1.5,
    "h": 0.4,
    "d": 0.8,
    "color": 9127187
   }
  ],
  "cipherInfo": "<span class=\"ktag\">Copper</span><span class=\"ktag\">Petrified wood</span><span class=\"ktag\">Deep time</span><span class=\"ktag\">Kryptos text link</span>",
  "plaintext": "\"[Not encrypted - visual/geometric forms. Some Kryptos text repeated with variations.]\"",
  "ciphertext": "[Partial Kryptos text on copper elements]",
  "clues": [
   "Copper + petrified wood: organic matter transformed over deep time",
   "Antipodes = points on opposite sides of the Earth",
   "Publicly accessible at Hirshhorn Museum (no CIA clearance needed!)",
   "Cipher elements repeat part of Kryptos with slight differences"
  ]
 },
 "lingua": {
  "name": "Lingua",
  "loc": "Walter E. Washington Convention Center, Washington D.C.",
  "year": "2002",
  "desc": "Two 16-foot tall cylinders with waterjet-cut text in eight languages: Russian, Chinese, Ethiopic (Ge'ez), French, Spanish, Latin, Greek, and Iroquois. Explores linguistic diversity, cryptography of human language, and the universal need to encode meaning.",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 5,
    "h": 0.8,
    "d": 3,
    "color": 4868682
   },
   {
    "type": "cylinder",
    "x": -1.8,
    "y": 1.5,
    "z": 0,
    "w": 2,
    "h": 5,
    "d": 0,
    "color": 10506797
   },
   {
    "type": "cylinder",
    "x": 1.8,
    "y": 1.5,
    "z": 0,
    "w": 2,
    "h": 5,
    "d": 0,
    "color": 10506797
   }
  ],
  "cipherInfo": "<span class=\"ktag\">8 languages</span><span class=\"ktag\">Waterjet-cut text</span><span class=\"ktag\">Language cryptography</span>",
  "plaintext": "\"[Text in Russian, Chinese, Ethiopic (Ge'ez), French, Spanish, Latin, Greek, Iroquois]\"",
  "ciphertext": "N/A",
  "clues": [
   "Waterjet-cut text (precision fabrication)",
   "Eight languages representing global cryptographic diversity",
   "Iroquois included alongside major world languages (Native American representation)"
  ]
 },
 "atomic_time": {
  "name": "Atomic Time / Critical Assembly",
  "loc": "Corcoran Gallery (2003) / National Museum of Nuclear Science, Albuquerque",
  "year": "2003",
  "desc": "Sanborn's recreation of the 1944 Los Alamos Manhattan Project lab. Includes actual lab equipment from Los Alamos (1940s–60s) acquired from retirees. Uranium ore self-portraits (radioactive exposure on film). Radium-dial clocks frozen at 5:30 AM, July 16, 1945 (Trinity test time). Now permanently installed at National Museum of Nuclear Science & History, Albuquerque (2017).",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 8,
    "h": 1,
    "d": 5,
    "color": 4473924
   },
   {
    "type": "sphere",
    "x": 0,
    "y": 1.5,
    "z": 0,
    "w": 1.5,
    "h": 1.5,
    "d": 1.5,
    "color": 8947848
   },
   {
    "type": "screen",
    "x": -3,
    "y": 1,
    "z": 0,
    "w": 4,
    "h": 2,
    "d": 0.2,
    "color": 2763306,
    "curved": false
   }
  ],
  "cipherInfo": "<span class=\"ktag\">Manhattan Project</span><span class=\"ktag\">Trinity test</span><span class=\"ktag\">Los Alamos</span><span class=\"ktag\">Nuclear history</span>",
  "plaintext": "\"[Not encrypted - historical recreation. Radium clocks frozen at 5:30 AM, July 16, 1945]\"",
  "ciphertext": "N/A",
  "clues": [
   "Actual Los Alamos lab equipment used in atomic bomb development",
   "Radium-dial clocks bought at flea markets near Trinity site (Geiger counter used to find them)",
   "Uranium ore exposed on photographic film — \"uranium took its own picture\"",
   "Sanborn: \"I like to think it has festive menace with the green and yellow lights\"",
   "Now at National Museum of Nuclear Science & History, Albuquerque, NM (since 2017)"
  ]
 },
 "nsa_museum": {
  "name": "National Cryptologic Museum (Context)",
  "loc": "NSA/Ft. Meade, MD",
  "year": "1993",
  "desc": "While not a Sanborn sculpture, the NCM is the sister institution to CIA's Kryptos. Located just outside NSA headquarters. Houses Enigma machines, the U.S. Navy Bombe, Purple cipher machines, SIGABA, and thousands of cryptologic artifacts. Essential context for understanding the Kryptos puzzle and the cryptologic profession.",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 8,
    "h": 1,
    "d": 4,
    "color": 3815994
   },
   {
    "type": "screen",
    "x": 0,
    "y": 1,
    "z": 0,
    "w": 6,
    "h": 2.5,
    "d": 0.3,
    "color": 2763306,
    "curved": false
   }
  ],
  "cipherInfo": "<span class=\"ktag\">Enigma Machine</span><span class=\"ktag\">NSA History</span><span class=\"ktag\">Cryptologic artifacts</span><span class=\"ktag\">Context for Kryptos</span>",
  "plaintext": "\"[Museum exhibits - not encrypted. Enigma, Bombe, Purple, SIGABA...]\"",
  "ciphertext": "N/A",
  "clues": [
   "Enigma machines on display (some used at Hitler's HQ) — visitors can touch two Enigmas and send messages",
   "U.S. Navy Bombe (for breaking Enigma) — replica of Bletchley Park machine",
   "SIGABA / ECM Mark II (Roosevelt-Churchill secure comms)",
   "Purple cipher machine (Japan-US WWII intelligence — helped win Battle of Midway)",
   "The \"Russian Fish\" (Nazi Soviet-listening device, later used by US during Cold War)",
   "Zimmermann Telegram artifacts",
   "Free admission. Just outside NSA/Ft. Meade. Essential visit for Kryptos enthusiasts."
  ]
 },
 "find_lodestone": {
  "name": "Find the Lodestone",
  "loc": "Artery Plaza, Bethesda, MD",
  "year": "1985",
  "desc": "Early Sanborn sculpture featuring a large magnetized lodestone. Explores magnetism and invisible natural forces. A precursor to the compass rose and lodestone themes in Kryptos. Part of Sanborn's 'invisible forces' series.",
  "pieces": [
   {
    "type": "pedestal",
    "x": 0,
    "y": 0,
    "z": 0,
    "w": 5,
    "h": 1.5,
    "d": 3,
    "color": 4868682
   },
   {
    "type": "obelisk",
    "x": 0,
    "y": 1.5,
    "z": 0,
    "w": 1.2,
    "h": 4,
    "d": 1.2,
    "color": 6710886
   },
   {
    "type": "lodestone",
    "x": 0.5,
    "y": 2,
    "z": 0,
    "w": 0.8,
    "h": 0.8,
    "d": 0.8,
    "color": 1118481
   }
  ],
  "cipherInfo": "<span class=\"ktag\">Lodestone</span><span class=\"ktag\">Magnetism</span><span class=\"ktag\">Invisible forces</span>",
  "plaintext": "\"[Not encrypted - magnetic/geometric sculpture]\"",
  "ciphertext": "N/A",
  "clues": [
   "Features a large magnetized lodestone that deflects compass needles",
   "Precursor to Kryptos compass rose and lodestone themes",
   "Part of Sanborn's lifelong exploration of Earth's magnetic field"
  ]
 }
};
