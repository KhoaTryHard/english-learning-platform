"""Local, source-attributed functional dataset. Never writes business tables directly."""
from __future__ import annotations

import argparse
from contextlib import contextmanager
import hashlib
import json
import re
import secrets
import subprocess
import time
import uuid
import zipfile
from decimal import Decimal, ROUND_HALF_UP
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
NS = uuid.UUID('606e154e-22b1-497d-a094-918c88337ca5')
ORIGIN = 'http://127.0.0.1:5174'


def uid(key):
    return str(uuid.uuid5(NS, key))


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def write(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding='utf-8')
    # Windows indexers/readers can briefly deny rename. Keep the old checkpoint intact.
    for attempt in range(20):
        try:
            temporary.replace(path)
            break
        except PermissionError:
            if attempt == 19: raise
            time.sleep(0.1)


def preflight(project):
    if not re.fullmatch(r'khoa-backlog-demo-realdata[a-z0-9-]*', project):
        raise ValueError('Select a dedicated realdata project.')
    ids = subprocess.check_output(['docker', 'ps', '-q', '--filter',
                                  f'label=com.docker.compose.project={project}', '--filter',
                                  'label=com.docker.compose.service=frontend'], text=True).split()
    if len(ids) != 1:
        raise ValueError('Expected one selected running frontend.')
    info = json.loads(subprocess.check_output(['docker', 'inspect', ids[0]], text=True))[0]
    if info['NetworkSettings']['Ports']['8080/tcp'] != [{'HostIp': '127.0.0.1', 'HostPort': '5174'}]:
        raise ValueError('Frontend must bind only 127.0.0.1:5174.')


@contextmanager
def exclusive_run(directory, project):
    """An OS lock survives stale files and is released if the process terminates."""
    import os
    path = directory / (project + '.lock')
    with path.open('a+b') as handle:
        handle.seek(0, 2)
        if handle.tell() == 0:
            handle.write(b'0'); handle.flush()
        handle.seek(0)
        if os.name == 'nt':
            import msvcrt
            try: msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError: raise ValueError('Another seed/verify process owns this dataset.') from None
        else:
            import fcntl
            try: fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except OSError: raise ValueError('Another seed/verify process owns this dataset.') from None
        try: yield
        finally:
            if os.name == 'nt':
                handle.seek(0); msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
            else: fcntl.flock(handle, fcntl.LOCK_UN)


class Api:
    def __init__(self):
        self.http = requests.Session()

    def call(self, method, path, body=None, *, headers=None, files=None, form=None, expected=None):
        h = {'Origin': ORIGIN, **(headers or {})}
        if method not in ('GET', 'HEAD'):
            h['X-CSRF-Token'] = self.call('GET', '/auth/csrf')['csrfToken']
        r = self.http.request(method, ORIGIN + '/api/v1' + path, json=body,
                              headers=h, files=files, data=form, timeout=45)
        if expected is not None:
            if r.status_code != expected:
                raise ValueError(f'{method} {path}: expected {expected}, got {r.status_code}')
            return None
        if not r.ok:
            # Never log response bodies, passwords, cookies or session tokens.
            try: code = r.json().get('code', 'HTTP_ERROR')
            except ValueError: code = 'HTTP_ERROR'
            raise ValueError(f'{method} {path}: {r.status_code} {code}')
        return r.json() if r.content else None

    def login(self, email, password):
        return self.call('POST', '/auth/login', {'email': email, 'password': password})

    def listing(self, path):
        result = []
        page = 0
        while True:
            data = self.call('GET', path + ('&' if '?' in path else '?') + f'page={page}&size=100')
            items = data['items']
            result.extend(items)
            if len(items) < 100: return result
            page += 1


def validate(data):
    assert data['schemaVersion'] == 1
    assert len(data['courses']) == 3 and len(data['lessons']) == 48
    assert sum(x['published'] for x in data['lessons']) == 45
    assert len(data['assessments']) == 57
    assert sum(len(x['questions']) for x in data['assessments']) == 438
    assert sum(len(x['vocabulary']) for x in data['lessons']) == 480
    keys = [x['key'] for group in ('courses', 'modules', 'lessons', 'assessments') for x in data[group]]
    assert len(keys) == len(set(keys))
    lessons = {x['key']: x for x in data['lessons']}
    for lesson in lessons.values():
        assert lesson['source'] and len(lesson['text']) <= 20000
        assert len({x['word'].casefold() for x in lesson['vocabulary']}) == 10
        for v in lesson['vocabulary']:
            assert v['meaning'] and v['example'] and v['source']
    for assessment in data['assessments']:
        assert assessment['courseKey'] in {x['key'] for x in data['courses']}
        if assessment['type'] == 'EXERCISE': assert assessment['lessonKey'] in lessons
        for q in assessment['questions']:
            assert q['content'].strip() and len(q['content']) <= 20000 and q['source']
            assert q['points'] > 0
            if q['questionType'] == 'SINGLE_CHOICE':
                assert 2 <= len(q['options']) <= 6
                assert q['correctOptionId'] in {o['optionId'] for o in q['options']}
                assert len({o['text'].strip().lower() for o in q['options']}) == len(q['options'])
            else: assert isinstance(q['correctAnswer'], bool)


def validate_package(directory):
    validate(read(directory / 'seed-data.json'))
    sources = read(directory / 'sources.json')
    if {r['track'] for r in sources['audio']} != set(range(1, 131)):
        raise ValueError('The media manifest must contain tracks 1-130.')
    for row in sources['audio']:
        if row['file'] != f'track-{row["track"]:03}.mp3': raise ValueError('Invalid media filename')
        raw = (directory / 'media' / row['file']).read_bytes()
        if len(raw) != row['bytes'] or hashlib.sha256(raw).hexdigest() != row['sha256']:
            raise ValueError('Media integrity check failed: ' + row['file'])
    owners = read(directory / 'course-levels.json')
    data = read(directory / 'seed-data.json')
    if owners['courses'] != [{'courseId': c['courseId'], 'name': c['name']} for c in data['courses']]:
        raise ValueError('Course seed mismatch')
    print('Package validated: dataset, course owners and 130 source audio checksums.', flush=True)


def question_body(q):
    return {k: v for k, v in q.items() if k not in ('key', 'source', 'explanation')}


class Seed:
    def __init__(self, directory, project):
        self.directory, self.project = directory, project
        self.data = read(directory / 'seed-data.json')
        validate(self.data)
        self.state_path = directory / f'{project}-state.json'
        self.state = read(self.state_path) if self.state_path.exists() else {
            'project': project, 'datasetHash': digest(self.data), 'ids': {}, 'attempts': {}}
        if self.state['project'] != project or self.state['datasetHash'] != digest(self.data):
            raise ValueError('Dataset/project changed. Use a new dataset version and isolated project.')
        self.ids = self.state['ids']
        self.secret_path = ROOT / '.secrets' / f'{project}-learners.json'
        self.passwords = read(self.secret_path) if self.secret_path.exists() else {}
        self.admin = Api()
        self.admin.login('admin@example.com', (ROOT / '.secrets/admin_password').read_text().strip())

    def recover_temporary_changes(self):
        for path, body in list(self.state.get('restore', {}).items()):
            self.admin.call('PATCH', path, body)
            del self.state['restore'][path]
            self.save()

    def temporary(self, path, changed, original):
        self.state.setdefault('restore', {})[path] = original
        self.save()
        self.admin.call('PATCH', path, changed)

    def restore(self, path):
        self.admin.call('PATCH', path, self.state['restore'][path])
        del self.state['restore'][path]
        self.save()

    def save(self):
        write(self.state_path, self.state)

    def ensure(self, key, resource, body, id_field, parent_query='', publish=False):
        existing = None
        if key in self.ids:
            existing = self.admin.call('GET', f'/admin/{resource}/{self.ids[key]}')
        else:
            candidates = self.admin.listing('/admin/' + resource + parent_query)
            matches = [r for r in candidates if r.get('title') == body.get('title')]
            if len(matches) > 1: raise ValueError(f'Ambiguous existing record: {key}')
            if matches: existing = self.admin.call('GET', f'/admin/{resource}/{matches[0][id_field]}')
        if existing:
            for field, value in body.items():
                if existing.get(field) != value:
                    raise ValueError(f'Drift in {key}: {field}')
        else:
            existing = self.admin.call('POST', '/admin/' + resource, body)
        self.ids[key] = existing[id_field]
        self.save()
        if publish and not existing.get('published'):
            self.admin.call('PATCH', f'/admin/{resource}/{existing[id_field]}', {'published': True})
        return existing

    def content(self):
        from openpyxl import Workbook
        if self.state.get('contentFinished'):
            for lesson in self.data['lessons']:
                current = self.admin.call('GET', '/admin/lessons/' + self.ids[lesson['key']])
                if current['published'] != lesson['published']:
                    raise ValueError('Publication drift: ' + lesson['key'])
            for a in self.data['assessments']:
                current = self.admin.call('GET', '/admin/assessments/' + self.ids[a['key']])
                if not current['ready']: raise ValueError('Readiness drift: ' + a['key'])
        for course in self.data['courses']:
            cid = course['courseId']
            current = self.admin.call('GET', '/admin/courses/' + cid)
            if current['name'] != course['name']: raise ValueError('Course name drift')
            self.ids[course['key']] = cid
            if not current['published']:
                self.admin.call('PATCH', '/admin/courses/' + cid, {'published': True})
        for module in self.data['modules']:
            cid = self.ids[module['courseKey']]
            self.ensure(module['key'], 'modules', {'courseId': cid, 'title': module['title'],
                        'orderNo': module['orderNo']}, 'moduleId', '?courseId=' + cid, True)
        for n, lesson in enumerate(self.data['lessons'], 1):
            mid = self.ids[lesson['moduleKey']]
            self.ensure(lesson['key'], 'lessons', {'moduleId': mid, 'title': lesson['title'],
                        'content': lesson['introduction'], 'orderNo': lesson['orderNo']},
                        'lessonId', '?moduleId=' + mid)
            lid = self.ids[lesson['key']]
            for content in lesson['contents']:
                self.ensure(content['key'], 'learning-contents', {'lessonId': lid,
                            **{k: content[k] for k in ('type', 'title', 'text', 'resourceUrl')}},
                            'contentId', '?lessonId=' + lid, True)
            current = self.admin.listing('/admin/vocabulary?lessonId=' + lid)
            expected = {v['word']: v for v in lesson['vocabulary']}
            for row in current:
                if row['word'] not in expected: raise ValueError('Unexpected seed vocabulary')
                v = expected[row['word']]
                if any(row.get(k) != v.get(k) for k in ('meaning', 'example', 'phonetic')):
                    raise ValueError('Vocabulary drift')
            missing = [v for v in lesson['vocabulary'] if v['word'] not in {r['word'] for r in current}]
            if missing:
                book = Workbook(); sheet = book.active; sheet.title = 'VOCABULARY'
                sheet.append(['word', 'meaning', 'example', 'phonetic'])
                for v in missing: sheet.append([v.get(k) for k in ('word', 'meaning', 'example', 'phonetic')])
                import io
                buf = io.BytesIO(); book.save(buf)
                imported = self.admin.call('POST', '/admin/imports/vocabulary',
                    files={'file': ('vocabulary.xlsx', buf.getvalue(),
                           'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')},
                    form={'lessonId': lid})
                if imported['createdCount'] != len(missing): raise ValueError('Import count mismatch')
                current = self.admin.listing('/admin/vocabulary?lessonId=' + lid)
            for row in current:
                self.ids[lesson['key'] + '/word/' + row['word']] = row['vocabularyId']
                if not row['published']:
                    self.admin.call('PATCH', '/admin/vocabulary/' + row['vocabularyId'], {'published': True})
            self.save()
            print(f'Content {n}/48 ready', flush=True)
        for n, a in enumerate(self.data['assessments'], 1):
            body = {'type': a['type'], 'courseId': self.ids[a['courseKey']],
                    'lessonId': self.ids[a['lessonKey']] if a.get('lessonKey') else None,
                    'title': a['title'], 'timeLimitSeconds': a['timeLimitSeconds']}
            existing = self.ensure(a['key'], 'assessments', body, 'assessmentId',
                                   '?courseId=' + body['courseId'])
            aid = self.ids[a['key']]
            questions = self.admin.call('GET', '/admin/assessments/' + aid)['questions']
            expected = {q['content']: q for q in a['questions']}
            if len(expected) != len(a['questions']): raise ValueError('Duplicate question content')
            for q in questions:
                if q['content'] not in expected: raise ValueError('Unexpected question')
                if question_body(expected[q['content']]) != {k: v for k, v in q.items() if k != 'questionId'}:
                    raise ValueError('Question drift')
            for q in a['questions']:
                match = [r for r in questions if r['content'] == q['content']]
                row = match[0] if match else self.admin.call('POST', '/admin/assessments/' + aid + '/questions', question_body(q))
                self.ids[a['key'] + '/' + q['key']] = row['questionId']
                self.save()
            if not existing['ready']:
                self.admin.call('PATCH', '/admin/assessments/' + aid, {'ready': True})
            print(f'Assessment {n}/57 ready', flush=True)
        for lesson in self.data['lessons']:
            lid = self.ids[lesson['key']]
            current = self.admin.call('GET', '/admin/lessons/' + lid)
            if current['published'] != lesson['published']:
                self.admin.call('PATCH', '/admin/lessons/' + lid, {'published': lesson['published']})
        self.state['contentFinished'] = True
        self.save()

    def users(self):
        current = self.admin.listing('/admin/users')
        for index in range(30):
            key = f'learner-{index + 1:02}'
            email = f'realdata-{index + 1:02}@example.com'
            group = index // 5
            if key not in self.passwords:
                self.passwords[key] = secrets.token_urlsafe(24)
                write(self.secret_path, self.passwords)
            matching = [x for x in current if x['email'] == email]
            if matching:
                user = matching[0]
            else:
                user = Api().call('POST', '/auth/register', {'email': email,
                    'password': self.passwords[key], 'fullName': f'Học viên thử nghiệm {index + 1:02}'})
            self.ids[key] = user['userId']; self.save()
            if group == 5:
                if user['status'] != 'BLOCKED':
                    self.admin.call('PATCH', '/admin/users/' + user['userId'], {'status': 'BLOCKED'})
                continue
            api = Api(); api.login(email, self.passwords[key])
            course = self.data['courses'][index % 3]
            cid = course['courseId']; level = course['levels'][index % 3]['levelId']
            if group:
                api.call('PUT', '/me/learning-setup', {'courseId': cid, 'levelId': level})
            if group in (2, 3, 4):
                lessons = [x for x in self.data['lessons'] if x['courseKey'] == course['key'] and (x['published'] or group == 3)]
                count = 16 if group == 3 else 3
                for lesson in lessons[:count]:
                    path = '/admin/lessons/' + self.ids[lesson['key']]
                    if not lesson['published']: self.temporary(path, {'published': True}, {'published': False})
                    try:
                        for word in lesson['vocabulary'][:2]:
                            api.call('PUT', '/me/vocabulary/' + self.ids[lesson['key'] + '/word/' + word['word']])
                        a = next(x for x in self.data['assessments'] if x.get('lessonKey') == lesson['key'])
                        self.attempt(api, key, a, 'first', correct=(index % 3) / 2)
                    finally:
                        if not lesson['published']: self.restore(path)
                quizzes = [x for x in self.data['assessments'] if x['courseKey'] == course['key'] and x['type'] != 'EXERCISE']
                self.attempt(api, key, quizzes[0], 'quiz', correct=0.6)
                if group == 3:
                    self.attempt(api, key, quizzes[-1], 'test', correct=1)
                if group == 4:
                    api.call('PUT', '/me/learning-setup', {'courseId': cid, 'levelId': course['levels'][(index + 1) % 3]['levelId']})
                    a = next(x for x in self.data['assessments'] if x.get('lessonKey') == lessons[0]['key'])
                    self.attempt(api, key, a, 'retake', correct=1)
                    self.attempt(api, key, quizzes[1], 'timeout', correct=0, timeout=True)
                    a = next(x for x in self.data['assessments'] if x.get('lessonKey') == lessons[3]['key'])
                    self.attempt(api, key, a, 'unfinished', correct=0.5, unfinished=True)
            print(f'Learner {index + 1}/30 ready', flush=True)

    def attempt(self, api, user_key, a, scenario, correct, timeout=False, unfinished=False):
        key = user_key + '/' + a['key'] + '/' + scenario
        aid = self.ids[a['key']]
        if key in self.state['attempts']:
            row = api.call('GET', '/attempts/' + self.state['attempts'][key]['attemptId'])
            if row['status'] != 'IN_PROGRESS' or unfinished:
                self.state['attempts'][key].update(status=row['status'], result=row.get('result'))
                if row.get('result'):
                    earned = 0 if timeout else int(len(a['questions']) * correct)
                    if row['result']['earnedPoints'] != earned: raise ValueError('Existing attempt score drift')
                    self.state['attempts'][key]['expectedEarnedPoints'] = earned
                self.save()
                return
        path = '/admin/assessments/' + aid
        if timeout: self.temporary(path, {'timeLimitSeconds': 1}, {'timeLimitSeconds': a['timeLimitSeconds']})
        try:
            row = api.call('POST', '/assessments/' + aid + '/attempts', headers={'Idempotency-Key': uid(key)})
        finally:
            if timeout: self.restore(path)
        rid = row['attemptId']
        self.state['attempts'][key] = {'attemptId': rid, 'userKey': user_key, 'assessmentKey': a['key'],
                                     'scenario': scenario, 'status': row['status']}
        self.save()
        if timeout:
            time.sleep(1.2)
            row = api.call('GET', '/attempts/' + rid)
            if row['status'] != 'TIMEOUT': raise ValueError('Timeout did not materialize')
        else:
            answers = []
            expected = {self.ids[a['key'] + '/' + q['key']]: q for q in a['questions']}
            for i, q in enumerate(row['questions']):
                if unfinished and i >= 2: break
                source = expected[q['questionId']]
                answer = {'questionId': q['questionId'], 'questionType': q['questionType']}
                good = i < int(len(row['questions']) * correct)
                if q['questionType'] == 'SINGLE_CHOICE':
                    answer['optionId'] = source['correctOptionId'] if good else next(o['optionId'] for o in source['options'] if o['optionId'] != source['correctOptionId'])
                else: answer['value'] = source['correctAnswer'] if good else not source['correctAnswer']
                answers.append(answer)
            api.call('PUT', '/attempts/' + rid + '/answers', {'answers': answers})
            if not unfinished: api.call('POST', '/attempts/' + rid + '/submit')
            row = api.call('GET', '/attempts/' + rid)
        self.state['attempts'][key].update(status=row['status'], result=row.get('result'))
        if not unfinished:
            earned = 0 if timeout else int(len(a['questions']) * correct)
            if row['result']['earnedPoints'] != earned:
                raise ValueError('Actual score differs from simulated answers')
            self.state['attempts'][key]['expectedEarnedPoints'] = earned
        self.save()

    def verify(self):
        checks = []
        completed = False
        def check(name, condition):
            checks.append({'name': name, 'pass': bool(condition)})
            if not condition: raise ValueError(name)
        try:
            for lesson in self.data['lessons']:
                lid = self.ids[lesson['key']]
                row = self.admin.call('GET', '/admin/lessons/' + lid)
                check(lesson['key'] + ':publication', row['published'] == lesson['published'])
                check(lesson['key'] + ':vocabulary', len(self.admin.listing('/admin/vocabulary?lessonId=' + lid)) == 10)
                for content in self.admin.listing('/admin/learning-contents?lessonId=' + lid):
                    check(content['contentId'] + ':available', content['availability'] == 'AVAILABLE')
                    if content['type'] == 'LISTENING':
                        response = requests.head(ORIGIN + content['resourceUrl'], timeout=15)
                        check(content['contentId'] + ':audio-head', response.status_code == 200 and
                              response.headers.get('Content-Type', '').startswith('audio/'))
            for a in self.data['assessments']:
                row = self.admin.call('GET', '/admin/assessments/' + self.ids[a['key']])
                check(a['key'] + ':question-count', row['questionCount'] == len(a['questions']))
            for index in range(30):
                key = f'learner-{index + 1:02}'; api = Api()
                email = f'realdata-{index + 1:02}@example.com'
                if index // 5 == 5:
                    api.call('POST', '/auth/login', {'email': email, 'password': self.passwords[key]}, expected=401)
                    check(key + ':blocked', True); continue
                api.login(email, self.passwords[key])
                expected = [r for r in self.state['attempts'].values() if r['userKey'] == key and r['status'] != 'IN_PROGRESS']
                deadline = time.monotonic() + 60
                while True:
                    history = api.listing('/me/history')
                    if len(history) == len(expected) or time.monotonic() >= deadline: break
                    time.sleep(1)
                check(key + ':history', {r['submissionId'] for r in history} == {r['attemptId'] for r in expected})
                results = api.listing('/me/results')
                check(key + ':results', len(results) == len(expected))
                for attempt in expected:
                    result = api.call('GET', '/results/' + attempt['result']['resultId'])
                    check(attempt['attemptId'] + ':score', result['earnedPoints'] == attempt.get('expectedEarnedPoints', attempt['result']['earnedPoints'])
                          and result['maxPoints'] == len(next(a for a in self.data['assessments'] if a['key'] == attempt['assessmentKey'])['questions']))
                for course in self.data['courses']:
                    progress = api.call('GET', '/me/progress?courseId=' + course['courseId'])
                    assessments = {a['key']: a for a in self.data['assessments']}
                    complete = {assessments[r['assessmentKey']]['lessonKey'] for r in expected
                                if assessments[r['assessmentKey']]['type'] == 'EXERCISE'
                                and assessments[r['assessmentKey']]['courseKey'] == course['key']}
                    check(key + ':' + course['key'] + ':completion', progress['completedLessons'] == len(complete))
                if index == 10:
                    other = next(r for r in self.state['attempts'].values() if r['userKey'] != key)
                    api.call('GET', '/attempts/' + other['attemptId'], expected=403)
                    check('account-isolation', True)
                draft = next(x for x in self.data['lessons'] if not x['published'])
                api.call('GET', '/lessons/' + self.ids[draft['key']], expected=404)
            stats = self.admin.call('GET', '/admin/statistics')
            check('statistics:learner-count', stats['totalLearners'] == 30)
            terminal = [r for r in self.state['attempts'].values() if r['status'] != 'IN_PROGRESS']
            assessments = {a['key']: a for a in self.data['assessments']}
            for course in self.data['courses']:
                ck = course['key']; cid = course['courseId']
                row = next(s for s in stats['courses'] if s['courseId'] == cid)
                relevant = [r for r in terminal if assessments[r['assessmentKey']]['courseKey'] == ck]
                counts = {t: sum(assessments[r['assessmentKey']]['type'] == t for r in relevant) for t in ('EXERCISE', 'QUIZ', 'TEST')}
                check(ck + ':statistics-attempts', row['attemptCounts'] == counts)
                completions = {(r['userKey'], assessments[r['assessmentKey']]['lessonKey']) for r in relevant if assessments[r['assessmentKey']]['type'] == 'EXERCISE'}
                check(ck + ':statistics-completions', row['completedLessonCount'] == len(completions))
                scores = [Decimal(str(r['result']['earnedPoints'])) * 100 / Decimal(str(r['result']['maxPoints']))
                          for r in relevant if assessments[r['assessmentKey']]['type'] != 'EXERCISE']
                expected_score = (sum(scores) / len(scores)).quantize(Decimal('.01'), rounding=ROUND_HALF_UP) if scores else None
                check(ck + ':statistics-score', Decimal(str(row['averageQuizTestScorePercent'])) == expected_score)
                cohort = sum(i % 3 == self.data['courses'].index(course) for i in range(5, 25))
                check(ck + ':statistics-cohort', row['currentLearnerCount'] == cohort)
                average = (Decimal(len(completions)) * 100 / (16 * cohort)).quantize(Decimal('.01'), rounding=ROUND_HALF_UP)
                check(ck + ':statistics-progress', Decimal(str(row['averageProgressPercent'])) == average)
            self.state['verifiedStatistics'] = stats; self.save()
            r = requests.get(ORIGIN + '/seed-media/toeic-upgrade/track-073.mp3', headers={'Range': 'bytes=0-99'}, timeout=15)
            check('audio:range', r.status_code == 206 and len(r.content) == 100 and r.headers['Content-Type'].startswith('audio/'))
            r = requests.get(ORIGIN + '/seed-media/missing.mp3', timeout=15)
            check('audio:missing', r.status_code == 404)
            first = self.data['lessons'][0]
            for filename, endpoint, form, mime in [
                ('vocabulary-invalid.xlsx', 'vocabulary', {'lessonId': self.ids[first['key']]},
                 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
                ('lesson-invalid.docx', 'lessons', {'moduleId': self.ids[first['moduleKey']], 'orderNo': '99'},
                 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')]:
                raw = (self.directory / 'imports' / filename).read_bytes()
                self.admin.call('POST', '/admin/imports/' + endpoint,
                                files={'file': (filename, raw, mime)}, form=form, expected=422)
                check(filename + ':rejected', True)
            completed = True
        finally:
            report = {'timestamp': datetime.now(timezone.utc).isoformat(), 'project': self.project,
                      'datasetHash': digest(self.data), 'checks': checks, 'passed': completed and all(x['pass'] for x in checks),
                      'counts': {'courses': 3, 'modules': 12, 'lessons': 48, 'vocabulary': 480,
                                 'assessments': 57, 'questions': 438, 'learners': 30}}
            write(self.directory / f'verification-{datetime.now().strftime("%Y%m%d-%H%M%S")}.json', report)
        print(f'PASS: {len(checks)} live checks', flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['prepare', 'validate-package', 'seed', 'verify'])
    parser.add_argument('--data-dir', type=Path, default=ROOT / '.local/real-data')
    parser.add_argument('--source-dir', type=Path, default=Path('D:/University/nam3_ki2/C3'))
    parser.add_argument('--project', default='khoa-backlog-demo-realdata')
    args = parser.parse_args()
    if args.action == 'validate-package':
        validate_package(args.data_dir); return
    if args.action == 'prepare':
        from real_data_prepare import prepare
        prepare(args.source_dir, args.data_dir)
        validate(read(args.data_dir / 'seed-data.json'))
        print('Dataset prepared and validated.'); return
    preflight(args.project)
    with exclusive_run(args.data_dir, args.project):
        seed = Seed(args.data_dir, args.project)
        if args.action == 'seed': seed.recover_temporary_changes(); seed.content(); seed.users()
        else: seed.verify()


if __name__ == '__main__':
    main()
