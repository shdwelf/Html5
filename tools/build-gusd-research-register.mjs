#!/usr/bin/env node
/** Restore the school guide's missing citation register; never fetch or invent captures. */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const guidePath = "docs/glendora-unified-records-guide-2026-11-17.md";
const outputPath = "docs/research/gusd-2026-11-17/source-register.json";
// Bounded editorial projections of the existing draft, not new source visits.
const NOTES = {
  G01: ["official district route", "Draft reports 2026–27 universal meals and the district's MealViewer link.", "Current-facing program, not a 1990s menu or a personal meal record."],
  G02: ["district-linked menu directory", "Draft lists elementary, Goddard, GHS and other district menu choices.", "Directory membership does not supply attendance or daily historical meals."],
  G03: ["published elementary menu view", "Draft transcribes selected November 2026 breakfast entries; elementary schools share one entry.", "Lunch was not selected; missing menu entries are not proof of school closure. Not Sellers-specific historical evidence."],
  G04: ["published middle-school menu view", "Draft transcribes Goddard's 2 November 2026 breakfast choices.", "Not a lunch view, proof of actual service/consumption, or a 1990s menu."],
  G05: ["published high-school menu view", "Draft transcribes GHS's 2 November 2026 breakfast choices.", "Not a lunch view or a historical personal record."],
  G06: ["district-linked nutrition website", "Draft records the universal-meal explanation, extras distinction and department contact route.", "Reconfirm contacts; no inquiry was sent. Present policy cannot establish childhood prices."],
  G07: ["official district calendar", "Draft records November 2026 conferences, early-out days, Veterans Day and Thanksgiving break.", "A calendar is a schedule, not food-service or individual attendance evidence. m=10 is labeled November by this site."],
  G08: ["official school calendar", "Draft reports inspecting the Sellers November 2026 calendar; no PTA-labelled entry was noted.", "Bounded month/page observation, not proof no PTA meeting exists."],
  G09: ["official school calendar", "Draft reports inspecting the Goddard November 2026 calendar; no PTA-labelled entry was noted.", "Not a complete association schedule or historical calendar collection."],
  G10: ["official school calendar", "Draft reports GHS November 2026 dates, including the 11 November holiday.", "No PTA entry is not proof of cancellation; compare the separate PTA schedule and confirm with the unit."],
  G11: ["official board schedule", "Draft records 2026 board meeting time/place and a 14 December date.", "Not confirmation this is the next meeting or that a scheduled meeting will occur unchanged; check its agenda."],
  G12: ["official linked public portal", "Draft records a Diligent board portal and its public record-request route.", "Portal availability does not establish complete historical holdings or a legal entitlement; no request was submitted."],
  G13: ["published board agenda", "Draft identifies a 9 November 2026 agenda with closed/open session times.", "Agenda only; signed minutes and all attachments were not inspected, and recommendations are not assumed adopted."],
  G14: ["application shell / access limitation", "Draft reports BoardDocs returned a loading application rather than readable meeting contents.", "No meeting-content or absence finding is supported by that shell."],
  G15: ["partial archive-navigation reading", "Draft reports the first chunk of the district's 2020 archive navigation was read.", "Not all years or linked PDFs were inspected; no complete archive claim."],
  G16: ["archived official calendar", "Draft records the adopted 2000–01 board calendar, regular time/place and two Tuesday exceptions.", "Capture date is not the date of every listed meeting; scheduled dates do not prove occurrence."],
  G17: ["archived official minutes", "Draft records 12 June 2000 minutes, approved 26 June, mentioning Goddard activities and planned Moka travel.", "Not personal attendance or a travel roster; June 2000 evidence is not silently moved into a childhood window."],
  G18: ["archived school activities calendar", "Draft transcribes October 1999–June 2000 AstroCamp/CIMI/OSS preparation, Catalina Camp and council/PTA labels.", "Schedules, not attendance or trip approvals. CIMI campus/operator, an expansion of OSS, and author's participation are not established."],
  G19: ["archived school calendar", "Draft records Goddard May 2001 school-site council and PTA board dates.", "Calendar entries are not minutes or proof of membership/attendance."],
  G20: ["archived school calendar", "Draft records June 2001 yearbook distribution, a pending Olvera Street trip, picnics and PTA board meeting.", "Keep the pending qualifier; not proof the trip occurred or anyone attended."],
  G21: ["archived school information", "Draft retains the period Goddard general-information route as context.", "No personal education record or a complete historical school-site capture is claimed."],
  G22: ["archived PTA page", "Draft records a 2001 Goddard PTA committee structure including historian/newsletter/MOKA roles.", "Not meeting minutes; ambiguous column-to-person mappings were not republished as a roster."],
  G23: ["archived school calendar", "Draft records a 14 June 2000 GHS graduation at Citrus College and a 2 June yearbook-signing party.", "Not the 2001 commencement, the exact stadium, or evidence of the author's attendance."],
  G24: ["archived school ASB page", "Draft uses a September 1999 capture for school student-government context.", "ASB, school-site council, PTA council and district trustees remain distinct; no personal office is established."],
  G25: ["archived calendar / undated body", "Draft retains a December 1999 Sellers capture whose body omits a year.", "Capture timestamp alone cannot assign an omitted calendar year or authenticate every listed event."],
  G26: ["official publication/contact page", "Draft records GHS Yearbook/Tartan Shield routes and the listed yearbook adviser contact.", "Reconfirm assignments before contact; not a historical yearbook or proof of any named student's page."],
  G27: ["school-linked yearbook website", "Draft reports current purchase/senior-submission information.", "Not a historical full-text archive; no complete period yearbook was inspected."],
  G28: ["student newspaper issue index", "Draft reports 2020–21 through 2023–24 index material and unavailable embeds.", "Individual issues were not inspected; student newspaper and yearbook are separate publications."],
  G29: ["dated PTA newsletter", "Draft cites Sellers Sez May 2024 pp. 5 and 7 for a 112-page yearbook and a planned grade-four field trip.", "Publication reference/plan, not a complete yearbook, completed excursion or a 1990s practice."],
  G30: ["dated PTA newsletter", "Draft cites October 2022 Sellers Sez p. 12 for yearbook-photo solicitation and the dated PTA meeting listing.", "Historical newsletter, not current officers or archive access; solicitation is not an inspected yearbook."],
  G31: ["official school PTA schedule", "Draft records a published 2026–27 GHS PTA schedule, time and staff-lounge venue.", "Not confirmed with the unit; the 11 November holiday conflict is retained rather than resolved by guesswork."],
  G32: ["official school PTA route", "Draft records Goddard's school-calendar/PTA route and listed activities.", "Undated membership/officer text and older attachments do not establish a current meeting schedule."],
  G33: ["PTA district directory", "Draft distinguishes Glendora, Glendale and Charter Oak councils and lists GUSD units under Glendora.", "Geographic/organizational directory, not meeting minutes or personal membership."],
  G34: ["official program context", "Draft records LACOE's grade-five/six residential outdoor-education description and history.", "Does not identify a Glendora cohort, a childhood trip or the author's attendance."],
  G35: ["operator program history", "Draft records the AstroCamp pilot, Idyllwild relocation and CIMI Cherry Cove operational range.", "Program existence is not a personal itinerary; CIMI Cherry Cove and BSA Camp Cherry Valley are different operators/sites."],
  G36: ["retrospective lodge history", "Draft records the Ta Tanka/San Gabriel Valley and Tribe of Torqua/Camp Cherry Valley research route.", "Retrospective organizational account, not the author's lodge/chapter/induction or proof the lodge is currently fifty years old."],
  G37: ["unit-authored troop history", "Draft records Troop 483's history, council context and the stated 1980–97 Scoutmaster period.", "A remembered person/trail is a lead, not proof of troop membership or activity date."],
  G38: ["unit-authored joining information", "Draft quotes Pack 490's qualified third-Friday/rotating-venue meeting pattern.", "Not a verified next meeting or venue; linked 2026–27 documents/event calendar were not opened."],
  G39: ["unit-authored organization information", "Draft records Pack 490's Glendora/Rotary context and broad school intake.", "A school-served list is not the author's unit or proof a school chartered it."],
  G40: ["search lead / live record not found", "Draft reports a Pack 490 announcement snippet and a live record-not-found response.", "Snippet year was not established; not a current meeting or corroborated school sponsorship finding."],
  G41: ["dated organization magazine article", "Draft records a 30 August 2019 Troop 491 garden project at Sellers.", "Later school/service connection only; not the author's involvement or a claim about Troop 483/Pack 490."],
  G42: ["official library/archive route", "Draft records the city's Community Archive & History navigation.", "A route to holdings is not an inspected item or a complete collection."],
  G43: ["library archive collection index", "Draft records Cookbooks 1976–2015, 2405 pages, with inconsistent latest-year/range interface text.", "Collection metadata, not identification of a Sellers cookbook or proof of complete coverage."],
  G44: ["human-verification gate", "Draft reports the Cookbooks search stopped at a human-verification page.", "No challenge bypassed, cookbook item opened, or historical issue inspected; a gated lookup is not negative evidence."],
  G45: ["official civic meeting information", "Draft records the city's general council meeting pattern and address.", "Not GUSD board or PTA business; check actual agendas for changes/cancellations."],
  G46: ["official civic document route", "Draft retains the city's document/history navigation as an archival route.", "No complete historical document series or school-governance finding is claimed."],
  G47: ["older district program handbook", "Draft notes a revised-1.12.23 childcare handbook containing a 3.25-dollar lunch passage.", "Program-specific/stale passage, not today's district-wide meal policy or a 1990s price."],
  G48: ["dated adopted board minutes", "Draft cites section 4.2 of adopted 13 November 2023 minutes for an in-house Sellers TK/K visit.", "Not a bus excursion, 1990s trip, personal attendance or evidence that every agenda item passed."],
  G49: ["carried-forward catalog/limited-preview lead", "Draft carries forward an earlier Classmates 2001 GHS yearbook listing/limited-preview finding.", "Not freshly rechecked or a complete volume; no named page or commencement date/venue is established."],
  G50: ["archived district school directory", "Draft uses the period district directory to connect the archived Sellers school route.", "Directory/capture context only, not attendance or authentication of every linked page."],
  G51: ["archived district school directory", "Draft uses the period district directory to connect the archived Goddard school route.", "Directory/capture context only; do not backdate 1999–2001 activities into an assumed 1993–95 window."],
  G52: ["archived district school directory", "Draft uses the period district directory to connect the archived GHS school route.", "Not the author's graduation program, complete yearbook, or proof of event attendance."],
};

export function buildGusdResearchRegister({ check = false } = {}) {
  const guide = readFileSync(resolve(ROOT, guidePath), "utf8");
  const references = [...guide.matchAll(/^\[(G\d{2})\]:\s+(https:\/\/\S+)\s+"([^"]+)"$/gm)];
  if (references.length !== 52 || new Set(references.map(([, id]) => id)).size !== 52) throw new Error("School guide must retain its 52 distinct source references");
  const sources = references.map(([, id, url, title]) => {
    if (!NOTES[id]) throw new Error("Missing bounded source note: " + id);
    const [kind, draftObservation, limit] = NOTES[id];
    const capture = url.match(/^https:\/\/web\.archive\.org\/web\/(\d{14})\//)?.[1];
    return { id, title, url, kind, ...(capture ? { resolvedCaptureAsLabeled: capture } : {}),
      evidenceStatus: "Reconstructed from the retained guide; not independently refetched in this completion pass", draftObservation, limit };
  });
  const register = {
    schema: "gusd-research-register/1", referenceDate: "2026-11-17",
    provenance: {
      kind: "citation-and-reading-limit reconstruction", input: guidePath,
      sha256: createHash("sha256").update(guide).digest("hex"),
      acquisitionTimestamp: null,
      limitation: "The earlier draft reports page readings but retained no raw captures or authenticated acquisition timestamps. This generated register indexes those reported observations; its hash authenticates local integrity only, not the source pages or their present contents. No new source fetch is performed by this builder.",
    },
    privacy: "Public research leads only. No school attendance, personal trip, council membership, Scouting affiliation or yearbook appearance is established. No contact, private-app access, record request or calendar import performed.",
    sources,
  };
  const content = JSON.stringify(register, null, 2) + "\n";
  const output = resolve(ROOT, outputPath);
  if (check) {
    if (readFileSync(output, "utf8") !== content) throw new Error("School source register is stale; run node tools/build-gusd-research-register.mjs");
  } else { mkdirSync(dirname(output), { recursive: true }); writeFileSync(output, content); }
  return register;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const register = buildGusdResearchRegister({ check: process.argv.includes("--check") });
  console.log(`School guide source register: ${register.sources.length} bounded draft references; no network access.`);
}
