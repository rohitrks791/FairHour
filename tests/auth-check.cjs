const {randomBytes}=require('node:crypto')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:8766/api/'
let cookie='',identity=''
async function call(path,expected,body,method=body?'POST':'GET'){
 const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json','X-FairHour':'1','X-Account':identity,Cookie:cookie},body:JSON.stringify(body)})
 assert.equal(r.status,expected,path)
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return r.json()
}
async function run(){
 const user={username:'test_'+randomBytes(8).toString('hex'),password:randomBytes(4).toString('hex')}
 const data={teams:[{...JSON.parse(require('fs').readFileSync(require('node:path').join(__dirname,'../frontend/workspace.js'),'utf8').split('\n')[0].slice(13,-1)),period:4,applied:false,index:0,host:-1,protect:false}],active:0,dark:false}
 await call('auth/signup',422,{...user,password:user.password.slice(0,7)})
 await call('auth/signup',200,user)
 await call('auth/signup',409,user)
 identity=(await call('account',200)).identity
 await call('account?version=0',200,data,'PUT')
 await call('account?version=0',409,data,'PUT')
 const old=cookie
 await call('logout',200,{})
 cookie=old
 await call('account?version=1',401,data,'PUT')
 await call('auth/login',401,{...user,password:user.password+'x'})
 await call('auth/login',200,user)
 assert.deepEqual((await call('account',200)).data,data)
 await call('auth/signup',200,{...user,username:user.username+'b'})
 assert.equal((await call('account',200)).data,null)
 await call('account?version=0',401,data,'PUT')
 await call('logout',200,{})
 console.log('PASS signup, duplicate, password policy, login, logout, revoked cookie, persisted teams, user isolation, conflict')
}
run()
