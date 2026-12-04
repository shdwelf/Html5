#!/usr/bin/env python3
"""Optional independent fixture reproduction; never imported by an app/test runtime."""
import argparse
from importlib.metadata import version
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

def fixtures():
    if version('py-enigma') != '1.0.2' or version('pyproj') != '3.7.2':
        raise RuntimeError('Use the documented exact reference package versions')
    from enigma.machine import EnigmaMachine
    from enigma.rotors.data import ROTORS, REFLECTORS
    from pyproj import Transformer
    rows = []
    cases = [
        ('M3-basic', 'I II III', 'B', [0, 0, 0], 'AAA', '', 'AAAAAHELLOWORLD'),
        ('M3-double-step', 'I II III', 'B', [0, 0, 0], 'ADU', '', 'AAAAA'),
        ('M3-six', 'VI VII VIII', 'C', [5, 11, 20], 'MZN', 'AB CD EF GH IJ KL', 'ENIGMATESTMESSAGE'),
        ('M4-beta', 'Beta II IV I', 'B-Thin', [0, 0, 0, 21], 'VJNA', 'AT BL DF GJ HM NW OP QY RZ VX', 'ENIGMATEST'),
        ('M4-gamma', 'Gamma V II IV', 'C-Thin', [1, 3, 5, 7], 'QWER', 'AV BS CG DL FU HZ IN KM OW RX', 'SECRETMESSAGE'),
    ]
    reflector_ids = {'B': 'UKW-B', 'C': 'UKW-C', 'B-Thin': 'UKW-B Thin', 'C-Thin': 'UKW-C Thin'}
    for name, rotors, reflector, rings, pos, plugs, plain in cases:
        machine = EnigmaMachine.from_key_sheet(rotors=rotors, reflector=reflector, ring_settings=rings, plugboard_settings=plugs)
        machine.set_display(pos)
        cipher = machine.process_text(plain)
        machine.set_display(pos)
        states = []
        for char in plain:
            machine.key_press(char)
            states.append(machine.get_display())
        rows.append(dict(name=name, model='M4' if len(rotors.split()) == 4 else 'M3', rotors=rotors.split(), reflector=reflector_ids[reflector], ringSettings=[i + 1 for i in rings], rotorPositions=list(pos), plugboard=[list(p) for p in plugs.split()], plain=plain, cipher=cipher, states=states))
    enigma = dict(generator='py-enigma 1.0.2, installed in ignored development cache; not a runtime dependency', convention='py-enigma ring settings are zero-based; fixture ringSettings are one-based as in the full supplied UI', rows=rows, wiringReference=dict(rotors={k: v['wiring'] for k, v in ROTORS.items()}, reflectors=REFLECTORS))
    rows = []
    for lat, lon, zone, hemisphere in [(0, 0, 31, 'N'), (52.51627, 13.37772, 33, 'N'), (-33.8568, 151.2153, 56, 'S'), (60, 6, 32, 'N'), (78, 20, 33, 'N'), (0, 180, 60, 'N')]:
        epsg = (32600 if hemisphere == 'N' else 32700) + zone
        easting, northing = Transformer.from_crs(4326, epsg, always_xy=True).transform(lon, lat)
        rows.append(dict(lat=lat, lon=lon, zone=zone, hemisphere=hemisphere, easting=easting, northing=northing, epsg=epsg))
    utm = dict(source='pyproj 3.7.2 / PROJ reference, always_xy=True; WGS84 EPSG:4326 to stated EPSG. Development-only ignored installation, no runtime dependency.', toleranceMeters=0.1, rows=rows)
    return {'cipher-enigma-reference.json': enigma, 'gcw-utm-proj.json': utm}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Compare existing fixtures without writing')
    args = parser.parse_args()
    for name, value in fixtures().items():
        path = ROOT / 'tests' / 'fixtures' / name
        if args.check:
            if json.loads(path.read_text()) != value:
                raise RuntimeError('Independent reference fixture drift: ' + name)
        else:
            path.write_text(json.dumps(value, indent=2) + '\n')
        print(('Verified ' if args.check else 'Wrote ') + name)

if __name__ == '__main__':
    main()
