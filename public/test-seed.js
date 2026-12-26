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
 return (data.dogs||[]).some(d=>testId(d.id))||(data.tasks||[]).some(t=>testId(t.id))||(data.records||[]).some(t=>testId(t.id)||testId(t.taskId))||(data.staff||[]).some(s=>[s.weeklyAvailability,s.monthlyAvailability].some(v=>Object.values(v||{}).some(r=>r?.testSeed===true)));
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
// Supplemental historical test batch: preserve all existing objects and skip occupied dog-days.
const historyPrefix=prefix+'history-';
function hasHistoryTest(data){return (data.tasks||[]).some(t=>String(t.id||'').startsWith(historyPrefix))||(data.staff||[]).some(p=>[p.weeklyAvailability,p.monthlyAvailability].some(x=>Object.values(x||{}).some(r=>r?.historySeed===true)));}
function extendHistory(data,today,settings={}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(today)||!Number.isFinite(Date.parse(today)))throw Error('日期無效');
 if(!hasCareTest(data)||hasHistoryTest(data))throw Error('請先完成原批次，或已補入歷史測試資料。');
 const staff=structuredClone(data.staff||[]),dogs=structuredClone(data.dogs||[]),tasks=structuredClone(data.tasks||[]),records=structuredClone(data.records||[]);
 const people=staff.filter(p=>p.id&&p.status!=='暫停服務'),eligible=dogs.filter(d=>d.id&&!validation.companionHold(d));
 if(!people.length||!eligible.length)throw Error('需要可服務照護人員與可陪伴犬隻。');
 const start=move(today,-119),end=move(today,-1),month=today.slice(0,7)+'-01',startMonth=start.slice(0,7)+'-01',mode=settings.mode||'hybrid';
 let availability=0,count=0,completed=0,plans=0,reviewed=0,skipped=0;
 const slots=(r,day)=>r?.slots?['am','pm'].filter(s=>r.slots[day]?.includes(s)):r?.dates?.includes(day)?['am','pm']:[];
 const daySlots=(p,i,day)=>{
  if(p.leaveStart&&p.leaveEnd&&day>=p.leaveStart&&day<=p.leaveEnd)return [];
  const k=Math.round(Date.parse(day)/86400000)+i*3,ss=k%7<2?[]:k%5===0?['am','pm']:k%2===0?['am']:['pm'];
  for(const t of tasks)if(t.staffId===p.id&&t.date===day&&!['已取消','取消','延期','已延期'].includes(t.status))for(const sh of ['am','pm'])if((!t.shift||t.shift===sh)&&!ss.includes(sh))ss.push(sh);
  return ss;
 };
 const response=(map,key)=>({dates:Object.keys(map).filter(d=>map[d].length),slots:map,submittedAt:key+'T00:00:00.000Z',testSeed:true,historySeed:true});
 const months=[];for(let k=startMonth;k<month;k=monthNext(k))months.push(k);
 for(const [i,p] of people.entries()){
  p.monthlyAvailability||={};p.weeklyAvailability||={};
  for(const key of months)if(!p.monthlyAvailability[key]&&p.weeklyRequests?.['month:'+key]?.status!=='pending'){
   p.monthlyAvailability[key]=response(Object.fromEntries(dates(key,monthEnd(key)).map(day=>{
    const existing=p.weeklyAvailability[planner.monday(day)];return [day,existing?slots(existing,day):daySlots(p,i,day)];
   })),key);availability++;
  }
  for(const key of new Set(dates(startMonth,move(month,-1)).map(planner.monday))){
   const week=dates(key,move(key,6));
   if(p.weeklyAvailability[key]||p.weeklyRequests?.[key]?.status==='pending'||week.some(d=>p.weeklyRequests?.['month:'+d.slice(0,7)+'-01']?.status==='pending'||!p.monthlyAvailability[d.slice(0,7)+'-01']))continue;
   p.weeklyAvailability[key]=response(Object.fromEntries(week.map(d=>[d,slots(p.monthlyAvailability[d.slice(0,7)+'-01'],d)])),key);availability++;
  }
 }
 const peopleFor=day=>people.map(p=>{
  const key=planner.monday(day),w=p.weeklyAvailability[key],m=p.monthlyAvailability[day.slice(0,7)+'-01'],r=mode!=='monthly'&&w?w:mode!=='weekly'?m:null;
  const ss=slots(r,day);
  return {...p,weeklyAvailability:{[key]:{dates:ss.length?[day]:[],slots:{[day]:ss}}}};
 });
 const occupied=new Set(tasks.flatMap(t=>[t.dogId+'|'+t.date,...(t.actualCareDate?[t.dogId+'|'+t.actualCareDate]:[])]));
 for(const r of records)for(const d of [r.actualCareDate,r.taskDate])if(d)occupied.add(r.dogId+'|'+d);
 const ids=new Set(tasks.map(t=>t.id)),recordIds=new Set(records.map(r=>r.id));
 const byteLength=value=>new TextEncoder().encode(JSON.stringify(value)).length;
 let bytesUsed=byteLength({dogs,staff,tasks,records,history:data.history||[],tagCatalog:data.tagCatalog||[],attendanceSettings:data.attendanceSettings||null});
 if(bytesUsed>645000)throw Error('歷史出勤資料已接近安全容量，請先整理備份再補入照護紀錄。');
 const choices=['戶外散步','陪伴互動','嗅聞遊戲','室內遊戲'];
 const observations=[
  ['安靜休息','在安靜區休息，中途留出空間，未強迫互動。'],
  ['主動靠近','照護員先等待犬隻自行靠近，短暫互動後休息。'],
  ['保持距離','犬隻選擇保留距離，改為安靜陪伴。'],
  ['主動退開','犬隻退開後停止互動，保留自主選擇。']
 ];
 // Spread supplemental history across the older month and missing dates in the recent three months.
 for(const [i,day] of dates(start,end).entries()){
  const available=peopleFor(day);
  for(const [j,d] of eligible.entries()){
   if(count>=140)break;
   const k=i+j*7,older=day<move(today,-89);
   if((older?(i+j)%3!==0:(i+j*2)%5!==0)||occupied.has(d.id+'|'+day))continue;
   const id=historyPrefix+encodeURIComponent(d.id)+'-'+day;
   if(ids.has(id)||recordIds.has(id+'-record'))continue;
   let task=null;
   for(const activity of [...new Set([choices[(i+j)%4],'陪伴互動'])]){
    for(let offset=0;offset<available.length&&!task;offset++){
     const p=available[(k+offset)%available.length];
     for(const sh of (k%2?['pm','am']:['am','pm'])){
      const candidate={id,dogId:d.id,staffId:p.id,date:day,shift:sh,activity,minutes:15+5*(k%5),status:'待開始',note:'【測試資料】歷史營運模擬'};
      if(!planner.validateSuggestion(candidate,tasks,available,dogs,settings.hours,day,day,day)){task=candidate;break;}
     }
    }
    if(task)break;
   }
   if(!task){skipped++;continue;}
   task.status=k%19===0?'已取消':k%11===0?'延期':'已完成';
   if(task.status==='已完成'){
    completed++;task.actualCareDate=day;task.actualMinutes=Math.max(10,task.minutes+(k%3-1)*5);
    const [signal,detail]=observations[k%observations.length];task.note='【反應：'+signal+'】【測試資料】模擬情境：'+detail;
    if(k%4===0){plans++;task.companionPlan='【測試資料】先確認犬隻意願，再依當下狀態調整。';task.companionPlanSource='local';task.companionPlanDate=move(day,-1);task.companionPlanBaseline='【測試資料】合成情境。';if(k%7!==0){reviewed++;task.companionPlanOutcome=['followed','adjusted','not_used'][Math.floor(k/4)%3];task.companionPlanResultDate=day;}}
   }else task.note='【測試資料】模擬'+(task.status==='延期'?'因場地或人力調整，留待重新安排。':'當班取消，未執行活動。');
   const record={...task,id:id+'-record',taskId:id,taskDate:day,date:day,savedAt:day+(task.shift==='am'?'T04:00:00.000Z':'T08:00:00.000Z'),author:'測試資料（非真人回報）',assigneeName:'測試排班',plannedMinutes:task.minutes};
   const extra=byteLength(task)+byteLength(record)+2;
   if(bytesUsed+extra>645000){if(task.status==='已完成')completed--;if(task.companionPlan)plans--;if(task.companionPlanOutcome)reviewed--;skipped++;continue;}
   bytesUsed+=extra;tasks.push(task);records.push(record);count++;occupied.add(d.id+'|'+day);
  }
 }
 const bytes=new TextEncoder().encode(JSON.stringify({dogs,staff,tasks,records,history:data.history||[],tagCatalog:data.tagCatalog||[],attendanceSettings:data.attendanceSettings||null})).length;
 if(bytes>650000)throw Error('新增後資料量超過安全上限，避免 Firestore 文件過大。請先備份與整理資料。');
 return {staff,tasks,records,summary:{availability,people:people.length,dogs:eligible.length,count,completed,plans,reviewed,skipped,records:count,start,end}};
}

// Add only the missing profiles, keeping their provenance in stable IDs, not display names.
function expandShelter(data,today,settings={},target=200){
 const dogs=structuredClone(data.dogs||[]),staff=structuredClone(data.staff||[]),tasks=structuredClone(data.tasks||[]),records=structuredClone(data.records||[]);
 const names=new Set(dogs.map(d=>d.name)),ids=new Set(dogs.map(d=>d.id)),added=[];
 const first=['小','阿','奶','米','豆','花','糖','布','栗','可','雪','橘','黑','白','灰','金','茶','桃','柚','橙','柑','麥','芝','松','莓','蜜','果','丸','糰','麻','胡','芋'];
 const second=['寶','球','樂','圓','米','豆','比','福','糖','布','茶','丁','花','果','點','包','仔','朵','子','酥','餅','栗','桃','捲','星','光'];
 const habits=['喜歡安靜陪伴','喜歡嗅聞探索','喜歡室內遊戲','喜歡散步','初見時保持距離','喜歡熟悉的人陪伴'];
 const activities=['陪伴互動','嗅聞遊戲','室內遊戲','戶外散步','陪伴互動','陪伴互動'];
 for(let k=0;dogs.length<target;k++){
  const name=first[k%first.length]+second[Math.floor(k/first.length)%second.length];
  const id=prefix+'dog-'+String(k+1).padStart(3,'0');
  if(names.has(name)||ids.has(id))continue;
  const i=added.length,d={id,name,age:1+(k*7)%12,size:['小型犬','中型犬','大型犬','中型犬'][k%4],daysInterval:2+k%4,habit:habits[k%6],lastActivity:'',careConstraint:k%29===0?'review':k%17===0?'paused':k%6===4?'quiet':'normal',favoriteActivities:[activities[k%6]],photo:''};
  dogs.push(d);added.push(d);names.add(name);ids.add(id);
 }
 const byteLength=value=>new TextEncoder().encode(JSON.stringify(value)).length;
 const snapshot={dogs,staff,tasks,records,history:data.history||[],tagCatalog:data.tagCatalog||[],attendanceSettings:data.attendanceSettings||null};
 let bytes=byteLength(snapshot),completed=0,count=0;
 if(bytes>650000)throw Error('犬隻資料將超過雲端安全容量，未寫入任何資料。');
 // A sparse but varied sample of actual dated synthetic activities, leaving realistic gaps.
 // Never invent staff availability or bypass the planner's capacity and safety gate.
 const mode=settings.mode||'hybrid',people=staff.filter(p=>p.id&&p.status!=='暫停服務');
 for(const [i,d] of added.entries()){
  if(validation.companionHold(d)||!people.length)continue;
  const date=move(today,-1-(i*17)%119),key=planner.monday(date);
  const available=people.map(p=>{
   const w=p.weeklyAvailability?.[key],m=p.monthlyAvailability?.[date.slice(0,7)+'-01'],r=mode!=='monthly'&&w?w:mode!=='weekly'?m:null;
   const slots=r?.slots?['am','pm'].filter(x=>r.slots[date]?.includes(x)):r?.dates?.includes(date)?['am','pm']:[];
   return {...p,weeklyAvailability:{[key]:{dates:slots.length?[date]:[],slots:{[date]:slots}}}};
  });
  let task=null;
  for(let j=0;j<available.length&&!task;j++){
   const person=available[(i+j)%available.length];
   for(const sh of ['am','pm']){
    const t={id:prefix+'scale-'+d.id.split('-').at(-1),dogId:d.id,staffId:person.id,date,shift:sh,minutes:20,activity:'陪伴互動',status:'待開始'};
    if(!planner.validateSuggestion(t,tasks,available,dogs,settings.hours,date,date,date)){task=t;break;}
   }
  }
  if(!task)continue;
  task.status=i%13===0?'延期':i%17===0?'已取消':'已完成';
  task.note=task.status==='已完成'?'【反應：安靜休息】【測試資料】短時間安靜陪伴。':'【測試資料】當班未執行。';
  if(task.status==='已完成'){task.actualCareDate=date;task.actualMinutes=20;}
  const record={...task,id:task.id+'-record',taskId:task.id,taskDate:date,savedAt:date+'T08:00:00.000Z',author:'測試資料（非真人回報）',plannedMinutes:20};
  const extra=byteLength(task)+byteLength(record)+2;
  if(bytes+extra>645000)break;
  tasks.push(task);records.push(record);bytes+=extra;count++;if(task.status==='已完成')completed++;
 }
 return {dogs,staff,tasks,records,summary:{added:added.length,total:dogs.length,count,completed,records:count}};
}

const api={build,contains,testId,fillAttendance,hasCareTest,extendHistory,hasHistoryTest,expandShelter};if(typeof module!=='undefined')module.exports=api;else root.EbondTestSeed=api;
})(globalThis);
