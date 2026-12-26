const assert = require('node:assert/strict');
const test = require('node:test');
const {reviewSuggestions,schedule} = require('../server');
const monday='2027-01-04', last='2027-01-10', today='2027-01-04';
const confirmed={ [monday]:{dates:[monday],slots:{[monday]:['pm']}} };
const dogs=[{id:'d4',name:'旺旺',daysInterval:3}];
const staff=[
  {id:'s1',name:'小林',availableDates:[monday],weeklyAvailability:confirmed},
  {id:'s2',name:'小陳',availableDates:[monday],weeklyAvailability:confirmed,leaveStart:monday,leaveEnd:monday},
  {id:'s3',name:'阿庭',availableDates:['2027-01-11']},
];
const data={dogs,staff,tasks:[],startDate:monday};
const task={dogId:'d4',staffId:'s1',date:monday,shift:'pm',activity:'陪伴互動',minutes:20};
test('Gemini candidates safely report why a recognized dog was not assigned',()=>{
  const report=reviewSuggestions({tasks:[{...task,staffId:'s2'},task,{...task,dogId:'not-real'},{...task,staffId:'s3',date:'2027-01-11'},null]},data,last,today);
  assert.equal(report.source,'gemini');
  assert.equal(report.tasks.length,1);
  assert.equal(report.rejected,4);
  assert.deepEqual(report.rejectedDetails,[
    {dogId:'d4',date:monday,reason:'照護人員當日請假'},
    {dogId:'',date:monday,reason:'狗狗或照護人員不存在'},
    {dogId:'d4',date:'2027-01-11',reason:'不在有效排程日期範圍'},
    {dogId:'',date:'',reason:'不在有效排程日期範圍'},
  ]);
});
test('schedule handler validates mocked Gemini results before returning',async()=>{
  process.env.GEMINI_API_KEY='local-test-only';
  const orig=global.fetch;
  global.fetch=async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({tasks:[{...task,staffId:'s2'},task]})}]}}]}),{status:200});
  try {
    const report=await schedule(data,undefined,today);
    assert.equal(report.source,'gemini');
    assert.equal(report.rejectedDetails[0].reason,'照護人員當日請假');
  }finally{global.fetch=orig;delete process.env.GEMINI_API_KEY;}
});
