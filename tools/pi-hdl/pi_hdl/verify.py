#!/usr/bin/env python3
"""Run actual available RTL tools; missing licensed/HDL tools never become passes.

Yosys checks the authored Verilog model and source-generated board Verilog.
Only a successful real GHDL run validates the VHDL/NI wrapper testbench. An NI
compile, MATLAB execution, FPGA bitfile or physical ASIC flow is never inferred.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

from .build import build, PROJECT
from .evidence import ROOT

VERILOG = ('rtl/alvc244_logic.v', 'generated/blueberry_vga_buffers.v', 'sim/contracts.v')
VHDL = ('rtl/alvc244_logic.vhd', 'generated/blueberry_vga_buffers.vhd',
        'ni/ni_alvc244_ip.vhd', 'sim/tb_alvc244.vhd')


def locate(name, explicit=None):
    if explicit:
        path = Path(explicit).resolve()
        if not path.is_file() or not os.access(path, os.X_OK):
            raise ValueError('specified tool is not an executable file: ' + str(path))
        return str(path)
    found = shutil.which(name)
    return str(Path(found).resolve()) if found else None


def tool_environment(env=None):
    """Keep a pip --target tool importable after entering its isolated cwd."""
    result = dict(os.environ if env is None else env)
    if 'PYTHONPATH' in result:
        result['PYTHONPATH'] = os.pathsep.join(str(Path(p or '.').resolve())
                                             for p in result['PYTHONPATH'].split(os.pathsep))
    return result


def invoke(command, folder, env=None, timeout=180):
    proc = subprocess.run(command, cwd=folder, env=tool_environment(env), capture_output=True,
                          text=True, timeout=timeout, check=False)
    text = (proc.stdout or '') + (proc.stderr or '')
    if len(text) > 2 * 1024 * 1024:
        raise ValueError('tool output bound exceeded')
    if proc.returncode:
        raise ValueError('tool exited ' + str(proc.returncode) + ': ' + text[-4000:])
    return text


def synthesis_summary(netlist, stats, top):
    """Separate Yosys hierarchy-debug metadata from synthesized logic cells.

    Newer Yosys retains $scopeinfo entries after flattening. They are not gates,
    but must remain visible in the raw netlist/count rather than be discarded.
    Never exclude other cell types or a purported scope entry with wiring.
    """
    module = netlist.get('modules', {}).get(top)
    if module is None:
        raise ValueError('synthesized top module missing')
    cells = module.get('cells', {})
    metadata = []
    logic_types = {}
    for name, cell in cells.items():
        if cell['type'] == '$scopeinfo':
            if cell.get('connections') or cell.get('port_directions'):
                raise ValueError('scope metadata unexpectedly has circuit connections')
            metadata.append(name)
        else:
            logic_types[cell['type']] = logic_types.get(cell['type'], 0) + 1
    reported = stats.get('modules', {}).get('\\' + top, stats.get('modules', {}).get(top))
    if reported is None or reported.get('num_cells') != len(cells):
        raise ValueError('synthesis statistics disagree with retained netlist cell count')
    return dict(generic_cells=sum(logic_types.values()), generic_cells_by_type=logic_types,
                scope_metadata_cells=len(metadata), raw_netlist_cells=len(cells))


def yosys_checks(executable, out, project=PROJECT):
    results = []
    version = None
    project = Path(project)
    wasm = 'yowasp' in Path(executable).name
    for top, kind in (('primitive_contract', 'sat-proof'), ('board_contract', 'sat-proof'),
                      ('alvc244_logic', 'generic-synthesis'), ('blueberry_vga_buffers', 'generic-synthesis')):
        with tempfile.TemporaryDirectory(prefix='pi-hdl-yosys-', dir=out) as temp:
            work = Path(temp)
            for source in VERILOG:
                shutil.copyfile(project / source, work / Path(source).name)
            # YoWASP gets only the synthetic/source-code work directory, not the
            # repository, HOME, source inventories or arbitrary host files.
            env = dict(os.environ)
            prefix = '/' if wasm else ''
            if wasm:
                env['YOWASP_MOUNT'] = '/=' + str(work)
                env.setdefault('YOWASP_CACHE_DIR', str(ROOT / '.cache/pi-hdl-tools/wasm-cache'))
            script = 'read_verilog ' + ' '.join(prefix + Path(s).name for s in VERILOG) + '; '
            if kind == 'sat-proof':
                script += (f'prep -top {top} -flatten; check -assert; '
                           'sat -verify -prove all_ok 1 -set-def-inputs -show-inputs -show-outputs')
            else:
                script += (f'synth -top {top} -flatten; check -assert; '
                           f'write_json {prefix}netlist.json; tee -o {prefix}stat.json stat -json')
            if version is None:
                version = invoke([executable, '-V'], work, env=env).strip()
            try:
                text = invoke([executable, '-Q', '-T', '-p', script], work, env=env)
            except (ValueError, subprocess.TimeoutExpired, OSError) as error:
                (out / (top + '.log')).write_text(str(error) + '\n')
                raise
            (out / (top + '.log')).write_text(text)
            if kind == 'sat-proof':
                if not re.search(r'SAT proof finished[^\n]*SUCCESS', text):
                    raise ValueError('missing positive Yosys SAT completion marker: ' + top)
                results.append(dict(top=top, check=kind, passed=True,
                                    scope='All defined Boolean inputs of the Verilog block; not VHDL or physical silicon'))
            else:
                netlist = json.loads((work / 'netlist.json').read_text())
                stats = json.loads((work / 'stat.json').read_text())
                counts = synthesis_summary(netlist, stats, top)
                shutil.copyfile(work / 'netlist.json', out / (top + '-generic-netlist.json'))
                shutil.copyfile(work / 'stat.json', out / (top + '-generic-stat.json'))
                results.append(dict(top=top, check=kind, passed=True, **counts,
                                    scope='Technology-independent logical synthesis ONLY; $scopeinfo metadata counted separately; optimized wires are not physical buffer cells'))
    return dict(version=version, checks=results)


def ghdl_checks(executable, out, project=PROJECT):
    with tempfile.TemporaryDirectory(prefix='pi-hdl-ghdl-', dir=out) as temp:
        work = Path(temp)
        names = []
        for source in VHDL:
            name = Path(source).name
            shutil.copyfile(Path(project) / source, work / name)
            names.append(name)
        text = invoke([executable, '--version'], work)
        version = text.splitlines()[0]
        text += invoke([executable, '-a', '--std=93', *names], work)
        text += invoke([executable, '-e', '--std=93', 'tb_alvc244'], work)
        text += invoke([executable, '-r', '--std=93', 'tb_alvc244',
                        '--assert-level=error', '--stop-time=300us'], work)
        (out / 'ghdl.log').write_text(text)
        marker = 'PASS: 1024 primitive + NI vectors; 262144 board vectors; 1 meta-value case'
        if marker not in text:
            raise ValueError('missing completed self-checking VHDL testbench marker')
        return dict(passed=True, version=version, primitive_and_NI_vectors=1024,
                    board_vectors=262144, meta_value_cases=1,
                    scope='GHDL VHDL-1993 compile/elaborate/actual simulation; not an NI target compile or analog proof')


def verify(out, yosys=None, ghdl=None, require_yosys=False, require_ghdl=False):
    out = Path(out).resolve()
    relative = out.relative_to(ROOT)
    if not relative.parts or relative.parts[0] not in ('.cache', 'dist'):
        raise ValueError('verification artifacts must stay in .cache/ or dist/, not source directories')
    out.mkdir(parents=True, exist_ok=True)
    receipt = out / 'verification.json'
    # Never leave a stale success receipt if source or a tool fails now.
    receipt.unlink(missing_ok=True)
    for top in ('primitive_contract', 'board_contract', 'alvc244_logic', 'blueberry_vga_buffers'):
        for suffix in ('.log', '-generic-netlist.json', '-generic-stat.json'):
            (out / (top + suffix)).unlink(missing_ok=True)
    (out / 'ghdl.log').unlink(missing_ok=True)
    build(check=True)
    yosys_path = locate('yosys', yosys) or locate('yowasp-yosys')
    ghdl_path = locate('ghdl', ghdl)
    result = dict(schema=1, status='partial-RTL-validation',
                  manifest_sha256=hashlib.sha256((PROJECT / 'generated/manifest.json').read_bytes()).hexdigest(),
                  source_integrity_passed=True,
                  yosys=dict(available=bool(yosys_path), checks=[]),
                  ghdl=dict(available=bool(ghdl_path), passed=False),
                  ni_vendor_compile_performed=False, matlab_executed=False, hdl_coder_executed=False,
                  FPGA_bitstream_produced=False, PDK_bound=False, placed_routed=False,
                  GDSII_produced=False, manufacturing_approved=False, errors=[])
    if yosys_path:
        try:
            result['yosys'].update(yosys_checks(yosys_path, out))
        except (ValueError, subprocess.TimeoutExpired, OSError) as error:
            result['errors'].append('yosys: ' + str(error))
    elif require_yosys:
        result['errors'].append('Yosys is required but not installed/selected')
    if ghdl_path:
        try:
            result['ghdl'].update(ghdl_checks(ghdl_path, out))
        except (ValueError, subprocess.TimeoutExpired, OSError) as error:
            result['errors'].append('ghdl: ' + str(error))
    elif require_ghdl:
        result['errors'].append('GHDL is required but not installed/selected')
    if result['errors']:
        result['status'] = 'failed'
    elif result['ghdl']['passed'] and len(result['yosys']['checks']) == 4:
        result['status'] = 'RTL-tools-passed-NOT-vendor-or-physical-acceptance'
    result['artifacts'] = [dict(path=p.name, bytes=p.stat().st_size,
                                sha256=hashlib.sha256(p.read_bytes()).hexdigest())
                           for p in sorted(out.iterdir())
                           if p.is_file() and p.suffix in ('.log', '.json') and p.name != 'verification.json']
    receipt.write_text(json.dumps(result, indent=2) + '\n')
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'dist/pi-hdl/verification')
    parser.add_argument('--yosys', help='Actual yosys/yowasp-yosys executable')
    parser.add_argument('--ghdl', help='Actual GHDL executable')
    parser.add_argument('--require-yosys', action='store_true')
    parser.add_argument('--require-ghdl', action='store_true')
    args = parser.parse_args()
    result = verify(args.out, args.yosys, args.ghdl, args.require_yosys, args.require_ghdl)
    print(json.dumps(result, indent=2))
    return 1 if result['errors'] else 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (ValueError, OSError, subprocess.TimeoutExpired) as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1)
