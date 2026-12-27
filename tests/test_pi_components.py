"""Independent synthetic controls + exact retained public component observations.

No internet, orders, downloaded code, CAD or upstream actions run. Synthetic
PDFs/XLSX live in temporary directories. A passing test is not procurement,
licence, electrical or all356 sourcing acceptance.
"""
import base64
from collections import Counter
import copy
import csv
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import warnings
import zipfile

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools/pi-research'))
import component_sources as sources
import component_documents as documents
import components
from core import load_inputs, project
from build import write_csv

OUTPUT=ROOT/'docs/catalogues/pi-research'
HAS_OPENPYXL=importlib.util.find_spec('openpyxl') is not None
HAS_PYPDF=importlib.util.find_spec('pypdf') is not None


def entry(data=b'authored fixture\n', name='Hardware/doc.txt', sid='TEST-DOCUMENT'):
    return dict(id=sid,kind='github-blob',repository='fixture/board',commit='a'*40,
                tree_sha='b'*40,path=name,bytes=len(data),
                git_blob_sha1=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest(),
                sha256=hashlib.sha256(data).hexdigest())


def api_fixture(e,data=b'authored fixture\n'):
    prefix='repos/fixture/board/git/'
    return {
        prefix+'commits/'+e['commit']:{'sha':e['commit'],'tree':{'sha':e['tree_sha']},
            'committer':{'date':'2026-01-01T00:00:00Z'}},
        prefix+'trees/'+e['tree_sha']:{'sha':e['tree_sha'],'truncated':False,
            'tree':[{'path':'Hardware','type':'tree','mode':'040000','sha':'c'*40}]},
        prefix+'trees/'+'c'*40:{'sha':'c'*40,'truncated':False,'tree':[{
            'path':Path(e['path']).name,'type':'blob','mode':'100644',
            'size':e['bytes'],'sha':e['git_blob_sha1']}]},
        prefix+'blobs/'+e['git_blob_sha1']:{'sha':e['git_blob_sha1'],'encoding':'base64',
            'size':len(data),'content':base64.b64encode(data).decode()}}


def author_xlsx(rows):
    from openpyxl import Workbook
    book=Workbook();sheet=book.active
    for row in rows:sheet.append(row)
    with io.BytesIO() as stream:
        book.save(stream);result=stream.getvalue()
    book.close()
    return result


def archive_with(data,name,payload):
    with zipfile.ZipFile(io.BytesIO(data)) as original:
        members={i.filename:original.read(i) for i in original.infolist()}
    members[name]=payload
    with io.BytesIO() as buffer:
        with zipfile.ZipFile(buffer,'w',zipfile.ZIP_DEFLATED) as out:
            for path,content in members.items():out.writestr(path,content)
        return buffer.getvalue()


class AcquisitionControls(unittest.TestCase):
    def test_exact_two_hash_algorithms_and_size_are_independent(self):
        e=entry();self.assertEqual(sources.verify(e,b'authored fixture\n'),e['sha256'])
        for field,value in [('bytes',2),('bytes',True),('git_blob_sha1','0'*40),('sha256','0'*64)]:
            with self.subTest(field=field):
                with self.assertRaises(ValueError):sources.verify(dict(e,**{field:value}),b'authored fixture\n')

    def test_paths_reject_traversal_normalization_controls_and_symlinks(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)/'root';root.mkdir();(root/'escape').symlink_to(Path(temp),target_is_directory=True)
            for path in ['../bad','/bad','a/../bad','a\\bad','a//b','a/./b','.','','bad\nname','escape/outside']:
                with self.subTest(path=path):
                    with self.assertRaises(ValueError):sources.checked_path(root,path)
            self.assertEqual(sources.checked_path(root,'a/file.txt'),root/'a/file.txt')

    def test_preflight_refuses_duplicates_bad_metadata_and_boolean_sizes(self):
        e=entry()
        for fields in [{'id':'../bad'},{'repository':'fixture/board?bad'},{'tree_sha':'bad'},
                       {'path':'../bad'},{'bytes':True},{'sha256':'bad'}]:
            with self.subTest(fields=fields):
                with self.assertRaises(ValueError):sources.validate_entries([dict(e,**fields)])
        with self.assertRaises(ValueError):sources.validate_entries([e,dict(e,id='TEST-OTHER')])
        with self.assertRaises(ValueError):sources.validate_entries([e,dict(e,path='Hardware/other.txt')])

    def test_count_byte_and_read_bounds_fail_closed(self):
        with patch.object(sources,'MAX_SOURCES',0):
            with self.assertRaises(ValueError):sources.validate_entries([entry()])
        with patch.object(sources,'MAX_TOTAL',1):
            with self.assertRaises(ValueError):sources.validate_entries([entry()])
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)/'big';p.write_bytes(b'a'*65)
            with patch.object(sources,'MAX_FILE',64):
                with self.assertRaises(ValueError):sources.bounded_source(p)

    def test_commit_and_root_are_not_the_same_identity(self):
        e=entry();api=api_fixture(e);prefix='repos/fixture/board/git/'
        result=sources.verify_membership(e,lambda p:api[p])
        self.assertEqual(result['commit'],'a'*40);self.assertEqual(result['tree_sha'],'b'*40)
        self.assertIsNone(result['independent_retrieval_timestamp'])
        for changed in [{'sha':'0'*40,'tree':{'sha':'b'*40}}, {'sha':'a'*40,'tree':{'sha':'0'*40}}]:
            api[prefix+'commits/'+e['commit']]=changed
            with self.assertRaises(ValueError):sources.verify_membership(e,lambda p:api[p])

    def test_membership_rejects_missing_wrong_type_size_blob_or_truncated_tree(self):
        e=entry();prefix='repos/fixture/board/git/';key=prefix+'trees/'+'c'*40
        for updates in [{'type':'tree'},{'mode':'120000'},{'sha':'0'*40},{'size':999},{'path':'other.txt'}]:
            api=api_fixture(e);api[key]['tree'][0].update(updates)
            with self.subTest(updates=updates):
                with self.assertRaises(ValueError):sources.verify_membership(e,lambda p:api[p])
        for mutation in ['truncated','duplicate']:
            api=api_fixture(e)
            if mutation=='truncated':api[key]['truncated']=True
            else:api[key]['tree']*=2
            with self.assertRaises(ValueError):sources.verify_membership(e,lambda p:api[p])

    def test_membership_lookups_are_cached_without_hiding_new_path_mismatch(self):
        e=entry();api=api_fixture(e);calls=[];cache={}
        def lookup(p):calls.append(p);return api[p]
        sources.verify_membership(e,lookup,cache);sources.verify_membership(e,lookup,cache)
        self.assertEqual(len(calls),3)
        with self.assertRaises(ValueError):sources.verify_membership(dict(e,path='Hardware/absent.txt'),lookup,cache)

    def test_default_offline_acquisition_does_not_call_network_or_execute(self):
        data=b'authored fixture\n';e=entry(data)
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/e['repository']/e['path'];path.parent.mkdir(parents=True);path.write_bytes(data)
            def forbidden(_):raise AssertionError('offline network call')
            result=sources.acquire([e],temp,api=forbidden)
            self.assertEqual(len(result),1);self.assertIs(result[0]['executed'],False)
            self.assertIs(result[0]['stock_verified'],False)
            self.assertNotIn('pin_verification',result[0],'offline rehash is not a fresh API membership check')
            path.unlink()
            with self.assertRaises(FileNotFoundError):sources.acquire([e],temp,api=forbidden)

    def test_explicit_missing_fetch_requires_membership_and_exact_base64_payload(self):
        e=entry();api=api_fixture(e)
        with tempfile.TemporaryDirectory() as temp:
            result=sources.acquire([e],temp,fetch=True,api=lambda p:api[p])
            self.assertEqual(result[0]['pin_verification']['method'],sources.PIN_METHOD)
            self.assertEqual((Path(temp)/e['repository']/e['path']).read_bytes(),b'authored fixture\n')
        for mutation in [{'content':'not base64!'},{'size':3},{'sha':'0'*40}]:
            bad=api_fixture(e);bad['repos/fixture/board/git/blobs/'+e['git_blob_sha1']].update(mutation)
            with tempfile.TemporaryDirectory() as temp, self.subTest(mutation=mutation):
                with self.assertRaises(ValueError):sources.acquire([e],temp,fetch=True,api=lambda p:bad[p])
                self.assertFalse((Path(temp)/e['repository']/e['path']).exists())


class PageSelectionControls(unittest.TestCase):
    def test_default_and_explicit_page_selection_are_bounded_and_deduplicated(self):
        self.assertEqual(documents.selected_pages(1),[1]);self.assertEqual(documents.selected_pages(19),[1,2,3,19])
        self.assertEqual(documents.selected_pages(19,[7,5,7]),[5,7])
        for count,selection in [(0,None),(513,None),(True,None),(2,[]),(3,[True]),(3,[4]),(3,[-1]),(3,(1,2)),(100,list(range(1,26)))]:
            with self.subTest(count=count,selection=selection):
                with self.assertRaises(ValueError):documents.selected_pages(count,selection)


@unittest.skipUnless(HAS_OPENPYXL,'optional hash-pinned workbook dependency absent')
class WorkbookExtractionControls(unittest.TestCase):
    def extract(self,data):
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)/'fixture.xlsx';p.write_bytes(data)
            return documents.extract_xlsx(entry(data,'Hardware/fixture.xlsx'),p)

    def test_scalar_cells_and_literal_formula_looking_strings_are_not_evaluated(self):
        from openpyxl import Workbook
        b=Workbook();b.active.append(['ref','qty','literal']);b.active.append(['U1',1,'=1+1'])
        b.active['C2'].data_type='s'
        with io.BytesIO() as buffer:b.save(buffer);data=buffer.getvalue()
        b.close();r=self.extract(data)
        self.assertEqual(r['sheets'][0]['rows'][1]['cells'],['U1',1,'=1+1'])
        self.assertFalse(r['formula_or_macro_execution']);self.assertFalse(r['component_or_procurement_approval'])

    def test_actual_formula_is_refused_without_cached_result_or_execution(self):
        with self.assertRaisesRegex(ValueError,'formula'):
            self.extract(author_xlsx([['ref','qty'],['U1','=1+1']]))

    def test_macros_connections_and_xml_entities_are_refused_before_workbook_loading(self):
        original=author_xlsx([['U1',1]])
        for name,payload in [('xl/vbaProject.bin',b'inert authored marker'),
                             ('xl/externalLinks/externalLink1.xml',b'<link/>'),
                             ('xl/connections.xml',b'<connections/>'),
                             ('xl/worksheets/sheet1.xml',b'<!DOCTYPE x [<!ENTITY fixture "no expansion">]><x/>'),
                             ('xl/worksheets/sheet1.xml','<?xml version="1.0"?><x/>'.encode('utf-16'))]:
            data=archive_with(original,name,payload)
            with self.subTest(name=name), patch('openpyxl.load_workbook') as load:
                with self.assertRaises(ValueError):self.extract(data)
                load.assert_not_called()

    def test_declared_rows_columns_and_sheets_are_bounded(self):
        from openpyxl import Workbook
        for row,col,sheets in [(4097,1,1),(1,49,1),(1,1,9)]:
            book=Workbook();book.active.cell(row,col,'scalar')
            for _ in range(sheets-1):book.create_sheet()
            with io.BytesIO() as buffer:book.save(buffer);data=buffer.getvalue()
            book.close()
            with self.subTest(row=row,col=col,sheets=sheets):
                with self.assertRaises(ValueError):self.extract(data)

    def test_duplicate_archive_members_are_not_silently_selected(self):
        data=author_xlsx([['U1',1]])
        with io.BytesIO(data) as buffer:
            with warnings.catch_warnings():
                warnings.simplefilter('ignore',UserWarning)
                with zipfile.ZipFile(buffer,'a') as z:z.writestr('xl/workbook.xml',b'<invalid/>')
            tampered=buffer.getvalue()
        with self.assertRaisesRegex(ValueError,'ZIP'):self.extract(tampered)

    def test_a_bad_document_does_not_hide_an_independent_success(self):
        bad=author_xlsx([['U1','=1+1']]);good=author_xlsx([['U1',1]])
        entries=[entry(bad,'Hardware/bad.xlsx','TEST-BAD'),entry(good,'Hardware/good.xlsx','TEST-GOOD')]
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            for e,data in zip(entries,[bad,good]):
                p=root/'sources'/e['repository']/e['path'];p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
            result=documents.extract_batch(entries,root/'sources',root/'output')
            self.assertEqual([r['extraction_status'] for r in result],['blocked','text-extracted-not-manually-reviewed'])
            self.assertIn('formula',result[0]['error'])
            self.assertFalse(json.loads((root/'output/TEST-GOOD.json').read_text())['component_or_procurement_approval'])

    def test_nonfinite_parser_scalar_is_refused_not_serialized_as_json_nan(self):
        data=author_xlsx([['U1',1]])
        sheet=SimpleNamespace(max_row=1,max_column=1,title='Sheet',
            iter_rows=lambda:iter([(SimpleNamespace(data_type='n',value=float('nan')),)]))
        class AuthoredReader:
            sheetnames=['Sheet']
            def __iter__(self):return iter([sheet])
            def close(self):pass
        with patch('openpyxl.load_workbook',return_value=AuthoredReader()):
            with self.assertRaisesRegex(ValueError,'non-finite'):self.extract(data)

    def test_batch_cli_returns_nonzero_but_retains_successful_independent_results(self):
        (ROOT/'.cache').mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=ROOT/'.cache',prefix='pi-component-test-') as temp:
            root=Path(temp);entries=[]
            for filename,value,sid in [('bad.xlsx','=1+1','TEST-BAD'),('good.xlsx',1,'TEST-GOOD')]:
                data=author_xlsx([['U1',value]]);e=entry(data,'Hardware/'+filename,sid);entries.append(e)
                p=root/'sources'/e['repository']/e['path'];p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
            (root/'ledger.json').write_text(json.dumps({'sources':entries}))
            process=subprocess.run([sys.executable,str(ROOT/'tools/pi-research/component_documents.py'),
                '--ledger',str(root/'ledger.json'),'--source-dir',str(root/'sources'),'--output',str(root/'out')],
                capture_output=True,text=True,timeout=30,check=False)
            self.assertEqual(process.returncode,2,process.stdout+process.stderr)
            self.assertEqual(len(process.stdout.splitlines()),2)
            self.assertIn('TEST-BAD',process.stderr);self.assertTrue((root/'out/TEST-GOOD.json').exists())


@unittest.skipUnless(HAS_PYPDF,'optional hash-pinned pypdf dependency absent')
class PdfExtractionControls(unittest.TestCase):
    def author_pdf(self,encrypted=False):
        from pypdf import PdfWriter
        writer=PdfWriter();writer.add_blank_page(width=72,height=72)
        writer.add_js("app.alert('Authored inert extraction test; never executed')")
        if encrypted:writer.encrypt('authored-test-password',algorithm='RC4-128')
        with io.BytesIO() as buffer:writer.write(buffer);data=buffer.getvalue()
        writer.close();return data

    def test_blank_page_is_not_manually_reviewed_and_embedded_action_is_inert(self):
        data=self.author_pdf()
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)/'fixture.pdf';p.write_bytes(data)
            result=documents.extract_pdf(entry(data,'Hardware/fixture.pdf'),p)
        self.assertTrue(result['selected_pages'][0]['text_empty'])
        self.assertFalse(result['manual_review_performed_by_extraction']);self.assertFalse(result['embedded_actions_executed'])

    def test_encrypted_pdf_is_not_decrypted_or_promoted_to_review(self):
        data=self.author_pdf(encrypted=True)
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)/'fixture.pdf';p.write_bytes(data)
            with self.assertRaisesRegex(ValueError,'encrypted/restricted'):
                documents.extract_pdf(entry(data,'Hardware/fixture.pdf'),p)

    def test_text_bound_and_zlib_guard_restore_even_on_failure(self):
        from pypdf import filters
        data=b'authored synthetic reader control';before=filters.ZLIB_MAX_OUTPUT_LENGTH
        page=SimpleNamespace(extract_text=lambda **_: 'x'*101)
        reader=SimpleNamespace(is_encrypted=False,pages=[page])
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)/'fixture.pdf';p.write_bytes(data)
            with patch('pypdf.PdfReader',return_value=reader),patch.object(documents,'MAX_PAGE_CHARS',100):
                with self.assertRaisesRegex(ValueError,'text bound'):
                    documents.extract_pdf(entry(data,'Hardware/fixture.pdf'),p)
        self.assertEqual(filters.ZLIB_MAX_OUTPUT_LENGTH,before)


class CanonicalComponentEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows,cls.price,cls.design=load_inputs(ROOT)
        cls.evidence=components.load_components(ROOT,cls.rows)
        cls.tables=components.component_tables(cls.evidence,cls.rows,project(cls.rows,cls.price,cls.design)['designs'])
        cls.sources={s['id']:s for s in cls.evidence['sources']}

    def test_exact_independent_source_and_partial_coverage_totals(self):
        expected={'catalogue_entries':356,'groups':29,'open_entries':356,'platform_label_rows':132,
                  'byte_verified_source_files':90,'byte_verified_source_bytes':72876889,'sources':112,
                  'technical_documents':41,'actual_whitepapers':2,'blocked_pdf_text_extractions':5,
                  'parsed_bom_tables':3,'catalogue_matched_parsed_bom_tables':2,'unmatched_parsed_bom_tables':1,
                  'transcribed_bom_lines':132,'catalogue_matched_bom_lines':90,'quantity_count_conflict_rows':4,
                  'new_component_sourcing_leads':5,'complete_chip_sourcing':0,'complete_procurement_boms':0,
                  'schematic_prerequisites_met':0,'platform_labels_are_complete_chip_sourcing':False}
        self.assertEqual(self.tables['counts'],expected)

    def test_rp2040_overview_is_scoped_to_the_four_pico_variants_and_not_promoted_to_a_datasheet_or_bom(self):
        source=self.sources['DOC-RPI-RP2040-OVERVIEW']
        paper={p['id']:p for p in self.evidence['papers']}['PAPER-RPI-RP2040-OVERVIEW']
        self.assertEqual((source['commit'],source['bytes'],source['sha256']),
                         ('4cd2a62e2eed2fc26f5637d6415419f581cd2f47',6488,
                          '1c6b2481cc48e7801b3a926b4a56da932dc3b9f1ae73b94141791d523b3cad22'))
        self.assertEqual(source['document_kind'],'board-documentation')
        self.assertEqual(source['pin_verification']['method'],sources.PIN_METHOD)
        self.assertEqual(paper['document_kind'],'board-documentation')
        self.assertEqual(paper['catalogue_row_ids'],['PI0027','PI0028','PI0029','PI0030'])
        self.assertFalse(paper['document_and_board_revision_matched'])
        self.assertFalse(paper['complete_electrical_review'])
        self.assertIn('not the linked datasheet',paper['finding'])
        coverage={r['row_id']:r for r in self.tables['coverage']}
        platforms={p['row_id']:p for p in self.evidence['board_platforms']}
        for rid in paper['catalogue_row_ids']:
            with self.subTest(row=rid):
                self.assertIn('DOC-RPI-RP2040-OVERVIEW',platforms[rid]['source_ids'])
                self.assertIn('PAPER-RPI-RP2040-OVERVIEW',coverage[rid]['technical_document_ids'])
                self.assertFalse(coverage[rid]['chip_sourcing_complete'])
                self.assertFalse(coverage[rid]['full_bom_procurement_complete'])
                self.assertFalse(coverage[rid]['schematic_prerequisites_met'])
        self.assertNotIn('PAPER-RPI-RP2040-OVERVIEW',
                         {p['id'] for p in self.evidence['papers'] if p['document_kind']=='white-paper'})

    def test_rp2350_overview_is_scoped_to_pico2_rows_and_preserves_unresolved_chip_variant(self):
        source=self.sources['DOC-RPI-RP2350-OVERVIEW']
        paper={p['id']:p for p in self.evidence['papers']}['PAPER-RPI-RP2350-OVERVIEW']
        self.assertEqual((source['commit'],source['bytes'],source['sha256']),
                         ('4cd2a62e2eed2fc26f5637d6415419f581cd2f47',7031,
                          '95f82baea009fa517e60b370590d38c067215d8aba5a12033063090b6dee3648'))
        self.assertEqual(source['document_kind'],'board-documentation')
        self.assertEqual(source['pin_verification']['method'],sources.PIN_METHOD)
        self.assertEqual(paper['document_kind'],'board-documentation')
        self.assertEqual(paper['catalogue_row_ids'],['PI0031','PI0032'])
        self.assertFalse(paper['document_and_board_revision_matched'])
        self.assertFalse(paper['complete_electrical_review'])
        self.assertIn('does not identify the exact populated RP2350 orderable variant',paper['finding'])
        self.assertIn('RP2050',paper['finding'])
        coverage={r['row_id']:r for r in self.tables['coverage']}
        platforms={p['row_id']:p for p in self.evidence['board_platforms']}
        for rid in paper['catalogue_row_ids']:
            with self.subTest(row=rid):
                self.assertIn('DOC-RPI-RP2350-OVERVIEW',platforms[rid]['source_ids'])
                self.assertIn('PAPER-RPI-RP2350-OVERVIEW',coverage[rid]['technical_document_ids'])
                self.assertFalse(coverage[rid]['chip_sourcing_complete'])
                self.assertFalse(coverage[rid]['full_bom_procurement_complete'])
                self.assertFalse(coverage[rid]['schematic_prerequisites_met'])
        for rid in ['PI0027','PI0028','PI0029','PI0030']:
            self.assertNotIn('DOC-RPI-RP2350-OVERVIEW',platforms[rid]['source_ids'])
        self.assertNotIn('PAPER-RPI-RP2350-OVERVIEW',
                         {p['id'] for p in self.evidence['papers'] if p['document_kind']=='white-paper'})

    def test_all356_order_and_all29_original_group_sizes_are_preserved(self):
        coverage=self.tables['coverage'];self.assertEqual([r['row_id'] for r in coverage],[f'PI{n:04d}' for n in range(1,357)])
        self.assertEqual([(r['family'],r['model']) for r in coverage],[(r['family'],r['model']) for r in self.rows])
        self.assertEqual({r['family']:r['catalogue_entries'] for r in self.tables['groups']},dict(Counter(r['family'] for r in self.rows)))
        self.assertTrue(all(r['status']=='open' and not r['schematic_prerequisites_met'] for r in coverage))

    def test_every_acquired_file_has_separate_commit_root_blob_and_size_receipt(self):
        for s in self.sources.values():
            if s['kind']!='github-blob':
                self.assertFalse(s['bytes_acquired_and_verified']);continue
            pin=s['pin_verification'];self.assertEqual(pin['method'],sources.PIN_METHOD)
            for key in ['commit','tree_sha','git_blob_sha1','path','bytes']:self.assertEqual(pin[key],s[key])
            self.assertNotEqual(s['commit'],s['tree_sha']);self.assertEqual(len(s['sha256']),64)
            self.assertIsNone(pin['independent_retrieval_timestamp']);self.assertFalse(s['executed'])

    def test_actual_whitepapers_are_not_led_datasheets_briefs_or_module_specs(self):
        papers={p['id']:p for p in self.evidence['papers']}
        self.assertEqual({p['id'] for p in papers.values() if p['document_kind']=='white-paper'},
                         {'WHITEPAPER-RP2350-SECURITY','WHITEPAPER-RZV2H-ROBOTICS'})
        self.assertEqual(papers['PAPER-BB-PT4101']['document_kind'],'datasheet')
        self.assertEqual(papers['PAPER-BB-RTL8723BS']['document_kind'],'module-datasheet')
        self.assertEqual(papers['PAPER-YUZUKI-E907']['document_kind'],'processor-datasheet')
        self.assertNotIn('PI0027',papers['WHITEPAPER-RP2350-SECURITY']['catalogue_row_ids'])
        self.assertEqual(papers['PAPER-LUCKFOX-RV1103']['catalogue_row_ids'],[])

    def test_restricted_parser_failed_and_image_only_documents_are_not_reviewed(self):
        blocked={s['id'] for s in self.sources.values() if s.get('extraction_status')=='blocked'}
        self.assertEqual(blocked,{'PAPER-BB-V3S','PAPER-YUZUKI-AXP313A','PAPER-CLOCKWORK-AXP2101',
                                  'PAPER-YUZUKI-CH343','BOM-TINY200-R1-IDENTITY-LEAD','PAPER-ARTPI-W25Q128'})
        papers={p['id']:p for p in self.evidence['papers']}
        self.assertEqual(papers['PAPER-BB-HR911105A']['review_status'],'image-only-needs-visual-review')
        for sid in blocked-{'BOM-TINY200-R1-IDENTITY-LEAD'}:self.assertEqual(papers[sid]['review_status'],'blocked-not-text-reviewed')
        self.assertIn('MSOP10',papers['PAPER-BB-NS2009']['finding']);self.assertIn('QFN',papers['PAPER-BB-NS2009']['finding'])

    def test_exact_bom_rows_keep_conflicts_and_unmatched_identity_without_repair(self):
        lines={(r['bom_id'],r['source_row']):r for r in self.tables['bom_lines']}
        ch='BOM-YUZUKI-CHAMELEON';lz='BOM-YUZUKI-LIZARD-MIRROR'
        for key,qty,names in [((ch,37),10,13),((lz,8),2,11),((lz,17),8,9),((lz,39),1,2)]:
            r=lines[key];self.assertEqual((r['reported_quantity'],r['reference_name_count']),(qty,names))
        self.assertEqual(lines[ch,8]['manufacturer_part_raw'],'EMMC04G-M627-A01')
        self.assertEqual(lines[ch,8]['name_raw'],'THGBMJG7C1LBAIL')
        self.assertEqual(lines[lz,39]['reference_names_raw'],'FPC1,MIPI_DSI')
        unmatched=[r for r in lines.values() if r['row_id'] is None]
        self.assertEqual(len(unmatched),42);self.assertTrue(all('TINY200' in r['bom_id'] for r in unmatched))
        self.assertTrue(all(not r['procurement_approved'] and r['unit_cost'] is None for r in lines.values()))

    def test_module_carrier_revision_and_processor_alternatives_remain_explicit(self):
        platforms={r['row_id']:r for r in self.evidence['board_platforms']}
        self.assertIn('BCM2836 / BCM2837 / BCM2837B0',platforms['PI0005']['primary_chip'])
        self.assertIn('H616',platforms['PI0306']['primary_chip']);self.assertIn('H618',platforms['PI0306']['primary_chip'])
        self.assertIn('module',platforms['PI0308']['primary_chip']);self.assertIn('IO carrier',platforms['PI0308']['configuration_scope'])
        self.assertEqual(platforms['PI0327']['primary_chip'],'RV1106G3');self.assertEqual(platforms['PI0329']['primary_chip'],'RV1106G2')
        self.assertEqual(platforms['PI0044']['chip_manufacturer'],'Unisoc')
        self.assertIn('CM2',self.sources['DOC-WALNUTPI-CM1']['finding'])

    def test_luckfox_rv1106_page16_ordering_table_does_not_become_current_stock_or_a_board_bom(self):
        source=self.sources['PAPER-LUCKFOX-RV1106']
        paper={p['id']:p for p in self.evidence['papers']}['PAPER-LUCKFOX-RV1106']
        self.assertEqual(source['extracted_pdf_pages'],[1,2,3,16,31])
        self.assertEqual(source['extraction_sha256'],'178acd4075025a39acfcc8d0abb41d7cc3936c99832d857e466eebab3c4804e8')
        self.assertEqual(paper['catalogue_row_ids'],['PI0327','PI0328','PI0329','PI0330'])
        self.assertIn('RV1106G2 and RV1106G3 as RoHS QFN128',paper['finding'])
        self.assertIn('1Gb DDR3L',paper['finding']);self.assertIn('2Gb DDR3L',paper['finding'])
        self.assertIn('not supplier stock, MOQ or a board-level BOM',paper['finding'])
        platforms={r['row_id']:r for r in self.evidence['board_platforms']}
        for rid,variant in [('PI0327','RV1106G3'),('PI0328','RV1106G3'),('PI0329','RV1106G2'),('PI0330','RV1106G2')]:
            with self.subTest(row=rid):
                board=platforms[rid]
                self.assertEqual(board['primary_chip'],variant)
                self.assertIn('PAPER-LUCKFOX-RV1106',board['source_ids'])
                self.assertFalse(board['exact_orderable_mpn_verified'])
                self.assertFalse(board['complete_chip_sourcing'])
        self.assertFalse(paper['document_and_board_revision_matched'])
        self.assertFalse(paper['complete_electrical_review'])
        self.assertEqual(self.tables['counts']['complete_procurement_boms'],0)
        self.assertEqual(self.tables['counts']['schematic_prerequisites_met'],0)

    def test_artpi_metadata_and_unassigned_chip_documents_are_not_an_assembly_bom(self):
        platforms={r['row_id']:r for r in self.evidence['board_platforms']}
        art=platforms['PI0347'];self.assertEqual(art['chip_manufacturer'],'STMicroelectronics')
        self.assertIn('STM32H750XBHx',art['primary_chip']);self.assertIn('STM32H750XBH6',art['primary_chip'])
        self.assertFalse(art['exact_orderable_mpn_verified'])
        ordering=self.sources['PAPER-ARTPI-STM32H750']
        self.assertEqual(ordering['extracted_pdf_pages'],[1,2,3,332,335])
        paper=next(p for p in self.evidence['papers'] if p['id']=='PAPER-ARTPI-STM32H750')
        self.assertIn('STM32H750XBH6',paper['finding'])
        self.assertIn('X = 240 balls',paper['finding'])
        self.assertIn('printed generic example',paper['finding'])
        self.assertIn('visually checked',paper['review_scope'])
        self.assertFalse(paper['document_and_board_revision_matched'])
        metadata=self.sources['DOC-ARTPI-HARDWARE-METADATA']
        self.assertIn('Rev.A',metadata['finding']);self.assertIn('D1/D3',metadata['finding'])
        tree=self.sources['DOC-ARTPI-README']['resource_tree_observation']
        self.assertEqual((tree['tree_entries'],tree['truncated']),(12,False))
        self.assertIn('Not a whole-repository',tree['scope'])
        papers={r['id']:r for r in self.evidence['papers']}
        for sid in ['PAPER-ARTPI-AW9364','PAPER-ARTPI-W25Q128']:
            self.assertEqual(papers[sid]['catalogue_row_ids'],[])
            self.assertFalse(papers[sid]['document_and_board_revision_matched'])
        self.assertIn('Confidential',papers['PAPER-ARTPI-AW9364']['rights_status'])
        self.assertEqual(papers['PAPER-ARTPI-W25Q128']['review_status'],'blocked-not-text-reviewed')
        self.assertFalse(any(b['catalogue_row_id']=='PI0347' for b in self.evidence['bom_documents']))

    def test_bearpi_publisher_demo_target_strengthens_candidate_without_becoming_chip_or_bom_acceptance(self):
        linker=self.sources['DOC-BEARPI-GD32F303-LINKER']
        board_note=self.sources['DOC-BEARPI-GD32F303-LED-README']
        self.assertEqual((linker['commit'],linker['tree_sha'],linker['git_blob_sha1'],linker['bytes'],linker['sha256']),
                         ('1febedaddf5d30cc31f7ea74866d830c42726450','7fac0a2ac3f6f72b8388d420fdf228b5211470f2',
                          'ee4b90e08bae8b4d810947c7d0867ff52fdbec24',3715,
                          'c78ef2630e18a59445cb059d1ca3be10cc7de45464b6e4f064a94323e3223f8a'))
        self.assertEqual((board_note['git_blob_sha1'],board_note['bytes'],board_note['sha256']),
                         ('b4ac6fe45bbae7d894247e1f2596a1bbb75cdbde',1914,
                          'c2c2e8570346333ae4d34bfa5b1f162bb00cf86bdf50525c26a342027d9525a4'))
        self.assertEqual(linker['document_kind'],'board-documentation')
        self.assertEqual(linker['pin_verification']['method'],sources.PIN_METHOD)
        self.assertFalse(linker['executed']);self.assertFalse(board_note['executed'])
        platform={p['row_id']:p for p in self.evidence['board_platforms']}['PI0350']
        self.assertIn('GD32F303RGT6',platform['primary_chip'])
        self.assertFalse(platform['exact_orderable_mpn_verified'])
        self.assertFalse(platform['complete_chip_sourcing'])
        self.assertIn('as-fitted MCU identity/package',platform['configuration_scope'])
        coverage={r['row_id']:r for r in self.tables['coverage']}['PI0350']
        self.assertEqual(coverage['platform_source_ids'],['DOC-BEARPI-GD32F303-LINKER','DOC-BEARPI-GD32F303-LED-README'])
        self.assertEqual(coverage['technical_document_ids'],[])
        self.assertEqual(coverage['new_parsed_bom_ids'],[])
        self.assertFalse(coverage['chip_sourcing_complete'])
        self.assertFalse(coverage['full_bom_procurement_complete'])
        self.assertFalse(coverage['schematic_prerequisites_met'])
        self.assertEqual(self.tables['counts']['complete_procurement_boms'],0)
        self.assertEqual(self.tables['counts']['schematic_prerequisites_met'],0)

    def test_raw_bom_cells_and_reextraction_receipts_remain_traceable(self):
        docs={b['id']:b for b in self.evidence['bom_documents']}
        for line in self.tables['bom_lines']:
            self.assertEqual(line['source_cells'],docs[line['bom_id']]['source_rows'][line['source_row']-1]['cells'])
        for doc in docs.values():
            control=doc['independent_reextraction_control']
            self.assertEqual(control['source_sha256'],self.sources[doc['source_id']]['sha256'])
            self.assertTrue(control['all_source_scalar_rows_equal']);self.assertFalse(control['approval'])
            self.assertFalse(control['independent_external_manual_review'])
        aipi=self.sources['AIPI-EYES-RESOURCES-REVIEW']
        self.assertTrue(all(not r['acquired'] for r in aipi['linked_bom_resources']))
        self.assertEqual(aipi['followup_discovery']['canonical_github_org'],'Ai-Thinker-AIoT')
        self.assertIn('allowlist',aipi['followup_discovery']['linked_bom_access'])
        self.assertIn('2019Kendryte',self.sources['TINY200-LICENSE']['rights_scope'])
        self.assertEqual(len(components.NOTICES),3)
        for path,sid in components.NOTICE_SOURCE_IDS.items():
            self.assertEqual(hashlib.sha256((ROOT/path).read_bytes()).hexdigest(),self.sources[sid]['sha256'])

    def test_primary_component_observations_never_mix_snippets_bulk_or_third_party_panes(self):
        offers={r['id']:r for r in self.evidence['component_sourcing']}
        ch=offers['SRC-CH343P-LCSC'];aw=offers['SRC-AW8010AFCR-LCSC'];ea=offers['SRC-EA3059QDR-LCSC']
        self.assertEqual((ch['stock_quantity_as_stated'],ch['quantity_one_price'],ch['moq_as_stated']),(13647,'1.0065',1))
        self.assertEqual((aw['stock_quantity_as_stated'],aw['moq_as_stated'],aw['order_multiple'],aw['minimum_tier_unit_price']),(26705,5,5,'0.116'))
        self.assertIsNone(aw['quantity_one_price'])
        self.assertEqual((ea['stock_quantity_as_stated'],ea['moq_as_stated'],ea['minimum_tier_unit_price']),(0,3,'0.6581'))
        self.assertTrue(ea['minimum_tier_price_reference_only']);self.assertIsNone(ea['quantity_one_price'])
        for offer in offers.values():
            self.assertFalse(offer['procurement_approved'])
            for key in ['shipping_00850','shipping_00840','landed_total']:self.assertIsNone(offer[key])

    def test_schema_rejects_orphan_citations_and_changed_row_identity(self):
        bad=copy.deepcopy(self.evidence);bad['board_platforms'][0]['source_ids']=['NOT-A-SOURCE']
        with self.assertRaises(ValueError):components.validate_components(bad,self.rows)
        bad=copy.deepcopy(self.evidence);bad['board_platforms'][0]['model']='wrong board'
        with self.assertRaises(ValueError):components.validate_components(bad,self.rows)
        bad=copy.deepcopy(self.evidence);bad['board_platforms'].append(copy.deepcopy(bad['board_platforms'][0]))
        with self.assertRaises(ValueError):components.validate_components(bad,self.rows)

    def test_schema_rejects_pin_type_date_and_unperformed_approval_drift(self):
        def bad_case(change):
            bad=copy.deepcopy(self.evidence);change(bad)
            with self.assertRaises(ValueError):components.validate_components(bad,self.rows)
        bad_case(lambda b:b['sources'][0]['pin_verification'].update(tree_sha='0'*40))
        bad_case(lambda b:b['sources'][0].update(commit_date='2027-01-01T00:00:00Z'))
        bad_case(lambda b:b['papers'][0].update(document_kind='white-paper'))
        bad_case(lambda b:b['papers'][0].update(review_status='selected-content-reviewed'))
        bad_case(lambda b:b['bom_documents'][0].update(procurement_complete=True))
        bad_case(lambda b:b['scope'].update(merge_condition_met=True))
        bad_case(lambda b:b['component_sourcing'][0].update(shipping_00840='0.00'))
        bad_case(lambda b:b['component_sourcing'][0].update(procurement_approved=True))

    def test_unknown_review_states_empty_document_identity_and_noncanonical_paths_fail_closed(self):
        for mutate in [lambda b:b['papers'][0].update(review_status='looks-reviewed'),
                       lambda b:b['papers'][0].update(title=''),
                       lambda b:b['papers'][0].update(review_status='image-only-needs-visual-review'),
                       lambda b:b['sources'][0].update(path='Hardware//file.pdf'),
                       lambda b:b['sources'][0].update(path='Hardware/./file.pdf')]:
            bad=copy.deepcopy(self.evidence);mutate(bad)
            with self.assertRaises(ValueError):components.validate_components(bad,self.rows)

    def test_schema_rejects_bulk_reference_or_zero_stock_as_quantity_one(self):
        for idx in [3,4]:
            bad=copy.deepcopy(self.evidence);bad['component_sourcing'][idx]['quantity_one_price']='0.01'
            with self.assertRaises(ValueError):components.validate_components(bad,self.rows)
        for field,value in [('moq_as_stated',True),('quantity_one_price','NaN'),('quantity_one_price','-0.1')]:
            bad=copy.deepcopy(self.evidence);bad['component_sourcing'][0][field]=value
            with self.assertRaises(ValueError):components.validate_components(bad,self.rows)

    def test_original_catalogue_native_and_historical_ledgers_are_unchanged(self):
        expected={
            'pi-hardware-catalogue.csv':'d667347963b3f59ade905d52a69e7f1f7e1d8d31292b7c7974bfa357bd63d6c5',
            'pi-price-evidence.json':'f3fbf4e5cf0077401e9ccb6bc679b2ced4661cad7b93b766c40bf8798e80d780',
            'pi-design-evidence.json':'84cad9e9e1a1e97892b5c6898ca437587612c2a501fcf2dc1c4fc5eb6c34e009',
            'pi-carrier-evidence.json':'4f59dd10b46eaa9c14d0e76510f1c9187a7231bf04e47337596947edc72f0f92',
            'pi-eagle-source-lock.json':'65df2ce1681c1a683232501c34f3f051e8fd13fc62702e50ad94d449e481cd22',
            'pi-research/blueberry-native-eagle-and-boms.zip':'a97afef211151f533c5356a01423f1ae8f788fb4b663e389d3de69db6e4125eb'}
        for name,sha in expected.items():self.assertEqual(hashlib.sha256((ROOT/'docs/catalogues'/name).read_bytes()).hexdigest(),sha,name)
        self.assertEqual(self.evidence['reference_date'],'2026-11-17')
        for s in self.sources.values():
            self.assertIsNone(s['independent_retrieval_timestamp'])
            if s['id'] in {'DOC-BEARPI-GD32F303-LINKER','DOC-BEARPI-GD32F303-LED-README'}:
                self.assertEqual(s['review_date_basis'],'recorded-source-review-date',s['id'])
                self.assertEqual(s['review_date'],self.evidence['reference_date'],s['id'])
            elif s['review_date']==self.evidence['reference_date']:
                self.assertEqual(s['review_date_basis'],'reference-review-label',s['id'])
            else:
                # Later tranches declare their actual recorded review date.
                self.assertEqual(s['review_date_basis'],'recorded-source-review-date',s['id'])
                self.assertRegex(s['review_date'],r'^20[0-9]{2}-[0-9]{2}-[0-9]{2}$')

    def test_enrichment_retains_open_gates_and_does_not_change_legacy_counts(self):
        result=project(self.rows,self.price,self.design);before=copy.deepcopy(result['counts'])
        components.attach_component_priority(result,self.tables)
        self.assertEqual(before,result['counts'])
        for key in ['comparison','designs','backlog']:
            self.assertEqual(len(result[key]),356)
            self.assertTrue(all(not r['schematic_prerequisites_met'] and not r['chip_sourcing_complete'] for r in result[key]))
        self.assertTrue(all('FIRST across all356' in r['next_actions'][0] for r in result['backlog']))
        result['backlog'].reverse()
        with self.assertRaises(ValueError):components.attach_component_priority(result,self.tables)

    def test_csv_projection_preserves_raw_strings_blanks_and_literal_safety(self):
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)/'control.csv';write_csv(p,[dict(raw='=1+1',stock=0,cost=None,zip='00840')])
            with p.open(encoding='utf-8-sig') as file:r=list(csv.DictReader(file))[0]
        self.assertEqual(r,dict(raw="'=1+1",stock='0',cost='',zip='00840'))
        with (OUTPUT/'component-coverage.csv').open(encoding='utf-8-sig') as file:coverage=list(csv.DictReader(file))
        with (OUTPUT/'component-bom-lines.csv').open(encoding='utf-8-sig') as file:lines=list(csv.DictReader(file))
        self.assertEqual((len(coverage),len(lines)),(356,132))
        self.assertEqual(sum(not r['row_id'] for r in lines),42)
        self.assertTrue(all(r['unit_cost']=='' and r['landed_total']=='' for r in lines))


if __name__=='__main__':
    unittest.main()
