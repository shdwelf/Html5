#!/bin/sh
# Pack SITE-K and its offline companion applications.
#
# SITE-K is a multi-page shell.  Keep the HTML entry points listed explicitly:
# copying only the original shell pages made newer routes (including the full
# Project Y site exhibit) disappear after the .xdc was installed.
set -eu
root="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
out="$root/sitek.xdc"
dist="$root/dist/sitek.xdc"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$root"

# Root pages reachable from the SITE-K shell, plus the current site exhibits.
# Do not sweep every archival/upload HTML file into this package: many of those
# are independent historical snapshots with their own packaging requirements.
site_pages='
index.html
keyspace.html
prime.html
astronomy.html
validator.html
art-studio.html
terrarium.html
louisiana.html
glendora.html
calc.html
casefiles.html
4dwm-ports.html
bluetops-gso-4dwm.html
dalton-race-4dwm.html
esgvrop-4dwm.html
glendora-high-4dwm.html
greeran-family-4dwm.html
greeran-subsurface.html
planet-viewer-4dwm.html
country-viewer.html
contacts.html
red-october-4dwm.html
sanborn-restaurant-4dwm.html
socal-calc.html
socal-subsurface.html
cheyenne.html
four-corners.html
convention-centers.html
los-alamos.html
ghidra-lab.html
warrick.html
flash-decompiler.html
distro-dossier.html
satellite-constellations.html
vincennes-4dwm.html
'
for page in $site_pages; do
  test -f "$page" || { echo "missing SITE-K page: $page" >&2; exit 1; }
  cp "$page" "$tmp/"
done

# demo.exe is 63 bytes and it is what lets the CASEFILES lab — and its 4DWM
# bit-plane plate — be checked offline with nothing fetched from an archive.
cp manifest.webmanifest webxdc.js sw.js demo.exe "$tmp/"
cp icon.png "$tmp/" 2>/dev/null || true

# The repository root manifest is for the Art Studio standalone app.  SITE-K
# needs its own manifest in the archive so the host presents the correct title.
cat > "$tmp/manifest.toml" <<'TOML'
name = "SITE-K · Offline Site Collection"
orientation = "landscape"
source_code_url = "https://github.com/shdwelf/Html5"
TOML

# These are the local dependency trees for the shell and pages above. In
# particular, Project Y needs its site data, six VRML exports, photos, and the
# local three.js modules; the viewers need their offline Gazetteer and terrain
# modules. Omitting any of these leaves tabs blank in a network-restricted host.
cp -R css js wasm vendor img src assets data models "$tmp/"
# Field Studio links use these exact local paths, including their WASM/Three trees.
mkdir -p "$tmp/public/apps"
for app in sgv-screensaver djvu-reader azusa-canyon; do
  test -f "public/apps/$app/index.html" || { echo "stage the field atlas first: node scripts/build-sgv-atlas.mjs" >&2; exit 1; }
  cp -R "public/apps/$app" "$tmp/public/apps/"
done
# These companions share the canonical retained atlas already copied under
# assets/sgv/. Rewrite only the PACKAGE copies, never the standalone apps.
# This avoids two redundant 2 MiB payloads without dropping offline content.
node --input-type=module - "$tmp" <<'JS'
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
const root=process.argv[2],name='san-gabriel-valley-field-atlas.djvu';
const source=readFileSync(join(root,'assets/sgv',name));
for(const app of ['sgv-screensaver','djvu-reader']){
  const dir=join(root,'public/apps',app);
  if(!readFileSync(join(dir,name)).equals(source))throw new Error('SITE-K atlas copies differ: '+app);
  let references=0;
  for(const file of ['index.html','companion.html','reader.js','sgv-collection.js']){
    const path=join(dir,file);if(!existsSync(path))continue;
    const before=readFileSync(path,'utf8');
    const after=before.replaceAll('"./'+name+'"','"../../../assets/sgv/'+name+'"').replaceAll('"'+name+'"','"../../../assets/sgv/'+name+'"');
    if(after!==before){references++;writeFileSync(path,after);}
  }
  if(!references)throw new Error('SITE-K atlas reference not found: '+app);
  rmSync(join(dir,name));
}
// The retained USGS source is likewise already present in assets/. Share only
// the TIFF download (not terrain samples); update package-specific metadata so
// every remaining declared file/hash and every download still resolves.
const dalton=join(root,'public/apps/sgv-screensaver/dalton');
const tiff='usgs-3dep.tif',target='../../../../assets/sgv/dalton-dem/'+tiff;
if(!readFileSync(join(dalton,tiff)).equals(readFileSync(join(root,'assets/sgv/dalton-dem',tiff))))throw new Error('SITE-K GeoTIFF copies differ');
const manifest=JSON.parse(readFileSync(join(dalton,'manifest.json'),'utf8'));
const changed=[];
for(const name of ['index.html','research.html']){
  const file=join(dalton,name),before=readFileSync(file,'utf8');
  const after=before.replaceAll('href="./'+tiff+'"','href="'+target+'"');
  if(before===after)throw new Error('SITE-K GeoTIFF download link missing: '+name);
  writeFileSync(file,after);changed.push(name);
}
const scene=JSON.parse(readFileSync(join(dalton,'scene.json'),'utf8'));
if(scene.dem.rasterFile!==tiff)throw new Error('SITE-K GeoTIFF model reference changed');
scene.dem.rasterFile=target;writeFileSync(join(dalton,'scene.json'),JSON.stringify(scene,null,2)+'\n');changed.push('scene.json');
manifest.sharedResources={[tiff]:{...manifest.files[tiff],path:target}};
delete manifest.files[tiff];
for(const name of changed){const bytes=readFileSync(join(dalton,name));manifest.files[name]={bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};}
manifest.packageNote='SITE-K shares the byte-identical retained GeoTIFF under assets/sgv/dalton-dem; standalone canonical app remains unchanged.';
writeFileSync(join(dalton,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
rmSync(join(dalton,tiff));
JS
# Keyspace's offline address selector needs the market snapshot and its separate
# curated token-network identities. Do not sweep unrelated config into SITE-K.
mkdir -p "$tmp/config"
cp config/coins-top500.json config/token-networks.json config/chain-research.json "$tmp/config/"
mkdir -p "$tmp/apps"
cp apps/index3.html "$tmp/apps/"
# Apply the shared privacy policy and cloud-reference preflight to the docs tree;
# SITE-K must not re-expose Markdown excluded from the public Wiki bundle.
node "$root/tools/wikiinajar/copy-public-docs.mjs" "$tmp/docs"
# Planet Viewer's shared orthographic projection lives with the Red October app.
mkdir -p "$tmp/apps/red-october-command-viewer"
cp apps/red-october-command-viewer/core.js "$tmp/apps/red-october-command-viewer/core.js"

rm -f "$out" "$dist"
mkdir -p "$root/dist"
(cd "$tmp" && zip -9 -r "$out" . \
  -x "*.DS_Store" -x "img/.DS_Store" -x "*__pycache__*" > /dev/null)
cp "$out" "$dist"
unzip -t "$out" > /dev/null
echo "wrote $out ($(wc -c < "$out") bytes)"

# Set SITEK_ONLY=1 when only shell/Keyspace assets changed; avoid churning the
# independent companion archives. Default behaviour still rebuilds them all.
if [ "${SITEK_ONLY:-0}" = 1 ]; then exit 0; fi

# Keep the separately installable companions in sync with the multi-site shell.
"$root/tools/pack_los_alamos_xdc.sh"
"$root/tools/pack_adl_xdc.sh"
"$root/tools/pack_prime.sh"
"$root/tools/pack_astronomy.sh"
"$root/tools/pack_sanborn_suite_xdc.sh"
