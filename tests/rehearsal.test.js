'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const planner=require('../public/month-planner');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
const start=source.indexOf('function shiftPickerMonth('),end=source.indexOf("document.addEventListener('click',e=>{",start);
const context=vm.createContext({window:{EbondMonthPlanner:planner},today:'2026-12-26',monthDays:key=>planner.dateRange(key,key.slice(0,7)+'-'+new Date(Date.UTC(Number(key.slice(0,4)),Number(key.slice(5,7)),0)).getUTCDate()),shift:(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10),weekDays:()=>['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25','2026-12-26','2026-12-27'],fmt:d=>d.slice(5).replace('-','/')});
vm.runInContext(source.slice(start,end),context);
test('retired test-schedule feature is absent while regular demo and planner remain',()=>{
 assert.doesNotMatch(source,/產生測試排班|data-rehearsal-start|rehearsalDraft/);assert.match(source,/產生整月陪伴排程（示範）/);assert.match(source,/scheduleDraftMarkup\(\)/);
});
test('calendar pickers handle year boundaries and week jumps',()=>{
 assert.equal(context.shiftPickerMonth('2026-12',1),'2027-01');assert.equal(context.shiftPickerMonth('2027-01',-1),'2026-12');
 assert.equal(context.pickerWeeks('2027-01')[0].start,'2026-12-28');
 assert.equal(context.pickerWeeks('2027-01').at(-1).end,'2027-01-31');
 assert.equal(context.selectScheduleWeek('2026-12-28'),1);assert.equal(context.selectScheduleWeek('2026-12-14'),-1);
});
test('month selection permits past months and selected month is accessible; week popup offers current week and marked choice',()=>{
 const html=context.schedulePickerContent('month','2026-12','2026-12');
 assert.doesNotMatch(html,/data-picker-value="2026-11"[^>]*disabled/);assert.doesNotMatch(html,/aria-label="上一年"[^>]*disabled/);assert.match(html,/data-picker-value="2026-12"[^>]*aria-pressed="true"/);
 assert.match(context.schedulePickerContent('week','2026-12','2026-12-21'),/data-picker-value="2026-12-21"[^>]*aria-pressed="true"/);
 assert.match(context.schedulePeriodPicker('month','2027-01',true),/aria-disabled="true"/);
 assert.doesNotMatch(source,/<input type="month" id="eb-plan-month"/);
});
