'use strict';
const {test}=require('node:test');const a=require('node:assert/strict');
const {dashboard}=require('../public/care-stats');
const dog={id:'d',daysInterval:2};
const t=(id,date,status,actualCareDate,extra={})=>({id,dogId:'d',date,status,activity:'陪伴互動',actualCareDate,...extra});
test('only explicitly dated completion counts; legacy inferred dates and uncompleted tasks are separate',()=>{
 const items=[t('a','2026-12-01','已完成','2026-12-02',{minutes:30,actualMinutes:12}),t('b','2026-12-02','已完成','2026-12-02',{minutes:25}),t('c','2026-12-03','已完成'),t('d','2026-12-04','已取消'),t('e','2026-12-05','延期'),t('f','2026-12-05','待開始'),t('g','2026-12-04','已完成','2026-12-04',{activity:'餵食照護'})];
 const r=dashboard([dog],items,[],'2026-12-01','2026-12-07');
 a.equal(r.actual.length,2);a.equal(r.legacy.length,1);a.equal(r.frequency[0].count,1);a.equal(r.frequency[0].legacy,1);a.equal(r.frequency[0].missing,3);a.equal(r.frequency[0].explicitlyMissed,2);a.equal(r.minutes,12);a.equal(r.minutesRecorded,1);a.equal(r.trend.reduce((n,t)=>n+t.count,0),1);a.equal(r.types.reduce((n,t)=>n+t.rows.length,0),2);
});
test('record save date is not actual companionship date; record actual date and duration must be linked',()=>{
 const items=[t('a','2026-12-01','已完成'),t('b','2026-12-03','已完成')];
 const records=[{taskId:'a',dogId:'d',status:'已完成',date:'2026-12-07',actualCareDate:'2026-12-04',actualMinutes:18},{taskId:'b',dogId:'d',status:'已完成',date:'2026-12-07',actualMinutes:25}];
 const r=dashboard([dog],items,records,'2026-12-01','2026-12-07');
 a.equal(r.actual[0].date,'2026-12-04');a.equal(r.minutes,18);a.equal(r.legacy.length,1);
});
test('no data, no dog, zero completed with canceled activity, and 90-day trend buckets',()=>{
 const empty=dashboard([dog],[],[],'2026-10-01','2026-12-29');a.equal(empty.actual.length,0);a.equal(empty.scheduled,0);a.equal(empty.trend.length,6);a.equal(empty.trend.every(t=>t.planned===0&&t.count===0),true);
 const missed=dashboard([dog],[t('x','2026-12-02','已取消')],[],'2026-12-01','2026-12-07');a.equal(missed.frequency[0].explicitlyMissed,1);a.equal(missed.frequency[0].count,0);
 a.equal(dashboard([],[],[],'2026-12-01','2026-12-07').frequency.length,0);
});
test('render dashboard from task data, escape dog name, provide drilldown, distinguish demo and empty data',()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const src=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
 const from=src.indexOf('function planMetricsMarkup('),to=src.indexOf('function avatarCropImageRect()',from);
 const context=vm.createContext({statsRange:7,today:'2026-12-07',guestMode:true,cloudReady:false,db:{dogs:[{id:'d',name:'<犬>',daysInterval:2}],tasks:[t('x','2026-12-03','已完成','2026-12-03')],records:[]},
 window:{EbondCareStats:require('../public/care-stats')},shift:(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10),
 safe:s=>String(s??'').replaceAll('<','&lt;').replaceAll('>','&gt;'),fmt:s=>s.slice(5),tagName:(_g,s)=>s,iconDog:()=>'<i></i>',button:(s,act)=>'<button data-action="'+act+'">'+s+'</button>',title:(a,b,c)=>'<h1>'+a+'</h1>'+c,
 bondWelfare:()=>({rows:[{id:'d',name:'<犬>',rank:1,attention:true,overdue:1,lastCare:'2026-12-03'}]}),
 bondPlanMetrics:()=>({total:0,active:0,completed:0,reviewed:0,unreviewed:0,followed:0,adjusted:0,notUsed:0})});
 vm.runInContext(src.slice(src.indexOf("function trendChartMarkup("),src.indexOf("function selectTrendBucket(")),context);
 vm.runInContext(src.slice(from,to),context);
 const html=context.statistics();a.doesNotMatch(html,/eb-stats-source|展示紀錄 · 非實地成果|示範資料 · 非真實場域成果/);a.match(src,/sampleDisclosure\.textContent=guestMode\|\|db\.demo\?'示範資料'/);a.match(html,/1 \/ 4 天/);a.match(html,/目標紀錄缺口/);a.match(html,/data-stats-insight="d"/);a.match(html,/&lt;犬&gt;/);a.doesNotMatch(html,/<犬>/);a.doesNotMatch(html,/情緒改善率/);a.match(html,/尚無已採用的陪伴計畫/);
 const populated=context.planMetricsMarkup({total:5,active:2,completed:3,reviewed:2,unreviewed:1,followed:1,adjusted:1,notUsed:0});a.match(populated,/60%/);a.match(populated,/40%/);a.match(populated,/完成待補回報<\/span><b>1 項/);a.match(populated,/依現場調整/);a.doesNotMatch(populated,/尚無已採用的陪伴計畫/);
 const pending=context.planMetricsMarkup({total:1,active:1,completed:0,reviewed:0,unreviewed:0,followed:0,adjusted:0,notUsed:0});a.match(pending,/尚無可核對的回報/);
 context.db.tasks=[];const empty=context.statistics();a.match(empty,/尚無陪伴任務或完成紀錄/);a.match(empty,/0 \/ 4 天/);
 // 1,000 dogs must not generate 1,000 list elements or a duplicate priority list.
 context.db.dogs=Array.from({length:1000},(_,i)=>({id:'d'+i,name:'犬隻 '+String(i).padStart(4,'0'),daysInterval:2}));
 context.db.tasks=context.db.dogs.map(d=>({...t(d.id,'2026-12-03','已完成','2026-12-03'),dogId:d.id}));
 context.bondWelfare=()=>({rows:context.db.dogs.map((d,i)=>({...d,rank:i<500?1:5,attention:i<500,overdue:i<500?1:0,lastCare:'2026-12-03'}))});
 const large=context.statistics();a.equal((large.match(/class="eb-chart-dog" name=/g)||[]).length,10);
 a.match(large,/1000 項/);a.match(large,/1000 \/ 1000/);a.match(large,/優先關注 500 隻/);a.match(large,/1 \/ 100/);
 a.doesNotMatch(large,/class="glass panel eb-chart-priority"/);
 const tail=vm.runInContext('statsListState.page=99;statistics()',context);
 a.equal((tail.match(/class="eb-chart-dog" name=/g)||[]).length,10);a.match(tail,/第 991–1000 隻，共 1000 隻/);a.match(tail,/data-dog="d999"/);
 const filtered=vm.runInContext('statsListState.priority=true;statsListState.page=0;statistics()',context);
 a.match(filtered,/1 \/ 50/);a.match(filtered,/1000 \/ 1000/);
 const searched=vm.runInContext('statsListState.priority=false;statsListState.query="0999";statistics()',context);
 a.equal((searched.match(/class="eb-chart-dog" name=/g)||[]).length,1);a.match(searched,/data-dog="d999"/);a.match(searched,/1000 \/ 1000/);
 const absent=vm.runInContext('statsListState.query="不存在";statistics()',context);a.match(absent,/沒有符合篩選條件的犬隻/);a.doesNotMatch(absent,/NaN|Infinity/);

});

const {completedActivities}=require('../public/care-stats');
const rec=(id,taskId,actualCareDate,extra={})=>({id,taskId,dogId:'d',activity:'陪伴互動',status:'已完成',date:'2026-12-07',actualCareDate,...extra});
test('orphan and task-less dated histories count, revisions and duplicate IDs dedupe, dog-days dedupe separately',()=>{
 const tasks=[t('a','2026-12-01','已完成','2026-12-02',{actualMinutes:12}),t('other','2026-12-02','已完成','2026-12-02')];
 const records=[rec('a1','a','2026-12-02',{actualMinutes:12}),rec('o1','gone','2026-12-03',{actualMinutes:10,savedAt:'2026-12-06T00:00:00Z'}),rec('o2','gone','2026-12-04',{actualMinutes:22,savedAt:'2026-12-07T00:00:00Z'}),rec('standalone',null,'2026-12-04',{actualMinutes:8}),rec('standalone',null,'2026-12-04',{actualMinutes:8}),rec('out',null,'2026-11-30'),rec('feeding',null,'2026-12-04',{activity:'餵食照護'}),rec('unknown',null,'2026-12-04',{dogId:'gone-dog'})];
 const d=dashboard([dog],tasks,records,'2026-12-01','2026-12-07');
 a.equal(d.actual.length,4);a.equal(d.frequency[0].count,2);a.equal(d.minutes,42);a.equal(d.minutesRecorded,3);a.equal(d.trend.reduce((n,x)=>n+x.count,0),2);a.equal(d.types.reduce((n,x)=>n+x.rows.length,0),4);
});
test('current task revocations and orphan history reversal prevent resurrection; a later valid re-completion is counted',()=>{
 const tasks=['待開始','進行中','延期','已延期','已取消','取消'].map((status,i)=>t('rev'+i,'2026-12-02',status));
 const old=tasks.map((task,i)=>rec('old'+i,task.id,'2026-12-02'));
 const records=[...old,rec('a','gone','2026-12-03',{savedAt:'2026-12-06T00:00:00Z'}),rec('b','gone',undefined,{status:'延期',savedAt:'2026-12-07T00:00:00Z',note:'狀態變更：已完成 → 延期'}),rec('stand',null,'2026-12-03',{savedAt:'2026-12-06T00:00:00Z'}),rec('stand',null,undefined,{status:'已取消',savedAt:'2026-12-07T00:00:00Z'})];
 a.equal(dashboard([dog],tasks,records,'2026-12-01','2026-12-07').actual.length,0);
 records.push(rec('c','gone','2026-12-05',{savedAt:'2026-12-07T01:00:00Z'}));
 a.deepEqual(dashboard([dog],tasks,records,'2026-12-01','2026-12-07').actual.map(v=>v.date),['2026-12-05']);
});
test('unconfirmed dates remain review-only, no report timestamp or mismatched identity supplies a completion',()=>{
 const tasks=[t('a','2026-12-01','已完成'),t('b','2026-12-02','已完成','2026-12-03',{actualMinutes:14}),t('future','2026-12-02','已完成','2026-12-08')];
 const records=[rec('wrong','a','2026-12-04',{dogId:'other'}),rec('b','b','2026-12-04',{actualMinutes:66}),rec('legacy',null,undefined,{taskDate:'2026-12-05',actualMinutes:50}),rec('unknown',null,undefined),rec('bad',null,'2026-02-30',{date:'2026-12-03'}),rec('date-only','orphan','2026-12-06',{date:undefined,savedAt:undefined,actualMinutes:7})];
 const d=dashboard([dog],tasks,records,'2026-12-01','2026-12-07');
 a.deepEqual(d.actual.map(x=>x.date),['2026-12-06','2026-12-03']);a.equal(d.minutes,21);a.equal(d.frequency[0].legacy,2);a.equal(d.frequency[0].undated,2);a.equal(d.legacy.length,4);a.ok(d.legacy.every(x=>x.date===''&&x.minutes===null));
 a.equal(d.trend.reduce((n,x)=>n+x.legacy,0),2);
});
test('insight and statistics share canonical verified activity counts, and priority uses historical actual date not report date',()=>{
 const vm=require('node:vm'),fs=require('node:fs');const src=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
 const tasks=[t('a','2026-12-01','已完成','2026-12-02',{actualMinutes:12}),t('b','2026-12-03','待開始')];
 const records=[rec('same','a','2026-12-02'),rec('history','deleted','2026-12-05',{actualMinutes:18,note:'【反應：保持距離】安靜陪伴'}),rec('old','b','2026-12-06'),rec('legacy',null,undefined,{note:'舊筆記'}),rec('other',null,'2026-12-01',{activity:'餵食照護'})];
 const priority=require('../public/care-priority'),stats=require('../public/care-stats');
 const context=vm.createContext({db:{tasks,records},today:'2026-12-07',window:{EbondCareStats:stats,EbondCarePriority:priority},tagName:(_,v)=>v,bondPlanHistoryNote:t=>t.note||''});
 for(const [start,end] of [['function bondCareRows(d){','const bondTopics='],['function bondSeries(d){','function bondShift('],['function bondHistory(d,skip,limit=6){','function bondBody(']])vm.runInContext(src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start))),context);
 const dashboardRows=stats.dashboard([dog],tasks,records,'2026-12-01','2026-12-07');
 const insight=context.bondCareRows(dog).filter(v=>v.completed&&priority.isCompanionship(v.activity));
 a.equal(insight.length,dashboardRows.actual.length);a.equal(insight.reduce((n,v)=>n+(v.actual||0),0),dashboardRows.minutes);
 a.equal(context.bondSeries(dog).length,2);a.equal(context.bondHistory(dog)[0].date,'2026-12-05');a.equal(priority.review([dog],tasks,records,'2026-12-07')[0].lastCare,'2026-12-05');
});
test('schedule evidence includes dated orphan today but not undated/revoked history; does not change original shared tasks',()=>{
 const vm=require('node:vm'),fs=require('node:fs');const src=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
 const tasks=[t('a','2026-12-01','已完成'),t('rev','2026-12-07','待開始')];
 const records=[rec('linked','a','2026-12-02'),rec('orphan','deleted','2026-12-07',{note:'【反應：主動退開】'}),rec('old','rev','2026-12-07'),rec('no-date',null,undefined)];
 const original=JSON.stringify([tasks,records]),stats=require('../public/care-stats'),priority=require('../public/care-priority');
 const context=vm.createContext({window:{EbondCareStats:stats,EbondCarePriority:priority}});
 vm.runInContext(src.slice(src.indexOf('function scheduleEvidence('),src.indexOf('function scheduleInput(')),context);
 const e=context.scheduleEvidence(tasks,records,'2026-12-07');
 a.equal(e.length,3);a.equal(e[0].actualCareDate,'2026-12-02');a.equal(e[1].actualCareDate,undefined);a.equal(e[2].actualCareDate,'2026-12-07');a.equal(e[2].minutes,0);a.equal(e[2].staffId,'');a.equal(e[2].observationSignal,'主動退開');a.equal(JSON.stringify([tasks,records]),original);
 const date='2026-12-07',planner=require('../public/month-planner'),p={id:'s',ability:'陪伴',weeklyAvailability:{[planner.monday(date)]:{dates:[date],slots:{[date]:['am']}}}};
 a.match(planner.validateSuggestion({dogId:'d',staffId:'s',date,shift:'am',activity:'陪伴互動',minutes:20},[e[2]],[p],[dog],undefined,date),/當日已有/);
});

test('the original glass material is retained while adding only statistics controls',()=>{
 const css=require('node:fs').readFileSync(require.resolve('../public/styles.css'),'utf8');
 a.match(css,/--eb-glass-surface: rgba\(255,255,255,\.67\)/);
 a.match(css,/--eb-glass-backdrop: #f7f4ee/);
 a.doesNotMatch(css,/(?:linear|radial|conic)-gradient\(/);
 a.match(css,/--eb-glass-filter: blur\(18px\) saturate\(145%\)/);
 a.match(css,/--eb-glass-radius: 20px/);
 a.doesNotMatch(css,/Task-first product styling|Task-first interaction styling/);
});
