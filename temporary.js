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
 const script=document.createElement('script')
 script.src='/workspace.js'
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
 button.textContent='Cloud backup'
 document.querySelector('.actions').prepend(button)
 button.onclick=()=>{
  modal.innerHTML='<h2>Cloud backup</h2><p>Save all team names, members, hours and plans. Changes stay local until you save again. Anyone with your private key can read, change or delete the backup.</p>'+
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
