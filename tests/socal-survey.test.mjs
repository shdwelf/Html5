import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as THREE from "../vendor/three.module.min.js";
import { unzipSync } from "../vendor/fflate/index.mjs";
import { SURVEY_META, SURVEY_MARKS } from "../js/socal-survey-data.js";
import { SURVEY_DISPLAY_WARNING, buildSurveyRegister, filterSurveyMarks, makeSurveyRecord, parseSurveyExcerpt, surveyDetailRows, surveyDmsToDegrees, surveyRegisterExport } from "../js/socal-survey-core.js";
import { buildSurveyMarkers } from "../js/socal-survey.js";
import { BBOX } from "../js/socal-subsurface-data.js";
import { project, elevY, elevationAt, scale } from "../js/socal-geo.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(root, rel), "utf8");
const bundleBytes = readFileSync(path.join(root, SURVEY_META.sourceFile));
const bundle = JSON.parse(bundleBytes);
const mark = (pid) => SURVEY_MARKS.find((entry) => entry.pid === pid);
const entry = (pid) => structuredClone(bundle.records.find((row) => row.pid === pid));
const decoder = new TextDecoder();

test("reviewed excerpts deterministically rebuild the 22-record, source-linked register", () => {
  assert.deepEqual(buildSurveyRegister(bundle).sort((a, b) => a.pid.localeCompare(b.pid)), SURVEY_MARKS);
  assert.equal(SURVEY_META.sourceSha256, createHash("sha256").update(bundleBytes).digest("hex"));
  assert.equal(SURVEY_META.count, 22);
  assert.deepEqual(SURVEY_META.agencyCounts, { ngs: 9, usgs: 4, other: 9 });
  const run = spawnSync(process.execPath, ["scripts/build-socal-survey.mjs", "--check"], { cwd: root, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
});

test("each PID has a primary datasheet, native datum, source precision and bounded California coordinates", () => {
  assert.equal(new Set(SURVEY_MARKS.map((row) => row.pid)).size, SURVEY_MARKS.length);
  for (const row of SURVEY_MARKS) {
    assert.equal(row.state, "CA");
    assert.ok(row.lon >= BBOX.lon0 && row.lon <= BBOX.lon1 && row.lat >= BBOX.lat0 && row.lat <= BBOX.lat1, row.pid);
    assert.equal(row.sourceUrl, `https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=${row.pid}`);
    assert.match(row.horizontalDatum, /^NAD 83\(\d{4}\)$/);
    assert.equal(row.verticalDatum, "NAVD 88");
    assert.ok(Number.isFinite(row.heightM));
    assert.equal(row.heightM, Number(row.heightPublished));
    assert.match(row.sourceExcerpt, new RegExp(`${row.pid}\\* NAD 83`));
    assert.equal(row.referenceDate, "2026-11-17");
    assert.equal(row.recordedOn, null, "the reference label is not a retrieval receipt");
    assert.equal(row.acquisitionTimestamp, null);
  }
});

test("DMS conversion preserves hemispheres and rejects invalid values or wrong axes", () => {
  assert.ok(Math.abs(surveyDmsToDegrees("34 09 46.70437(N)", "lat") - 34.16297343611111) < 1e-12);
  assert.ok(Math.abs(surveyDmsToDegrees("117 52 38.93844(W)", "lon") + 117.8774829) < 1e-12);
  assert.equal(surveyDmsToDegrees("0 00 00.(S)", "lat"), -0);
  for (const [text, axis] of [["34 60 00(N)", "lat"], ["34 59 60(N)", "lat"], ["91 00 00(N)", "lat"], ["180 00 01(E)", "lon"], ["34 00 00(W)", "lat"], ["34.5", "lat"]]) {
    assert.throws(() => surveyDmsToDegrees(text, axis));
  }
});

test("unstarred superseded coordinates and mixed-PID excerpts fail closed", () => {
  const withoutCurrent = entry("EV3846");
  withoutCurrent.lines = withoutCurrent.lines.filter((line) => !line.includes("POSITION-"));
  withoutCurrent.lines.push(" EV3846  NAD 27      - 34 09 46.67540(N) 117 52 35.71680(W) AD(       ) 2");
  assert.throws(() => parseSurveyExcerpt(withoutCurrent, bundle), /missing current/);
  const mixed = entry("EV3846");
  mixed.lines.push(" EW1864  HISTORY     - 1890     MONUMENTED       USGS");
  assert.throws(() => parseSurveyExcerpt(mixed, bundle), /Mixed PID/);
  assert.throws(() => buildSurveyRegister({ ...bundle, records: [entry("EV3846"), entry("EV3846")] }), /Duplicate/);
});

test("unsupported position/height methods cannot silently become adjusted control", () => {
  const row = entry("EV3846");
  row.lines = row.lines.map((line) => line.replace(/ADJUSTED$/, "ESTIMATED"));
  assert.throws(() => parseSurveyExcerpt(row, bundle), /unknown position method/);
  const badHeight = entry("EV3846");
  badHeight.lines = badHeight.lines.map((line) => line.replace(/VERTCON3$/, "GUESSED"));
  assert.throws(() => parseSurveyExcerpt(badHeight, bundle), /unknown height method/);
});

test("Glendora C 5 is a county monument, not a GNIS summit or an NGS-set mark", () => {
  const row = mark("EV3846");
  assert.equal(row.name, "GLENDORA C 5");
  assert.equal(row.settingCode, "CA-037");
  assert.equal(row.agencyFamily, "other");
  assert.equal(row.epoch, "1991.35");
  assert.equal(row.heightPublished, "791.8");
  assert.equal(row.lastRecovery.date, "2023-03-28");
  assert.equal(row.condition, "GOOD");
  assert.match(row.notes.join(" "), /reference mark 2/i);
});

test("map-scaled, autonomous and differentially corrected handheld positions keep separate quality", () => {
  assert.equal(mark("EV2469").positionMethod, "SCALED");
  assert.equal(mark("EV2469").positionAccuracyM, 180);
  assert.equal(mark("EV3375").positionMethod, "HD_HELD2");
  assert.equal(mark("EV3375").positionAccuracyM, 10);
  assert.equal(mark("EV3376").positionMethod, "HD_HELD1");
  assert.equal(mark("EV3376").positionAccuracyM, 3);
  assert.equal(mark("EV3846").positionAccuracyM, null, "order SECOND is not invented as a numeric accuracy");
});

test("missing epoch, stamping and setting date remain unknown, never inferred or zero-filled", () => {
  assert.equal(mark("DX5119").epoch, null);
  assert.equal(mark("EV3375").epoch, null);
  assert.equal(mark("GT1813").settingDate, null);
  assert.equal(mark("GT1813").stamping, null);
  assert.equal(mark("EW1863").settingDate, "1956");
  assert.match(mark("EW1863").stamping, /1890/);
  assert.equal(mark("EV9030").settingDate, null, "1969 stamping does not replace UNK history");
});

test("height methods and superseded vertical orders remain explicit", () => {
  assert.equal(mark("EV3375").heightPublished, "180.859");
  assert.equal(mark("EV3375").heightMethod, "READJUSTED");
  assert.match(makeSurveyRecord(mark("EV3375")).facts.join(" "), /crustal-motion/);
  assert.equal(mark("EW7541").heightPublished, "1956.");
  assert.equal(mark("EW7541").heightMethod, "SCALED");
  assert.equal(mark("EW1864").verticalOrderInherited, true);
  assert.match(surveyDetailRows(mark("EW1864")).find(([key]) => key === "vertical order")[1], /SUPERSEDED NGVD 29/);
  assert.match(makeSurveyRecord(mark("EW1864")).facts.join(" "), /modeled conversion/);
});

test("USGS origin, later recovery agencies and ambiguous origin evidence are not conflated", () => {
  assert.equal(mark("EW1864").settingCode, "USGS");
  assert.equal(mark("EW1864").agencyFamily, "usgs");
  assert.equal(mark("EV4031").agencyFamily, "ngs");
  assert.ok(mark("EV4031").history.some((event) => event.by === "USGS"));
  assert.equal(mark("DX4968").agencyFamily, "usgs");
  assert.equal(mark("DX4968").settingCode, "CGS");
  assert.match(mark("DX4968").settingAgency, /Unresolved/);
  assert.match(mark("DX4968").agencyBasis, /USGS logo.*history row says CGS/);
});

test("nearby Whitney PIDs with identical designations are preserved without snapping or jitter", () => {
  const a = mark("GT1811"), b = mark("GT1813"), c = mark("GT1810");
  assert.equal(a.name, b.name);
  assert.notEqual(a.pid, b.pid);
  assert.notEqual(a.lon, b.lon);
  assert.notEqual(a.lat, c.lat);
  assert.equal(a.agencyFamily, "ngs");
  assert.equal(b.agencyFamily, "usgs");
  assert.equal(c.condition, "POOR");
  assert.equal(b.condition, "GOOD");
  assert.equal(b.history.find((event) => event.condition === "POOR").date, "2006-08-20");
});

test("not found is not destruction; undated monumentation is not a GOOD recovery", () => {
  assert.equal(mark("EW1864").condition, "MARK NOT FOUND");
  assert.equal(mark("EW1864").lastRecovery.date, "2007-06-08");
  assert.equal(mark("DX4968").lastRecovery, null);
  assert.equal(mark("DX4968").condition, "NO DATED RECOVERY");
  assert.match(makeSurveyRecord(mark("EW1864")).facts.join(" "), /does not establish destruction/);
});

test("research reference, unknown acquisition, source header and dated recoveries are distinct evidence", () => {
  assert.equal(SURVEY_META.referenceDate, "2026-11-17");
  assert.equal(SURVEY_META.recordedOn, null);
  assert.equal(SURVEY_META.acquisitionTimestamp, null);
  assert.equal(SURVEY_META.sourceReportedDate, "2026-11-29");
  assert.match(SURVEY_META.sourceTimestampNote, /Acquisition timestamp not independently retained/);
  assert.match(SURVEY_META.sourceTimestampNote, /claim are withdrawn/);
  const register = JSON.parse(read("docs/research/socal-survey-2026-11-17/source-register.json"));
  const searchLog = JSON.parse(read("docs/research/socal-survey-2026-11-17/search-log.json"));
  for (const metadata of [register, searchLog]) {
    assert.equal(metadata.referenceDate, SURVEY_META.referenceDate);
    assert.equal(metadata.recordedOn, null);
    assert.equal(metadata.acquisitionTimestamp, null);
  }
  const detail = Object.fromEntries(surveyDetailRows(mark("EW1864")));
  assert.equal(detail["excerpt acquisition"], "Not independently timestamped");
  assert.match(detail["NGS header date"], /source-reported metadata; not an observation date/);
  assert.match(detail["last dated report"], /^2007-06-08/);
  assert.match(read("docs/research/socal-survey-2026-11-17/README.md"), /clock-discrepancy inference are withdrawn/);
});

test("an explicit review cutoff rejects future field reports even with an unknown acquisition or later source header", () => {
  assert.equal(SURVEY_META.historyCutoffDate, "2026-11-17");
  for (const date of ["20261129", "20991231"]) {
    const future = entry("EV3846");
    future.lines.push(` EV3846  HISTORY     - ${date} GOOD             PEAKBG`);
    assert.throws(() => parseSurveyExcerpt(future, bundle), /future mark history/);
  }
  const invalid = entry("EV3846");
  invalid.lines.push(" EV3846  HISTORY     - 20230230 GOOD             PEAKBG");
  assert.throws(() => parseSurveyExcerpt(invalid, bundle), /Invalid survey history date/);
  for (const cutoff of [null, undefined, "", "2026-02-30", "2026-1-17", "not-a-date"]) {
    assert.throws(() => buildSurveyRegister({ ...bundle, historyCutoffDate: cutoff }), /survey history cutoff/);
    assert.throws(() => parseSurveyExcerpt(entry("EV3846"), { ...bundle, historyCutoffDate: cutoff }), /survey history cutoff/);
  }
});

test("PID, localities, agency, position and dated condition filters compose", () => {
  assert.deepEqual(filterSurveyMarks(SURVEY_MARKS, { query: "ev3846" }).map((row) => row.pid), ["EV3846"]);
  assert.equal(filterSurveyMarks(SURVEY_MARKS, { query: "glendora", position: "adjusted" }).length, 1, "only GLENDORA C 5 has an adjusted position among the named Glendora records");
  assert.equal(filterSurveyMarks(SURVEY_MARKS, { agency: "usgs" }).length, 4);
  assert.equal(filterSurveyMarks(SURVEY_MARKS, { agency: "usgs", condition: "not-found" }).length, 1);
  assert.equal(filterSurveyMarks(SURVEY_MARKS, { position: "approximate" }).length, 9);
  assert.equal(filterSurveyMarks(SURVEY_MARKS, { condition: "other" }).length, 2);
  assert.deepEqual(filterSurveyMarks(SURVEY_MARKS, { query: "no-such-mark" }), []);
});

test("export keeps native datum, excerpt and condition provenance without pretending to be WGS 84 GeoJSON", () => {
  const json = JSON.parse(JSON.stringify(surveyRegisterExport([mark("EV3375")], SURVEY_META)));
  assert.equal(json.type, "datum-aware-survey-register");
  assert.match(json.coordinatePolicy, /Not RFC 7946/);
  assert.equal(json.records[0].horizontalDatum, "NAD 83(1986)");
  assert.equal(json.records[0].epoch, null);
  assert.equal(json.records[0].heightMethod, "READJUSTED");
  assert.match(json.records[0].sourceExcerpt, /HD_HELD2/);
  assert.match(json.warning, /synthetic/);
  assert.equal(json.metadata.recordedOn, null);
  assert.equal(json.metadata.acquisitionTimestamp, null);
  assert.equal(json.metadata.sourceReportedDate, "2026-11-29");
  assert.equal(json.metadata.historyCutoffDate, "2026-11-17");
  assert.equal(json.records[0].recordedOn, null);
  assert.match(SURVEY_DISPLAY_WARNING, /NOT glyph elevations/);
});

test("actual THREE glyphs drape on shared terrain and survive filtering, hiding, picking and exaggeration changes", () => {
  const glyphs = buildSurveyMarkers(SURVEY_MARKS);
  assert.equal(glyphs.pickables.length, 22);
  assert.equal(glyphs.byPid.size, 22);
  const row = mark("EV3846");
  const hit = glyphs.byPid.get(row.pid);
  assert.deepEqual([hit.group.position.x, hit.group.position.z], project(row.lon, row.lat));
  assert.equal(hit.group.position.y, elevY(elevationAt(row.lon, row.lat)));
  assert.notEqual(hit.group.position.y, elevY(row.heightM), "no terrain calibration to published mark height");
  glyphs.setFiltered(new Set([row.pid]));
  assert.deepEqual(glyphs.visibleMarks.map((m) => m.pid), [row.pid]);
  assert.equal(glyphs.byPid.get("EW1864").group.visible, false);
  glyphs.root.visible = false;
  assert.deepEqual(glyphs.visibleMarks, []);
  glyphs.root.visible = true;
  const previous = scale.vert;
  try {
    scale.vert = previous + 3;
    glyphs.rebuild();
    assert.equal(hit.group.position.y, elevY(elevationAt(row.lon, row.lat)));
    assert.equal(glyphs.byPid.get("EW1864").group.visible, false, "rebuild retains filtering");
  } finally { scale.vert = previous; glyphs.rebuild(); }
  glyphs.root.updateMatrixWorld(true);
  const center = hit.head.getWorldPosition(new THREE.Vector3());
  const ray = new THREE.Raycaster(center.clone().add(new THREE.Vector3(0, 10, 0)), new THREE.Vector3(0, -1, 0));
  const picked = ray.intersectObjects([hit.head], false)[0];
  assert.equal(picked.object.userData.record.survey.pid, row.pid);
});

test("committed multifile XDC and staging tree carry the exact survey source graph", () => {
  const zip = unzipSync(readFileSync(path.join(root, "socal-subsurface.xdc")));
  const expected = ["js/socal-survey-core.js", "js/socal-survey-data.js", "js/socal-survey.js", "js/socal-subsurface.js", "js/socal-relief.js", "css/socal-subsurface.css"];
  for (const rel of expected) {
    assert.ok(zip[rel], `missing ${rel}`);
    assert.equal(decoder.decode(zip[rel]), read(rel));
    assert.equal(read(`public/apps/socal-subsurface/${rel}`), read(rel));
  }
  const html = decoder.decode(zip["index.html"]);
  assert.match(html, /id="pipSurvey"/);
  assert.match(html, /id="surveyAgency"/);
});

test("SITE-K carries the current survey page, source modules and cache worker", () => {
  const sitek = unzipSync(readFileSync(path.join(root, "sitek.xdc")));
  const socal = unzipSync(readFileSync(path.join(root, "socal-subsurface.xdc")));
  for (const rel of ["socal-subsurface.html", "sw.js", ...Object.keys(socal).filter((name) => /^(?:js|css)\//.test(name))]) {
    assert.ok(sitek[rel], `SITE-K is missing ${rel}`);
    assert.equal(decoder.decode(sitek[rel]), read(rel), `SITE-K contains a stale ${rel}`);
  }
});

test("SITE-K precaches the entire SoCal dependency graph for a fresh offline visit", () => {
  const worker = read("sw.js");
  const cached = new Set([...worker.matchAll(/"\.\/([^"\n]+)"/g)].map((match) => match[1]));
  assert.ok(cached.has("socal-subsurface.html"));
  const zip = unzipSync(readFileSync(path.join(root, "socal-subsurface.xdc")));
  for (const rel of Object.keys(zip).filter((name) => /^(?:js|css)\/|^vendor\/.+\.(?:js|mjs)$/.test(name))) {
    assert.ok(cached.has(rel), `SoCal dependency absent from SITE-K precache: ${rel}`);
  }
});

test("both committed inlined documents and XDC embed the survey register without runtime imports", () => {
  const zip = unzipSync(readFileSync(path.join(root, "socal-subsurface-inlined.xdc")));
  const html = decoder.decode(zip["index.html"]);
  const shim = decoder.decode(zip["webxdc.js"]);
  assert.equal(read("socal-subsurface-inlined.html").replace(`<script>\n${shim}</script>`, '<script src="./webxdc.js"></script>'), html);
  assert.equal(html, read("public/apps/socal-subsurface-inlined/index.html"));
  for (const row of SURVEY_MARKS) assert.ok(html.includes(row.pid), `inlined missing ${row.pid}`);
  for (const rel of ["js/socal-survey-core.js", "js/socal-survey-data.js", "js/socal-survey.js"]) assert.ok(html.includes(rel), `bundle graph omitted ${rel}`);
  assert.match(html, /READJUSTED/);
  assert.match(html, /source-reported metadata; not an observation date/);
  assert.match(html, /Acquisition timestamp not independently retained/);
  assert.doesNotMatch(html, /source\/session clock discrepancy/);
  assert.ok(!/<script[^>]+src=["']https?:/i.test(html));
});
