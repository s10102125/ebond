(function(root){
'use strict';
const planner=typeof module!=='undefined'?require('./month-planner'):root.EbondMonthPlanner;
const validation=typeof module!=='undefined'?require('./validation'):root.CareValidation;
const prefix='testseed-v1-';
const move=(date,n)=>new Date(Date.parse(date+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const monthEnd=key=>new Date(Date.UTC(Number(key.slice(0,4)),Number(key.slice(5,7)),0)).toISOString().slice(0,10);
const monthNext=key=>move(monthEnd(key),1);
const dates=(a,b)=>Array.from({length:Math.round((Date.parse(b)-Date.parse(a))/86400000)+1},(_,i)=>move(a,i));
const testId=x=>typeof x==='string'&&x.startsWith(prefix);
function hasCareTest(data){return (data.tasks||[]).some(t=>testId(t.id))||(data.records||[]).some(t=>testId(t.id)||testId(t.taskId));}
function fillAttendance(data,today,{replaceEmpty=false}={}){
 const staff=structuredClone(data.staff||[]),people=staff.filter(p=>p.id&&p.status!=='暫停服務');
 const month=today.slice(0,7)+'-01',next=monthNext(month),end=monthEnd(next);
 let count=0;const changed=new Set(),paused=staff.length-people.length;
 const pending=(p,k)=>p.weeklyRequests?.[k]?.status==='pending';
 const empty=r=>!r?.dates?.length&&!Object.values(r?.slots||{}).some(v=>Array.isArray(v)&&v.length);
 const canFill=r=>!r||replaceEmpty&&empty(r)&&r.testSeed!==true;
 const daySlots=(p,i,day)=>{
  if(p.leaveStart&&p.leaveEnd&&day>=p.leaveStart&&day<=p.leaveEnd)return [];
  const k=Math.round(Date.parse(day)/86400000)+i*3;
  const slots=k%7<2?[]:k%5===0?['am','pm']:k%2===0?['am']:['pm'];
  // Do not contradict existing assigned activities when filling missing time.
  for(const t of data.tasks||[])if(t.staffId===p.id&&t.date===day&&!['已取消','取消','延期','已延期'].includes(t.status)){
   for(const shift of ['am','pm'])if(!t.shift||t.shift===shift){if(!slots.includes(shift))slots.push(shift);}
  }
  return slots;
 };
 const getSlots=(r,day)=>r?.slots?['am','pm'].filter(s=>r.slots[day]?.includes(s)):r?.dates?.includes(day)?['am','pm']:[];
 const response=slots=>({dates:Object.keys(slots).filter(d=>slots[d].length),slots,submittedAt:today+'T00:00:00.000Z',testSeed:true});
 const update=(p,field,key,slots)=>{p[field][key]=response(slots);count++;changed.add(p.id);};
 for(const [i,p] of people.entries()){
  p.monthlyAvailability||={};p.weeklyAvailability||={};
  for(const key of [month,next])if(canFill(p.monthlyAvailability[key])&&!pending(p,'month:'+key))
   update(p,'monthlyAvailability',key,Object.fromEntries(dates(key,monthEnd(key)).map(d=>[d,daySlots(p,i,d)])));
  for(const key of new Set(dates(month,end).map(planner.monday)))if(canFill(p.weeklyAvailability[key])&&!pending(p,key)){
   const week=dates(key,move(key,6));if(week.some(d=>pending(p,'month:'+d.slice(0,7)+'-01')))continue;
   const slots=Object.fromEntries(week.map(d=>{const r=p.monthlyAvailability[d.slice(0,7)+'-01'];return [d,r?getSlots(r,d):[]];}));
   update(p,'weeklyAvailability',key,slots);
  }
 }
 const bytes=new TextEncoder().encode(JSON.stringify({dogs:data.dogs||[],staff,tasks:data.tasks||[],records:data.records||[],history:data.history||[],tagCatalog:data.tagCatalog||[],attendanceSettings:data.attendanceSettings||null})).length;
 if(bytes>650000)throw Error('新增後資料量超過安全上限，請先備份與整理資料。');
 return {staff,count,people:people.length,changed:changed.size,paused,month,next};
}
function contains(data){
 return (data.tasks||[]).some(t=>testId(t.id))||(data.records||[]).some(t=>testId(t.id)||testId(t.taskId))||(data.staff||[]).some(s=>[s.weeklyAvailability,s.monthlyAvailability].some(v=>Object.values(v||{}).some(r=>r?.testSeed===true)));
}
function build(data,today,settings={}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(today)||!Number.isFinite(Date.parse(today)))throw Error('日期無效');
 if(hasCareTest(data))throw Error('已存在本批次測試資料，避免重複填入。');
 const staff=structuredClone(data.staff||[]),dogs=structuredClone(data.dogs||[]),tasks=structuredClone(data.tasks||[]),records=structuredClone(data.records||[]);
 const people=staff.filter(s=>s.id&&s.status!=='暫停服務'),eligible=dogs.filter(d=>d.id&&!validation.companionHold(d));
 if(!people.length||!eligible.length)throw Error('需要至少一位服務中的照護人員及一隻可陪伴犬隻。');
 const month=today.slice(0,7)+'-01',next=monthNext(month),end=monthEnd(next),start=move(today,-89),mode=settings.mode||'hybrid',hours=settings.hours;
 let availability=0;
 const slotsFor=(person,i,day)=>{
  if(person.leaveStart&&person.leaveEnd&&day>=person.leaveStart&&day<=person.leaveEnd)return [];
  const k=Math.round(Date.parse(day)/86400000)+i*3;
  return k%7===0||k%7===1?[]:k%5===0?['am','pm']:k%2===0?['am']:['pm'];
 };
 const response=(p,i,days)=>{const slots=Object.fromEntries(days.map(d=>[d,slotsFor(p,i,d)]));return {dates:days.filter(d=>slots[d].length),slots,submittedAt:today+'T00:00:00.000Z',testSeed:true};};
 for(const [i,p] of people.entries()){
  p.monthlyAvailability||={};p.weeklyAvailability||={};
  for(const key of [month,next])if(!p.monthlyAvailability[key]&&p.weeklyRequests?.['month:'+key]?.status!=='pending'){p.monthlyAvailability[key]=response(p,i,dates(key,monthEnd(key)));availability++;}
  for(const key of new Set(dates(month,end).map(planner.monday)))if(!p.weeklyAvailability[key]&&p.weeklyRequests?.[key]?.status!=='pending'){
   // Do not introduce a weekly override of a confirmed real monthly response.
   const week=dates(key,move(key,6));const slots=Object.fromEntries(week.map(d=>{const r=p.monthlyAvailability[d.slice(0,7)+'-01'];return [d,r?r.slots?['am','pm'].filter(x=>r.slots[d]?.includes(x)):r.dates?.includes(d)?['am','pm']:[]:[]];}));
   p.weeklyAvailability[key]={dates:week.filter(d=>slots[d].length),slots,submittedAt:today+'T00:00:00.000Z',testSeed:true};availability++;
  }
 }
 const demoStaffFor=day=>people.map((p,i)=>{
  const key=planner.monday(day),w=p.weeklyAvailability[key],m=p.monthlyAvailability[day.slice(0,7)+'-01'],r=mode!=='monthly'&&w?w:mode!=='weekly'?m:null;
  const ss=r?(r.slots?['am','pm'].filter(x=>r.slots[day]?.includes(x)):r.dates?.includes(day)?['am','pm']:[]):day<month?slotsFor(p,i,day):[];
  return {...p,weeklyAvailability:{[key]:{dates:ss.length?[day]:[],slots:{[day]:ss}}}};
 });
 let count=0,completed=0,plans=0,reviewed=0,skipped=0;
 const activities=['戶外散步','陪伴互動','嗅聞遊戲','室內遊戲'];
 const observation=['安靜休息','主動靠近','保持距離','主動退開'];
 const existingDay=new Set(tasks.map(t=>t.dogId+'|'+t.date));for(const r of records)if(r.actualCareDate)existingDay.add(r.dogId+'|'+r.actualCareDate);
 for(const [dayIndex,day] of dates(start,move(today,7)).entries()){
  const past=day<today,available=demoStaffFor(day);
  for(const [i,d] of eligible.entries()){
   // Variable historical frequency leaves real-looking gaps; only a light future schedule so AI can still fill next month.
   if(past?(dayIndex+i*2)%Math.max(2,Math.min(8,(Number(d.daysInterval)||3)+(i%3)))!==0:day===today?false:(dayIndex+i)%3!==0)continue;
   if(existingDay.has(d.id+'|'+day))continue;
   let t=null;
   const index=dayIndex+i;
   const ordered=[activities[index%4],'陪伴互動'];
   for(const a of [...new Set(ordered)]){for(let j=0;j<available.length&&!t;j++){
    const p=available[(j+index)%available.length];for(const shift of ['am','pm']){
     const candidate={id:prefix+encodeURIComponent(d.id)+'-'+day,dogId:d.id,staffId:p.id,date:day,shift,minutes:20,activity:a,status:'待開始',note:'【測試資料】尚未回報。'};
     if(!planner.validateSuggestion(candidate,tasks,available,dogs,hours,day,day,day)){t=candidate;break;}
    }
   }if(t)break;}
   if(!t){skipped++;continue;}
   // Every generated observation and plan is explicitly synthetic; there is no Gemini call.
   if(past){
    t.status=index%19===0?'已取消':index%13===0?'延期':'已完成';
    if(t.status==='已完成'){
     t.actualCareDate=day;t.actualMinutes=15+index%3*5;completed++;
     const signal=observation[index%4];t.note='【反應：'+signal+'】【測試資料】模擬'+signal+'觀察，非實際犬隻反應。';
     if(index%3===0){t.companionPlan='【測試資料】保留距離，尊重犬隻選擇並記錄觀察。';t.companionPlanSource='local';t.companionPlanDate=move(day,-1);t.companionPlanBaseline='【測試資料】合成基準，非真實觀察。';plans++;
      if(index%5!==0){t.companionPlanOutcome=['followed','adjusted','not_used'][Math.floor(index/3)%3];t.companionPlanResultDate=day;reviewed++;}
     }
    }else t.note='【測試資料】模擬'+t.status+'，供狀態與缺口驗收。';
    const r={...t,id:t.id+'-record',taskId:t.id,taskDate:day,date:day,savedAt:day+'T08:00:00.000Z',author:'測試資料（非真人回報）',assigneeName:'測試排班',plannedMinutes:t.minutes};
    records.push(r);
   }else if(day===today){
    if(i%4===0){t.status='進行中';t.handoffNote='【測試資料】接班先確認犬隻是否願意互動。';t.handoffBy='測試資料';t.handoffAt=today+'T00:00:00.000Z';}
    else if(i%4===1){t.status='已完成';t.actualCareDate=day;t.actualMinutes=20;t.note='【反應：保持距離】【測試資料】模擬今日完成回報。';completed++;records.push({...t,id:t.id+'-record',taskId:t.id,taskDate:day,date:day,savedAt:today+'T08:00:00.000Z',author:'測試資料（非真人回報）',assigneeName:'測試排班',plannedMinutes:t.minutes});}
    else if(i%4===2){t.companionPlan='【測試資料】安靜陪伴並記錄觀察。';t.companionPlanDate=today;t.companionPlanSource='local';t.companionPlanBaseline='【測試資料】合成基準。';plans++;}
   }
   tasks.push(t);existingDay.add(d.id+'|'+day);count++;
  }
 }
 const result={staff,tasks,records,summary:{availability,people:people.length,dogs:eligible.length,count,completed,plans,reviewed,skipped,records:records.length-(data.records||[]).length}};
 // Firestore shared is one document. Keep conservative margin for field/index overhead.
 const bytes=new TextEncoder().encode(JSON.stringify({dogs,staff,tasks,records,history:data.history||[],tagCatalog:data.tagCatalog||[],attendanceSettings:data.attendanceSettings||null})).length;
 if(bytes>650000)throw Error('新增後資料量超過安全上限，避免 Firestore 文件過大。請先備份與整理資料。');
 return result;
}
const api={build,contains,testId,fillAttendance,hasCareTest};if(typeof module!=='undefined')module.exports=api;else root.EbondTestSeed=api;
})(globalThis);
