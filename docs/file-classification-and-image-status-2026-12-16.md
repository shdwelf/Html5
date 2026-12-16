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
| `google_drive/eml/` | `v-mail-pack-all.eml`, `vmail.eml` |
| `google_drive/patch/` | `cyberchef-sse-hash-lab.patch` (repo work artifact) |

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

## 3. Status answers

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
