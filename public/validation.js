(function (root) {
  'use strict';
  const minute = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '') ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : NaN;
  function validateTask(t, existing, staff, dogs) {
    if (!t || typeof t !== 'object') return '活動格式錯誤';
    const person = staff.find(s => s.id === t.staffId), dog = dogs.find(d => d.id === t.dogId);
    if (!person || !dog) return '狗狗或照護人員不存在';
    if (typeof t.activity !== 'string' || !t.activity.trim() || t.activity.length > 100) return '請填寫活動內容';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date || '')) return '日期格式錯誤';
    const date = new Date(t.date + 'T12:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== t.date) return '日期不存在';
    const start = minute(t.time), duration = t.minutes;
    if (!Number.isFinite(start) || !Number.isInteger(duration) || duration < 15 || duration > 120 || start + duration > 1440) return '活動時間或長度無效';
    if (person.status === '暫停服務') return '此志工目前暫停服務';
    const day = date.getUTCDay();
    if (!person.shifts?.includes(day)) return `${person.name} 當天未排班`;
    const slots = person.availability?.[day];
    if (slots && !slots.some(s => start >= minute(s.start) && start + duration <= minute(s.end))) return '活動不在志工可排班時段內';
    const ability = person.ability || '';
    const category = /散步|遛狗/.test(t.activity) ? '散步' : t.activity;
    if (ability && !(ability.includes(category) || (category === '散步' && ability.includes('遛狗')))) return '活動不符合志工照護能力';
    if (dog.size && person.sizes?.length && !person.sizes.includes(dog.size)) return '犬型不符合志工可照護對象';
    if ((person.restrictions || []).some(r => (r.includes('大型') && dog.size === '大型犬') || (r.includes('膽小') && /膽小/.test(dog.habit)) || (r.includes('好動') && /好動/.test(dog.habit)))) return '狗狗需求與志工限制條件不符';
    const conflict = existing.some(x => x && (t.id === undefined || x.id !== t.id) && x.date === t.date && (x.staffId === t.staffId || x.dogId === t.dogId) && start < minute(x.time) + Number(x.minutes) && minute(x.time) < start + duration);
    if (conflict) return '照護人員或狗狗的活動時段重疊';
    return '';
  }
  if (typeof module !== 'undefined') module.exports = { validateTask, minute };
  else root.CareValidation = { validateTask, minute };
})(globalThis);
