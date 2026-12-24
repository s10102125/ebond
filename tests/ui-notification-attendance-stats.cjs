const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const app=fs.readFileSync('public/app.js','utf8'),stats=require('../public/care-stats.js'),priority=require('../public/care-priority.js');
let count=0;const test=(name,fn)=>{fn();console.log('PASS',name);count++};
const take=(a,b)=>{const start=app.indexOf(a);assert.ok(start>=0,a);const end=app.indexOf(b,start+1);assert.ok(end>start,b);return app.slice(start,end);};
const storage=new Map(),today='2026-12-25',shift=(d,n)=>new Date(new Date(d+'T12:00:00Z').getTime()+86400000*n).toISOString().slice(0,10);
const dogs=[{id:'d1',name:'豆豆',daysInterval:2,lastCompanionship:'2026-12-20'},{id:'d2',name:'小白',daysInterval:3,lastCompanionship:'2026-12-25'}];
const tasks=[
 {id:'t1',dogId:'d1',staffId:'p1',date:'2026-12-20',actualCareDate:'2026-12-20',activity:'戶外散步',minutes:30,status:'已完成'},
 {id:'t2',dogId:'d1',staffId:'p1',date:'2026-12-20',actualCareDate:'2026-12-20',activity:'陪伴互動',minutes:20,status:'已完成'},
 {id:'t3',dogId:'d2',staffId:'p1',date:'2026-12-25',actualCareDate:'2026-12-25',activity:'陪伴互動',minutes:10,status:'已完成'},
 {id:'t4',dogId:'d1',staffId:'p1',date:'2026-12-25',actualCareDate:'2026-12-25',activity:'餵食',minutes:15,status:'已完成'},
 {id:'t5',dogId:'d2',staffId:'p1',date:'2026-12-27',activity:'陪伴互動',minutes:20,status:'待開始',shift:'am'},
 {id:'t6',dogId:'d2',staffId:'p1',date:'2026-12-05',actualCareDate:'2026-12-05',activity:'嗅聞遊戲',minutes:15,status:'已完成'},
 {id:'t7',dogId:'d1',staffId:'p1',date:'2026-12-25',activity:'陪伴互動',minutes:10,status:'已取消'}
];
const db={dogs,tasks,records:[{dogId:'d1',date:'2026-12-24',attentionSignal:'watch',note:'緊張'}],staff:[{id:'p1',name:'志工'}]};
let review=[{period:'2026-12-28',status:'approved',at:'2026-12-25',reason:''}];
const ctx=vm.createContext({console,today,shift,db,window:{EbondCarePriority:priority,EbondCareStats:stats},document:{addEventListener(){}},cloud:{uid:'user-a'},signedInAccount:{id:'a'},cloudAdmin:true,guestMode:false,cloudApplications:[{uid:'pending-a'}],localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},bondRead:()=>({}),bondSeries:()=>[],bondShift:()=>'',bondStamp:()=>'',bondInput:()=>({}),surveyNotice:()=> '提醒',surveyPerson:()=>db.staff[0],attendanceReviewNotices:()=>review,attendanceReviewKey:n=>n.period+'|'+n.at+'|'+n.status,attendanceReadKeys:()=>[],ebSystem:{bellRoomUnread:new Map([['team',2]]),roomUnread:new Map([['team',2]]),unread:2},priorities:()=>priority.review(db.dogs,db.tasks,db.records,today).filter(x=>x.overdue||x.needsSchedule),careReview:()=>priority.review(db.dogs,db.tasks,db.records,today),bondPlanMetrics:()=>({total:0,active:0,completed:0,reviewed:0,unreviewed:0,followed:0,adjusted:0,notUsed:0}),safe:v=>String(v??'').replace(/</g,'&lt;'),fmt:v=>v,title:(a,b,c)=>a+b+c,button:(label,action,cls,extra)=>'<button '+extra+'>'+label+'</button>',serviceProgress:(n,v)=>n+v});
vm.runInContext(take('function bellReadStorageKey(){','function updateReviewNotificationBadge(){')+take('function staffingTone(','function updateMonthPreview(')+take('let statsRange=7;','function avatarCropImageRect(){'),ctx);
const run=x=>vm.runInContext(x,ctx);
test('unknown availability not shortage',()=>assert.equal(run('staffingTone(0,2,10)'),'pending'));
test('confirmed shortage even if unknown staff attend',()=>assert.equal(run('staffingTone(0,3,2)'),'shortage'));
test('confirmed enough regardless of missing responses',()=>assert.equal(run('staffingTone(3,2,2)'),'enough'));
test('shift markup has separate state labels',()=>{let h=run('staffingShiftRows([3,0],2,1)');assert.match(h,/is-enough/);assert.match(h,/is-shortage/);assert.match(h,/不足/)});
test('initial notification includes application, survey, review, tasks and care',()=>{const ks=run('bellNoticeSnapshot().keys');for(const prefix of ['application:','survey:','review:','task:','care:'])assert.ok(ks.some(k=>k.startsWith(prefix)),prefix)});
test('opening notice marks all visible and clears bell chat only',()=>{run('markBellRead()');assert.equal(run('bellNoticeSnapshot().keys.filter(k=>!bellReadKeys().has(k)).length'),0);assert.equal(run('ebSystem.bellRoomUnread.size'),0);assert.equal(run('ebSystem.roomUnread.get("team")'),2)});
test('new application becomes unread after opening',()=>{run('cloudApplications.push({uid:"pending-b"})');assert.equal(run('bellNoticeSnapshot().keys.filter(k=>!bellReadKeys().has(k)).length'),1)});
test('account-scoped read ledger',()=>{run('cloud.uid="user-b"');assert.equal(run('bellReadKeys().size'),0);run('cloud.uid="user-a"');assert.ok(run('bellReadKeys().size')>0)});
test('7-day stats exclude feeding from companionship, deduplicate dates',()=>{const h=run('statistics()');assert.match(h,/實際陪伴<\/span><strong>3/);assert.match(h,/陪伴時數<\/span><strong>1.0/);assert.match(h,/1 \/ 4 天/);assert.match(h,/優先關注/);assert.match(h,/近 7 天/)});
test('30-day stats include actual older completed activity',()=>{const h=run('statsRange=30;statistics()');assert.match(h,/實際陪伴<\/span><strong>4/);assert.match(h,/近 30 天/);assert.match(h,/aria-pressed="true" class="tab active" data-stats-range="30"/)});
test('90-day range and prior period labels',()=>{const h=run('statsRange=90;statistics()');assert.match(h,/比較相鄰的兩個 90 天/);assert.match(h,/近七週照護完成率/)});
test('empty statistics rendering safe',()=>{const h=run('db.dogs=[];db.tasks=[];statistics()');assert.match(h,/目前沒有犬隻資料/);assert.doesNotMatch(h,/NaN|Infinity/)});
console.log(count+' regression checks passed');
