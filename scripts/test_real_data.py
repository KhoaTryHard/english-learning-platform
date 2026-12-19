"""Failure-path checks for the seed runner; no live services required."""
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path
from real_data import Seed, uid, write, read


class FakeAdmin:
    def __init__(self, rows):
        self.rows = rows
        self.writes = []

    def listing(self, path):
        return self.rows

    def call(self, method, path, body=None):
        if method == 'GET': return self.rows[0]
        self.writes.append((method, path, body))
        return {'lessonId': 'new-id', **(body or {})}


class SeedRecoveryTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.seed = Seed.__new__(Seed)
        self.seed.state_path = Path(self.temp.name) / 'state.json'
        self.seed.state = {'ids': {}}
        self.seed.ids = self.seed.state['ids']

    def tearDown(self):
        self.temp.cleanup()

    def test_recovers_create_after_response_was_lost(self):
        self.seed.admin = FakeAdmin([{'lessonId': 'existing', 'title': 'Owned lesson', 'orderNo': 1}])
        self.seed.ensure('lesson', 'lessons', {'title': 'Owned lesson', 'orderNo': 1}, 'lessonId')
        self.assertEqual(self.seed.ids['lesson'], 'existing')
        self.assertEqual(self.seed.admin.writes, [])

    def test_drift_fails_without_overwriting(self):
        self.seed.admin = FakeAdmin([{'lessonId': 'existing', 'title': 'Owned lesson', 'orderNo': 2}])
        with self.assertRaisesRegex(ValueError, 'Drift'):
            self.seed.ensure('lesson', 'lessons', {'title': 'Owned lesson', 'orderNo': 1}, 'lessonId')
        self.assertEqual(self.seed.admin.writes, [])

    def test_ambiguous_recovery_fails_without_create(self):
        self.seed.admin = FakeAdmin([{'lessonId': str(i), 'title': 'Duplicate'} for i in range(2)])
        with self.assertRaisesRegex(ValueError, 'Ambiguous'):
            self.seed.ensure('lesson', 'lessons', {'title': 'Duplicate'}, 'lessonId')
        self.assertEqual(self.seed.admin.writes, [])

    def test_restores_interrupted_timeout_configuration(self):
        self.seed.admin = FakeAdmin([])
        self.seed.state['restore'] = {'/admin/assessments/a': {'timeLimitSeconds': 600}}
        self.seed.recover_temporary_changes()
        self.assertEqual(self.seed.state['restore'], {})
        self.assertEqual(self.seed.admin.writes, [('PATCH', '/admin/assessments/a', {'timeLimitSeconds': 600})])

    def test_attempt_keys_distinguish_retake_and_learner(self):
        self.assertEqual(uid('learner1/exercise/first'), uid('learner1/exercise/first'))
        self.assertNotEqual(uid('learner1/exercise/first'), uid('learner1/exercise/retake'))
        self.assertNotEqual(uid('learner1/exercise/first'), uid('learner2/exercise/first'))

    def test_checkpoint_retries_transient_windows_lock(self):
        write(self.seed.state_path, {'version': 1})
        original = Path.replace
        calls = []

        def temporarily_locked(source, target):
            calls.append(target)
            if len(calls) == 1:
                self.assertEqual(read(target), {'version': 1})
                raise PermissionError('Transient reader lock')
            return original(source, target)

        with patch.object(Path, 'replace', temporarily_locked), patch('real_data.time.sleep'):
            write(self.seed.state_path, {'version': 2})
        self.assertEqual(len(calls), 2)
        self.assertEqual(read(self.seed.state_path), {'version': 2})


if __name__ == '__main__': unittest.main()
