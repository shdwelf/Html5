"""Original synthetic PDF tests; no archive/driver/owner documents or secrets."""
import importlib.util
from io import BytesIO
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, DecodedStreamObject, DictionaryObject, NameObject, NumberObject

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('impose_booklet', ROOT/'tools/document-workshop/impose-booklet.py')
booklet = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(booklet)


def source_pdf(count=7, configure=None):
    writer = PdfWriter()
    for number in range(1, count+1):
        page = writer.add_blank_page(width=360, height=540)
        font = DictionaryObject({NameObject('/Type'): NameObject('/Font'), NameObject('/Subtype'): NameObject('/Type1'), NameObject('/BaseFont'): NameObject('/Helvetica')})
        # Original tiny raster XObject: asymmetric colored quadrants exercise
        # image-resource cloning/paint as well as vector rectangles and text.
        image = DecodedStreamObject()
        image.update({NameObject('/Type'): NameObject('/XObject'), NameObject('/Subtype'): NameObject('/Image'),
                      NameObject('/Width'): NumberObject(4), NameObject('/Height'): NumberObject(4),
                      NameObject('/ColorSpace'): NameObject('/DeviceRGB'), NameObject('/BitsPerComponent'): NumberObject(8)})
        image.set_data(bytes([244,70,61]*2+[39,174,96]*2)*2+bytes([25,55,200]*2+[250,220,30]*2)*2)
        page[NameObject('/Resources')] = DictionaryObject({NameObject('/Font'): DictionaryObject({NameObject('/F1'): writer._add_object(font)}),
                                                          NameObject('/XObject'): DictionaryObject({NameObject('/Im1'): writer._add_object(image)})})
        content = DecodedStreamObject()
        content.set_data(f'q 0.2 0.4 0.7 rg 20 20 320 500 re f Q\nq 80 0 0 80 40 80 cm /Im1 Do Q\nBT /F1 24 Tf 1 1 1 rg 40 270 Td (SOURCE-PAGE-{number:02}) Tj ET'.encode('ascii'))
        page[NameObject('/Contents')] = writer._add_object(content)
    writer.add_metadata({'/Title': 'PRIVATE SOURCE METADATA MUST NOT BE COPIED'})
    if configure:
        configure(writer)
    stream = BytesIO()
    writer.write(stream)
    return stream.getvalue()


class BookletImposition(unittest.TestCase):
    def test_page_order_pads_only_last_signature_and_never_duplicates_content(self):
        for count in range(1,65):
            for signature in (8,16):
                faces = booklet.signature_plan(count,signature)
                actual = [p for face in faces for p in face['pages'] if p is not None]
                self.assertEqual(sorted(actual),list(range(1,count+1)))
                self.assertEqual(len(faces)*2,((count+3)//4)*4)
                for face in faces:
                    offset=(face['signature']-1)*signature
                    padded=((min(signature,count-offset)+3)//4)*4
                    if all(n is not None for n in face['pages']):
                        self.assertEqual(sum(face['pages']),2*offset+padded+1)
        self.assertEqual([f['pages'] for f in booklet.signature_plan(7,8)],[[None,1],[2,7],[6,3],[4,5]])
        self.assertEqual([f['pages'] for f in booklet.signature_plan(17,16)][-2:],[[None,17],[None,None]])
        for args in [(0,8),(65,8),(True,8),(1,4),(1,9)]:
            with self.assertRaises(ValueError):
                booklet.signature_plan(*args)

    def test_right_binding_mirrors_every_face_without_changing_signatures_or_source_order(self):
        for count in range(1,65):
            for signature in (8,16):
                left=booklet.signature_plan(count,signature,'left')
                right=booklet.signature_plan(count,signature,'right')
                self.assertEqual(len(left),len(right))
                for l,r in zip(left,right):
                    self.assertEqual({k:v for k,v in l.items() if k!='pages'},
                                     {k:v for k,v in r.items() if k!='pages'})
                    self.assertEqual(r['pages'],list(reversed(l['pages'])))
                self.assertEqual(sorted(n for face in right for n in face['pages'] if n is not None),list(range(1,count+1)))
        self.assertEqual([f['pages'] for f in booklet.signature_plan(7,8,'right')],[[1,None],[7,2],[3,6],[5,4]])
        self.assertEqual([f['pages'] for f in booklet.signature_plan(19,16,'right')][-2:],[[17,None],[19,18]])
        for binding in ('rtl','top','',None,False):
            with self.assertRaises(ValueError):booklet.signature_plan(7,8,binding)
            with self.assertRaises(ValueError):booklet.impose_pdf(source_pdf(1),'a4',8,binding)

    def test_right_bound_real_content_uses_the_mirrored_slot_not_mirrored_text(self):
        data=source_pdf()
        left,_,_=booklet.impose_pdf(data,'letter',8,'left')
        output,order,receipt=booklet.impose_pdf(data,'letter',8,'right')
        self.assertNotEqual(left,output)
        self.assertEqual(output,booklet.impose_pdf(data,'letter',8,'right')[0])
        self.assertEqual(receipt['binding'],'right'); self.assertEqual(order['binding'],'right')
        self.assertEqual(receipt['source']['sha256'],booklet.sha256(data).hexdigest())
        reader=PdfReader(BytesIO(output))
        for page,face in zip(reader.pages,order['faces']):
            self.assertEqual(page.extract_text().split(),[f'SOURCE-PAGE-{n:02}' for n in face['pages'] if n is not None])
            for slot,placement in enumerate(face['placements']):
                if placement:
                    self.assertEqual(placement['sourcePage'],face['pages'][slot])
                    self.assertEqual(placement['slot'],slot)
                    self.assertGreater(placement['scale'],0,'text/content is not reflected with a negative scale')
                    if slot==0:
                        self.assertLess(placement['x'],396)
                    else:
                        self.assertGreater(placement['x'],396)
        self.assertIn('no bidi/text reshaping',receipt['scope'])

    def test_real_vector_pdf_has_physical_faces_correct_text_and_deterministic_receipt(self):
        data=source_pdf()
        for paper,size in booklet.PAPERS.items():
            output,order,receipt=booklet.impose_pdf(data,paper,8)
            self.assertEqual(booklet.impose_pdf(data,paper,8)[0],output)
            reader=PdfReader(BytesIO(output),strict=True)
            self.assertFalse(reader.is_encrypted)
            self.assertEqual(len(reader.pages),4)
            self.assertNotIn('PRIVATE SOURCE',str(reader.metadata))
            self.assertEqual(receipt['blankSlots'],1)
            self.assertEqual(receipt['output']['faces'],4)
            for page,face in zip(reader.pages,order['faces']):
                self.assertAlmostEqual(float(page.mediabox.width),size[0],places=5)
                self.assertAlmostEqual(float(page.mediabox.height),size[1],places=5)
                text=page.extract_text()
                expected=[f'SOURCE-PAGE-{n:02}' for n in face['pages'] if n is not None]
                self.assertEqual(text.split(),expected)
                for placement in face['placements']:
                    if placement:
                        self.assertGreaterEqual(placement['x'],booklet.MARGIN)
                        self.assertGreaterEqual(placement['y'],booklet.MARGIN)
                        self.assertLessEqual(placement['x']+placement['width'],size[0]-booklet.MARGIN+1e-7)
                        self.assertLessEqual(placement['scale'],1)
                booklet.check_static_graph(reader)

    def test_rotated_cropped_and_userunit_pages_fit_without_stretch_or_source_mutation(self):
        def configure(writer):
            page=writer.pages[0]
            page.cropbox.lower_left=(20,30)
            page.cropbox.upper_right=(340,500)
            page.rotate(90)
            page[NameObject('/UserUnit')]=NumberObject(2)
        data=source_pdf(1,configure)
        output,order,receipt=booklet.impose_pdf(data,'letter',8)
        original=PdfReader(BytesIO(data)).pages[0]
        self.assertEqual(original.rotation,90)
        self.assertEqual(original.user_unit,2)
        placement=order['faces'][0]['placements'][1]
        self.assertAlmostEqual(placement['width']/placement['height'],470/320)
        self.assertEqual(PdfReader(BytesIO(output)).pages[0].rotation,0)
        self.assertEqual(receipt['source']['pages'],1)
        self.assertEqual(receipt['blankSlots'],3)

    def test_encryption_actions_annotations_forms_attachments_and_external_streams_refused(self):
        variants=[lambda w:w.encrypt(''), lambda w:w.encrypt('synthetic-only'),
                  lambda w:w._root_object.update({NameObject('/OpenAction'):DictionaryObject()}),
                  lambda w:w._root_object.update({NameObject('/AcroForm'):DictionaryObject()}),
                  lambda w:w.pages[0].update({NameObject('/Annots'):ArrayObject()}),
                  lambda w:w.add_attachment('synthetic.txt',b'not executed')]
        for configure in variants:
            with self.assertRaises(ValueError):
                booklet.impose_pdf(source_pdf(1,configure))
        def external(writer):
            stream=writer.pages[0]['/Contents']
            stream[NameObject('/F')]=NameObject('/External')
        with self.assertRaisesRegex(ValueError,'External PDF stream'):
            booklet.impose_pdf(source_pdf(1,external))

    def test_page_stream_and_container_bounds_fail_closed(self):
        with self.assertRaises(ValueError):booklet.impose_pdf(source_pdf(0))
        with self.assertRaises(ValueError):booklet.impose_pdf(source_pdf(65))
        with self.assertRaises(ValueError):booklet.impose_pdf(b'not PDF')
        with self.assertRaises(ValueError):booklet.impose_pdf(source_pdf(1),'unknown')
        with patch.object(booklet,'MAX_STREAM',32):
            # The parser's declared-stream bound now refuses this before our
            # decoded-stream graph check, rather than allocating the content.
            with self.assertRaisesRegex(ValueError,'parser/bounds refusal.*LimitReachedError'):booklet.impose_pdf(source_pdf(1))
        def bad_crop(w):w.pages[0].cropbox.upper_right=(500,800)
        with self.assertRaisesRegex(ValueError,'inside MediaBox'):booklet.impose_pdf(source_pdf(1,bad_crop))
        def odd_rotation(w):w.pages[0][NameObject('/Rotate')]=NumberObject(13)
        with self.assertRaisesRegex(ValueError,'orthogonal'):booklet.impose_pdf(source_pdf(1,odd_rotation))

    def test_actual_bounded_cli_refuses_existing_outputs_symlinks_and_cleans_partial_failure(self):
        with TemporaryDirectory(prefix='booklet-control-') as folder:
            base=Path(folder)
            source=base/'source.pdf'
            source.write_bytes(source_pdf())
            out=base/'output'
            def run(path=source,dest=out,binding='left'):
                return subprocess.run([sys.executable,str(ROOT/'tools/document-workshop/impose-booklet.py'),str(path),
                                       '--output',str(dest),'--paper','letter','--signature','8','--binding',binding],
                                      capture_output=True,text=True,env=os.environ.copy(),timeout=70)
            result=run()
            self.assertEqual(result.returncode,0,result.stderr)
            receipt=json.loads(result.stdout)
            self.assertEqual(receipt,json.loads((out/'receipt.json').read_text()))
            self.assertEqual(receipt['binding'],'left')
            right=run(dest=base/'right-bound',binding='right')
            self.assertEqual(right.returncode,0,right.stderr)
            self.assertEqual(json.loads(right.stdout)['binding'],'right')
            self.assertEqual(json.loads((base/'right-bound/page-order.json').read_text())['faces'][0]['pages'],[1,None])
            self.assertNotEqual(run(dest=base/'invalid-binding',binding='rtl').returncode,0)
            self.assertFalse((base/'invalid-binding').exists())
            self.assertEqual(sorted(p.name for p in out.iterdir()),['booklet.pdf','page-order.json','receipt.json'])
            before=(out/'booklet.pdf').read_bytes()
            self.assertNotEqual(run().returncode,0)
            self.assertEqual((out/'booklet.pdf').read_bytes(),before)
            link=base/'symlink.pdf'
            link.symlink_to(source)
            self.assertNotEqual(run(link,base/'linked-output').returncode,0)
            bad=base/'bad.pdf'
            bad.write_bytes(b'%PDF-1.4\nnot a real PDF\n')
            failed=base/'failed-output'
            self.assertNotEqual(run(bad,failed).returncode,0)
            self.assertFalse(failed.exists())
            huge=base/'huge.pdf'
            with huge.open('wb') as f:f.truncate(booklet.MAX_INPUT+1)
            self.assertNotEqual(run(huge,base/'oversize-output').returncode,0)
            self.assertFalse((base/'oversize-output').exists())


if __name__=='__main__':
    unittest.main()
