"""Seed the second W10 course once, then check the lesson, playback and source totals."""
import argparse
from datetime import datetime, timezone
import hashlib
import importlib
import json
import os
import pathlib
import re
import subprocess

live = importlib.import_module('verify-final-live')


def prepare(owner, learner, fixture):
    """Use only public writes. A second invocation must not submit another retake."""
    owner.call('PATCH', '/admin/courses/' + live.OTHER,
               {'name': 'English in practice', 'published': True})
    module = owner.call('POST', '/admin/modules', dict(
        courseId=live.OTHER, title='Daily conversations', orderNo=1), 201)
    owner.call('PATCH', '/admin/modules/' + module['moduleId'], {'published': True})
    lesson = owner.call('POST', '/admin/lessons', dict(
        moduleId=module['moduleId'], title='Making introductions', orderNo=1,
        content='Say “Nice to meet you” when you meet someone for the first time.'), 201)
    quiz = None
    for kind in ('EXERCISE', 'QUIZ'):
        exercise = kind == 'EXERCISE'
        value = owner.call('POST', '/admin/assessments', dict(
            type=kind, courseId=live.OTHER, lessonId=lesson['lessonId'] if exercise else None,
            title='Introducing yourself' if exercise else 'First meetings',
            timeLimitSeconds=None if exercise else 120), 201)
        url = '/admin/assessments/' + value['assessmentId']
        owner.call('POST', url + '/questions', dict(questionType='TRUE_FALSE',
                   content='“Nice to meet you” is a greeting.', points=1, correctAnswer=True), 201)
        owner.call('PATCH', url, {'ready': True})
        if not exercise:
            quiz = value
    owner.call('PATCH', '/admin/lessons/' + lesson['lessonId'], {'published': True})
    for correct in (0, 1):
        live.submit(learner, live.start(learner, fixture), correct)
    learner.call('PUT', '/me/learning-setup', dict(courseId=live.OTHER, levelId=live.OTHER_LEVEL))
    learner.call('GET', '/lessons/' + lesson['lessonId'])
    live.submit(learner, live.start(learner, quiz), 1)
    learner.call('PUT', '/me/learning-setup', dict(courseId=live.COURSE, levelId=live.LEVEL))


def verify(owner, learner, fixture):
    lesson = learner.call('GET', '/lessons/' + fixture['lessonId'])
    url = '/api/v1/media/audio/' + fixture['audioId']
    live.check('Published audio', any(x['resourceUrl'] == url and x['availability'] == 'AVAILABLE'
                                      for x in lesson['contents'] if x['type'] == 'LISTENING'))
    data = learner.call('GET', '/media/audio/' + fixture['audioId'])
    original = (live.ROOT / 'docs/fixtures/final-listening-greetings.wav').read_bytes()
    live.check('WAV SHA-256', hashlib.sha256(data).hexdigest(), hashlib.sha256(original).hexdigest())
    live.wait('History count', lambda: learner.call('GET', '/me/history')['totalElements'], 3, 45)
    history = learner.call('GET', '/me/history')['items']
    live.check('Three distinct results', len({item['resultId'] for item in history}), 3)
    live.check('Retake and quiz snapshots', sorted([item['courseId'], item['levelIdAtStart'],
               item['assessmentType'], item['scorePercent']] for item in history),
               [[live.COURSE, live.LEVEL, 'EXERCISE', 0], [live.COURSE, live.LEVEL, 'EXERCISE', 100],
                [live.OTHER, live.OTHER_LEVEL, 'QUIZ', 100]])
    for course, level, completed in ((live.COURSE, live.LEVEL, 1), (live.OTHER, live.OTHER_LEVEL, 0)):
        progress = learner.call('GET', '/me/progress?courseId=' + course)
        live.check('Progress ' + course, [progress[k] for k in ('completedLessons','totalLessons','progressPercent')],
                   [completed, 1, completed * 100])
        stats = owner.call('GET', '/admin/statistics?courseId=' + course + '&levelId=' + level)
        live.check('Global distinct learner count ' + course, stats['totalLearners'], 1)
        live.check('Statistics ' + course, stats['courses'], [dict(
            courseId=course, levelId=level, currentLearnerCount=1, averageProgressPercent=100*completed,
            completedLessonCount=completed, attemptCounts=dict(EXERCISE=2*completed, QUIZ=1-completed, TEST=0),
            averageQuizTestScorePercent=None if completed else 100)])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prepare', action='store_true', help='Only for the first run on a fresh W10 demo')
    parser.add_argument('--report', type=pathlib.Path, required=True)
    args = parser.parse_args()
    project = os.environ['COMPOSE_PROJECT_NAME']
    if not re.fullmatch(r'khoa-backlog-demo-w10-[a-z0-9-]+', project):
        raise SystemExit('Use a dedicated W10 project.')
    for service, port, endpoint in [('api', '8080', live.BASE.removesuffix('/api/v1')),
                                    ('frontend', '8080', live.ORIGIN)]:
        address = subprocess.check_output(['docker', 'compose', 'port', service, port], text=True).strip()
        if not address.startswith('127.0.0.1:') or endpoint != 'http://' + address:
            raise SystemExit('Wrong demo endpoint')
    path = live.ROOT / '.tools' / (project + '-fixture.json')
    fixture = json.loads(path.read_bytes())
    if fixture['project'] != project or not fixture.get('audioId') or args.report.exists():
        raise SystemExit('Use an uploaded W10 WAV and a fresh report path.')
    secret = pathlib.Path(fixture['passwordFile']).resolve()
    if secret.parent != live.ROOT / '.secrets':
        raise SystemExit('Expected a local demo credential.')
    owner, learner = live.admin(), live.Client()
    learner.login(fixture['learnerEmail'], secret.read_text().strip())
    if args.prepare:
        if (learner.call('GET', '/me/history')['totalElements'] or
                owner.call('GET', '/admin/statistics')['totalLearners'] != 1 or
                owner.call('GET', '/admin/modules?courseId=' + live.OTHER)['totalElements']):
            raise SystemExit('Demo already populated. Omit --prepare for read-only verification.')
        prepare(owner, learner, fixture)
    verify(owner, learner, fixture)
    report = dict(status='PASS', project=project, prepared=args.prepare, checks=live.CHECKS,
                  checkedAt=datetime.now(timezone.utc).isoformat())
    with args.report.open('x', encoding='utf-8', newline='\n') as stream:
        json.dump(report, stream, indent=2)
        stream.write('\n')
    print('W10 demo PASS', len(live.CHECKS))


if __name__ == '__main__':
    main()
