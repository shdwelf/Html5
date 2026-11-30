/* SITE-K HTML5 app cache. Ghidra's WASM module is precached so the first
   visit to the lab works offline too; it is already part of the SITE-K XDC. */
const CACHE_PREFIX = "sitek-html5-";
const CACHE = `${CACHE_PREFIX}v52`;
const PRECACHE = [
  "./",
  "./index.html",
  "./4dwm-ports.html",
  "./bluetops-gso-4dwm.html",
  "./dalton-race-4dwm.html",
  "./esgvrop-4dwm.html",
  "./glendora-high-4dwm.html",
  "./greeran-family-4dwm.html",
  "./greeran-subsurface.html",
  "./planet-viewer-4dwm.html",
  "./country-viewer.html",
  "./contacts.html",
  "./docs/historical-contact-directory-source-review-2026-11-03.md",
  "./docs/convention-suppliers-transit-2017-2020.md",
  "./red-october-4dwm.html",
  "./sanborn-restaurant-4dwm.html",
  "./socal-subsurface.html",
  // SoCal's entire local graph: a fresh SITE-K install can open survey marks
  // offline without first visiting the theater while online. DEM is optional.
  "./css/socal-subsurface.css",
  "./js/socal-subsurface.js",
  "./js/socal-subsurface-data.js",
  "./js/socal-sites-extended.js",
  "./js/socal-gazetteer.js",
  "./js/socal-gazetteer-data.js",
  "./js/socal-geo.js",
  "./js/socal-overlays.js",
  "./js/socal-overlays-data.js",
  "./js/socal-propagation.js",
  "./js/socal-radio.js",
  "./js/socal-radio-data.js",
  "./js/socal-relief.js",
  "./js/socal-utilities.js",
  "./js/socal-utilities-data.js",
  "./js/socal-orbital.js",
  "./js/socal-survey.js",
  "./js/socal-survey-core.js",
  "./js/socal-survey-data.js",
  "./js/pip-window-manager.js",
  "./js/gpx-geocache.js",
  // Shared Three.js / OrbitControls / fflate assets are listed below.
  "./vincennes-4dwm.html",
  "./adl.html",
  "./keyspace.html",
  "./validator.html",
  "./ghidra-lab.html",
  "./warrick.html",
  "./flash-decompiler.html",
  "./distro-dossier.html",
  "./css/distro-dossier.css",
  "./js/distro-dossier.js",
  "./casefiles.html",
  "./art-studio.html",
  "./poetry-book.html",
  "./louisiana.html",
  "./terrarium.html",
  "./calc.html",
  "./glendora.html",
  "./css/glendora.css",
  "./js/glendora-app.js",
  "./js/ghs-data.js",
  // Greeran biography 4Dwm family (added v30): the 2001 turning-point viewers.
  "./css/greeran-subsurface.css",
  "./js/greeran-subsurface.js",
  "./js/greeran-subsurface-data.js",
  "./css/campus-4dwm.css",
  "./js/glendora-high-4dwm.js",
  "./js/esgvrop-4dwm.js",
  "./js/ghs-model.js",
  "./js/ghs-vrml.js",
  "./js/wrl-parse.js",
  "./js/ghs-viewer-three.js",
  "./js/ghs-shooter.js",
  "./js/ghs-shooter-three.js",
  "./js/ghs-slab.js",
  "./js/ghs-doom.js",
  "./js/ghs-build.js",
  "./js/ghs-wolf.js",
  "./js/ghs-xdc.js",
  "./js/binfmt.js",
  "./js/zip.js",
  "./manifest.webmanifest",
  "./webxdc.js",
  "./icon.png",
  "./css/app.css",
  "./css/adl.css",
  "./css/jp-grid.css",
  "./css/terrarium.css",
  "./css/viewer.css",
  "./css/validator.css",
  "./css/viruslab.css",
  "./css/flash-decompiler.css",
  "./css/casefiles.css",
  "./css/casefiles-4dwm.css",
  "./css/studio.css",
  "./css/studio-field.css",
  "./css/calc.css",
  "./css/poetry-book.css",
  "./css/wm.css",
  "./js/app.js",
  "./js/sitek-catalog.js",
  "./js/sitek-modes.js",
  // Country Viewer and Planet Viewer: keep their standalone pages and every
  // local Gazetteer/terrain module available to a fresh offline install.
  "./css/planet-viewer-4dwm.css",
  "./css/local-contacts.css",
  "./js/country-viewer.js",
  "./js/country-map.js",
  "./js/country-data.js",
  "./js/sanborn-restaurant-manifest.js",
  "./js/local-contacts-core.js",
  "./js/local-contacts-app.js",
  "./js/planet-viewer-4dwm.js",
  "./js/planet-viewer-data.js",
  "./js/planet-viewer-checks.js",
  "./js/planet-viewer-search.js",
  "./js/planet-globe.js",
  "./js/cheyenne-dem.js",
  "./js/city-dem-grid-lawrence.js",
  "./js/city-gazetteer.js",
  "./js/city-gazetteer-data.js",
  "./js/city-gazetteer-data-atlanta.js",
  "./js/city-gazetteer-data-buffalo.js",
  "./js/city-gazetteer-data-kansascity.js",
  "./js/city-gazetteer-data-lawrence.js",
  "./js/city-gazetteer-data-toronto.js",
  "./js/pcglobe-index-data.js",
  "./apps/red-october-command-viewer/core.js",
  "./vendor/world/countries.geo.json",
  "./js/adl-studio.js",
  "./js/adl-map.js",
  "./js/adl-data.js",
  "./src/gazbean/gazbean.js",
  "./js/wm.js",
  "./js/pip-deck.js",
  "./los-alamos.html",
  "./css/los-alamos.css",
  "./css/project-y-sites.css",
  "./css/project-y-4dwm.css",
  "./js/los-alamos.js",
  "./js/los-alamos-data.js",
  "./js/project-y-catalog-utils.js",
  "./js/project-y-sites.js",
  "./js/project-y-sites-data.js",
  "./js/project-y-4dwm.js",
  "./data/project-y/catalog.js",
  "./data/project-y/manifest.json",
  "./data/project-y/commons-index.txt",
  "./assets/los-alamos/bethe.jpg",
  "./assets/los-alamos/duffield.jpg",
  "./assets/los-alamos/fermi.png",
  "./assets/los-alamos/feynman.jpg",
  "./assets/los-alamos/frankel.jpg",
  "./assets/los-alamos/metropolis.jpg",
  "./assets/los-alamos/oppenheimer.jpg",
  "./assets/los-alamos/bulletin-montage-reference.jpg",
  // Keep all six represented Project Y scenes available after a first install.
  "./models/project-y/los-alamos.wrl",
  "./models/project-y/oak-ridge.wrl",
  "./models/project-y/hanford.wrl",
  "./models/project-y/trinity.wrl",
  "./models/project-y/ivy-mike.wrl",
  "./models/project-y/castle-bravo.wrl",
  "./js/jp-grid.js",
  "./js/terrarium.js",
  "./js/site-id.js",
  "./js/wx-live.js",
  "./js/terraink.js",
  "./js/vrml-export.js",
  "./js/vrml-pack.js",
  "./js/la-geo.js",
  "./js/stx-geo.js",
  "./js/ca-geo.js",
  "./js/sanctuaries.js",
  "./js/stx-nodes.js",
  "./js/ca-nodes.js",
  "./js/br-plot.js",
  "./js/stx-plot.js",
  "./js/ca-plot.js",
  "./js/viewer.js",
  // Keyspace's complete local module/registry graph, including the explicit
  // token-network choices, coin evidence and finite-field explorer. External
  // read-only RPC/metadata requests are opt-in and must NEVER enter this cache.
  "./js/engine.js", "./js/spacefill.js", "./js/entropy-live.js", "./js/lexicon.js",
  "./js/mathvis.js", "./js/forms3d.js", "./js/hdtopo.js", "./js/formal.js",
  "./js/lens-draw.js", "./js/lens-3d.js", "./js/syllables.js", "./js/enso-id.js",
  "./js/wallet-derivatives.js", "./js/coins.js", "./js/bip32.js", "./js/addrs.js",
  "./js/codec.js", "./js/hash.js", "./js/secp256k1.js", "./js/ed25519.js",
  "./js/key-stats.js", "./js/galois.js", "./js/galois-view.js", "./js/coin-networks.js",
  "./js/coin-research.js", "./js/coin-workbench.js", "./js/wallet-investigation.js",
  "./js/coin-map.js", "./js/coin-map-3d.js",
  "./js/chain-read.js", "./js/nft-viewer.js", "./apps/index3.html",
  "./config/coins-top500.json", "./config/token-networks.json", "./config/chain-research.json",
  "./js/validator.js",
  "./js/viruslab.js",
  "./js/flash-decompiler.js",
  "./js/flash-coordinates.js",
  "./data/flash-decompiler-targets.json",
  "./js/virus-catalog.js",
  "./js/x86dis.js",
  "./js/ghidra-wasm.js",
  "./js/casefiles.js",
  "./js/casefiles-archive.js",
  "./js/casefiles-4dwm.js",
  "./js/krome-catalog.js",
  "./js/artifacts.js",
  "./js/studio.js",
  "./js/studio-data.js",
  "./js/studio-fs.js",
  "./js/studio-wm.js",
  "./js/studio-field.js",
  "./js/studio-field-data.js",
  "./js/sgv-collection.js",
  "./js/sgv-illustrations.js",
  "./js/calc.js",
  "./js/calc-core.js",
  "./calc/devices.json",
  "./js/haiku-catalog.js",
  "./js/bip39.js",
  "./js/bip39-en.js",
  "./vendor/three.module.min.js",
  "./vendor/OrbitControls.js",
  "./wasm/entropy.wasm",
  "./wasm/ghidra/ghidra_decompiler.js",
  "./wasm/ghidra/ghidra_decompiler.wasm",
  "./wasm/ghidra/processors.json",
  "./wasm/ghidra/Processors/x86/data/languages/x86.sla",
  "./wasm/ghidra/Processors/x86/data/languages/x86.pspec",
  "./wasm/ghidra/Processors/x86/data/languages/x86gcc.cspec",
  "./wasm/ghidra/Processors/x86/data/languages/x86win.cspec",
  "./wasm/ghidra/Processors/x86/data/languages/x86-16-real.pspec",
  "./wasm/ghidra/Processors/x86/data/languages/x86-16.pspec",
  "./wasm/ghidra/Processors/x86/data/languages/x86-16.cspec",
  "./wasm/ghidra/Processors/x86/data/languages/x86-64.sla",
  "./wasm/ghidra/Processors/x86/data/languages/x86-64.pspec",
  "./wasm/ghidra/Processors/x86/data/languages/x86-64-gcc.cspec",
  "./wasm/ghidra/Processors/x86/data/languages/x86-64-win.cspec",
  "./samples/bin/michelangelo.bin",
  "./samples/bin/malmsey-habitat-13.bin",
  "./samples/bin/zippy.bin",
  "./demo.exe",
  "./img/site-x-badge.png",
  "./img/site-l-badge.png",
  "./img/ingen-stripe.jpg",
  "./img/app-192.png",
  "./img/app-512.png",
  "./img/apple-touch.png",
  "./driverguide.html",
  "./css/driverguide.css",
  "./js/driverguide.js",
  "./js/regparse.js",
  "./js/dll-catalog.js",
  "./js/driver-catalog.js",
  "./js/pe-version.js",
  "./js/makint.js",
  "./samples/makint/analysis.json",
  "./vendor/fflate/index.mjs",
  "./vendor/fflate/browser.mjs", // ZIP export from js/zip.js works offline
];

async function precache() {
  const cache = await caches.open(CACHE);
  await Promise.all(
    PRECACHE.map(async (url) => {
      try {
        const res = await fetch(url, { cache: "reload" });
        if (res && res.ok) await cache.put(url, res);
      } catch {
        /* skip missing / blocked */
      }
    })
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      // CacheStorage is shared with other apps on this origin. Only retire
      // caches owned by this worker; leave the book and other apps alone.
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.cache === "no-store") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.ok && (res.type === "basic" || res.type === "cors")) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit || caches.match("./index.html"));
      return hit || net;
    })
  );
});
