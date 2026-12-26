"""Live decimal boundary regressions through Gateway, Assessment, Kafka and Statistics."""
import argparse
from datetime import datetime, timezone
import importlib
import json
from pathlib import Path
import uuid

live=importlib.import_module('verify-final-live')


def run():
    owner=live.admin();learner,account=live.register()
    learner.call('PUT','/me/learning-setup',dict(courseId=live.OTHER,levelId=live.OTHER_LEVEL))
    baseline=owner.call('GET','/admin/statistics?courseId='+live.OTHER)['courses'][0]
    live.check('Precision fixture uses Course with no prior Results',baseline['attemptCounts']['QUIZ'],0)
    def scored(points,correct_count):
        assessment=owner.call('POST','/admin/assessments',dict(type='QUIZ',courseId=live.OTHER,lessonId=None,
            title='Precision '+uuid.uuid4().hex,timeLimitSeconds=120),201)
        answers=[]
        for index,point in enumerate(points):
            # Preserve authored decimal text in the request rather than converting it to Python float.
            body=('{"questionType":"TRUE_FALSE","content":"precision '+str(index)+'","points":'+point+',"correctAnswer":true}').encode()
            question=owner.call('POST','/admin/assessments/'+assessment['assessmentId']+'/questions',expected=201,
                raw=body,headers={'Content-Type':'application/json'})
            if index<correct_count:answers.append(dict(questionId=question['questionId'],questionType='TRUE_FALSE',value=True))
        owner.call('PATCH','/admin/assessments/'+assessment['assessmentId'],{'ready':True})
        attempt=live.start(learner,assessment)
        learner.call('PUT','/attempts/'+attempt['attemptId']+'/answers',{'answers':answers})
        return learner.call('POST','/attempts/'+attempt['attemptId']+'/submit')
    scored(['1','2'],1);scored(['1','2'],1);scored(['20003','39997'],1)
    row=owner.call('GET','/admin/statistics?courseId='+live.OTHER)['courses'][0]
    live.check('Exact 100.005 sum / 3 HALF_UP =>33.34',row['averageQuizTestScorePercent'],33.34)
    result=scored(['1.0049999999999998','0.00000000000000019','98.995'],2)
    live.check('Stored decimal Result stays below 1.005 tie',result['scorePercent'],1.0)
    row=owner.call('GET','/admin/statistics?courseId='+live.OTHER)['courses'][0]
    # (100.005 + 1.004999999999999990...) /4 =25.252499... =>25.25
    live.check('Mixed exact fractions averaged once',row['averageQuizTestScorePercent'],25.25)
    live.wait('Decimal Results arrive over real Kafka',lambda:learner.call('GET','/me/history')['totalElements'],4)
    return {'userId':account['userId'],'courseId':live.OTHER,'finalStatistics':row}


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--report',type=Path,required=True);args=parser.parse_args()
    from test_runtime import require_docker_test
    require_docker_test(['user','content','assessment-live','progress-live','kafka'])
    if args.report.exists():raise SystemExit('Use fresh report')
    report=dict(status='RUNNING',checks=live.CHECKS,startedAt=datetime.now(timezone.utc).isoformat())
    try:report['fixtures']=run();report['status']='PASS'
    except Exception as error:report.update(status='FAIL',failure=str(error));raise
    finally:
        report['finishedAt']=datetime.now(timezone.utc).isoformat()
        args.report.write_text(json.dumps(report,indent=2)+'\n')
    print('LIVE decimal boundary regressions PASS')


if __name__=='__main__':main()
