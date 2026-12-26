const $=id=>document.getElementById(id)
const q=new URLSearchParams(location.search)
const iso=t=>new Date(t).toISOString()
const names={'Asia/Kolkata':'Bengaluru','America/Los_Angeles':'San Francisco'}
const city=z=>names[z]||z.split('/').pop().replaceAll('_',' ')
const zones=[...new Set([...Intl.supportedValuesOf('timeZone'),'Asia/Kolkata','UTC'])].sort((a,b)=>city(a).localeCompare(city(b)))
const picks=['America/Los_Angeles','Europe/London','Asia/Kolkata'].map((z,i)=>{
 const label=document.createElement('label')
 label.textContent='Location '+(i+1)
 const s=document.createElement('select')
 for(const x of zones)s.add(new Option(city(x),x))
 s.value=zones.includes(q.get('z'+i))?q.get('z'+i):z
 label.append(s);$('controls').append(label);return s
})
const basis=$('basis')
basis.value=q.get('basis')==='0'||(!q.has('basis')&&q.has('time'))?'0':'330'
let offset=Number(basis.value)*60000
for(let i=0;i<48;i++) $('slot').add(new Option(iso(i*1800000).slice(11,16)))
$('slot').value=q.get('time')||(offset?'22:30':'17:00')
if(!$('slot').value)$('slot').value='17:00'
$('day').value=q.get('date')||''
if(!$('day').value)$('day').value=iso(Date.now()+(8-new Date().getUTCDay())%7*86400000+ (new Date().getUTCDay()===1?604800000:0)).slice(0,10)
let original=false,events
const hours=m=>+(m/60).toFixed(2)+'h'
function draw(){
 $('exporter').disabled=$('share').disabled=!$('day').value
 if(!$('day').value)return
 const start=Date.parse($('day').value+'T'+$('slot').value+'Z')-offset
 const z=picks.map(s=>s.value)
 const {fixed,fair}=plan(start,z)
 const a=Math.max(...fixed.load),b=Math.max(...fair.load)
 $('saving').textContent=(a?Math.round(100*(a-b)/a):0)+'%'
 $('summary').textContent=hours(a)+' → '+hours(b)+' across four calls'
 $('chart').innerHTML=z.map((x,i)=>'<div class="row">'+city(x)+'<small>'+hours(fixed.load[i])+' / '+hours(fair.load[i])+'</small></div>'+[fixed,fair].map(p=>'<i style="width:'+100*p.load[i]/(a||1)+'%"></i>').join('')).join('')
 const total=p=>hours(p.load.reduce((v,w)=>v+w))
 $('note').textContent='Team total: '+total(fixed)+' → '+total(fair)
 $('map').innerHTML='<svg viewBox="0 0 330 100">'+z.map((x,i)=>{
 const time=local(fair.times[0],x).slice(-5), [h,m]=time.split(':').map(Number)
 return '<g transform="translate('+(55+i*110)+' 32)" stroke="#dbff83"><circle r="26" fill="none"/><path d="M0 0V-16" stroke-width="3" transform="rotate('+(h*30+m/2)+')"/><path d="M0 0V-22" transform="rotate('+m*6+')"/><text y="47" text-anchor="middle" stroke="none" fill="white">'+time+'</text><text y="64" font-size="11" text-anchor="middle" stroke="none" fill="white">'+city(x).slice(0,16)+'</text></g>'
 }).join('')+'</svg>'
 events=(original?fixed:fair).times
 $('heading').textContent=original?'Fixed schedule':'Proposed rotation'
 $('switcher').textContent=original?'Show rotation':'Show fixed'
 $('grid').innerHTML='<table><tr><th>Date · '+(offset?'IST':'UTC')+'</th>'+z.map(x=>'<th>'+city(x)+'</th>').join('')+'</tr>'+events.map(t=>'<tr><td>'+iso(t+offset).slice(5,16).replace('T',' · ')+'</td>'+z.map(x=>'<td style="color:'+(cost(t,x)?'#a3431b':'#146351')+'">'+local(t,x)+'</td>').join('')+'</tr>').join('')+'</table>'
 $('share').textContent='Copy plan link'
}
basis.onchange=()=>{
 const next=Number(basis.value)*60000
 if($('day').value){
  const shifted=iso(Date.parse($('day').value+'T'+$('slot').value+'Z')-offset+next)
  $('day').value=shifted.slice(0,10)
  $('slot').value=shifted.slice(11,16)
 }
 offset=next
}
$('controls').onchange=draw
$('switcher').onclick=()=>{original=!original;draw()}
$('theme').onclick=()=>document.body.classList.toggle('dark')
$('exporter').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([calendar(events)],{type:'text/calendar'}))
 a.download='FairHour.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('share').onclick=async()=>{
 const u=new URL(location.href)
 u.search=new URLSearchParams({date:$('day').value,basis:basis.value,time:$('slot').value})
 picks.forEach((s,i)=>u.searchParams.set('z'+i,s.value))
 try{await navigator.clipboard.writeText(u.href);$('share').textContent='Copied!'}catch{prompt('Copy this plan URL',u.href)}
}
draw()
