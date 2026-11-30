# Passive archive / native Ghidra tools

Read `docs/document-workshop-research.md` and the existing Ghidra methodology before selecting an input. `rrr.zip` does not identify a trusted domain, a particular game, a license or encryption. The identified Archive Ramrod item is restricted. No target executable was downloaded, run, imported, cracked or decrypted by this tooling.

```sh
# Metadata only for ordinary members; bounded unencrypted EXE header reads:
python3 tools/document-workshop/inspect-dos-archive.py /path/to/authorized/local.zip \
  --output .cache/document-workshop/archive-report.json

# Original synthetic MZ control, NOT the game and never executed:
python3 tools/document-workshop/make-ghidra-control.py \
  --output .cache/document-workshop/control.exe
GHIDRA_HOME=/path/to/integrity-verified/ghidra_12.1.4_PUBLIC \
JAVA_HOME=/path/to/temurin-jdk21 \
  bash tools/document-workshop/run-ghidra.sh --authorized-local-file \
  .cache/document-workshop/control.exe \
  35ff0d98f100f951e95b5a4961426f1d7bec7e97504efa28198d6bbd74ae4fcb \
  .cache/document-workshop/ghidra-control

# Ordinary-network runner, one fixed historical PDF; no software installers:
python3 tools/document-workshop/fetch-print-reference.py
python3 -m unittest discover -s tests -p test_document_workshop.py -v
```

The reports directory must be **new or empty** on each invocation; stale reports are refused, not reused as evidence. Ghidra rejects dot-prefixed components anywhere in a project path, so the wrapper creates a private disposable project under `/tmp/html5-ghidra-*` and removes it even on failure. Only the text reports go into `.cache/`; no native project/database is retained there.

The GitHub `Document workshop review` workflow runs the synthetic control and the fixed historical-reference acquisition for PR review; manual dispatch retains explicit `ghidra_control` and `fetch_print_reference` opt-ins. Check the exact-head job and retained artifact before claiming either ran successfully. It uses Temurin JDK 21 and the official pinned Ghidra release, downloads only the historical printing guide, uploads report/reference artifacts, and never commits executables or Ghidra databases. A parser/decompiler result on the synthetic control is not a Ramrod result. Neither static analysis nor hash matches establish that unknown bytes are safe to execute.
