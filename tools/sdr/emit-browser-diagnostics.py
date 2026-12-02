#!/usr/bin/env python3
"""Bounded original-synthetic browser evidence, including failures; no env dump."""
from pathlib import Path
import json
import sys
from readback import browser_summary, notices, tail

if len(sys.argv) != 2:
    raise SystemExit('Usage: emit-browser-diagnostics.py BROWSER_EVIDENCE_FOLDER')
root = Path(sys.argv[1])
sections = []
if (root/'receipt.json').is_file():
    sections.append(('browser outcome', json.dumps(browser_summary(root), indent=2)))
else:
    sections.append(('browser outcome', 'No current browser receipt; tests did not establish acceptance.'))
if (root/'chromium.tap').is_file():
    sections.append(('browser TAP tail', tail(root/'chromium.tap', 9000)))
if (root/'controls.log').is_file():
    # Fresh-checkout/build failures precede Chromium and must not disappear.
    # This is diagnostic text, not a replacement for a passing browser receipt.
    sections.append(('pre-browser controls tail', tail(root/'controls.log', 9000)))
notices(sections)
