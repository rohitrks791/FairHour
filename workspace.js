const sample={"name":"Product team","date":"2027-01-04","offset":330,"slot":45,"duration":30,"people":[{"name":"Alex Chen","city":"San Francisco","zone":"America/Los_Angeles","start":480,"end":1020,"days":[1,2,3,4,5]},{"name":"Maya Patel","city":"London","zone":"Europe/London","start":540,"end":1080,"days":[1,2,3,4,5]},{"name":"Leo Weber","city":"Berlin","zone":"Europe/Berlin","start":540,"end":1080,"days":[1,2,3,4,5]},{"name":"Riya Shah","city":"Bengaluru","zone":"Asia/Kolkata","start":600,"end":1200,"days":[1,2,3,4,5]}]};
const $=id=>document.getElementById(id),S=Scheduler
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const zones=Object.keys(places).filter(z=>{try{S.wall(0,z);return true}catch{return false}})
const city=z=>({'America/Los_Angeles':'San Francisco','Asia/Kolkata':'Bengaluru'})[z]||z.split('/').pop().replaceAll('_',' ')
const nextMonday=()=>new Date(Date.now()+((7-new Date().getUTCDay())%7+1)*S.day).toISOString().slice(0,10)
const demo=()=>({...JSON.parse(JSON.stringify(sample)),date:nextMonday(),applied:false,index:0})
const pages=['Dashboard','Team','Planner','Analytics','Calendar','Case study']
const icons=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M15 21v-2a6 6 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4q6 3 0 7M17 14q5 1 4 7','M3 6h7m4 0h7M3 18h12m4 0h2M10 3v6M16 15v6M3 12h2m4 0h12M6 9v6','M3 3v18h18M7 17v-5m5 5V5m5 12V9','M3 5h18v16H3zM3 10h18M8 3v4M16 3v4','M5 3h10l4 4v14H5zM9 11h6M9 15h6M14 3v5h5']
const valid=c=>c&&typeof c.name==='string'&&c.name.length<=40&&[0,330].includes(c.offset)&&Number.isInteger(c.slot)&&c.slot>=0&&c.slot<48&&[15,30,45,60,90].includes(c.duration)&&/^20\d\d-\d\d-\d\d$/.test(c.date)&&Number.isFinite(Date.parse(c.date))&&Array.isArray(c.people)&&c.people.length>0&&c.people.length<=20&&c.people.every(p=>typeof p.name==='string'&&p.name.length<=40&&zones.includes(p.zone)&&[p.start,p.end].every(n=>Number.isInteger(n)&&n>=0&&n<=1440)&&p.start<p.end&&Array.isArray(p.days)&&p.days.length&&p.days.every(n=>Number.isInteger(n)&&n>=0&&n<=6))
let db={teams:[demo()],active:0},shared=false,which=0,week=0,month=0,mode='month',memo='',analysis,notice='',timer
try{
 const old=JSON.parse(localStorage.getItem('fairhour2'))
 if(old?.teams.every(valid)&&old.teams[old.active])db=old
 document.body.classList.toggle('dark',!!db.dark)
}catch{}
const readShare=()=>{if(!location.hash.startsWith('#plan='))return
 try{
 const c=JSON.parse(decodeURIComponent(location.hash.slice(6)))
 if(!valid(c))throw Error()
 db={teams:[{...c,name:'Shared team',people:c.people.map((p,i)=>({...p,name:'Member '+(i+1)})),index:[0,1,2].includes(c.index)?c.index:0,applied:!!c.applied}],active:0}
 shared=true
 }catch{notice='Invalid plan link. Showing your local workspace.'}
}
readShare()
let c=db.teams[db.active],r,view,base
function save(){
 if(shared){$('storage').textContent='Temporary shared view';return}
 try{localStorage.setItem('fairhour2',JSON.stringify(db))}catch{$('storage').textContent='Session only'}
}
function toast(t){$('toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3500)}
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const hm=n=>n<60?n+'m':Math.floor(n/60)+'h'+(n%60?' '+n%60+'m':'')
const fmt=(t,z,options)=>new Date(t).toLocaleString('en-GB',{...options,timeZone:z})
const date=t=>fmt(t,base,{day:'numeric',month:'short',weekday:'short'})
const time=(t,z=base)=>clock(S.wall(t,z).n)
const tz=()=>c.offset?'IST':'UTC'
const btn=(a,t,cls='')=>'<button type="button" class="'+cls+'" data-do="'+a+'">'+t+'</button>'
const tag=(t,w=false)=>'<span class="tag '+(w?'warn':'')+'">'+t+'</span>'
const intro=(t,p,b='')=>'<div class="intro"><div><h1>'+t+'</h1><p>'+p+'</p></div><div class="flex">'+b+'</div></div>'
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const person=p=>'<div class="person"><span class="avatar">'+esc(p.name.split(' ').map(v=>v[0]).join('').slice(0,2).toUpperCase())+'</span><div>'+esc(p.name)+'<small>'+city(p.zone)+'</small></div></div>'
const metric=(label,n,sub)=>'<div class="metric"><small>'+label+'</small><b>'+n+'</b>'+sub+'</div>'
const sel=(id,label,options,value)=>'<label>'+label+'<select id="'+id+'">'+options.map(([k,v])=>'<option value="'+k+'" '+(k==value?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'
const zoneOptions=zones.sort((a,b)=>city(a).localeCompare(city(b))).map(z=>[z,city(z)+' · '+z])
const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const range=p=>clock(p.start)+' – '+clock(p.end)
function render(){
 c=db.teams[db.active];base=c.offset?'Asia/Kolkata':'UTC'
 const key=JSON.stringify([c.date,c.offset,c.slot,c.duration,c.people])
 if(key!==memo){analysis=S.analyze(c);memo=key}
 r=analysis;view=r.choices[c.index]||r.best
 $('teams').innerHTML=db.teams.map((x,i)=>'<option value="'+i+'" '+(i===db.active?'selected':'')+'>'+esc(x.name)+'</option>').join('')
 document.querySelector('nav').innerHTML=pages.map((p,i)=>'<a href="#'+p.toLowerCase().replace(' ','-')+'" data-do="page:'+i+'" class="'+(which===i?'on':'')+'"><svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'+p+'</a>').join('')
 $('crumb').textContent=c.name+'   /   '+pages[which]
 $('view').innerHTML=(shared?'<div class="notice">This shared copy stays in this tab. '+btn('leave','Return to local teams')+'</div>':'')+[dashboard,team,planner,analytics,calendarPage,story][which]()
 tick();save()
}
const oldNew=()=>tag(c.applied?'Applied locally':'Preview')
function applyButton(){return btn('apply',c.applied?'Restore original':'Apply schedule','primary')}
function bars(){
 const max=4*c.duration
 return '<div class="split"><h2>After-hours load</h2>'+oldNew()+'</div><p><span class="bad">● Original</span> &nbsp; <span class="good">● '+(c.applied?'Applied':'Proposed')+'</span> · four calls</p>'+c.people.map((p,i)=>{
 const a=r.fixed.people[i].outside,b=view.people[i].outside
 return '<div class="barline"><div class="split"><b>'+esc(p.name)+'</b><span>'+hm(a)+' → '+hm(b)+'</span></div>'+[a,b].map((v,j)=>'<div class="bar '+(j?'':'old')+'"><i style="width:'+v/max*100+'%"></i></div>').join('')+'</div>'
 }).join('')
}
function map(){
 const p=c.people[whichPerson]||c.people[0]
 const path='M12 34L34 17 93 11 136 24 118 43 100 50 79 71 88 82 69 75 56 52 48 37 23 44Z M92 78L110 80 139 97 130 112 116 128 111 149 101 133 100 108 91 98Z M130 9L168 6 151 28 135 33Z M169 57L178 37 195 25 211 36 228 22 272 14 298 21 338 19 320 38 308 41 300 60 285 70 281 87 271 69 259 83 251 69 235 66 218 70 211 53 192 48Z M167 63L193 58 211 66 214 83 225 85 214 99 206 120 193 124 185 95 167 89 162 74Z M290 111L310 100 329 110 327 132 299 127 287 130Z M270 88L288 91 298 98 278 97Z M342 130L348 127 340 141 335 143Z'
 return '<section class="hero"><div class="split"><h2>Team around the world</h2><small>● Live local time</small></div><svg viewBox="0 0 360 162" aria-label="Approximate time zone locations"><defs><pattern id="dots" width="3.6" height="3.6" patternUnits="userSpaceOnUse"><circle cx="1.8" cy="1.8" r="1.35" fill="#518392"/></pattern></defs><path d="'+path+'" fill="url(#dots)"/>'+c.people.map((m,i)=>{
 const [lat,lon]=places[m.zone],x=180+lon,y=90-lat
 return '<g data-do="pin:'+i+'" style="cursor:pointer" transform="translate('+x+' '+y+')"><title>'+esc(m.name)+' · '+city(m.zone)+'</title><circle r="9" fill="#64fcd8" opacity=".23"/><circle r="'+(p===m?4.4:3)+'" fill="'+(p===m?'#e4ff93':'#76ffe1')+'"/></g>'
 }).join('')+'</svg><div class="split"><div><b>'+esc(p.name)+'</b><br><small>'+city(p.zone)+' · '+range(p)+'</small></div><b data-clock="'+p.zone+'" class="clock"></b></div><div class="flex" style="margin-top:12px">'+c.people.map((m,i)=>btn('pin:'+i,city(m.zone),m===p?'active':'')).join('')+'</div></section>'
}
let whichPerson=0
function tick(){document.querySelectorAll('[data-clock]').forEach(el=>el.textContent=fmt(Date.now(),el.dataset.clock,{weekday:'short',hour:'2-digit',minute:'2-digit'}))}
function metrics(){
 return '<div class="cards">'+metric('Fairness score',view.score+' / 100',tag('Original '+r.fixed.score+'/100'))+metric('Team time outside hours',hm(view.outside),tag('Original '+hm(r.fixed.outside),view.outside>r.fixed.outside))+metric('Highest individual load',hm(view.worst),tag('Original '+hm(r.fixed.worst),view.worst>r.fixed.worst))+'</div>'
}
function summary(){
 const delta=r.fixed.outside-view.outside
 return '<div class="notice">'+(delta>0?'Save '+hm(delta)+' of after-hours time':delta<0?'Add '+hm(-delta)+' of after-hours time':'Same team total')+' over four calls. '+(view.worst<r.fixed.worst?'The largest individual load falls from '+hm(r.fixed.worst)+' to '+hm(view.worst)+'.':'Highest individual load: '+hm(view.worst)+'.')+(view.off?' Includes '+hm(view.off)+' on days off.':'')+'</div>'
}
function meetings(plan,links=false){
 return table(['Date · '+tz(),...c.people.map(p=>esc(p.name)+'<br>'+city(p.zone)),...(links?['Add event']:[])],plan.events.map(e=>[date(e.t)+' · '+time(e.t),...c.people.map((p,i)=>'<span class="'+(e.stats[i].outside?'bad':'good')+'">'+fmt(e.t,p.zone,{weekday:'short',hour:'2-digit',minute:'2-digit'})+(e.stats[i].off?' · Off':e.stats[i].outside?' · '+hm(e.stats[i].outside):'')+'</span>'),...(links?['<a target="_blank" rel="noopener" href="'+S.google(e.t,c.duration)+'">Google ↗</a>']:[])]))
}
function dashboard(){
 return intro('Team overview',c.people.length+' people · '+c.duration+' minutes weekly · Starting '+date(r.fixed.events[0].t),btn('page:2','Edit meeting')+applyButton())+metrics()+'<div class="grid">'+map()+'<section>'+bars()+'</section></div><section><div class="split"><h2>'+(c.applied?'Applied schedule':'Proposed schedule')+'</h2>'+btn('page:3','View breakdown →')+'</div>'+summary()+meetings(view)+'<small>Orange times show minutes outside working hours. The calendar uses the original schedule until you apply a plan.</small></section>'
}
function team(){
 return intro('Team availability','Set local hours and working days. Times follow each location’s clock.',btn('new','New team')+btn('editTeam','Manage team')+btn('member','+ Add member','primary'))+'<section>'+table(['Member','Local time','Hours','Working days',''],c.people.map((p,i)=>[person(p),'<span data-clock="'+p.zone+'"></span>',range(p),p.days.map(d=>weekdays[d]).join(' '),btn('member:'+i,'Edit')]))+'<p>Changing team settings resets the proposed schedule. Each workspace supports up to 20 people.</p></section>'+btn('page:2','Find a meeting →','primary')
}
function planner(){
 const times=Array.from({length:48},(_,i)=>[i,clock(i*30)])
 const day=r.weeks[week]
 const dst=c.people.filter(p=>new Set(r.fixed.events.map(e=>time(e.t,p.zone))).size>1)
 return intro('Meeting planner','Compare the same weekly slot with alternating starts across four dates.',btn('page:1','Edit team'))+
 '<section><h2>Original meeting</h2><div class="fields"><label>First date<input id="date" type="date" min="2000-01-01" max="2099-12-31" value="'+c.date+'"></label>'+sel('offset','Time zone',[[330,'IST (India)'],[0,'UTC']],c.offset)+sel('slot','Start time',times,c.slot)+sel('duration','Duration',[15,30,45,60,90].map(n=>[n,n+' min']),c.duration)+sel('week','Inspect week',[0,1,2,3].map(i=>[i,date(r.fixed.events[i].t)]),week)+'</div>'+
 '<div class="split"><h3>Availability · '+tz()+'</h3><small>Click a block to change the original start</small></div><div class="scroll"><div class="heat"><span></span>'+Array.from({length:12},(_,i)=>'<span style="grid-column:span 4">'+clock(i*120)+'</span>').join('')+'</div>'+c.people.map((p,i)=>'<div class="heat"><span>'+esc(p.name)+'</span>'+day.map(e=>{
 const a=e.stats[i],label=esc(p.name)+' · '+time(e.t)+' '+tz()+' / '+time(e.t,p.zone)+' local · '+a.outside+' min outside'
 return '<button title="'+label+'" aria-label="'+label+'" data-do="slot:'+e.i+'" class="'+(a.off?'off':a.outside?'':'available')+(c.slot===e.i?' selected':'')+'"></button>'
 }).join('')+'</div>').join('')+'</div><p>Green fits the whole meeting. Peach runs outside hours. Grey touches a day off.</p>'+tag(day.filter(e=>e.stats.every(x=>!x.outside)).length+' shared slots this week')+(dst.length?'<div class="notice">Clock change during this series for '+dst.map(p=>esc(p.name)).join(', ')+'. Check the local times below.</div>':'')+'</section>'+
 '<div class="cards">'+r.choices.map((o,i)=>'<article class="choice '+(i===c.index?'chosen':'')+'">'+tag(i===0?'Recommended':o===r.steady?'Best fixed time':'Alternative')+'<h2>'+[...new Set(o.slots)].map(n=>clock(n*30)).join(' / ')+' '+tz()+'</h2><p>'+hm(o.outside)+' outside hours<br>'+hm(o.worst)+' highest individual load<br>'+hm(o.off)+' on days off</p>'+btn('choice:'+i,i===c.index?'Selected ✓':'Compare',i===c.index?'primary':'')+'</article>').join('')+'</div><section><div class="split"><h2>Review the change</h2>'+applyButton()+'</div>'+summary()+meetings(view)+'<details><summary>Original schedule</summary>'+meetings(r.fixed)+'</details></section>'
}
function analytics(){
 return intro('Fairness report','Original vs '+(c.applied?'applied':'proposed')+' · '+esc(c.name),btn('csv','↓ CSV')+btn('print','Print / PDF','primary'))+metrics()+
 '<section>'+bars()+table(['Person','Original','New','Change','New · days off'],c.people.map((p,i)=>{
 const a=r.fixed.people[i].outside,b=view.people[i].outside
 return [person(p),hm(a),hm(b),tag((b>a?'+':b<a?'−':'')+hm(Math.abs(b-a)),b>a),hm(view.people[i].off)]
 }))+'</section><section><h2>What if the pattern continues?</h2><p>Estimated team time outside work if these four weeks repeat. Future clock changes, holidays and absences may change the result.</p>'+table(['Period','Original','New'],[['4 weeks',hm(r.fixed.outside),hm(view.outside)],['Average month',hm(Math.round(r.fixed.outside*13/12)),hm(Math.round(view.outside*13/12))],['52 weeks',hm(r.fixed.outside*13),hm(view.outside*13)]])+'</section>'+method()
}
function method(){return '<section><h2>How the score works</h2><p>Fairness = 100 × (1 − highest individual minutes outside work ÷ total meeting minutes per person), rounded. A score of 100 means every meeting fits everyone’s hours.</p><p>For each of 48 half-hour starts in week one, we try 48 starts in week two. Weeks three and four repeat those starts. We minimize minutes on days off first, then the largest individual burden, then total minutes outside hours. Ties favor smaller shifts back into working hours and proximity to your original time.</p><small>2,304 patterns · Four weekly dates · No holiday or busy-calendar data. Working windows must end on the same day.</small></section>'}
function calendarPage(){
 const actual=c.applied?view:r.fixed
 const first=new Date(c.date+'T00:00Z'),d=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+month,1))
 const count=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
 const cells=Array.from({length:count},(_,i)=>{
 const e=actual.events.find(e=>new Date(e.t+c.offset*60000).toISOString().slice(0,10)===new Date(+d+i*S.day).toISOString().slice(0,10))
 return '<div class="cell '+(e?'meet':'')+'">'+(i+1)+(e?'<br><b>'+time(e.t)+'</b>':'')+'</div>'
 }).join('')
 return intro('Team calendar',(c.applied?'Applied schedule':'Original schedule')+' · '+tz()+' · '+c.duration+' min',applyButton())+'<section><div class="split"><h2>'+fmt(d,'UTC',{month:'long',year:'numeric'})+'</h2><div class="flex">'+(mode==='month'?btn('previous','‹ Prev')+btn('next','Next ›'):'')+btn('mode',mode==='month'?'Weekly list':'Month grid')+'</div></div>'+(mode==='month'?'<div class="scroll"><div class="month">'+weekdays.map(w=>'<b>'+w+'</b>').join('')+'<div></div>'.repeat(d.getUTCDay())+cells+'</div></div>':'<p>All four weekly calls are listed below.</p>')+'</section><section><div class="split"><h2>Four weekly calls</h2>'+btn('export','Export .ics','primary')+'</div>'+meetings(actual,true)+'<p>Use Google links for individual events or import the calendar file into Outlook, Apple Calendar or Google Calendar. Applying a plan changes this workspace only. No invitations are sent.</p></section>'
}
function story(){return intro('From late calls to shared time','A reproducible case study · simulated team data',btn('demo','Run the demo','primary'))+
 '<section><h2>01 &nbsp; The problem</h2><p>A weekly 22:30 IST sync fits San Francisco and London, but Berlin and Bengaluru join outside their hours. Four 30-minute calls cost each of those two people 120 minutes of personal time.</p><h2>02 &nbsp; The decision</h2><p>There is no shared working slot in this winter example. A single earlier time can move the whole penalty to California. Instead, alternate 19:30 and 21:30 IST, then check the impact on every person.</p>'+table(['Winter example','Before','After'],[['San Francisco','0 min','60 min'],['London','0 min','0 min'],['Berlin','120 min','0 min'],['Bengaluru','120 min','60 min']])+'<h2>03 &nbsp; Verify it yourself</h2><p>Run the demo for 4 January 2027. Open Planner to inspect conflicts. Apply the recommendation, then open Analytics and Calendar. Change the starting date to March to see how daylight saving changes local times.</p><p>This is a planning simulation. No workplace results or customer data are implied.</p></section>'+method()}
const modal=$('modal')
function dialog(title,html,submit,extra=''){
 modal.innerHTML='<form id="edit"><h2>'+title+'</h2>'+html+'<p class="bad" id="error"></p><div class="split">'+extra+'<div class="flex">'+btn('close','Cancel')+'<button class="primary">Save</button></div></div></form>'
 $('edit').onsubmit=e=>{e.preventDefault();const error=submit();if(error){$('error').textContent=error;return}modal.close();reset()}
 modal.showModal()
}
function reset(){c=db.teams[db.active];c.applied=false;c.index=0;week=month=whichPerson=0;render()}
function member(i){
 if(i==null&&c.people.length>=20)return toast('Team limit reached')
 const p=c.people[i]||{name:'',zone:'Asia/Kolkata',start:540,end:1020,days:[1,2,3,4,5]}
 dialog(i==null?'Add member':'Edit member','<label>Name<input required maxlength="40" id="name" value="'+esc(p.name)+'"></label>'+sel('zone','City / time zone',zoneOptions,p.zone)+'<div class="pair">'+['start','end'].map((k,n)=>'<label>'+(n?'End':'Start')+'<input type="time" required step="900" id="'+k+'" value="'+clock(p[k])+'"></label>').join('')+'</div>Working days<div class="flex">'+weekdays.map((w,j)=>'<label><input type="checkbox" value="'+j+'" '+(p.days.includes(j)?'checked':'')+'>'+w+'</label>').join('')+'</div>',()=>{
 const mins=k=>{const [h,m]=$(k).value.split(':').map(Number);return h*60+m}
 const m={name:$('name').value.trim(),zone:$('zone').value,start:mins('start'),end:mins('end'),days:[...modal.querySelectorAll('input:checked')].map(x=>+x.value)}
 if(!m.name||!m.days.length||m.start>=m.end)return 'Enter a name, working days and an end time after the start.'
 c.people[i??c.people.length]=m
 },i!=null&&c.people.length>1?btn('remove:'+i,'Remove'):'')
}
function download(text,name,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function share(){
 const payload={date:c.date,offset:c.offset,duration:c.duration,slot:c.slot,applied:c.applied,index:c.index,people:c.people.map(({zone,start,end,days},i)=>({name:'Member '+(i+1),zone,start,end,days})),name:'Shared team'}
 const url=location.href.split('#')[0].split('?')[0]+'#plan='+encodeURIComponent(JSON.stringify(payload))
 modal.innerHTML='<h2>Share a snapshot</h2><p>Anyone with the link can see locations, working hours, working days and meeting settings. Names are removed. Changes do not sync.</p><input id="url" readonly aria-label="Share link"><br>'+btn('close','Close')+' '+btn('copy','Copy link','primary')
 $('url').value=url;modal.showModal()
}
function navigate(i){which=i;render();window.scrollTo(0,0)}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-do]');if(!el)return
 e.preventDefault()
 const [action,n]=el.dataset.do.split(':'),i=n==null?null:Number(n)
 switch(action){
 case 'page':navigate(i);break
 case 'theme':db.dark=document.body.classList.toggle('dark');save();break
 case 'pin':whichPerson=i;render();break
 case 'apply':c.applied=!c.applied;render();toast(c.applied?'Applied locally. Calendar updated.':'Original schedule restored.');break
 case 'slot':c.slot=i;c.index=0;c.applied=false;render();break
 case 'choice':if(c.index!==i){c.index=i;c.applied=false;render()}break
 case 'export':download(S.ics(c.applied?view:r.fixed,c.duration),'FairHour-'+(c.applied?'applied':'original')+'.ics','text/calendar');toast(c.applied?'Exported applied schedule':'Exported original schedule');break
 case 'share':share();break
 case 'copy':try{await navigator.clipboard.writeText($('url').value);modal.close();toast('Snapshot link copied')}catch{$('url').select();el.textContent='Press ⌘C or Ctrl+C'}break
 case 'leave':location.hash='';location.reload();break
 case 'close':modal.close();break
 case 'new':case 'editTeam':{
 const add=action==='new'
 dialog(add?'Create a workspace':'Rename team','<label>Team name<input required maxlength="40" id="name" value="'+(add?'':esc(c.name))+'"></label>'+(add?'<p>Starts with a copy of this roster. Edit members to customize it.</p>':''),()=>{
 const name=$('name').value.trim();if(!name||db.teams.some(x=>x!==c&&x.name===name)||add&&name===c.name)return 'Choose a unique name.'
 if(add)db.active=db.teams.push({...JSON.parse(JSON.stringify(c)),name})-1
 else c.name=name
 },!add&&db.teams.length>1?btn('delete','Delete team'):'');break}
 case 'delete':if(confirm('Delete this local team and schedule?')){db.teams.splice(db.active,1);db.active=0;modal.close();render()}break
 case 'member':member(i);break
 case 'remove':if(confirm('Remove this member from this team?')){c.people.splice(i,1);modal.close();reset()}break
 case 'demo':{
 const d=demo();d.date='2027-01-04';d.name='Interview demo '+(db.teams.length+1)
 db.active=db.teams.push(d)-1;which=0;reset();window.scrollTo(0,0);toast('Demo loaded in a new workspace');break}
 case 'previous':month--;render();break
 case 'next':month++;render();break
 case 'mode':mode=mode==='month'?'list':'month';render();break
 case 'csv':{
 const rows=[['Name','Zone','Original outside min','New outside min','New day-off min'],...c.people.map((p,j)=>[p.name,p.zone,r.fixed.people[j].outside,view.people[j].outside,view.people[j].off])]
 download(rows.map(row=>row.map(v=>'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'),'FairHour.csv','text/csv');break}
 case 'print':window.print();break
 }
})
document.addEventListener('change',e=>{
 const {id,value}=e.target
 if(id==='teams'){db.active=+value;month=week=whichPerson=0;render();return}
 if(id==='week'){week=+value;render();return}
 if(!['date','duration','slot','offset'].includes(id))return
 if(id==='offset'){
 const ms=Date.parse(c.date+'T00:00Z')+(c.slot*30-c.offset+Number(value))*60000
 const d=new Date(ms);c.date=d.toISOString().slice(0,10);c.slot=(d.getUTCHours()*60+d.getUTCMinutes())/30;c.offset=+value
 }else if(id==='date'){
 if(!value||!e.target.validity.valid){toast('Choose a date from 2000 to 2099');render();return}
 c.date=value
 }else c[id]=+value
 reset()
})
render();setInterval(tick,30000);if(notice)toast(notice)

