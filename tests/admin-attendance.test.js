'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const block=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const context=()=>{
 const c=vm.createContext({guestMode:false,mode:'hybrid',db:{staff:[],tasks:[]},today:'2026-12-25',surveySettings:()=>({mode:c.mode}),shift:(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10),monthDays:key=>Array.from({length:new Date(Date.UTC(+key.slice(0,4),+key.slice(5,7),0)).getUTCDate()},(_,i)=>key.slice(0,7)+'-'+String(i+1).padStart(2,'0')),window:{EbondMonthPlanner:require('../public/month-planner')}});
 vm.runInContext(block('function monthlyResponse(','function changedSlotLabel(')+block('function slotDates(','// Administrators may edit')+block('function adminAttendanceDays(','function showAdminAttendance(')+block('function schedulingStaff(','function scheduleInput('),c);
 return c;
};
const key='2026-12-28',date='2027-01-01',month='2027-01-01',stamp='2026-12-25T12:00:00Z';
test('admin month update preserves other monthly and weekly records, with weekly confirmation taking priority',()=>{
 const c=context(),p={id:'a',monthlyAvailability:{'2026-12-01':{dates:['2026-12-31']}},weeklyAvailability:{[key]:{dates:[date],slots:{[date]:['am']}}}};
 const next=c.adminAttendancePreview(p,month,'month',{[date]:['pm']},stamp);
 assert.equal(next.monthlyAvailability['2026-12-01'],p.monthlyAvailability['2026-12-01']);assert.equal(p.monthlyAvailability[month],undefined);
 assert.equal(JSON.stringify(c.effectiveSlots(next,c.adminAttendanceDays(key,'week'))[date]),'["am"]');
 c.mode='monthly';assert.equal(JSON.stringify(c.effectiveSlots(next,c.adminAttendanceDays(key,'week'))[date]),'["pm"]');
});
test('weekly admin edit overrides mixed-mode month, flows to planner, and blocks new task conflicts',()=>{
 const c=context(),p={id:'a',name:'a',monthlyAvailability:{[month]:{dates:[date],slots:{[date]:['am','pm']}}}};
 c.db.tasks=[{id:'1',staffId:'a',date,shift:'am',status:'待開始'},{id:'2',staffId:'a',date,shift:'pm',status:'待開始'},{id:'3',staffId:'a',date,shift:'am',status:'已完成'},{id:'4',staffId:'a',date,shift:'am',status:'已取消'}];
 const next=c.adminAttendancePreview(p,key,'week',{[date]:['pm']},stamp);
 assert.equal(JSON.stringify(c.adminAttendanceConflicts(next,[date]).map(t=>t.id)),'["1"]');
 c.db.staff=[next];const staff=c.schedulingStaff([date])[0];
 assert.equal(JSON.stringify(staff.weeklyAvailability[key].slots[date]),'["pm"]');
 assert.equal(JSON.stringify(staff.availableDates),'["2027-01-01"]');
});
test('guest explicit edit overrides recurring pretend availability; invalid period keys cannot be saved',()=>{
 const c=context();c.guestMode=true;const p={id:'a',shifts:[5]};
 assert.equal(JSON.stringify(c.effectiveSlots(p,c.adminAttendanceDays(key,'week'))[date]),'["am","pm"]');
 const next=c.adminAttendancePreview(p,key,'week',{[date]:[]},stamp);
 assert.equal(JSON.stringify(c.effectiveSlots(next,c.adminAttendanceDays(key,'week'))[date]),'[]');
 assert.equal(c.adminAttendanceDays('2027-02-30','month').length,0);
 assert.equal(c.adminAttendanceDays(date,'week').length,0);
 assert.equal(c.adminAttendanceDays('2028-02-01','month').length,29);
});

