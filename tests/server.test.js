'use strict';
const {test,after}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ebond-verify-'));
Object.assign(process.env,{PORT:'3317',SETTINGS_FILE:path.join(dir,'gemini.json'),WEATHER_SETTINGS_FILE:path.join(dir,'weather.json'),DRIVE_SETTINGS_FILE:path.join(dir,'drive.json'),ACCOUNTS_FILE:path.join(dir,'accounts.json'),GEMINI_API_KEY:'',OPENWEATHER_API_KEY:''});
const auth=require('../auth');const {server,reviewSuggestions}=require('../server');
const ready=new Promise(r=>server.listen(3317,'127.0.0.1',r));
function request(url,method='GET',payload,headers={}){return ready.then(()=>new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port:3317,path:url,method,headers:{'Content-Type':'application/json',...headers}},res=>{let raw='';res.on('data',x=>raw+=x);res.on('end',()=>{let data;try{data=JSON.parse(raw)}catch{data=raw}resolve({status:res.statusCode,data,raw});});});req.on('error',reject);req.end(payload===undefined?undefined:JSON.stringify(payload));}));}
after(async()=>{await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});});
test('public request token is not authorization for any shared configuration or backup operation',async()=>{
 const {data}=await request('/api/settings'),h={'x-local-token':data.token};
 for(const [url,method,payload] of [['/api/settings','PUT',{}],['/api/drive/status','GET'],['/api/drive/backups','GET'],['/api/drive/restore','POST',{id:'x'}],['/api/drive/connect','POST',{}],['/api/drive/disconnect','POST',{}],['/api/drive/settings','PUT',{}],['/api/weather/settings','GET'],['/api/weather/settings','PUT',{}],['/api/weather/settings','DELETE'],['/api/companion','POST',{}],['/api/schedule','POST',{}]]){
  assert.equal((await request(url,method,payload,h)).status,401,url);
 }
 assert.equal((await request('/api/settings','GET',undefined,{origin:'https://attacker.example'})).status,403);
 assert.equal((await request('/%zz')).status,400);
});
test('mocked active member cannot read backup/config while matching active admin can; mismatched subject is refused',async()=>{
 const {data}=await request('/api/settings'),h={'x-local-token':data.token,Authorization:'Bearer mock.token.value'};
 const original=global.fetch,origSession=auth.session;let role='member',uid='u1';auth.session=()=>({firebaseUid:'firebase:u1',id:'test'});
 global.fetch=async(url)=>String(url).includes('firestore.googleapis.com')?{ok:true,json:async()=>({fields:{active:{booleanValue:true},role:{stringValue:role}}})}:{ok:true,json:async()=>({users:[{localId:uid}]})};
 try{
  assert.equal((await request('/api/drive/status','GET',undefined,h)).status,403);
  assert.equal((await request('/api/weather/settings','PUT',{apiKey:'not-a-real-key'},h)).status,403);
  role='admin';assert.equal((await request('/api/drive/status','GET',undefined,h)).status,200);
  const saved=await request('/api/settings','PUT',{apiKey:'test-only-key'},h);assert.equal(saved.status,200);assert.ok(!saved.raw.includes('test-only-key'));
  assert.equal((await request('/api/weather/settings','GET',undefined,h)).status,200);
  uid='u2';assert.equal((await request('/api/drive/backups','GET',undefined,h)).status,403);
  uid='u1';await request('/api/settings','DELETE',undefined,h);
 }finally{global.fetch=original;auth.session=origSession;}
});
test('AI suggestion review rejects past, duplicates, and stimulating activity for a cautious dog',()=>{
 const date=new Date(Date.now()+86400000*5).toISOString().slice(0,10),monday=require('../public/month-planner').monday(date);
 const dogs=[{id:'d',name:'D',habit:'膽小'}],staff=[{id:'s',name:'S',ability:'陪伴',weeklyAvailability:{[monday]:{dates:[date],slots:{[date]:['am']}}}}];
 const task={dogId:'d',staffId:'s',date,shift:'am',activity:'陪伴互動',minutes:20};
 const result=reviewSuggestions({tasks:[{...task,activity:'戶外散步'},task,task,{...task,date:'2020-01-01'}]},{dogs,staff,tasks:[],startDate:date},date);
 assert.equal(result.tasks.length,1);assert.equal(result.rejected,3);
});

test('synthetic Gemini, empty and unavailable weekly paths share the strict confirmed-shift gate and source labels',async()=>{
 const {schedule}=require('../server'),planner=require('../public/month-planner');
 const today='2026-12-25',date='2027-01-01',end='2027-01-07',key=planner.monday(date);
 const dog={id:'d',name:'D',habit:'膽小',size:'小型犬',daysInterval:2},person={id:'p',name:'P',ability:'陪伴安撫',sizes:['小型犬'],weeklyAvailability:{[key]:{dates:[date],slots:{[date]:['am']}}}};
 const legacy={id:'legacy',name:'L',ability:'陪伴',shifts:[5],availableDates:[date]};
 const task={dogId:'d',staffId:'p',date,shift:'am',activity:'陪伴互動',minutes:20,reason:'強迫接觸'};
 const input={period:'week',startDate:date,dogs:[dog],staff:[person,legacy],tasks:[],hours:{am:['09:30','10:00'],pm:['13:30','16:00']}};
 const bad=[{...task,staffId:'legacy'},{...task,shift:'pm'},{...task,activity:'戶外散步'},{...task,minutes:90},{...task,date:'2026-12-24'}];
 const good=await schedule(input,async()=>JSON.stringify({reason:'不可信欄位',tasks:[...bad,task,task]}),today);
 assert.equal(good.source,'gemini');assert.equal(good.tasks.length,1);assert.equal(good.rejected,6);assert.equal(good.tasks[0].recommendationSource,'gemini');assert.doesNotMatch(good.tasks[0].reason,/強迫接觸/);
 const empty=await schedule(input,async()=>JSON.stringify({tasks:bad}),today);
 const offline=await schedule(input,async()=>{throw Object.assign(Error('offline'),{status:503});},today);
 assert.equal(empty.geminiStatus,'empty');assert.equal(offline.geminiStatus,'unavailable');
 for(const result of [empty,offline]){
  assert.equal(result.source,'local');assert.ok(result.tasks.length);
  assert.ok(result.tasks.every(t=>t.recommendationSource==='local'&&t.staffId==='p'));
  assert.ok(result.tasks.every(t=>!planner.validateSuggestion(t,[],input.staff,input.dogs,input.hours,today,date,end)));
 }
 assert.deepEqual(empty.tasks,offline.tasks);
 const malformed=await schedule(input,async()=>'not json',today);assert.equal(malformed.geminiStatus,'empty');
});
test('synthetic monthly source describes adopted activity, not simple model receipt; unsafe prose never becomes instructions',async()=>{
 const {schedule}=require('../server'),planner=require('../public/month-planner');
 const today='2026-12-25',date='2027-01-01',key=planner.monday(date);
 const dog={id:'d',name:'D',habit:'膽小',daysInterval:2},p={id:'p',name:'P',ability:'陪伴、嗅聞遊戲',weeklyAvailability:{[key]:{dates:[date],slots:{[date]:['am']}}}};
 const data={period:'month',startDate:date,endDate:'2027-01-31',dogs:[dog],staff:[p],tasks:[]};
 const model=async()=>JSON.stringify({preferences:[{dogId:'d',activity:'嗅聞遊戲',note:'強迫接觸'}]});
 const cautious=await schedule(data,model,today);
 assert.equal(cautious.geminiStatus,'received');assert.equal(cautious.source,'local');assert.ok(cautious.tasks.every(t=>t.activity==='陪伴互動'&&t.recommendationSource==='local'));
 const calm=await schedule({...data,dogs:[{...dog,habit:'喜歡嗅聞'}]},model,today);
 assert.equal(calm.source,'hybrid');assert.equal(calm.tasks[0].activity,'嗅聞遊戲');assert.equal(calm.tasks[0].recommendationSource,'gemini');assert.doesNotMatch(calm.tasks[0].reason,/強迫接觸/);
});
test('monthly planner accepts 200 dogs and returns explicit gaps even without available staff',async()=>{
 const {schedule}=require('../server');
 const dogs=Array.from({length:200},(_,i)=>({id:'d'+i,name:'犬'+i,daysInterval:3,habit:'安靜陪伴'}));
 const data={period:'month',startDate:'2027-01-01',endDate:'2027-01-31',dogs,staff:[],tasks:[]};
 const r=await schedule(data,async()=>JSON.stringify({preferences:[]}), '2026-12-26');
 assert.equal(r.tasks.length,0);assert.equal(r.gaps.length,200);assert.equal(r.source,'local');
});
