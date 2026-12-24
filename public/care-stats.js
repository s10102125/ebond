((root) => {
  'use strict';

  const DAY = 86400000;
  const canceledStatuses = new Set(['已取消', '取消']);
  const postponedStatuses = new Set(['延期', '已延期']);
  const companionship = new Set(['戶外散步', '陪伴互動', '嗅聞遊戲', '室內遊戲']);

  function dayNumber(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
    const value = Date.parse(date + 'T00:00:00Z');
    return Number.isFinite(value) && new Date(value).toISOString().slice(0, 10) === date ? value / DAY : NaN;
  }

  function completionDay(task) {
    if (task?.status !== '已完成') return NaN;
    const actual = dayNumber(task.actualCareDate);
    return Number.isFinite(actual) ? actual : dayNumber(task.date);
  }

  function summarize(dogs, tasks, start, end) {
    const first = dayNumber(start);
    const last = dayNumber(end);
    const intervalDays = Number.isFinite(last - first) && last >= first ? last - first + 1 : 0;
    const inRange = (day) => day >= first && day <= last;
    let scheduled = 0, completed = 0, matched = 0, remaining = 0, canceled = 0, postponed = 0;
    const actualCompanionDays = new Map();

    for (const task of tasks) {
      const plannedDay = dayNumber(task.date);
      const actualDay = completionDay(task);
      if (inRange(plannedDay)) {
        if (canceledStatuses.has(task.status)) canceled++;
        else if (postponedStatuses.has(task.status)) postponed++;
        else {
          scheduled++;
          if (actualDay <= last) matched++;
          else remaining++;
        }
      }
      if (inRange(actualDay)) {
        completed++;
        if (companionship.has(task.activity)) {
          const dates = actualCompanionDays.get(task.dogId) || new Set();
          dates.add(actualDay);
          actualCompanionDays.set(task.dogId, dates);
        }
      }
    }

    const frequency = dogs.map((dog) => {
      const interval = Math.max(1, Number(dog.daysInterval) || 2);
      const expected = Math.ceil(intervalDays / interval);
      const days = [...(actualCompanionDays.get(dog.id) || [])].sort((a, b) => a - b);
      const count = days.length;
      // Count and cadence are distinct. A cluster of completed days cannot hide
      // a gap longer than the dog's plan between recorded visits.
      const onCadence = count > 0 && days[0] - first < interval && last - days[count - 1] < interval &&
        days.every((date, index) => !index || date - days[index - 1] <= interval);
      return { dogId: dog.id, expected, count, missing: Math.max(0, expected - count), met: count >= expected && onCadence };
    });

    return {
      scheduled, completed, matched, remaining, canceled, postponed,
      rate: scheduled ? Math.round(matched * 100 / scheduled) : null,
      frequency,
      dogsMeetingFrequency: frequency.filter((dog) => dog.met).length,
      missingCompanionDays: frequency.reduce((sum, dog) => sum + dog.missing, 0),
    };
  }

  function trendSegments(values) {
    const segments = [];
    let segment = [];
    values.forEach((value, index) => {
      if (value != null) segment.push({ value, index });
      else if (segment.length) { segments.push(segment); segment = []; }
    });
    if (segment.length) segments.push(segment);
    return segments;
  }

  // Strict observation dashboard: explicit completion dates and historical
  // dates inferred from old task status are intentionally kept separate.
  function dashboard(dogs, tasks, records, start, end) {
    const first=dayNumber(start), last=dayNumber(end), days=last-first+1;
    const inRange=n=>Number.isFinite(n)&&n>=first&&n<=last;
    const dateOf=n=>new Date(n*DAY).toISOString().slice(0,10);
    const ids=new Set(dogs.map(d=>d.id));
    const relevant=tasks.filter(t=>ids.has(t.dogId)&&companionship.has(t.activity));
    const completedRecords=new Map();
    for(const r of records||[]){
      if(r.status!=='已完成'||r.taskId==null||!Number.isFinite(dayNumber(r.date)))continue;
      const key=String(r.taskId),old=completedRecords.get(key);
      if(!old||String(r.savedAt||r.date)>=String(old.savedAt||old.date))completedRecords.set(key,r);
    }
    const visits=[];
    const scheduled=relevant.filter(t=>inRange(dayNumber(t.date)));
    for(const t of relevant){
      if(t.status!=='已完成')continue;
      const r=completedRecords.get(String(t.id));
      const explicit=dayNumber(t.actualCareDate), recordDate=r&&r.dogId===t.dogId?dayNumber(r.actualCareDate):NaN;
      const verified=Number.isFinite(explicit)||Number.isFinite(recordDate);
      const day=Number.isFinite(explicit)?explicit:Number.isFinite(recordDate)?recordDate:dayNumber(t.date);
      if(!inRange(day))continue;
      const reported=t.actualMinutes??(r&&r.dogId===t.dogId&&r.actualCareDate===dateOf(day)?r.actualMinutes:null);
      const mins=reported!==null&&reported!==undefined&&reported!==''?Number(reported):NaN;
      visits.push({id:t.id,dogId:t.dogId,activity:t.activity,date:dateOf(day),day,verified,minutes:Number.isFinite(mins)&&mins>=0?mins:null});
    }
    const frequency=dogs.map(d=>{
      const interval=Math.max(1,Math.floor(Number(d.daysInterval)||2));
      const expected=Math.ceil(days/interval),rows=visits.filter(v=>v.dogId===d.id);
      const confirmed=[...new Set(rows.filter(v=>v.verified).map(v=>v.day))].sort((a,b)=>a-b);
      const legacy=[...new Set(rows.filter(v=>!v.verified&&!confirmed.includes(v.day)).map(v=>v.day))];
      const count=confirmed.length, planned=scheduled.filter(t=>t.dogId===d.id);
      const explicitlyMissed=planned.filter(t=>canceledStatuses.has(t.status)||postponedStatuses.has(t.status)).length;
      const met=count>=expected&&confirmed[0]-first<interval&&last-confirmed.at(-1)<interval&&confirmed.every((n,i)=>!i||n-confirmed[i-1]<=interval);
      return {dogId:d.id,interval,expected,count,legacy:legacy.length,missing:Math.max(0,expected-count),met,planned:planned.length,explicitlyMissed,rows};
    });
    const types=[...companionship].map(name=>({name,rows:visits.filter(v=>v.activity===name&&v.verified)}));
    const bucketSize=days<=7?1:days<=30?5:15;
    const trend=[];
    for(let n=first;n<=last;n+=bucketSize){
      const finish=Math.min(last,n+bucketSize-1),rows=visits.filter(v=>v.verified&&v.day>=n&&v.day<=finish);
      const planned=scheduled.filter(t=>dayNumber(t.date)>=n&&dayNumber(t.date)<=finish);
      const legacy=visits.filter(v=>!v.verified&&v.day>=n&&v.day<=finish).length;
      trend.push({start:dateOf(n),end:dateOf(finish),count:new Set(rows.map(v=>v.dogId+'|'+v.date)).size,rows,legacy,planned:planned.length,missed:planned.filter(t=>canceledStatuses.has(t.status)||postponedStatuses.has(t.status)).length});
    }
    const actual=visits.filter(v=>v.verified);
    return {frequency,types,trend,actual,legacy:visits.filter(v=>!v.verified),scheduled:scheduled.length,covered:frequency.filter(f=>f.count>0).length,met:frequency.filter(f=>f.met).length,missing:frequency.reduce((n,f)=>n+f.missing,0),minutes:actual.reduce((n,v)=>n+(v.minutes??0),0),minutesRecorded:actual.filter(v=>v.minutes!==null).length};
  }

  const api = { summarize, trendSegments, dashboard };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EbondCareStats = api;
})(globalThis);
