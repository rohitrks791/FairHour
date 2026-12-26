const test=require('node:test')
const assert=require('node:assert/strict')
const {plan,cost,calendar,local}=require('../legacy/engine')
const t=Date.parse('2026-12-28T17:00Z')
const z=['America/Los_Angeles','Europe/London','Asia/Kolkata']
test('sample cuts worst gap in half and alternates',()=>{
 const {fixed,fair}=plan(t,z)
 assert.deepEqual(fixed.load,[0,120,1440])
 assert.deepEqual(fair.load,[720,0,720])
 assert.deepEqual(fair.times.map(x=>new Date(x).getUTCHours()),[13,15,13,15])
})
test('no penalty inside working hours',()=>assert.equal(cost(t-1800000,'UTC'),0))
test('end of meeting counts',()=>assert.equal(cost(t,'UTC'),30))
test('DST moves local clock',()=>assert.match(local(Date.parse('2027-03-15T17:00Z'),z[0]),/10:00/))
test('date rollover',()=>assert.match(local(t+7200000,z[2]),/Tue.*00:30/))
test('calendar has four UTC events',()=>assert.equal(calendar(plan(t,z).fair.times).match(/DTSTART:.*Z/g).length,4))
test('never increase worst burden across DST',()=>{
 for(let i=0;i<48;i++){
 const {fixed,fair}=plan(Date.parse('2027-03-08T00:00Z')+1800000*i,z)
 assert.ok(Math.max(...fair.load)<=Math.max(...fixed.load))
 }
})
