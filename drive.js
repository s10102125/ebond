'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const Backup=require('./public/backup-data');
const SCOPE='https://www.googleapis.com/auth/drive.file';
const LIMIT=4*1024*1024;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
function createDrive({configPath,port,fetcher=(...args)=>fetch(...args)}){
 const redirectUri=`http://localhost:${port}/oauth/google/callback`;
 const states=new Map();let access=null,refreshing=null,epoch=0;
 function read(){try{return JSON.parse(fs.readFileSync(configPath,'utf8'));}catch(e){if(e.code==='ENOENT')return {};throw fail('無法讀取 Google Drive 本機設定',500);}}
 function write(data){fs.mkdirSync(path.dirname(configPath),{recursive:true});fs.writeFileSync(configPath+'.tmp',JSON.stringify(data),{mode:0o600});fs.renameSync(configPath+'.tmp',configPath);}
 function status(){const c=read();return {configured:!!(c.clientId&&c.clientSecret),connected:!!c.refreshToken,clientId:c.clientId||'',secretSaved:!!c.clientSecret,redirectUri};}
 function configure(input){
  if(typeof input.clientId!=='string'||! /^[\w.-]+\.apps\.googleusercontent\.com$/.test(input.clientId.trim()))throw fail('請填入 Google OAuth 用戶端 ID');
  if(input.clientSecret!==undefined&&(typeof input.clientSecret!=='string'||input.clientSecret.length>500||/\s/.test(input.clientSecret)))throw fail('用戶端密鑰格式不正確');
  const old=read(),clientId=input.clientId.trim(),clientSecret=input.clientSecret||old.clientSecret;
  if(!clientSecret)throw fail('請填入用戶端密鑰');
  const changed=clientId!==old.clientId||clientSecret!==old.clientSecret;
  write({clientId,clientSecret,...(!changed&&old.refreshToken?{refreshToken:old.refreshToken}:{})});
  if(changed){access=null;epoch++;states.clear();}return status();
 }
 async function remote(url,options={}){try{return await fetcher(url,{...options,signal:AbortSignal.timeout(30000)});}catch{throw fail('Google Drive 連線逾時或網路無法連線，請稍後再試',502);}}
 function start(){
  const c=read();if(!c.clientId||!c.clientSecret)throw fail('請先完成 Google OAuth 設定');
  for(const [key,value] of states)if(value.expires<Date.now())states.delete(key);
  if(states.size>10)states.clear();
  const state=crypto.randomBytes(32).toString('hex'),verifier=crypto.randomBytes(48).toString('base64url');
  states.set(state,{expires:Date.now()+600000,verifier,epoch});
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search=new URLSearchParams({client_id:c.clientId,redirect_uri:redirectUri,response_type:'code',scope:SCOPE,access_type:'offline',prompt:'consent select_account',state,code_challenge:crypto.createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'}).toString();
  return {url:url.href};
 }
 async function callback(params){
  const state=params.get('state'),pending=states.get(state);states.delete(state);
  if(!pending||pending.expires<Date.now()||pending.epoch!==epoch)throw fail('授權連結已過期或無效，請回到網頁重新連接');
  if(params.get('error'))throw fail('您已取消授權，尚未連接 Google Drive');
  if(!params.get('code'))throw fail('Google 未提供授權碼');
  const c=read();
  const r=await remote('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:params.get('code'),client_id:c.clientId,client_secret:c.clientSecret,redirect_uri:redirectUri,grant_type:'authorization_code',code_verifier:pending.verifier}).toString()});
  const data=await r.json();
  if(!r.ok||!data.refresh_token||!data.access_token||!String(data.scope||'').split(' ').includes(SCOPE))throw fail('Google 授權未完成，請確認用戶端設定並允許 Drive 備份權限',502);
  if(pending.epoch!==epoch)throw fail('設定已變更，請重新連接');
  write({...c,refreshToken:data.refresh_token});access={token:data.access_token,expires:Date.now()+Number(data.expires_in||3600)*1000};return status();
 }
 async function accessToken(){
  const c=read();if(!c.refreshToken)throw fail('請先連接 Google Drive',401);
  if(access&&access.expires>Date.now()+60000)return access.token;
  if(refreshing)return refreshing;
  const generation=epoch;
  refreshing=(async()=>{
   const r=await remote('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:c.clientId,client_secret:c.clientSecret,refresh_token:c.refreshToken,grant_type:'refresh_token'}).toString()});const data=await r.json();
   if(!r.ok||!data.access_token){if(data.error==='invalid_grant'&&generation===epoch){write({clientId:c.clientId,clientSecret:c.clientSecret});access=null;}throw fail('Google 授權已失效，請重新連接帳號',401);}
   if(generation!==epoch)throw fail('連線設定已變更，請重試',409);
   access={token:data.access_token,expires:Date.now()+Number(data.expires_in||3600)*1000};return access.token;
  })();try{return await refreshing;}finally{refreshing=null;}
 }
 async function drive(url,options={}){
  const bearer=await accessToken();const r=await remote(url,{...options,headers:{...options.headers,Authorization:'Bearer '+bearer}});
  if(!r.ok){if(r.status===401)access=null;throw fail(r.status===429?'Google Drive 要求過於頻繁，請稍後重試':r.status===403?'Google Drive 拒絕存取，請確認 Drive API 已啟用、授權及儲存空間':r.status===404?'找不到這份備份，可能已被移除':'Google Drive 操作失敗，請稍後重試',r.status===401?401:502);}return r;
 }
 async function list(pageToken=''){
  if(typeof pageToken!=='string'||pageToken.length>2000)throw fail('分頁資料無效');
  const query=new URLSearchParams({q:"trashed = false and appProperties has { key='app' and value='yibanyiban-backup' }",fields:'nextPageToken,files(id,name,createdTime,size)',orderBy:'createdTime desc',pageSize:'20',...(pageToken?{pageToken}:{})});
  return (await drive('https://www.googleapis.com/drive/v3/files?'+query)).json();
 }
 async function upload(input){
  let pack;try{pack=Backup.pack(input);}catch(e){throw fail(e.message);}
  const data=JSON.stringify(pack);if(Buffer.byteLength(data)>LIMIT)throw fail('備份超過 4 MB，請先改用本機匯出或減少上傳照片大小',413);
  const boundary='pets_'+crypto.randomBytes(16).toString('hex');
  const metadata={name:'一伴一伴-備份-'+pack.createdAt.replace(/[:.]/g,'-')+'.json',mimeType:'application/json',appProperties:{app:'yibanyiban-backup',version:'1'}};
  const content=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${data}\r\n--${boundary}--`;
  return (await drive('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body:content})).json();
 }
 async function restore(id){
  if(typeof id!=='string'||! /^[\w-]{1,200}$/.test(id))throw fail('備份編號不正確');
  const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id);
  const metadata=await (await drive(url+'?fields=id,name,size,appProperties,trashed')).json();
  if(metadata.trashed||metadata.appProperties?.app!=='yibanyiban-backup')throw fail('這個檔案不是一伴一伴建立的備份');
  if(Number(metadata.size)>LIMIT)throw fail('這份備份超過大小限制',413);
  const response=await drive(url+'?alt=media');let size=0,chunks=[];
  for await(const chunk of response.body){size+=chunk.length;if(size>LIMIT)throw fail('這份備份超過大小限制',413);chunks.push(Buffer.from(chunk));}
  try{const parsed=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(parsed.format!=='yibanyiban-backup'||parsed.version!==1)throw Error('備份版本不受支援');return {name:metadata.name,createdAt:parsed.createdAt,data:Backup.clean(parsed)};}catch(e){throw fail(e.message==='備份版本不受支援'?e.message:'備份內容無效，未修改本機資料');}
 }
 async function disconnect(){
  const c=read();if(c.refreshToken){const r=await remote('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:c.refreshToken}).toString()});if(!r.ok&&r.status!==400)throw fail('Google 撤銷授權失敗，請稍後再試',502);}
  epoch++;states.clear();access=null;write({clientId:c.clientId||'',clientSecret:c.clientSecret||''});return status();
 }
 return {status,configure,start,callback,list,upload,restore,disconnect};
}
module.exports={createDrive};
