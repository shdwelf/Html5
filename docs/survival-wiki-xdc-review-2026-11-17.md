# ESP32 CYD Survival Wiki → portable XDC review (2026-11-17)

## Status

A self-contained Webxdc edition is built as `survival-wiki.xdc` from copied upstream source. The requested review order was followed: **images → PDFs → extracted manual text**. The package contains 22 referenced JPEG illustrations, the generated 85-page Field Guide PDF, and its 10 extracted text parts. It withholds the separate FM 21-76 scan and its 62 extracted text parts because the scan carries a reproduction notice that conflicts with the source catalog's public-domain label; those legacy pages also contain dated and potentially hazardous advice. Separate public-app/catalog integration is not approved. The package is deliberately labeled **not professionally safety-reviewed** in its manifest, persistent in-app banner, and `SAFETY-NOTICE.md`. This is a packaging/integration result, **not rights clearance, medical or emergency-content clearance**, not an ESP32 firmware port, and not an approved field-use aid.

## Source and attribution

- Upstream: `https://github.com/everyday3d/esp32-cyd-survival-wiki`
- Pinned source commit: `41ce99ade2e6c3778623083d9e0f374f32d50379`
- Source SD-card root: `apps/survival-wiki/upstream/sdcard/`
- Upstream root `LICENSE` is MIT for software and associated documentation; its notice is shipped as `UPSTREAM-LICENSE.txt`. The build includes the 118 Markdown guides, their catalog/category/search text, and preserves the source commit in the package provenance.
- The source catalog labels the 1992 US Army FM 21-76 public domain. The provided 233-page scan is a 2006 Ghostscript PDF titled as an abridged manual and attributed to V-tech; its opening pages contain both “Reprinted as permitted” and “Reprinted as NOT permitted by U.S. Department of the Army.” The contradiction is unresolved, so neither that PDF nor its 62 extracted text parts are bundled.
- The generated Survival Wiki Field Guide PDF is an 85-page ReportLab document dated 2026-10-18. PDF.js parsed it, reported no forms, annotations, or links, and found 22 image-paint operations. It is bundled at the user's request, with no independent safety review or separate rights clearance claimed.

## Media and licensing decision

All 22 JPEGs referenced by the 118 articles were matched against the source `wiki/img/` inventory, checked for JPEG start/end markers, and embedded as local data URIs. A Chromium mobile-browser test opened the Severe Bleeding guide and verified its Tourniquet placement image decoded (`naturalWidth > 0`) without any external request. The Field Guide PDF also contains 22 image-paint operations. These images were included at the user's explicit request; upstream's MIT software/documentation notice does not establish individual image authorship or redistribution terms. This is **not rights clearance**.

The generated `library/field-guide.pdf` is bundled and linked from the offline Library page. The 10 `.txt` parts under the Field Guide source directory are embedded in `offline-data.js` and available through the local book reader. The 233-page FM 21-76 scan and its 62 text parts are excluded because the PDF's own reproduction notice conflicts with the source catalog's public-domain label; the dated material also warrants a separate safety review. The exclusion is precautionary and does not resolve the underlying rights question.

## Offline integration changes

- The offline data script embeds all 118 Markdown guides, category/catalog/search indexes, and removes the need for SD-card HTTP endpoints.
- `/api/status` was removed; mesh, map, and tools links/routes are unavailable and hidden. No external requests are needed for the tested reader/search flows.
- The Library page links the bundled Field Guide PDF and a 10-part extracted-text reader. It clearly says the separate FM 21-76 scan and 62 derived text parts are withheld; there is no online fallback or hidden copy of those legacy files.
- XDC output is deterministic and tested from an extracted archive in Chromium at a mobile viewport.

## Safety/editorial review limits

The source adds a caution that it is a field reference, not a substitute for training or professional care. Static triage of the 118 guides and 10 Field Guide text parts searched for first aid, pediatric care, poisoning, CPR, bleeding, medication quantities, water treatment/bleach, wild-food/plant claims, radio rules, and emergency numbers. It found consequential actionable advice requiring qualified review, including pediatric fever, aspirin quantities, household bleach/water dosages, CPR for children/infants, heat illness, and assumptions about emergency-call routing. This is **not line-by-line clinical or legal verification**. The material remains US-oriented (911, US units and US radio guidance) and may not apply in Germany or elsewhere.

The withheld FM 21-76 extracts were also sampled across all 62 parts. Besides the reproduction-rights conflict, the 1992 text contains advice that should not be used as current guidance—for example, part `0012.txt` recommends mechanical suction for poisoning, and part `0020.txt` says reptiles may be eaten raw in an emergency. Those examples reinforce the decision not to distribute that scan-derived text before rights resolution and separate expert review.

The package therefore retains a persistent warning and directs readers to current local authorities and trained professionals. It must not be represented as medically accurate, current, localized, or suitable as a replacement for emergency services. Before any field-use endorsement or removal of the warning, a qualified reviewer should assess every consequential article against current local guidance, correct or remove unsafe passages, and record sources and review date.

## Viewer/catalog integration

The portable XDC build does not imply catalog approval. Per the review boundary for this work, Survival Wiki is **not included** in the reviewed public inventory or either offline volume; it remains solely a standalone portable `.xdc` package (`survival-wiki.xdc`). No Survival Wiki public-viewer or Android-catalog addition is approved; the private/network-only allowlists and permission policy remain unchanged.

Separately, the user explicitly chose the **public viewer** for their professional support resume (`steven-greeran-resume`), including public contact details. That resume has been integrated into the public inventory (`config/public-app-inventory.json`) and offline Volume 1 (`config/html5-offline-volumes.json`), bringing current catalog counts to **108 public / 112 network / 2 private**, with the reviewed **40/68** offline-volume split. No personal contact details or resume assets were added to the Survival Wiki XDC. No APK was built or device-tested.

## Checks

- `node scripts/build-survival-wiki-xdc.mjs`
- `node --test tests/survival-wiki-xdc.test.mjs`
- `node tests/survival-wiki-xdc-browser.mjs`
- `node tests/haiku-workbench-browser.mjs` (full 12/12 after the Art Studio preview-copy fix)
