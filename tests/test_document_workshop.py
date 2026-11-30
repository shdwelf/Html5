import hashlib
import importlib.util
import json
import os
from io import BytesIO
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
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

    def test_wrapper_uses_nonhidden_disposable_projects_and_refuses_stale_reports(self):
        # Orchestration negative controls only, NOT a native Ghidra pass. The
        # fake launcher deliberately exits 7 without importing/decompiling data.
        with TemporaryDirectory(prefix='html5-wrapper-test-') as folder:
            base=Path(folder)/'.hidden-inputs'
            jdk=base/'jdk'
            ghidra=base/'ghidra'
            def script(path, text):
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text)
                path.chmod(0o700)
            script(jdk/'bin/javac', '#!/bin/sh\necho javac 21.0.0\n')
            script(jdk/'bin/java', '#!/bin/sh\necho synthetic-wrapper-test-only >&2\n')
            (ghidra/'Ghidra').mkdir(parents=True)
            (ghidra/'Ghidra/application.properties').write_text('application.version=12.1.4\n')
            script(ghidra/'support/analyzeHeadless', '''#!/usr/bin/env python3
import json, sys
from pathlib import Path
project=Path(sys.argv[1])
assert project.is_dir() and not any(p.startswith('.') for p in project.parts)
print(json.dumps({'syntheticOrchestrationOnly':True,'project':str(project)}))
raise SystemExit(7)
''')
            input_path=base/'control.exe'
            input_path.write_bytes(control.control_bytes())
            digest=hashlib.sha256(input_path.read_bytes()).hexdigest()
            env={**os.environ, 'GHIDRA_HOME':str(ghidra), 'JAVA_HOME':str(jdk)}
            output=base/'.reports'
            def run(expected=digest):
                return subprocess.run(['bash', str(ROOT/'tools/document-workshop/run-ghidra.sh'),
                                       '--authorized-local-file', str(input_path), expected, str(output)],
                                      env=env, capture_output=True, text=True, timeout=15)
            mismatch=run('0'*64)
            self.assertNotEqual(mismatch.returncode,0)
            self.assertFalse(output.exists())
            result=run()
            self.assertEqual(result.returncode,7,result.stderr)
            row=json.loads((output/'headless.log').read_text())
            self.assertTrue(row['syntheticOrchestrationOnly'])
            self.assertFalse(Path(row['project']).exists(), 'project must be removed even after loader failure')
            self.assertEqual(list(output.glob('*.ghidra.json')),[], 'no real native report was produced by this test')
            stale=run()
            self.assertEqual(stale.returncode,2)
            self.assertIn('refusing stale native evidence',stale.stderr)
            self.assertEqual(json.loads((output/'headless.log').read_text()),row)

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
