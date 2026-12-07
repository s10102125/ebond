'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { summarize, trendSegments } = require('../public/care-stats');
const dog = { id: 'wang', daysInterval: 3 };
const date = (n) => '2026-12-' + String(n).padStart(2, '0');
const task = (n, status, actual, activity = '陪伴互動') => ({ id: String(n), dogId: 'wang', date: date(n), status, ...(actual ? { actualCareDate: date(actual) } : {}), activity });

test('excludes canceled and postponed from valid plan and denominator, and shows each separately', () => {
  const result = summarize([dog], [task(2, '已取消'), task(3, '延期'), task(4, '已完成', 4), task(5, '待開始'), task(6, '進行中')], date(1), date(7));
  assert.deepEqual(
    [result.scheduled, result.completed, result.remaining, result.canceled, result.postponed, result.rate],
    [3, 1, 2, 1, 1, 33]
  );
});

test('counts late work by actual date, without raising the rate for unrelated scheduled tasks', () => {
  const carried = { ...task(1, '已完成', 6), date: '2026-11-30' };
  const other = task(5, '待開始');
  const result = summarize([dog], [carried, other], date(1), date(7));
  assert.deepEqual([result.scheduled, result.completed, result.remaining, result.rate], [1, 1, 1, 0]);
  const history = summarize([dog], [carried, other], '2026-11-24', '2026-11-30');
  assert.deepEqual([history.scheduled, history.completed, history.remaining, history.rate], [1, 0, 1, 0]);
});

test('legacy completion uses scheduled date; repeated same-day visits and feeding do not satisfy frequency', () => {
  const result = summarize([dog], [task(2, '已完成'), task(2, '已完成', 2), task(4, '已完成', 4, '餵食照護'), task(5, '已完成', 5)], date(1), date(7));
  assert.equal(result.completed, 4);
  assert.deepEqual(result.frequency, [{ dogId:'wang', expected:3, count:2, missing:1, met:false }]);
});

test('an empty week produces no rate and separates both sides of a chart gap', () => {
  const result = summarize([], [task(3, '已取消')], date(1), date(7));
  assert.equal(result.rate, null);
  assert.deepEqual(trendSegments([null, 0, 50, null, 75, null]), [
    [{ index:1, value:0 }, { index:2, value:50 }], [{ index:4, value:75 }]
  ]);
});

test('counts enough actual care days only if they are spaced across the window', () => {
  const clustered = summarize([dog], [task(1, '已完成'), task(2, '已完成'), task(3, '已完成')], date(1), date(7));
  const spaced = summarize([dog], [task(1, '已完成'), task(4, '已完成'), task(7, '已完成')], date(1), date(7));
  assert.equal(clustered.dogsMeetingFrequency, 0);
  assert.equal(spaced.dogsMeetingFrequency, 1);
});
