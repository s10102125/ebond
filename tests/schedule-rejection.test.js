const assert = require('node:assert/strict');
const test = require('node:test');
const {reviewSuggestions,schedule} = require('../server');
const monday='2026-12-07', last='2026-12-13';
const dogs=[{id:'d4',name:'旺旺',daysInterval:3}];
const staff=[
  {id:'s1',name:'小林',availableDates:[monday]},
  {id:'s2',name:'小陳',availableDates:[monday],leaveStart:monday,leaveEnd:monday},
  {id:'s3',name:'阿庭',availableDates:['2026-12-14']},
];
const data={dogs,staff,tasks:[],startDate:monday};
const task={dogId:'d4',staffId:'s1',date:monday,shift:'pm',activity:'陪伴互動',minutes:20};
test('Gemini candidates safely report why a recognized dog was not assigned',()=>{
  const report=reviewSuggestions({tasks:[task,{...task,staffId:'s2'},{...task,dogId:'not-real'},{...task,staffId:'s3',date:'2026-12-14'},null]},data,last);
  assert.equal(report.source,'gemini');
  assert.equal(report.tasks.length,1);
  assert.equal(report.rejected,4);
  assert.deepEqual(report.rejectedDetails,[
    {dogId:'d4',date:monday,reason:'照護人員當日請假'},
    {dogId:'',date:monday,reason:'狗狗或照護人員不存在'},
    {dogId:'d4',date:'2026-12-14',reason:'不在指定週範圍'},
    {dogId:'',date:'',reason:'建議格式不正確'},
  ]);
});
test('schedule handler validates mocked Gemini results before returning',async()=>{
  process.env.GEMINI_API_KEY='local-test-only';
  const orig=global.fetch;
  global.fetch=async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({tasks:[task,{...task,staffId:'s2'}]})}]}}]}),{status:200});
  try {
    const report=await schedule(data);
    assert.equal(report.source,'gemini');
    assert.equal(report.rejectedDetails[0].reason,'照護人員當日請假');
  }finally{global.fetch=orig;delete process.env.GEMINI_API_KEY;}
});
