// Inputs are a fixed-offset display day and real UTC instants. Availability
// is always computed in the member's IANA time zone, including during DST.
const Scheduler=(()=>{
 const fmt=new Map(),min=60000,day=1440*min
 function wall(t,z){
  if(!fmt.has(z))fmt.set(z,new Intl.DateTimeFormat('en-US',{timeZone:z,weekday:'short',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}))
  const [d,h,m]=fmt.get(z).format(t).match(/[A-Za-z]+|\d+/g)
  return {d:'SunMonTueWedThuFriSat'.indexOf(d)/3,n:+h*60+ +m}
 }
 function measure(t,p,length){
  let outside=0,gap=0,off=0
  const start=wall(t,p.zone)
  for(let i=0;i<length;i+=15){
   const {d,n}=i?wall(t+i*min,p.zone):start
   const span=Math.min(15,length-i)
   if(!p.days.includes(d)){outside+=span;off+=span;continue}
   outside+=span-Math.max(0,Math.min(p.end,n+span)-Math.max(p.start,n))
   gap=Math.max(gap,p.start-n,n+span-p.end)
  }
  return {outside,gap,off}
 }
 const sum=a=>a.reduce((x,y)=>x+y,0)
 function compare(a,b){
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i]
  return 0
 }
 const periods=[2,4,8,12]
 const period=n=>periods.includes(n)?n:4
 function analyze(c){
  const count=period(c.period)
  const host=Number.isInteger(c.host)&&c.people[c.host]?c.host:-1
  const zero=Date.parse(c.date+'T00:00:00Z')-c.offset*min
  const weeks=Array.from({length:count},(_,w)=>Array.from({length:48},(_,i)=>{
   const t=zero+w*7*day+i*30*min
   return {t,i,stats:c.people.map(p=>measure(t,p,c.duration))}
  }))
  function evaluate(slots){
   const events=slots.map((i,w)=>weeks[w][i])
   const people=c.people.map((p,i)=>{
    const all=events.map(e=>e.stats[i])
    return {outside:sum(all.map(s=>s.outside)),off:sum(all.map(s=>s.off)),gap:sum(all.map(s=>s.gap))}
   })
   const max=k=>Math.max(...people.map(p=>p[k])),total=k=>sum(people.map(p=>p[k]))
   const outside=total('outside'),worst=max('outside'),off=total('off')
   return {slots,events,people,outside,worst,off,score:Math.round(100*(1-worst/(count*c.duration))),
    rank:[off,...(c.protect&&host>=0?[people[host].outside]:[]),worst,outside,max('gap'),total('gap'),Math.max(...events.flatMap(e=>e.stats.map(s=>s.gap))),sum(slots.map(i=>Math.abs(i-c.slot)))]}
  }
  const fixed=evaluate(Array(count).fill(c.slot)),options=[]
  for(let a=0;a<48;a++)for(let b=0;b<48;b++)options.push(evaluate(Array.from({length:count},(_,k)=>k%2?b:a)))
  options.sort((a,b)=>compare(a.rank,b.rank))
  const best=options[0],steady=options.find(o=>o.slots[0]===o.slots[1])
  const choices=[best]
  if(steady!==best)choices.push(steady)
  for(const o of options){
   if(choices.length===3)break
   if(!choices.some(q=>q.slots.slice(0,2).sort().join()===o.slots.slice(0,2).sort().join()))choices.push(o)
  }
  return {fixed,best,choices,weeks,steady}
 }
 const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace('.000','')
 function ics(plan,duration,now=Date.now()){
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FairHour//Planner 2//EN',...plan.events.flatMap(({t})=>['BEGIN:VEVENT','UID:'+t+'-'+duration+'@fairhour.local','DTSTAMP:'+stamp(now),'DTSTART:'+stamp(t),'DTEND:'+stamp(t+duration*min),'SUMMARY:Team sync','END:VEVENT']),'END:VCALENDAR',''].join('\r\n')
 }
 function google(t,duration){return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Team%20sync&dates='+stamp(t)+'/'+stamp(t+duration*min)}
 return {period,periods,wall,measure,analyze,ics,google,compare,day}
})()
if(typeof module!=='undefined')module.exports=Scheduler
