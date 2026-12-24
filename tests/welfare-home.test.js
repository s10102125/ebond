'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
function section(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a);
 assert.ok(a>=0&&b>a,'app section exists: '+start);
 return source.slice(a,b);
}
function fixture(extra={}){
 const c=vm.createContext({...extra});
 vm.runInContext(section('function bondTriage(','let bondSelection='),c);
 return c;
}
const d=(id,days,interval,observation=null)=>({id,days,daysInterval:interval,overdue:days==null?0:Math.max(0,days-interval),observation});
test('welfare flags due, overdue, missing and new observations without double-counting',()=>{
 const c=fixture();
 const r=c.bondTriage([d('unknown',null,2),d('ok',0,2),d('late',5,2),d('due',2,2),d('observed',0,2),d('urgent',4,2,{date:'2026-12-24'})],['observed']);
 assert.equal(r.attention,5);assert.equal(r.overdue,2);assert.equal(r.dueToday,1);assert.equal(r.unknown,1);assert.equal(r.observed,2);
 assert.equal(Array.from(r.rows,x=>x.id).join(','),'urgent,late,observed,due,unknown,ok');
 assert.equal(r.rows.find(x=>x.id==='unknown').due,false);
});
test('missing date never classified as overdue and empty data produces zero counts',()=>{
 const c=fixture();
 const r=c.bondTriage([d('unknown',null,2)]);
 assert.equal(r.overdue,0);assert.equal(r.dueToday,0);assert.equal(r.unknown,1);
 assert.equal(c.bondTriage([]).attention,0);
});
test('report shows actual model input, plan, and distinction between summary and source',()=>{
 const input={history:[{date:'2026-12-24',activity:'陪伴互動',note:'<unsafe> & observed'}]};
 const current={stamp:'current',day:'2026-12-25',count:1,parts:['依據','變化','計畫','交班'],portrait:'長期'};
 const c=fixture({bondRead:()=>({current,past:[{day:'2026-12-20',plan:'上次計畫'}]}),bondInput:()=>input,bondStamp:()=> 'current',safe:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')});
 vm.runInContext(section('function bondReport(','function bondDisplay('),c);
 const result=c.bondReport({});
 assert.match(result,/Gemini 分析/);assert.match(result,/下次陪伴計畫/);assert.match(result,/2026-12-24/);
 assert.match(result,/&lt;unsafe&gt; &amp; observed/);assert.doesNotMatch(result,/<unsafe>/);
 assert.match(result,/並非每項結論的逐句引用/);assert.match(result,/歷次陪伴計畫/);
 current.stamp='stale';assert.doesNotMatch(c.bondReport({}),/上次計畫|Gemini 分析/);
});
test('home remains usable for no dog and shows real aggregate, not fabricated achievement',()=>{
 const dogs=[{...d('a',3,2),name:'旺旺',lastCare:'2026-12-22'},{...d('b',null,2),name:'豆豆'}];
 const c=fixture({careReview:()=>dogs,bondShift:()=>'',bondSeries:()=>[],guestMode:true,cloud:null,db:{dogs,tasks:[]},today:'2026-12-25',shift:()=> '2026-12-19',window:{EbondCareStats:{summarize:()=>({dogsMeetingFrequency:0})}},safe:String,iconDog:()=>'',bondBody:x=>x.name});
 vm.runInContext(section('let bondSelection=','function bondHistory('),c);
 const html=c.bondPanel();
 assert.match(html,/2 \/ 2 隻/);assert.match(html,/近 7 天頻率達成/);assert.match(html,/0 \/ 2 隻/);assert.match(html,/缺紀錄/);
 assert.match(html,/data-bond-select="a" data-attention="true" aria-pressed="true"/);
 dogs.length=0;assert.match(c.bondPanel(),/先建立犬隻資料/);
});
