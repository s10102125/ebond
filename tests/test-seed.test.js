'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const seed=require('../public/test-seed'),{dashboard}=require('../public/care-stats');
const today='2026-12-26';
function fixture(){return {dogs:Array.from({length:8},(_,i)=>({id:'d'+i,name:'犬'+i,size:'中型犬',daysInterval:2+i%3,careConstraint:i===7?'paused':'normal'})),staff:[...Array.from({length:10},(_,i)=>({id:'s'+i,name:'人'+i,ability:'陪伴互動、戶外散步、室內遊戲、嗅聞遊戲',status:'服務中'})),{id:'paused',status:'暫停服務'}],tasks:[],records:[],history:[]};}
test('complete mixed synthetic data, all active people, 90-day real-shaped graph evidence and no future completion',()=>{
 const db=fixture(),copy=JSON.stringify(db),r=seed.build(db,today);
 assert.equal(JSON.stringify(db),copy);
 assert.equal(r.summary.people,10);assert.ok(r.summary.count>100);assert.ok(r.summary.plans>0&&r.summary.reviewed>0);
 assert.ok(r.tasks.some(t=>t.status==='進行中'));assert.ok(r.tasks.some(t=>t.status==='待開始'));assert.ok(r.tasks.some(t=>t.status==='延期'));assert.ok(r.tasks.some(t=>t.status==='已取消'));
 assert.ok(r.tasks.every(t=>t.id.startsWith('testseed-v1-')&&t.note.includes('測試資料')&&t.dogId!=='d7'&&t.staffId!=='paused'));
 assert.ok(r.tasks.filter(t=>t.status==='已完成').every(t=>t.actualCareDate&&t.actualCareDate<=today));
 assert.ok(r.records.every(t=>t.author.includes('測試資料')));
 assert.ok(r.staff.slice(0,10).every(s=>s.monthlyAvailability['2026-12-01'].testSeed&&s.monthlyAvailability['2027-01-01'].testSeed));assert.equal(r.staff.at(-1).monthlyAvailability,undefined);
 const stats=dashboard(db.dogs,r.tasks,r.records,'2026-09-28',today);
 assert.equal(stats.actual.length,r.summary.completed);assert.equal(stats.covered,7);assert.ok(stats.types.every(x=>x.rows.length>0));
 assert.ok(seed.contains({...db,...r}));assert.throws(()=>seed.build({...db,...r},today),/避免重複/);
});
test('existing records and confirmed availability preserved, pending requests not auto-filled, staff leave and dog-day constraints respected',()=>{
 const db=fixture(),p=db.staff[0];p.monthlyAvailability={'2026-12-01':{dates:[],slots:{}}};p.weeklyRequests={'month:2027-01-01':{status:'pending'},'2026-12-21':{status:'pending'}};p.leaveStart='2026-12-01';p.leaveEnd='2027-01-31';
 const prev={id:'existing',dogId:'d0',staffId:'s1',date:today,shift:'am',activity:'陪伴互動',status:'待開始',minutes:20};db.tasks.push(prev);
 const r=seed.build(db,today);assert.deepEqual(r.tasks[0],prev);assert.equal(r.tasks.filter(t=>t.dogId==='d0'&&t.date===today).length,1);
 assert.deepEqual(r.staff[0].monthlyAvailability,p.monthlyAvailability);assert.equal(r.staff[0].weeklyAvailability['2026-12-21'],undefined);
 assert.ok(r.tasks.filter(t=>t.staffId==='s0').every(t=>t.date<'2026-12-01'));
 assert.equal(new Set(r.tasks.map(t=>t.dogId+'|'+t.date)).size,r.tasks.length);
});
test('never adds records when prerequisites or Firestore capacity insufficient',()=>{
 assert.throws(()=>seed.build({dogs:[],staff:[]},today),/至少/);
 const db=fixture();db.history=['x'.repeat(650001)];assert.throws(()=>seed.build(db,today),/安全上限/);
});
