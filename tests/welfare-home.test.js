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
 const c=fixture({bondRead:()=>({current,past:[{day:'2026-12-20',plan:'上次計畫'}]}),bondInput:()=>input,bondStamp:()=> 'current',bondPlanOffer:()=>'',safe:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')});
 vm.runInContext(section('function bondReport(','function bondDisplay('),c);
 const result=c.bondReport({});
 assert.match(result,/Gemini 分析/);assert.match(result,/下次陪伴計畫/);assert.match(result,/2026-12-24/);
 assert.match(result,/&lt;unsafe&gt; &amp; observed/);assert.doesNotMatch(result,/<unsafe>/);
 assert.match(result,/並非每項結論的逐句引用/);assert.match(result,/歷次陪伴計畫/);
 current.stamp='stale';assert.doesNotMatch(c.bondReport({}),/上次計畫|Gemini 分析/);
});
test('home remains usable for no dog and shows real aggregate, not fabricated achievement',()=>{
 const dogs=[{...d('a',3,2),name:'旺旺',lastCare:'2026-12-22'},{...d('b',null,2),name:'豆豆'}];
 const c=fixture({withCareReadScope:fn=>fn(),careReview:()=>dogs,bondShift:()=>'',bondSeries:()=>[],guestMode:true,cloud:null,db:{dogs,tasks:[]},today:'2026-12-25',shift:()=> '2026-12-19',window:{EbondCareStats:{summarize:()=>({dogsMeetingFrequency:0})}},safe:String,iconDog:()=>'',bondBody:x=>x.name});
 vm.runInContext(section('let bondSelection=','function bondHistory('),c);
 const html=c.bondPanel();
 assert.match(html,/需關注 2 隻/);assert.match(html,/<details class="glass panel bond-selected"/);assert.doesNotMatch(html,/近 7 天頻率達成|bond-welfare-grid/);assert.match(html,/尚無陪伴日期/);
 assert.match(html,/data-bond-select="a" data-attention="true" aria-pressed="true"/);
 dogs.push({...d('c',0,2),name:'三'},{...d('d',0,2),name:'四'},{...d('e',0,2),name:'五'});const more=c.bondPanel();
 assert.equal((more.match(/data-bond-select="/g)||[]).length,3);assert.match(more,/1–3 隻，共 5 隻/);assert.doesNotMatch(more,/data-bond-select="e"/);
 const next=vm.runInContext("attentionPageState.home=1;bondSelection='';bondPanel()",c);
 assert.match(next,/4–5 隻，共 5 隻/);assert.match(next,/data-bond-select="e"/);assert.equal((next.match(/data-bond-select="/g)||[]).length,2);
 dogs.splice(0,dogs.length,...Array.from({length:1000},(_,i)=>({...d('dog'+i,0,2),name:'犬'+i})));
 const last=vm.runInContext("bondSelection='dog999';bondPanel()",c);
 assert.match(last,/1000–1000 隻，共 1000 隻/);assert.match(last,/data-bond-select="dog999" data-attention="false" aria-pressed="true"/);
 assert.equal((last.match(/data-bond-select="/g)||[]).length,1);assert.match(last,/334 \/ 334/);
 const scheduled=c.attentionPage(dogs,'schedule');assert.equal(scheduled.page,0);assert.equal(scheduled.rows.length,3);
 c.guestMode=false;c.cloud={uid:'other'};const newAccount=c.bondPanel();assert.match(newAccount,/1–3 隻，共 1000 隻/);
 dogs.length=0;assert.match(c.bondPanel(),/先建立犬隻資料/);
});

test('plan outcomes only count dated completion with explicit observation, not adoption alone',()=>{
 const c=fixture();
 vm.runInContext(section('const bondOutcomes=','document.addEventListener(\'click\',e=>{\n const b=e.target.closest(\'[data-bond-adopt]\')'),c);
 const base={companionPlan:'安靜陪伴',companionPlanDate:'2026-12-24',companionPlanSource:'gemini',companionPlanBaseline:'先前保持距離'};
 const done={...base,status:'已完成',actualCareDate:'2026-12-25',companionPlanResultDate:'2026-12-25',companionPlanOutcome:'adjusted',note:'改用室內陪伴，紀錄牠主動靠近'};
 const r=c.bondPlanMetrics([{...base,status:'待開始'},done,{...done,note:''},{...done,actualCareDate:'2026-12-23'},{...done,companionPlanOutcome:'not_used',note:'狗狗退開，先停止'},{status:'已完成'}],'2026-12-25');
 assert.equal(r.total,5);assert.equal(r.active,1);assert.equal(r.completed,3);assert.equal(r.reviewed,2);assert.equal(r.adjusted,1);assert.equal(r.notUsed,1);assert.equal(r.unreviewed,1);
 assert.equal(c.bondPlanOutcome({...done,status:'延期'},'2026-12-25'),'');
 assert.equal(c.bondPlanOutcome({...done,actualCareDate:'2026-12-26',companionPlanResultDate:'2026-12-26'},'2026-12-25'),'');
 assert.match(c.bondPlanHistoryNote(done,'2026-12-25'),/依現場調整/);
 assert.doesNotMatch(c.bondPlanHistoryNote({...done,status:'待開始'},'2026-12-25'),/已採用陪伴計畫/);
});
test('backup round-trip preserves plan, baseline, and dated execution result, rejects invalid outcome',()=>{
 const backup=require('../public/backup-data');
 const task={id:'t',dogId:'d',staffId:'s',date:'2026-12-25',shift:'pm',minutes:20,activity:'陪伴互動',status:'已完成',note:'保持距離，主動停止',actualCareDate:'2026-12-25',actualMinutes:12,companionPlan:'安靜陪伴',companionPlanDate:'2026-12-24',companionPlanSource:'gemini',companionPlanBaseline:'先前的觀察',companionPlanOutcome:'adjusted',companionPlanResultDate:'2026-12-25'};
 const data={user:{name:'測試',role:'志工'},dogs:[],staff:[],tasks:[task],records:[]};
 const restored=backup.clean(backup.pack(data)).tasks[0];
 assert.equal(restored.companionPlan,task.companionPlan);assert.equal(restored.companionPlanOutcome,'adjusted');assert.equal(restored.actualMinutes,12);assert.equal(restored.companionPlanBaseline,'先前的觀察');
 assert.throws(()=>backup.clean({...data,tasks:[{...task,companionPlanResultDate:'2026-12-23'}]}),/陪伴計畫回報格式不正確/);
});

test('plan offer only lists eligible unplanned companionship tasks',()=>{
 const task={id:'pending',dogId:'x',staffId:'me',date:'2026-12-25',status:'待開始',activity:'陪伴互動'};
 const ctx=fixture({db:{tasks:[task,{...task,id:'other',staffId:'other'},{...task,id:'done',status:'已完成'},{...task,id:'feeding',activity:'餵食照護'},{...task,id:'past',date:'2026-12-24'},{...task,id:'existing',companionPlan:'old',companionPlanDate:'2026-12-24'}]},today:'2026-12-25',guestMode:false,cloudReady:true,cloudAdmin:false,cloudDirty:0,cloudConflict:false,myStaffId:()=> 'me',window:{EbondCarePriority:{isCompanionship:a=>a==='陪伴互動'}},tagName:(k,v)=>v,staff:()=>({name:'志工'}),safe:String});
 vm.runInContext(section('const bondOutcomes=','document.addEventListener(\'click\',e=>{\n const b=e.target.closest(\'[data-bond-adopt]\')'),ctx);
 const offer=ctx.bondPlanOffer({id:'x'},'gemini');
 assert.match(offer,/value="pending"/);assert.doesNotMatch(offer,/value="(other|done|feeding|past|existing)"/);
 assert.match(offer,/確認採用到任務/);
 ctx.cloudConflict=true;assert.equal(ctx.bondPlanOffer({id:'x'},'gemini'),'');
});

test('home restores visual overview with only eligible companionship tasks and retained handoff',()=>{const tasks=[{id:'a',activity:'陪伴互動',status:'已完成',dogId:'d',date:'2026-12-25'},{id:'b',activity:'戶外散步',status:'待開始',dogId:'e',date:'2026-12-25'},{id:'c',activity:'洗澡',status:'待開始',dogId:'f',date:'2026-12-25'},{id:'d',activity:'陪伴互動',status:'已取消',dogId:'g',date:'2026-12-25'}];const c=vm.createContext({planned:()=>tasks,scope:'全所任務',filter:'全部',homeHeading:()=>'<header>今日</header>',bondPanel:html=>'<section>需要多一點關心'+html+'</section>',guestMode:true,taskTable:a=>'<table>'+a.map(t=>t.activity).join(',')+'</table>',db:{demo:true,tasks},today:'2026-12-25',weekDays:()=>['2026-12-25'],window:{EbondCarePriority:{isCompanionship:a=>['陪伴互動','戶外散步'].includes(a)}}});vm.runInContext(section('function home(){','function legacyManager('),c);const html=c.home();assert.match(html,/需要多一點關心/);assert.match(html,/今日陪伴任務/);assert.match(html,/data-open-handoff/);assert.match(html,/查看全部任務/);assert.match(html,/grid-summary/);assert.match(html,/本週陪伴活動安排/);assert.match(html,/全部 2/);assert.match(html,/已完成 1/);assert.match(html,/<table>陪伴互動,戶外散步<\/table>/);assert.doesNotMatch(html,/洗澡/);});

test('home date and local clock are concise; weather is real or explicitly unavailable, never fabricated',()=>{
 const clock={textContent:'08:03',dateTime:'08:03'},weather={innerHTML:''};
 const c=vm.createContext({Date,document:{querySelector:s=>s==='[data-home-clock]'?clock:weather},today:'2026-12-26',localISO:()=> '2026-12-26',db:{user:{name:'<測試>'}},guestMode:true,safe:s=>String(s??'').replaceAll('<','&lt;').replaceAll('>','&gt;')});
 vm.runInContext(section('let homeWeatherCache=','async function refreshHomeWeather()'),c);
 vm.runInContext(section('function homeHeading(){','function home(){'),c);
 const html=c.homeHeading();assert.match(html,/12<span>月<\/span>26<span>日<\/span>/);assert.match(html,/星期六/);assert.match(html,/data-home-clock/);assert.match(html,/示範不讀取即時天氣/);assert.match(html,/&lt;測試&gt;/);assert.doesNotMatch(html,/week-dots|本週第/);
 assert.equal(c.homeClockValue(new Date(2026,11,26,8,4)),'08:04');c.paintHomeClock(new Date(2026,11,26,8,4));assert.equal(clock.textContent,'08:04');assert.equal(clock.dateTime,'08:04');
 assert.match(c.homeWeatherMarkup({temperature:19.6,description:'小雨'},false),/20°C/);assert.match(c.homeWeatherMarkup({temperature:19.6,description:'小雨'},false),/home-weather-icon rain/);
 assert.match(c.homeWeatherMarkup({temperature:19.6,description:'晴'},true),/示範不讀取即時天氣/);assert.doesNotMatch(c.homeWeatherMarkup({temperature:19.6,description:'晴'},true),/20°C/);
 assert.match(c.homeWeatherMarkup({error:'天氣暫時無法取得'},false),/天氣暫時無法取得/);assert.doesNotMatch(c.homeWeatherMarkup({temperature:null},false),/0°C|NaN/);
});
