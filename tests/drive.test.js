'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {createDrive}=require('../drive');const Backup=require('../public/backup-data');
const dataset={user:{name:'Test',role:'照護人員',apiKey:'secret'},dogs:[{id:'d1',name:'Dog',age:3,habit:'quiet',daysInterval:2,lastActivity:'2026-11-11'}],staff:[{id:'s1',name:'Staff',ability:'陪伴互動',shifts:[1]}],tasks:[],records:[],GEMINI_API_KEY:'secret'};
function fixture(fetcher){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pets-drive-'));const file=path.join(dir,'drive.json');const service=createDrive({configPath:file,port:3000,fetcher});service.configure({clientId:'test.apps.googleusercontent.com',clientSecret:'client-secret'});return {service,file,dispose:()=>fs.rmSync(dir,{recursive:true,force:true})};}
const response=data=>new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
test('backup allowlist excludes secrets and rejects malformed records',()=>{const p=Backup.pack(dataset);assert.ok(!JSON.stringify(p).includes('secret'));assert.equal(p.version,1);assert.deepEqual(Backup.clean(p),p.data);assert.throws(()=>Backup.clean({...dataset,staff:[{id:'x',name:'X',shifts:'bad'}]}));assert.throws(()=>Backup.clean({...dataset,dogs:[...dataset.dogs,...dataset.dogs]}));});
test('OAuth uses one-time state and PKCE; settings never reveal credentials',async()=>{let calls=0;const f=fixture(async(url,opts)=>{calls++;assert.ok(opts.body.includes('code_verifier='));return response({access_token:'access-secret',refresh_token:'refresh-secret',expires_in:3600,scope:'https://www.googleapis.com/auth/drive.file'});});try{
 assert.equal(f.service.status().connected,false);assert.ok(!JSON.stringify(f.service.status()).includes('client-secret'));const url=new URL(f.service.start().url);assert.equal(url.searchParams.get('code_challenge_method'),'S256');assert.equal(url.searchParams.get('scope'),'https://www.googleapis.com/auth/drive.file');
 await assert.rejects(f.service.callback(new URLSearchParams({state:'wrong',code:'x'})),/過期/);assert.equal(calls,0);
 const params=new URLSearchParams({state:url.searchParams.get('state'),code:'x'});await f.service.callback(params);assert.equal(f.service.status().connected,true);await assert.rejects(f.service.callback(params),/過期/);assert.equal(calls,1);assert.ok(!JSON.stringify(f.service.status()).includes('refresh-secret'));
 }finally{f.dispose();}});
test('upload sanitizes contents, lists app-only files, verifies metadata before restore',async()=>{
 let uploaded=false,foreign=false;const f=fixture(async(url,opts)=>{
 if(url.includes('oauth2.googleapis.com/token'))return response({access_token:'access',refresh_token:'refresh',scope:'https://www.googleapis.com/auth/drive.file'});
 assert.equal(opts.headers.Authorization,'Bearer access');
 if(url.includes('/upload/')){uploaded=true;assert.ok(!opts.body.includes('secret'));assert.ok(opts.body.includes('yibanyiban-backup'));return response({id:'backup1',name:'backup.json'});}
 if(url.includes('alt=media'))return response(Backup.pack(dataset));
 if(url.includes('/files/'))return response({name:'backup.json',size:100,appProperties:{app:foreign?'another-app':'yibanyiban-backup'}});
 const parsed=new URL(url);assert.match(parsed.searchParams.get('q'),/appProperties/);return response({files:[{id:'backup1',name:'backup.json'}],nextPageToken:'next'});
 });try{
 const state=new URL(f.service.start().url).searchParams.get('state');await f.service.callback(new URLSearchParams({state,code:'ok'}));await f.service.upload(dataset);assert.ok(uploaded);assert.equal((await f.service.list()).nextPageToken,'next');assert.equal((await f.service.restore('backup1')).data.dogs.length,1);foreign=true;await assert.rejects(f.service.restore('backup1'),/不是/);
 }finally{f.dispose();}
});
test('revoked refresh authorization clears connection without exposing upstream secrets',async()=>{const f=fixture(async()=>new Response(JSON.stringify({error:'invalid_grant',description:'sensitive'}),{status:400}));try{const c=JSON.parse(fs.readFileSync(f.file));fs.writeFileSync(f.file,JSON.stringify({...c,refreshToken:'old'}));await assert.rejects(f.service.list(),/重新連接/);assert.equal(f.service.status().connected,false);}finally{f.dispose();}});
test('cancelled OAuth and changed settings cannot complete pending authorization',async()=>{const f=fixture(async()=>{throw Error('should not call');});try{let state=new URL(f.service.start().url).searchParams.get('state');await assert.rejects(f.service.callback(new URLSearchParams({state,error:'access_denied'})),/取消/);state=new URL(f.service.start().url).searchParams.get('state');f.service.configure({clientId:'new.apps.googleusercontent.com',clientSecret:'new-secret'});await assert.rejects(f.service.callback(new URLSearchParams({state,code:'old'})),/無效/);}finally{f.dispose();}});
