#!/usr/bin/env python2.7
"""Known daemon PID/proc evidence only; Python 2.7 compatible for the old guest."""
from __future__ import print_function
import errno
import json
import os
import re
import subprocess
import sys

NAMES = ('gesystemmanager', 'geresourceprovider')


def bounded_read(path, size):
    with open(path, 'r') as handle:
        return handle.read(size)


def snapshot(phase):
    rows = []
    for name in NAMES:
        expected = '/opt/google/bin/' + name
        row = {'name': name, 'expectedExecutable': os.path.realpath(expected), 'processExists': False}
        try:
            text = bounded_read('/var/opt/google/run/' + name + '.pid', 33).strip()
            if not re.match(r'^[1-9][0-9]{0,9}$', text):
                raise ValueError('Invalid fixed daemon PID file')
            pid = int(text)
            row['pid'] = pid
            try:
                os.kill(pid, 0)
                row['processExists'] = True
            except OSError as error:
                row['killZeroErrno'] = error.errno
                row['processExists'] = error.errno == errno.EPERM
            proc = '/proc/' + str(pid)
            try:
                row['rootExecutable'] = os.readlink(proc + '/exe')
            except OSError as error:
                row['rootReadlinkErrno'] = error.errno
            status = bounded_read(proc + '/status', 8192)
            row['status'] = dict(line.split(':', 1) for line in status.splitlines()
                                 if line.split(':', 1)[0] in ('Name', 'State', 'Uid', 'Gid', 'CapEff', 'CapBnd'))
            # Never read environ, command lines, memory, credentials or configs.
            helper = subprocess.Popen(['runuser', '-u', 'gefusionuser', '--', 'readlink', proc + '/exe'],
                                      stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            stdout, stderr = helper.communicate()
            row['sameUidReadlinkExit'] = helper.returncode
            row['sameUidExecutable'] = stdout.decode('utf-8', 'replace').strip()[:512]
        except (IOError, OSError, ValueError) as error:
            row['diagnosticError'] = type(error).__name__ + ': ' + str(error)[:200]
        rows.append(row)
    return {'schema': 'opengee-runtime-processes/1', 'phase': phase, 'processes': rows,
            'scope': 'Bounded process identity observation; does not replace init status, live RPC, HTTP or restart gates.'}


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ('first-readiness', 'second-readiness', 'pre-cleanup'):
        raise SystemExit('Usage: runtime-diagnostics.py {first-readiness|second-readiness|pre-cleanup} OUTPUT_JSON')
    result = snapshot(sys.argv[1])
    with open(sys.argv[2], 'w') as output:
        json.dump(result, output, indent=2, sort_keys=True)
        output.write('\n')
    print(json.dumps(result, sort_keys=True))


if __name__ == '__main__':
    main()
