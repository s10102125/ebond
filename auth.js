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
function authenticate(email,password){const a=load().find(x=>x.email===String(email||'').trim().toLowerCase());if(!a)return null;const candidate=Buffer.from(hash(String(password||''),a.salt),'hex');return crypto.timingSafeEqual(candidate,Buffer.from(a.hash,'hex'))?a:null}
function cookie(req,res,id){const secure=Boolean(process.env.RENDER_EXTERNAL_HOSTNAME)||req.headers['x-forwarded-proto']==='https';res.setHeader('Set-Cookie','ebond_session='+id+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(id?604800:0)+(secure?'; Secure':''))}
function session(req){const token=/\bebond_session=([a-f0-9]{64})\b/.exec(req.headers.cookie||'')?.[1];if(!token)return null;const item=sessions.get(crypto.createHash('sha256').update(token).digest('hex'));if(!item||item.until<now())return null;return load().find(a=>a.id===item.id)||null}
function login(req,res,a){const token=crypto.randomBytes(32).toString('hex');sessions.set(crypto.createHash('sha256').update(token).digest('hex'),{id:a.id,until:now()+604800000});cookie(req,res,token);return clean(a)}
function register(req,res,input){const v=valid(input),accounts=load();if(accounts.some(a=>a.email===v.email))throw error('此電子郵件已註冊',409);const salt=crypto.randomBytes(16).toString('hex'),a={id:crypto.randomUUID(),name:v.name,email:v.email,salt,hash:hash(v.password,salt)};accounts.push(a);persist(accounts);return login(req,res,a)}
function signIn(req,res,input){const a=authenticate(input.email,input.password);if(!a)throw error('電子郵件或密碼不正確',401);return login(req,res,a)}
function logout(req,res){const token=/\bebond_session=([a-f0-9]{64})\b/.exec(req.headers.cookie||'')?.[1];if(token)sessions.delete(crypto.createHash('sha256').update(token).digest('hex'));cookie(req,res,'')}
module.exports={session,register,signIn,logout,clean};
