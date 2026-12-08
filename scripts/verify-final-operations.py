"""Snapshot/restart/restore checks against databases owned by the selected TEST project."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import subprocess
import time
from pathlib import Path

import importlib
live = importlib.import_module("verify-final-live")
from test_runtime import require_docker_test

TABLES={'user':['app_user','learner_profile','learning_setup'],
        'content':['course','level','course_module','lesson','vocabulary','user_vocabulary','learning_content'],
        'assessment':['assessment','question','submission','result','outbox_event'],
        'progress':['processed_event','learning_history','lesson_completion','course_progress']}


def execute(owner,*args,data=None):
    result=subprocess.run(['docker','compose','exec','-T',owner+'-db',*args],cwd=live.ROOT,
                          input=data,capture_output=True,text=True)
    if result.returncode: raise AssertionError('Database operation failed: '+owner+' '+args[0])
    return result.stdout


def snapshot(owner,database):
    user='postgres' if owner in ('user','content') else owner
    values={}
    for table in TABLES[owner]:
        statement='SELECT row_to_json(t)::text FROM '+table+' t ORDER BY row_to_json(t)::text'
        output=execute(owner,'psql','-U',user,'-d',database,'-At','-v','ON_ERROR_STOP=1','-c',statement)
        values[table]={'rows':len(output.splitlines()),'sha256':hashlib.sha256(output.encode()).hexdigest()}
    return values


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--report',type=Path,required=True);args=parser.parse_args()
    require_docker_test(['user','content','assessment-live','progress-live','kafka'])
    if args.report.exists(): raise SystemExit('Use fresh report')
    report=dict(status='RUNNING',checks=live.CHECKS,startedAt=datetime.now(timezone.utc).isoformat(),snapshots={})
    try:
        # Finish scheduled event writes before taking deterministic business snapshots.
        live.wait('All outbox events SENT',lambda:int(live.sql('assessment',"SELECT count(*) FROM outbox_event WHERE status<>'SENT'")),0,120)
        time.sleep(2)
        before={owner:snapshot(owner,owner+'_db') for owner in TABLES}
        for owner in TABLES:
            user='postgres' if owner in ('user','content') else owner
            database=owner+'_final_restore_'+str(int(time.time()))
            dump=execute(owner,'pg_dump','-U',user,'-d',owner+'_db','--no-owner','--no-acl')
            execute(owner,'createdb','-U',user,database)
            execute(owner,'psql','-U',user,'-d',database,'-v','ON_ERROR_STOP=1',data=dump)
            restored=snapshot(owner,database)
            live.check('Full TEST restore '+owner,restored,before[owner])
            report['snapshots'][owner]={'source':before[owner],'restoredDatabase':database,
                                         'dumpSha256':hashlib.sha256(dump.encode()).hexdigest()}
        for service in ['user','content','api','assessment-live','progress-live','user-db','content-db','assessment-db','progress-db']:
            result=subprocess.run(['docker','compose','restart',service],cwd=live.ROOT,capture_output=True,text=True)
            if result.returncode:raise AssertionError('Restart failed '+service)
        from importlib import import_module
        faults=import_module('verify-final-faults')
        for port in [18080,18081,18082,8090,8091]:live.wait('Health after restart '+str(port),lambda:faults.health(port),True,120)
        for owner in TABLES:live.check('Persistence after restart '+owner,snapshot(owner,owner+'_db'),before[owner])
        live.admin().call('GET','/admin/statistics')
        report['status']='PASS'
    except Exception as error:
        report.update(status='FAIL',failure=str(error));raise
    finally:
        report['finishedAt']=datetime.now(timezone.utc).isoformat()
        args.report.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    print('Final backup/restore/restart PASS')


if __name__=='__main__':main()
