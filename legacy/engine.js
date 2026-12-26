const formats=new Map()
function local(ms,zone){
 if(!formats.has(zone))formats.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23',weekday:'short'}))
 return formats.get(zone).format(ms)
}
function cost(ms,zone){
 const [h,m]=local(ms,zone).slice(-5).split(':').map(Number)
 const t=h*60+m
 return Math.max(0,540-t,t+30-1020)
}
function plan(start,zones){
 const empty=()=>({times:[],load:zones.map(()=>0)})
 const extend=(p,t)=>({times:[...p.times,t],load:p.load.map((x,i)=>x+cost(t,zones[i]))})
 const score=p=>Math.max(...p.load)*100000+p.load.reduce((a,b)=>a+b,0)
 let fixed=empty(),fair=empty()
 for(let w=0;w<4;w++){
  const t=start+w*604800000
  fixed=extend(fixed,t)
  const day=Math.floor(t/86400000)*86400000
  const options=Array.from({length:48},(_,i)=>extend(fair,day+i*1800000))
  const awake=options.filter(p=>p.load.every((v,i)=>v-fair.load[i]<=240))
  fair=(awake.length?awake:options)
    .sort((a,b)=>score(a)-score(b)||Math.abs(a.times[w]-t)-Math.abs(b.times[w]-t))[0]
 }
 // Alternate early and late starts only when neither score worsens.
 let rotated=empty()
 for(let i=0;i<4;i++){
  const t=fair.times[i]+(i%2?1:-1)*3600000
  if(Math.floor(t/86400000)!==Math.floor(fair.times[i]/86400000) ||
     zones.some(z=>cost(t,z)>240))break
  rotated=extend(rotated,t)
 }
 if(rotated.times.length===4 && score(rotated)<=score(fair) &&
    rotated.load.every((v,i)=>v<=fair.load[i]))fair=rotated
 return {fixed,fair:score(fixed)<score(fair)?fixed:fair}
}
function calendar(times,now=Date.now()){
 const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace('.000','')
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FairHour//EN',...times.flatMap(t=>['BEGIN:VEVENT','UID:'+t+'@fairhour.local','DTSTAMP:'+stamp(now),'DTSTART:'+stamp(t),'DTEND:'+stamp(t+1800000),'SUMMARY:Team sync','END:VEVENT']),'END:VCALENDAR',''].join('\r\n')
}
if(typeof module!=='undefined')module.exports={plan,local,cost,calendar}
