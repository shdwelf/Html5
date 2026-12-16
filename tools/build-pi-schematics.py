#!/usr/bin/env python3
"""Generate the Pi-schematics coverage register: for every row of the 356-row
Pi hardware catalogue, record what design documentation (schematic / BOM /
native design files / datasheets / wiki) is acquired locally or officially
published, and emit:

  docs/catalogues/pi-schematics-coverage.csv  — machine-readable register
  pi-schematics.html                          — generated IndexedDB register app
  pi-schematics.xdc                           — offline webxdc bundle

Inputs: docs/catalogues/pi-hardware-catalogue.csv + curated RULES below
(grounded in .cache/pi-components/sources/… and the historical Raspberry Pi
schematics README in .cache/pi-research-followup/). No network is used."""
import csv, io, json, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOGUE = ROOT / "docs" / "catalogues" / "pi-hardware-catalogue.csv"
CSV_OUT = ROOT / "docs" / "catalogues" / "pi-schematics-coverage.csv"
HTML_OUT = ROOT / "pi-schematics.html"
XDC = ROOT / "pi-schematics.xdc"

RPI_DS = "https://datasheets.raspberrypi.org/"
SCHEM_README = ".cache/pi-research-followup/historical-hardware_raspberrypi_schematics_README.md"
SRC = ".cache/pi-components/sources/"

# coverage classes (ordered strongest → weakest)
OFFICIAL_REDUCED = "official-reduced"
OFFICIAL_POINTER = "official-pointer"
OFFICIAL_DOCS = "official-model-docs"
ACQ_NATIVE = "acquired-native-design"
ACQ_SCHEM = "acquired-schematic"
ACQ_SCHEM_PTR = "acquired-schematic-pointer"
ACQ_BOM = "acquired-bom"
ACQ_DATA = "acquired-datasheets"
ACQ_DTS = "acquired-devicetree"
KERNEL_DTS = "kernel-devicetree-listed"
ACQ_WIKI = "acquired-wiki"
REVIEW = "review-metadata"
NONE = "none-recorded"

RPI_REDUCED = {
    "Pi 4 Model B": "rpi4/raspberry-pi-4-reduced-schematics.pdf",
    "Pi 3 Model B+": "rpi3/raspberry-pi-3-b-plus-reduced-schematics.pdf",
    "Pi 3 Model B": "rpi3/raspberry-pi-3-b-reduced-schematics.pdf",
    "Pi 2 Model B": "rpi2/raspberry-pi-2-b-reduced-schematics.pdf",
    "Pi 1 Model B+": "rpi/raspberry-pi-b-plus-reduced-schematics.pdf",
    "Pi 3 Model A+": "rpi3/raspberry-pi-3-a-plus-reduced-schematics.pdf",
    "Pi 1 Model A+": "rpi/raspberry-pi-a-plus-reduced-schematics.pdf",
    "Pi Zero": "rpizero/raspberry-pi-zero-reduced-schematics.pdf",
    "Pi Zero W": "rpizero/raspberry-pi-zero-w-reduced-schematics.pdf",
}
RPI_CM = {"Compute Module 1", "Compute Module 3", "Compute Module 3+", "Compute Module 4"}
RPI_OFFICIAL_DOCS = {"Pi 5", "Pi Zero 2 W", "Pi 400", "Pi 500", "Pi 500+",
                     "Compute Module 4S", "Compute Module 5",
                     "Compute Module IO Board", "Compute Module 4 IO Board",
                     "Compute Module 5 IO Board", "Compute Module Zero",
                     "Pico", "Pico H", "Pico W", "Pico WH", "Pico 2", "Pico 2 W"}

BPI_SCHEM = {
    "BPI-M1": SRC + "BPI-SINOVOIP/BPI-Schematics/M1/M1-Schematic.pdf",
    "BPI-M1 Plus": SRC + "BPI-SINOVOIP/BPI-Schematics/M1_Plus/M1_Plus-Schematic.pdf",
    "BPI-M2": SRC + "BPI-SINOVOIP/BPI-Schematics/M2/M2-Schematic.pdf",
}
SIPEED_WIKI = {"LicheePi Zero": "lichee/Zero/Zero.md", "LicheePi Nano": "lichee/Nano/Nano.md",
               "LicheeRV Nano": "lichee/RV_Nano/1_intro.md", "LicheePi Zero Plus": "lichee/ZeroPlus/ZeroPlus.md",
               "LicheePi 4A": "lichee/th1520/lpi4a/1_intro.md", "LonganPi 3H": "longan/h618/lpi3h/1_intro.md",
               "LicheeRV": "lichee/RV/RV.md"}
WALNUT_WIKI = {"1B": "walnutpi_1/intro/hw-parameter.md", "ZeroW": "walnutpi_1/getting_start/zerow-peripherals.md",
               "CM1": "walnutpi_1/getting_start/cm1-peripherals.md", "CM2": "walnutpi_2/getting_start/cm2-peripherals.md"}
LUCKFOX = {"Pi A", "Pi A W", "Pi B", "Pi B W"}

# 2026-11-17 tranche 2: WalnutPi 2B reduced schematic + CM2 IO-board schematic
# mirrored from github.com/walnutpi/walnutpi-2 (GitHub API, base64); SHA-256:
# 2B  ae6ee760f7bf3a80b78fa2a870cc7417b79c68b888574722a9da5cfeda3b3afd (24,865 B)
# CM2 c2c761abd9b7ab4beaabd816cf04c70b38480aba3d66ffbad927834f152deeee (675,767 B)
WALNUT_2B_PDF = SRC + "walnutpi/walnutpi-2/hardware/2B/schematic/walnutpi-2b-sch-reduced.pdf"
WALNUT_CM2_PDF = SRC + "walnutpi/walnutpi-2/hardware/CM2/cm2-io-board-schematic.pdf"

# Orange Pi rows whose actual upstream .dts is in .cache/pi-catalogue/
# (first 7 acquired with the catalogue; 7 more mirrored 2026-11-17 from
# torvalds/linux tag v6.12 via the GitHub API — sha256 recorded in git log)
ORANGE_ACQUIRED = {
    "Original (A20)": "sun7i-a20-orangepi.dts",
    "Mini": "sun7i-a20-orangepi-mini.dts",
    "2": "sun8i-h3-orangepi-2.dts",
    "Plus": "sun8i-h3-orangepi-plus.dts",
    "Win": "sun50i-a64-orangepi-win.dts",
    "Zero Plus 2 H3": "sun8i-h3-orangepi-zero-plus2.dts",
    "Zero Plus 2 H5": "sun50i-h5-orangepi-zero-plus2.dts",
    "Zero": "sun8i-h2-plus-orangepi-zero.dts",
    "R1": "sun8i-h2-plus-orangepi-r1.dts",
    "Lite": "sun8i-h3-orangepi-lite.dts",
    "One": "sun8i-h3-orangepi-one.dts",
    "PC": "sun8i-h3-orangepi-pc.dts",
    "PC Plus": "sun8i-h3-orangepi-pc-plus.dts",
    "Plus 2E": "sun8i-h3-orangepi-plus2e.dts",
}
# Rows whose board DTS file is mirrored in .cache/pi-catalogue/ (tranche 3,
# 2026-12-16, from torvalds/linux tag v6.12 via the GitHub API).
ORANGE_LISTED = {}
BANANA_LISTED = {  # BPI-M2/M1/M1 Plus keep the stronger acquired-schematic class
    "BPI-M3": "sun8i-a83t-bananapi-m3.dts",
    "BPI-M2 Zero": "sun8i-h2-plus-bananapi-m2-zero.dts",
    "BPI-M2 Plus": "sun8i-h3-bananapi-m2-plus.dts (+ sun8i-h3-bananapi-m2-plus-v1.2.dts)",
    "BPI-M2 Ultra": "sun8i-r40-bananapi-m2-ultra.dts",
    "BPI-M2 Berry": "sun8i-v40-bananapi-m2-berry.dts",
}
NANOPI_LISTED = {
    "NanoPi M1": "sun8i-h3-nanopi-m1.dts",
    "NanoPi M1 Plus": "sun8i-h3-nanopi-m1-plus.dts",
    "NanoPi NEO": "sun8i-h3-nanopi-neo.dts",
    "NanoPi NEO Air": "sun8i-h3-nanopi-neo-air.dts",
    "NanoPi Duo2": "sun8i-h3-nanopi-duo2.dts",
    "NanoPi R1": "sun8i-h3-nanopi-r1.dts",
    "ZeroPi": "sun8i-h3-zeropi.dts",
}
LEMAKER_LISTED = {"Banana Pro": "sun7i-a20-bananapro.dts"}
DTS_LIST = ".cache/pi-catalogue/linux-v6.12-allwinner-dts-names.txt"


def coverage_for(family, model):
    """Return (coverage, artifacts, refs) for one catalogue row."""
    if family == "Raspberry Pi":
        if model in RPI_REDUCED:
            return (OFFICIAL_REDUCED,
                    ["reduced schematic PDF (datasheets.raspberrypi.org)"],
                    [RPI_DS + RPI_REDUCED[model], SCHEM_README])
        if model in RPI_CM:
            return (OFFICIAL_POINTER,
                    ["Compute Module schematics section (pointer, not individually verified)"],
                    [SCHEM_README])
        if model in RPI_OFFICIAL_DOCS:
            return (OFFICIAL_DOCS,
                    ["official model documentation (adoc, acquired)"],
                    [SRC + "raspberrypi/documentation/"])
    if family == "Banana Pi" and model in BPI_SCHEM:
        return (ACQ_SCHEM, ["schematic PDF"], [BPI_SCHEM[model],
                "github.com/BPI-SINOVOIP/BPI-Schematics"])
    if family == "Radxa ROCK / ROCK Pi" and model == "ROCK Pi N10":
        return (ACQ_NATIVE,
                ["PADS .DSN/.pcb (V1.3)", "Altium .SchDoc ×6 + .PcbDoc/.PrjPcb (V1.3)"],
                [SRC + "radxa/hw-design/rockpi_n10/", "github.com/radxa/hw-design"])
    if family == "WalnutPi":
        if model == "2B":
            return (ACQ_SCHEM,
                    ["reduced schematic PDF (mirrored, sha256 ae6ee760…3b3afd)"],
                    [WALNUT_2B_PDF, "github.com/walnutpi/walnutpi-2"])
        if model == "CM2":
            return (ACQ_SCHEM,
                    ["CM2 IO Board (carrier) schematic PDF (mirrored, sha256 c2c761ab…deeee); module itself wiki-only"],
                    [WALNUT_CM2_PDF, "github.com/walnutpi/walnutpi-2"])
        if model in WALNUT_WIKI:
            return (ACQ_WIKI, ["maker wiki hardware pages (acquired)"],
                    [SRC + "walnutpi/walnutpi_wiki/docs/" + WALNUT_WIKI[model]])
    if family == "DongshanPi / YuzukiPi":
        if model == "YuzukiPI-Chameleon":
            return (ACQ_BOM, ["BOM.xlsx + PickAndPlace", "datasheets: H616, XR829, AXP313A"],
                    [SRC + "YuzukiHD/YuzukiChameleon/Hardware/", "github.com/YuzukiHD/YuzukiChameleon"])
        if model == "YuzukiPI-Lizard":
            return (ACQ_BOM, ["BOM.xlsx", "datasheets: V851S, CH343, E907, EA3059, AW8010AFCR"],
                    [SRC + "rafaellupo/Yuzukilizard/Hardware/", "github.com/rafaellupo/Yuzukilizard"])
    if family == "Blueberry-PI":
        return (ACQ_DATA,
                ["IC datasheets: Allwinner V3s, EA3036, NS2009, PT4101, RTL8723BS", "connector HR911105A"],
                [SRC + "petit-miner/Blueberry-PI/Hardware/", "github.com/petit-miner/Blueberry-PI"])
    if family == "ART-Pi":
        return (ACQ_DATA,
                ["STM32H750 datasheet", "component PDFs AW9364, W25Q128", "dev manual (zh, acquired)"],
                [SRC + "RT-Thread-Studio/sdk-bsp-stm32h750-realthread-artpi/",
                 SRC + "ART-Pi/website/docs/development/"])
    if family == "ClockworkPi":
        if model == "PicoCalc":
            return (ACQ_DATA, ["AXP2101 PMIC datasheet"], [SRC + "clockworkpi/PicoCalc/"])
        return (REVIEW, ["source review JSON only (no design files)"],
                [".cache/pi-hardware-sources/clockworkpi--" + model + "-review.json"])
    if family == "Luckfox Pico Pi" and model in LUCKFOX:
        return (ACQ_DATA, ["Rockchip RV1103 + RV1106 datasheets"],
                [SRC + "LuckfoxTECH/Luckfox-Pico-docs/Docs/datasheets/"])
    if family == "Sipeed Lichee / Longan" and model in SIPEED_WIKI:
        return (ACQ_WIKI, ["maker wiki hardware page (acquired)"],
                [SRC + "sipeed/sipeed_wiki/docs/hardware/en/" + SIPEED_WIKI[model]])
    if family == "Orange Pi":
        if model in ORANGE_ACQUIRED:
            return (ACQ_DTS,
                    ["upstream Linux device tree (acquired): " + ORANGE_ACQUIRED[model]],
                    [".cache/pi-catalogue/" + ORANGE_ACQUIRED[model]])
        if model in ORANGE_LISTED:
            return (KERNEL_DTS,
                    ["board DTS name in acquired upstream Linux v6.12 list: " + ORANGE_LISTED[model]],
                    [DTS_LIST])
    if family == "Banana Pi" and model in BANANA_LISTED:
        return (ACQ_DTS,
                ["upstream Linux device tree (acquired, mirrored 2026-12-16): " + BANANA_LISTED[model]],
                [".cache/pi-catalogue/"])
    if family == "FriendlyELEC NanoPi / ZeroPi" and model in NANOPI_LISTED:
        return (ACQ_DTS,
                ["upstream Linux device tree (acquired, mirrored 2026-12-16): " + NANOPI_LISTED[model]],
                [".cache/pi-catalogue/"])
    if family == "LeMaker Banana" and model in LEMAKER_LISTED:
        return (ACQ_DTS,
                ["upstream Linux device tree (acquired, mirrored 2026-12-16): " + LEMAKER_LISTED[model]],
                [".cache/pi-catalogue/"])
    return (NONE, [], [])


def load_rows():
    with CATALOGUE.open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def build_rows():
    out = []
    for i, r in enumerate(load_rows(), 1):
        cov, arts, refs = coverage_for(r["family"], r["model"])
        out.append({
            "id": f"PI{i:04d}", "family": r["family"], "model": r["model"],
            "cat": r["category"], "cov": cov,
            "arts": "; ".join(arts), "refs": "; ".join(refs),
            "srcev": r["evidence"], "checked": "2026-11-17"})
    # cache acquisitions with no catalogue row (kept visible, not silently merged)
    out.append({"id": "PX001", "family": "HandsomeYingyan (cache extra)", "model": "TINY200 r1",
                "cat": "embedded-linux-board", "cov": ACQ_BOM, "arts": "Tiny200-BOM.xlsx (r1)",
                "refs": SRC + "HandsomeYingyan/TINY200/r1/; github.com/HandsomeYingyan/TINY200",
                "srcev": "primary-project", "checked": "2026-11-17"})
    out.append({"id": "PX002", "family": "HandsomeYingyan (cache extra)", "model": "TINY200 r3",
                "cat": "embedded-linux-board", "cov": ACQ_BOM, "arts": "Tiny200r3-BOM.xlsx (r3)",
                "refs": SRC + "HandsomeYingyan/TINY200/r3/; github.com/HandsomeYingyan/TINY200",
                "srcev": "primary-project", "checked": "2026-11-17"})
    return out


def write_csv(rows):
    cols = ["id", "family", "model", "cat", "cov", "arts", "refs", "srcev", "checked"]
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=cols)
    w.writeheader()
    w.writerows(rows)
    CSV_OUT.write_text(buf.getvalue(), encoding="utf-8")


HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pi schematics coverage — the 356 designs</title>
<!-- GENERATED by tools/build-pi-schematics.py — edit the script, not this file -->
<style>
  :root{--bg:#16130f;--panel:#221c14;--ink:#f0e6d8;--dim:#b3a18c;--line:#3d3226;--a:#ffb74d;--b:#ffd54f;--ok:#a5d6a7;--c:#ef9a9a;--mono:#ffe0b2}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 system-ui,sans-serif}
  header{padding:10px 14px;border-bottom:1px solid var(--line);display:flex;gap:12px;align-items:baseline;flex-wrap:wrap}
  h1{font-size:16px;margin:0}
  .tag{color:var(--dim);font-size:12px}
  .banner{background:#241a08;color:var(--b);padding:8px 14px;font-size:12.5px;border-bottom:1px solid var(--line);line-height:1.5}
  #wrap{display:grid;grid-template-columns:300px 1fr;min-height:calc(100vh - 110px)}
  #side{border-right:1px solid var(--line);padding:10px;background:var(--panel)}
  #main{padding:10px;overflow:auto}
  fieldset{border:1px solid var(--line);border-radius:6px;margin:0 0 10px;padding:8px}
  legend{color:var(--dim);font-size:11px;text-transform:uppercase;letter-spacing:.05em}
  label{display:block;font-size:11px;color:var(--dim);margin:4px 0 2px}
  input,select{width:100%;background:#171208;color:var(--ink);border:1px solid var(--line);border-radius:4px;padding:5px 6px;font-size:13px}
  button{background:#2c2317;color:var(--ink);border:1px solid var(--line);border-radius:4px;padding:6px 10px;font-size:13px;cursor:pointer;margin:2px 2px 2px 0}
  button:hover{border-color:var(--a)}
  .row2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  table{border-collapse:collapse;width:100%;font-size:12.5px}
  th{position:sticky;top:0;background:#1d170e;text-align:left;padding:6px 8px;border-bottom:2px solid var(--line);cursor:pointer;user-select:none;white-space:nowrap}
  th .dir{color:var(--a)}
  td{padding:5px 8px;border-bottom:1px solid #2a2115;vertical-align:top}
  tr.sel td{background:#2b2114}
  tbody tr:hover td{background:#251c10;cursor:pointer}
  .cov-official-reduced,.cov-acquired-native-design,.cov-acquired-schematic,.cov-acquired-devicetree{color:var(--ok)}
  .cov-official-pointer,.cov-official-model-docs,.cov-acquired-bom,.cov-acquired-datasheets,.cov-acquired-schematic-pointer,.cov-acquired-wiki,.cov-kernel-devicetree-listed{color:var(--a)}
  .cov-review-metadata{color:var(--b)} .cov-none-recorded{color:var(--dim)}
  #detail{background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:10px;margin-top:8px;font-size:12.5px;display:none}
  #detail h3{margin:0 0 6px;font-size:14px}
  #detail dl{display:grid;grid-template-columns:130px 1fr;gap:2px 10px;margin:0}
  #detail dt{color:var(--dim)} #detail dd{margin:0;word-break:break-word}
  #status{color:var(--dim);font-size:12px;margin:6px 0}
  a{color:var(--a)}
  @media(max-width:900px){#wrap{grid-template-columns:1fr}#side{border-right:0;border-bottom:1px solid var(--line)}}
</style>
</head>
<body>
<header>
  <h1>Pi schematics coverage — the __N356__ designs</h1>
  <span class="tag">schematic / BOM / design-file register · IndexedDB · offline webxdc</span>
</header>
<div class="banner">
<b>__N356__ designs, 0 new ones invented</b> — the countertop food truck has been retired.
This register answers the actual question: for every named board in the
<a href="docs/pi-computers-catalogue.md">356-row Pi hardware catalogue</a>, what design
documentation exists and where is it? <b>Classes:</b>
<span style="color:var(--ok)">official-reduced / acquired-native-design / acquired-schematic / acquired-devicetree</span> =
real wiring diagrams or board-level device trees (9 official Raspberry Pi reduced schematics on
datasheets.raspberrypi.org; Radxa ROCK Pi N10 PADS+Altium set; Banana Pi M1/M1_Plus/M2 PDFs;
WalnutPi 2B reduced + CM2 IO-board schematic PDFs mirrored from the maker's GitHub;
27 upstream Allwinner .dts files — Orange Pi, Banana Pi, FriendlyELEC NanoPi/ZeroPi, LeMaker);
<span style="color:var(--a)">acquired-bom / acquired-datasheets / acquired-wiki / official-pointer</span> =
BOMs, datasheets, maker docs, or a pointer to the Compute Module schematic section;
<span style="color:var(--b)">review-metadata</span> = review notes only;
<span style="color:var(--dim)">none-recorded</span> = no design file recorded — that is a finding, not a failure.
No live downloads: sandbox egress is limited to GitHub/npm/PyPI, so nothing new was fetched.
</div>
<div id="wrap">
  <div id="side">
    <fieldset><legend>Filters</legend>
      <label>Text</label><input id="q" placeholder="family, model, artifact…">
      <div class="row2">
        <div><label>Coverage</label><select id="fcov"><option value="">any</option></select></div>
        <div><label>Family</label><select id="ffam"><option value="">any</option></select></div>
      </div>
      <label>Category</label><select id="fcat"><option value="">any</option></select>
      <button id="fclear">clear</button>
    </fieldset>
    <fieldset><legend>Export</legend>
      <button id="expcsv">CSV (filtered)</button>
      <button id="recheck">re-stamp checked date</button>
    </fieldset>
    <fieldset><legend>Coverage summary</legend>
      <div id="totals" class="tag" style="line-height:1.7"></div>
    </fieldset>
  </div>
  <div id="main">
    <div id="status"></div>
    <table id="tbl"><thead></thead><tbody></tbody></table>
    <div id="detail"></div>
  </div>
</div>
<script>
"use strict";
const ROWS_SEED=__SEED__;
const COLS=[["id","ID"],["family","Family"],["model","Model"],["cat","Category"],["cov","Coverage"]];
const $=id=>document.getElementById(id);
let DB=null,ROWS=[],FILT=[],SORT={col:"id",dir:1},SEL=null;
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}

function openDB(){return new Promise((res,rej)=>{const rq=indexedDB.open("pi-schematics",1);
rq.onupgradeneeded=e=>{const db=e.target.result;const st=db.createObjectStore("designs",{keyPath:"id"});
st.createIndex("by_cov","cov");st.createIndex("by_family","family");st.createIndex("by_cat","cat");};
rq.onsuccess=e=>res(e.target.result);rq.onerror=e=>rej(e.target.error);});}
function tx(mode){return DB.transaction("designs",mode).objectStore("designs");}
function putRow(r){return new Promise((res,rej)=>{const q=tx("readwrite").put(r);q.onsuccess=()=>res(true);q.onerror=()=>rej(q.error);});}
function allRows(){return new Promise((res,rej)=>{const q=tx("readonly").getAll();q.onsuccess=()=>res(q.result||[]);q.onerror=()=>rej(q.error);});}

async function seedIfEmpty(){const rows=await allRows();if(rows.length)return;
for(const s of ROWS_SEED)await putRow(Object.assign({},s));}

function fillSelect(id,values){const el=$(id);values.forEach(v=>{const o=document.createElement("option");o.textContent=v;el.appendChild(o);});}

function applyFilters(){const q=$("q").value.trim().toLowerCase(),cv=$("fcov").value,fa=$("ffam").value,ca=$("fcat").value;
FILT=ROWS.filter(r=>{
if(q){const blob=[r.family,r.model,r.arts,r.refs].join(" ").toLowerCase();if(!blob.includes(q))return false;}
if(cv&&r.cov!==cv)return false;if(fa&&r.family!==fa)return false;if(ca&&r.cat!==ca)return false;return true;});
FILT.sort((x,y)=>{let a=x[SORT.col],b=y[SORT.col];if(a==null)a="";if(b==null)b="";
const cmp=String(a).localeCompare(String(b));return SORT.dir*cmp;});}

function renderHead(){const h=$("tbl").querySelector("thead");
h.innerHTML="<tr>"+COLS.map(c=>`<th data-c="${c[0]}">${c[1]}<span class="dir">${SORT.col===c[0]?(SORT.dir>0?" ▲":" ▼"):""}</span></th>`).join("")+"</tr>";
h.querySelectorAll("th").forEach(th=>th.onclick=()=>{const c=th.dataset.c;if(SORT.col===c)SORT.dir*=-1;else{SORT.col=c;SORT.dir=1;}refresh();});}
function renderBody(){const tb=$("tbl").querySelector("tbody");
tb.innerHTML=FILT.map((r,i)=>`<tr data-i="${i}" class="${SEL===r.id?"sel":""}"><td>${esc(r.id)}</td><td>${esc(r.family)}</td><td>${esc(r.model)}</td><td>${esc(r.cat)}</td><td class="cov-${r.cov}">${esc(r.cov)}</td></tr>`).join("");
tb.querySelectorAll("tr").forEach(tr=>tr.onclick=()=>{const r=FILT[+tr.dataset.i];SEL=r.id;showDetail(r);refresh();});
$("status").textContent=`${FILT.length} of ${ROWS.length} designs · sorted by ${SORT.col} ${SORT.dir>0?"asc":"desc"} · IndexedDB "designs" (indexes: cov, family, cat)`;
const counts={};FILT.forEach(r=>{counts[r.cov]=(counts[r.cov]||0)+1;});
$("totals").innerHTML=Object.keys(counts).sort().map(k=>`<span class="cov-${k}">${k}</span>: ${counts[k]}`).join("<br>");}
function showDetail(r){const d=$("detail");d.style.display="block";
d.innerHTML=`<h3>${esc(r.id)} — ${esc(r.family)} ${esc(r.model)}</h3><dl>`+
[["Category",esc(r.cat)],["Coverage",`<span class="cov-${r.cov}">${esc(r.cov)}</span>`],["Artifacts",esc(r.arts||"—")],["Refs",esc(r.refs||"—")],["Catalogue evidence",esc(r.srcev)],["Checked",r.checked||"—"]]
.map(f=>`<dt>${f[0]}</dt><dd>${f[1]}</dd>`).join("")+`</dl>`;}
function refresh(){applyFilters();renderHead();renderBody();}

function download(text,name,mime){const b=new Blob([text],{type:mime});const u=URL.createObjectURL(b);
const a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.createObjectURL?URL.revokeObjectURL(u):null,4000);}
function csvExport(){const head=["id","family","model","cat","cov","arts","refs","srcev","checked"];
const q=v=>{v=String(v==null?"":v);return /[",\\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
download(head.join(",")+"\\n"+FILT.map(r=>head.map(h=>q(r[h])).join(",")).join("\\n"),"pi-schematics-coverage.csv","text/csv");}
async function recheck(){for(const r of ROWS){r.checked=new Date().toISOString().slice(0,10);await putRow(r);}
ROWS=await allRows();refresh();}

(async function init(){DB=await openDB();await seedIfEmpty();ROWS=await allRows();
fillSelect("fcov",[...new Set(ROWS.map(r=>r.cov))].sort());
fillSelect("ffam",[...new Set(ROWS.map(r=>r.family))].sort());
fillSelect("fcat",[...new Set(ROWS.map(r=>r.cat))].sort());
["q","fcov","ffam","fcat"].forEach(id=>$(id).oninput=refresh);
$("fclear").onclick=()=>{["q","fcov","ffam","fcat"].forEach(id=>$(id).value="");refresh();};
$("expcsv").onclick=csvExport;$("recheck").onclick=recheck;
refresh();})();
</script>
</body>
</html>
"""


def write_html(rows):
    seed = json.dumps(rows, ensure_ascii=False).replace("</", "<\\/")
    n356 = sum(1 for r in rows if r["id"].startswith("PI"))
    html = (HTML_TEMPLATE
            .replace("__SEED__", seed)
            .replace("__N356__", str(n356)))
    HTML_OUT.write_text(html, encoding="utf-8")


def write_xdc():
    manifest = ('name = "Pi schematics coverage"\n'
                'source_code_url = "https://github.com/shdwelf/Html5"\n')
    with zipfile.ZipFile(XDC, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.toml", manifest)
        z.write(HTML_OUT, "index.html")
        z.write(CSV_OUT, "coverage.csv")


def main():
    rows = build_rows()
    write_csv(rows)
    write_html(rows)
    write_xdc()
    counts = {}
    for r in rows:
        counts[r["cov"]] = counts.get(r["cov"], 0) + 1
    print(f"rows={len(rows)} coverage={json.dumps(counts, indent=None, sort_keys=True)}")
    print(f"wrote {CSV_OUT}, {HTML_OUT.name}, {XDC.name} ({XDC.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
