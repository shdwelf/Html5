/** Datum-aware, offline survey-register logic. No DOM, THREE, or network. */
export const SURVEY_AGENCIES = Object.freeze({
  ngs: { label: "Coast & Geodetic / National Geodetic Survey", short: "CGS / NGS", color: "#f5c66d", shape: "circle" },
  usgs: { label: "U.S. Geological Survey marks", short: "USGS", color: "#7fe0b0", shape: "triangle" },
  other: { label: "County / other agency marks", short: "County / other", color: "#96cfff", shape: "square" },
});

export const SURVEY_DISPLAY_WARNING = "Cartographic glyphs are enlarged and draped on the viewer's terrain, which can be synthetic. Published orthometric heights are attributes, NOT glyph elevations or terrain calibration. Native NAD 83 positions are not transformed to WGS 84 or a common epoch. Not for surveying, navigation, property boundaries, or excavation; call 811.";

const agencyNames = {
  CGS: "U.S. Coast & Geodetic Survey (predecessor of NOAA NGS)",
  NGS: "NOAA National Geodetic Survey",
  USGS: "U.S. Geological Survey",
  "CA-037": "Los Angeles County, California (CA-037)",
  LACFCD: "Los Angeles County Flood Control District (LACFCD)",
};
const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const fold = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Convert source DMS without adding decimal precision to the displayed source. */
export function surveyDmsToDegrees(text, axis) {
  const m = /^(\d{1,3})\s+(\d{1,2})\s+(\d+(?:\.\d*)?)\s*\(([NSEW])\)$/.exec(text.trim());
  if (!m) throw new Error(`Invalid survey DMS: ${text}`);
  const [, d, minutes, seconds, hemisphere] = m;
  const limit = axis === "lat" ? 90 : axis === "lon" ? 180 : null;
  if (limit === null || !(axis === "lat" ? "NS" : "EW").includes(hemisphere)
      || +minutes >= 60 || +seconds >= 60 || +d > limit
      || (+d === limit && (+minutes !== 0 || +seconds !== 0))) {
    throw new Error(`Out-of-range survey ${axis}: ${text}`);
  }
  return (+d + +minutes / 60 + +seconds / 3600) * ("SW".includes(hemisphere) ? -1 : 1);
}

function historyDate(raw) {
  if (raw === "UNK") return null;
  if (/^\d{4}$/.test(raw)) return raw; // year precision stays a year
  if (!/^\d{8}$/.test(raw)) throw new Error(`Invalid survey history date: ${raw}`);
  const iso = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== iso) throw new Error(`Invalid survey history date: ${raw}`);
  return iso;
}

/** A review cutoff is explicit; a source header or unknown fetch time cannot replace it. */
function surveyHistoryCutoff(meta) {
  const cutoff = meta.historyCutoffDate;
  if (typeof cutoff !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(cutoff)) throw new Error("Missing or invalid survey history cutoff");
  const date = new Date(`${cutoff}T00:00:00Z`);
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== cutoff) throw new Error("Invalid survey history cutoff date");
  return cutoff;
}

/** Parse SELECTED NGS lines, never superseded unstarred coordinates. Fail closed. */
export function parseSurveyExcerpt(entry, meta = {}) {
  const cutoff = surveyHistoryCutoff(meta);
  const { pid, lines } = entry;
  if (!/^[A-Z]{2}\d{4}$/.test(pid) || !Array.isArray(lines) || !lines.length) throw new Error("Invalid survey excerpt identity");
  for (const line of lines) {
    if (typeof line !== "string" || !line.startsWith(` ${pid}`)) throw new Error(`Mixed PID/source line for ${pid}`);
  }
  const raw = lines.join("\n");
  const prefix = `^\\s*${pid}`;
  const field = (name) => raw.match(new RegExp(`${prefix}\\s+${escapeRx(name)}\\s*-\\s*(.+)$`, "m"))?.[1].trim() ?? null;
  const monument = (name) => raw.match(new RegExp(`${prefix}_${escapeRx(name)}:\\s*(.+)$`, "m"))?.[1].trim() ?? null;
  const position = raw.match(new RegExp(`${prefix}\\*\\s+(.+?)\\s+POSITION-\\s*(\\d{1,3}\\s+\\d{1,2}\\s+[\\d.]+\\s*\\([NS]\\))\\s+(\\d{1,3}\\s+\\d{1,2}\\s+[\\d.]+\\s*\\([EW]\\))\\s+([A-Z0-9_ ]+)\\s*$`, "m"));
  if (!position) throw new Error(`${pid}: missing current, datum-qualified position`);
  const [, horizontalDatum, latitudeDms, longitudeDms, positionMethodRaw] = position;
  const positionMethod = positionMethodRaw.trim();
  if (!["ADJUSTED", "HD_HELD1", "HD_HELD2", "SCALED", "NO CHECK", "NO_CHECK"].includes(positionMethod)) {
    throw new Error(`${pid}: unknown position method ${positionMethod}`);
  }
  const epoch = raw.match(new RegExp(`${prefix}\\*\\s+${escapeRx(horizontalDatum)}\\s+EPOCH\\s*-\\s*(\\d{4}\\.\\d+)\\s*$`, "m"))?.[1] ?? null;
  const height = raw.match(new RegExp(`${prefix}\\*\\s+(.+?)\\s+ORTHO HEIGHT\\s*-\\s*(-?\\d+(?:\\.\\d*)?)\\s+\\(([^)]+)\\)\\s+(-?[\\d.]+)\\s+\\(feet\\)\\s+([A-Z0-9 =_-]+)\\s*$`, "m"));
  if (!height) throw new Error(`${pid}: missing current, datum-qualified orthometric height`);
  const [, verticalDatum, heightPublished, heightQualifier, heightFeetPublished, heightMethodRaw] = height;
  const heightMethod = heightMethodRaw.trim();
  if (!["VERTCON3", "VERTCON", "SCALED", "READJUSTED", "ADJUSTED", "LEVELING", "GPS OBS", "H=h-N", "ADJ UNCH", "POSTED", "VERT ANG"].includes(heightMethod)) {
    throw new Error(`${pid}: unknown height method ${heightMethod}`);
  }
  const history = [...raw.matchAll(new RegExp(`${prefix}\\s+HISTORY\\s*-\\s*(\\d{4}|\\d{8}|UNK)\\s+(MONUMENTED|GOOD|POOR|MARK NOT FOUND|DESTROYED|DISTURBED|NOT FOUND)\\s+(\\S+)\\s*$`, "gm"))]
    .map((m) => ({ date: historyDate(m[1]), sourceDate: m[1], condition: m[2], by: m[3] }));
  if (!history.length) throw new Error(`${pid}: missing provenance/history`);
  for (const event of history) {
    if (event.date && event.date > cutoff) throw new Error(`${pid}: future mark history ${event.date} after review cutoff ${cutoff}`);
  }
  const setting = history.find((event) => event.condition === "MONUMENTED");
  const settingCode = setting?.by ?? null;
  const agencyFamily = entry.agencyFamily ?? (settingCode === "USGS" ? "usgs" : ["CGS", "NGS"].includes(settingCode) ? "ngs" : "other");
  if (!SURVEY_AGENCIES[agencyFamily]) throw new Error(`${pid}: invalid agency classification`);
  if (entry.agencyFamily && !entry.agencyBasis) throw new Error(`${pid}: attribution override needs an evidence note`);
  const stateCounty = field("STATE/COUNTY");
  const name = field("DESIGNATION");
  if (!name || !stateCounty?.includes("/") || !monument("MARKER") || !monument("SETTING")) throw new Error(`${pid}: incomplete source identity/monumentation`);
  const [state, county] = stateCounty.split("/");
  const recoveries = history.filter((event) => event.condition !== "MONUMENTED");
  // History is retained in source order. Select the latest dated recovery, not
  // a stamped year, retrieval clock, satellite-suitability note or UNK setting.
  const lastRecovery = recoveries.filter((event) => event.date).sort((a, b) => a.date.localeCompare(b.date)).at(-1) ?? null;
  const orderInherited = /vertical order pertains to the NGVD 29 superseded value/.test(raw);
  const scaledAccuracy = raw.match(/\(\+\/-\s*(\d+(?:\.\d+)?) meters Scaled\)/)?.[1];
  const positionAccuracyM = positionMethod === "HD_HELD1" ? 3 : positionMethod === "HD_HELD2" ? 10
    : positionMethod === "SCALED" && scaledAccuracy ? +scaledAccuracy : null;
  return {
    pid, name, state, county, locality: entry.locality ?? "", quad: field("USGS QUAD"),
    lat: surveyDmsToDegrees(latitudeDms, "lat"), lon: surveyDmsToDegrees(longitudeDms, "lon"),
    latitudeDms: latitudeDms.trim(), longitudeDms: longitudeDms.trim(),
    horizontalDatum: horizontalDatum.trim(), epoch, positionMethod, positionAccuracyM,
    horizontalOrder: field("HORZ ORDER"), verticalDatum: verticalDatum.trim(),
    heightM: Number(heightPublished), heightPublished, heightFeetPublished, heightMethod,
    heightQualifier: heightQualifier === "meters" ? null : heightQualifier,
    verticalOrder: field("VERT ORDER"), verticalOrderInherited: orderInherited,
    marker: monument("MARKER"), setting: monument("SETTING"), specificSetting: monument("SP_SET"),
    stamping: monument("STAMPING"), logo: monument("MARK LOGO"),
    stability: [monument("STABILITY"), raw.match(new RegExp(`${prefix}\\+STABILITY:\\s*(.+)$`, "m"))?.[1]?.trim()].filter(Boolean).join(" "),
    settingCode, settingDate: setting?.date ?? null,
    settingAgency: entry.agencyFamily ? "Unresolved; see attribution evidence" : (agencyNames[settingCode] ?? settingCode ?? "Not established"),
    agencyFamily, agencyBasis: entry.agencyBasis ?? "Classification follows the MONUMENTED history row, not the datasheet custodian, quad name, stamping year, or latest recovery agency.",
    history, lastRecovery, condition: lastRecovery?.condition ?? "NO DATED RECOVERY",
    notes: entry.notes ?? [], sourceExcerpt: raw,
    sourceUrl: `https://www.ngs.noaa.gov/cgi-bin/ds_mark.prl?PidBox=${pid}`,
    referenceDate: meta.referenceDate ?? null, recordedOn: meta.recordedOn ?? null,
    acquisitionTimestamp: meta.acquisitionTimestamp ?? null, sourceReportedDate: meta.sourceReportedDate ?? null,
  };
}

export function buildSurveyRegister(bundle) {
  if (bundle.schemaVersion !== 1 || !Array.isArray(bundle.records)) throw new Error("Unknown survey-register schema");
  surveyHistoryCutoff(bundle);
  const seen = new Set();
  return bundle.records.map((entry) => {
    if (seen.has(entry.pid)) throw new Error(`Duplicate survey PID ${entry.pid}`);
    seen.add(entry.pid);
    return parseSurveyExcerpt(entry, bundle);
  });
}

export function surveyPositionLabel(mark) {
  if (mark.positionMethod === "ADJUSTED") return `ADJUSTED${mark.horizontalOrder ? ` · order ${mark.horizontalOrder}` : " · accuracy not stated in excerpt"}`;
  if (mark.positionMethod === "SCALED") return `SCALED from map${mark.positionAccuracyM !== null ? ` · ≈ ±${mark.positionAccuracyM} m` : " · approximate"}`;
  if (mark.positionAccuracyM !== null) return `${mark.positionMethod} · ≈ ±${mark.positionAccuracyM} m`;
  return `${mark.positionMethod} · check source quality`;
}

export function filterSurveyMarks(marks, { query = "", agency = "all", position = "all", condition = "all" } = {}) {
  const terms = fold(query).trim().split(/\s+/).filter(Boolean);
  return marks.filter((mark) => {
    if (agency !== "all" && mark.agencyFamily !== agency) return false;
    if (position === "adjusted" && mark.positionMethod !== "ADJUSTED") return false;
    if (position === "approximate" && mark.positionMethod === "ADJUSTED") return false;
    if (condition === "good" && mark.condition !== "GOOD") return false;
    if (condition === "not-found" && !["MARK NOT FOUND", "NOT FOUND"].includes(mark.condition)) return false;
    if (condition === "other" && ["GOOD", "MARK NOT FOUND", "NOT FOUND"].includes(mark.condition)) return false;
    const key = fold([mark.pid, mark.name, mark.locality, mark.county, mark.quad, mark.stamping,
      mark.settingAgency, mark.settingCode, SURVEY_AGENCIES[mark.agencyFamily].label].join(" "));
    return terms.every((term) => key.includes(term));
  });
}

export function surveyDetailRows(mark) {
  return [
    ["NGS PID", mark.pid], ["record custodian", "NOAA National Geodetic Survey"],
    ["mark family", SURVEY_AGENCIES[mark.agencyFamily].label], ["setting agency", mark.settingAgency],
    ["MONUMENTED row", `${mark.settingDate ?? "date unknown"} · ${mark.settingCode ?? "not stated"}`],
    ["locality", mark.locality], ["published latitude", mark.latitudeDms], ["published longitude", mark.longitudeDms],
    ["horizontal datum", mark.horizontalDatum], ["coordinate epoch", mark.epoch ?? "Not published; not inferred from realization year"],
    ["position method", surveyPositionLabel(mark)],
    ["orthometric height", `${mark.heightPublished} m · ${mark.heightFeetPublished} ft`],
    ["vertical datum", mark.verticalDatum], ["height method", mark.heightMethod],
    ...(mark.heightQualifier ? [["source qualifier", `${mark.heightQualifier} (not a total current accuracy certification)`]] : []),
    ["vertical order", mark.verticalOrder ? `${mark.verticalOrder}${mark.verticalOrderInherited ? " — applies to SUPERSEDED NGVD 29 height, not NAVD 88" : ""}` : "Not published in selected excerpt"],
    ["marker", mark.marker], ["setting", [mark.setting, mark.specificSetting].filter(Boolean).join(" · ")],
    ["disk stamping", mark.stamping ?? "Not published in selected excerpt"], ["logo text", mark.logo ?? "Not published in selected excerpt"],
    ["stability", mark.stability || "Not published in selected excerpt"],
    ["last dated report", mark.lastRecovery ? `${mark.lastRecovery.date} · ${mark.lastRecovery.condition} · reported by ${mark.lastRecovery.by}` : "No dated recovery; current condition unknown"],
    ["research reference", mark.referenceDate ?? "Not retained"],
    ["excerpt acquisition", mark.recordedOn ?? "Not independently timestamped"],
    ["NGS header date", `${mark.sourceReportedDate ?? "Not retained"} · source-reported metadata; not an observation date`],
  ];
}

export function makeSurveyRecord(mark) {
  const methodNote = mark.heightMethod === "READJUSTED"
    ? "READJUSTED height: older leveling constrained to newer heights in a crustal-motion area; approximate relative to neighboring marks."
    : mark.heightMethod.startsWith("VERTCON")
      ? "VERTCON height: a modeled conversion from the superseded NGVD 29 value, not a fresh NAVD 88 leveling observation."
      : mark.heightMethod === "SCALED" ? "Height SCALED from a topographic map, not precise leveled vertical control." : `Height method as published: ${mark.heightMethod}.`;
  return {
    id: `survey-${mark.pid}`, name: `${mark.name} · ${mark.pid}`, layer: "survey", kind: "survey-mark", tier: "official",
    lon: mark.lon, lat: mark.lat, county: mark.county, survey: mark,
    facts: [mark.agencyBasis, methodNote,
      "Recovery conditions are dated third-party/agency reports, not proof the mark exists or is usable today. MARK NOT FOUND does not establish destruction.",
      ...mark.notes, SURVEY_DISPLAY_WARNING],
    sources: [
      { label: `${mark.pid} · official NGS datasheet (online)`, url: mark.sourceUrl },
      { label: "NGS datasheet format and method definitions (online)", url: "https://www.ngs.noaa.gov/DATASHEET/dsdata.pdf" },
      { label: "USGS: survey-marker agencies and missing records (online)", url: "https://libraryguides.usgs.gov/benchmarks/intro" },
    ],
  };
}

/** Not GeoJSON: native NAD 83 coordinates must not be mislabeled WGS 84. */
export function surveyRegisterExport(marks, meta) {
  return {
    type: "datum-aware-survey-register", schemaVersion: 1,
    metadata: meta, warning: SURVEY_DISPLAY_WARNING,
    coordinatePolicy: "Per-record native horizontal datum and epoch; no WGS 84 or epoch transformation applied. Not RFC 7946 GeoJSON.",
    records: marks,
  };
}
