const assert=require('node:assert/strict')
const S=require('../frontend/scheduler')
const sample=JSON.parse(require('fs').readFileSync(require('node:path').join(__dirname,'../frontend/workspace.js'),'utf8').split('\n')[0].slice(13,-1))
const base='http://127.0.0.1:8766/api/'
async function call(path,method,body,status,key){
 const headers={'Content-Type':'application/json'}
 if(key)headers['X-Workspace-Key']=key
 const r=await fetch(base+path,{method,body:JSON.stringify(body),headers})
 assert.equal(r.status,status)
 return r
}
async function run(){
 for(const [i,period] of S.periods.entries()){
  const plan={period,date:['2027-01-04','2027-03-08','2027-10-24','2027-03-14'][i],offset:i%2?0:330,host:i,protect:i>0,slot:i?1:45,duration:[30,45,60,90][i],applied:false,index:0,
   people:sample.people.map(({zone,start,end,days})=>({zone,start,end,days}))}
  const r=await call('schedule','POST',plan,200)
  assert.deepEqual(await r.json(),S.analyze(plan))
  const repeat=await call('schedule','POST',{...plan,index:1},200)
  assert.equal(repeat.headers.get('x-cache'),'HIT')
  await repeat.arrayBuffer()
  console.log(period,'weeks parity',r.headers.get('x-cache'),'→ HIT')
 }
 const data={active:0,dark:false,teams:[{...sample,period:4,host:-1,protect:false,index:0,applied:false}]}
 const {key}=await (await call('workspace','POST',data,201)).json()
 await call('workspace','GET',undefined,404,'x'.repeat(43))
 data.teams[0].name='Updated'
 await call('workspace?version=1','PUT',data,200,key)
 await call('workspace?version=1','PUT',data,409,key)
 assert.deepEqual(await (await call('workspace','GET',undefined,200,key)).json(),{data,version:2})
 await call('workspace?version=2','DELETE',undefined,204,key)
 await call('workspace','GET',undefined,404,key)
 console.log('Workspace isolation, update, conflict, restore and deletion passed')
}
run().catch(e=>{console.error(e.message.slice(0,350));process.exitCode=1})
