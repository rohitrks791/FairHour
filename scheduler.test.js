const test=require('node:test'),assert=require('node:assert/strict'),S=require('./scheduler')
const p=(zone,start,end)=>({zone,start:start*60,end:end*60,days:[1,2,3,4,5]})
const team=[p('America/Los_Angeles',8,17),p('Europe/London',9,18),p('Europe/Berlin',9,18),p('Asia/Kolkata',10,20)]
const config={people:team,date:'2027-01-04',offset:330,slot:45,duration:30}
const {best,fixed,weeks,choices}=S.analyze(config)
test('interview scenario has no common slot',()=>assert.ok(weeks[0].every(e=>e.stats.some(x=>x.outside))))
test('demo alternates 19:30 and 21:30 IST',()=>assert.deepEqual(best.slots,[39,43,39,43]))
test('team and individual minutes include the trade-off',()=>{
 assert.deepEqual(fixed.people.map(p=>p.outside),[0,0,120,120])
 assert.deepEqual(best.people.map(p=>p.outside),[60,0,0,60])
 assert.equal(best.score,50);assert.equal(fixed.score,0)
})
test('three distinct alternatives',()=>assert.equal(new Set(choices.map(c=>c.slots.join())).size,3))
test('full overlap yields 100',()=>assert.equal(S.analyze({...config,people:[team[1]]}).best.score,100))
test('partial overlap counts exact minutes',()=>assert.equal(S.measure(Date.parse('2027-01-04T17:45Z'),team[1],45).outside,30))
test('midnight into a Saturday',()=>assert.equal(S.measure(Date.parse('2027-01-08T23:45Z'),team[1],90).off,75))
test('spring transition changes local time',()=>{
 const a=S.analyze({...config,date:'2027-03-08'})
 assert.deepEqual(a.fixed.events.map(e=>S.wall(e.t,team[0].zone).n),[540,600,600,600])
})
test('half-hour zone and previous day',()=>assert.equal(S.wall(Date.parse('2027-01-03T18:30Z'),team[3].zone).n,0))
test('calendar events carry duration and UTC dates',()=>{
 assert.equal(S.ics(best,30).match(/BEGIN:VEVENT/g).length,4)
 assert.match(S.ics(best,30),/DTEND:20270104T143000Z/)
 assert.match(S.google(best.events[0].t,30),/20270104T140000Z\/20270104T143000Z/)
})
test('best ranks no worse than original for every duration',()=>{
 for(const duration of [15,30,45,60,90]){
 const result=S.analyze({...config,duration})
 assert.ok(S.compare(result.best.rank,result.fixed.rank)<=0)
 }
})
