(function (root) {
  'use strict';
  const minute = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '') ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : NaN;
  function shiftHours(value) {
    if(value==null)return {am:['09:30','12:00'],pm:['13:30','16:00']};
    if(!['am','pm'].every(k=>Array.isArray(value[k])&&value[k].length===2&&value[k].every(v=>typeof v==='string'&&Number.isFinite(minute(v)))))return null;
    const a=value.am.map(minute),p=value.pm.map(minute);
    return a[0]<a[1]&&a[1]<=p[0]&&p[0]<p[1]?{am:[...value.am],pm:[...value.pm]}:null;
  }
  const careConstraints={normal:'正常陪伴',experienced:'需有經驗者陪伴',quiet:'限安靜陪伴互動',paused:'暫停陪伴',review:'資料不足，待確認'};
  const companionship=activity=>['戶外散步','陪伴互動','嗅聞遊戲','室內遊戲'].includes(activity);
  function companionConstraint(dog){const v=dog?.careConstraint;return v==null||v===''?'normal':Object.hasOwn(careConstraints,v)?v:'review';}
  function companionHold(dog){const c=companionConstraint(dog);return c==='paused'?'犬隻已暫停陪伴':c==='review'?'犬隻資料待確認，暫不安排陪伴':'';}
  function companionSafety(dog,person,activity){
    if(!companionship(activity))return '';
    const hold=companionHold(dog);if(hold)return hold;
    if ((!dog?.size||dog.size==='未設定')&&(person?.sizes?.length||(person?.restrictions||[]).some(r=>/大型|中型|小型|犬型|體型/.test(r))))return '犬隻體型待確認，無法核對人員照護限制';
    if (dog?.size&&person?.sizes?.length&&!person.sizes.includes(dog.size))return '犬型不符合志工可照護對象';
    const c=companionConstraint(dog),skill=String(person?.ability||'')+' '+String(person?.experience||'');
    if(c==='quiet'&&activity!=='陪伴互動')return '此犬隻僅可安排安靜陪伴互動';
    if((c==='quiet'||c==='experienced')&&!/陪伴|安撫|敏感犬|膽小犬/.test(skill))return '此犬隻須由有陪伴經驗的人員照護';
    return '';
  }
  function validateTask(t, existing, staff, dogs, hours) {
    if (!t || typeof t !== 'object') return '活動格式錯誤';
    const person = staff.find(s => s.id === t.staffId), dog = dogs.find(d => d.id === t.dogId);
    if (!person || !dog) return '狗狗或照護人員不存在';
    if (typeof t.activity !== 'string' || !t.activity.trim() || t.activity.length > 100) return '請填寫活動內容';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date || '')) return '日期格式錯誤';
    const date = new Date(t.date + 'T12:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== t.date) return '日期不存在';
    // Activities are assigned to a date, not to a fixed clock time.
    // Keep the duration as an estimate for workload, not a time-slot constraint.
    const duration = t.minutes;
    if (!Number.isInteger(duration) || duration < 15 || duration > 120) return '活動預估長度無效';
    if (person.status === '暫停服務') return '此志工目前暫停服務';
    const day = date.getUTCDay();
    const monday = new Date(date);
    monday.setUTCDate(monday.getUTCDate() - (day + 6) % 7);
    const week = monday.toISOString().slice(0, 10);
    const response = person.weeklyAvailability?.[week];
    if (person.leaveStart && person.leaveEnd && t.date >= person.leaveStart && t.date <= person.leaveEnd) return '照護人員當日請假';
    if (response) {
      if (!Array.isArray(response.dates) || !response.dates.includes(t.date)) return '照護人員當日無法出勤';
      if (response.slots) {
        if (!['am','pm'].includes(t.shift)) return '請指定上午或下午班別';
        if (!response.slots[t.date]?.includes(t.shift)) return '照護人員該班別無法出勤';
        const load = (existing || []).filter(x=>x.id!==t.id||!t.id).filter(x=>x.staffId===t.staffId&&x.date===t.date&&(!x.shift||x.shift===t.shift)&&x.status!=='已取消').reduce((n,x)=>n+(Number(x.minutes)||0),0);
        const config=shiftHours(hours);if(!config)return '班別時間設定錯誤';const [start,end]=config[t.shift].map(minute);if(load+duration>end-start)return '該班別照護時間超過'+(end-start)+'分鐘';
      }
    } else if (Array.isArray(person.availableDates)) {
      if (!person.availableDates.includes(t.date)) return '照護人員當日未確認出勤';
    } else if (!person.shifts?.includes(day)) return '照護人員當日未排班';
    const safety=companionSafety(dog,person,t.activity);if(safety)return safety;
    // Missing size must not bypass a declared handling limitation.
    if ((!dog.size||dog.size==='未設定')&&(person.sizes?.length||(person.restrictions||[]).some(r=>/大型|中型|小型|犬型|體型/.test(r))))return '犬隻體型待確認，無法核對人員照護限制';
    if (dog.size && person.sizes?.length && !person.sizes.includes(dog.size)) return '犬型不符合志工可照護對象';
    if ((person.restrictions || []).some(r => (r.includes('大型') && dog.size === '大型犬') || (r.includes('膽小') && /膽小/.test(dog.habit)) || (r.includes('好動') && /好動/.test(dog.habit)))) return '狗狗需求與志工限制條件不符';
    return '';
  }
  if (typeof module !== 'undefined') module.exports = { validateTask, minute, shiftHours, careConstraints, companionConstraint, companionHold, companionSafety };
  else root.CareValidation = { validateTask, minute, shiftHours, careConstraints, companionConstraint, companionHold, companionSafety };
})(globalThis);
