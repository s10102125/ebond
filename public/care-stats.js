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

  const api = { summarize, trendSegments };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EbondCareStats = api;
})(globalThis);
