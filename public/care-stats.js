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

  // Canonical completed activities. Task status is authoritative when present;
  // orphan histories use their latest state, including reversals. Report timestamps
  // establish revision order only, never the date of actual care.
  function completedActivities(tasks=[], records=[], today) {
    const valid=d=>Number.isFinite(dayNumber(d))&&(!today||dayNumber(d)<=dayNumber(today));
    const keyOf=v=>v==null||v===''?null:String(v);
    const taskMap=new Map(), revisions=new Map(), standalone=new Map();
    for(const t of tasks||[])if(t&&keyOf(t.id)!==null)taskMap.set(keyOf(t.id),t);
    const stamp=r=>String(r.savedAt||r.date||'');
    const latest=(map,key,r)=>{const old=map.get(key);if(!old||stamp(r)>=stamp(old))map.set(key,r);};
    for(const [i,r] of (records||[]).entries()){
      if(!r||typeof r!=='object')continue;
      const key=keyOf(r.taskId);
      if(key!==null)latest(revisions,key,r);
      else latest(standalone,keyOf(r.id)===null?'index:'+i:'id:'+keyOf(r.id),r);
    }
    const visits=[];
    function add(t,r,key){
      const current=t||r;
      if(!current||current.status!=='已完成'||!current.dogId||!current.activity)return;
      // A linked report must describe the same activity and dog; legacy reports
      // sometimes omit activity, in which case the existing task supplies it.
      const linked=r?.status==='已完成'&&String(r.dogId)===String(current.dogId)&&
        (!r.activity||r.activity===current.activity)?r:null;
      const actual=valid(t?.actualCareDate)?t.actualCareDate:valid(linked?.actualCareDate)?linked.actualCareDate:'';
      const planned=valid(t?.date)?t.date:valid(r?.taskDate)?r.taskDate:'';
      const verified=!!actual;
      const raw=verified?(t?.actualCareDate===actual?t.actualMinutes:undefined)??(linked?.actualCareDate===actual?linked.actualMinutes:undefined):undefined;
      const minutes=raw!==null&&raw!==undefined&&raw!==''&&Number.isFinite(Number(raw))&&Number(raw)>0&&Number(raw)<=1440?Number(raw):null;
      const data={...linked,...t,actualCareDate:actual,actualMinutes:minutes};
      visits.push({id:key,dogId:current.dogId,activity:current.activity,date:actual,plannedDate:planned,day:dayNumber(actual),verified,minutes,
        taskId:t?.id??r?.taskId,task:t||null,record:linked,data});
    }
    for(const [key,t] of taskMap)add(t,revisions.get(key),'task:'+key);
    for(const [key,r] of revisions)if(!taskMap.has(key))add(null,r,'task:'+key);
    for(const [key,r] of standalone)add(null,r,'record:'+key);
    // Id-less tasks are old imports; retain as separate observations, never
    // guess identity from a matching activity/day.
    for(const [i,t] of (tasks||[]).entries())if(t&&keyOf(t.id)===null)add(t,null,'task-index:'+i);
    return visits.sort((a,b)=>b.date.localeCompare(a.date)||b.plannedDate.localeCompare(a.plannedDate));
  }

  function dashboard(dogs, tasks, records, start, end) {
    const first=dayNumber(start), last=dayNumber(end), days=last-first+1;
    const inRange=n=>Number.isFinite(n)&&n>=first&&n<=last;
    const dateOf=n=>new Date(n*DAY).toISOString().slice(0,10);
    const ids=new Set(dogs.map(d=>d.id));
    const relevant=tasks.filter(t=>ids.has(t.dogId)&&companionship.has(t.activity));
    const scheduled=relevant.filter(t=>inRange(dayNumber(t.date)));
    const visits=completedActivities(tasks,records).filter(v=>ids.has(v.dogId)&&companionship.has(v.activity)&&
      (v.verified?inRange(v.day):!v.plannedDate||inRange(dayNumber(v.plannedDate))));
    // Index once rather than scan all records once for every dog.
    const groupByDog=items=>{const map=new Map();for(const item of items){let list=map.get(item.dogId);if(!list)map.set(item.dogId,list=[]);list.push(item);}return map;};
    const visitsByDog=groupByDog(visits),scheduledByDog=groupByDog(scheduled);
    const frequency=dogs.map(d=>{
      const interval=Math.max(1,Math.floor(Number(d.daysInterval)||2));
      const expected=Math.ceil(days/interval),rows=visitsByDog.get(d.id)||[];
      const confirmed=[...new Set(rows.filter(v=>v.verified).map(v=>v.day))].sort((a,b)=>a-b);
      const legacy=[...new Set(rows.filter(v=>!v.verified&&v.plannedDate&&!confirmed.includes(dayNumber(v.plannedDate))).map(v=>v.plannedDate))];
      const undated=rows.filter(v=>!v.verified&&!v.plannedDate).length;
      const count=confirmed.length, planned=scheduledByDog.get(d.id)||[];
      const explicitlyMissed=planned.filter(t=>canceledStatuses.has(t.status)||postponedStatuses.has(t.status)).length;
      const met=count>=expected&&confirmed[0]-first<interval&&last-confirmed.at(-1)<interval&&confirmed.every((n,i)=>!i||n-confirmed[i-1]<=interval);
      return {dogId:d.id,interval,expected,count,legacy:legacy.length,undated,missing:Math.max(0,expected-count),met,planned:planned.length,explicitlyMissed,rows};
    });
    const types=[...companionship].map(name=>({name,rows:visits.filter(v=>v.activity===name&&v.verified)}));
    const bucketSize=days<=7?1:days<=30?5:15;
    const trend=[];
    for(let n=first;n<=last;n+=bucketSize){
      const finish=Math.min(last,n+bucketSize-1),rows=visits.filter(v=>v.verified&&v.day>=n&&v.day<=finish);
      const planned=scheduled.filter(t=>dayNumber(t.date)>=n&&dayNumber(t.date)<=finish);
      const legacy=visits.filter(v=>!v.verified&&dayNumber(v.plannedDate)>=n&&dayNumber(v.plannedDate)<=finish).length;
      trend.push({start:dateOf(n),end:dateOf(finish),count:new Set(rows.map(v=>v.dogId+'|'+v.date)).size,rows,legacy,planned:planned.length,missed:planned.filter(t=>canceledStatuses.has(t.status)||postponedStatuses.has(t.status)).length});
    }
    const actual=visits.filter(v=>v.verified);
    return {frequency,types,trend,actual,legacy:visits.filter(v=>!v.verified),scheduled:scheduled.length,covered:frequency.filter(f=>f.count>0).length,met:frequency.filter(f=>f.met).length,missing:frequency.reduce((n,f)=>n+f.missing,0),minutes:actual.reduce((n,v)=>n+(v.minutes??0),0),minutesRecorded:actual.filter(v=>v.minutes!==null).length};
  }

  // Paginate only the displayed dogs; all dashboard calculations still use all dogs.
  function dogListPage(ordered, review, names, {page=0,query='',priority=false}={}) {
    const term=String(query).trim().toLocaleLowerCase(),size=10;
    const filtered=ordered.filter(f=>(!priority||review.get(f.dogId)?.attention)&&
      (!term||String(names.get(f.dogId)||'').toLocaleLowerCase().includes(term)));
    const total=filtered.length,pages=Math.max(1,Math.ceil(total/size));
    page=Math.min(pages-1,Math.max(0,Math.floor(Number(page)||0)));
    const start=page*size;
    return {page,pages,start,total,rows:filtered.slice(start,start+size)};
  }

  const api = { summarize, trendSegments, dashboard, completedActivities, dogListPage };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EbondCareStats = api;
})(globalThis);
