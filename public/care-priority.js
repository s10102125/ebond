(function(root) {
  'use strict';
  const dayMs=86400000;
  const day=value=>{
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;
    const n=Date.parse(value+'T12:00:00Z');
    return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value?n:NaN;
  };
  const validCareDate=(value,today)=>Number.isFinite(day(value))&&day(value)<=day(today);
  const completionDate=(task,today)=>{
    if(task?.status!=='已完成')return '';
    if(validCareDate(task.actualCareDate,today))return task.actualCareDate;
    return validCareDate(task.date,today)?task.date:'';
  };
  const isCompanionship=activity=>['戶外散步','陪伴互動','嗅聞遊戲','室內遊戲'].includes(activity);
  function review(dogs,tasks,records,today) {
    const todayMs=day(today), latest=new Map(), last=new Map();
    const keep=(id,date)=>{
      if(day(date)<=todayMs&&(!last.has(id)||date>last.get(id)))last.set(id,date);
    };
    for(const r of records){
      if(!r?.dogId||!['watch','clear'].includes(r.attentionSignal))continue;
      const age=(todayMs-day(r.date))/dayMs;
      if(!Number.isFinite(age)||age<0||age>=7)continue;
      const key=r.date+'|'+(r.savedAt||'');
      if(!latest.has(r.dogId)||key>=latest.get(r.dogId).key)latest.set(r.dogId,{key,r});
    }
    for(const d of dogs)keep(d.id,d.lastCompanionship);
    const stats=typeof module==='object'&&module.exports?require('./care-stats'):root.EbondCareStats;
    for(const v of stats.completedActivities(tasks,records,today))if(v.verified&&isCompanionship(v.activity))keep(v.dogId,v.date);
    // lastActivity is a legacy generic date, not evidence of actual companionship.
    const upcoming=new Set(tasks.filter(t=>isCompanionship(t.activity)&&t.date>=today&&day(t.date)<todayMs+7*dayMs&&!['已完成','已取消','取消','延期','已延期'].includes(t.status)).map(t=>t.dogId));
    return dogs.map(d=>{
      const lastCare=last.get(d.id)||'', interval=Math.max(1,Number(d.daysInterval)||2);
      const days=lastCare?(todayMs-day(lastCare))/dayMs:null;
      const overdue=days==null?0:Math.max(0,days-interval), r=latest.get(d.id)?.r;
      const observation=r?.attentionSignal==='watch'?r:null;
      return {...d,lastCare,days,overdue,observation,highPriority:!!observation&&overdue>0,needsSchedule:!['paused','review'].includes(d.careConstraint)&&!upcoming.has(d.id)&&(days==null||days>=interval)};
    }).sort((a,b)=>Number(b.highPriority)-Number(a.highPriority)||Number(!!b.observation)-Number(!!a.observation)||b.overdue-a.overdue);
  }
  const api={review,isCompanionship,validCareDate,completionDate};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.EbondCarePriority=api;
})(globalThis);
