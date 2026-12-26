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
test('standalone bulk fills current/next month all active staff, can run before full seed, and planner sees availability',()=>{
 const db=fixture();db.staff[0].monthlyAvailability={'2027-01-01':{dates:[],slots:{}}};
 db.staff[1].monthlyAvailability={'2027-01-01':{dates:['2027-01-01'],slots:{'2027-01-01':['pm']}}};
 db.staff[2].weeklyRequests={'month:2027-01-01':{status:'pending'}};
 db.staff[3].leaveStart='2027-01-02';db.staff[3].leaveEnd='2027-01-03';
 db.tasks.push({id:'original',staffId:'s0',dogId:'d0',date:'2027-01-02',shift:'am',status:'待開始',activity:'陪伴互動',minutes:20});
 const r=seed.fillAttendance(db,today,{replaceEmpty:true});assert.equal(r.people,10);assert.equal(r.changed,10);assert.equal(r.paused,1);
 assert.ok(r.staff[0].monthlyAvailability['2027-01-01'].slots['2027-01-02'].includes('am'));
 assert.deepEqual(r.staff[1].monthlyAvailability['2027-01-01'],db.staff[1].monthlyAvailability['2027-01-01']);
 assert.equal(r.staff[2].monthlyAvailability['2027-01-01'],undefined);assert.equal(r.staff[2].weeklyAvailability['2027-01-04'],undefined);
 assert.deepEqual(r.staff[3].monthlyAvailability['2027-01-01'].slots['2027-01-02'],[]);
 assert.equal(seed.fillAttendance({...db,staff:r.staff},today,{replaceEmpty:true}).count,0);
 assert.equal(seed.hasCareTest({...db,staff:r.staff}),false);assert.ok(seed.build({...db,staff:r.staff},today).summary.count>0);
 const planner=require('../public/month-planner'),p=planner.plan({startDate:'2027-01-01',dogs:db.dogs,staff:r.staff,tasks:db.tasks},'2027-01-31',today);
 assert.ok(p.tasks.length>50);assert.ok(p.tasks.every(t=>t.staffId!=='paused'&&t.dogId!=='d7'));
});
test('supplemental four-month history adds missing dog-days, confirmed historical attendance, and only synthetic past records',()=>{
 const base=fixture(),seeded=seed.build(base,today),db={...base,...seeded},copy=JSON.stringify(db);
 const r=seed.extendHistory(db,today);
 assert.equal(JSON.stringify(db),copy);
 assert.deepEqual(r.tasks.slice(0,db.tasks.length),db.tasks);
 assert.deepEqual(r.records.slice(0,db.records.length),db.records);
 assert.ok(r.summary.count>70 && r.summary.count<=140);
 assert.ok(r.summary.availability>0);
 assert.ok(r.tasks.slice(db.tasks.length).some(t=>t.date<'2026-09-28'));
 assert.ok(r.tasks.slice(db.tasks.length).every(t=>t.date<today&&t.note.includes('測試資料')&&t.dogId!=='d7'&&t.staffId!=='paused'));
 assert.equal(new Set(r.tasks.map(t=>t.dogId+'|'+t.date)).size,r.tasks.length);
 assert.ok(r.records.slice(db.records.length).every(x=>x.author.includes('測試資料')));
 assert.deepEqual(r.staff[0].monthlyAvailability['2026-12-01'],db.staff[0].monthlyAvailability['2026-12-01']);
 assert.ok(r.staff[0].monthlyAvailability['2026-09-01'].historySeed);
 assert.ok(seed.hasHistoryTest({...db,...r}));
 assert.throws(()=>seed.extendHistory({...db,...r},today),/已補入/);
});
test('200-dog shelter expansion preserves existing profiles, uses distinct ordinary names and obeys capacity and confirmed attendance',()=>{
 const base=fixture(),first=seed.build(base,today),old={...base,...first},history=seed.extendHistory(old,today),db={...old,...history},original=JSON.stringify(db);
 const r=seed.expandShelter(db,today);
 assert.equal(r.dogs.length,200);assert.equal(r.summary.added,192);assert.equal(JSON.stringify(db),original);
 assert.deepEqual(r.dogs.slice(0,8),db.dogs);assert.equal(new Set(r.dogs.map(d=>d.id)).size,200);
 assert.equal(new Set(r.dogs.map(d=>d.name)).size,200);assert.ok(r.dogs.slice(8).every(d=>!d.name.includes('測試')&&seed.testId(d.id)));
 assert.deepEqual(r.tasks.slice(0,db.tasks.length),db.tasks);assert.deepEqual(r.records.slice(0,db.records.length),db.records);
 assert.ok(r.summary.count>0);assert.ok(r.tasks.slice(db.tasks.length).every(t=>t.date<today&&t.note.includes('測試資料')));
 assert.equal(seed.expandShelter({...db,...r},today).summary.added,0);
 assert.throws(()=>seed.expandShelter({...db,history:['x'.repeat(650000)]},today),/安全容量/);
});
