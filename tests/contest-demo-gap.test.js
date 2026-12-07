const assert = require('node:assert/strict');
const test = require('node:test');
const {scenario,noCover,chooseReplacement,ineligibleReason} = require('../public/contest-demo');
test('normal scenario recommends the familiar qualified volunteer', () => {
  assert.equal(chooseReplacement(scenario)?.name,'小林');
});
test('gap scenario keeps the assignment empty and explains all blockers', () => {
  assert.equal(chooseReplacement(noCover),null);
  assert.deepEqual(noCover.volunteers.map(v=>ineligibleReason(noCover,v)),[
    '已請假','可服務到 16:10，未涵蓋完整活動','同時段已有其他任務'
  ]);
  assert.equal(chooseReplacement(scenario)?.name,'小林');
});
test('adjacent, non-overlapping tasks do not create a conflict', () => {
  const x = {...scenario.volunteers[1], busy:[[950,960],[980,1000]]};
  assert.equal(ineligibleReason(scenario,x),'');
});
