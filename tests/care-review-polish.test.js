'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const p=require('../public/month-planner'),v=require('../public/validation'),priority=require('../public/care-priority');
const date='2027-01-01',week=p.monday(date),staff=[{id:'s',ability:'陪伴安撫、散步',weeklyAvailability:{[week]:{dates:[date],slots:{[date]:['am']}}}}];
const dog={id:'d',size:'中型犬',daysInterval:1};
const row={dogId:'d',staffId:'s',date,shift:'am',activity:'陪伴互動',minutes:20};
const check=(t,other,dogs=[dog],people=staff)=>p.validateSuggestion(t,other,people,dogs,null,date,date,date);
test('held dogs are blocked in manual, model and pending planning without blocking unrelated care',()=>{
 for(const careConstraint of ['paused','review','invalid']){
  const d={...dog,careConstraint};assert.match(check(row,[],[d]),/暫/);assert.match(v.validateTask(row,[],staff,[d]),/暫/);
  const draft=p.plan({startDate:date,dogs:[d],staff,tasks:[]},date,date,{d:{activity:'戶外散步'}});
  assert.equal(draft.tasks.length,0);assert.equal(draft.pending.length,0);assert.equal(draft.gaps.length,0);assert.equal(draft.blockedDogs.length,1);
  assert.equal(v.companionSafety(d,staff[0],'沐浴清潔'),'');
 }
 assert.equal(priority.review([{...dog,careConstraint:'paused'}],[],[],date)[0].needsSchedule,false);
});
test('unknown size cannot bypass handling restrictions; quiet and experience constraints shared',()=>{
 const d={...dog,size:''};assert.match(check(row,[],[d],[{...staff[0],sizes:['小型犬']}]),/體型/);
 assert.match(check(row,[],[d],[{...staff[0],restrictions:['不可大型犬']}]),/體型/);
 assert.equal(check(row,[],[d]),'');
 assert.match(check({...row,activity:'戶外散步'},[],[{...dog,careConstraint:'quiet'}]),/安靜/);
 assert.match(check(row,[],[{...dog,careConstraint:'experienced'}],[{...staff[0],ability:'清潔'}]),/經驗/);
 assert.equal(check(row,[],[{...dog,careConstraint:'quiet'}]),'');
});
test('draft edits are immutable, validated, source labelled, exclusion reversible and duplicate restore refused',()=>{
 const d={startDate:date,endDate:date,tasks:[{...row,reason:'原建議',recommendationSource:'gemini'}]};
 const edited=p.reviseDraft(d,'edit',0,{...row,minutes:25},check).draft;
 assert.equal(edited.tasks[0].recommendationSource,'manual');assert.equal(d.tasks[0].minutes,20);
 assert.ok(p.reviseDraft(d,'edit',0,{...row,shift:'pm'},check).error);
 const removed=p.reviseDraft(edited,'exclude',0,{},check).draft;
 assert.equal(removed.tasks.length,0);assert.equal(removed.excluded.length,1);
 assert.ok(p.reviseDraft({...removed,tasks:[row]},'restore',0,{},check).error);
 const restored=p.reviseDraft(removed,'restore',0,{},check).draft;
 assert.equal(restored.tasks.length,1);assert.equal(restored.excluded.length,0);
 assert.deepEqual(p.draftSummary(restored,[{...row,status:'已取消'}],[dog]),{rows:[{dogId:'d',before:0,after:1,added:1}],staff:[{staffId:'s',count:1,minutes:25}],before:0,after:1});
});
