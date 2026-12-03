'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const handoff=require('../public/care-handoff.js');
const base={id:'a',dogId:'d1',activity:'陪伴',date:'2026-12-03',status:'待開始'};
const meta={id:'r1',date:'2026-12-03',savedAt:'2026-12-03T10:00:00Z',assigneeName:'小林'};

test('keeps a completed care task visible if it still has a handoff note',()=>{
  const next={...base,status:'已完成',handoffNote:'下一班請留意飲水'};
  const summary=handoff.summarize([next,{...base,id:'b',date:'2026-12-02'},{...base,id:'c',status:'延期'},{...base,id:'d',date:'2026-12-04'},{...base,id:'e',date:'2026-12-05'},{...base,id:'f',status:'已取消',handoffNote:'不應顯示'}],[], '2026-12-03','2026-12-04');
  assert.deepEqual(summary.flagged.map(t=>t.id),['a']);
  assert.deepEqual(summary.pending.map(t=>t.id),['b','c','d']);
});
test('keeps accountable reporter separate from assignee and can clear the instruction',()=>{
  const u=handoff.edit(base,{status:'已完成',note:'已完成',handoffNote:'  請換水  '},'小張',meta);
  assert.equal(u.changes.handoffNote,'請換水');
  assert.equal(u.record.author,'小張');
  assert.equal(u.record.assigneeName,'小林');
  assert.equal(base.handoffNote,undefined);
  const done={...base,...u.changes};
  const clear=handoff.edit(done,{status:'已完成',note:'已完成',handoffNote:''},'小林',meta);
  assert.equal(clear.changes.handoffNote,'');
  assert.equal(clear.record.handoffChanged,true);
  const summary=handoff.summarize([{...done,...clear.changes}],[],meta.date,'2026-12-04');
  assert.deepEqual(summary.flagged,[]);
  assert.deepEqual(summary.pending,[]);
});
test('escape editable text and leave the reporter unknown for legacy records',()=>{
  const s=handoff.summarize([{...base,handoffNote:'<script>bad</script>'}],[{dogId:'d1',activity:'陪伴',date:meta.date}],meta.date,'2026-12-04');
  const html=handoff.render(s,{dog:()=>'<旺旺>',staff:()=>'"王"'});
  assert.match(html,/未記錄回報人/);
  assert.match(html,/&lt;旺旺&gt;/);
  assert.match(html,/&lt;script&gt;/);
  assert.doesNotMatch(html,/<script>/);
});
test('keeps a shift-based handoff and reporter through backup and restore',()=>{
  const backup=require('../public/backup-data.js');
  const update=handoff.edit(base,{status:'已完成',note:'完成',handoffNote:'水碗已補，晚班再確認'},'小張',meta);
  const task={...base,staffId:'s1',shift:'pm',minutes:20,...update.changes};
  const data={user:{name:'小張',role:'照護人員'},dogs:[],staff:[],tasks:[task],records:[update.record]};
  const restored=backup.clean(backup.pack(data));
  assert.deepEqual(restored.tasks,[task]);
  assert.deepEqual(restored.records,[update.record]);
});
