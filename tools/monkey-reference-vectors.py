#!/usr/bin/env python3
"""Independent Python translation of the pinned Go selector; metadata only, no SVG.
Not a live-service parity test. Regenerates the original deterministic controls.
"""
import hashlib, json, math, re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
s = (ROOT / 'src/lib/monkey/upstream-accessories.ts').read_text()
files = json.loads(s[s.index('=') + 1:s.rindex(' as const;')].strip())
sequence = ['glasses', 'hat', 'misc', 'shirt_and_pants', 'shoes', 'tail', 'mouth']
chances = [.25, .35, .3, .25, .22, .2]
def traits(value):
    value += ''.join(value[i] for i in [4, 2, 0, 19, 23])
    present = [int(value[12+2*i:14+2*i], 16) <= math.floor(255*p) for i,p in enumerate(chances)] + [True]
    offset, output = 24, []
    for category, has in zip(sequence, present):
        if not has:
            continue
        pool = sorted(files[category])
        weights = [float(re.search(r'\[w-([\d.]+)\]', name).group(1)) for name in pool]
        total, start, target = sum(weights), 0, int(value[offset:offset+3], 16)
        picked = pool[0]
        for i, (name, weight) in enumerate(zip(pool, weights)):
            span = max(1, int(weight / total * 4095))
            end = 4095 if i == len(pool)-1 else start+span
            if start <= target < end:
                picked = name
                break
            start += span
        output.append(picked)
        offset += 3 + (6 if '[colorable-random]' in picked else 0)
    return output
hashes = ['0'*64, 'f'*64] + [hashlib.sha256(f'original-pinned-go-control-{i}'.encode()).hexdigest() for i in range(128)]
out = {'schema':1, 'scope':'Independent Python translation of pinned Go selection, not a live API oracle', 'vectors':[{'hash':h,'files':traits(h)} for h in hashes]}
p = ROOT / 'tests/fixtures/haiku-workbench/monkey-traits.json'
p.write_text(json.dumps(out, indent=2)+'\n')
print('Wrote', len(hashes), 'deterministic controls')
