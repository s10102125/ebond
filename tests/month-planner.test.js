'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {dateRange,plan,monday,cleanPreferences}=require('../public/month-planner');
const {validateTask}=require('../public/validation');
const {isCompanionship}=require('../public/care-priority');
const start='2027-01-01',end='2027-01-31',today='2026-12-25';
const makeStaff=(id,days,slots=['am','pm'],extra={})=>{const weeks={};for(const d of days){const k=monday(d);weeks[k]??={dates:[],slots:{}};weeks[k].dates.push(d);weeks[k].slots[d]=slots;}return {id,name:id,ability:'散步、室內遊戲、陪伴互動、嗅聞遊戲',weeklyAvailability:weeks,...extra};};
const dog=(id,extra={})=>({id,name:id,size:'小型犬',daysInterval:2,lastActivity:'2026-12-24',...extra});
const base=(dogs,staff,tasks=[])=>({startDate:start,dogs,staff,tasks,hours:{am:['09:30','12:00'],pm:['13:30','16:00']}});
test('calendar dates include leap February and reject invalid dates or oversized ranges',()=>{assert.equal(dateRange(start,end).length,31);assert.equal(dateRange('2028-02-01','2028-02-29').length,29);assert.throws(()=>dateRange('2027-02-30',end));assert.throws(()=>dateRange('2027-01-01','2027-02-01'));});
test('whole month generates repeated companionship across 5 weeks without old 100 cap; rerun adds no duplicates',()=>{
 const dogs=Array.from({length:8},(_,i)=>dog('d'+i)),staff=[makeStaff('s',dateRange(start,end)),makeStaff('s2',dateRange(start,end))],data=base(dogs,staff);
 const r=plan(data,end,today);assert.ok(r.tasks.length>100);assert.equal(r.tasks.at(-1).date,end);assert.equal(r.gaps.length,0);assert.ok(r.tasks.every(t=>isCompanionship(t.activity)));
 for(const d of dogs){const days=r.tasks.filter(t=>t.dogId===d.id).map(t=>t.date);assert.equal(days.length,16);assert.equal(new Set(days).size,days.length);assert.equal(days[0],start);}
 assert.equal(plan({...data,tasks:r.tasks.map(t=>({...t,status:'待開始'}))},end,today).tasks.length,0);
});
test('uses actual previously completed care and never backdates or replaces existing activities',()=>{
 const data={...base([dog('d',{lastActivity:'2027-01-15'})],[makeStaff('s',dateRange(start,end))],[{dogId:'d',staffId:'s',date:'2027-01-14',actualCareDate:'2027-01-15',activity:'陪伴互動',status:'已完成',minutes:20,shift:'am'},{dogId:'d',staffId:'s',date:'2027-01-17',activity:'陪伴互動',status:'待開始',minutes:20,shift:'am'}])};
 const r=plan(data,end,'2027-01-15');assert.ok(r.tasks.every(t=>t.date>='2027-01-19'));assert.equal(r.tasks[0].date,'2027-01-19');assert.equal(r.startDate,'2027-01-15');
});
test('unconfirmed days, leave, safety and capacity remain explicit gaps; no invented shifts',()=>{
 const days=dateRange(start,end),dogs=[dog('a',{daysInterval:1}),dog('b',{size:'大型犬',daysInterval:1})];
 const staff=[makeStaff('s',[start,'2027-01-02'],['am'],{sizes:['小型犬'],leaveStart:'2027-01-02',leaveEnd:'2027-01-03'})];
 const r=plan({...base(dogs,staff),hours:{am:['09:30','09:50'],pm:['13:30','16:00']}},end,today);assert.equal(r.tasks.length,1);assert.equal(r.tasks[0].date,start);assert.equal(r.tasks[0].shift,'am');assert.equal(r.tasks[0].dogId,'a');assert.equal(r.gaps.length,2);assert.equal(r.gaps.find(g=>g.dogId==='b').days,days.length);
 assert.equal(plan(base([dog('a')],[{id:'s',name:'s',shifts:[0,1,2,3,4,5,6]}]),end,today).tasks.length,0);
});
test('Gemini preference whitelist and cautious dogs cannot be forced into stimulating activities',()=>{
 const dogs=[dog('a',{attentionRequested:true,habit:'較膽小'}),dog('b',{habit:'喜歡嗅聞遊戲'})];
 const pref=cleanPreferences({preferences:[{dogId:'a',activity:'戶外散步',note:'戶外'},{dogId:'b',activity:'嗅聞遊戲',note:'依習慣'},{dogId:'no',activity:'沐浴清潔',note:'不相關'}]},dogs);
 const r=plan(base(dogs,[makeStaff('s',dateRange(start,end))]),end,today,pref);
 assert.equal(r.tasks.find(t=>t.dogId==='a').activity,'陪伴互動');assert.equal(r.tasks.find(t=>t.dogId==='b').activity,'嗅聞遊戲');assert.match(r.tasks.find(t=>t.dogId==='b').reason,/Gemini 建議/);assert.equal(pref.no,undefined);
});
test('every generated task meets normal validation and all daily shift capacities',()=>{
 const dogs=Array.from({length:20},(_,i)=>dog(String(i),{daysInterval:1})),staff=[makeStaff('s',dateRange(start,end))],data=base(dogs,staff);
 const r=plan(data,end,today);const existing=[];for(const t of r.tasks){assert.equal(validateTask(t,existing,staff,dogs,data.hours),'');existing.push(t);}
 assert.ok(r.gaps.length>0);assert.equal(r.tasks.filter(t=>t.date===start&&t.shift==='am').length,5);assert.equal(r.tasks.filter(t=>t.date===start&&t.shift==='pm').length,5);
});

test('calendar draft preview shows saved and proposed counts separately',()=>{const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),s=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8'),i=s.indexOf('function monthCalendar('),j=s.indexOf('function scheduleDraftMarkup(',i);const c=vm.createContext({aiDraft:{period:'month',endDate:end,tasks:[{date:start},{date:start}]},cloudAdmin:false,guestMode:false,today:'2026-12-25'});vm.runInContext(s.slice(i,j),c);const html=c.monthCalendar([start],[{date:start,status:'待開始'}]);assert.match(html,/1 項已排活動，2 項待確認草案/);assert.match(html,/草案 ＋2/);assert.match(html,/has-draft/);c.aiDraft=null;assert.doesNotMatch(c.monthCalendar([start],[]),/草案 ＋/);});

test('no confirmed attendance still produces recurring unsigned companionship plans for every dog',()=>{
 const dogs=[dog('a'),dog('b',{daysInterval:3,attentionRequested:true})],r=plan(base(dogs,[]),end,today);
 assert.equal(r.tasks.length,0);assert.equal(r.pending.length,27);
 assert.equal(r.pending.filter(t=>t.dogId==='a').length,16);
 assert.ok(r.pending.every(t=>!('staffId' in t)&&!('shift' in t)&&isCompanionship(t.activity)));
 assert.ok(r.pending.filter(t=>t.dogId==='b').every(t=>t.activity==='陪伴互動'));
 assert.match(r.pending[0].reason,/尚無可確認出勤/);
});
test('confirmed assignment replaces near-term tentative plan; pending remains separate and respects intervals',()=>{
 const dogs=[dog('a')],staff=[makeStaff('s',['2027-01-02','2027-01-10'])],r=plan(base(dogs,staff),end,today);
 assert.deepEqual(r.tasks.map(t=>t.date),['2027-01-02','2027-01-10']);
 assert.ok(!r.pending.some(t=>['2027-01-01','2027-01-02','2027-01-09','2027-01-10'].includes(t.date)));
 assert.ok(r.pending.length>0);assert.ok(r.pending.every(t=>!t.staffId));
 const p=plan(base([dog('a',{favoriteActivities:['嗅聞遊戲']})],[]),end,today,{a:{activity:'嗅聞遊戲',note:'依習慣'}});
 assert.equal(p.pending[0].activity,'嗅聞遊戲');assert.match(p.pending[0].reason,/Gemini 建議/);
});

test('dated retreat observations influence cautious-dog matching without inferring emotions',()=>{
 const planner=require('../public/month-planner');
 const date='2027-01-01',key=planner.monday(date),available={dates:[date],slots:{[date]:['am']}};
 const dogs=[{id:'dog',name:'Dog',habit:'膽小',daysInterval:2,lastActivity:'2026-12-20'}];
 const staff=['a','b'].map(id=>({id,name:id,ability:'陪伴安撫',weeklyAvailability:{[key]:available}}));
 const tasks=[{id:'prior-a',dogId:'dog',staffId:'a',date:'2026-12-20',actualCareDate:'2026-12-20',activity:'陪伴互動',status:'已完成',minutes:20,observationSignal:'主動退開'},{id:'prior-b',dogId:'dog',staffId:'b',date:'2026-12-20',actualCareDate:'2026-12-20',activity:'陪伴互動',status:'已完成',minutes:20,observationSignal:'保持距離'}];
 const r=planner.plan({startDate:date,dogs,staff,tasks},date,date);require('node:assert/strict').equal(r.tasks[0].staffId,'b');require('node:assert/strict').match(r.tasks[0].reason,/同犬既有完成紀錄/);
});
test('pending plans report concrete rejection reasons without weakening the matching safety gate',()=>{
 const no=plan(base([dog('a')],[]),start,today);assert.match(no.pending[0].blockers[0],/尚無可確認出勤/);
 const size=plan(base([dog('a',{size:'大型犬'})],[makeStaff('s',[start],['am'],{sizes:['小型犬']})]),start,today);assert.equal(size.tasks.length,0);assert.match(size.pending[0].blockers.join(),/犬型/);
 const capacity=plan({...base([dog('a')],[makeStaff('s',[start])]),hours:{am:['09:30','09:40'],pm:['13:30','13:40']}},start,today);assert.equal(capacity.tasks.length,0);assert.match(capacity.pending[0].blockers.join(),/時間超過/);
 const experience=plan(base([dog('a',{habit:'膽小'})],[makeStaff('s',[start],['am'],{ability:'散步'})]),start,today);assert.equal(experience.tasks.length,0);assert.match(experience.pending[0].blockers.join(),/陪伴經驗/);
});

test('normal companionship targets 30 minutes, short capacity or cautious needs remain explicit',()=>{
 const normal=plan(base([dog('normal')],[makeStaff('s',[start])]),start,today);
 assert.equal(normal.tasks[0].minutes,30);
 const short=plan({...base([dog('normal')],[makeStaff('s',[start],['am'])]),hours:{am:['09:30','09:50'],pm:['13:30','16:00']}},start,today);
 assert.equal(short.tasks[0].minutes,20);assert.match(short.tasks[0].reason,/班別容量不足30分鐘/);
 const cautious=plan(base([dog('quiet',{habit:'膽小'})],[makeStaff('s',[start])]),start,today);
 assert.equal(cautious.tasks[0].minutes,20);
});
