"""Real broker/process fault acceptance. Requires the TEST-only probe overlay."""
import argparse
import copy
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import time
import uuid

import importlib
live = importlib.import_module("verify-final-live")
from test_runtime import require_docker_test, test_port

ROOT=live.ROOT
PROBES=ROOT/'.tools/final-faults'


def docker(*arguments, data=None):
    result=subprocess.run(['docker','compose',*arguments],cwd=ROOT,input=data,capture_output=True,text=True)
    if result.returncode:
        raise AssertionError('Docker TEST operation failed: '+' '.join(arguments[:3]))
    return result.stdout.strip()


def health(port):
    try:
        import urllib.request
        with urllib.request.urlopen('http://127.0.0.1:'+str(test_port(port))+'/actuator/health',timeout=3) as response:
            return json.load(response)['status']=='UP'
    except Exception: return False


def restart(service,port):
    docker('start',service)
    live.wait(service+' recovers',lambda:health(port),True,120)


def arm(point):
    PROBES.mkdir(parents=True,exist_ok=True)
    (PROBES/(point+'.hit')).unlink(missing_ok=True)
    (PROBES/(point+'.arm')).write_text('isolated TEST')


def disarm(point):
    (PROBES/(point+'.arm')).unlink(missing_ok=True)


def hit(point):
    live.wait('Reached '+point,lambda:(PROBES/(point+'.hit')).exists(),True,40)


def count_history(user):
    return int(live.sql('progress',"SELECT count(*) FROM learning_history WHERE user_id='"+user+"'"))


def source_event(attempt):
    return json.loads(source_payload(attempt))


def source_payload(attempt):
    return live.sql('assessment',"SELECT payload FROM outbox_event WHERE submission_id='"+str(uuid.UUID(attempt))+"'")


def business_rows(user):
    user=str(uuid.UUID(user))
    return {table:live.sql('progress',"SELECT row_to_json(t)::text FROM "+table+" t WHERE user_id='"+user+"' ORDER BY row_to_json(t)::text")
            for table in ['learning_history','lesson_completion','course_progress']}


def duplicate_accepted(event,key,raw=None):
    before=business_rows(key)
    prior_dlt=dead_letters(raw=True)
    prior_offset=offset()
    send(event,key,raw=raw)
    live.check('Duplicate actually published one acknowledged source record',offset(),prior_offset+1)
    live.wait('Duplicate consumed successfully',lambda:group_offset(),prior_offset+1,120)
    live.check('Duplicate preserves complete business rows',business_rows(key),before)
    live.check('Duplicate adds no dead letter',dead_letters(raw=True),prior_dlt)


def failed_dlt_publication(position):
    marker=PROBES/'dlt-send-failed.hit'
    marker.unlink(missing_ok=True)
    docker('stop','kafka');disarm('before-dlt')
    expected='assessment.completed.v1:0:'+str(position)
    live.wait('Observed failed DLT send for exact source record',
        lambda:marker.read_text() if marker.exists() else '',expected,60)


def send(event,key,raw=None):
    docker('exec','-T','kafka','/opt/kafka/bin/kafka-console-producer.sh','--bootstrap-server','kafka:29092',
           '--topic','assessment.completed.v1','--sync','--property','parse.key=true','--property','key.separator=\t',
           data=key+'\t'+(raw if raw is not None else json.dumps(event,separators=(',',':')))+'\n')


def offset():
    value=docker('exec','-T','kafka','/opt/kafka/bin/kafka-get-offsets.sh','--bootstrap-server','kafka:29092',
                 '--topic','assessment.completed.v1')
    return partition_end(value,'assessment.completed.v1')


def partition_end(output,topic):
    rows=[line.split(':') for line in output.splitlines() if line.startswith(topic+':')]
    if len(rows)!=1 or rows[0][:2]!=[topic,'0'] or len(rows[0])!=3 or not rows[0][2].isdigit():
        raise AssertionError('Missing or invalid exact TEST partition offset: '+topic)
    return int(rows[0][2])


def group_offset():
    value=docker('exec','-T','kafka','/opt/kafka/bin/kafka-consumer-groups.sh','--bootstrap-server','kafka:29092',
                 '--group','progress-assessment-v1','--describe')
    rows=[line.split() for line in value.splitlines() if 'assessment.completed.v1 ' in line]
    if len(rows)!=1 or rows[0][2]!='0' or not rows[0][3].isdigit():
        raise AssertionError('Missing or invalid TEST consumer partition offset')
    return int(rows[0][3])


def dead_letters(raw=False):
    end=docker('exec','-T','kafka','/opt/kafka/bin/kafka-get-offsets.sh',
        '--bootstrap-server','kafka:29092','--topic','assessment.completed.v1.DLT')
    total=partition_end(end,'assessment.completed.v1.DLT')
    if total==0:return []
    result=subprocess.run(['docker','compose','exec','-T','kafka',
        '/opt/kafka/bin/kafka-console-consumer.sh','--bootstrap-server','kafka:29092',
        '--topic','assessment.completed.v1.DLT','--partition','0','--from-beginning',
        '--max-messages',str(total),'--timeout-ms','10000',
        '--property','print.key=true','--property','key.separator=FINALKEYSEP'],cwd=ROOT,capture_output=True,text=True)
    if result.returncode:raise AssertionError('DLT consumer failed before complete evidence')
    rows=[]
    for line in result.stdout.splitlines():
        if 'FINALKEYSEP' not in line:raise AssertionError('Malformed DLT output')
        key,payload=line.split('FINALKEYSEP',1)
        try:rows.append((key,json.loads(payload),payload) if raw else (key,json.loads(payload)))
        except ValueError:raise AssertionError('Malformed JSON in captured DLT interval') from None
    if len(rows)!=total:raise AssertionError('Incomplete DLT interval')
    return rows


def run(state):
    owner=live.admin();learner,account=live.register();user=account['userId']
    learner.call('PUT','/me/learning-setup',dict(courseId=live.COURSE,levelId=live.LEVEL))
    quiz=state['quiz']
    # Broker outage preserves a committed Result and its pending event.
    try:
        docker('stop','kafka')
        attempt=live.start(learner,quiz);result=live.submit(learner,attempt)
        live.check('Result survives broker outage',learner.call('GET','/results/'+result['resultId'])['resultId'],result['resultId'])
        live.check('Outbox pending while broker down',live.sql('assessment',"SELECT status FROM outbox_event WHERE submission_id='"+attempt['attemptId']+"'"),'PENDING')
        live.check('No fabricated History while broker down',count_history(user),0)
    finally:
        docker('start','kafka');live.wait('Broker recovery',lambda:docker('exec','-T','kafka','/opt/kafka/bin/kafka-broker-api-versions.sh','--bootstrap-server','localhost:29092')!='',True,120)
    live.wait('Broker recovery delivers pending Result',lambda:count_history(user),1,120)
    # Kill publisher after ACK and before marking SENT. Its lease must expire and replay.
    before_offset=offset();arm('after-publish')
    try:
        attempt=live.start(learner,quiz);live.submit(learner,attempt);hit('after-publish')
        live.wait('Published event reached Progress',lambda:count_history(user),2)
        event=source_event(attempt['attemptId'])
        live.check('Publish ACK before mark leaves PENDING',live.sql('assessment',"SELECT status FROM outbox_event WHERE submission_id='"+attempt['attemptId']+"'"),'PENDING')
        docker('kill','-s','SIGKILL','assessment-live')
    finally:
        disarm('after-publish');restart('assessment-live',8090)
    live.wait('Expired publisher claim replayed',lambda:live.sql('assessment',"SELECT status FROM outbox_event WHERE submission_id='"+attempt['attemptId']+"'"),'SENT',120)
    live.check('Crash replay stable event bytes',source_event(attempt['attemptId']),event)
    live.check('Crash replay produced another broker record',offset()>=before_offset+2)
    live.check('Crash replay deduplicated History',count_history(user),2)
    # Kill consumer before its transaction commits.
    arm('before-progress-commit')
    try:
        attempt=live.start(learner,quiz);live.submit(learner,attempt);hit('before-progress-commit')
        live.check('Uncommitted History invisible',count_history(user),2)
        docker('kill','-s','SIGKILL','progress-live')
    finally:
        disarm('before-progress-commit');restart('progress-live',8091)
    live.wait('Consumer rollback redelivered',lambda:count_history(user),3,120)
    # Kill after DB commit but before Kafka ACK: record must redeliver without duplication.
    prior=group_offset();arm('after-progress-commit')
    try:
        attempt=live.start(learner,quiz);live.submit(learner,attempt);hit('after-progress-commit')
        live.check('History durable before ACK',count_history(user),4)
        live.check('Offset not advanced before ACK',group_offset(),prior)
        docker('kill','-s','SIGKILL','progress-live')
    finally:
        disarm('after-progress-commit');restart('progress-live',8091)
    live.wait('Consumer replay ACK catches up',lambda:group_offset(),offset(),120)
    live.check('After commit redelivery deduplicated',count_history(user),4)
    valid=source_event(attempt['attemptId'])
    duplicate_accepted(valid,user)
    live.check('Exact duplicate History no-op',count_history(user),4)
    # A conflicting event must land in DLT; original business data remains intact.
    conflicting=copy.deepcopy(valid);conflicting['payload']['earnedPoints']=1
    before_conflict=business_rows(user)
    send(conflicting,user)
    live.wait('Conflict recovered to DLT',lambda:group_offset(),offset(),120)
    live.check('Conflict does not overwrite History',count_history(user),4)
    live.check('Conflict preserves complete business rows',business_rows(user),before_conflict)
    live.check('DLT retains exact conflicting event/key',any(key==user and value==conflicting
               for key,value in dead_letters()))
    # Invalid event, broker failure during DLT publication: offset may only commit after recovery.
    arm('before-dlt');prior=group_offset();invalid_position=offset()
    invalid_event={'eventId':str(uuid.uuid4()),'invalid':'schema'}
    try:
        send(invalid_event,user);hit('before-dlt')
        live.check('Invalid offset uncommitted before DLT',group_offset(),prior)
        failed_dlt_publication(invalid_position)
        # A new marker can only be hit on the retry after the failed DLT send.
        arm('before-dlt')
        docker('start','kafka')
        live.wait('DLT retry parked after broker returns',lambda:(PROBES/'before-dlt.hit').exists(),True,120)
        live.check('Failed DLT publication did not advance offset',group_offset(),prior)
        live.check('Failed DLT record not fabricated',any(value==invalid_event
            for key,value in dead_letters()),False)
    finally:
        disarm('before-dlt');docker('start','kafka')
    live.wait('DLT broker recovers and original offset advances',lambda:group_offset(),offset(),120)
    live.check('Retried DLT record preserves event/key',any(key==user and value==invalid_event
        for key,value in dead_letters()))
    live.check('Invalid event leaves business rows unchanged',count_history(user),4)
    # Replaying valid original preserves eventId/key/payload and remains a no-op.
    duplicate_accepted(valid,user)
    live.check('Manual replay no duplicate History',count_history(user),4)
    dlt=docker('exec','-T','kafka','/opt/kafka/bin/kafka-get-offsets.sh','--bootstrap-server','kafka:29092',
               '--topic','assessment.completed.v1.DLT')
    live.check('Conflict and malformed records stored in DLT',
               sum(int(line.rsplit(':',1)[1]) for line in dlt.splitlines() if '.DLT:' in line)>=2)
    # A valid event exhausted DB retries into DLT can be replayed unchanged after DB recovery.
    try:
        docker('stop','progress-db')
        delayed=live.start(learner,quiz);live.submit(learner,delayed)
        delayed_event=source_event(delayed['attemptId'])
        learner.call('GET','/me/history',expected=503)
        live.wait('DB-failed valid event recovered to DLT',lambda:group_offset(),offset(),120)
    finally:
        docker('start','progress-db')
    live.wait('Progress DB restored without partial History',lambda:count_history(user),4,120)
    candidates=[(key,value) for key,value in dead_letters()
                if value.get('eventId')==delayed_event['eventId']]
    live.check('Valid DLT event preserves owner fields/key',candidates,[(user,delayed_event)])
    raw_candidates=[(key,value,raw) for key,value,raw in dead_letters(raw=True)
                    if value.get('eventId')==delayed_event['eventId']]
    replay_key,replay_event,replay_raw=raw_candidates[0]
    live.check('DLT preserves original owner payload bytes',replay_raw,source_payload(delayed['attemptId']))
    send(replay_event,replay_key,raw=replay_raw)
    live.wait('Actual DLT replay applied after DB recovery',lambda:count_history(user),5,120)
    duplicate_accepted(replay_event,replay_key,raw=replay_raw)
    live.check('Repeated DLT replay no duplicate',count_history(user),5)
    # Deliver authentic owner events out of order before allowing the pending outbox to recover.
    try:
        docker('stop','kafka')
        early=live.start(learner,state['exercises'][0]);live.submit(learner,early)
        late=live.start(learner,state['exercises'][0]);live.submit(learner,late)
        earlier_event=source_event(early['attemptId']);later_event=source_event(late['attemptId'])
        docker('stop','assessment-live');docker('start','kafka')
        live.wait('Broker ready for out-of-order delivery',lambda:docker('exec','-T','kafka',
            '/opt/kafka/bin/kafka-broker-api-versions.sh','--bootstrap-server','localhost:29092')!='',True,120)
        send(later_event,user);send(earlier_event,user)
        live.wait('Out-of-order authentic events recorded',lambda:count_history(user),7,120)
        live.check('Earliest completion snapshot wins out-of-order delivery',
            live.sql('progress',"SELECT first_submission_id FROM lesson_completion WHERE user_id='"+user+"'"),early['attemptId'])
    finally:
        docker('start','kafka');restart('assessment-live',8090)
    live.wait('Pending originals recover without extra History',lambda:live.sql('assessment',
        "SELECT count(*) FROM outbox_event WHERE status='PENDING'"),'0',120)
    live.check('Out-of-order replay unique completion',live.sql('progress',
        "SELECT count(*) FROM lesson_completion WHERE user_id='"+user+"'"),'1')
    source_outages(owner)
    return dict(userId=user,historyCount=count_history(user),topicEndOffset=offset(),consumerOffset=group_offset())


def source_outages(owner):
    """Exercise the Statistics sources independently of the broker crash probes."""
    for service,port in [('content',18082),('assessment-live',8090),('user',18081)]:
        try:
            docker('stop',service);owner.call('GET','/admin/statistics?courseId='+live.COURSE,expected=503)
            live.check('Statistics source outage '+service,True)
        finally: restart(service,port)
        owner.call('GET','/admin/statistics?courseId='+live.COURSE)
        live.check('Statistics source recovery '+service,True)
    for db in ['assessment','progress']:
        try:
            docker('stop',db+'-db');owner.call('GET','/admin/statistics?courseId='+live.COURSE,expected=503)
            live.check('Statistics DB outage '+db,True)
        finally:
            docker('start',db+'-db');time.sleep(4)
        live.wait('Statistics DB recovery '+db,lambda:read_statistics(owner),True,120)


def read_statistics(owner):
    try: return isinstance(owner.call('GET','/admin/statistics?courseId='+live.COURSE),dict)
    except Exception: return False


def dlt_retry_backcheck():
    """Observe offset after a failed recovery attempt while the retry is held."""
    live.wait('Consumer initially caught up',lambda:group_offset(),offset(),120)
    prior=group_offset();position=offset();key=str(uuid.uuid4())
    event={'eventId':str(uuid.uuid4()),'invalid':'dlt-retry-backcheck'}
    arm('before-dlt')
    try:
        send(event,key);hit('before-dlt')
        failed_dlt_publication(position)
        arm('before-dlt');docker('start','kafka')
        live.wait('Retry reached after failed DLT publication',lambda:(PROBES/'before-dlt.hit').exists(),True,120)
        live.check('Offset retained AFTER DLT publish failure',group_offset(),prior)
        live.check('Failed record not prematurely in DLT',any(value==event for _,value in dead_letters()),False)
    finally:
        disarm('before-dlt');docker('start','kafka')
    live.wait('Recovered DLT advances original offset',lambda:group_offset(),offset(),120)
    live.check('Recovered DLT contains original key/event',any(k==key and value==event for k,value in dead_letters()))
    # Reuse an authentic owner event already dead-lettered by the DB outage case.
    for replay_key,value,raw in reversed(dead_letters(raw=True)):
        if value.get('eventType')!='AssessmentCompleted':continue
        event_id=uuid.UUID(value['eventId'])
        original=live.sql('assessment',"SELECT payload FROM outbox_event WHERE event_id='"+str(event_id)+"'")
        if not original or json.loads(original)!=value:continue
        live.check('Captured DLT equals exact owner payload bytes',raw,original)
        before_history=count_history(replay_key);position=offset()
        duplicate_accepted(value,replay_key,raw=raw)
        output=docker('exec','-T','kafka','/opt/kafka/bin/kafka-console-consumer.sh',
            '--bootstrap-server','kafka:29092','--topic','assessment.completed.v1','--partition','0',
            '--offset',str(position),'--max-messages','1','--timeout-ms','10000',
            '--property','print.key=true','--property','key.separator=FINALKEYSEP')
        live.check('Raw replay preserves exact key and payload bytes',output,replay_key+'FINALKEYSEP'+raw)
        live.check('Raw replay stays idempotent',count_history(replay_key),before_history)
        return
    raise AssertionError('No authentic owner DLT fixture found for raw replay')


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--state',type=Path);parser.add_argument('--report',type=Path,required=True)
    parser.add_argument('--phase',choices=['full','dlt-retry','sources'],default='full')
    args=parser.parse_args();require_docker_test(['user','content','assessment-live','progress-live','kafka'])
    if args.report.exists(): raise SystemExit('Use fresh report')
    report=dict(status='RUNNING',startedAt=datetime.now(timezone.utc).isoformat(),kind='REAL_KAFKA_POSTGRES_PROCESS_FAULTS',checks=live.CHECKS)
    try:
        if args.phase=='sources':
            report['kind']='STATISTICS_SOURCE_OUTAGES'
            require_docker_test(['assessment-db','progress-db'])
            source_outages(live.admin())
        elif args.phase=='full':report['observed']=run(json.loads(args.state.read_text()))
        else:dlt_retry_backcheck()
        report['status']='PASS'
    except Exception as error:
        report.update(status='FAIL',failure=str(error));raise
    finally:
        if args.phase != 'sources':
            for point in ['after-publish','before-progress-commit','after-progress-commit','before-dlt']:disarm(point)
        report['finishedAt']=datetime.now(timezone.utc).isoformat()
        args.report.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    print('Final fault/recovery PASS:',len(live.CHECKS),'checks')


if __name__=='__main__':main()
