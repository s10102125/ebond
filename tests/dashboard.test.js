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
 const from=src.indexOf('function statistics(){'),to=src.indexOf('function avatarCropImageRect()',from);
 const context=vm.createContext({statsRange:7,today:'2026-12-07',guestMode:true,cloudReady:false,db:{dogs:[{id:'d',name:'<犬>',daysInterval:2}],tasks:[t('x','2026-12-03','已完成','2026-12-03')],records:[]},
 window:{EbondCareStats:require('../public/care-stats')},shift:(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10),
 safe:s=>String(s??'').replaceAll('<','&lt;').replaceAll('>','&gt;'),fmt:s=>s.slice(5),tagName:(_g,s)=>s,iconDog:()=>'<i></i>',button:(s,act)=>'<button data-action="'+act+'">'+s+'</button>',title:(a,b,c)=>'<h1>'+a+'</h1>'+c,
 bondWelfare:()=>({rows:[{id:'d',name:'<犬>',rank:1,attention:true,overdue:1,lastCare:'2026-12-03'}]}),
 bondPlanMetrics:()=>({total:0,active:0,completed:0,reviewed:0,unreviewed:0,followed:0,adjusted:0,notUsed:0})});
 vm.runInContext(src.slice(from,to),context);
 const html=context.statistics();a.match(html,/示範資料/);a.match(html,/1 \/ 4 天/);a.match(html,/目標紀錄缺口/);a.match(html,/data-stats-insight="d"/);a.match(html,/&lt;犬&gt;/);a.doesNotMatch(html,/<犬>/);a.doesNotMatch(html,/情緒改善率/);
 context.db.tasks=[];const empty=context.statistics();a.match(empty,/尚無陪伴任務或完成紀錄/);a.match(empty,/未有完成紀錄/);
});
