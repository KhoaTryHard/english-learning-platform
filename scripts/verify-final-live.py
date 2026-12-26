"""Final MVP acceptance against isolated Docker services; reports contain no credentials."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import http.cookiejar
import json
import os
from pathlib import Path
import subprocess
import time
import urllib.error
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = os.environ.get('FRONTEND_ORIGIN', 'http://127.0.0.1:5173')
BASE = os.environ.get('GATEWAY_URL', 'http://127.0.0.1:18080') + '/api/v1'
COURSE = '10000000-0000-4000-8000-000000000001'
LEVEL = '10000000-0000-4000-8000-000000000002'
OTHER = '20000000-0000-4000-8000-000000000001'
OTHER_LEVEL = '20000000-0000-4000-8000-000000000002'
CHECKS = []


def check(case, actual, expected=True):
    CHECKS.append(dict(case=case, expected=expected, actual=actual))
    if actual != expected:
        raise AssertionError(case + ': ' + repr(actual) + ' != ' + repr(expected))


def wait(case, fn, expected, timeout=30):
    deadline = time.monotonic() + timeout
    while True:
        try:
            actual = fn()
        except (AssertionError, OSError) as error:
            actual = type(error).__name__
        if actual == expected:
            check(case, actual, expected)
            return
        if time.monotonic() >= deadline:
            check(case, actual, expected)
        time.sleep(.25)


class Client:
    def __init__(self):
        self.cookies = http.cookiejar.CookieJar()
        self.http = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cookies))

    def call(self, method, path, body=None, expected=200, headers=None, raw=None):
        values = {'Origin': ORIGIN}
        if method not in ('GET', 'HEAD'):
            values['X-CSRF-Token'] = self.call('GET', '/auth/csrf')['csrfToken']
        values.update(headers or {})
        if raw is None:
            data = json.dumps(body).encode() if body is not None else None
            values['Content-Type'] = 'application/json'
        else:
            data = raw
        request = urllib.request.Request(BASE + path, data=data, headers=values, method=method)
        try:
            response = self.http.open(request, timeout=40)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            payload = response.read()
            value = json.loads(payload) if payload and 'json' in response.headers.get('Content-Type', '') else payload
            if response.status != expected:
                CHECKS.append(dict(case=method+' '+path.split('?')[0],expected=expected,actual=response.status,
                                   errorCode=value.get('code') if isinstance(value,dict) else None))
                raise AssertionError(method+' '+path.split('?')[0]+': HTTP '+str(response.status))
            return value

    def login(self, email, password):
        return self.call('POST', '/auth/login', dict(email=email,password=password))

    def upload(self, name, parent, order=None, expected=201):
        vocab = name.endswith('.xlsx')
        boundary = 'final-' + uuid.uuid4().hex
        fields = {'lessonId' if vocab else 'moduleId': parent}
        if order is not None:
            fields['orderNo'] = str(order)
        data = b''.join((f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n').encode()
                        for key,value in fields.items())
        mime = 'application/vnd.openxmlformats-officedocument.' + ('spreadsheetml.sheet' if vocab else 'wordprocessingml.document')
        data += (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\nContent-Type: {mime}\r\n\r\n').encode()
        data += (ROOT/'docs/fixtures'/name).read_bytes() + f'\r\n--{boundary}--\r\n'.encode()
        return self.call('POST','/admin/imports/'+('vocabulary' if vocab else 'lessons'),expected=expected,
                         raw=data,headers={'Content-Type':'multipart/form-data; boundary='+boundary})


def register():
    client = Client()
    account = dict(email='final-'+uuid.uuid4().hex+'@example.com',password=uuid.uuid4().hex+'-Aa1')
    profile = client.call('POST','/auth/register',{**account,'fullName':'Final TEST'},201)
    client.login(**account)
    return client, {**account,'userId':profile['userId']}


def admin():
    client=Client()
    client.login('admin@example.com',(ROOT/'.secrets/admin_password').read_text().strip())
    return client


def assessment(owner, kind, lesson=None, seconds=60, points=(1,2)):
    value=owner.call('POST','/admin/assessments',dict(type=kind,courseId=COURSE,lessonId=lesson,
        title='Final '+kind+' '+uuid.uuid4().hex[:8],timeLimitSeconds=None if kind=='EXERCISE' else seconds),201)
    questions=[]
    for index,score in enumerate(points):
        questions.append(owner.call('POST',f"/admin/assessments/{value['assessmentId']}/questions",
            dict(questionType='TRUE_FALSE',content='Final question '+str(index),points=score,correctAnswer=True),201))
    owner.call('PATCH',f"/admin/assessments/{value['assessmentId']}",{'ready':True})
    return {**value,'questions':questions}


def start(client, value, key=None):
    return client.call('POST',f"/assessments/{value['assessmentId']}/attempts",expected=201,
                       headers={'Idempotency-Key':key or str(uuid.uuid4())})


def submit(client, attempt, correct=0):
    # Explicitly choose the authored lowest-point question; server question UUID order is arbitrary.
    selected=sorted(attempt['questions'],key=lambda q:Decimal(str(q['points'])))[:correct]
    answers=[dict(questionId=q['questionId'],questionType='TRUE_FALSE',value=True) for q in selected]
    client.call('PUT',f"/attempts/{attempt['attemptId']}/answers",{'answers':answers})
    return client.call('POST',f"/attempts/{attempt['attemptId']}/submit")


def sql(owner, statement):
    user='postgres' if owner in ('user','content') else owner
    result=subprocess.run(['docker','compose','exec','-T',owner+'-db','psql','-U',user,'-d',owner+'_db',
        '-At','-v','ON_ERROR_STOP=1','-c',statement],cwd=ROOT,capture_output=True,text=True)
    if result.returncode:
        raise AssertionError('TEST database command failed: '+owner)
    return result.stdout.strip()


def main_flow(state, state_path):
    owner=admin()
    for course in (COURSE,OTHER): owner.call('PATCH','/admin/courses/'+course,{'published':True})
    if 'accounts' in state:
        if 'moduleId' in state: raise ValueError('Resume only supports the account preflight checkpoint')
        account,account2,account3=state['accounts']
        owner.call('PATCH','/admin/users/'+account3['userId'],{'status':'ACTIVE'})
        clients=[]
        for saved in state['accounts']:
            client=Client();client.login(saved['email'],saved['password']);clients.append(client)
        learner,second,third=clients
    else:
        learner, account=register(); second, account2=register(); third, account3=register()
    state['accounts']=[account,account2,account3]
    state['courseId']=COURSE; state['levelId']=LEVEL
    state_path.write_text(json.dumps(state,indent=2))
    anon=Client()
    anon.call('GET','/me/profile',expected=401)
    learner.call('GET','/admin/statistics',expected=403)
    learner.call('PATCH','/me/profile',{'fullName':'Final persistence'})
    check('PROFILE persistence',learner.call('GET','/me/profile')['fullName'],'Final persistence')
    learner.call('PATCH','/me/profile',{'fullName':'rejected'},403,headers={'X-CSRF-Token':'invalid'})
    check('CSRF rejection leaves profile',learner.call('GET','/me/profile')['fullName'],'Final persistence')
    no_setup,unused_account=register()
    check('Dashboard no setup',no_setup.call('GET','/me/dashboard')['progress'],None)
    for client in (learner,second,third): client.call('PUT','/me/learning-setup',dict(courseId=COURSE,levelId=LEVEL))
    owner.call('PATCH','/admin/users/'+account3['userId'],{'status':'BLOCKED'})
    # Blocking revokes the existing session: subsequent authenticated reads are 401.
    third.call('GET','/me/profile',expected=401)
    module=owner.call('POST','/admin/modules',dict(courseId=COURSE,title='Final acceptance '+uuid.uuid4().hex,
        orderNo=int(time.time())%1000000000),201)
    owner.call('PATCH','/admin/modules/'+module['moduleId'],{'published':True})
    lessons=[]; exercises=[]
    for index in range(2):
        lesson=owner.call('POST','/admin/lessons',dict(moduleId=module['moduleId'],title='Final lesson '+str(index),
            content='Final real content',orderNo=index+1),201)
        owner.call('PATCH','/admin/lessons/'+lesson['lessonId'],{'published':True},409)
        exercise=assessment(owner,'EXERCISE',lesson['lessonId'])
        owner.call('PATCH','/admin/lessons/'+lesson['lessonId'],{'published':True})
        lessons.append(lesson);exercises.append(exercise)
    state.update(moduleId=module['moduleId'],lessons=lessons,exercises=exercises)
    state_path.write_text(json.dumps(state,indent=2))
    uid=account['userId']
    def progress(): return learner.call('GET','/me/progress?courseId='+COURSE)
    check('PROG 0 percent',progress()['progressPercent'],0)
    # A GET is not a completion.
    learner.call('GET','/lessons/'+lessons[0]['lessonId'])
    check('GET Lesson does not complete',progress()['completedLessons'],0)
    results=[]
    for index,exercise in enumerate(exercises):
        attempt=start(learner,exercise)
        second.call('GET','/attempts/'+attempt['attemptId'],expected=403)
        results.append(submit(learner,attempt,0))
        wait('PROG 50 then 100 '+str(index),lambda:progress()['progressPercent'],50 if index==0 else 100)
    results.append(submit(learner,start(learner,exercises[0]),1))
    wait('retake creates History',lambda:learner.call('GET','/me/history')['totalElements'],3)
    check('retake no duplicate completion',progress()['completedLessons'],2)
    check('zero score Exercise completes',results[0]['scorePercent'],0)
    # Immutable keys and full replacement answers, including false.
    quiz=assessment(owner,'QUIZ',points=(1,5));test=assessment(owner,'TEST',seconds=2,points=(1,))
    key=str(uuid.uuid4());first=start(learner,quiz,key)
    check('same key reuses attempt',start(learner,quiz,key)['attemptId'],first['attemptId'])
    learner.call('POST',f"/assessments/{test['assessmentId']}/attempts",expected=409,headers={'Idempotency-Key':key})
    q=first['questions'][0]
    learner.call('PUT',f"/attempts/{first['attemptId']}/answers",{'answers':[dict(questionId=q['questionId'],questionType='TRUE_FALSE',value=False)]})
    check('false roundtrips',learner.call('GET',f"/attempts/{first['attemptId']}")['answers'][0]['value'],False)
    results.append(submit(learner,first,1))
    results.append(submit(learner,start(learner,quiz),2))
    timed=start(learner,test)
    time.sleep(2.1)
    result=learner.call('GET','/attempts/'+timed['attemptId'])['result'];results.append(result)
    check('server timeout status',result['status'],'TIMEOUT')
    check('resume deadline immutable',learner.call('GET','/attempts/'+timed['attemptId'])['deadlineAt'],timed['deadlineAt'])
    # Terminal state wins simultaneous saves/submits. Separate HTTP clients share cookie values read-only.
    racing=start(learner,quiz)
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures=[pool.submit(learner.call,'POST',f"/attempts/{racing['attemptId']}/submit") for _ in range(3)]
        terminal=[f.result() for f in futures]
    check('concurrent submit one result',len({v['resultId'] for v in terminal}),1)
    results.append(terminal[0])
    wait('all Results reach History',lambda:learner.call('GET','/me/history?size=100')['totalElements'],len(results))
    check('history owner isolated',second.call('GET','/me/history')['totalElements'],0)
    second.call('GET','/results/'+results[0]['resultId'],expected=403)
    check('one Result per submission DB',int(sql('assessment',"SELECT count(*) FROM result WHERE submission_id='"+racing['attemptId']+"'")),1)
    # Denominator includes a draft Lesson.
    draft=owner.call('POST','/admin/lessons',dict(moduleId=module['moduleId'],title='Final hidden denominator',content='draft',orderNo=3),201)
    check('draft included denominator',progress()['totalLessons'],3)
    # Real import, source-backed vocabulary, all three content resource kinds.
    imported=owner.upload('vocabulary-valid.xlsx',lessons[0]['lessonId'])
    word=imported['createdIds'][0]
    for wid in imported['createdIds']: owner.call('PATCH','/admin/vocabulary/'+wid,{'published':True})
    before=owner.call('GET','/admin/vocabulary?lessonId='+lessons[0]['lessonId'])['totalElements']
    owner.upload('vocabulary-invalid.xlsx',lessons[0]['lessonId'],expected=422)
    check('invalid import atomic',owner.call('GET','/admin/vocabulary?lessonId='+lessons[0]['lessonId'])['totalElements'],before)
    learner.call('PUT','/me/vocabulary/'+word);learner.call('PUT','/me/vocabulary/'+word)
    check('vocabulary duplicate save',learner.call('GET','/me/vocabulary')['totalElements'],1)
    owner.call('PATCH','/admin/vocabulary/'+word,{'meaning':'Updated final source'})
    check('saved source stays live',learner.call('GET','/me/vocabulary')['items'][0]['content']['meaning'],'Updated final source')
    for kind in ('GRAMMAR','READING','LISTENING'):
        value=dict(lessonId=lessons[0]['lessonId'],type=kind,title='Final '+kind)
        if kind=='LISTENING': value['resourceUrl']='https://example.com/final.mp3'
        else: value['text']='Final '+kind+' content'
        resource=owner.call('POST','/admin/learning-contents',value,201)
        owner.call('PATCH','/admin/learning-contents/'+resource['contentId'],{'published':True})
    lesson_view=learner.call('GET','/lessons/'+lessons[0]['lessonId'])
    check('real learning endpoint readable',isinstance(lesson_view,dict))
    # Add one imported draft only after the fixed denominator statistics assertion below.
    stats=owner.call('GET','/admin/statistics?courseId='+COURSE)
    row=stats['courses'][0]
    check('Statistics includes blocked cohort',row['currentLearnerCount'],3)
    check('Statistics draft denominator and zero learners',row['averageProgressPercent'],22.22)
    check('Statistics first completions',row['completedLessonCount'],2)
    check('Statistics all result counts',row['attemptCounts'],dict(EXERCISE=3,QUIZ=3,TEST=1))
    # Quiz scores 1/6, 6/6, 0/6 plus TIMEOUT Test 0/1 => 29.17.
    check('Statistics raw ratios all quiz test Results',row['averageQuizTestScorePercent'],29.17)
    total=stats['totalLearners']
    check('Statistics null empty Course',owner.call('GET','/admin/statistics?courseId='+OTHER)['courses'][0]['averageProgressPercent'],None)
    check('Statistics null no results',owner.call('GET','/admin/statistics?courseId='+OTHER)['courses'][0]['averageQuizTestScorePercent'],None)
    for query in ('levelId='+LEVEL,'courseId='+COURSE+'&levelId='+OTHER_LEVEL,'courseId=bad'):
        owner.call('GET','/admin/statistics?'+query,expected=400)
    owner.call('GET','/admin/statistics?courseId='+str(uuid.uuid4()),expected=404)
    learner.call('PUT','/me/learning-setup',dict(courseId=OTHER,levelId=OTHER_LEVEL))
    snapshot=owner.call('GET','/admin/statistics?courseId='+COURSE+'&levelId='+LEVEL)['courses'][0]
    check('adding a course keeps the previous cohort',snapshot['currentLearnerCount'],3)
    check('previous course progress is unchanged',snapshot['averageProgressPercent'],row['averageProgressPercent'])
    check('new course also counts the learner',owner.call('GET','/admin/statistics?courseId='+OTHER)['courses'][0]['currentLearnerCount'],1)
    check('completion snapshot survives setup change',snapshot['completedLessonCount'],2)
    check('result snapshot survives setup change',snapshot['attemptCounts'],row['attemptCounts'])
    check('global total ignores filters',owner.call('GET','/admin/statistics?courseId='+OTHER)['totalLearners'],total)
    history=learner.call('GET','/me/history?size=1')
    check('History paging total',history['totalElements'],len(results))
    check('History snapshot',history['items'][0]['courseId'],COURSE)
    owner.upload('lesson-missing-title.docx',module['moduleId'],order=4,expected=422)
    owner.upload('lesson-leading-empty.docx',module['moduleId'],order=4)
    state.update(results=results,quiz=quiz,test=test,wordId=word,draftId=draft['lessonId'],globalLearners=total)
    state_path.write_text(json.dumps(state,indent=2))
    learner.call('POST','/auth/logout',expected=204)
    check('Logout success',True)
    learner.call('GET','/me/profile',expected=401)


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--phase',choices=['core'],default='core')
    parser.add_argument('--state',type=Path,required=True);parser.add_argument('--report',type=Path,required=True)
    parser.add_argument('--resume-accounts',action='store_true')
    args=parser.parse_args()
    from test_runtime import require_docker_test
    project=require_docker_test(['user','content','assessment-live','progress-live','kafka'])
    if args.report.exists() or (args.state.exists() and not args.resume_accounts): raise SystemExit('Use new evidence paths')
    report=dict(status='RUNNING',environment='ISOLATED_DOCKER_TEST',project=project,startedAt=datetime.now(timezone.utc).isoformat(),
        checks=CHECKS,sourceSha=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip())
    try:
        state=json.loads(args.state.read_text()) if args.resume_accounts else {}
        args.state.parent.mkdir(parents=True,exist_ok=True)
        main_flow(state,args.state);report['status']='PASS'
    except Exception as error:
        report['status']='FAIL';report['failure']=str(error);raise
    finally:
        report['finishedAt']=datetime.now(timezone.utc).isoformat()
        args.report.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    print('Final LIVE core PASS:',len(CHECKS),'behavior checks')


if __name__=='__main__': main()
