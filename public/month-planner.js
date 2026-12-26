(function(root){
'use strict';
const validation=typeof module!=='undefined'?require('./validation'):root.CareValidation;
const priority=typeof module!=='undefined'?require('./care-priority'):root.EbondCarePriority;
const DAY=86400000;
const num=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d?Date.parse(d+'T12:00:00Z'):NaN;
const iso=n=>new Date(n).toISOString().slice(0,10);
const monday=d=>iso(num(d)-((new Date(num(d)).getUTCDay()+6)%7)*DAY);
const active=t=>!['延期','已延期','已取消','取消'].includes(t.status);
function dateRange(start,end){
 const a=num(start),b=num(end);
 if(!Number.isFinite(a)||!Number.isFinite(b)||b<a||b-a>30*DAY)throw Error('排程範圍須為 1 至 31 天');
 return Array.from({length:(b-a)/DAY+1},(_,i)=>iso(a+i*DAY));
}
const cautiousDog=d=>validation.companionConstraint(d)==='quiet'||!!d?.attentionRequested||/膽小|緊張|攻擊|退縮|不宜|禁止|受傷|術後|生病|暫停|避免|不可|不能/.test(String(d?.habit||'')+' '+String(d?.sensitivity||''));
const companionExperienced=p=>/陪伴|安撫|敏感犬|膽小犬/.test(String(p?.ability||'')+' '+String(p?.experience||''));
// One safety gate for weekly Gemini output, monthly/rule candidates, and apply.
function validateSuggestion(t,existing,staff,dogs,hours,today,start= today,end='9999-12-31'){
 if(!t||typeof t!=='object'||!Number.isFinite(num(t.date))||t.date<today||t.date<start||t.date>end)return '不在有效排程日期範圍';
 if(!['am','pm'].includes(t.shift)||!priority.isCompanionship(t.activity))return '須指定班別及陪伴活動';
 if(!Number.isInteger(t.minutes)||t.minutes<15||t.minutes>60)return '活動預估須為 15 至 60 分鐘';
 const p=staff.find(p=>p.id===t.staffId),d=dogs.find(d=>d.id===t.dogId);
 if(!p||!d)return '狗狗或照護人員不存在';
 const safety=validation.companionSafety(d,p,t.activity);if(safety)return safety;
 const r=p.weeklyAvailability?.[monday(t.date)];
 if(!r||!Array.isArray(r.dates)||!r.dates.includes(t.date)||!Array.isArray(r.slots?.[t.date])||!r.slots[t.date].includes(t.shift))return '當日班別尚未確認出勤';
 if(cautiousDog(d)&&(t.activity!=='陪伴互動'||!companionExperienced(p)))return '需關注犬隻應由有陪伴經驗人員安排安靜陪伴';
 const skill=String(p.ability||'')+' '+String(p.experience||'');
 if(t.activity!=='陪伴互動'&&!skill.includes(t.activity==='戶外散步'?'散步':t.activity))return '此活動需有相應照護經驗';
 const current=existing.filter(x=>x&&active(x));
 if(current.some(x=>(!t.id||x.id!==t.id)&&x.dogId===t.dogId&&priority.isCompanionship(x.activity)&&(x.status==='已完成'?x.actualCareDate===t.date:x.date===t.date)))return '當日已有陪伴活動';
 return validation.validateTask(t,current,staff,dogs,hours);
}
function plan(data,end,today,preferences={}){
 const dates=dateRange(data.startDate,end).filter(d=>d>=today);
 const blockedDogs=data.dogs.filter(d=>validation.companionHold(d)).map(d=>({dogId:d.id,reason:validation.companionHold(d)}));
 const existing=data.tasks.filter(t=>t&&typeof t==='object'&&active(t)), tasks=[],gaps=new Map(),pendingCandidates=[],last=new Map(),doneOn=new Map(),occupied=new Map(),byDog=new Map(),byDate=new Map(),staffMonth=new Map(),dogStaff=new Map(),dogObservations=new Map();
 const addDate=t=>{if(!byDate.has(t.date))byDate.set(t.date,[]);byDate.get(t.date).push(t);};
 const addDog=t=>{if(!byDog.has(t.dogId))byDog.set(t.dogId,[]);byDog.get(t.dogId).push(t);};
 const mark=(map,d,k)=>{if(!map.has(d))map.set(d,new Set());map.get(d).add(k);};
 const addLoad=t=>{const minutes=Number(t.minutes)||0;for(const shift of ['am','pm'])if(!t.shift||t.shift===shift){const key=[t.staffId,t.date,shift].join('|');occupied.set(key,(occupied.get(key)||0)+minutes);}};
 existing.forEach(t=>{addDate(t);addDog(t);addLoad(t);if(priority.isCompanionship(t.activity)){
   if(t.status==='已完成'){const d=t.actualCareDate;if(Number.isFinite(num(d))&&d<=today){mark(doneOn,t.dogId,d);const key=t.dogId+'|'+t.staffId;dogStaff.set(key,(dogStaff.get(key)||0)+1);if(t.observationSignal&&t.actualCareDate&&t.actualCareDate<=today){const list=dogObservations.get(key)||[];list.push({date:d,signal:t.observationSignal});dogObservations.set(key,list);}}}
   if(t.date>=data.startDate&&t.date<=end)staffMonth.set(t.staffId,(staffMonth.get(t.staffId)||0)+(Number(t.minutes)||0));
 }});
 const date0=dates[0]||data.startDate;
 for(const dog of data.dogs){
  let n=num(dog.lastActivity);if(!Number.isFinite(n)||n>num(today))n=-Infinity;
  for(const d of doneOn.get(dog.id)||[])if(d<date0)n=Math.max(n,num(d));
  for(const t of byDog.get(dog.id)||[])if(priority.isCompanionship(t.activity)&&t.date>=today&&t.date<date0&&t.status!=='已完成')n=Math.max(n,num(t.date));
  last.set(dog.id,n);
 }
 const interval=d=>Math.min(30,Math.max(1,Number(d.daysInterval)||2));
 const confirmed=(p,date,shift)=>{const r=p.weeklyAvailability?.[monday(date)];return !!r&&r.dates?.includes(date)&&r.slots?.[date]?.includes(shift);};
 const score=(d,date)=>{const x=last.get(d.id);return Number.isFinite(x)?(num(date)-x)/(interval(d)*DAY):1e9;};
 const gap=(d,date,reason)=>{const g=gaps.get(d.id)||{dogId:d.id,days:0,first:date,last:date,reason};g.days++;g.last=date;gaps.set(d.id,g);};
 for(const date of dates){
  for(const t of byDate.get(date)||[])if(priority.isCompanionship(t.activity)&&(t.status!=='已完成'||t.actualCareDate===date&&date<=today))last.set(t.dogId,num(date));
  for(const [dogId,days] of doneOn)if(days.has(date))last.set(dogId,num(date));
  const ordered=[...data.dogs].sort((a,b)=>score(b,date)-score(a,date)||Number(!!b.attentionRequested)-Number(!!a.attentionRequested)||String(a.id).localeCompare(String(b.id)));
  for(const d of ordered){
   if(validation.companionHold(d)||score(d,date)<1)continue;
   const habit=String(d.habit||''),sensitive=String(d.sensitivity||''),cautious=cautiousDog(d);
   const recommended=preferences[d.id]?.activity,options=[];
   if(!cautious){
    if(priority.isCompanionship(recommended))options.push(recommended);
    for(const a of d.favoriteActivities||[])if(priority.isCompanionship(a))options.push(a);
    if(/嗅聞|聞草/.test(habit))options.push('嗅聞遊戲');
    if(/室內|球類/.test(habit))options.push('室內遊戲');
    if(/適合戶外散步|喜歡散步/.test(habit))options.push('戶外散步');
   }
   options.push('陪伴互動');
   let choice=null;
   for(const activity of [...new Set(options)]){
    const minutes=20, people=[];
    for(const p of data.staff)for(const shift of ['am','pm']){
     if(!confirmed(p,date,shift))continue;
     const skill=String(p.ability||'')+' '+String(p.experience||'');
     if(cautious&&!companionExperienced(p))continue;
     if(activity!=='陪伴互動'&&!skill.includes(activity==='戶外散步'?'散步':activity))continue;
     const t={dogId:d.id,staffId:p.id,date,shift,minutes,activity};
     if(validateSuggestion(t,byDate.get(date)||[],data.staff,data.dogs,data.hours,today,data.startDate,end))continue;
     const pair=d.id+'|'+p.id,familiarity=dogStaff.get(pair)||0;
     const retreat=(dogObservations.get(pair)||[]).slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).filter(r=>r.signal==='主動退開').length;
     people.push({t,score:(staffMonth.get(p.id)||0)*0.6+(occupied.get([p.id,date,shift].join('|'))||0)*2-Math.min(familiarity,6)*(cautious?45:4)-Number(skill.includes(activity))*8+retreat*(cautious?110:35),familiarity,retreat});
    }
    if(people.length){people.sort((a,b)=>a.score-b.score);choice=people[0].t;choice.matchEvidence={familiarity:people[0].familiarity,retreat:people[0].retreat};break;}
   }
   if(!choice){
    const hasDuty=data.staff.some(p=>p.status!=='暫停服務'&&!(p.leaveStart&&p.leaveEnd&&date>=p.leaveStart&&date<=p.leaveEnd)&&['am','pm'].some(shift=>confirmed(p,date,shift)));
    const sizeUnknown=!d.size||d.size==='未設定';
    const reason=hasDuty?(sizeUnknown?'已確認出勤，但犬隻體型或其他照護限制需核對':'已確認出勤的人員仍不足，或不符合犬隻安全需求'):'當日尚無可確認出勤的人員';
    gap(d,date,'缺少符合出勤、班別容量或犬隻安全需求的人員');
    const activity=options[0],aiUsed=!cautious&&preferences[d.id]?.activity===activity;
    pendingCandidates.push({dogId:d.id,date,activity,minutes:20,reason:reason+(cautious?'；需有陪伴經驗的人員，先確認現場狀況':'；待確認人員和班別')+(aiUsed?' Gemini 建議：'+activity+'（待人工確認）':''),recommendationSource:aiUsed?'gemini':'local',interval:interval(d)});
    continue;
   }
   const p=preferences[d.id],aiUsed=p?.activity===choice.activity&&!cautious;
   choice.recommendationSource=aiUsed?'gemini':'local';
   choice.reason=(cautious?'依近期觀察或敏感點，安排有陪伴經驗的志工，保留距離並先確認現場狀況。':'依個別陪伴間隔、活動偏好、已確認出勤及人員工作量安排。')+(choice.matchEvidence.familiarity?' 同犬既有完成紀錄 '+choice.matchEvidence.familiarity+' 次。':' 尚無同犬完成紀錄；需先觀察，不代表從未見面。')+(choice.matchEvidence.retreat?' 近期有主動退開觀察，保留距離。':'')+' 已核對該日'+(choice.shift==='am'?'上午':'下午')+'出勤及班別容量。'+(aiUsed?' Gemini 建議：'+choice.activity+'（待人工確認）':'');
   delete choice.matchEvidence;tasks.push(choice);addDate(choice);addDog(choice);addLoad(choice);last.set(d.id,num(date));staffMonth.set(choice.staffId,(staffMonth.get(choice.staffId)||0)+choice.minutes);
  }
 }
 // Fill uncovered companionship intervals only. Never count tentative plans as actual care.
 const pending=[],lastPending=new Map();
 for(const {interval:every,...item} of pendingCandidates){
  const day=num(item.date),span=every*DAY;
  if(day-(lastPending.get(item.dogId)??-Infinity)<span)continue;
  // A confirmed assignment shortly after the due date already covers this interval.
  if((byDog.get(item.dogId)||[]).some(t=>priority.isCompanionship(t.activity)&&t.status!=='已完成'&&num(t.date)>=day&&num(t.date)<day+span))continue;
  pending.push(item);lastPending.set(item.dogId,day);
 }
 return {tasks,pending,blockedDogs,gaps:[...gaps.values()],startDate:date0,endDate:end,days:dates.length,rejected:0};
}
// Draft changes are local and immutable until apply. Caller validates against
// current shared data plus the other selected draft rows.
function reviseDraft(draft,action,index,changes,check){
 if(!draft||!Array.isArray(draft.tasks)||!Number.isInteger(index)||index<0)return {error:'草案已變更，請重新選擇'};
 const tasks=draft.tasks.slice(),excluded=(draft.excluded||[]).slice(),list=action==='restore'?excluded:tasks,original=list[index];
 if(!original)return {error:'草案項目不存在'};
 if(action==='exclude'){excluded.push(...tasks.splice(index,1));return {draft:{...draft,tasks,excluded}};}
 if(!['edit','restore'].includes(action))return {error:'不支援的操作'};
 const others=action==='edit'?tasks.filter((_,i)=>i!==index):tasks;
 const candidate=action==='edit'?{...original,date:changes.date,shift:changes.shift,staffId:changes.staffId,activity:changes.activity,minutes:changes.minutes}:original;
 const changed=action==='edit'&&['date','shift','staffId','activity','minutes'].some(k=>candidate[k]!==original[k]);
 const why=check(candidate,others);if(why)return {error:why};
 if(action==='restore'){excluded.splice(index,1);tasks.push(original);}else tasks[index]=changed?{...candidate,recommendationSource:'manual',reason:'人工調整；已重新核對出勤、班別容量、犬隻安全及同日重複活動。原建議：'+String(original.reason||'').slice(0,180)}:original;
 return {draft:{...draft,tasks,excluded}};
}
function draftSummary(draft,existing,dogs){
 const valid=t=>t&&priority.isCompanionship(t.activity)&&active(t)&&t.date>=draft.startDate&&t.date<=draft.endDate&&(t.status!=='已完成'||t.actualCareDate===t.date);
 const before=new Map(),added=new Map(),staff=new Map();
 const put=(map,id,date)=>{if(!map.has(id))map.set(id,new Set());map.get(id).add(date);};
 for(const t of existing||[]){const date=t.status==='已完成'?t.actualCareDate:t.date;if(valid({...t,date}))put(before,t.dogId,date);}
 for(const t of draft.tasks||[])if(valid(t)){put(added,t.dogId,t.date);const item=staff.get(t.staffId)||{staffId:t.staffId,count:0,minutes:0};item.count++;item.minutes+=Number(t.minutes)||0;staff.set(t.staffId,item);}
 const rows=(dogs||[]).map(d=>{const old=before.get(d.id)||new Set(),next=new Set([...old,...(added.get(d.id)||[])]);return {dogId:d.id,before:old.size,after:next.size,added:next.size-old.size};});
 return {rows,staff:[...staff.values()],before:rows.reduce((n,r)=>n+r.before,0),after:rows.reduce((n,r)=>n+r.after,0)};
}
function cleanPreferences(input,dogs){
 const out=Object.create(null),ids=new Set(dogs.map(d=>d.id));
 for(const item of Array.isArray(input?.preferences)?input.preferences:[])if(item&&ids.has(item.dogId)&&priority.isCompanionship(item.activity)&&typeof item.note==='string')out[item.dogId]={activity:item.activity,note:item.note.slice(0,140)};
 return out;
}
const api={dateRange,plan,cleanPreferences,monday,cautiousDog,companionExperienced,validateSuggestion,reviseDraft,draftSummary};
if(typeof module!=='undefined')module.exports=api;else root.EbondMonthPlanner=api;
})(globalThis);
