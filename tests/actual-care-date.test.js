'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const care = require('../public/care-priority.js');
const handoff = require('../public/care-handoff.js');
const backup = require('../public/backup-data.js');

const today = '2026-12-07';
const dog = {id: 'wang', name: '旺旺', daysInterval: 3, lastActivity: '2026-12-01', lastCompanionship: '2026-12-01'};
const lateTask = {id: 'care1', dogId: dog.id, staffId: 'staff1', date: '2026-12-01', time: '16:00', minutes: 20, activity: '陪伴互動', status: '已完成'};

test('late care uses actual date without changing the schedule or report date', () => {
 const task = {...lateTask, actualCareDate: '2026-12-06'};
 const result = care.review([dog],[task],[],today)[0];
 assert.equal(result.lastCare, '2026-12-06');
 assert.equal(result.overdue, 0);
 assert.equal(task.date, '2026-12-01');
 const summary = handoff.summarize([task],[{dogId: dog.id, taskId: task.id, activity: task.activity, status: task.status, date: today, taskDate: task.date, actualCareDate: task.actualCareDate}],today,'2026-12-08');
 assert.match(handoff.render(summary,{dog:()=>dog.name,staff:()=> '小林'}),/實際照護：2026-12-06 · 回報：2026-12-07/);
});

test('legacy planned date remains readable but invalid or future actual dates cannot suppress overdue', () => {
 assert.equal(care.completionDate(lateTask,today),'2026-12-01');
 for(const bad of ['2026-12-08','2026-02-30','2026-1-1','']) {
   assert.equal(care.validCareDate(bad,today), false);
   assert.equal(care.review([dog],[{...lateTask,actualCareDate:bad}],[],today)[0].overdue,3);
 }
 assert.equal(care.validCareDate(today,today), true);
 const unknown=care.review([{...dog,lastCompanionship:undefined}],[lateTask],[],today)[0];
 assert.equal(unknown.lastCare,'');assert.equal(unknown.days,null);assert.equal(unknown.needsSchedule,true);
 assert.equal(care.completionDate({...lateTask,date:'2026-12-08'},today),'');
});

test('reopening or delaying does not retain care from the formerly completed task', () => {
 const done = {...lateTask,actualCareDate:today};
 for(const status of ['待開始','進行中','延期','已取消']) {
  const result = care.review([dog],[{...done,status}],[],today)[0];
  assert.equal(result.overdue,3);
 }
});

test('JSON backup round-trips actual care dates without adding dates to legacy entries', () => {
 const input={user:{name:'測試',role:'管理員'},dogs:[],staff:[],tasks:[{...lateTask,actualCareDate:'2026-12-06'},{...lateTask,id:'legacy'}],records:[{id:'r1',status:'已完成',date:today,taskDate:lateTask.date,actualCareDate:'2026-12-06'}]};
 const result=backup.clean(backup.pack(input));
 assert.equal(result.tasks[0].actualCareDate,'2026-12-06');
 assert.equal(result.records[0].actualCareDate,'2026-12-06');
 assert.equal(result.tasks[1].actualCareDate,undefined);
 assert.throws(()=>backup.clean({...input,tasks:[{...lateTask,actualCareDate:'2026-02-30'}]}),/實際照護日期/);
});
