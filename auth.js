'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const file=process.env.ACCOUNTS_FILE||path.join(__dirname,'.local','accounts.json');
const sessions=new Map();
const now=()=>Date.now();
function load(){try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){if(e.code==='ENOENT')return [];throw e}}
function persist(accounts){fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,JSON.stringify(accounts),{mode:0o600});fs.renameSync(tmp,file)}
const error=(message,status=400)=>Object.assign(new Error(message),{status});
const clean=a=>({id:a.id,name:a.name,email:a.email});
function valid(input){const email=String(input.email||'').trim().toLowerCase(),name=String(input.name||'').trim(),password=String(input.password||'');if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>160)throw error('請輸入有效電子郵件');if(name.length<1||name.length>30)throw error('姓名需為 1 至 30 字');if(password.length<10||Buffer.byteLength(password)>256)throw error('密碼至少 10 個字，且不可過長');return{email,name,password}}
function hash(password,salt){return crypto.scryptSync(password,salt,64).toString('hex')}
function authenticate(email,password){const a=load().find(x=>x.email===String(email||'').trim().toLowerCase());if(!a||!a.salt||!a.hash)return null;const candidate=Buffer.from(hash(String(password||''),a.salt),'hex');return crypto.timingSafeEqual(candidate,Buffer.from(a.hash,'hex'))?a:null}
function cookie(req,res,id){const secure=Boolean(process.env.RENDER_EXTERNAL_HOSTNAME)||req.headers['x-forwarded-proto']==='https';res.setHeader('Set-Cookie','ebond_session='+id+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(id?604800:0)+(secure?'; Secure':''))}
function session(req){const token=/\bebond_session=([a-f0-9]{64})\b/.exec(req.headers.cookie||'')?.[1];if(!token)return null;const item=sessions.get(crypto.createHash('sha256').update(token).digest('hex'));if(!item||item.until<now())return null;return load().find(a=>a.id===item.id)||null}
function login(req,res,a){const token=crypto.randomBytes(32).toString('hex');sessions.set(crypto.createHash('sha256').update(token).digest('hex'),{id:a.id,until:now()+604800000});cookie(req,res,token);return clean(a)}
function register(req,res,input){const v=valid(input),accounts=load();if(accounts.some(a=>a.email===v.email))throw error('此電子郵件已註冊',409);const salt=crypto.randomBytes(16).toString('hex'),a={id:crypto.randomUUID(),name:v.name,email:v.email,salt,hash:hash(v.password,salt)};accounts.push(a);persist(accounts);return login(req,res,a)}
function signIn(req,res,input){const a=authenticate(input.email,input.password);if(!a)throw error('電子郵件或密碼不正確',401);return login(req,res,a)}
function logout(req,res){const token=/\bebond_session=([a-f0-9]{64})\b/.exec(req.headers.cookie||'')?.[1];if(token)sessions.delete(crypto.createHash('sha256').update(token).digest('hex'));cookie(req,res,'')}

const oauthStates=new Map();
function googleConfig(){
 const clientId=process.env.GOOGLE_CLIENT_ID,clientSecret=process.env.GOOGLE_CLIENT_SECRET;
 if(!clientId||!clientSecret)throw error('網站尚未設定 Google 登入憑證',503);
 return {clientId,clientSecret};
}
function googleStart(origin){
 const {clientId}=googleConfig();
 const state=crypto.randomBytes(24).toString('hex');
 const redirectUri=origin+'/oauth/login/google/callback';
 oauthStates.set(state,{redirectUri,until:now()+600000});
 const params=new URLSearchParams({client_id:clientId,redirect_uri:redirectUri,response_type:'code',scope:'openid email profile',state,prompt:'select_account'});
 return 'https://accounts.google.com/o/oauth2/v2/auth?'+params;
}
async function googleCallback(req,res,params){
 const state=String(params.get('state')||''),pending=oauthStates.get(state);
 oauthStates.delete(state);
 if(!pending||pending.until<now()||params.has('error'))throw error('Google 登入已取消或驗證逾時',401);
 const code=params.get('code');if(!code)throw error('Google 未提供授權碼',401);
 const {clientId,clientSecret}=googleConfig();
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:clientId,client_secret:clientSecret,redirect_uri:pending.redirectUri,grant_type:'authorization_code'})});
 if(!response.ok)throw error('Google 授權碼交換失敗',401);
 const tokens=await response.json();
 const profileResponse=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+tokens.access_token}});
 if(!profileResponse.ok)throw error('無法取得 Google 帳號資料',401);
 const profile=await profileResponse.json();
 if(!profile.sub||profile.email_verified!==true||!profile.email)throw error('Google 電子郵件尚未驗證',401);
 const accounts=load();
 let account=accounts.find(a=>a.googleSub===profile.sub);
 if(!account){
  const existing=accounts.find(a=>a.email===String(profile.email).toLowerCase());
  if(existing)throw error('此電子郵件已有一般帳號。為保護資料，請先用密碼登入；目前尚未提供帳號綁定。',409);
  account={id:crypto.randomUUID(),googleSub:profile.sub,name:String(profile.name||profile.email).slice(0,30),email:String(profile.email).toLowerCase()};
  accounts.push(account);persist(accounts);
 }
 login(req,res,account);
}

async function firebaseLogin(req,res,idToken){
 if(typeof idToken!=='string'||idToken.length>8192)throw error('無效的 Firebase 登入憑證',401);
 const key='AIzaSyAwe9L18Ziitrp3182DC6llEOkIfWsC8V4';
 const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw error('Firebase 身分驗證失敗，請重新登入',401);
 const data=await response.json(),user=data.users?.[0];
 if(!user?.localId)throw error('無法取得 Firebase 使用者識別資訊',401);
 // In multiple-accounts-per-email mode the top-level email may be absent.
 // Prefer the email belonging to the provider used for this sign-in.

 // accounts:lookup validates the ID token before its sign-in-provider claim is used.
 let provider;
 try{
  const payload=JSON.parse(Buffer.from(idToken.split('.')[1],'base64url').toString('utf8'));
  provider=payload.firebase?.sign_in_provider;
 }catch{throw error('登入憑證格式不正確',401);}
 if(!['google.com','password'].includes(provider))throw error('不支援的登入方式',403);
 const providerInfo=user.providerUserInfo?.find(p=>p.providerId===provider);
 const email=String(providerInfo?.email||user.email||'').trim().toLowerCase();
 if(!email)throw error('登入成功，但無法取得電子郵件。請確認 Firebase 的 Google 登入設定。',401);
 if(provider==='google.com'&&user.emailVerified!==true&&!providerInfo?.email)throw error('Google 帳號電子郵件尚未驗證',401);
 const accounts=load(),uid='firebase:'+user.localId;
 let account=accounts.find(a=>a.firebaseUid===uid);
 if(account&&account.loginProvider&&account.loginProvider!==provider)throw error('這個 Firebase 帳號已與另一種登入方式綁定。請在 Firebase 設定允許同信箱建立多個帳號，並使用原登入方式。',409);
 if(!account){
  account={id:crypto.randomUUID(),firebaseUid:uid,loginProvider:provider,name:String(user.displayName||providerInfo?.displayName||email.split('@')[0]).slice(0,30),email};
  accounts.push(account);persist(accounts);
 }else if(!account.loginProvider){
  // Existing records keep their original ID and local data; lock the first verified provider.
  account.loginProvider=provider;persist(accounts);
 }
 return login(req,res,account);
}

async function deleteAccount(req,res,idToken){
 const account=session(req);
 if(!account)throw error('請先登入帳號',401);
 if(!account.firebaseUid)throw error('此帳號尚未支援線上註銷，請聯繫管理者',400);
 if(typeof idToken!=='string'||idToken.length>8192)throw error('請重新登入後再註銷',401);
 const key='AIzaSyAwe9L18Ziitrp3182DC6llEOkIfWsC8V4';
 const verify=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken}),signal:AbortSignal.timeout(10000)});
 if(!verify.ok)throw error('身分驗證失敗，請重新登入',401);
 const data=await verify.json();
 if('firebase:'+data.users?.[0]?.localId!==account.firebaseUid)throw error('登入帳號不一致，已取消註銷',403);
 const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:delete?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken}),signal:AbortSignal.timeout(10000)});
 if(!response.ok){
  const data=await response.json().catch(()=>({}));
  if(data.error?.message==='CREDENTIAL_TOO_OLD_LOGIN_AGAIN')throw error('為了帳號安全，請登出後重新登入，再進行註銷',401);
  throw error('Firebase 帳號刪除失敗，請稍後重試',502);
 }
 persist(load().filter(a=>a.id!==account.id));
 for(const [key,value] of sessions)if(value.id===account.id)sessions.delete(key);
 cookie(req,res,'');
 return {ok:true};
}
module.exports={session,register,signIn,logout,clean,googleStart,googleCallback,firebaseLogin,deleteAccount};
