#!/usr/bin/env python3
# SPDX-License-Identifier: Unlicense
"""Actual optional RTL tools; missing required tools are never a pass."""
import subprocess
import sys
from pi_hdl.verify import main

if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (ValueError, OSError, subprocess.TimeoutExpired) as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1)
