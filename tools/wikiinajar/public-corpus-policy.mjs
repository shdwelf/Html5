/**
 * Explicit source-level exclusions for public offline corpora.
 * Personal biography/family/education-history notes, operational archive
 * retrieval notes, and address-review candidates remain in their repository
 * locations but are not copied into the public Wiki or SITE-K XDC.
 */
// These non-Markdown files contain private cloud inventory/references and must
// not be copied by the SITE-K/ADL docs-tree packer. The Wiki corpus contains
// only Markdown, so keep this list separate from its source exclusions.
export const PUBLIC_CORPUS_EXCLUDED_ASSETS = Object.freeze([
  "docs/agent-backlog-2026-10-21.json",
  "docs/drive-inventory-2026-10-04.json",
  // Companion evidence for the already excluded personal wallet/school drafts.
  // Excluding only Markdown would leak these through SITE-K's docs-tree copy.
  "docs/research/gusd-2026-11-17/source-register.json",
  "docs/research/wax-ypfaw-wam/ypfaw.wam_transfers.csv",
  "docs/research/wax-ypfaw-wam/audit.json",
  "docs/research/wax-ypfaw-wam/source-register.json",
  "docs/research/wax-ypfaw-wam/observations.json",
  "docs/research/wax-ypfaw-wam/system-source-receipt.json",
  "docs/research/wax-ypfaw-wam/system-delegate_bandwidth.cpp",
  "docs/research/wax-ypfaw-wam/system-sellram-excerpt.cpp",
  "docs/research/wax-ypfaw-wam/system-contract-MIT-LICENSE.txt",
  "docs/research/wax-ypfaw-wam/evidence-manifest.json",
  // Dependency/recipient release-operations manifest, not offline manual data.
  "docs/research/openpgp-dependency-update-2026-11-17.json",
  "docs/research/openpgp-v6-native-interop-2026-11-17.json",
  "docs/research/openpgp-recovery-engines-2026-11-17.json",
  // Review-only editorial and deployment-capture provenance, not app manuals.
  "docs/research/token-deployment-capture-sources-2026-11-17.json",
  "docs/research/wordpress-waves-small-web-sources-2026-11-17.json",
  "docs/research/android-ssh-apk-sizes-2026-11-17.json",
  "docs/research/putty-sdf-free-shell-sources-2026-11-17.json",
  // Bounded external security/product and ISO-provenance review, not app manuals.
  "docs/research/android-vpn-i2p-kodachi-sources-2026-11-17.json",
  "docs/research/kodachi-iso-provenance-2026-11-17.json",
  "docs/research/kodachi-iso-acquisition-2026-11-17.json",
  "docs/research/kodachi-vpn-iso-inspection-2026-11-17.json",
  // Follow-up APK/source security review and fixed-literal evidence, not manuals.
  "docs/research/zshaolin-apk-investigation-2026-11-17.json",
  "docs/research/zshaolin-modern-x86_64-apk-summary.json",
  "docs/research/zshaolin-modern-arm-apk-summary.json",
  "docs/research/zshaolin-modern-aarch64-apk-summary.json",
  "docs/research/zshaolin-modern-evidence-transport.json",
  "docs/research/android-root-static-review.json",
  "docs/research/cydia-static-review.json",
  "docs/research/kodachi-supplemental-literal-2026-11-17.json",
  "docs/research/password-managers-torrent-sources-2026-11-17.json",
  // External-product/account-export and legacy-school-system review registers.
  // These are bounded research evidence, not public application manuals.
  "docs/research/keybase-review/source-register.json",
  "docs/research/sasixp/source-register.json",
  // Scoped metasearch/archive/readiness receipts are operational research.
  "docs/research/metasearch-readiness/review.json",
  "docs/research/metasearch-readiness/validation.json",
  // Street-atlas acquisition/access research is not licensed public map data.
  "docs/research/thomas-guide/source-register.json",
  // Blank business/banking drafts are not approved public app content. Keep
  // their machine-readable evidence and printable/downloadable copies out too.
  "docs/business-structure-pack/sources.json",
  "docs/business-structure-pack/banking-policy.json",
  "docs/business-structure-pack/banking-sources.json",
  "docs/business-structure-pack/banking-delivery-manifest.json",
  "docs/business-structure-pack/banking-addendum.html",
  "docs/business-structure-pack/banking-addendum.zip",
  // Price/design research handoff and native-CAD originals are not approved
  // offline app manuals or app-package assets. Keep exact operational paths out.
  "docs/catalogues/pi-price-evidence.json",
  "docs/catalogues/pi-carrier-evidence.json",
  "docs/catalogues/pi-component-evidence.json",
  "docs/catalogues/pi-component-notices/chameleon-CERN-OHL-S-2.0.txt",
  "docs/catalogues/pi-component-notices/lizard-mirror-CERN-OHL-S-2.0.txt",
  "docs/catalogues/pi-component-notices/tiny200-source-MIT-LICENSE.txt",
  "docs/catalogues/pi-research/component-coverage.csv",
  "docs/catalogues/pi-research/component-group-coverage.csv",
  "docs/catalogues/pi-research/component-bom-documents.csv",
  "docs/catalogues/pi-research/component-bom-lines.csv",
  "docs/catalogues/pi-research/component-technical-documents.csv",
  "docs/catalogues/pi-research/component-sourcing.csv",
  "docs/catalogues/pi-research/component-document-sources.csv",
  "docs/catalogues/pi-research/carrier-reference-rates.csv",
  "docs/catalogues/pi-research/carrier-source-notes.csv",
  "docs/catalogues/pi-research/shipping-input-gaps.csv",
  "docs/catalogues/pi-design-evidence.json",
  "docs/catalogues/pi-eagle-source-lock.json",
  "docs/catalogues/pi-research/blueberry-audits/2-layer/cad-elements-bom.csv",
  "docs/catalogues/pi-research/blueberry-audits/2-layer/embedded-library-notices.json",
  "docs/catalogues/pi-research/blueberry-audits/2-layer/source-audit.json",
  "docs/catalogues/pi-research/blueberry-audits/2-layer/upstream-bom-transcribed.csv",
  "docs/catalogues/pi-research/blueberry-audits/4-layer/cad-elements-bom.csv",
  "docs/catalogues/pi-research/blueberry-audits/4-layer/embedded-library-notices.json",
  "docs/catalogues/pi-research/blueberry-audits/4-layer/source-audit.json",
  "docs/catalogues/pi-research/blueberry-audits/4-layer/upstream-bom-transcribed.csv",
  "docs/catalogues/pi-research/blueberry-cad-elements.csv",
  "docs/catalogues/pi-research/blueberry-native-eagle-and-boms.zip",
  "docs/catalogues/pi-research/blueberry-static-audits.csv",
  "docs/catalogues/pi-research/blueberry-upstream-boms.csv",
  "docs/catalogues/pi-research/component-source-leads.csv",
  "docs/catalogues/pi-research/design-external-sources.csv",
  "docs/catalogues/pi-research/design-source-files.csv",
  "docs/catalogues/pi-research/design-source-matrix.csv",
  "docs/catalogues/pi-research/destination-condition-coverage.csv",
  "docs/catalogues/pi-research/evidence-sources.csv",
  "docs/catalogues/pi-research/like-for-like.csv",
  "docs/catalogues/pi-research/method-attempts.csv",
  "docs/catalogues/pi-research/offers.csv",
  "docs/catalogues/pi-research/partial-allocation-totals.csv",
  "docs/catalogues/pi-research/partial-allocation.csv",
  "docs/catalogues/pi-research/pi-hardware-comparison.csv",
  "docs/catalogues/pi-research/pi-hardware-comparison.xlsx",
  "docs/catalogues/pi-research/research-backlog.csv",
  "docs/catalogues/pi-research/research-checks.csv",
  "docs/catalogues/pi-research/seller-basket-items.csv",
  "docs/catalogues/pi-research/seller-coverage-baskets.csv",
  "docs/catalogues/pi-research/seller-policies.csv",
  "docs/catalogues/pi-research/shipping-indicative.csv",
  "docs/catalogues/pi-research/validation.json",
  "docs/catalogues/pi-research/delivery-manifest.json",
  // Operational app-restoration validation/backlog, not offline manual data.
  "docs/app-restoration-backlog.json",
  "docs/backlog/baseline.json",
  "docs/backlog/queue.json",
]);

// Reserved local research paths may be absent in a public checkout. Keep them
// denied if present without requiring unrelated research files to be published.
export const PUBLIC_CORPUS_RESERVED_SOURCES = Object.freeze([
  "docs/glendora-unified-records-guide-2026-11-17.md",
  "docs/greeran-wax-wallet-source-review.md",
]);

export const PUBLIC_CORPUS_EXCLUDED_SOURCES = Object.freeze([
  ...PUBLIC_CORPUS_RESERVED_SOURCES,
  "docs/README.md",
  "docs/greeran-book-ideas-backlog.md",
  "docs/github-wiki/Greeran-Book.md",
  "docs/greeran-commencement-research-2026-10-16.md",
  "docs/greeran-family-4dwm.md",
  "docs/greeran-family-tree-ebook-and-data-status.md",
  "docs/greeran-name-resources.md",
  "docs/greeran-memoir-intake-2026-11-15.md",
  "docs/scouting-field-trip-research-2026-11-01.md",
  "docs/sgreeran-resume-chronology.md",
  "docs/ucsb-2001-first-quarter-research.md",
  "docs/ucsb-course-readers-2026-10-23.md",
  // Personal-site archive investigation methods/evidence are operational
  // research, not approved content for public offline Wiki/SITE-K manuals.
  "docs/geocities-url-graph-investigation.md",
  // Operational backup and artifact-retrieval notes are not public app content.
  "docs/backlog-execution-round-63-2026-11-05.md",
  "docs/backlog-execution-round-65-2026-11-07.md",
  "docs/backlog-execution-round-66-2026-11-11.md",
  "docs/backlog-execution-round-67-2026-11-11.md",
  "docs/backlog-execution-round-68-2026-11-11.md",
  "docs/backlog-execution-round-69-2026-11-11.md",
  // Round 73 discusses private backups; never copy it into public offline apps.
  "docs/backlog-execution-round-73-2026-11-13.md",
  // Rounds 81–82 contain private handoff/backlog continuation context.
  "docs/backlog-execution-round-81-2026-11-17.md",
  "docs/backlog-execution-round-82-2026-11-15.md",
  // Rounds 83–84 include release operations and private handoff acceptance gates.
  "docs/backlog-execution-round-83-2026-11-17.md",
  "docs/backlog-execution-round-84-2026-11-17.md",
  // Round 85 includes release operations and the private backup recovery gate.
  "docs/backlog-execution-round-85-2026-11-17.md",
  // Round 86 and native-v6 evidence are operational validation/handoff notes.
  "docs/backlog-execution-round-86-2026-11-17.md",
  // Hardware sourcing checkpoints are operational evidence, not manual content.
  "docs/backlog-execution-round-97-2026-11-17.md",
  "docs/backlog-execution-round-98-2026-11-17.md",
  "docs/backlog-execution-round-99-2026-11-17.md",
  "docs/openpgp-v6-native-interop-2026-11-17.md",
  // Recovery validation/source-selection notes, not public offline manual data.
  "docs/openpgp-wordlist-recovery-2026-11-17.md",
  "docs/openpgp-android-recovery-2026-11-17.md",
  // Draft-only editorial research and per-deployment capture/identification
  // procedures are not approved additions to public offline manual bundles.
  "docs/token-deployment-capture-2026-11-17.md",
  "docs/waves-paper-practice-2026-11-17.md",
  "docs/wordpress-tiddlywiki-small-web-2026-11-17.md",
  "docs/android-ssh-apk-size-comparison-2026-11-17.md",
  // Android port delivery and public-account investigation are operational
  // research, not approved additions to the offline manual bundles.
  "docs/putty-android-sdf-free-shell-investigation-2026-11-17.md",
  "docs/backlog-execution-round-94-2026-11-17.md",
  // Security/product review and delivery notes stay outside public app manuals.
  "docs/android-vpn-i2p-kodachi-research-2026-11-17.md",
  "docs/password-managers-and-torrent-research-2026-11-17.md",
  "docs/backlog-execution-round-95-2026-11-17.md",
  "docs/kodachi-vpn-iso-inspection-2026-11-17.md",
  "docs/backlog-execution-round-96-2026-11-17.md",
  "docs/zshaolin-apk-and-kodachi-candidate-2026-11-17.md",
  "docs/zshaolin-modern-native-build.md",
  "docs/android-a037u1-rooting-review.md",
  "docs/android-work-profile-private-mode.md",
  "docs/samsung-secure-folder-saurik-cydia-review.md",
  "docs/keybase-web-secret-key-and-android-review.md",
  "docs/sasixp-legacy-student-system-review.md",
  "docs/app-restoration-backlog.md",
  "docs/backlog/README.md",
  "docs/document-workshop-research.md",
  // Live typed-vault/legacy-crypto migration evidence is operational, not a
  // new public manual or wallet/security approval.
  "docs/research/creative-suite/crypto-module-review.md",
  // Draft entity banking / personal-use CalPERS blank worksheets are not
  // approved additions to public offline manuals; never bundle completed copies.
  "docs/business-structure-pack/README.md",
  "docs/business-structure-pack/documents/04-ach-banking-checklist.md",
  "docs/business-structure-pack/documents/05-calpers-direct-deposit-worksheet.md",
  // Row-complete but explicitly unfinished hardware procurement/design report.
  "docs/catalogues/pi-research/pi-hardware-research-report.md",
  "docs/catalogues/pi-research/component-research-report.md",
  // Dependency/provenance reviews and disposable-lab/VM backlog evidence are
  // repository research, not approved additions to the public offline manuals.
  "docs/java-dependency-source-review.md",
  "docs/sdr-workbench-source-review.md",
  "docs/virtualization-backlog-source-review.md",
  "docs/octoplus-a03s-source-review.md",
  "docs/metasearch-archive-readiness-review.md",
  "docs/thomas-guide-street-atlas-review.md",
  "docs/android-sdk-toolchain-followup.md",
  // Encrypted release handoff is operational, not public offline app content.
  "docs/openpgp-recipient-release-review-2026-11-17.md",
  "docs/chipwright-restore-status-2026-10-22.md",
  "docs/drive-backup-2026-10-08.md",
  "docs/drive-backup-2026-10-17.md",
  "docs/drive-backup-wiki-2026-10-15.md",
  "docs/drive-repo-sync-2026-10-04.md",
  "docs/goddard-moka-exchange-research-2026-11-01.md",
  // Incoming Drive inventory and offline viewer implementation notes are
  // operational research artifacts, not part of the public bundled manual.
  "docs/google-drive-html5-xdc-integration-research-2026-11-11.md",
  "docs/html5-offline-launcher-v1-implementation-2026-11-05.md",
  "docs/offline-viewer-and-3d-pipeline-investigation-2026-11-11.md",
  "docs/pr-184-artifact-and-drive-retrieval-guide-2026-11-07.md",
  "docs/public-repository-privacy-audit-2026-11-04.md",
  "docs/wideband-nmu-public-evidence-2026-11-07.md",
  "docs/wiki-javacard-validation-2026-10-15.md",
  "docs/wiki-samples-vault-drive-map-2026-10-16.md",
  "docs/zangi-public-source-review-2026-11-04.md",
  "docs/github-wiki/Sneakers-Archive-and-Ghidra.md",
  // Private backup/recovery investigation material remains local-only.
  "docs/github-wiki/Sneakers-Xena-Backup-Catalog.md",
  "docs/sneakers-press-kit-investigation-2026-11-11.md",
  "docs/github-wiki/Wiki-Samples-and-Vault.md",
  "docs/zlibrary-apk-ghidra-research-2026-10-13.md",
  // Conservative address-shaped candidates from the manual privacy scan.
  "4DWM_GODMODE_CODE_REVIEW.md",
  "docs/cyberchef-mystery-book-source-audit-2026-11-02.md",
]);
