"""Read-only schematic traceability; no upstream code, CAD or XML actions run.

The manufacturer pin tables are MANUAL transcriptions with source/chunk notes in
pi-design-evidence.json. Matching them is not an independent electrical review.
No undocumented chip logic, analog circuitry, I/O voltage or timings are inferred.
"""
import hashlib
import json
from pathlib import Path, PurePosixPath
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[3]
sys.path.append(str(ROOT / 'tools/pi-research'))
from audit_eagle import (audit_pair, library_index, library_key, structural_findings,
                         unique_by, xml_bytes)
from package_sources import verify_data

NATIVE_PACKAGE = 'docs/catalogues/pi-research/blueberry-native-eagle-and-boms.zip'
LOCK_PATH = 'docs/catalogues/pi-eagle-source-lock.json'
DESIGN_PATH = 'docs/catalogues/pi-design-evidence.json'
CATALOGUE_PATH = 'docs/catalogues/pi-hardware-catalogue.csv'
CATALOGUE_SHA256 = 'd667347963b3f59ade905d52a69e7f1f7e1d8d31292b7c7974bfa357bd63d6c5'
INPUT_PINS = ('1A3', '1A4', '2A1', '2A2', '2A3', '2A4')
OUTPUT_PINS = ('1Y3', '1Y4', '2Y1', '2Y2', '2Y3', '2Y4')
# Independent exact-model scope contract, not a model synthesized from a name.
EXPECTED_INPUT_NETS = (
    'CSI_D0/LCD_D2', 'CSI_D1/LCD_D3', 'CSI_D2/LCD_D4',
    'CSI_D3/LCD_D5', 'CSI_D4/LCD_D6', 'CSI_D5/LCD_D7',
    'CSI_D6/LCD_D10', 'CSI_D7/LCD_D11', 'CSI_D8/LCD_D12',
    'CSI_D9/LCD_D13', 'CSI_D10/LCD_D14', 'CSI_D11/LCD_D15',
    'CSI_D12/LCD_D18', 'CSI_D13/LCD_D19', 'CSI_D14/LCD_D20',
    'CSI_D15/LCD_D21', 'LCD_D22', 'LCD_D23')
MAX_PACKAGE = 64 * 1024 * 1024


def load_native(root=ROOT):
    root = Path(root)
    lock = json.loads((root / LOCK_PATH).read_text())
    paths = [entry['path'] for entry in lock['files']]
    if not paths or len(paths) > 32 or len(paths) != len(set(paths)):
        raise ValueError('native source lock has empty/duplicate/too-many paths')
    if lock.get('tree_truncated') is not False:
        raise ValueError('native source tree must be complete')
    package = root / NATIVE_PACKAGE
    if package.stat().st_size > MAX_PACKAGE:
        raise ValueError('native package compressed bound exceeded')
    originals = {}
    with zipfile.ZipFile(package) as archive:
        infos = archive.infolist()
        if (len(infos) > 256 or sum(i.file_size for i in infos) > MAX_PACKAGE
                or len({i.filename for i in infos}) != len(infos)
                or any(i.flag_bits & 1 for i in infos)):
            raise ValueError('native package duplicate/encryption/expansion bound')
        for info in infos:
            p = PurePosixPath(info.filename)
            if p.is_absolute() or '..' in p.parts or '\\' in info.filename:
                raise ValueError('unsafe native member path')
        for entry in lock['files']:
            info = archive.getinfo('upstream/' + entry['path'])
            if info.file_size != entry['bytes']:
                raise ValueError('native source size mismatch')
            data = archive.read(info)
            verify_data(entry, data)
            originals[entry['path']] = data
    docs = {}
    for layer in ('2', '4'):
        stem = f'Hardware/{layer}-Layer-Version/Blueberry Pi'
        sch = xml_bytes(originals[stem + '.sch']).find('drawing/schematic')
        brd = xml_bytes(originals[stem + '.brd']).find('drawing/board')
        if sch is None or brd is None:
            raise ValueError('expected original native schematic/board XML')
        docs[layer] = (sch, brd)
    return lock, originals, docs


def part_device(schematic, reference):
    part = unique_by(schematic.findall('parts/part'))[reference]
    lib = library_index(schematic.findall('libraries/library'))[library_key(part)]
    ds = unique_by(lib.findall('devicesets/deviceset'))[part.get('deviceset')]
    return unique_by(ds.findall('devices/device'))[part.get('device', '')]


def explicit_pin_nets(schematic, reference, gate, pin):
    result = []
    for sheet_number, sheet in enumerate(schematic.findall('sheets/sheet'), 1):
        for net in sheet.findall('nets/net'):
            for pr in net.findall('segment/pinref'):
                if (pr.get('part'), pr.get('gate'), pr.get('pin')) == (reference, gate, pin):
                    result.append((sheet_number, net.get('name')))
    return sorted(set(result))


def board_nets(board, reference, pad):
    return sorted({signal.get('name') for signal in board.findall('signals/signal')
                   for contact in signal.findall('contactref')
                   if (contact.get('element'), contact.get('pad')) == (reference, pad)})


def pin_review(schematic, board, design):
    """Compare every selected device connect with explicitly transcribed tables.

    Name/pad aliases are separately listed, not guessed by stripping digits.
    Unmapped/multiply mapped/missing pads yield findings; no pins are dropped.
    """
    rows = []
    for review in design['pin_assignment_reviews']:
        if review.get('design_model') != '4-layer design':
            raise ValueError('pin review belongs to a different native design')
        expected = review['pin_functions_by_pad']
        if not expected or len(review['references']) != len(set(review['references'])):
            raise ValueError('empty pin table or duplicate reviewed reference')
        source = design['external_sources'][review['source_id']]
        source_map = source.get('pin_functions_by_pad')
        if source_map is None:
            source_map = {pad: name for name, pad in source['pin_map'].items()}
            if len(source_map) != len(source['pin_map']):
                raise ValueError('manual manufacturer table assigns multiple functions to one pad')
        if expected != source_map:
            raise ValueError('pin comparison table differs from recorded manual manufacturer transcription')
        for ref in review['references']:
            by_pad = {}
            for connect in part_device(schematic, ref).findall('connects/connect'):
                for cad_pad in connect.get('pad', '').split():
                    pad = review['cad_pad_aliases'].get(cad_pad, cad_pad)
                    pin = connect.get('pin')
                    name = review['cad_pin_aliases'].get(pin, pin)
                    by_pad.setdefault(pad, []).append((connect.get('gate'), pin, cad_pad, name))
            for pad in sorted(set(expected) | set(by_pad), key=lambda p: (not p.isdigit(), int(p) if p.isdigit() else p)):
                candidates = by_pad.get(pad, [])
                if len(candidates) != 1:
                    rows.append(dict(review_id=review['id'], design='4-layer', reference=ref,
                                     manufacturer_pad=pad, manufacturer_function=expected.get(pad),
                                     cad_assignments=candidates, status='missing-or-multiple-CAD-pad',
                                     source_id=review['source_id'], evidence_url=source['url']))
                    continue
                gate, cad_pin, cad_pad, name = candidates[0]
                nets = explicit_pin_nets(schematic, ref, gate, cad_pin)
                actual_board_nets = board_nets(board, ref, cad_pad)
                same_nets = sorted({net for _, net in nets}) == actual_board_nets
                rows.append(dict(review_id=review['id'], design='4-layer', reference=ref,
                                 gate=gate, cad_pin=cad_pin, cad_pad=cad_pad,
                                 manufacturer_pad=pad, manufacturer_function=expected.get(pad),
                                 normalized_CAD_function=name,
                                 status='matched-assignment-and-CAD-connectivity' if name == expected.get(pad) and same_nets
                                        else 'pin-assignment-or-explicit-net-mismatch',
                                 explicit_connection_status=('explicit-nets-match' if nets else 'no-explicit-net-in-either-file')
                                                            if same_nets else 'explicit-net-mismatch',
                                 schematic_sheet_net_pairs=nets, board_net_names=actual_board_nets,
                                 explicit_alias_applied=bool(cad_pad != pad or cad_pin != name),
                                 source_id=review['source_id'], evidence_url=source['url']))
    return rows


def checked_pin(schematic, board, ref, pin):
    connects = [c for c in part_device(schematic, ref).findall('connects/connect') if c.get('pin') == pin]
    if len(connects) != 1 or len(connects[0].get('pad', '').split()) != 1:
        raise ValueError('selected logic boundary has ambiguous pin/pad: ' + ref + '/' + pin)
    connect = connects[0]
    nets = explicit_pin_nets(schematic, ref, connect.get('gate'), pin)
    if len(nets) != 1 or board_nets(board, ref, connect.get('pad')) != [nets[0][1]]:
        raise ValueError('selected logic boundary has missing/multiple/different explicit nets: ' + ref + '/' + pin)
    return dict(gate=connect.get('gate'), pad=connect.get('pad'), sheet=nets[0][0], net=nets[0][1])


def video_mapping(schematic, board):
    rows = []
    for bank, ref in enumerate(('U2', 'U3', 'U4')):
        for pin, expected_net in (('VCC', '+3V3'), ('GND', 'GND'), ('1~OE', 'GND'),
                                  ('2~OE', 'GND'), ('1A1', 'GND'), ('1A2', 'GND')):
            if checked_pin(schematic, board, ref, pin)['net'] != expected_net:
                raise ValueError('board supply/OE/unused-input scope changed: ' + ref + '/' + pin)
        for offset, (input_pin, output_pin) in enumerate(zip(INPUT_PINS, OUTPUT_PINS)):
            lane = bank * 6 + offset
            incoming = checked_pin(schematic, board, ref, input_pin)
            outgoing = checked_pin(schematic, board, ref, output_pin)
            if incoming['net'] != EXPECTED_INPUT_NETS[lane]:
                raise ValueError('exact reviewed video input net/order changed')
            rows.append(dict(lane=lane, matlab_index=lane + 1, reference=ref,
                             primitive_bit=offset + 2, input_pin=input_pin, input_pad=incoming['pad'],
                             input_net=incoming['net'], output_pin=output_pin, output_pad=outgoing['pad'],
                             output_net=outgoing['net'], schematic_sheet=incoming['sheet'],
                             oe1_net='GND', oe2_net='GND', VCC_net='+3V3',
                             boundary='digital-buffer-only-before-analog-ladder'))
    return rows


def bom_gaps(originals):
    """Expose every CAD placement, preserving raw BOM values; no normalization approval."""
    rows = []
    with tempfile.TemporaryDirectory(prefix='pi-hdl-native-') as folder:
        folder = Path(folder)
        for layer in ('2', '4'):
            prefix = f'Hardware/{layer}-Layer-Version/'
            bom_name = 'BOM.xlsx' if layer == '2' else 'Blueberry Pi BOM.csv'
            paths = {}
            for name in ('Blueberry Pi.sch', 'Blueberry Pi.brd', bom_name):
                path = folder / layer / name
                path.parent.mkdir(exist_ok=True)
                path.write_bytes(originals[prefix + name])
                paths[name] = path
            summary, cad, bom, _ = audit_pair(paths['Blueberry Pi.sch'], paths['Blueberry Pi.brd'], paths[bom_name])
            if structural_findings(summary):
                raise ValueError('existing limited native XML/BOM audit failed')
            by_ref = {}
            for r in bom:
                for ref in (s.strip() for s in r['Parts'].split(',')):
                    if ref in by_ref:
                        raise ValueError('duplicate source BOM reference')
                    by_ref[ref] = r
            for placement in cad:
                ref = placement['reference']
                upstream = by_ref.get(ref)
                mechanical = ref in ('H1', 'H2', 'H3', 'H4', 'LOGO2')
                rows.append(dict(design=layer + '-layer', reference=ref, cad_package=placement['package'],
                                 cad_value=placement['cad_value'], source_bom_row=upstream.get('source_row') if upstream else None,
                                 source_bom_value=upstream.get('Value') if upstream else None,
                                 source_bom_device=upstream.get('Device') if upstream else None,
                                 source_bom_explicit_mpn=upstream.get('MPN', '') if upstream else None,
                                 source_bom_supplier_text=upstream.get('MF') or upstream.get('SUPPLIER', '') if upstream else None,
                                 raw_value_text_matches=(upstream.get('Value', '') == placement['cad_value']) if upstream else None,
                                 classification='mechanical-or-graphic-review-not-automatic-buy-part' if mechanical else 'electronic-or-module-placement-needs-specification',
                                 remaining_gates=['confirm-assembly-population', 'exact-manufacturer-ordercode-and-package-geometry',
                                                  'rating-tolerance-derating-or-module-boundary', 'stock-MOQ-packaging-and-rights',
                                                  'real-CAD-ERC-DRC-and-independent-review'] if not mechanical else ['confirm-non-buy-or-mechanical-part-assembly-role'],
                                 procurement_approved=False, price=None, landed_total=None))
    return rows


def source_evidence(root=ROOT):
    root = Path(root)
    catalogue_sha = hashlib.sha256((root / CATALOGUE_PATH).read_bytes()).hexdigest()
    design = json.loads((root / DESIGN_PATH).read_text())
    if catalogue_sha != CATALOGUE_SHA256 or design.get('catalogue_sha256') != catalogue_sha:
        raise ValueError('immutable 356-entry catalogue identity or design binding changed')
    lock, originals, docs = load_native(root)
    schematic, board = docs['4']
    pins = pin_review(schematic, board, design)
    bad = [row for row in pins if row['status'] != 'matched-assignment-and-CAD-connectivity']
    if bad:
        raise ValueError('manufacturer assignment check failed: ' + json.dumps(bad[:3]))
    mapping = video_mapping(schematic, board)
    reset = checked_pin(schematic, board, 'U$5', 'RESET')
    gaps = bom_gaps(originals)
    findings = [
        dict(id='BUFFER-OE-POWERUP', status='independent-review-required', references=['U2', 'U3', 'U4'],
             source_id='ENG-TI-244-DATASHEET',
             observation='Both OE pins are explicitly tied to GND. The generated board model therefore always enables all18 selected channels.',
             requirement='TI recommends pulling OE to VCC when high impedance during power up/down is required.',
             limitation='No rail-ramp, contention, back-power, voltage, timing or pad behavior is proven; no automatic circuit repair.'),
        dict(id='ADV7611-RESET-SEQUENCING', status='potential-design-issue-independent-review-required', references=['U$5'],
             source_id='ENG-ADI-7611-ORDERING', cad_reset_pad=reset['pad'], cad_reset_net=reset['net'],
             observation='RESET is explicitly on ADV7611_3V3 in both native schematic and board.',
             requirement='ADI Table4 requires a minimum5ms active-low reset; supply sequencing says hold RESET low while rails power up.',
             limitation='A separate held-low reset path is not demonstrated by this net. Review power-on reset behavior and UG180; the chip is NOT modeled by this HDL.')]
    return dict(schema=1, scope='Blueberry four-layer U2/U3/U4 digital buffer boundary ONLY; not the whole board or IC internals',
                source_repository=lock['repository'], source_commit=lock['commit'], source_root_tree=lock['tree_sha'],
                schematic_member='upstream/Hardware/4-Layer-Version/Blueberry Pi.sch',
                board_member='upstream/Hardware/4-Layer-Version/Blueberry Pi.brd',
                schematic_sha256=hashlib.sha256(originals['Hardware/4-Layer-Version/Blueberry Pi.sch']).hexdigest(),
                board_sha256=hashlib.sha256(originals['Hardware/4-Layer-Version/Blueberry Pi.brd']).hexdigest(),
                catalogue_sha256=catalogue_sha,
                pin_assignment_comparisons=len(pins), pin_assignment_mismatches=len(bad),
                pins_with_explicit_nets=sum(bool(r['schematic_sheet_net_pairs']) for r in pins),
                pins_without_explicit_nets=sum(not r['schematic_sheet_net_pairs'] for r in pins),
                pin_review_scope='Manual manufacturer table transcription versus CAD pin assignment and explicit nets or explicit-net absence; not intentional-NC approval or CAD opening/ERC/DRC.',
                lanes=mapping, pin_checks=pins, bom_gaps=gaps, engineering_findings=findings,
                original_native_bytes_changed=False, eagle_opened=False, erc_run=False, drc_run=False,
                semiconductor_internals_reconstructed=False, fabrication_ready=False)
