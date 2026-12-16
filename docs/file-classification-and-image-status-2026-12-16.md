# File classification sweep + qcow2/ISO/Dockerfile/gpub-APK status — 2026-12-16

## 1. Loose-file classification (done)

The **tracked** tree was already clean: 0 PDFs and 12 DjVus, each in a proper
app/data home (`public/apps/…`, `data/vincennes/djvu/`, `assets/sgv/`,
`tools/wikiinajar/test/fixtures/`). The loose material lived in the gitignored
`google_drive/` drop zone; it is now classified by filetype:

| Folder | Contents |
| --- | --- |
| `google_drive/pdf/` | *Retrato Desnudo Artístico* (was extensionless, magic `%PDF-1.5`, 2.27 MB); *The Cold War Spy Pocket Manual* PDF (1.35 MB — see note) |
| `google_drive/djvu/` | *Retrato Desnudo Artístico* — **converted this sweep** (below) |
| `google_drive/epub/` | 大空明日香《Asuka》 (was extensionless, magic `PK` = EPUB, 6.6 MB) |
| `google_drive/fb2/` | World Almanac 2026 `.fb2` (81 MB) |
| `google_drive/mobi/` | World Almanac (was extensionless; header `BOOKMOBI` = MOBI, 66 MB) |
| `google_drive/txt/` | World Almanac `.txt`, `vmail.eml.txt` |
| `google_drive/eml/` | `v-mail-pack-all.eml`, `vmail.eml` (plus `vmail.eml.txt` in `txt/`). **Git bookkeeping:** these three were once tracked by mistake (commit f44a29b5) even though `google_drive/` is gitignored; they were **untracked 2026-12-16** (`git rm --cached`) so the index matches the drop-zone convention. Content unchanged on disk. |
| `google_drive/patch/` | `cyberchef-sse-hash-lab.patch` (repo work artifact) |
| `google_drive/gpub/` | Gempub conversions (2026-12-16): Asuka + World English Bible — see [epub-to-gpub-conversion-2026-12-16.md](epub-to-gpub-conversion-2026-12-16.md) |

**Duplicates:** SHA-256 over every loose file — no exact duplicates, nothing
deleted. The 96 DjVu copies under `apps/html5-offline-launcher/app/build/…`
are **gitignored Gradle build outputs** (regenerable duplicates of the
`public/apps` assets, required by offline self-bundling); they were left in
place because this sandbox has no Android SDK to regenerate them. Same for the
`.cache/*` research caches (gitignored, out of scope for classification).

## 2. Missed-PDF conversion (done)

*Retrato Desnudo Artístico* had **no ledger row** — genuinely missed.
Converted with the proven local pipeline (`tools/pdf-to-djvu-local.py`,
pymupdf + cjb2/c44/djvm from `/tmp/djvbuild`):

```
RESULT pages=49 text=4 photo=45 outBytes=607095 ratio=3.74x
```

2,270,915 B PDF → 607,095 B DjVu; header verified `AT&TFORM … DJVM`.
*The Cold War Spy Pocket Manual* was **not** reconverted: ledger row 115
records its JB2 conversion (192 pp, 30 MB → 1.3 MB) already on Drive
(id `1wY9x_7V94JTr5MW0IX-M2f63WCehD0XP`); the local PDF is a 2026-12-12
re-download, classified only. The Almanac (fb2/mobi/txt) and Asuka (epub)
copies likewise already have Drive DjVus per ledger rows 144/166/180.

## 4. Hardy Boys Drive ledger reconciliation (2026-12-16)

Ledger rows 96–113 record 18 per-volume Hardy Boys split DjVus as uploaded.
Drive reality-check today: spot-checked IDs **404** (vols 5 and 13), and a
`search_files` for `Hardy Boys` shows only **3 live files**, all
non-trashed:

| Drive id | Name | Size |
| --- | --- | --- |
| `1d_MRjqP5lqqhrAIYl_i9Lx4nLAzax2ub` | Hardy Boys complete series … 58 books … `.djvu` | 29,948,452 B |
| `1NBz_4U6y0Pt4wyt3fnTqjCcau8snu9j9` | same, `.epub` | 12,142,798 B |
| `1PpBS9vPcKI9Mitk0Q6nIolNV3-laEaLs` | Hardy Boys Mystery Complete (no ext) | 25,431,698 B |

Drive trash holds **no** Hardy Boys items, so the 18 per-volume IDs were
**purged outright, not just trashed** — almost certainly superseded by the
single 28.56 MB complete-series DjVu (ledger row 209, 0.93×, text-dense;
its source PDF itself was later deleted per row 210). Accordingly
`.cache/ebook-batch/pending-uploads.txt` (which still listed the 18
volumes) has been **annotated SUPERSEDED** — it is not a live upload queue
and must not be replayed.

## 5. Status answers

- **qcow2:** research-only by design. The QEMU qcow2 spec was inspected
  (encryption method values, LUKS header-pointer extension) in
  `docs/wiki-workspace-research-2026-10-15.md` §6 — the verdict stands: a
  qcow2 is a virtual block device, not the vault, and the build deliberately
  does **not** implement or fake one. No code was ever planned beyond that.
- **ISO / bootable image:** research docs only (crypto-recovery offline HTML
  apps are the delivered artifact form). No bootable ISO was built; nothing
  in the toolchain (no xorriso/genisoimage run) produced one this cycle.
- **Dockerfiles:** five lab recipes are tracked and current —
  `tools/earthenterprise/Dockerfile`, `…/lab.Dockerfile`,
  `tools/java-dependencies/lab.Dockerfile`, `tools/mango-vpn-lab/Dockerfile`,
  `tools/mango-vpn-lab/builders/Dockerfile`. They were **not built here**:
  there is no Docker daemon in this sandbox (`docker` not on PATH).
- **gpub reader APK (greader → Android, Linear ENS-10):** still blocked,
  re-verified today: no Android SDK/NDK, no Go toolchain in the sandbox, and
  egress cannot fetch them. The documented path stands (mirror repo to
  GitHub, `go install fyne.io/tools/cmd/fyne@latest`, SDK cmdline-tools +
  NDK r25+, `fyne package -os android/arm64`; validate the desktop build
  first — upstream README warns the prebuilt Linux binary was flaky).
