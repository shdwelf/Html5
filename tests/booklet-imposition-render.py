#!/usr/bin/env python3
"""Independent MuPDF proof of ORIGINAL synthetic booklet content, not a printer test.
Requires the explicit pinned test dependency; a missing renderer is an error.
"""
import argparse
from hashlib import sha256
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys

import pymupdf
from pypdf.generic import NameObject, NumberObject

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('booklet_fixtures', ROOT/'tests/test_booklet_imposition.py')
fixtures = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(fixtures)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path, help='NEW proof directory, never an existing folder')
    args = parser.parse_args()
    if pymupdf.VersionBind != '1.26.6':
        raise ValueError('Install the pinned test renderer, PyMuPDF 1.26.6')
    args.output.mkdir(parents=True, exist_ok=False)
    summary = {'schema': 'synthetic-booklet-render-proof/2', 'renderer': f'PyMuPDF {pymupdf.VersionBind}',
               'scope': 'Original synthetic vector/text/asymmetric-raster PDF fixtures only. Independent digital text/placement/pixel checks; no physical printer, driver, native device or hostile-document safety acceptance.', 'cases': []}
    # Exercise all orthogonal rotations, cropped offsets, /UserUnit, both
    # physical papers, partial signatures and an additional 16-page signature.
    def configure(writer):
        for i, page in enumerate(writer.pages):
            page.rotate((i % 4)*90)
            if i % 2:
                page.cropbox.lower_left=(20,30)
                page.cropbox.upper_right=(340,500)
            if i % 3 == 2:
                page[NameObject('/UserUnit')]=NumberObject(2)
    # Independent hand-worked folding references, not the tool's own planner.
    left_pairs = {
        7: [[None,1],[2,7],[6,3],[4,5]],
        19: [[16,1],[2,15],[14,3],[4,13],[12,5],[6,11],[10,7],[8,9],[None,17],[18,19]],
    }
    for count, signature in [(7,8),(19,16)]:
        source = fixtures.source_pdf(count, configure)
        path = args.output/f'original-{count}-pages.pdf'
        path.write_bytes(source)
        with pymupdf.open(stream=source,filetype='pdf') as original:
            for paper in ('letter','a4'):
                for binding in ('left','right'):
                    folder = args.output/f'{paper}-{count}-sig{signature}-{binding}'
                    result = subprocess.run([sys.executable,str(ROOT/'tools/document-workshop/impose-booklet.py'),str(path),
                                             '--output',str(folder),'--paper',paper,'--signature',str(signature),'--binding',binding],
                                            capture_output=True,text=True,env=os.environ.copy(),timeout=70)
                    if result.returncode:
                        raise AssertionError(result.stderr[-2400:])
                    receipt = json.loads(result.stdout)
                    output = (folder/'booklet.pdf').read_bytes()
                    assert receipt == json.loads((folder/'receipt.json').read_text())
                    assert receipt['source']['sha256'] == sha256(source).hexdigest()
                    assert receipt['output']['sha256'] == sha256(output).hexdigest()
                    order = json.loads((folder/'page-order.json').read_text())['faces']
                    expected_pairs = left_pairs[count] if binding == 'left' else [list(reversed(pair)) for pair in left_pairs[count]]
                    assert [face['pages'] for face in order] == expected_pairs
                    assert receipt['binding'] == binding
                    case = {'paper':paper,'binding':binding,'sourcePages':count,'signature':signature,
                            'faces':len(order),'contentPlacements':0,'sampledPixels':0,'blankSlots':0,
                            'sourceSha256':sha256(source).hexdigest(),'outputSha256':sha256(output).hexdigest(),
                            'outputBytes':len(output)}
                    with pymupdf.open(stream=output,filetype='pdf') as imposed:
                        assert len(imposed) == len(order)
                        for face_index,(page, face) in enumerate(zip(imposed,order)):
                            assert abs(page.rect.width-receipt['pageSizePoints'][0]) < 0.001
                            assert abs(page.rect.height-receipt['pageSizePoints'][1]) < 0.001
                            text = page.get_text()
                            expected = [f'SOURCE-PAGE-{n:02}' for n in face['pages'] if n is not None]
                            assert sorted(text.split()) == sorted(expected),(paper,face_index,text,expected)
                            for slot, placement in enumerate(face['placements']):
                                if placement is None:
                                    # Entire printable slot must be white. It is
                                    # not enough to have omitted its text layer.
                                    x = fixtures.booklet.MARGIN + slot*((page.rect.width-48)/2+12)
                                    rect=pymupdf.Rect(x+2,20,x+(page.rect.width-48)/2-2,page.rect.height-20)
                                    pix=page.get_pixmap(clip=rect,alpha=False)
                                    assert min(pix.samples) == 255,'non-white blank slot'
                                    case['blankSlots'] += 1
                                    continue
                                number=placement['sourcePage']
                                assert number == expected_pairs[face_index][slot] and placement['slot'] == slot
                                source_page=original[number-1]
                                left=placement['x']; bottom=placement['y']
                                rect=pymupdf.Rect(left,page.rect.height-bottom-placement['height'],
                                                  left+placement['width'],page.rect.height-bottom)
                                cell_w=(page.rect.width-48)/2
                                cell_x=18+slot*(cell_w+12)
                                assert rect.x0 >= cell_x-0.001 and rect.x1 <= cell_x+cell_w+0.001
                                assert page.get_text(clip=rect).split() == [f'SOURCE-PAGE-{number:02}'], (binding,face_index,slot,'wrong text in physical slot')
                                # MuPDF page rectangles are float32; allow 0.001 pt
                                # (well below a raster pixel), not a layout margin.
                                assert rect.x0 >= 18-0.001 and rect.y0 >= 18-0.001
                                assert rect.x1 <= page.rect.width-18+0.001 and rect.y1 <= page.rect.height-18+0.001
                                factor=2*placement['width']/source_page.rect.width
                                a=source_page.get_pixmap(matrix=pymupdf.Matrix(factor,factor),alpha=False)
                                b=page.get_pixmap(matrix=pymupdf.Matrix(2,2),clip=rect,alpha=False)
                                assert abs(a.width-b.width)<=1 and abs(a.height-b.height)<=1
                                samples_a=a.samples; samples_b=b.samples
                                differences=[]
                                # Dense interior grid verifies actual paint, not
                                # just the independent parser's text ordering.
                                # Avoid borders where subpixel rasterization differs.
                                for yy in range(1,30):
                                    for xx in range(1,24):
                                        ax=min(a.width-1,int(a.width*xx/24)); ay=min(a.height-1,int(a.height*yy/30))
                                        bx=min(b.width-1,int(b.width*xx/24)); by=min(b.height-1,int(b.height*yy/30))
                                        i=ay*a.stride+ax*a.n; j=by*b.stride+bx*b.n
                                        differences.append(max(abs(samples_a[i+c]-samples_b[j+c]) for c in range(3)))
                                # Sparse edge/text antialias disagreement is allowed;
                                # a wrong/missing page, crop or orientation is not.
                                bad=sum(d>35 for d in differences)
                                assert bad/len(differences)<0.035,(paper,face_index,number,bad,len(differences))
                                case['sampledPixels']+=len(differences)
                                case['contentPlacements']+=1
                            if count == 7:
                                page.get_pixmap(matrix=pymupdf.Matrix(1,1),alpha=False).save(folder/f'face-{face_index+1:02}.png')
                    assert case['contentPlacements'] == count
                    summary['cases'].append(case)
    (args.output/'verification.json').write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps(summary,indent=2))


if __name__=='__main__':
    main()
