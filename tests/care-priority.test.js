const test=require('node:test');
const assert=require('node:assert/strict');
const {review}=require('../public/care-priority');
const {chooseReplacement,scenario}=require('../public/contest-demo');
const {schedulingContext,localSchedule}=require('../server');
const backup=require('../public/backup-data');
const today='2026-12-03';
const dogs=[{id:'d',name:'旺旺',lastActivity:'2026-11-29',lastCompanionship:'2026-11-29',daysInterval:3,age:2,habit:''},{id:'e',name:'豆豆',lastActivity:'2026-11-27',lastCompanionship:'2026-11-27',daysInterval:3,age:2,habit:''}];
const note={id:'r',dogId:'d',date:'2026-12-02',attentionSignal:'watch',note:'曾經退縮'};
test('只把逾期並標記最近觀察的狗列為高優先；不將餵食算成陪伴',()=>{
 const tasks=[{dogId:'d',date:today,activity:'餵食照護',status:'已完成'}];
 const list=review(dogs,tasks,[note],today);
 assert.equal(list[0].id,'d');assert.equal(list[0].highPriority,true);assert.equal(list[0].overdue,1);
 assert.equal(list[1].highPriority,false);
 const next=review(dogs,[...tasks,{dogId:'d',date:today,actualCareDate:today,activity:'陪伴互動',status:'已完成'}],[note],today).find(x=>x.id==='d');
 assert.equal(next.highPriority,false);assert.equal(next.overdue,0);assert.equal(next.observation,note);
});
test('解除標記、過期、未來或一般文字備註都不標記近期觀察',()=>{
 const clear={...note,date:today,attentionSignal:'clear'};
 for(const records of [[note,clear],[{...note,date:'2026-11-26'}],[{...note,date:'2026-12-04'}],[{...note,attentionSignal:undefined}]]){
  assert.equal(review(dogs,[],records,today).find(x=>x.id==='d').observation,null);
 }
});
test('範例符合出勤與能力才排入；優先熟悉旺旺的人，無人就不填',()=>{
 assert.equal(chooseReplacement(scenario)?.name,'小林');
 const spare={...scenario.volunteers[1],name:'其他人',familiarWithDog:false};
 assert.equal(chooseReplacement({...scenario,volunteers:[spare,...scenario.volunteers]})?.name,'小林');
 assert.equal(chooseReplacement({...scenario,volunteers:scenario.volunteers.filter(p=>p.name!=='小林')}),null);
});
test('排程上下文保留關注訊號與狗狗偏好，不傳照護備註或志工聯絡資料',()=>{
 const data=schedulingContext({dogs:[{...dogs[0],attentionRequested:true,calming:'安靜陪伴'}],staff:[{id:'p',name:'測試',email:'測試',notes:'private',ability:'陪伴'}],tasks:[{id:'t',dogId:'d',note:'private',handoffNote:'private'}]});
 assert.deepEqual(data.tasks,[{id:'t',dogId:'d'}]);assert.deepEqual(data.staff,[{id:'p',ability:'陪伴'}]);
 assert.equal(data.dogs[0].calming,'安靜陪伴');assert.equal(data.dogs[0].attentionRequested,true);
});
test('本地規則優先安排已標記犬隻，但不指派無陪伴能力的人',()=>{
 const date=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 const monday=require('../public/month-planner').monday(date);
 const data={startDate:date,dogs:[{...dogs[1],lastActivity:'2022-01-01'},{...dogs[0],lastActivity:'2022-01-01',attentionRequested:true}],staff:[{id:'p',name:'測試',weeklyAvailability:{[monday]:{dates:[date],slots:{[date]:['am','pm']}}},ability:'安靜陪伴'}],tasks:[]};
 assert.equal(localSchedule(data,date).tasks[0].dogId,'d');
 data.staff[0].ability='文書';
 assert.equal(localSchedule(data,date).tasks.some(t=>t.dogId==='d'),false);
});
test('備份保留敏感點、偏好與標記',()=>{
 const d={...dogs[0],sensitivity:'陌生人',calming:'安靜陪伴',lastCompanionship:'2026-12-02'};
 const b=backup.clean({user:{name:'示範',role:'志工'},dogs:[d],staff:[],tasks:[],records:[note]});
 assert.equal(b.dogs[0].lastCompanionship,'2026-12-02');assert.equal(b.dogs[0].sensitivity,'陌生人');
 assert.equal(b.dogs[0].calming,'安靜陪伴');assert.equal(b.records[0].attentionSignal,'watch');
});
