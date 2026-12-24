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
