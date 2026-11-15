'use strict';
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const http=require('node:http');
const {validateTask}=require('../public/validation');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pets-test-'));
process.env.PORT='3317';process.env.SETTINGS_FILE=path.join(dir,'settings.json');process.env.GEMINI_API_KEY='';
const {server}=require('../server');
const ready=new Promise(resolve=>server.listen(3317,'127.0.0.1',resolve));
const person={id:'s1',name:'Test',shifts:[2],ability:'散步、陪伴互動',availability:{2:[{start:'09:00',end:'12:00'}]}};
const dogs=[{id:'d1',name:'Dog',habit:'',daysInterval:2,lastActivity:'2026-11-08'},{id:'d2',name:'Dog 2'}];
const task={dogId:'d1',staffId:'s1',date:'2026-11-10',time:'09:00',minutes:30,activity:'戶外散步'};
function request(url,method='GET',payload,headers={}){return ready.then(()=>new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port:3317,path:url,method,headers:{'Content-Type':'application/json',...headers}},res=>{let raw='';res.on('data',x=>raw+=x);res.on('end',()=>{let data;try{data=JSON.parse(raw)}catch{data=raw}resolve({status:res.statusCode,data,raw});});});req.on('error',reject);req.end(payload===undefined?undefined:JSON.stringify(payload));}));}
after(async()=>{await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});});
test('accept valid task; touching endpoints are not overlap',()=>{assert.equal(validateTask(task,[{...task,id:'old',time:'09:30'}],[person],dogs),'');});
test('reject asymmetric overlapping intervals',()=>{assert.match(validateTask({...task,time:'10:00',minutes:15},[{...task,id:'old',time:'09:30',minutes:60}],[person],dogs),/重疊/);});
test('reject same dog across different staff',()=>{assert.match(validateTask(task,[{...task,id:'old',staffId:'other'}],[person],dogs),/重疊/);});
test('reject unknown IDs, impossible dates and invalid time',()=>{for(const change of [{dogId:'none'},{date:'2026-02-30'},{time:'25:00'},{minutes:-5}])assert.ok(validateTask({...task,...change},[],[person],dogs));});
test('enforce availability and abilities',()=>{assert.match(validateTask({...task,time:'12:30'},[],[person],dogs),/時段/);assert.match(validateTask({...task,activity:'室內遊戲'},[],[person],dogs),/能力/);});
test('settings persist, never return secret, retain on empty input and clear',async()=>{
 const initial=await request('/api/settings');assert.equal(initial.status,200);const headers={'x-local-token':initial.data.token};
 const secret='test-only-fake-key';
 const saved=await request('/api/settings','PUT',{apiKey:secret,model:'gemini-2.5-flash'},headers);assert.equal(saved.status,200);assert.equal(saved.data.configured,true);assert.ok(!saved.raw.includes(secret));assert.equal(JSON.parse(fs.readFileSync(process.env.SETTINGS_FILE)).apiKey,secret);
 await request('/api/settings','PUT',{apiKey:'',model:'gemini-2.5-pro'},headers);assert.equal(JSON.parse(fs.readFileSync(process.env.SETTINGS_FILE)).apiKey,secret);
 await request('/api/settings','DELETE',undefined,headers);assert.equal((await request('/api/settings')).data.configured,false);
 assert.equal((await request('/api/gemini/test','POST',{},headers)).status,503);
});
test('reject cross origin, invalid token, malformed JSON and path',async()=>{
 assert.equal((await request('/api/settings','PUT',{})).status,403);
 assert.equal((await request('/api/settings','GET',undefined,{origin:'https://attacker.example'})).status,403);
 assert.equal((await request('/%zz')).status,400);
 assert.equal((await request('/.local/gemini.json')).status,404);
 const {data}=await request('/api/settings');assert.equal((await request('/api/settings','PUT',null,{'x-local-token':data.token})).status,400);
});
test('Gemini draft filters conflicts and out-of-range suggestions; upstream never leaks key',async()=>{
 const {data}=await request('/api/settings'),headers={'x-local-token':data.token};await request('/api/settings','PUT',{apiKey:'mock-key',model:'gemini-2.5-flash'},headers);
 const original=global.fetch;
 global.fetch=async(url,opts)=>{assert.equal(opts.headers['x-goog-api-key'],'mock-key');assert.ok(JSON.parse(opts.body).generationConfig.responseSchema);return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({reason:'test',tasks:[task,{...task,dogId:'d2'}, {...task,date:'2026-11-17'}]})}]}}]})};};
 try{const result=await request('/api/schedule','POST',{dogs,staff:[person],tasks:[],startDate:'2026-11-09'},headers);assert.equal(result.status,200);assert.equal(result.data.tasks.length,1);assert.equal(result.data.rejected,2);}
 finally{global.fetch=original;await request('/api/settings','DELETE',undefined,headers);}
});
