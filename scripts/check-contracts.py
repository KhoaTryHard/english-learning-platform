"""Verify frozen baselines and owner operation inventory without modifying sources."""
from pathlib import Path
import hashlib,json,yaml

root=Path(__file__).resolve().parents[1]
hashes=json.loads((root/'docs/contracts/baseline-sha256.json').read_text())
for name,expected in hashes.items():
    assert hashlib.sha256((root/'docs/contracts'/name).read_bytes()).hexdigest()==expected,name
public=yaml.safe_load((root/'docs/contracts/public-v0.1.yaml').read_text(encoding='utf-8'))
counts={s:0 for s in ('User Service','Learning Content Service')}
for path,methods in public['paths'].items():
    for method,operation in methods.items():
        if isinstance(operation,dict) and operation.get('x-owner-service') in counts:
            counts[operation['x-owner-service']]+=1
            assert not (method=='delete' and any(x in path for x in ('courses','modules','lessons')))
assert counts=={'User Service':11,'Learning Content Service':32},counts
routes=json.loads((root/'backend/api-gateway/src/main/resources/public-routes.json').read_text())
expected={(('/api/v1'+path),method.upper()):(operation['x-owner-service'],operation['x-roles'])
          for path,methods in public['paths'].items() for method,operation in methods.items()
          if isinstance(operation,dict) and 'x-owner-service' in operation}
assert len(expected)==63
assert (root/'contracts/http/public-v0.1.yaml').read_bytes()==(root/'docs/contracts/public-v0.1.yaml').read_bytes()
candidate=yaml.safe_load((root/'contracts/http/public-v0.3.yaml').read_text(encoding='utf-8'))
internal=yaml.safe_load((root/'docs/contracts/internal-v0.3.yaml').read_text(encoding='utf-8'))
assert candidate['info']['version']==internal['info']['version']=='0.3.0-proposed'
assert 'enrollments' in candidate['components']['schemas']['Setup']['properties']
assert 'otherCourses' in internal['components']['schemas']['LearnerCohortItem']['properties']
assert any(p['name']=='courseId' and p['in']=='query' for p in
           internal['paths']['/users/{userId}/learning-setup']['get']['parameters'])
inventory={(('/api/v1'+path),method.upper()):(operation['x-owner-service'],operation['x-roles'])
           for path,methods in candidate['paths'].items() for method,operation in methods.items()
           if isinstance(operation,dict) and 'x-owner-service' in operation}
del expected[("/api/v1/courses/{courseId}/levels", "GET")]
assert all("level" not in str(spec).lower() for spec in (candidate,internal))
assert all(inventory.get(key)==value for key,value in expected.items())
assert '200' in candidate['paths']['/admin/imports/lessons']['post']['responses']
assert {'preview','audioIds'} <= candidate['components']['schemas']['LessonImport']['properties'].keys()
expected=inventory
assert expected[('/api/v1/auth/me','GET')]==('User Service',['AUTHENTICATED'])
assert len(routes)==len(expected)==65
for module in ('backend/api-gateway', 'backend/services/user-service',
               'backend/services/learning-content-service', 'shared/platform-core'):
    resources=root/module/'src/main/resources'
    assert json.loads((resources/'public-routes.json').read_text()) == routes, module
    assert json.loads((resources/'public-schemas.json').read_text(encoding='utf8')) == candidate['components']['schemas'], module
assert {(r['path'],r['method']):(r['owner'],r['roles']) for r in routes}==expected
proposal=yaml.safe_load((root/'docs/contracts/internal-v0.1.1-proposal.yaml').read_text(encoding='utf-8'))
request=proposal['components']['schemas']['SessionCheckRequest']
assert request['required']==['token','requestMethod']
assert request['additionalProperties'] is False
baseline=yaml.safe_load((root/'docs/contracts/internal-v0.1.1.yaml').read_text(encoding='utf-8'))
assert baseline['info']['version']=='0.1.1'
def contract_shape(value):
    if isinstance(value,list):return [contract_shape(x) for x in value]
    if isinstance(value,dict):return {k:contract_shape(v) for k,v in value.items() if k!='x-contract-status'}
    return value
for section in ('servers','paths','components'):
    assert contract_shape(baseline[section])==contract_shape(proposal[section]),section
collection=json.loads((root/'docs/postman/Khoa-services.postman_collection.json').read_text(encoding='utf-8'))
requests=[item for folder in collection['item'] for item in folder['item']]
assert len(requests)==42
assert all(item['request']['url'].startswith('{{baseUrl}}/api/v1') for item in requests)
print('Frozen SHA-256 and 42 Postman requests: PASS; approved internal 0.1.1 matches reviewed proposal shape')
print('Gateway routes: 65 course-only operations have matching owner and roles')
