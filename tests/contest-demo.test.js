'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chooseReplacement, scenario} = require('../public/contest-demo.js');

test('chooses the available skilled and unbooked volunteer', () => {
  assert.equal(chooseReplacement(scenario).name, '小林');
});
test('rejects absence, missing skill, partial shift coverage and existing overlap', () => {
  const good = scenario.volunteers[1];
  const volunteers = [
    {...good, available:false},
    {...good, skills:[]},
    {...good, shift:[scenario.start+1, scenario.end]},
    {...good, shift:[scenario.start, scenario.end-1]},
    {...good, busy:[[scenario.start-5, scenario.start+1]]},
  ];
  assert.equal(chooseReplacement({...scenario, volunteers}), null);
});
test('permits a non-overlapping adjacent task without editing the inputs', () => {
  const volunteers = [{...scenario.volunteers[1], busy:[[scenario.start-20, scenario.start],[scenario.end, scenario.end+20]]}];
  const input = {...scenario, volunteers};
  const before = structuredClone(input);
  assert.ok(chooseReplacement(input));
  assert.deepEqual(input, before);
});
