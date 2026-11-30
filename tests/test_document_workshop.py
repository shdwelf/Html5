import importlib.util
from io import BytesIO
from pathlib import Path
import unittest
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]

def load(name):
    spec=importlib.util.spec_from_file_location(name, ROOT/'tools/document-workshop'/f'{name}.py')
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

inspect=load('inspect-dos-archive')
control=load('make-ghidra-control')
reference=load('fetch-print-reference')

def archive(files):
    out=BytesIO()
    with ZipFile(out,'w',compression=ZIP_DEFLATED) as z:
        for name, data in files:
            z.writestr(name,data)
    return out.getvalue()

class DocumentWorkshop(unittest.TestCase):
    def test_original_mz_header_control_is_consistent_not_decrypted(self):
        row=inspect.executable_header(control.control_bytes())
        self.assertTrue(row['headerConsistent'])
        self.assertEqual(row['format'],'DOS MZ')
        self.assertEqual(row['overlayBytes'],0)
        self.assertIn('not established',row['encryption'])

    def test_zip_header_reports_without_writing_members(self):
        row=inspect.inspect_archive(archive([('control.exe',control.control_bytes()),('game.dat',b'not read')]))
        self.assertEqual(len(row['members']),2)
        self.assertFalse(row['members'][0]['zipEncryptionFlag'])
        self.assertEqual(row['members'][0]['executable']['format'],'DOS MZ')
        self.assertIn('not read',row['members'][1]['analysis'])

    def test_traversal_windows_absolute_and_duplicate_members_refused(self):
        for name in ('../escape.exe','C:/drive.exe','/absolute.exe','a\\escape.exe'):
            with self.assertRaises(ValueError):
                inspect.inspect_archive(archive([(name,b'x')]))
        with self.assertRaises(ValueError):
            inspect.inspect_archive(archive([('A.EXE',b'a'),('a.exe',b'b')]))

    def test_zip_entry_count_bound_precedes_member_reads(self):
        with self.assertRaises(ValueError):
            inspect.inspect_archive(archive([(f'{i}.dat',b'x') for i in range(257)]))

    def test_metadata_gate_binds_exact_fixed_historical_pdf(self):
        meta={'metadata':{'identifier':reference.ITEM,'date':'1895'},'files':[{'name':reference.NAME,'size':str(reference.SIZE),'sha1':reference.SHA1}]}
        reference.validate_metadata(meta)
        meta['metadata']['access-restricted-item']='true'
        with self.assertRaises(ValueError):reference.validate_metadata(meta)
        meta['metadata'].pop('access-restricted-item')
        meta['files'][0]['sha1']='0'*40
        with self.assertRaises(ValueError):reference.validate_metadata(meta)
        with self.assertRaises(ValueError):reference.validate_pdf(b'%PDF-fake')

if __name__=='__main__':unittest.main()
