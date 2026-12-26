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
from test_runtime import require_docker_test, test_port

OWNERS=('user','content','assessment','progress')
APPS=('api','user','content','assessment-live','progress-live')


def execute(owner,*args,data=None):
    result=subprocess.run(['docker','compose','exec','-T',owner+'-db',*args],cwd=live.ROOT,
                          input=data,capture_output=True,text=True)
    if result.returncode: raise AssertionError('Database operation failed: '+owner+' '+args[0])
    return result.stdout


def snapshot(owner,database):
    user='postgres' if owner in ('user','content') else owner
    values={}
    tables=execute(owner,'psql','-U',user,'-d',database,'-At','-v','ON_ERROR_STOP=1','-c',
        "SELECT quote_ident(table_name) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name").splitlines()
    if not tables:raise AssertionError('Empty table inventory: '+owner)
    for table in tables:
        statement='SELECT row_to_json(t)::text FROM '+table+' t ORDER BY row_to_json(t)::text'
        output=execute(owner,'psql','-U',user,'-d',database,'-At','-v','ON_ERROR_STOP=1','-c',statement)
        values[table]={'rows':len(output.splitlines()),'sha256':hashlib.sha256(output.encode()).hexdigest()}
    constraints=execute(owner,'psql','-U',user,'-d',database,'-At','-v','ON_ERROR_STOP=1','-c',
        "SELECT row_to_json(t) FROM (SELECT quote_ident(c.relname) AS table_name,p.conname,p.contype,p.convalidated,p.condeferrable,p.condeferred,pg_get_constraintdef(p.oid) AS definition,pg_get_expr(p.conbin,p.conrelid) AS expression FROM pg_constraint p JOIN pg_class c ON c.oid=p.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' ORDER BY c.relname,p.conname) t")
    canonical=[]
    for line in constraints.splitlines():
        constraint=json.loads(line)
        expression=constraint.pop('expression')
        if constraint['contype']=='c':
            # pg_dump can rewrite equivalent array casts. PostgreSQL's planner folds both
            # representations identically; compare its expression, never strip constraints.
            plan=execute(owner,'psql','-U',user,'-d',database,'-At','-v','ON_ERROR_STOP=1','-c',
                'EXPLAIN (VERBOSE, FORMAT JSON, COSTS FALSE) SELECT ('+expression+') FROM '+constraint['table_name'])
            constraint['definition']=json.loads(plan)[0]['Plan']['Output']
        canonical.append(constraint)
    values['_constraints']={'sha256':hashlib.sha256(json.dumps(canonical,sort_keys=True).encode()).hexdigest()}
    return values


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--report',type=Path,required=True);args=parser.parse_args()
    require_docker_test(['user','content','assessment-live','progress-live','kafka',*(owner+'-db' for owner in OWNERS)])
    if args.report.exists(): raise SystemExit('Use fresh report')
    report=dict(status='RUNNING',checks=live.CHECKS,startedAt=datetime.now(timezone.utc).isoformat(),snapshots={})
    faults=importlib.import_module('verify-final-faults')
    try:
        # Freeze HTTP writers/scheduler, drain the committed broker stream, then freeze consumer.
        live.wait('All outbox events SENT',lambda:int(live.sql('assessment',"SELECT count(*) FROM outbox_event WHERE status<>'SENT'")),0,120)
        faults.docker('stop','api','user','content','assessment-live')
        live.check('No pending event after publisher stopped',live.sql('assessment',"SELECT count(*) FROM outbox_event WHERE status<>'SENT'"),'0')
        live.wait('Consumer drained before snapshot',lambda:faults.group_offset(),faults.offset(),120)
        faults.docker('stop','progress-live')
        before={owner:snapshot(owner,owner+'_db') for owner in OWNERS}
        live.check('Exercise mapping included in complete inventory','exercise_lesson' in before['assessment'])
        for owner in OWNERS:
            user='postgres' if owner in ('user','content') else owner
            database=owner+'_final_restore_'+str(int(time.time()))
            dump=execute(owner,'pg_dump','-U',user,'-d',owner+'_db','--no-owner','--no-acl')
            execute(owner,'createdb','-U',user,database)
            execute(owner,'psql','-U',user,'-d',database,'-v','ON_ERROR_STOP=1',data=dump)
            restored=snapshot(owner,database)
            live.check('Full TEST restore '+owner,restored,before[owner])
            report['snapshots'][owner]={'source':before[owner],'restoredDatabase':database,
                                         'dumpSha256':hashlib.sha256(dump.encode()).hexdigest()}
        for owner in OWNERS:
            faults.docker('restart',owner+'-db')
            user='postgres' if owner in ('user','content') else owner
            live.wait('Database ready after restart '+owner,
                lambda:subprocess.run(['docker','compose','exec','-T',owner+'-db','pg_isready','-U',user,'-d',owner+'_db'],cwd=live.ROOT,capture_output=True).returncode,0,120)
            live.check('All tables persist after DB restart '+owner,snapshot(owner,owner+'_db'),before[owner])
        faults.docker('start',*APPS)
        for port in [18080,18081,18082,8090,8091]:live.wait('Health after restart '+str(test_port(port)),lambda:faults.health(port),True,120)
        live.admin().call('GET','/admin/statistics')
        live.check('Statistics readable after application restart',True)
        report['status']='PASS'
    except Exception as error:
        report.update(status='FAIL',failure=str(error));raise
    finally:
        faults.docker('start',*APPS)
        report['finishedAt']=datetime.now(timezone.utc).isoformat()
        args.report.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    print('Final backup/restore/restart PASS')


if __name__=='__main__':main()
