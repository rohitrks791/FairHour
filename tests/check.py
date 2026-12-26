"""Run inside the app container with docker compose exec -T app python tests/check.py."""
from urllib.request import urlopen, Request
from urllib.error import HTTPError
import json, time
from redis import Redis
cache = Redis(host='cache')
def call(path, data=None, status=200):
    req=Request('http://127.0.0.1:8000/'+path, data=json.dumps(data).encode() if data else None,
                headers={'Content-Type':'application/json'})
    try:
        with urlopen(req,timeout=5) as r:
            assert r.status==status
            return r.read()
    except HTTPError as e:
        if e.code!=status: raise
assert b'temporary.js' in call('')
assert b'temporaryLink' in call('frontend/workspace.js')
payload=dict(people=[dict(zone='Asia/Kolkata',start=540,end=1020,days=[1,2,3,4,5])],
             period=12,host=0,protect=True,date='2027-01-04',offset=330,duration=30,slot=45,applied=False,index=0)
def post(obj):
    return json.loads(call('api/plans',obj,201))['token']
token=post(payload)
assert 86390<cache.ttl('plan:'+token)<=86400
assert json.loads(call('api/plans/'+token))==payload
call('api/plans',{**payload,'name':'not allowed'},422)
call('api/plans',{**payload,'period':5},422)
call('api/plans',{**payload,'people':[dict(payload['people'][0],name='test')]},422)
cache.expire('plan:'+token,1)
time.sleep(1.1)
call('api/plans/'+token,status=404)
print('PASS: app, create/read, TTL, name rejection, validation, expiry')
