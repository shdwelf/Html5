#!/usr/bin/env python3
"""Generate a bounded, traceable digital RTL block, not a full PCB-to-ASIC port.

Offline; reads only the unchanged hash-locked Blueberry native source package.
Original HDL truth-table models are authored, board wiring is generated from
verified explicit nets. No vendor EDA, imported code, firmware or hardware runs.
"""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import zipfile

from .evidence import ROOT, DESIGN_PATH, LOCK_PATH, NATIVE_PACKAGE, source_evidence

PROJECT = Path(__file__).resolve().parents[1]
AUTHORED = (
    'build.py', 'verify.py', 'pi_hdl/__init__.py', 'pi_hdl/evidence.py',
    'pi_hdl/build.py', 'pi_hdl/verify.py', 'README.md', 'UPSTREAM-NOTICE.md',
    'requirements-tools.txt', 'rtl/alvc244_logic.vhd', 'rtl/alvc244_logic.v',
    'ni/ni_alvc244_ip.vhd', 'ni/README.md', 'matlab/alvc244_ref.m',
    'matlab/tb_alvc244.m', 'matlab/generate_hdl.m', 'matlab/README.md',
    'sim/tb_alvc244.vhd', 'sim/contracts.v', 'vlsi/README.md', 'integration-sources.json')
CONTROL_INPUTS = ('tests/test_pi_hdl.py', 'tests/test_pi_hdl_tools.py',
                  'tests/pi-hdl-policy.test.mjs', '.github/workflows/pi-hdl.yml')


def json_bytes(value):
    return (json.dumps(value, indent=2, ensure_ascii=False) + '\n').encode('utf-8')


def csv_bytes(rows):
    # Reuse formula-safe text escaping; never execute imported spreadsheet text.
    from audit_eagle import spreadsheet_safe
    stream = io.StringIO(newline='')
    fields = list(dict.fromkeys(key for row in rows for key in row))
    writer = csv.DictWriter(stream, fieldnames=fields, lineterminator='\n')
    writer.writeheader()
    for row in rows:
        writer.writerow({k: spreadsheet_safe(json.dumps(v, ensure_ascii=False) if isinstance(v, (list, dict)) else v)
                         for k, v in row.items()})
    return stream.getvalue().encode('utf-8-sig')


def board_vhdl(mapping):
    lines = [
        '-- SPDX-License-Identifier: Unlicense',
        '-- GENERATED from the hash-verified Blueberry four-layer explicit nets.',
        '-- Digital U2/U3/U4 boundary ONLY, not analog VGA or the complete board.',
        '-- Both OE controls are tied low in the actual source, not invented ports.',
        'library ieee;', 'use ieee.std_logic_1164.all;', '',
        'entity blueberry_vga_buffers is', '  port (',
        '    lane_i     : in  std_logic_vector(17 downto 0);',
        '    lane_data  : out std_logic_vector(17 downto 0);',
        '    lane_drive : out std_logic_vector(17 downto 0)',
        '  );', 'end entity;', '', 'architecture rtl of blueberry_vga_buffers is']
    for ref in ('U2', 'U3', 'U4'):
        lines.append(f'  signal a_{ref}, d_{ref}, en_{ref} : std_logic_vector(7 downto 0);')
    lines.append('begin')
    for ref in ('U2', 'U3', 'U4'):
        lines += [f'  a_{ref}(1 downto 0) <= "00"; -- unused1A1/1A2 are GND in source',
                  f'  bank_{ref} : entity work.alvc244_logic(rtl)',
                  f"    port map(a => a_{ref}, oe1_n => '0', oe2_n => '0',",
                  f'             y_data => d_{ref}, y_drive => en_{ref});']
    for row in mapping:
        lane, bit, ref = row['lane'], row['primitive_bit'], row['reference']
        lines += [f"  -- lane{lane}: {ref}/{row['input_pin']} pad{row['input_pad']} {row['input_net']} -> {row['output_net']}",
                  f'  a_{ref}({bit}) <= lane_i({lane});',
                  f'  lane_data({lane}) <= d_{ref}({bit});',
                  f'  lane_drive({lane}) <= en_{ref}({bit});']
    return ('\n'.join(lines + ['end architecture;', ''])).encode()


def board_verilog(mapping):
    lines = [
        '// SPDX-License-Identifier: Unlicense',
        '// GENERATED: digital buffer boundary; not analog VGA or IC internals.',
        'module blueberry_vga_buffers (',
        '  input wire [17:0] lane_i,', '  output wire [17:0] lane_data,',
        '  output wire [17:0] lane_drive', ');']
    for ref in ('U2', 'U3', 'U4'):
        lines += [f'  wire [7:0] a_{ref}, d_{ref}, en_{ref};',
                  f"  assign a_{ref}[1:0] = 2'b00;",
                  f"  alvc244_logic bank_{ref}(a_{ref}, 1'b0, 1'b0, d_{ref}, en_{ref});"]
    for row in mapping:
        lane, bit, ref = row['lane'], row['primitive_bit'], row['reference']
        lines += [f"  // lane{lane}: {row['input_net']} -> {ref} -> {row['output_net']}",
                  f'  assign a_{ref}[{bit}] = lane_i[{lane}];',
                  f'  assign lane_data[{lane}] = d_{ref}[{bit}];',
                  f'  assign lane_drive[{lane}] = en_{ref}[{bit}];']
    return ('\n'.join(lines + ['endmodule', ''])).encode()


def board_matlab(mapping):
    lines = [
        'function [lane_data, lane_drive] = blueberry_vga_ref(lane_i)', '%#codegen',
        '% GENERATED from explicit U2/U3/U4 nets; ideal Boolean boundary only.',
        '% Array element1 is RTL bit0. No analog high-Z, voltage or delay model.',
        'assert(islogical(lane_i) && isequal(size(lane_i), [1, 18]));',
        'lane_data = false(1, 18);', 'lane_drive = false(1, 18);']
    for ref in ('U2', 'U3', 'U4'):
        lines.append(f'a_{ref} = false(1, 8);')
        subset = [row for row in mapping if row['reference'] == ref]
        for row in subset:
            lines.append(f"a_{ref}({row['primitive_bit'] + 1}) = lane_i({row['matlab_index']}); % {row['input_net']}")
        lines.append(f'[d_{ref}, en_{ref}] = alvc244_ref(a_{ref}, false, false);')
        for row in subset:
            lines += [f"lane_data({row['matlab_index']}) = d_{ref}({row['primitive_bit'] + 1});",
                      f"lane_drive({row['matlab_index']}) = en_{ref}({row['primitive_bit'] + 1});"]
    return ('\n'.join(lines + ['end', ''])).encode()


def truth_vectors():
    rows = []
    # An independently stated literal truth table, not output captured from DUT.
    enable_masks = {(0, 0): 255, (0, 1): 15, (1, 0): 240, (1, 1): 0}
    for word in range(256):
        for oe1 in (0, 1):
            for oe2 in (0, 1):
                rows.append(dict(a_unsigned=word, oe1_n=oe1, oe2_n=oe2,
                                 expected_drive_mask=enable_masks[(oe1, oe2)]))
    return csv_bytes(rows)


def generated_files(root=ROOT):
    e = source_evidence(root)
    summary = {k: v for k, v in e.items() if k not in ('pin_checks', 'bom_gaps')}
    summary['bom_placements'] = len(e['bom_gaps'])
    summary['raw_BOM_CAD_value_text_differences'] = sum(r['raw_value_text_matches'] is False for r in e['bom_gaps'])
    summary['value_text_difference_is_electrical_error'] = False
    summary['explicit_MPN_placements_in_source_BOM'] = sum(bool(r['source_bom_explicit_mpn']) for r in e['bom_gaps'])
    summary['native_schematic_package'] = NATIVE_PACKAGE
    return {
        'generated/blueberry_vga_buffers.vhd': board_vhdl(e['lanes']),
        'generated/blueberry_vga_buffers.v': board_verilog(e['lanes']),
        'generated/blueberry_vga_ref.m': board_matlab(e['lanes']),
        'generated/source-map.json': json_bytes(summary),
        'generated/video-lane-map.csv': csv_bytes(e['lanes']),
        'generated/manufacturer-pin-checks.csv': csv_bytes(e['pin_checks']),
        'generated/bom-placement-gaps.csv': csv_bytes(e['bom_gaps']),
        'generated/truth-vectors.csv': truth_vectors(),
    }


def build(root=ROOT, check=False, package=None):
    root = Path(root)
    project = root / 'tools/pi-hdl'
    files = generated_files(root)
    inputs = [DESIGN_PATH, LOCK_PATH, NATIVE_PACKAGE, 'docs/catalogues/pi-hardware-catalogue.csv']
    inputs += ['tools/pi-hdl/' + path for path in AUTHORED] + list(CONTROL_INPUTS)
    manifest = dict(schema=1,
                    scope='Bounded original ideal RTL + source-derived wiring only; no full-board/NI/MATLAB/physical-VLSI acceptance',
                    inputs=[dict(path=p, sha256=hashlib.sha256((root / p).read_bytes()).hexdigest()) for p in inputs],
                    generated=[dict(path=p, bytes=len(b), sha256=hashlib.sha256(b).hexdigest()) for p, b in sorted(files.items())])
    files['generated/manifest.json'] = json_bytes(manifest)
    stale = []
    for path, content in files.items():
        target = project / path
        if check:
            if not target.is_file() or target.read_bytes() != content:
                stale.append(path)
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
    if stale:
        raise ValueError('stale/missing generated HDL evidence: ' + ', '.join(stale))
    if package:
        package = Path(package).resolve()
        try:
            relative = package.relative_to(root.resolve())
        except ValueError as error:
            raise ValueError('HDL packages must stay in repository .cache/ or dist/') from error
        if package.suffix != '.zip' or not relative.parts or relative.parts[0] not in ('.cache', 'dist'):
            raise ValueError('select a separate HDL ZIP in .cache/ or dist/; never overwrite native CAD or source')
        package.parent.mkdir(parents=True, exist_ok=True)
        members = {p: (project / p).read_bytes() for p in AUTHORED}
        members.update(files)
        members['LICENSE'] = (root / 'LICENSE').read_bytes()
        members['native-source-lock.json'] = (root / LOCK_PATH).read_bytes()
        # Retain third-party notices as inert text, not a relicense or execution.
        with zipfile.ZipFile(root / NATIVE_PACKAGE) as native:
            for name in ('LICENSE', 'README.md', 'Hardware/2-Layer-Version/README.md',
                         'Hardware/4-Layer-Version/README.md'):
                members['upstream-notices/Blueberry-PI/' + name] = native.read('upstream/' + name)
            for layer in ('2', '4'):
                name = f'audits/{layer}-layer/embedded-library-notices.json'
                members['upstream-notices/' + layer + '-layer.json'] = native.read(name)
        sums = ''.join(hashlib.sha256(b).hexdigest() + '  ' + p + '\n' for p, b in sorted(members.items()))
        members['SHA256SUMS.txt'] = sums.encode()
        with zipfile.ZipFile(package, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as out:
            for path, content in sorted(members.items()):
                info = zipfile.ZipInfo(path, (2026, 11, 17, 0, 0, 0))
                info.compress_type = zipfile.ZIP_DEFLATED
                info.external_attr = 0o100644 << 16
                out.writestr(info, content, compresslevel=9)
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--package', type=Path, help='Optional separate HDL-source ZIP; use dist/pi-hdl/blueberry-hdl.zip')
    args = parser.parse_args()
    m = build(check=args.check, package=args.package)
    print(f"{'Checked' if args.check else 'Generated'} {len(m['generated'])} traceable HDL/evidence files; native CAD unchanged.")
    print('Scope: 18 digital lanes, 125 pin assignments, 375 BOM-placement gap rows; NOT full-board or physical VLSI approval.')


if __name__ == '__main__':
    main()
