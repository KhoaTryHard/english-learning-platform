"""Opt-in LIVE paging/import acceptance for an isolated Docker TEST project.

Run only after other fixture writers finish. OwnerSourceProbe must already be built
as described in verify-khoa-w9.ps1; this script never builds or seeds via SQL.
Example: python scripts/verify-final-extra.py --state <core-state> --report <fresh.json>
Use --probe-root when the prepared Java probe/keys live in another checkout.
Credentials remain in memory and are never copied from the optional core state.
"""
import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import importlib
import io
import json
import os
from pathlib import Path
import subprocess
import uuid
import zipfile

live = importlib.import_module('verify-final-live')
from test_runtime import require_docker_test

ROOT = live.ROOT
SIZE = 100
SHEET_TYPE = b'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml'
MACRO_TYPE = b'application/vnd.ms-excel.sheet.macroEnabled.main+xml'


def check(case, actual, expected=True):
    live.check(case, actual, expected)


def identity(value):
    """Validate IDs without exposing the source value in an exception/report."""
    try:
        parsed = uuid.UUID(value)
        if str(parsed) != value.lower():
            raise ValueError()
        return str(parsed)
    except (ValueError, TypeError, AttributeError):
        raise AssertionError('Source returned a malformed UUID') from None


def pages(fetch, path, id_field, label, cohort=False):
    """Read every page; reject duplicates, truncation and moving page totals."""
    items, seen, total, global_count, page = [], set(), None, None, 0
    while True:
        query = '&' if '?' in path else '?'
        response = fetch(path + query + 'page=' + str(page) + '&size=' + str(SIZE))
        if not isinstance(response, dict):
            raise AssertionError(label + ': object response required')
        n = response.get('totalElements')
        if type(n) is not int or n < 0:
            raise AssertionError(label + ': invalid totalElements')
        if total is None:
            total = n
        check(label + ' stable total page ' + str(page), n, total)
        check(label + ' page index ' + str(page), response.get('page'), page)
        check(label + ' page size ' + str(page), response.get('size'), SIZE)
        rows = response.get('items')
        if not isinstance(rows, list):
            raise AssertionError(label + ': items array required')
        check(label + ' complete page ' + str(page), len(rows), min(SIZE, max(0, total - page * SIZE)))
        if cohort:
            count = response.get('totalLearnersGlobal')
            if type(count) is not int or count < total:
                raise AssertionError(label + ': invalid global Learner count')
            if global_count is None:
                global_count = count
            check(label + ' stable global page ' + str(page), count, global_count)
        for row in rows:
            if not isinstance(row, dict):
                raise AssertionError(label + ': object item required')
            key = identity(row.get(id_field))
            check(label + ' unique ID', key not in seen)
            seen.add(key)
            items.append(row)
        page += 1
        if len(items) == total:
            check(label + ' all rows read', len(seen), total)
            return dict(items=items, ids=seen, total=total, globalCount=global_count, pages=page)


class OwnerProbe:
    """Reuse the real Java TokenCodec probe, without logging tokens or responses."""
    def __init__(self, root):
        self.root = root.resolve()
        self.java = Path(os.environ.get('JAVA_HOME', '')) / 'bin' / ('java.exe' if os.name == 'nt' else 'java')
        classes = self.root / '.tools/backlog/probe-classes'
        dependencies = self.root / '.tools/backlog/user-classpath.txt'
        application = self.root / 'backend/services/user-service/target/classes'
        if not self.java.is_file() or not (classes / 'OwnerSourceProbe.class').is_file() or not dependencies.is_file() or not application.is_dir():
            raise AssertionError('Prepare JAVA_HOME and the existing W9 OwnerSourceProbe before running extra checks')
        self.classpath = os.pathsep.join((str(classes), str(application), dependencies.read_text().strip()))

    def get(self, owner, path):
        result = subprocess.run(
            [str(self.java), '-cp', self.classpath, 'OwnerSourceProbe', str(self.root)],
            input=json.dumps(dict(caller='progress', owner=owner, path=path, tamper=False)),
            cwd=ROOT, encoding='utf-8', capture_output=True, timeout=40)
        if result.returncode:
            raise AssertionError('Signed owner probe failed for ' + owner)
        try:
            response = json.loads(result.stdout)
        except (ValueError, TypeError):
            raise AssertionError('Signed owner probe returned invalid JSON') from None
        check('Signed Progress -> ' + owner + ' ' + path.split('?')[0], response.get('status'), 200)
        return response.get('body')


def register_without_login(client):
    # Client.call obtains CSRF. Registration does not create an authenticated session.
    profile = client.call('POST', '/auth/register', dict(
        email='extra-' + uuid.uuid4().hex + '@example.com',
        password=uuid.uuid4().hex + '-Aa1', fullName='Extra paging TEST'), expected=201)
    check('Registered fixture is Learner', profile.get('role'), 'LEARNER')
    return identity(profile.get('userId'))


def macro_workbook(original):
    """Keep original XLSX members; change only the declared workbook content type."""
    output, replacements = io.BytesIO(), 0
    with zipfile.ZipFile(io.BytesIO(original)) as source, zipfile.ZipFile(output, 'w') as target:
        for member in source.infolist():
            data = source.read(member.filename)
            if member.filename == '[Content_Types].xml':
                replacements += data.count(SHEET_TYPE)
                data = data.replace(SHEET_TYPE, MACRO_TYPE)
            target.writestr(member, data)
    if replacements != 1:
        raise AssertionError('Original fixture must have exactly one standard workbook content type')
    return output.getvalue()


def upload_bytes(owner, lesson, payload, expected):
    boundary = 'extra-' + uuid.uuid4().hex
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="lessonId"\r\n\r\n{lesson}\r\n'
            f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="vocabulary-valid.xlsx"\r\n'
            'Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n').encode()
    body += payload + f'\r\n--{boundary}--\r\n'.encode()
    return owner.call('POST', '/admin/imports/vocabulary', expected=expected, raw=body,
                      headers={'Content-Type': 'multipart/form-data; boundary=' + boundary})


def vocabulary_snapshot(owner):
    result = pages(lambda path: owner.call('GET', path), '/admin/vocabulary', 'vocabularyId', 'Admin Vocabulary')
    # Full row comparison detects both inserted rows and modifications to existing rows.
    return {identity(row['vocabularyId']): row for row in result['items']}


def rejected(outcome, label):
    check(label + ' REJECTED', outcome.get('status'), 'REJECTED')
    check(label + ' createdCount', outcome.get('createdCount'), 0)
    check(label + ' createdIds', outcome.get('createdIds'), [])


def import_checks(owner, state, fallback_course):
    module = state.get('moduleId')
    if module is None and state.get('lessons'):
        lesson = owner.call('GET', '/admin/lessons/' + identity(state['lessons'][0]['lessonId']))
        module = lesson['moduleId']
    if module is None:
        module = owner.call('POST', '/admin/modules', dict(courseId=fallback_course,
            title='Extra imports ' + uuid.uuid4().hex, orderNo=1), expected=201)['moduleId']
    module = identity(module)
    siblings = pages(lambda path: owner.call('GET', path), '/admin/lessons?moduleId=' + module,
                     'lessonId', 'Import parent Lessons')['items']
    order = max((row['orderNo'] for row in siblings), default=0) + 1
    lesson = owner.call('POST', '/admin/lessons', dict(moduleId=module, title='Extra imports ' + uuid.uuid4().hex,
        content='Isolated draft for import acceptance', orderNo=order), expected=201)
    lesson_id = identity(lesson['lessonId'])
    original = (ROOT / 'docs/fixtures/vocabulary-valid.xlsx').read_bytes()
    macro = macro_workbook(original)
    before = vocabulary_snapshot(owner)
    check('Fresh import Lesson has no Vocabulary', any(row['lessonId'] == lesson_id for row in before.values()), False)
    response = upload_bytes(owner, lesson_id, macro, 415)
    check('Macro has unsupported-type error', response.get('code'), 'UNSUPPORTED_FILE_TYPE')
    rejected(response['import'], 'Macro disguised as XLSX')
    check('Macro rejection preserves all Vocabulary rows', vocabulary_snapshot(owner) == before)
    valid = upload_bytes(owner, lesson_id, original, 201)
    check('Original XLSX accepted', valid.get('status'), 'SUCCESS')
    check('Original XLSX imports two fixture rows', valid.get('createdCount'), 2)
    created = [identity(value) for value in valid.get('createdIds', [])]
    check('Original XLSX has two distinct IDs', len(set(created)), 2)
    after_valid = vocabulary_snapshot(owner)
    check('Valid import adds exactly returned IDs', sorted(set(after_valid) - set(before)), sorted(created))
    check('Valid import preserves existing rows', {key: after_valid.get(key) for key in before} == before)
    check('Valid import rows belong to target Lesson', all(after_valid[key]['lessonId'] == lesson_id for key in created))
    fields=('word','meaning','example','phonetic')
    actual=sorted((tuple(after_valid[key][field] for field in fields) for key in created),key=lambda row:row[0])
    check('Imported content matches the checked-in XLSX cells',actual,
        [('book','sách',None,None),('hello','xin chào','Hello, Khoa!','həˈləʊ')])
    invalid = owner.upload('vocabulary-invalid.xlsx', lesson_id, expected=422)
    rejected(invalid['import'], 'Invalid XLSX')
    check('Invalid XLSX has validation errors', bool(invalid['import'].get('errors')))
    check('Invalid XLSX atomic: full Vocabulary snapshot unchanged', vocabulary_snapshot(owner) == after_valid)
    return dict(lessonId=lesson_id, validCreatedIds=created,
                originalSha256=hashlib.sha256(original).hexdigest(), macroSha256=hashlib.sha256(macro).hexdigest())


def run(state, observed, probe):
    owner = live.admin()
    admin_get = lambda path: owner.call('GET', path)
    baseline_users = pages(admin_get, '/admin/users', 'userId', 'Baseline Admin Users')
    baseline_ids = {identity(row['userId']) for row in baseline_users['items'] if row['role'] == 'LEARNER'}
    baseline_courses = pages(admin_get, '/admin/courses', 'courseId', 'Baseline Admin Courses')
    baseline_cohort = pages(lambda path: probe.get('user', path), '/internal/v1/learners/cohort',
                            'userId', 'Baseline owner cohort', cohort=True)
    check('Baseline cohort matches independent Admin Learners', sorted(baseline_cohort['ids']), sorted(baseline_ids))
    check('Baseline global equals independent Learner count', baseline_cohort['globalCount'], len(baseline_ids))
    observed['baseline'] = dict(globalLearners=len(baseline_ids), courseIds=sorted(baseline_courses['ids']))
    observed['createdLearnerIds'], observed['createdCourseIds'] = [], []
    registration = live.Client()
    for _ in range(max(1, 101 - len(baseline_ids))):
        observed['createdLearnerIds'].append(register_without_login(registration))
    blocked = observed['createdLearnerIds'][0]
    owner.call('PATCH', '/admin/users/' + blocked, {'status': 'BLOCKED'})
    for _ in range(max(1, 101 - baseline_courses['total'])):
        created = owner.call('POST', '/admin/courses', {'name': 'Extra paging ' + uuid.uuid4().hex}, expected=201)
        check('Created Course remains hidden', created.get('published'), False)
        observed['createdCourseIds'].append(identity(created['courseId']))
    observed['imports'] = import_checks(owner, state, observed['createdCourseIds'][0])

    users = pages(admin_get, '/admin/users', 'userId', 'Final Admin Users')
    learners = {identity(row['userId']) for row in users['items'] if row['role'] == 'LEARNER'}
    expected_learners = baseline_ids | set(observed['createdLearnerIds'])
    expected_global = len(baseline_ids) + len(observed['createdLearnerIds'])
    check('All registered fixture Learners are unique', len(expected_learners), expected_global)
    check('Independent Admin Learner set equals baseline plus registrations', sorted(learners), sorted(expected_learners))
    cohort = pages(lambda path: probe.get('user', path), '/internal/v1/learners/cohort',
                   'userId', 'Owner cohort >100', cohort=True)
    check('Owner cohort requires multiple size100 pages', cohort['pages'] > 1)
    check('Owner cohort has more than100 Learners', cohort['total'] > 100)
    check('Owner cohort includes every Learner exactly once', sorted(cohort['ids']), sorted(expected_learners))
    check('Owner global equals baseline plus registrations', cohort['globalCount'], expected_global)
    check('Owner cohort includes BLOCKED fixture Learner', blocked in cohort['ids'])
    new_ids = set(observed['createdLearnerIds'])
    check('New cohort members have null setup', all(row['currentCourseId'] is None and row['currentLevelId'] is None
        for row in cohort['items'] if row['userId'] in new_ids))

    courses = pages(admin_get, '/admin/courses', 'courseId', 'Final Admin Courses')
    expected_courses = baseline_courses['ids'] | set(observed['createdCourseIds'])
    check('Independent Course set equals baseline plus creations', sorted(courses['ids']), sorted(expected_courses))
    check('Admin Courses require multiple size100 pages', courses['pages'] > 1)
    contexts = pages(lambda path: probe.get('content', path), '/internal/v1/courses/contexts',
                     'courseId', 'Owner Content contexts >100')
    check('Content contexts require multiple size100 pages', contexts['pages'] > 1)
    check('Owner contexts equal every Admin Course ID', sorted(contexts['ids']), sorted(courses['ids']))
    lessons = pages(admin_get, '/admin/lessons', 'lessonId', 'Admin persisted Lessons')
    denominators = Counter(identity(row['courseId']) for row in lessons['items'])
    check('Context denominators include every persisted draft/hidden Lesson',
          all(row['totalLessons'] == denominators[identity(row['courseId'])] for row in contexts['items']))

    statistics = owner.call('GET', '/admin/statistics')
    check('Statistics exact global count independent of source pages', statistics.get('totalLearners'), expected_global)
    rows = statistics.get('courses')
    if not isinstance(rows, list):
        raise AssertionError('Statistics courses array required')
    row_ids = [identity(row['courseId']) for row in rows]
    check('Statistics has no duplicate Course rows', len(row_ids), len(set(row_ids)))
    check('Statistics row set equals independent all-page Admin Course set', sorted(row_ids), sorted(courses['ids']))
    check('Unfiltered Statistics does not invent Level filters', all(row.get('levelId') is None for row in rows))
    check('Statistics syncState', statistics.get('syncState'), 'EVENTUAL')
    for course in observed['createdCourseIds']:
        filtered = owner.call('GET', '/admin/statistics?courseId=' + course)
        check('Filtered Statistics preserves exact global count', filtered.get('totalLearners'), expected_global)
        # Two filtered reads are enough; the unfiltered row-set check above covers every new Course.
        if course != observed['createdCourseIds'][0]:
            break
    observed['paging'] = dict(expectedGlobal=expected_global, cohortPages=cohort['pages'],
        contextPages=contexts['pages'], adminCoursePages=courses['pages'], courseIds=sorted(courses['ids']))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--state', type=Path, help='Optional completed core state; only module/Lesson IDs are used')
    parser.add_argument('--report', type=Path, required=True, help='Fresh sanitized JSON report')
    parser.add_argument('--probe-root', type=Path, default=ROOT, help='Checkout with prepared W9 probe, classes and TEST keys')
    args = parser.parse_args()
    args.report.parent.mkdir(parents=True, exist_ok=True)
    live.CHECKS.clear()
    report = dict(status='RUNNING', environment='ISOLATED_DOCKER_TEST',
        startedAt=datetime.now(timezone.utc).isoformat(), checks=live.CHECKS, observed={},
        scriptSha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        scope='LIVE owner paging >100, Statistics completeness and XLSX import rejection/atomicity')
    # Reserve a fresh path before any network writes; previous evidence is never overwritten.
    with args.report.open('x', encoding='utf-8', newline='\n') as stream:
        try:
            report['project'] = require_docker_test(['user', 'content', 'assessment-live', 'progress-live'])
            report['sourceSha'] = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
            probe = OwnerProbe(args.probe_root)
            state = json.loads(args.state.read_text(encoding='utf-8')) if args.state else {}
            # Never retain credentials or account objects from the optional core state.
            selection = {key: state[key] for key in ('moduleId', 'lessons') if key in state}
            run(selection, report['observed'], probe)
            report['status'] = 'PASS'
        except Exception as error:
            report['status'] = 'FAIL'
            report['failureType'] = type(error).__name__
            # Known assertion messages include only case labels, counts, IDs and HTTP status.
            if isinstance(error, AssertionError):
                report['failure'] = str(error)
            raise
        finally:
            report['finishedAt'] = datetime.now(timezone.utc).isoformat()
            json.dump(report, stream, indent=2, ensure_ascii=False)
            stream.write('\n')
    print('Extra LIVE acceptance PASS:', len(live.CHECKS), 'checks')


if __name__ == '__main__':
    main()
