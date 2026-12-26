'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const planner=require('../public/month-planner');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
function fixture(){
 const c=vm.createContext({window:{EbondMonthPlanner:planner},guestMode:true,cloudAdmin:false,cloudReady:false,cloudConflict:false,cloudSession:1,safe:v=>String(v??''),slotLabel:x=>x==='am'?'上午':'下午',tagName:(_,x)=>x});
 const first=source.indexOf('let rehearsalDraft=null;'),last=source.indexOf("document.addEventListener('click',e=>{\n const button=e.target.closest('[data-rehearsal-start],[data-rehearsal-clear]')",first);assert.ok(first>=0&&last>first);
 vm.runInContext(source.slice(first,last),c);
 return c;
}
test('rehearsal includes the full roster, preserves real data and respects leave and safety',()=>{
 const c=fixture(),days=planner.dateRange('2026-12-01','2026-12-31'),people=Array.from({length:10},(_,i)=>({id:'p'+i,name:'人員'+i,ability:'陪伴互動',status:i===9?'暫停服務':'服務中',weeklyAvailability:{real:'do not modify'},...(i===0?{leaveStart:'2026-12-01',leaveEnd:'2026-12-05'}:{})})),dogs=[{id:'d',name:'狗狗',habit:'膽小',daysInterval:1,lastActivity:'2026-12-25'}],hours={am:['09:00','12:00'],pm:['13:00','16:00']};
 const snapshot=JSON.stringify({people,dogs}),draft=c.buildMonthRehearsal(people,dogs,days,hours,planner);
 assert.equal(draft.roster.length,10);assert.equal(draft.roster[9].availability.length,0);assert.equal(draft.roster[0].availability.some(a=>a.date<='2026-12-05'),false);
 assert.ok(draft.roster.slice(0,9).every(p=>p.availability.length>0));assert.equal(JSON.stringify({people,dogs}),snapshot);
 assert.ok(draft.planned.tasks.length>0);assert.ok(draft.planned.tasks.every(t=>t.activity==='陪伴互動'&&t.staffId!=='p9'));
 assert.equal(draft.planned.startDate,days[0]);assert.equal(draft.planned.endDate,days.at(-1));
 c.draft=draft;vm.runInContext('rehearsalDraft={...draft,session:cloudSession}',c);
 const html=c.rehearsalMarkup();assert.match(html,/虛構測試資料/);assert.match(html,/清除測試草案/);assert.doesNotMatch(html,/apply-ai|確認加入|已完成/);
 c.cloudSession=2;assert.equal(c.rehearsalMarkup(),'');
});
