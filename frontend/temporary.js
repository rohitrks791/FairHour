// This adapter is loaded only by FastAPI. Static Pages never contacts Redis.
async function temporaryLink(payload,button){
 const field=document.getElementById('url')
 button.disabled=true
 button.textContent='Creating…'
 try{
  const {name,people,...settings}=payload
  const res=await fetch('/api/plans',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({...settings,people:people.map(({name,...member})=>member)})})
  if(!res.ok)throw Error()
  const {token}=await res.json()
  field.value=location.origin+'/#s='+token
  button.textContent='24-hour link ready'
  field.select()
 }catch{
  button.disabled=false
  button.textContent='Retry short link'
  document.getElementById('linkStatus').textContent='Server unavailable. The original long link still works.'
 }
}
async function bootPlanner(){
 const hash=location.hash
 let invalid=false
 if(hash.startsWith('#s=')){
  try{
   if(!/^#s=[\w-]{24}$/.test(hash))throw Error()
   const res=await fetch('/api/plans/'+hash.slice(3),{cache:'no-store'})
   if(!res.ok)throw Error()
   const plan=await res.json()
   plan.name='Shared team'
   plan.people.forEach((m,i)=>m.name='Member '+(i+1))
   history.replaceState(null,'','#plan='+encodeURIComponent(JSON.stringify(plan)))
  }catch{invalid=true}
 }
 if(invalid){
  document.body.replaceChildren()
  const main=document.createElement('main')
  main.innerHTML='<h1>Plan unavailable</h1><p>The link may have expired or the server may be offline. Ask the organizer for a new link.</p><a href="/">Open your workspace</a>'
  document.body.append(main)
  return
 }
 if(!hash.startsWith('#plan=')&&!hash.startsWith('#s=')){
  try{window.fhUser=await apiAccount('account')}
  catch{window.fhUser={offline:true}}
 }
 const script=document.createElement('script')
 script.src='/frontend/workspace.js'
 script.onload=()=>history.replaceState(null,'',location.pathname+hash)
 document.body.append(script)
}
bootPlanner()

async function serverSchedule(team){
 const {period,host,protect,date,offset,duration,slot,applied,index}=team
 const people=team.people.map(({zone,start,end,days})=>({zone,start,end,days}))
 const response=await fetch('/api/schedule',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({period,host,protect,date,offset,duration,slot,applied,index,people}),
  signal:AbortSignal.timeout(10000)})
 if(!response.ok)throw Error()
 const result=await response.json()
 result.best=result.choices[0]
 result.steady=result.choices.find(x=>x.slots[0]===x.slots[1])
 return result
}

function cloudTeams(){
 let credentials=JSON.parse(sessionStorage.getItem('fhCloud')||'null')
 const button=document.createElement('button')
 button.textContent='Guest backup'
 button.id='guestBackup'
 $('storage').before(button)
 button.onclick=()=>{
  modal.innerHTML='<h2>Guest backup</h2><p>This backup is separate from your account. It includes all guest teams, names, hours and plans. Changes stay local until you save again. Anyone with your private key can read, change or delete the backup.</p>'+
   '<label>Private key<input id="cloudKey" type="password" autocomplete="off" placeholder="Paste a key to restore"></label><p id="cloudStatus" role="status"></p><div class="flex"><button id="cloudSave" class="primary"></button><button id="cloudRestore">Restore</button><button id="cloudReveal">Show key</button><button id="cloudDelete">Delete backup</button><button data-do="close">Close</button></div>'
  const input=$('cloudKey'),status=$('cloudStatus')
  function update(){
   input.value=credentials?.key||''
   $('cloudSave').textContent=credentials?'Update backup':'Save to cloud'
   $('cloudDelete').hidden=!credentials
  }
  update()
  $('cloudReveal').onclick=()=>{
   input.type=input.type==='password'?'text':'password'
   $('cloudReveal').textContent=input.type==='text'?'Hide key':'Show key'
   input.select()
  }
  async function run(method){
   const key=input.value.trim()
   if(method==='GET'){
    if(!/^[\w-]{43}$/.test(key)){status.textContent='Enter your private key.';return}
    if(!confirm('Replace all local teams with this backup?'))return
   }else if(key!==(credentials?.key||'')){status.textContent='Restore that key before saving.';return}
   if(method==='DELETE'&&!confirm('Permanently delete this cloud backup? Local teams will stay here.'))return
   const headers={'Content-Type':'application/json'}
   if(key)headers['X-Workspace-Key']=key
   const body=['POST','PUT'].includes(method)?JSON.stringify({...db,teams:db.teams.map(t=>({...t,period:S.period(t.period),host:t.host??-1,protect:!!t.protect}))}):undefined
   const buttons=modal.querySelectorAll('button')
   buttons.forEach(b=>b.disabled=true)
   modal.oncancel=e=>e.preventDefault()
   status.textContent='Working…'
   try{
    const res=await fetch('/api/workspace'+(['PUT','DELETE'].includes(method)?'?version='+credentials.version:''),{method,headers,body,signal:AbortSignal.timeout(20000)})
    if(!res.ok){
     status.textContent=({409:'A newer backup exists. Restore it before updating.',404:'No backup found for this key.',422:'Check your teams. Maximum 30 teams and 20 members each.'})[res.status]||'Cloud unavailable. Try again.'
     return
    }
    if(method==='DELETE'){
     credentials=null
     status.textContent='Backup deleted.'
    }else{
     const result=await res.json()
     if(method==='GET'){
      if(!result.data.teams.every(valid))throw Error()
      db=result.data
      which=week=month=whichPerson=0
      document.body.classList.toggle('dark',db.dark)
      save();render()
     }
     credentials={key:result.key||key,version:result.version}
     status.textContent=method==='GET'?'Teams restored.':'Saved. Show and copy your key to a password manager before closing this tab. Lost keys cannot be recovered.'
    }
    update()
    sessionStorage.setItem('fhCloud',JSON.stringify(credentials))
   }catch{status.textContent='Could not confirm backup status. Check your connection.'}
   finally{buttons.forEach(b=>b.disabled=false);modal.oncancel=null}
  }
  $('cloudSave').onclick=()=>run(credentials?'PUT':'POST')
  $('cloudRestore').onclick=()=>run('GET')
  $('cloudDelete').onclick=()=>run('DELETE')
  modal.showModal()
 }
}

async function apiAccount(path,method='GET',body){
 const res=await fetch('/api/'+path,{method,cache:'no-store',signal:AbortSignal.timeout(20000),
  headers:{'Content-Type':'application/json','X-FairHour':'1','X-Account':window.fhUser?.identity||''},
  body:body?JSON.stringify(body):undefined})
 const data=await res.json()
 if(!res.ok)throw Object.assign(Error(typeof data.detail==='string'?data.detail:'Check your details and try again.'),{status:res.status})
 return data
}
let savedCopy,saveTimer,saving=false,paused=false,leaving=false,retries=0
function statusText(text,state){
 const el=$('storage')
 el.dataset.state=state
 el.textContent=text
}
function dirty(){return saving||savedCopy!==JSON.stringify(db)}
function accountStatus(){
 if(saving||paused||leaving)return
 clearTimeout(saveTimer)
 if(!dirty()){statusText('All changes saved','saved');return}
 statusText('Saving…','pending')
 saveTimer=setTimeout(flushAccount,450)
}
async function flushAccount(){
 clearTimeout(saveTimer)
 if(saving||paused||leaving||!dirty())return
 const u=window.fhUser,snapshot=JSON.stringify(db)
 const body=JSON.parse(snapshot)
 body.teams.forEach(t=>{t.period=S.period(t.period);t.host??=-1;t.protect=!!t.protect})
 saving=true
 statusText('Saving…','pending')
 try{
  const result=await apiAccount('account?version='+u.version,'PUT',body)
  u.version=result.version
  savedCopy=snapshot
  retries=0
 }catch(e){
  // A timeout can occur after the server has committed the write.
  if(e.status===409){
   const latest=await apiAccount('account').catch(()=>null)
   if(latest?.identity===u.identity&&canonical(latest.data)===canonical(body)){
    u.version=latest.version
    savedCopy=snapshot
    retries=0
   }else{
    paused=true
    statusText('Not saved · newer version in another tab. Reload to review.','error')
   }
  }else if(e.status===401||e.status===403){
   paused=true
   statusText('Not saved · sign in again','error')
  }else if(e.status===422){
   statusText('Not saved · check team limits','error')
   return
  }else{
   statusText('Not saved · retrying…','error')
   saveTimer=setTimeout(flushAccount,Math.min(30000,1500*2**Math.min(5,retries++)))
   return
  }
 }finally{saving=false}
 accountStatus()
}
function canonical(value){
 return JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==null).map(k=>[k,v[k]])):v)
}
function accountsUI(){
 const u=window.fhUser||{}
 const actions=document.querySelector('.actions')
 const button=document.createElement('button')
 button.id='accountMenu'
 actions.append(button)
 if(!u.label){
  cloudTeams()
  button.textContent=u.offline?'Retry login':'Sign in'
  button.className='primary'
  button.onclick=()=>u.offline?location.reload():loginForm(false)
  return
 }
 savedCopy=u.data?JSON.stringify(db):null
 $('storage').setAttribute('role','status')
 window.addEventListener('online',flushAccount)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flushAccount()})
 button.textContent='My account'
 button.onclick=()=>{
  modal.innerHTML='<h2>My account</h2><p>Signed in as <b>'+esc(u.label)+'</b></p><p>Team changes save automatically. Wait for “All changes saved” before leaving. Guest backups are separate.</p><div class="flex"><button data-do="close">Close</button><button id="signOut">Sign out</button></div>'
  $('signOut').onclick=async()=>{
   if(saving){toast('Finishing your save. Please try again shortly.');return}
   if(dirty()&&!confirm('Discard unsaved changes and sign out?'))return
   leaving=true
   clearTimeout(saveTimer)
   try{
    await apiAccount('logout','POST')
    savedCopy=JSON.stringify(db)
    location.reload()
   }catch(e){leaving=false;accountStatus();toast(e.message)}
  }
  modal.showModal()
 }
 window.addEventListener('beforeunload',e=>{
  if(!leaving&&dirty()){e.preventDefault();e.returnValue=''}
 })
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}
function loginForm(create){
 const u=window.fhUser
 const title=create?'Create account':'Sign in'
 modal.innerHTML='<form id="authForm"><h2>'+title+'</h2><p>Access your saved teams on any device. Guest teams stay separate.</p><label>Username<input id="userName" autocomplete="username" pattern="[A-Za-z0-9_]{3,32}" title="3–32 letters, digits or underscores" maxlength="32" required></label><label>Password<input type="password" id="pass" autocomplete="'+(create?'new':'current')+'-password" minlength="15" maxlength="128" required></label>'+
 (create?'<small>Use 15–128 characters. Store your password safely. Password recovery is not available yet.</small>':'')+
 '<p id="authError" role="alert"></p><div class="flex"><button class="primary" id="authSubmit">'+title+'</button><button type="button" id="swapAuth">'+(create?'Sign in':'Create account')+'</button></div></form><div id="googleLogin"></div><p><button data-do="close">Continue as guest</button></p>'
 if(!modal.open)modal.showModal()
 $('swapAuth').onclick=()=>loginForm(!create)
 async function submit(path,body){
  $('authSubmit').disabled=true
  try{
   await apiAccount(path,'POST',body)
   sessionStorage.removeItem('fhCloud')
   location.reload()
  }catch(e){$('authError').textContent=e.message;$('authSubmit').disabled=false}
 }
 $('authForm').onsubmit=e=>{
  e.preventDefault()
  submit(create?'auth/signup':'auth/login',{username:$('userName').value,password:$('pass').value})
 }
 if(u.google){
  const mount=()=>{
   if(!$('googleLogin'))return
   google.accounts.id.initialize({client_id:u.google,callback:r=>submit('google',{credential:r.credential})})
   google.accounts.id.renderButton($('googleLogin'),{theme:'outline',size:'large'})
  }
  if(window.google?.accounts)mount()
  else{
   const script=document.createElement('script')
   script.src='https://accounts.google.com/gsi/client'
   script.onload=mount
   document.head.append(script)
  }
 }
}
