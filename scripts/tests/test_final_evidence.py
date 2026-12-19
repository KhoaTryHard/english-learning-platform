"""Exercise publication integrity with real Git EOL normalization and tampering."""
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('final_evidence', Path(__file__).parents[1] / 'check-final-evidence.py')
checker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checker)


class FinalEvidenceTests(unittest.TestCase):
    def git(self, *args):
        return subprocess.check_output(['git', *args], cwd=self.root, stderr=subprocess.DEVNULL).decode().strip()

    def commit(self):
        self.git('add', '.')
        self.git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'fixture')

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.git('init', '-q')
        (self.root / '.gitattributes').write_text('* text=auto eol=lf\n*.bin -text\n')
        (self.root / 'source.txt').write_bytes(b'source\r\n')
        self.commit()
        source = self.git('rev-parse', 'HEAD')
        (self.root / 'evidence').mkdir()
        (self.root / 'evidence/report.json').write_bytes(b'{"status":"PASS"}\r\n')
        (self.root / 'delivery.bin').write_bytes(b'\x00\x01\r\n')
        digest = lambda value: hashlib.sha256(value).hexdigest()
        self.manifest = {
            'checksumScope': checker.SCOPE, 'sourceSha': source,
            'gitTreeSha': self.git('rev-parse', 'HEAD^{tree}'),
            'artifactChecksums': {'report.json': digest(b'{"status":"PASS"}\n')},
            'sourceFilesSha256': {'source.txt': digest(b'source\n')},
            'deliveryArtifacts': {'delivery.bin': {'sha256': digest(b'\x00\x01\r\n'), 'bytes': 4}},
            'acceptance_criteria': [{'test_refs': ['report.json']}],
        }
        self.save()

    def save(self):
        (self.root / 'evidence/manifest.json').write_text(json.dumps(self.manifest))
        self.commit()

    def verify(self):
        return checker.verify(self.root, manifest_path='evidence/manifest.json')

    def test_crlf_checkout_verifies_git_lf_and_original_source(self):
        (self.root / 'source.txt').write_text('later source\n')
        self.commit()
        self.assertEqual(self.verify()['status'], 'PASS')

    def test_changed_published_artifact_fails(self):
        (self.root / 'evidence/report.json').write_text('{"status":"FAIL"}\n')
        self.commit()
        with self.assertRaisesRegex(ValueError, 'artifacts checksum mismatch'):
            self.verify()

    def test_incorrect_source_hash_fails(self):
        self.manifest['sourceFilesSha256']['source.txt'] = '0' * 64
        self.save()
        with self.assertRaisesRegex(ValueError, 'source checksum mismatch'):
            self.verify()

    def test_modified_binary_delivery_fails(self):
        (self.root / 'delivery.bin').write_bytes(b'\x00different')
        self.commit()
        with self.assertRaisesRegex(ValueError, 'delivery checksum mismatch'):
            self.verify()

    def test_missing_acceptance_reference_fails(self):
        self.manifest['acceptance_criteria'][0]['test_refs'] = ['missing.json']
        self.save()
        with self.assertRaisesRegex(ValueError, 'Unverified acceptance reference'):
            self.verify()

    def test_path_escape_fails(self):
        self.manifest['artifactChecksums'] = {'../source.txt': '0' * 64}
        self.save()
        with self.assertRaisesRegex(ValueError, 'Unsafe evidence path'):
            self.verify()


if __name__ == '__main__':
    unittest.main()
