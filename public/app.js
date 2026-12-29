(()=>{'use strict';
let storeKey='yibanyiban-v1';
const localISO=(date=new Date())=>{const x=new Date(date.getTime()-date.getTimezoneOffset()*60000);return x.toISOString().slice(0,10)};
const shift=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return localISO(x)};
let today=localISO();
const demo={user:{name:'鮪魚',role:'照護人員',email:'care@example.org'},dogs:[
{id:'d1',name:'豆豆',age:3,habit:'喜歡聞草地、適合戶外散步',daysInterval:2,lastActivity:shift(today,-1),photo:'/assets/51-254-img1.png'},
{id:'d2',name:'小白',age:5,habit:'較膽小，喜歡安靜的陪伴',daysInterval:2,lastActivity:shift(today,-2),photo:'/assets/51-254-img2.png'},
{id:'d3',name:'阿福',age:4,habit:'喜歡嗅聞遊戲',daysInterval:3,lastActivity:shift(today,-2),photo:'/assets/51-254-img3.png'},
{id:'d4',name:'旺旺',age:6,habit:'活潑好動，需注意體力',daysInterval:3,lastActivity:shift(today,-4),photo:''},
{id:'d5',name:'Lucky',age:2,habit:'親人，喜歡互動',daysInterval:2,lastActivity:shift(today,-3),photo:''},
{id:'d6',name:'米米',age:7,habit:'較喜歡室內遊戲',daysInterval:3,lastActivity:shift(today,-1),photo:''},
{id:'d7',name:'球球',age:1,habit:'喜歡球類遊戲',daysInterval:2,lastActivity:shift(today,-1),photo:''},
{id:'d8',name:'皮皮',age:5,habit:'散步時需慢慢引導',daysInterval:3,lastActivity:shift(today,-2),photo:''}],staff:[
{id:'s1',name:'鮪魚',ability:'散步、陪伴互動、嗅聞遊戲',shifts:[0,1,2,3,4,5,6],photo:''},
{id:'s2',name:'吳小霏',ability:'陪伴互動、室內遊戲',shifts:[1,2,3,4,5],photo:''},
{id:'s3',name:'小陳',ability:'散步、嗅聞遊戲',shifts:[0,2,4,6],photo:''},
{id:'s4',name:'阿庭',ability:'陪伴互動、室內遊戲、散步',shifts:[1,3,5],photo:''}],
tasks:[
{id:'t1',dogId:'d1',staffId:'s1',date:today,time:'09:00',minutes:30,activity:'戶外散步',status:'進行中',note:''},
{id:'t2',dogId:'d2',staffId:'s1',date:today,time:'10:00',minutes:20,activity:'陪伴互動',status:'待開始',note:''},
{id:'t3',dogId:'d3',staffId:'s1',date:today,time:'11:00',minutes:30,activity:'嗅聞遊戲',status:'待開始',note:''},
{id:'t4',dogId:'d6',staffId:'s2',date:today,time:'13:00',minutes:30,activity:'室內遊戲',status:'已完成',note:'今天心情不錯'},
{id:'t5',dogId:'d7',staffId:'s3',date:today,time:'14:00',minutes:25,activity:'戶外散步',status:'已完成',note:'活動順利'},
{id:'t6',dogId:'d8',staffId:'s4',date:today,time:'15:00',minutes:25,activity:'陪伴互動',status:'待開始',note:''}],
records:[],history:[55,62,70,68,78,81,73],demo:true};
function read(){try{const d=JSON.parse(localStorage.getItem(storeKey));if(d&&Array.isArray(d.dogs)&&Array.isArray(d.staff)&&Array.isArray(d.tasks))return d}catch{}return structuredClone(demo)}
let scheduleMonthChoice='',scheduleView='week';
let db=read(),page='首頁',filter='全部',scope='我的任務',section='staff',dogSizeFilter='全部',search='',modal=null,aiDraft=null,aiBusy=false,scheduleDate=today;
const pageLabel=name=>name==='一週照護排程'?'陪伴活動排程':name;
const navs=[['首頁','⌂'],['資料管理','▦'],['一週照護排程','▤'],['照護紀錄','▧'],['統計資料','▥'],['出勤管理','▣'],['團隊通訊','☏']];
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let cloud=null,cloudReady=false,cloudAdmin=false,cloudMembers=[],cloudBusy=false,cloudPending=Promise.resolve(),cloudStatus='',cloudRevision=null,cloudDirty=0,cloudConflict=false,cloudUnsubscribe=null,cloudMemberUnsubscribe=null,cloudSession=0,cloudApplications=[];
let cloudLoadState='idle',cloudLoadError='',applicationLoadState='idle',memberLoadState='idle',memberLoadError='';
const sharedFields=['dogs','staff','tasks','records','history'];
function inlineLoading(message='載入中…'){
 return '<span role="status" style="display:inline-flex;align-items:center;gap:7px;vertical-align:middle"><span class="eb-chat-loading-dot" aria-hidden="true"></span>'+safe(message)+'</span>';
}
function readWithTimeout(request,ms=30000){
 let timer;
 return Promise.race([request,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('讀取逾時，請確認網路後重試')),ms);})]).finally(()=>clearTimeout(timer));
}
function showCloudLoading(){
 const app=document.querySelector('#app');if(!app)return;
 const error=cloudLoadState==='error',state=error?'error':'loading';
 let screen=app.querySelector('#eb-startup');
 if(screen&&screen.dataset.loadState===state)return;
 app.removeAttribute('data-workbench-preview');
 app.innerHTML=error?
  '<main id="eb-startup" data-load-state="error"><img src="/assets/1794759674791.png" alt="" style="width:100px;height:100px;object-fit:contain"><strong>無法載入照護資料</strong><p role="alert" style="max-width:85vw;overflow-wrap:anywhere">'+safe(cloudLoadError)+'</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button type="button" class="btn yellow" data-eb-cloud-retry>重新載入</button><button type="button" class="btn" data-action="account-switch">切換帳號</button></div></main>':
  '<main id="eb-startup" role="status" data-load-state="loading"><div class="startup-orb" aria-hidden="true"><img src="/assets/1794759674791.png" alt=""></div><strong>一伴一伴</strong><p>正在載入團隊照護資料…</p><div class="startup-paws" aria-hidden="true"><i class="startup-paw"></i><i class="startup-paw"></i><i class="startup-paw"></i><i class="startup-paw"></i></div></main>';
 if(error)app.querySelector('[data-eb-cloud-retry]')?.focus();
}
document.addEventListener('click',e=>{if(e.target.closest('[data-eb-cloud-retry]')&&signedInAccount&&!guestMode){void connectCloud();}if(e.target.closest('[data-eb-members-retry]')&&cloudAdmin){memberLoadState='loading';render();void refreshCloudMembers();}});

let cloudIndicatorTimer=null;
function cloudIndicator(message){
 cloudStatus=message;
 let el=document.getElementById('cloud-sync-indicator');
 if(!el){el=document.createElement('div');el.id='cloud-sync-indicator';el.setAttribute('role','status');el.style.cssText='position:fixed;bottom:16px;left:16px;z-index:99999;background:#fff;color:#493e36;border:1px solid #c8bdb3;border-radius:10px;padding:9px 13px;max-width:min(360px,85vw);font:13px system-ui;box-shadow:0 3px 14px #0002;transition:opacity .2s ease';document.body.appendChild(el);}
 clearTimeout(cloudIndicatorTimer);
 el.textContent='雲端同步：'+message;
 el.style.opacity='1';el.style.pointerEvents='auto';
 const important=/失敗|衝突|未連線|錯誤|停止|無資料/.test(message);
 if(!important)cloudIndicatorTimer=setTimeout(()=>{el.style.opacity='0';el.style.pointerEvents='none';},message.includes('正在')?12000:3500);
}

function cloudVersion(data){return typeof data.revision==='number'?data.revision:0;}
// 本機只是快取：空間不足時，雲端已有的清單不再佔用瀏覽器儲存空間
function cacheDB(inCloud){
 try{localStorage.setItem(storeKey,JSON.stringify(db));return;}catch(e){if(!inCloud)throw e;}
 const slim={...db};for(const k of sharedFields)slim[k]=[];
 localStorage.setItem(storeKey,JSON.stringify(slim));
}
function applyCloudData(data){
 if(!sharedFields.every(k=>Array.isArray(data[k])))throw Error('雲端資料格式不完整');
 for(const k of sharedFields)db[k]=structuredClone(data[k]);
 db.tagCatalog=Array.isArray(data.tagCatalog)?structuredClone(data.tagCatalog):[];
 db.attendanceSettings=data.attendanceSettings&&typeof data.attendanceSettings==='object'?structuredClone(data.attendanceSettings):null;
 db.demo=false;normalize();
 try{cacheDB(true);}catch{}
}
const save=()=>{
 if(guestMode)return;
 try{cacheDB(cloudReady&&!!cloud&&!cloudConflict);}catch(e){notify('本機儲存失敗：'+e.message);}
 if(!cloudReady||!cloud)return;
 if(cloudConflict){cloudIndicator('版本衝突：請先匯出 JSON 備份，再重新整理取得最新資料');return;}
 const session=cloudSession,client=cloud;
 const snapshot=Object.fromEntries(sharedFields.map(k=>[k,structuredClone(db[k]||[])]));
 if(cloudAdmin&&db.tagCatalog)snapshot.tagCatalog=structuredClone(db.tagCatalog);
 if(db.attendanceSettings)snapshot.attendanceSettings=structuredClone(db.attendanceSettings);
 cloudDirty++;cloudIndicator('正在儲存…');
 cloudPending=cloudPending.catch(()=>{}).then(async()=>{
  if(session!==cloudSession||client!==cloud)return;
  try{
   const ref=client.sdk.doc(client.fs,'teams','ebond-main','data','shared');
   const expected=cloudRevision;
   const next=await client.sdk.runTransaction(client.fs,async tx=>{
    const doc=await tx.get(ref);
    if(!doc.exists())throw Error('共用資料不存在，已停止寫入');
    const current=cloudVersion(doc.data());
    if(expected===null||current!==expected){const error=Error('其他成員已更新雲端資料，為避免覆蓋已停止儲存');error.code='ebond/conflict';throw error;}
    tx.update(ref,{...snapshot,revision:current+1,updatedAt:client.sdk.serverTimestamp()});
    return current+1;
   });
   if(session!==cloudSession)return;
   cloudRevision=next;
   cloudDirty=Math.max(0,cloudDirty-1);if(!cloudDirty){queueMicrotask(bondScan);ebNoticeCheck();}
   cloudIndicator(cloudDirty?'正在儲存…':'已同步至 Firestore');
  }catch(e){
   if(session!==cloudSession)return;
   console.error('Firestore save failed',e);
   cloudConflict=true;cloudDirty=0;
   cloudIndicator(e.code==='ebond/conflict'?'版本衝突：請匯出 JSON 備份，重新整理後再編輯':'儲存失敗：'+e.message+'。請先匯出 JSON 備份');
   notify('雲端未儲存，請先匯出 JSON 備份');
  }
 });
};
function volunteerOnboarding(profile){
 const app=document.querySelector('#app');
 if(!app)return;
 const style=document.getElementById('eb-onboard-select-style')||document.createElement('style');
 style.id='eb-onboard-select-style';
 style.textContent=`.auth-screen:has(#volunteer-application){overflow-y:auto;align-items:center;padding:28px 14px}.auth-screen:has(#volunteer-application) .auth-card{overflow:visible!important}.auth-screen:has(.eb-pending-view) .auth-card{max-width:520px!important;padding:38px 42px 36px!important;border-radius:28px!important}.auth-screen:has(.eb-pending-view) .auth-card>h1{font-size:28px!important;margin:0 0 8px!important}.auth-screen:has(.eb-pending-view) .auth-card>p:first-of-type{display:none!important}.eb-pending-view{display:flex;flex-direction:column;align-items:center;text-align:center;padding-top:27px;color:#6c514a}.eb-pending-icon{width:76px;height:76px;border-radius:24px;display:grid;place-items:center;color:#ad806f;background:#f5e8df;margin-bottom:20px}.eb-pending-tag{display:inline-flex;align-items:center;border-radius:999px;padding:7px 15px;background:#f9eee4;color:#a27460;font-size:12px;font-weight:700;letter-spacing:.05em}.eb-pending-view h2{font-size:25px;font-weight:750;letter-spacing:.04em;color:#674d46;margin:16px 0 8px}.eb-pending-description{font-size:14px;line-height:1.9;color:#98847c;margin:0 0 25px}.eb-pending-person{display:flex;align-items:center;gap:13px;width:100%;padding:15px 17px;border:1px solid #efe5df;border-radius:17px;background:rgba(255,251,248,.85);text-align:left;margin-bottom:22px}.eb-pending-person-avatar{width:43px;height:43px;flex:0 0 43px;border-radius:14px;display:grid;place-items:center;background:#f3e2d9;color:#9b6e61;font-weight:750;font-size:17px}.eb-pending-person-text{display:flex;flex-direction:column;gap:3px;flex:1;min-width:0}.eb-pending-person-text span{font-size:11px;color:#aa968e}.eb-pending-person-text strong{font-size:15px;color:#664d45;overflow-wrap:anywhere}.eb-pending-person-status{display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:12px;color:#9c7b4e}.eb-pending-dot{width:7px;height:7px;border-radius:50%;background:#dfbd79}.eb-pending-refresh{width:100%;min-height:49px;display:flex;align-items:center;justify-content:center;gap:10px;background:#f4d985;border:0;border-radius:14px;color:#674e36;font-size:14px;font-weight:750;cursor:pointer;box-shadow:0 6px 15px #b9944420;transition:background .2s,transform .2s}.eb-pending-refresh:hover{background:#edcf72;transform:translateY(-1px)}.eb-pending-refresh:focus-visible{outline:2px solid #a77c58;outline-offset:3px}.eb-pending-hint{font-size:12px;color:#aa968e;line-height:1.7;margin:16px 0 0}@media(max-width:540px){.auth-screen:has(.eb-pending-view) .auth-card{padding:30px 22px!important}.eb-pending-person{padding:12px}.eb-pending-view h2{font-size:23px}}.auth-screen .auth-card form:has(.eb-onboard-field) input:not([type=hidden]){height:56px;box-sizing:border-box;padding:0 18px;border-radius:16px}.eb-onboard-field{display:grid;gap:9px;position:relative;color:#6b524b;font-weight:600}.eb-skill-dropdown{position:relative}.eb-skill-trigger{width:100%;height:56px;box-sizing:border-box;padding:0 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;text-align:left;border:1px solid #e9dcd5;border-radius:16px;background:rgba(255,255,255,.84);color:#745c55;font:inherit;font-size:14px;cursor:pointer;transition:border-color .18s,box-shadow .18s}.eb-skill-trigger:hover,.eb-skill-trigger[aria-expanded=true]{border-color:#cda89b;box-shadow:0 5px 18px #805d5012}.eb-skill-trigger:focus-visible{outline:2px solid #b98b7b;outline-offset:2px}.eb-skill-trigger svg{width:18px;height:18px;color:#956d60;stroke-width:2.4;transition:transform .18s;flex-shrink:0;margin-right:2px}.eb-skill-trigger[aria-expanded=true] svg{transform:rotate(180deg)}.eb-skill-menu{position:absolute;z-index:100;top:calc(100% + 8px);left:0;right:0;max-height:min(270px,48vh);overflow:auto;padding:7px;background:#fffdfa;border:1px solid #ebddd6;border-radius:16px;box-shadow:0 16px 32px #5c403022}.eb-skill-menu[hidden]{display:none!important}.eb-skill-menu button{width:100%;min-height:48px;display:flex;align-items:center;justify-content:space-between;padding:0 18px;border:0;border-radius:10px;background:transparent;color:#735b53;text-align:left;font:inherit;font-size:14px;cursor:pointer}.eb-skill-menu button:hover,.eb-skill-menu button:focus-visible{background:#fcf0e9;outline:none}.eb-skill-menu button[aria-selected=true]{background:#f9e8e7;color:#80584a;font-weight:700}.eb-skill-menu button[aria-selected=true]:after{content:'';width:18px;height:18px;flex-shrink:0;background:currentColor;mask:url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22%3E%3Cpath d=%22M5 12.5l4.5 4.5L19 7%22 fill=%22none%22 stroke=%22black%22 stroke-width=%222.5%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E') center/contain no-repeat}.eb-skill-menu button:not([aria-selected=true]):hover{background:#fff2e5}`;
 if(!style.isConnected)document.head.appendChild(style);
 app.innerHTML=`<main class="auth-screen"><section class="auth-card glass" style="max-width:540px;width:94vw"><h1>一伴一伴</h1><p>${profile?'申請已送出，等待管理員審核':'首次登入 · 建立照護人員個人資料'}</p>${profile?`<div class="eb-pending-view"><div class="eb-pending-icon" aria-hidden="true"><svg viewBox="0 0 48 48" width="32" height="32" fill="none"><circle cx="24" cy="24" r="17" stroke="currentColor" stroke-width="2"/><path d="M24 14v11l7 5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div><span class="eb-pending-tag">申請已送出</span><h2>正在等待審核</h2><p class="eb-pending-description">你的照護人員資料已成功建立。<br>管理員審核通過後，就能開始使用一伴一伴。</p><div class="eb-pending-person"><div class="eb-pending-person-avatar" aria-hidden="true">${safe((profile.name||'志').slice(0,1))}</div><div class="eb-pending-person-text"><span>申請人</span><strong>${safe(profile.name)}</strong></div><span class="eb-pending-person-status"><span class="eb-pending-dot"></span>待審核</span></div><button class="eb-pending-refresh" data-action="volunteer-refresh" type="button"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.4 6.1"/><path d="M20 4v7h-7"/></svg><span>重新檢查審核狀態</span></button><p class="eb-pending-hint">審核完成後，點擊上方按鈕即可進入工作台。</p></div>`:`<form id="volunteer-application" style="display:grid;gap:14px;text-align:left"><label>姓名<input name="name" maxlength="40" required value="${safe(signedInAccount?.name||'')}"></label><label>暱稱（選填）<input name="nickname" maxlength="30"></label><label>電話（選填）<input name="phone" type="tel" maxlength="25"></label><div class="eb-onboard-field"><label id="eb-skill-label">選擇身份</label><div class="eb-skill-dropdown"><input type="hidden" name="skill" value=""><button type="button" class="eb-skill-trigger" aria-labelledby="eb-skill-label eb-skill-current" aria-haspopup="listbox" aria-expanded="false" data-action="eb-skill-toggle"><span id="eb-skill-current">請選擇身份</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button><div class="eb-skill-menu" role="listbox" aria-labelledby="eb-skill-label" hidden>${['','志工','照護人員'].map((v,i)=>`<button type="button" role="option" data-action="eb-skill-option" data-value="${v}" aria-selected="${i===0}">${v||'請選擇身份'}</button>`).join('')}</div></div></div><button class="btn yellow" type="submit">建立資料並送出審核</button></form>`}<p class="auth-error" id="volunteer-error"></p></section></main>`;
}
let applicationLoadError='';
async function loadApplications(){
 if(!cloud||!cloudAdmin)return;
 const c=cloud;if(applicationLoadState!=='ready'){applicationLoadState='loading';if(page==='個人資料'&&profileTab==='團隊管理')render();paintNotificationPopover();}
 try{
  const snap=await readWithTimeout(c.sdk.getDocsFromServer(c.sdk.collection(c.fs,'teams','ebond-main','applications')));
  if(c!==cloud)return;
  cloudApplications=snap.docs.filter(d=>d.data().status==='pending').map(d=>({uid:d.id,...d.data()}));
  applicationLoadState='ready';applicationLoadError='';
 }catch(err){
  if(c!==cloud)return;
  if(applicationLoadState!=='ready')applicationLoadState='error';
  applicationLoadError='讀取待審核申請失敗：'+err.message;
  console.error('E-BOND applications fetch failed',err);
  notify(applicationLoadError);
 }finally{
  if(c===cloud){updateReviewNotificationBadge();paintNotificationPopover();if(page==='個人資料'&&profileTab==='團隊管理')render();}
 }
}
async function approveApplication(uid,role){
 if(!cloudAdmin||!cloud)throw Error('僅管理員可審核');
 if(!['admin','member'].includes(role))throw Error('角色不正確');
 const sdk=cloud.sdk,ref=sdk.doc(cloud.fs,'teams','ebond-main','applications',uid);
 const doc=await sdk.getDocFromServer(ref);
 if(!doc.exists()||doc.data().status!=='pending')throw Error('申請不存在或已處理');
 const p=doc.data();
 if(db.staff.some(x=>x.authUid===uid))throw Error('帳號已綁定照護人員');
 const old=structuredClone(db.staff);
 db.staff.push({id:'vol-'+uid,name:p.name,authUid:uid,joined:today,status:'新加入',nickname:p.nickname||'',phone:p.phone||'',skill:p.skill||''});
 save();await cloudPending;
 if(cloudConflict){db.staff=old;throw Error('照護人員資料雲端儲存失敗，請先處理同步衝突');}
 await sdk.setDoc(sdk.doc(cloud.fs,'teams','ebond-main','members',uid),{role,active:true});
 await sdk.updateDoc(ref,{status:'approved'});
 await Promise.all([refreshCloudMembers(),loadApplications()]);
}
async function connectCloud(){
 const session=++cloudSession;
 cloudLoadState='loading';cloudLoadError='';applicationLoadState='loading';memberLoadState='loading';applicationLoadError='';memberLoadError='';cloudApplications=[];
 ebNoticeStop();ebChatStop();closeNotificationPopover();document.querySelector('#cloud-sync-indicator')?.remove();modal=null;document.body.classList.remove('modal-open');
 showCloudLoading();
 const deadline=setTimeout(()=>{if(session!==cloudSession||cloudLoadState!=='loading')return;++cloudSession;cloud=null;cloudReady=false;cloudLoadState='error';cloudLoadError='連線逾時，請確認網路後重試。';showCloudLoading();},35000);
 if(cloudMemberUnsubscribe){cloudMemberUnsubscribe();cloudMemberUnsubscribe=null;}
 if(cloudUnsubscribe){cloudUnsubscribe();cloudUnsubscribe=null;}
 cloud=null;cloudReady=false;cloudAdmin=false;cloudMembers=[];cloudRevision=null;cloudDirty=0;cloudConflict=false;
 try{
  const authSdk=await firebaseAuth();await authSdk.auth.authStateReady();
  const current=authSdk.auth.currentUser;
  if(!current)throw Error('Firebase 登入狀態尚未建立，請重新登入');
  const sdk=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js');
  const fs=sdk.getFirestore(authSdk.auth.app);
  const member=await sdk.getDocFromServer(sdk.doc(fs,'teams','ebond-main','members',current.uid));
  if(session!==cloudSession)return;
  if(developerMode&&(!member.exists()||member.data().active!==true||member.data().role!=='admin')){
   await authSdk.signOut(authSdk.auth);signedInAccount=null;cloudAdmin=false;authScreen('login','開發者模式僅限管理員帳號');return;
  }
  if(member.exists()&&member.data().active===false){await authSdk.signOut(authSdk.auth);if(session!==cloudSession)return;signedInAccount=null;authScreen('login','你的團隊成員資格已被移除，請聯繫管理員。');return;}
  if(!member.exists()||member.data().active!==true||!['admin','member'].includes(member.data().role)){
   const appDoc=await sdk.getDocFromServer(sdk.doc(fs,'teams','ebond-main','applications',current.uid));
   if(session!==cloudSession)return;
   cloudLoadState='idle';volunteerOnboarding(appDoc.exists()?appDoc.data():null);
   return;
  }
  if(session!==cloudSession)return;
  cloudAdmin=member.data().role==='admin';
  cloud={sdk,fs,uid:current.uid};
  const ref=sdk.doc(fs,'teams','ebond-main','data','shared');
  const remote=await sdk.getDocFromServer(ref);
  if(session!==cloudSession)return;
  if(remote.exists()){
   applyCloudData(remote.data());
   cloudRevision=cloudVersion(remote.data());
   cloudIndicator('已連線，資料已載入');
  }else{
   cloudIndicator('雲端尚無資料，請由管理員初始化');
   notify('雲端尚無資料，請到「資料備份」選擇首次上傳');
  }
  cloudReady=true;cloudLoadState='ready';clearTimeout(deadline);render();developerBanner();
  cloudMemberUnsubscribe=sdk.onSnapshot(sdk.doc(fs,'teams','ebond-main','members',current.uid),snap=>{if(session!==cloudSession||cloud?.uid!==current.uid||snap.metadata.fromCache)return;if(!snap.exists()||snap.data().active!==true||!['admin','member'].includes(snap.data().role)){ebNoticeStop();ebChatStop();void connectCloud();}else if(cloudAdmin!==(snap.data().role==='admin')){void connectCloud();}},err=>{if(session===cloudSession&&cloud?.uid===current.uid&&err.code==='permission-denied'){ebNoticeStop();ebChatStop();void connectCloud();}});
  cloudUnsubscribe=sdk.onSnapshot(ref,{includeMetadataChanges:false},snap=>{
   if(session!==cloudSession||!snap.exists()||snap.metadata.hasPendingWrites||snap.metadata.fromCache)return;
   const data=snap.data(),revision=cloudVersion(data);
   if(cloudDirty||cloudConflict)return;
   if(cloudRevision===null||revision>cloudRevision){
    try{applyCloudData(data);cloudRevision=revision;cloudIndicator('已收到其他裝置的更新');render();}
    catch(e){cloudIndicator('同步資料格式錯誤：'+e.message);}
   }
  },err=>{if(session===cloudSession){console.error('Firestore listener failed',err);cloudIndicator('即時監聽失敗：'+err.message);}});
  if(cloudAdmin)await Promise.all([refreshCloudMembers(),loadApplications()]);
 }catch(e){if(session!==cloudSession)return;cloud=null;cloudReady=false;cloudLoadState='error';cloudLoadError='資料讀取失敗，請確認網路或重新登入。';console.warn('Cloud connection',e);cloudIndicator('未連線：'+e.message);showCloudLoading();}
 finally{clearTimeout(deadline);}
}
async function refreshCloudMembers(){
 if(!cloud||!cloudAdmin)return;
 const c=cloud;if(memberLoadState!=='ready')memberLoadState='loading';
 try{
  const snap=await readWithTimeout(c.sdk.getDocsFromServer(c.sdk.collection(c.fs,'teams','ebond-main','members')));
  if(c!==cloud)return;
  cloudMembers=snap.docs.map(d=>({uid:d.id,...d.data()}));memberLoadState='ready';memberLoadError='';
 }catch(e){if(c!==cloud)return;if(memberLoadState!=='ready')memberLoadState='error';memberLoadError='讀取成員失敗：'+e.message;notify(memberLoadError);}
 finally{if(c===cloud&&page==='個人資料'&&profileTab==='團隊管理')render();}
}
async function addCloudMember(uid,role,staffId){
 if(!cloud||!cloudAdmin)throw Error('只有管理員可以管理成員');
 if(!/^[a-zA-Z0-9_-]{8,128}$/.test(uid))throw Error('請輸入 Firebase Authentication 的使用者 UID');
 if(!['admin','member'].includes(role))throw Error('權限無效');
 if(!db.staff.some(s=>s.id===staffId))throw Error('請選擇對應的照護人員資料');
 const other=db.staff.find(s=>s.authUid===uid&&s.id!==staffId);
 if(other)throw Error('這個帳號已綁定其他照護人員：'+other.name);
 const chosen=db.staff.find(s=>s.id===staffId);
 if(chosen.authUid&&chosen.authUid!==uid)throw Error('這位照護人員已綁定另一個帳號');
 const ref=cloud.sdk.doc(cloud.fs,'teams','ebond-main','members',uid);
 await cloud.sdk.setDoc(ref,{role,active:true});
 const before=db.staff.map(s=>({...s}));
 for(const s of db.staff)if(s.id===staffId)s.authUid=uid;
 save();
 await cloudPending;
 if(cloudConflict){db.staff=before;throw Error('照護人員綁定未成功同步，請先處理雲端版本衝突');}
 await refreshCloudMembers();
}

const dog=id=>db.dogs.find(d=>d.id===id)||{name:'已移除的狗狗',habit:'',daysInterval:3};
const staff=id=>db.staff.find(s=>s.id===id)||{name:'未分配'};
const fmt=d=>new Date(d+'T12:00:00').toLocaleDateString('zh-TW',{month:'2-digit',day:'2-digit'});
const fullDate=d=>new Date(d+'T12:00:00').toLocaleDateString('zh-TW',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).replace('星期','星期');
const iconDog=(d,small=false)=>`<div class="dog-avatar" style="${small?'width:38px;height:38px;font-size:20px;':''}">${d.photo?`<img alt="${safe(d.name)}" src="${safe(d.photo)}">`:'🐶'}</div>`;
const planned=()=>db.tasks.filter(t=>t.date===today);
const myStaffId=()=>guestMode?db.staff.find(s=>s.id==='guest-admin-staff')?.id||null:db.staff.find(s=>s.authUid&&s.authUid===cloud?.uid)?.id||null;
const counts=()=>{const a=planned().filter(t=>scope==='全所任務'||(myStaffId()!==null&&t.staffId===myStaffId()));return{total:a.length,done:a.filter(t=>t.status==='已完成').length,progress:a.filter(t=>t.status==='進行中').length}};
// Reuse expensive read-only care calculations only inside a synchronous UI pass.
// Never retain a cache across events, account changes, writes or async work.
let careReadScope=null;
function withCareReadScope(fn){
 if(careReadScope)return fn();
 careReadScope={};
 try{return fn();}finally{careReadScope=null;}
}
function careReadIndex(){
 const scope=careReadScope;
 if(scope?.index&&scope.tasks===db.tasks&&scope.records===db.records&&scope.date===today)return scope.index;
 const rows=window.EbondCareStats.completedActivities(db.tasks,db.records,today),byDog=new Map();
 for(const row of rows){let group=byDog.get(row.dogId);if(!group)byDog.set(row.dogId,group=[]);group.push(row);}
 const index={rows,byDog};
 if(scope)Object.assign(scope,{index,tasks:db.tasks,records:db.records,date:today});
 return index;
}
function completedForDog(d){return careReadScope?(careReadIndex().byDog.get(d.id)||[]):window.EbondCareStats.completedActivities(db.tasks,db.records,today).filter(row=>row.dogId===d.id);}
const careReview=()=>window.EbondCarePriority.review(db.dogs,db.tasks,db.records,today);
const priorities=()=>careReview().filter(d=>d.overdue||d.needsSchedule);
function notify(t){const el=document.querySelector('#toast');if(!el)return;el.replaceChildren();const mark=document.createElement('span');mark.className='eb-toast-icon';mark.setAttribute('aria-hidden','true');mark.textContent='i';const msg=document.createElement('span');msg.textContent=String(t);el.append(mark,msg);el.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>el.classList.remove('show'),4200)}
function button(label,action,cls='btn',more=''){return `<button class="${cls}" data-action="${action}" ${more}>${label}</button>`}
function title(head,sub,extra=''){return `<div class="heading"><div><h1>${head}</h1><p>${sub}</p></div>${extra}</div>`}
function pillStatus(status){return `<span class="badge-status ${safe(status)}">${safe(status)}</span>`}
function taskRow(t,compact=false){const d=dog(t.dogId),s=staff(t.staffId);return `<tr>${compact?'':`<td><strong>${safe(fmt(t.date))}</strong></td>`}<td><div class="dog-info">${iconDog(d)}<div><strong>${safe(d.name)}</strong><div class="subtext">${safe(tagName('activity',t.activity))}${compact?'':' · '+(Number(t.minutes)||30)+' 分鐘'}</div>${compact?`<div class="eb-home-task-time">${safe(t.time||'尚未指定時間')}${Number(t.minutes)>0?' · '+Number(t.minutes)+' 分鐘':''}</div>`:''}</div></div></td><td>${compact?'<span class="eb-home-task-owner-label">負責人</span>':''}${safe(s.name)}</td><td><button type="button" class="task-status-trigger badge-status ${safe(t.status)}" data-task-status="${safe(t.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="變更 ${safe(d.name)} 的活動狀態">${safe(t.status)}<svg class="task-status-chevron" aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none"><path d="m4.5 6 3.5 3.5L11.5 6" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg></button></td><td><button class="small-btn" data-action="task" data-id="${safe(t.id)}">${t.status==='進行中'?'填寫紀錄':t.status==='待開始'?'開始活動':'查看任務'}</button><div><button class="link-btn" data-action="delay" data-id="${safe(t.id)}">延期</button></div></td></tr>`}
function taskTable(tasks,compact=false){return `<table class="task-table"><thead><tr>${compact?'':'<th>活動日期</th>'}<th>狗狗 / 活動內容</th><th>負責人</th><th>狀態</th><th>操作</th></tr></thead><tbody>${tasks.length?tasks.map(t=>taskRow(t,compact)).join(''):`<tr><td colspan="${compact?4:5}" class="empty">目前沒有符合條件的活動</td></tr>`}</tbody></table>`}
function weekDays(){const d=new Date(today+'T12:00:00'),offset=(d.getDay()+6)%7;return Array.from({length:7},(_,i)=>shift(today,i-offset))}
let homeWeatherCache=null,homeWeatherAt=0,homeWeatherLoading=false;
// The clock is local to the device, matching the workbench's calendar date.
function homeClockValue(now=new Date()){
 return String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
}
function homeWeatherIcon(description){
 const d=String(description||'').toLowerCase();
 const cloud='<path d="M8 24h16a6 6 0 0 0 1-12 9 9 0 0 0-17-2 7 7 0 0 0 0 14Z"/>';
 const sun='<circle cx="16" cy="16" r="5.5"/><path d="M16 3v4m0 18v4M3 16h4m18 0h4M6.8 6.8l2.8 2.8m12.8 12.8 2.8 2.8M25.2 6.8l-2.8 2.8M9.6 22.4l-2.8 2.8"/>';
 const rain='<path d="M8 19h16a5.5 5.5 0 0 0 0-11 8 8 0 0 0-15-1 6 6 0 0 0-1 12ZM12 23l-2 4m7-4-2 4m7-4-2 4"/>';
 const fog='<path d="M8 15h16a4.5 4.5 0 0 0-1-9 7 7 0 0 0-13-1 5 5 0 0 0-2 10ZM6 21h20M9 26h14"/>';
 const neutral='<circle cx="16" cy="16" r="10"/><path d="M16 11v6m0 4h.01"/>';
 const type=/雪|snow/.test(d)?'snow':/雨|雷|rain|drizzle|thunder/.test(d)?'rain':/霧|霾|fog|mist|haze/.test(d)?'fog':/雲|陰|cloud|overcast/.test(d)?'cloud':/晴|clear|sun/.test(d)?'sun':'neutral';
 const icon=type==='sun'?sun:type==='rain'?rain:type==='fog'?fog:type==='cloud'?cloud:type==='snow'?'<path d="M8 15h16a4.5 4.5 0 0 0-1-9 7 7 0 0 0-13-1 5 5 0 0 0-2 10ZM12 22v5m-2.5-2.5h5M22 22v5m-2.5-2.5h5"/>':neutral;
 return '<svg class="home-weather-icon '+type+'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icon+'</svg>';
}
function homeWeatherMarkup(w,guest){
 const available=!guest&&!w?.error&&typeof w?.temperature==='number'&&Number.isFinite(w.temperature);
 const description=guest?'示範不讀取即時天氣':w?.error|| (available?(w.description||'目前溫度'):w?'天氣資料不完整':'正在取得天氣');
 const temp=available?Math.round(w.temperature)+'°C':'—';
 return homeWeatherIcon(available?w.description:'')+'<div class="home-weather-copy"><span class="home-weather-location">桃園・龜山</span><div class="home-weather-value"><strong>'+temp+'</strong><span class="home-weather-description">'+(!guest&&!w?inlineLoading(description):safe(description))+'</span></div></div>';
}
function paintHomeWeather(){
 const el=document.querySelector('.home-weather');if(!el)return;
 const html=homeWeatherMarkup(homeWeatherCache,guestMode);
 if(el.innerHTML!==html)el.innerHTML=html;
}
function paintHomeClock(now=new Date()){
 const clock=document.querySelector('[data-home-clock]');if(!clock)return;
 // Keep the date and task filters in agreement if this page stays open overnight.
 const next=localISO(now);
 if(next!==today&&!modal&&page==='首頁'&&!view){const previous=today;today=next;if(scheduleDate===previous)scheduleDate=next;render();return;}
 const value=homeClockValue(now);
 if(clock.textContent!==value){clock.textContent=value;clock.dateTime=value;}
}
async function refreshHomeWeather(){
 if(page!=='首頁'||view)return;
 if(guestMode){paintHomeWeather();return;}
 if(homeWeatherCache&&Date.now()-homeWeatherAt<600000){paintHomeWeather();return;}
 if(homeWeatherLoading)return;
 homeWeatherLoading=true;
 try{
  const result=await readWithTimeout(api('/api/weather/test','POST',{city:'Guishan,Taoyuan,TW'}));
  homeWeatherCache={temperature:result.temperature,description:result.description};
  homeWeatherAt=Date.now();
 }catch(e){
  homeWeatherCache={error:e.message.includes('金鑰')?'天氣尚未設定':'天氣暫時無法取得'};
  homeWeatherAt=Date.now();
 }finally{homeWeatherLoading=false;paintHomeWeather();}
}
// Use only confirmed observations for longitudinal comparisons.
function bondSeries(d){
 return completedForDog(d).filter(v=>v.verified&&window.EbondCarePriority.isCompanionship(v.activity))
 .map(v=>({date:v.date,person:v.data.staffId,activity:v.activity,
 before:v.data.preCareSignal,signal:String(v.data.note||'').match(/^【反應：(主動靠近|安靜休息|保持距離|主動退開|其他)】/)?.[1]}));
}
function bondShift(rows){
 const tagged=rows.filter(r=>r.signal&&r.signal!=='其他');
 if(tagged.length<5||tagged[1].date<shift(today,-13)||tagged[0].date===tagged[1].date)return '';
 const first=tagged[0].signal;
 if(first!==tagged[1].signal||tagged.slice(2,5).some(r=>r.signal===first))return '';
 return '最近兩次都記錄「'+first+'」，先前三次未出現。請比對當時的環境與陪伴方式。';
}
function bondSummary(d){
 const all=bondSeries(d), rows=all.filter(r=>r.date>=shift(today,-83)), change=bondShift(all);
 const weeks=Array.from({length:12},(_,i)=>{
  const start=shift(today,7*i-83),end=shift(start,6);
  const entries=rows.filter(r=>r.signal&&r.date>=start&&r.date<=end);
  return {start,end,entries};
 });
 const paired=rows.filter(r=>r.before&&r.signal),groups=new Map();
 for(const r of rows.filter(r=>r.signal)){
  if(!groups.has(r.activity))groups.set(r.activity,[]);
  groups.get(r.activity).push(r);
 }
 const count=(list,s)=>list.filter(r=>r.signal===s).length;
 const preference=(d.favoriteActivities||[]).find(k=>window.EbondCarePriority.isCompanionship(k));
 const repeated=[...groups].filter(([k,list])=>list.length>=3&&count(list,'主動退開')===0&&count(list,'主動靠近')+count(list,'安靜休息')>=2)
 .sort((a,b)=>b[1].length-a[1].length)[0];
 const activity=window.EbondMonthPlanner.cautiousDog({...d,attentionRequested:!!d.observation})?'陪伴互動':preference||repeated?.[0]||rows[0]?.activity||'陪伴互動';
 const due=d.lastCare?shift(d.lastCare,Math.max(1,Number(d.daysInterval)||2)):today;
 const date=due<today||change||d.observation?today:due;
 const scheduled=db.tasks.filter(t=>t.dogId===d.id&&t.date>=today&&window.EbondCarePriority.isCompanionship(t.activity)&&!['已完成','已取消','延期'].includes(t.status)).sort((a,b)=>a.date.localeCompare(b.date))[0];
 const candidates=scheduled&&scheduled.date<=date?[]:db.staff.filter(p=>!p.restrictions?.length&&['am','pm'].some(slot=>!window.EbondMonthPlanner.validateSuggestion({dogId:d.id,staffId:p.id,activity,date,shift:slot,minutes:15},scheduleEvidence(db.tasks,db.records,today),schedulingStaff([date]),[{...d,attentionRequested:!!d.observation}],surveySettings().hours,today)))
 .map(p=>{
  const visits=rows.filter(r=>r.person===p.id),same=visits.filter(r=>r.activity===activity).length;
  const retreat=visits.slice(0,3).filter(r=>r.signal==='主動退開').length;
  return {name:p.name,n:visits.length,same,retreat,score:Math.min(6,visits.length)+Math.min(3,same)-retreat*2};
 }).sort((a,b)=>b.score-a.score||b.n-a.n);
 const match=scheduled&&scheduled.date<=date?'已安排 '+safe(scheduled.date)+' · '+safe(db.staff.find(p=>p.id===scheduled.staffId)?.name||'待確認'):
 candidates.length?'建議人選　'+candidates.slice(0,2).map(p=>safe(p.name)+'（近 12 週陪伴 '+p.n+' 次，同活動 '+p.same+' 次'+(p.retreat?'，近期有退開紀錄':'')+'）').join('、'):'尚無符合出勤與限制條件的人選';
 const signals=['主動靠近','安靜休息','保持距離','主動退開','其他'];
 const colors=['#538577','#ab7744','#9276ac','#bd566d','#888'];
 const chart=weeks.map(({start,end,entries})=>{
  const desc=start+' 至 '+end+'　'+signals.map(s=>s+' '+count(entries,s)).join('、');
  return `<div title="${desc}" aria-label="${desc}" role="img" style="flex:1;min-width:0;text-align:center;font-size:12px">${entries.length||'–'}<div style="display:flex;flex-direction:column;height:56px;background:#eee8e5;border-radius:5px;overflow:hidden">${signals.map((s,i)=>'<span style="background:'+colors[i]+';height:'+100*count(entries,s)/Math.max(1,entries.length)+'%"></span>').join('')}</div></div>`;
 }).join('');
 return `${change?'<p role="status" style="color:#943957"><strong>互動變化提醒</strong>　'+change+'</p>':''}
 ${CareValidation.companionHold(d)?'<p class="notice">目前暫停安排新陪伴。</p>':`<div style="border:1px solid #fff;border-radius:12px;padding:12px 14px;margin:15px 0">
 <strong>陪伴安排建議（本機規則） · ${date===today?'今天':safe(date)} 評估</strong>
 <p>${safe(tagName('activity',scheduled&&scheduled.date<=date?scheduled.activity:activity))}　${change?'先保持距離，觀察是否願意互動。':safe(d.calming||'讓牠自己決定是否靠近，記下活動前後的反應。')}</p>
 ${!preference&&repeated&&!change&&!(scheduled&&scheduled.date<=date)?'<small>參考近 12 週同活動 '+repeated[1].length+' 筆觀察，其中 '+(count(repeated[1],'主動靠近')+count(repeated[1],'安靜休息'))+' 次主動靠近或安靜休息。</small>':''}
 <p>${match}</p><small>依陪伴間隔和最新紀錄更新，推薦以可出勤 15 分鐘、熟悉度、同活動經驗與近期退開紀錄為準，尚未自動派班。</small></div>`}
 <details><summary>近 12 週反應趨勢與活動比較 · ${rows.filter(r=>r.signal).length} 筆觀察</summary>
 ${groups.size?`<p>每欄代表一週，數字為觀察次數，色塊為各反應占比。灰底空欄代表沒有紀錄。</p>
 <div style="display:flex;gap:4px">${chart}</div><div style="display:flex;justify-content:space-between"><small>${weeks[0].start}</small><small>${today}</small></div>
 <p>${signals.map((s,i)=>'<span style="color:'+colors[i]+'">●</span> '+s).join('　')}</p>
 ${[...groups].map(([k,list])=>'<p><strong>'+safe(tagName('activity',k))+' · '+list.length+' 次</strong>　'+signals.filter(s=>count(list,s)).map(s=>s+' '+count(list,s)+' 次').join('、')+'</p>').join('')}
 ${paired.length?`<div class="eb-paired-observation"><strong>已確認前後觀察 ${paired.length} 筆</strong>${paired.slice(0,5).map(r=>`<p>${safe(r.date)} · ${safe(r.before)} → ${safe(r.signal)}</p>`).join('')}<small>僅呈現照護員的行為紀錄，不判定改善或因果。</small></div>`:''}
 <small>反應分布僅供比較，不能據此認定活動造成情緒改變。</small>`:'<p>在陪伴回報選擇「本次觀察」，完成後就能累積趨勢。舊筆記仍可供 Gemini 解讀。</p>'}
 </details>`;
}
const observationSignals=['主動靠近','安靜休息','保持距離','主動退開','其他'];
function bondObservation(t){
 if(!window.EbondCarePriority.isCompanionship(t.activity))return '';
 const post=String(t.note||'').match(/^【反應：(主動靠近|安靜休息|保持距離|主動退開|其他)】/)?.[1]||'-';
 const choices=(name,selected,attr,label)=>`<fieldset class="eb-observation"><legend>${label}</legend><div class="eb-observation-choices">${[['-','未記錄'],...observationSignals.map(x=>[x,x])].map(([v,x])=>`<label><input type="radio" name="${name}" value="${safe(v)}" ${attr} ${v===selected?'checked':''}><span>${safe(x)}</span></label>`).join('')}</div></fieldset>`;
 return choices('postCareSignal',post,'data-bond-observe','狗狗的反應（選填）')+'<p class="subtext">只需選擇實際看到的行為；未觀察可以不選。</p><details class="eb-form-more"><summary>補記陪伴前的觀察</summary>'+choices('preCareSignal',t.preCareSignal||'-','','陪伴前觀察（選填）')+'</details>';
}
function reportNote(form){
 const note=String(form?.elements.note?.value||'').trim().replace(/^【反應：[^】]+】/,'');
 const post=form?.elements.postCareSignal?.value;
 return (observationSignals.includes(post)?'【反應：'+post+'】':'')+note;
}
let bondEpoch=0;
const bondJobs=new Map(),bondRetry=new Map();
function bondKey(d){return 'ebond-insight-v2:'+JSON.stringify([cloud?.uid,d.id]);}
function bondRead(d){
 if(!cloudReady||!cloud?.uid||guestMode)return {};
 try{return JSON.parse(localStorage.getItem(bondKey(d)))||{};}catch{return {};}
}
function bondWrite(d,value){
 try{localStorage.setItem(bondKey(d),JSON.stringify(value));return true;}
 catch{notify('裝置空間不足，無法保存陪伴分析。');return false;}
}
function bondInput(d){
 const entries=bondHistory(d,undefined,Infinity);
 const history=entries.slice(0,16);
 if(entries.length>16){
  const older=entries.slice(16);
  for(let i=0;i<Math.min(8,older.length);i++)history.push(older[Math.round(i*(older.length-1)/Math.max(1,Math.min(8,older.length)-1))]);
 }
 const profile=[d.habit,d.calming,d.sensitivity,(d.favoriteActivities||[]).map(k=>tagName('activity',k)).join('、')].map(v=>String(v||'').slice(0,240));
 return {history,profile,note:''};
}
function bondStamp(input){
 let a=2166136261,b=5381;
 for(const ch of JSON.stringify(input)){a=Math.imul(a^ch.codePointAt(0),16777619);b=Math.imul(b,33)^ch.codePointAt(0);}
 return a+'.'+b;
}
// Confirmed plans are attached to existing shared tasks. Generated drafts remain local.
const bondOutcomes={followed:'依計畫執行',adjusted:'依現場調整',not_used:'未採用'};
function bondPlanTracked(t){
 return !!(typeof t?.companionPlan==='string'&&t.companionPlan.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(t.companionPlanDate||''));
}
function bondPlanOutcome(t,today){
 if(!bondPlanTracked(t)||t.status!=='已完成'||!Object.hasOwn(bondOutcomes,t.companionPlanOutcome))return '';
 const date=t.actualCareDate;
 return typeof date==='string'&&date===t.companionPlanResultDate&&date>=t.companionPlanDate&&date<=today&&String(t.note||'').replace(/^【反應：[^】]+】/,'').trim()?t.companionPlanOutcome:'';
}
function bondPlanMetrics(tasks,today){
 const rows=tasks.filter(bondPlanTracked),active=rows.filter(t=>['待開始','進行中','延期','已延期'].includes(t.status)),completed=rows.filter(t=>t.status==='已完成'&&t.actualCareDate&&t.actualCareDate>=t.companionPlanDate&&t.actualCareDate<=today);
 const reviewed=completed.filter(t=>bondPlanOutcome(t,today));
 return {total:rows.length,active:active.length,completed:completed.length,reviewed:reviewed.length,followed:reviewed.filter(t=>t.companionPlanOutcome==='followed').length,adjusted:reviewed.filter(t=>t.companionPlanOutcome==='adjusted').length,notUsed:reviewed.filter(t=>t.companionPlanOutcome==='not_used').length,unreviewed:completed.length-reviewed.length};
}
function bondCanAttach(t,d){
 return !['paused','review'].includes(d.careConstraint)&&t.dogId===d.id&&t.date>=today&&['待開始','進行中'].includes(t.status)&&window.EbondCarePriority.isCompanionship(t.activity)&&!bondPlanTracked(t)&&(guestMode||cloudAdmin||myStaffId()===t.staffId);
}
function bondLocalPlan(d){
 const activity=window.EbondMonthPlanner.cautiousDog({...d,attentionRequested:!!d.observation})?'陪伴互動':(d.favoriteActivities||[]).find(k=>window.EbondCarePriority.isCompanionship(k))||'陪伴互動';
 return tagName('activity',activity)+'：'+(d.calming||d.habit||'先保持距離，讓牠自主選擇是否靠近。')+'；觀察是否主動靠近或退開，不強迫互動。';
}
function bondPlanOffer(d,source){
 if(!guestMode&&(!cloudReady||cloudConflict||cloudDirty))return '';
 const options=db.tasks.filter(t=>bondCanAttach(t,d)).sort((a,b)=>a.date.localeCompare(b.date));
 if(!options.length)return '<small>若要採用建議，請先安排可執行的陪伴任務（已有計畫的任務不會被覆蓋）。</small>';
 return '<div class="bond-plan-offer"><label class="field">選擇要採用計畫的陪伴任務<select data-bond-task>'+options.map(t=>'<option value="'+safe(t.id)+'">'+safe(t.date)+' · '+safe(tagName('activity',t.activity))+' · '+safe(staff(t.staffId).name)+'</option>').join('')+'</select></label><button type="button" class="btn primary" data-bond-adopt="'+source+'" data-dog-id="'+safe(d.id)+'">確認採用到任務</button><small>需人工確認；不會變更原活動、人選與日期。'+(guestMode?'示範不會同步。':'採用後將隨任務同步給團隊。')+'</small></div>';
}
function bondPlanHistory(d){
 const list=db.tasks.filter(t=>t.dogId===d.id&&bondPlanTracked(t)).sort((a,b)=>b.companionPlanDate.localeCompare(a.companionPlanDate)||b.date.localeCompare(a.date));
 if(!list.length)return '<p class="subtext">尚無已採用的陪伴計畫。</p>';
 return '<section class="bond-evidence"><strong>陪伴計畫執行追蹤</strong>'+list.map((t,i)=>{
  const result=bondPlanOutcome(t,today),label=result?bondOutcomes[result]:t.status==='已完成'?'已完成 · 尚無可核對回報':t.status;
  return '<details '+(i===0?'open':'')+'><summary>'+safe(t.date)+' · '+safe(tagName('activity',t.activity))+' · '+safe(label)+'</summary><p><strong>已採用計畫（'+(t.companionPlanSource==='local'?'本機規則示範':'Gemini AI')+'）</strong> '+safe(t.companionPlan)+'</p><p><strong>採用前最近觀察：</strong> '+safe(t.companionPlanBaseline||'沒有較早的已完成陪伴筆記')+'</p><p><strong>實際回報：</strong> '+safe(result?t.actualCareDate+' · '+t.note:'尚無經確認的執行結果')+'</p>'+
   (['待開始','進行中','延期'].includes(t.status)?button('填寫照護回報','task','btn','data-id="'+safe(t.id)+'"'):'')+'</details>';
 }).join('')+'<small>前後觀察僅供照護員比較，不能證明心理改善或因果關係。</small></section>';
}
function bondPlanFields(t){
 if(!bondPlanTracked(t))return '';
 return '<div class="notice bond-evidence"><strong>本次已採用的陪伴計畫</strong><p>'+safe(t.companionPlan)+'</p><small>採用前觀察：'+safe(t.companionPlanBaseline||'未記錄')+'</small><label class="field">實際執行方式（完成時回報）<select name="companionPlanOutcome"><option value="">未記錄</option>'+Object.entries(bondOutcomes).map(([k,v])=>'<option value="'+k+'" '+(t.companionPlanOutcome===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><small>如選擇執行、調整或未採用，請在備註記下真實反應或原因。</small></div>';
}
function bondPlanHistoryNote(t,today){
 const pre=t.preCareSignal?'陪伴前：'+t.preCareSignal+'；':'',note=(pre+String(t.note||'').trim()),outcome=bondPlanOutcome(t,today);
 if(!outcome)return note.slice(0,480);
 return ('已採用陪伴計畫：'+t.companionPlan.slice(0,180)+'；實際執行：'+bondOutcomes[outcome]+'；照護員觀察：'+note.slice(0,240)).slice(0,480);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-bond-adopt]');if(!b)return;
 const d=db.dogs.find(x=>String(x.id)===b.dataset.dogId),select=b.closest('.bond-plan-offer')?.querySelector('[data-bond-task]');
 if(!d||!select)return;
 if(!guestMode&&(!cloudReady||cloudDirty||cloudConflict)){notify('請先完成雲端同步');return;}
 const task=db.tasks.find(t=>String(t.id)===select.value);
 if(!task||!bondCanAttach(task,d)){notify('此任務已變更，請重新選擇');render();return;}
 const source=guestMode?'local':'gemini',draft=bondRead(d).current;
 if(!guestMode&&(!draft||draft.stamp!==bondStamp(bondInput(d)))){notify('資料已更新，請重新分析後採用');return;}
 const plan=String(guestMode?bondLocalPlan(d):draft.parts[2]||'').trim().slice(0,600);
 if(!plan)return;
 const baseline=bondHistory(d,task.id,Infinity).find(h=>h.date<today);
 Object.assign(task,{companionPlan:plan,companionPlanDate:today,companionPlanSource:source,companionPlanBaseline:baseline?(baseline.date+' · '+baseline.activity+' · '+baseline.note).slice(0,600):''});
 db.demo=false;save();render();notify(guestMode?'已採用示範計畫（不會同步）':'已採用計畫，正在儲存至團隊');
});
function bondReport(d){
 const data=bondRead(d),r=data.current;
 if(!r)return bondHistory(d).length?'可從右上角更新陪伴建議。':'完成第一次陪伴回報後，就能追蹤牠的變化。';
 const input=bondInput(d),stale=r.stamp!==bondStamp(input);
 if(stale)return '陪伴資料有更新，舊建議不再顯示。請重新分析。';
 const plan='<div class="bond-evidence"><strong>下次陪伴計畫</strong><p>'+safe(r.parts[2])+'</p><small>先由照護員依現場狀況確認，再執行並回報。</small>'+bondPlanOffer(d,'gemini')+'</div>';
 const sources=input.history.map(h=>'<div class="bond-evidence"><strong>'+safe(h.date)+' · '+safe(h.activity)+'</strong><p>'+safe(h.note)+'</p></div>').join('');
 return '<small>Gemini 分析 · '+safe(r.day)+' · 參考 '+safe(r.count)+' 筆陪伴筆記</small>'+
 plan+
 [['近期變化',r.parts[1]],['待複查',r.alert],['活動回顧',r.review],['長期觀察',r.portrait],['交班提醒',r.parts[3]]].filter(x=>x[1]).map(([k,v])=>'<p><strong>'+k+'</strong>　'+safe(v)+'</p>').join('')+
 '<details><summary>AI 觀察摘要與原始輸入紀錄（'+input.history.length+' 筆）</summary><p>'+safe(r.parts[0])+'</p><small>下列是本次分析送入的紀錄，並非每項結論的逐句引用。</small>'+
 (sources||'<p>尚無陪伴筆記，建議僅依個別資料生成，不能判斷行為變化。</p>')+'</details>'+
 (data.past?.length?'<details><summary>歷次陪伴計畫</summary>'+data.past.map(p=>'<p>'+safe(p.day)+' · '+safe(p.plan)+'</p>').join('')+'</details>':'')+
 '<p class="subtext">以上是照護輔助建議，不是心理狀態或疾病診斷。</p>';
}
function bondDisplay(d,message){
 const panel=document.querySelector('.eb-insight');
 if(panel?.dataset.bondId!==String(d.id))return;
 const out=panel.querySelector('[data-bond-result]');
 if(message){if(/^正在/.test(message))out.innerHTML=inlineLoading(message);else out.textContent=message;}else out.innerHTML=bondReport(d);
}
async function bondAnalyze(d,manual=false){
 if(!cloudReady||!cloud?.uid||guestMode||cloudConflict||cloudDirty){if(manual)notify('請先完成雲端同步');return;}
 const epoch=bondEpoch,key=bondKey(d),session=cloudSession,old=bondRead(d),input=bondInput(d),stamp=bondStamp(input);
 if(!manual&&(!old.auto||!input.history.length||old.current?.stamp===stamp||bondRetry.get(key)>Date.now()))return;
 if(bondJobs.has(key))return bondJobs.get(key);
 const run=async()=>{
  bondDisplay(d,'正在比對歷次陪伴筆記…');
  try{
   const result=await api('/api/companion','POST',{...input,previous:old.current?.parts?.[2]||''});
   const current=db.dogs.find(x=>x.id===d.id);
   if(epoch!==bondEpoch||!current||session!==cloudSession||!cloudReady||guestMode||cloudDirty||cloudConflict||key!==bondKey(current)||stamp!==bondStamp(bondInput(current)))return;
   const data=bondRead(current);
   if(!manual&&!data.auto)return;
   if(data.current&&data.current.stamp!==stamp)data.past=[{day:data.current.day,plan:data.current.parts[2]},...(data.past||[])].slice(0,12);
   data.current={stamp,day:localISO(),count:input.history.length,parts:result.parts,portrait:result.portrait,review:result.review,alert:result.alert};
   if(bondWrite(current,data)){
    bondDisplay(current);
    if(result.alert&&ebSystem.owner===cloud.uid){
     const tag='companion:'+d.id+':'+stamp;
     if(ebNoticeRecord(tag))ebNoticeShow('陪伴觀察待複查','請到首頁確認新的陪伴觀察。','首頁',tag);
     paintNotificationPopover();
    }
   }
   else bondDisplay(current,result.parts.join('　'));
   bondRetry.delete(key);
  }catch(err){
   if(session===cloudSession){bondRetry.set(key,Date.now()+300000);bondDisplay(d,err.message||'分析暫時無法使用');}
  }finally{bondJobs.delete(key);}
 };
 const job=Promise.resolve().then(run);bondJobs.set(key,job);return job;
}
let bondRunning=false,bondAgain=false;
async function bondScan(){
 if(!cloudReady||guestMode||!cloud?.uid||cloudDirty||cloudConflict)return;
 if(bondRunning){bondAgain=true;return;}
 bondRunning=true;
 const session=cloudSession;
 try{
  for(const d of db.dogs){
   if(session!==cloudSession)break;
   if(!CareValidation.companionHold(d)&&bondRead(d).auto)await bondAnalyze(d);
  }
 }finally{bondRunning=false;if(bondAgain){bondAgain=false;queueMicrotask(bondScan);}}
}
function bondRefresh(d){
 if(guestMode||!cloudReady||CareValidation.companionHold(d))return;
 queueMicrotask(()=>{if(bondJobs.has(bondKey(d)))bondDisplay(d,'正在比對歷次陪伴筆記…');else if(bondRead(d).auto)bondScan();});
}
function bondCareRows(d){
 const id=String(d.id),valid=date=>window.EbondCarePriority.validCareDate(date,today);
 const rows=[];
 const mins=v=>v!==null&&v!==''&&Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
 function add(r,date,completed,actual,plan){
  const activity=String(tagName('activity',r.activity)||r.activity).slice(0,100);
  const note=String(r.note||'').trim(),status=completed?'已完成':'照護觀察（'+String(r.status||'狀態未記錄')+'，不代表活動完成；日期為回報日）';
  rows.push({date,activity,completed,actual,plan,note:[status,actual!==null?'實際回報 '+actual+' 分鐘':plan!==null?'原定 '+plan+' 分鐘，未記錄實際耗時':'未記錄實際耗時',note?'備註：'+note:''].filter(Boolean).join('；').slice(0,480)});
 }
 for(const v of window.EbondCareStats.completedActivities(db.tasks,db.records,today)){
  if(String(v.dogId)!==id)continue;
  // An undated completion cannot be attributed to any period or be sent as
  // a dated fact. It remains visible in the statistics' verification list.
  if(!v.verified)continue;
  add(v.data,v.date,true,v.minutes,mins(v.record?.plannedMinutes??v.task?.minutes));
 }
 for(const r of db.records||[]){
  if(String(r.dogId)!==id||r.status==='已完成'||!r.activity||!valid(r.date)||!String(r.note||'').trim()||/^(狀態變更|調整排程|拖曳調整)[：:]/.test(r.note||''))continue;
  add(r,r.date,false,null,mins(r.plannedMinutes));
 }
 return rows.sort((a,b)=>b.date.localeCompare(a.date));
}
const bondTopics=[['walk',/散步|遛狗|走路/,/散步|遛狗|走路/],['food',/吃飯|食慾|餵食|喝水|飲食/,/餵食|飲食|喝水/],['play',/玩耍|遊戲|嗅聞/,/遊戲|嗅聞/],['clean',/洗澡|清潔|美容/,/清潔|美容|洗澡/],['company',/陪伴|互動/,/陪伴|互動/]];
function bondRange(q,preset='all'){
 const text=q.trim(),exact=text.match(/(?:^|[^\d])(\d{4}-\d{2}-\d{2})(?!\d)/);
 if(exact&&window.EbondCarePriority.validCareDate(exact[1],today))return {start:exact[1],end:exact[1],label:exact[1]};
 if(/前天/.test(text))return {start:shift(today,-2),end:shift(today,-2),label:'前天'};
 if(/昨天|昨日/.test(text))return {start:shift(today,-1),end:shift(today,-1),label:'昨天'};
 if(/今天|今日/.test(text))return {start:today,end:today,label:'今天'};
 const n=text.match(/(?:近|最近|過去|過去的)\s*(\d{1,3})\s*天/);
 if(n&&Number(n[1])>0&&Number(n[1])<=365)return {start:shift(today,1-Number(n[1])),end:today,label:'近 '+Number(n[1])+' 天'};
 if(/上週|上星期|本週|這週|這星期/.test(text)){
  const weekday=(new Date(today+'T12:00:00').getDay()+6)%7,mon=shift(today,-weekday),last=/上週|上星期/.test(text);
  return {start:last?shift(mon,-7):mon,end:last?shift(mon,-1):today,label:last?'上週':'本週'};
 }
 if(preset==='today')return {start:today,end:today,label:'今天'};
 if(preset==='7'||preset==='30')return {start:shift(today,1-Number(preset)),end:today,label:'近 '+preset+' 天'};
 return {start:'',end:today,label:'全部紀錄'};
}
function bondDataset(d,q,state){
 const all=bondCareRows(d);
 let topics=bondTopics.filter(([,pattern])=>pattern.test(q)).map(([id])=>id);
 if(topics.length===1&&topics[0]==='company'&&/情緒|反應|行為|心情/.test(q))topics=[];
 const last=state?.turns?.slice().reverse().find(t=>t.topics?.length);
 const follow=!!last&&!topics.length&&q.length<45&&/^(那|所以|又|總共|平均|多久|幾次|多少|上次|最近一次|前一次|比較|實際|牠呢|他呢)/.test(q)&&!/情緒|反應|行為|心情|照護狀況/.test(q);
 if(follow)topics=last.topics;
 let range=bondRange(q,state?.range||'all');
 if(follow&&range.label==='全部紀錄'&&last.range&&state?.range==='all'&&last.preset===state.range&&!/全部|所有|不限/.test(q))range=last.range;
 const scoped=all.filter(r=>(!range.start||r.date>=range.start)&&r.date<=range.end);
 const matches=bondTopics.filter(([id])=>topics.includes(id)).map(([,_,re])=>re);
 const relevant=matches.length?scoped.filter(r=>matches.some(re=>re.test(r.activity))):scoped;
 const clean=s=>String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const query=clean(q),terms=[...new Set(Array.from(query,(_,i)=>query.slice(i,i+2)).filter(v=>v.length===2||query.length===1))];
 const history=relevant.map((r,i)=>{const s=clean(r.date+r.activity+r.note);return {r,i,score:terms.reduce((n,w)=>n+Number(s.includes(w)),0)};})
 .sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,12).map(x=>x.r);
 return {all,range,topics,relevant,history,context:follow?last.q:''};
}
function bondNumericAnswer(q,data){
 const {relevant,topics,range}=data;
 if(!topics.length||topics.length!==1||/變化|原因|情緒|比較|建議|為什麼|趨勢|之前|前一次|第一次|哪天|哪一|多少天|幾天/.test(q))return null;
 const completed=relevant.filter(r=>r.completed),actual=completed.filter(r=>r.actual!==null);
 const count=/(幾次|多少次|次數)/.test(q),total=/(總共|合計|累計|加起來|總時長|總時間)/.test(q),average=/平均/.test(q),duration=/多久|幾分鐘|多少分鐘|時長|時間/.test(q);
 const latest=/最近一次|上一次|上次|最後一次/.test(q);
 if((count||((total||average)&&/幾次|多少次|次數/.test(data.context)&&!duration&&!average))&&!duration&&!average)return {answer:range.label+'共有 '+completed.length+' 次符合條件的已完成活動。'+(relevant.length>completed.length?'另有 '+(relevant.length-completed.length)+' 筆觀察，未算入完成次數。':''),sources:completed.slice(0,5)};
 if((total||average)&&(duration||/多久|幾分鐘|多少分鐘|時長|時間/.test(data.context))&&completed.length){
  const sum=actual.reduce((n,r)=>n+r.actual,0);
  const note=actual.length<completed.length?' 其餘 '+(completed.length-actual.length)+' 次未記錄實際耗時，無法計算完整'+(average?'平均':'總量')+'。':'';
  return {answer:range.label+'共完成 '+completed.length+' 次；'+(actual.length?(average?'有實際時間的 '+actual.length+' 次平均 '+Math.round(sum/actual.length*10)/10+' 分鐘。':'已記錄的 '+actual.length+' 次合計 '+sum+' 分鐘。'):'沒有任何實際耗時紀錄。')+note,sources:completed.slice(0,5)};
 }
 if(latest&&duration&&completed.length){
  const day=completed[0].date,rows=completed.filter(r=>r.date===day);
  const description=r=>r.actual!==null?'實際 '+r.actual+' 分鐘':r.plan!==null?'原訂 '+r.plan+' 分鐘（實際耗時未記錄）':'未記錄活動耗時';
  return {answer:day+' '+(rows.length===1?'的最近一次活動：'+description(rows[0])+'。':'有 '+rows.length+' 次活動，紀錄未必有實際開始時間，無法確認最後一次。'+rows.slice(0,5).map(r=>description(r)).join('；')+'。'),sources:rows.slice(0,5)};
 }
 return null;
}
const bondQuestions=new Map();
function bondQuestionKey(d){return JSON.stringify([cloudSession,cloud?.uid,d.id]);}
function bondQuestionState(d){
 const key=bondQuestionKey(d);
 if(!bondQuestions.has(key)){if(bondQuestions.size>=60)bondQuestions.delete(bondQuestions.keys().next().value);bondQuestions.set(key,{range:'all',draft:'',busy:false,turns:[]});}
 return bondQuestions.get(key);
}
function bondAnswerMarkup(answer,sources=[]){
 return '<div class="bond-answer-copy">'+safe(answer)+'</div>'+(sources.length?'<details class="bond-citations"><summary>參考紀錄 · '+sources.length+' 筆</summary>'+sources.map(r=>'<details class="bond-source"><summary><span>'+safe(r.activity)+'</span><small>'+safe(r.date)+'</small></summary><p>'+safe(r.note)+'</p></details>').join('')+'</details>':'');
}
function bondChatMarkup(d,state){
 const stamp=bondStamp(bondCareRows(d));
 return state.turns.map(t=>'<div class="bond-turn"><div class="bond-user-message">'+safe(t.q)+'</div><div class="bond-reply"><div class="bond-reply-meta">'+safe(t.range.label)+' · '+safe(String(t.count))+' 筆相關紀錄'+(t.stamp!==stamp?' · 紀錄已更新':'')+'</div>'+(t.busy?'<div class="bond-answer-copy"><span class="bond-spinner" aria-hidden="true"></span> 正在整理照護紀錄…</div>':bondAnswerMarkup(t.answer,t.sources))+'</div></div>').join('')+(state.error?'<div role="alert" class="bond-reply">'+safe(state.error)+'</div>':'');
}
function bondPaintQuestion(d){
 const box=document.querySelector('.eb-insight');
 if(box?.dataset.bondId!==String(d.id))return;
 const state=bondQuestionState(d),field=box.querySelector('[data-question]'),out=box.querySelector('[data-answer]'),btn=box.querySelector('[data-ask-dog]');
 if(!field||!out||!btn)return;
 if(field.value!==state.draft)field.value=state.draft;
 btn.disabled=state.busy;
 box.querySelector('[data-bond-reset]').disabled=state.busy||!state.turns.length;
 out.innerHTML=bondChatMarkup(d,state);out.hidden=!state.turns.length&&!state.error;
 if(state.turns.length)out.scrollTop=out.scrollHeight;
}
function bondCurrent(target){
 const box=target.closest('.eb-insight');
 return box&&db.dogs.find(x=>String(x.id)===box.dataset.bondId);
}
document.addEventListener('input',e=>{
 if(!e.target.matches('.eb-insight [data-question]'))return;
 const d=bondCurrent(e.target);if(d)bondQuestionState(d).draft=e.target.value;
});
document.addEventListener('change',e=>{
 if(!e.target.matches('[data-bond-range]'))return;
 const d=bondCurrent(e.target);if(d)bondQuestionState(d).range=e.target.value;
});
document.addEventListener('click',e=>{
 const reset=e.target.closest('[data-bond-reset]');
 if(reset){const d=bondCurrent(reset);if(d){const state=bondQuestionState(d);if(!state.busy){state.turns=[];state.draft='';state.error='';bondPaintQuestion(d);}}return;}
 const suggestion=e.target.closest('[data-bond-prompt]');
 if(!suggestion)return;
 const field=suggestion.closest('.eb-insight').querySelector('[data-question]'),d=bondCurrent(suggestion);
 field.value=suggestion.dataset.bondPrompt;if(d)bondQuestionState(d).draft=field.value;field.focus();
});
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing&&e.target.matches('.eb-insight [data-question]')){
  e.preventDefault();e.target.closest('.eb-insight').querySelector('[data-ask-dog]').click();
 }
});
document.addEventListener('click',async e=>{
 const btn=e.target.closest('[data-ask-dog]');
 if(!btn||guestMode||!cloudReady)return;
 const box=btn.closest('.eb-insight'),d=bondCurrent(btn);
 if(!d)return;
 const state=bondQuestionState(d),q=box.querySelector('[data-question]').value.trim();
 if(state.busy)return;
 if(!q||cloudDirty||cloudConflict){state.error=!q?'請輸入想了解的問題。':'請先完成雲端同步，再查詢最新紀錄。';bondPaintQuestion(d);return;}
 const session=cloudSession,data=bondDataset(d,q,state),{history,range,relevant,topics,context}=data;
 const turn={q,range,topics,preset:state.range,count:relevant.length,stamp:bondStamp(data.all),busy:true,answer:'',sources:[]};
 state.error='';state.draft='';state.turns.push(turn);state.turns=state.turns.slice(-8);
 const finish=(answer,sources=[])=>{turn.answer=answer;turn.sources=sources;turn.busy=false;state.busy=false;bondPaintQuestion(d);};
 if(!relevant.length){finish(range.label+'沒有符合這個問題的照護紀錄。你可以切換時間範圍，或完成活動後再查詢。');return;}
 const numeric=bondNumericAnswer(q,data);
 if(numeric){finish(numeric.answer,numeric.sources);return;}
 state.busy=true;bondPaintQuestion(d);
 try{
  const result=await api('/api/companion','POST',{question:q,context,scope:range.label+'；相關紀錄共 '+relevant.length+' 筆，提供其中 '+history.length+' 筆',history:history.map(({date,activity,note})=>({date,activity,note})),profile:['','','',''],note:''});
  if(session!==cloudSession)return;
  finish(result.answer,(result.sources||[]).map(i=>history[i]).filter(Boolean));
 }catch(err){
  if(session!==cloudSession)return;
  finish(err.message||'暫時無法取得回答，請稍後再試。');
 }
});
function bondInsight(d){
 const n=bondHistory(d).length,care=bondCareRows(d),state=bondQuestionState(d);
 return `<section class="eb-insight" data-bond-id="${safe(d.id)}">
 <style>
 .eb-insight{margin:16px 0;padding:18px;border:1px solid #e9ddd7;border-radius:18px;background:#fffdfb;overflow-wrap:anywhere;min-width:0}
 .eb-insight .insight-title{display:flex;align-items:center;flex-wrap:wrap;gap:5px;position:static;background:none;padding:0}
 .eb-insight .insight-title strong{margin-right:auto}
 .eb-insight button{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:5px;min-width:32px;min-height:34px;border:0;background:none;color:#874759;font:inherit;font-size:14px;cursor:pointer;border-radius:10px}
 .eb-insight button:hover{background:#f9e9e9}
 .eb-insight button:disabled{opacity:.45}
 .eb-insight [data-bond-result],.eb-insight [data-consent]{margin-top:8px;font-size:14px;line-height:1.7;color:#715951}
 .eb-insight [hidden]{display:none!important}

 .eb-insight .bond-query{margin-top:18px;padding-top:16px;border-top:1px solid #eae0db}
 .eb-insight .bond-query-head{display:flex;align-items:baseline;flex-wrap:wrap;justify-content:space-between;gap:6px;margin-bottom:10px}
 .eb-insight .bond-query-head strong{font-size:16px;color:#43312f}
 .eb-insight .bond-query-head small{font-size:12px;color:#827068}
 .eb-insight .bond-prompts{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
 .eb-insight .bond-prompts button{background:#f6efeb;border:1px solid #eee1dc;font-size:12px;min-height:30px;padding:5px 10px;color:#745650;border-radius:20px}
 .eb-insight .bond-composer{display:flex;align-items:center;gap:8px;padding:5px;border:1px solid #dfd1ca;border-radius:16px;background:#fff;transition:border-color .16s,box-shadow .16s}
 .eb-insight .bond-composer:focus-within{border-color:#ab7b86;box-shadow:0 0 0 3px rgba(146,87,106,.12)}
 .eb-insight .bond-composer input,.eb-insight .bond-composer input:focus,.eb-insight .bond-composer input:focus-visible{flex:1;min-width:0;width:0;min-height:40px;box-sizing:border-box;border:0;outline:none;background:transparent;box-shadow:none;appearance:none;-webkit-appearance:none;padding:8px 10px;margin:0;font:inherit;font-size:14px;color:inherit;border-radius:0}
 .eb-insight .bond-composer input::placeholder{color:#a18c84}
 .eb-insight .bond-composer button{flex:none;background:#92576a;color:white;width:40px;height:40px;border-radius:11px;padding:0;box-shadow:none}
 .eb-insight .bond-composer button:hover{background:#784455}
 .eb-insight .bond-composer button:focus-visible{outline:2px solid #92576a;outline-offset:2px}
 .eb-insight .bond-privacy{display:block;margin:8px 0 0;color:#827068;font-size:11px;line-height:1.5}
 .eb-insight [data-answer]{margin-top:12px;background:#f8f3ef;border-radius:13px;padding:12px;color:#493a36;font-size:14px;line-height:1.65}
 .eb-insight .bond-answer-copy{white-space:pre-wrap}
 .eb-insight .bond-query-head small{display:block;margin-top:4px}
 .eb-insight .bond-query-actions{display:flex;align-items:center;gap:5px}
 .eb-insight .bond-query-actions select{font:inherit;font-size:12px;padding:6px 22px 6px 8px;border:1px solid #e5d8d0;border-radius:8px;color:#715951;background:#fffdfb;max-width:115px}
 .eb-insight [data-answer]{background:transparent;padding:0;max-height:420px;overflow:auto;overscroll-behavior:contain;margin:12px 0}
 .eb-insight .bond-turn{display:flex;flex-direction:column;gap:8px;margin:0 0 16px;padding:0 2px}
 .eb-insight .bond-user-message{align-self:flex-end;max-width:85%;padding:9px 13px;background:#eee0da;color:#513e38;border-radius:14px 14px 3px 14px;white-space:pre-wrap}
 .eb-insight .bond-reply{align-self:flex-start;max-width:96%;padding:12px 14px;border:1px solid #ede3dd;background:#f9f5f1;border-radius:3px 14px 14px 14px}
 .eb-insight .bond-reply-meta{font-size:11px;color:#827068;margin-bottom:5px}
 .eb-insight .bond-citations{margin-top:9px;font-size:12px;color:#827068}
 .eb-insight .bond-citations>summary{cursor:pointer}

 .eb-insight .bond-source{margin-top:6px;padding:8px 10px;border:1px solid #eae0da;border-radius:9px;background:#fffdfb}
 .eb-insight .bond-source summary{cursor:pointer;display:flex;gap:8px;justify-content:space-between;align-items:center}
 .eb-insight .bond-source summary small{color:#827068;flex:none}
 .eb-insight .bond-source p{margin:6px 0 0;white-space:pre-wrap;font-size:13px}
 .eb-insight .bond-spinner{display:inline-block;width:13px;height:13px;border:2px solid #dfc8cb;border-top-color:#92576a;border-radius:50%;animation:bondSpin .8s linear infinite;vertical-align:middle}
 @keyframes bondSpin{to{transform:rotate(360deg)}} @media(prefers-reduced-motion:reduce){.eb-insight .bond-spinner{animation:none}}
 @media(max-width:520px){.eb-insight{padding:13px}.eb-insight .bond-composer input,.eb-insight .bond-composer input:focus,.eb-insight .bond-composer input:focus-visible{font-size:16px}.eb-insight .bond-composer button{width:40px;height:40px}}
 </style>
 <div class="insight-title"><strong>AI 陪伴洞察</strong>
 <button type="button" data-insight="once" title="重新分析" aria-label="重新分析" ${!n&&!d.habit&&!d.calming&&!d.sensitivity&&!d.favoriteActivities?.length?'disabled':''}><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"><path d="M20 10a8 8 0 1 0 0 5M20 4v6h-6"/></svg></button></div>
 <div hidden data-consent>將這隻狗狗的偏好、敏感點、上次計畫和最多 24 筆新舊筆記送給 Gemini 分析，並將結果保存在此裝置？請先移除個資。<div><button type="button" data-insight="yes">分析這一次</button><button type="button" data-insight="cancel">取消</button></div></div>
 <button hidden type="button" data-bond-run>分析</button>
 <div role="status" data-bond-result>${bondReport(d)}</div>
 <section class="bond-query" aria-label="${safe(d.name)}的照護問答">
 <div class="bond-query-head"><div><strong>問問${safe(d.name)}的照護紀錄</strong><small>${care.length} 筆可查詢紀錄</small></div><div class="bond-query-actions"><select data-bond-range aria-label="查詢時間範圍">${[['all','全部時間'],['today','今天'],['7','近 7 天'],['30','近 30 天']].map(([k,v])=>'<option value="'+k+'" '+(state.range===k?'selected':'')+'>'+v+'</option>').join('')}</select><button type="button" data-bond-reset ${state.busy||!state.turns.length?'disabled':''} title="清除問答" aria-label="清除問答"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg></button></div></div>
 <div class="bond-prompts"><button type="button" data-bond-prompt="牠最近一次散步多久？">最近散步多久</button><button type="button" data-bond-prompt="牠最近的情緒和互動有什麼變化？">情緒變化</button><button type="button" data-bond-prompt="最近的餵食與照護狀況如何？">餵食與照護</button></div>
 <div role="log" aria-live="polite" data-answer ${state.turns.length||state.error?'':'hidden'}>${bondChatMarkup(d,state)}</div>
 <div class="bond-composer"><input type="text" maxlength="240" data-question aria-label="照護問題" value="${safe(state.draft)}" placeholder="想了解牠的什麼？"><button type="button" data-ask-dog ${state?.busy?'disabled':''} title="送出問題" aria-label="送出問題"><svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></div>
 <small class="bond-privacy">一般問答會將問題、相關追問及最多 12 筆紀錄送至 Gemini；統計可在本機計算。請先移除個資。</small>
 </section></section>`;
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-insight]');
 if(!b)return;
 const box=b.closest('.eb-insight'),d=db.dogs.find(x=>String(x.id)===box.dataset.bondId);
 if(!d)return;
 const info=box.querySelector('[data-consent]');
 const action=b.dataset.insight;
 info.hidden=action!=='once'||bondRead(d).auto===true;
 if(action==='yes'||(action==='once'&&info.hidden))box.querySelector('[data-bond-run]').click();
});
function bondSettings(){
 return `<section class="glass panel"><h2>陪伴分析</h2>
 <p>使用網站期間，系統會在同步後將偏好、敏感點、上次計畫與最多 24 筆新舊陪伴筆記送給 Gemini。資料有變化才會重新分析。請先移除個資。</p>
 <p class="subtext">設定與分析保存在這台裝置，依帳號分開。關閉開關會停止自動分析，清除紀錄也會關閉所有開關。</p>
 <style>.bond-pref{display:flex;width:100%;align-items:center;gap:12px;background:transparent;border:0;border-bottom:1px solid #eddeda;padding:14px 0;color:inherit;font:inherit;cursor:pointer}.bond-pref i{margin-left:auto;border-radius:30px;background:#b5aaa4;width:40px;padding:3px;box-sizing:border-box}.bond-pref i:after{content:"";display:block;width:18px;height:18px;border-radius:50%;background:white;transition:transform .2s}.bond-pref[aria-checked=true] i{background:#ad536c}.bond-pref[aria-checked=true] i:after{transform:translateX(16px)}</style>
 <details><summary>管理本機分析紀錄</summary><button type="button" class="btn" data-bond-erase>確認清除本帳號在本機的分析與設定</button></details><h3>自動分析</h3>${db.dogs.map(d=>`<button type="button" role="switch" class="bond-pref" data-pref-dog="${safe(d.id)}" aria-checked="${bondRead(d).auto===true}">${iconDog(d,true)}${safe(d.name)}<i></i></button>`).join('')||'尚未建立狗狗資料。'}</section>`;
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-bond-erase]')&&cloudReady&&!guestMode){
  bondEpoch++;
  const prefix='ebond-insight-v2:'+JSON.stringify([cloud.uid]).slice(0,-1)+',';
  for(const key of Object.keys(localStorage))if(key.startsWith(prefix))localStorage.removeItem(key);
  render();return;
 }
 const b=e.target.closest('[data-pref-dog]');
 if(!b||!cloudReady||guestMode)return;
 const d=db.dogs.find(x=>String(x.id)===b.dataset.prefDog);
 if(!d)return;
 const k=bondKey(d);
 const data=bondRead(d);data.auto=!data.auto;
 if(bondWrite(d,data)){b.setAttribute('aria-checked',String(data.auto));if(data.auto){bondRetry.delete(k);bondScan();}}
});
async function bondMedia(file){
 if(!file)return null;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>6*1024*1024)throw Error('請使用 6 MB 以內的 JPG、PNG 或 WebP 照片。');
 const data=await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result.split(',')[1]);
  reader.onerror=()=>reject(Error('無法讀取檔案'));
  reader.readAsDataURL(file);
 });
 return {mimeType:file.type,data};
}
  // Rule-based triage: a missing record is not evidence of missed care.
  function bondTriage(reviewed, changedIds = []) {
    const changed = new Set(changedIds);
    const rows = reviewed.map(d => {
      const unknown = d.days == null;
      const due = !unknown && d.days >= Math.max(1, Number(d.daysInterval) || 2);
      const change = changed.has(d.id);
      const observed = !!d.observation || change;
      const held=['paused','review'].includes(d.careConstraint)||!!d.careConstraint&&!['normal','experienced','quiet'].includes(d.careConstraint);
      const attention = held || due || unknown || observed;
      const rank = held ? -1 : due && observed ? 0 : d.overdue > 0 ? 1 : observed ? 2 : due ? 3 : unknown ? 4 : 5;
      return {...d, unknown, due, change, observed, attention, rank, held};
    }).sort((a,b) => a.rank-b.rank || b.overdue-a.overdue);
    return {
      rows,
      attention:rows.filter(d=>d.attention).length,
      overdue:rows.filter(d=>d.overdue>0).length,
      dueToday:rows.filter(d=>d.due&&!d.overdue).length,
      unknown:rows.filter(d=>d.unknown).length,
      observed:rows.filter(d=>d.observed).length
    };
  }

let bondSelection='',bondSelectionOwner='';
const attentionPageState={owner:null,home:0,schedule:0};
function syncAttentionPages(){
 const owner=guestMode?'guest':String(cloud?.uid||'');
 if(attentionPageState.owner!==owner){attentionPageState.owner=owner;attentionPageState.home=0;attentionPageState.schedule=0;}
}
function attentionPage(rows,scope,selectedId=''){
 syncAttentionPages();
 const size=3,total=rows.length,pages=Math.max(1,Math.ceil(total/size));
 const index=selectedId?rows.findIndex(d=>String(d.id)===selectedId):-1;
 const page=Math.max(0,Math.min(pages-1,index>=0?Math.floor(index/size):attentionPageState[scope]));
 attentionPageState[scope]=page;
 const start=page*size;
 return {rows:rows.slice(start,start+size),total,pages,page,start};
}
function attentionPager(list,scope){
 if(list.pages<=1)return '';
 return `<div class="eb-stats-pagination eb-attention-pagination" data-attention-pager="${scope}"><span role="status" aria-live="polite">第 ${list.start+1}–${list.start+list.rows.length} 隻，共 ${list.total} 隻</span><div class="eb-stats-page-controls"><button type="button" class="btn" data-attention-page="-1" aria-label="關注犬隻上一頁" ${list.page===0?'disabled':''}>‹</button><span>${list.page+1} / ${list.pages}</span><button type="button" class="btn" data-attention-page="1" aria-label="關注犬隻下一頁" ${list.page===list.pages-1?'disabled':''}>›</button></div></div>`;
}
function bondWelfare(){return withCareReadScope(()=>{
 const list=careReview();
 return bondTriage(list,list.filter(d=>bondShift(bondSeries(d))).map(d=>d.id));
});}
function bondPanel(taskHtml=""){
 const welfare=bondWelfare(),dogs=welfare.rows.filter(d=>d.attention&&!d.held);
 if(!welfare.rows.length)return `<div class="home-grid">${taskHtml}<section class="glass side-card"><h2>需要多一點關心</h2><p class="empty">先建立犬隻資料，才能追蹤個別陪伴需求。</p></section></div>`;
 const owner=guestMode?'guest':String(cloud?.uid||'');
 if(owner!==bondSelectionOwner){bondSelection='';bondSelectionOwner=owner;}
 const listing=attentionPage(dogs,'home',bondSelection);
 // Explicit navigation from statistics may still open any dog's insight, but safety holds are not companionship suggestions.
 const selected=welfare.rows.find(d=>String(d.id)===bondSelection)||listing.rows[0];
 if(!selected)return `<div class="home-grid">${taskHtml}<section class="glass side-card"><h2>需要多一點關心</h2><p class="empty">目前沒有需要優先安排陪伴的犬隻。</p><button class="link-btn mini-link" data-action="goto" data-value="一週照護排程">前往陪伴排程 →</button></section></div>`;
 bondSelection=String(selected.id);
 const reason=d=>d.careConstraint==='paused'?'暫停陪伴':d.held?'安全資料待確認':d.observation?'志工標記關注':d.change?'反應有變化':d.overdue?'超過陪伴間隔 '+d.overdue+' 天':d.due?'今天達陪伴間隔':d.unknown?'尚無陪伴日期':d.needsSchedule?'待安排':d.days===0?'今天已陪伴':d.days+' 天前陪伴';
 const row=d=>`<button type="button" data-bond-select="${safe(d.id)}" data-attention="${d.attention}" aria-pressed="${d.id===selected.id}">${iconDog(d,true)}<span><strong>${safe(d.name)}</strong><small>${reason(d)}</small></span></button>`;
 return `<div class="bond"><style>
 .bond-home-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
 .bond-home-count{font-size:12px;color:#805359;background:#f8eeeb;padding:6px 11px;border-radius:999px}
 .bond-care-status{display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin:8px 0;padding:10px 12px;border-radius:12px;background:#f5eee9;color:#674c47}
 .bond-care-status.attention{background:#fff0f0;color:#853c50}
 .bond-evidence{margin:9px 0;padding:10px 12px;background:#f8f3ef;border-radius:10px;line-height:1.55}
 .bond-evidence p{margin:6px 0}
 .bond-list{display:flex;flex-direction:column;gap:4px;min-width:0}
 .bond-list button{display:flex;align-items:center;gap:10px;padding:9px 10px;border:1px solid transparent;background:transparent;color:inherit;text-align:left;border-radius:13px;font:inherit;cursor:pointer;flex:none;width:100%}
 .bond-list button:hover{background:#ffffff90}
 .bond-list button[aria-pressed=true]{background:#fff1f2;border-color:#dc9ba8;color:#853c50}
 .bond-list button:focus-visible,.bond summary:focus-visible{outline:2px solid #944357}
 .bond-list small{display:block;margin-top:3px;line-height:1.4}
 .bond-list .dog-avatar{flex:none}
 .bond-list [data-attention=true] strong:after{content:' ·';color:#b35c74}
 .bond [data-bond-body]{min-width:0;overflow-wrap:anywhere;padding:7px 0 0}
 .bond summary{cursor:pointer}
 .bond-more summary,.bond-home-details>summary{padding:10px 4px;color:#785d55;font-size:13px;font-weight:600}
 .bond-home-details{border-top:1px solid #e9ddd7;margin-top:7px}
 .bond-home-details[open]{padding-bottom:10px}
 .bond-home-details>div{margin-top:6px}
 .bond-home-preference{font-size:13px;margin:8px 0;color:inherit}
 .bond-list button>span{min-width:0;flex:1}
 .bond-list button:after{content:'›';font-size:20px;color:#a38a80;margin-left:auto}
 .bond-selected{margin:-10px 0 24px}
 .bond-selected>summary{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:10px;font-weight:700;color:inherit}
 .bond-selected>summary::-webkit-details-marker{display:none}
 .bond-selected>summary:after{content:'＋';color:#9a6a65}
 .bond-selected[open]>summary:after{content:'−'}
 .bond-selected[open]>summary{padding-bottom:10px;border-bottom:1px solid #e9ddd7}
 .bond-side{min-width:0;align-self:start}
 .bond-side .bond-list{margin-top:10px}
 .bond-side .eb-attention-pagination{gap:5px;margin-top:8px;padding-top:8px}.bond-side .eb-attention-pagination button{min-width:42px;padding-inline:11px}.bond-side .eb-stats-page-controls{gap:5px}.bond-side .eb-stats-page-controls span{min-width:34px}
 @media(max-width:900px){.bond [data-bond-body] button{white-space:normal;height:auto;min-height:42px}.bond .home-grid .bond-side{min-height:0}.bond-selected{margin-top:0}}
 </style>
 <div class="home-grid">${taskHtml}<aside class="side-stack"><section class="glass side-card bond-side"><div class="bond-home-heading"><h2>需要多一點關心</h2><span class="bond-home-count" data-has-attention="${dogs.length>0}">${dogs.length?'需關注 '+dogs.length+' 隻':'目前無關注提醒'}</span></div>
 <div class="bond-list" role="group" aria-label="需要優先陪伴的犬隻">${listing.rows.length?listing.rows.map(row).join(''):'<p class="empty">目前沒有需要優先安排陪伴的犬隻。</p>'}</div>${attentionPager(listing,'home')}
 <div class="line"></div><div class="eb-bond-quick"><button type="button" class="small-btn" data-bond-open>查看 AI 陪伴洞察</button><button class="link-btn mini-link" data-action="goto" data-value="一週照護排程">前往陪伴排程 →</button></div></section></aside></div>
 <details class="glass panel bond-selected" id="home-bond-detail"><summary>陪伴洞察 <span data-bond-selected-name>${safe(selected.name)}</span></summary><div data-bond-body aria-live="polite">${bondBody(selected)}</div></details></div>`;
}
function bondHistory(d,skip,limit=6){
 return completedForDog(d)
 .filter(v=>v.verified&&(skip==null||v.taskId!==skip)&&window.EbondCarePriority.isCompanionship(v.activity))
 .map(v=>({date:v.date,activity:tagName('activity',v.activity),note:bondPlanHistoryNote(v.data,today)}))
 .filter(r=>r.note).slice(0,limit);
}
function bondBody(d){
 bondRefresh(d);
 const rows=bondHistory(d);
 const care=window.EbondCareStats.dashboard([d],db.tasks,db.records,shift(today,-6),today).frequency[0];
 const status=CareValidation.companionHold(d)|| (d.overdue?'超過陪伴間隔 '+d.overdue+' 天':d.due?'今天達陪伴間隔':d.unknown?'陪伴日期尚待確認':'尚未超過陪伴間隔');
 const task=db.tasks.find(t=>t.dogId===d.id&&t.date===today&&window.EbondCarePriority.isCompanionship(t.activity)&&!['已完成','延期','已取消'].includes(t.status));
 const preference=[d.calming||d.habit||'尚未記錄陪伴偏好',d.sensitivity?'留意 '+d.sensitivity:''].filter(Boolean).join(' · ');
 return `<div class="dog-info">${iconDog(d,true)}<strong>${safe(d.name)}</strong>　上次陪伴 ${safe(d.lastCare||'未記錄')}</div>
 <div class="bond-care-status ${d.attention?'attention':''}"><strong>${status}</strong>${d.observed?'<span>· 有待複查的觀察</span>':''}</div>
 <p class="bond-home-preference">${safe(preference.length>110?preference.slice(0,110)+'…':preference)}</p>
 <div class="toolbar" style="margin:10px 0 8px">${task?`<button class="btn primary" data-action="task" data-id="${safe(task.id)}">填寫今日陪伴回報</button>`:d.attention&&!CareValidation.companionHold(d)?button((cloudAdmin||guestMode)?'查看／安排陪伴':'查看照護排程','care-gap','btn',`data-id="${safe(d.id)}"`):''}</div>
 <section class="eb-bond-ai"><h3>AI 陪伴洞察</h3>${CareValidation.companionHold(d)?`<p class="notice">${safe(CareValidation.companionHold(d))}。先確認安全狀態，再安排陪伴。</p>`:bondTools(d)}</section>
 <details class="bond-home-details"><summary>陪伴紀錄與趨勢</summary>
 <p class="subtext">每 ${safe(d.daysInterval||2)} 天一次 · 近 7 天已記錄 ${care.count} 個陪伴日，計畫所需 ${care.expected} 日；${care.met?'符合頻率與間隔':'尚未由紀錄確認達成'}。</p>
 ${d.observation?'<div class="bond-evidence"><strong>志工關注紀錄 · '+safe(d.observation.date)+'</strong><p>'+safe(d.observation.note||'照護人員標記關注')+'</p></div>':''}
 <p>${safe(preference)}</p>
 ${bondPlanHistory(d)}
 ${bondSummary(d)}
 <details><summary>近期陪伴筆記（${rows.length}）</summary>${rows.map(r=>'<p>'+safe(r.date)+' · '+safe(r.activity)+'　'+safe(r.note)+'</p>').join('')||'完成陪伴後，記下牠的反應，才能比較前後變化。'}</details></details>`;
}
function bondTools(d,draft=false){
 const hold=CareValidation.companionHold(d);if(hold)return '<p class="notice">'+safe(hold)+'。先確認安全狀態。</p>';
 if(!draft&&!guestMode)return bondInsight(d);
 return `<div style="margin:12px 0;overflow-wrap:anywhere" data-bond-id="${safe(d.id)}">
 ${guestMode?'':draft?`<details><summary>加入照片輔助觀察（實驗性功能）</summary><p>照片僅輔助描述畫面可見姿勢，無法判定情緒或行為變化。限 6 MB，請避開人臉與個資；按下 AI 分析才將照片送交 Gemini，系統不保存原檔。短片分析待資料與場域驗證後再開放。</p><input style="max-width:100%" type="file" accept="image/jpeg,image/png,image/webp" data-bond-media><button type="button" class="btn" data-bond-clear>移除檔案</button></details>`:''}
 <button type="button" class="btn primary" data-bond-run>${guestMode?'預覽陪伴提示（本機規則）':draft?'AI 整理觀察與交班建議':'AI 分析行為變化與陪伴方式'}</button>
 <p class="subtext">${guestMode?'示範模式不會呼叫 Gemini。':'點擊後會將犬隻偏好、敏感點、最近最多 6 筆陪伴筆記'+(draft?'與本次備註':'')+'送給 Gemini，請先移除個資。'}</p>
 <div role="status" data-bond-result></div></div>`;
}
document.addEventListener('click',e=>{
 const pager=e.target.closest('[data-attention-page]');
 if(pager){
  const scope=pager.closest('[data-attention-pager]')?.dataset.attentionPager,delta=Number(pager.dataset.attentionPage);
  if(!['home','schedule'].includes(scope)||![-1,1].includes(delta)||pager.disabled)return;
  syncAttentionPages();attentionPageState[scope]=Math.max(0,attentionPageState[scope]+delta);
  if(scope==='home')bondSelection='';
  render();
  const controls=document.querySelector('[data-attention-pager="'+scope+'"]');
  const target=controls?.querySelector('[data-attention-page="'+delta+'"]:not(:disabled)')||controls?.querySelector('[data-attention-page]:not(:disabled)');
  target?.focus({preventScroll:true});
  return;
 }
 const quick=e.target.closest('[data-bond-open]');if(quick){const detail=quick.closest('.bond').querySelector('.bond-selected');detail.open=true;detail.scrollIntoView({behavior:reduceMotion.matches?'instant':'smooth',block:'nearest'});detail.querySelector('summary')?.focus();return;}
 const item=e.target.closest('[data-bond-select]');
 if(!item)return;
 const d=bondWelfare().rows.find(x=>String(x.id)===item.dataset.bondSelect);
 if(!d)return;
 const changed=item.getAttribute('aria-pressed')!=='true';
 bondSelection=String(d.id);
 const panel=item.closest('.bond');
 panel.querySelectorAll('[data-bond-select]').forEach(b=>b.setAttribute('aria-pressed',String(b===item)));
 if(changed){panel.querySelector('[data-bond-body]').innerHTML=bondBody(d);panel.querySelector('[data-bond-selected-name]').textContent=d.name;}
 const detail=panel.querySelector('.bond-selected');
 if(detail){detail.open=true;detail.scrollIntoView({behavior:reduceMotion.matches?'instant':'smooth',block:'nearest'});}
});
document.addEventListener('click',async e=>{
 if(e.target.closest('[data-bond-clear]')){e.target.closest('details').querySelector('[data-bond-media]').value='';return;}
 const button=e.target.closest('[data-bond-run]');
 if(!button)return;
 const box=button.closest('[data-bond-id]'),out=box.querySelector('[data-bond-result]');
 const d=db.dogs.find(x=>String(x.id)===box.dataset.bondId),form=button.form;
 const note=reportNote(form);
 const file=box.querySelector('[data-bond-media]')?.files[0];
 if(!form&&!guestMode){await bondAnalyze(d,true);return;}
 if(form&&!note&&!file){out.textContent='先寫下這次互動和狗狗的反應。';return;}
 const history=bondHistory(d,form?modal.id:undefined);
 if(guestMode){
  const entries=bondHistory(d,form?modal.id:undefined,6),change=bondShift(bondSeries(d));
  const activity=window.EbondMonthPlanner.cautiousDog({...d,attentionRequested:!!d.observation})?'陪伴互動':(d.favoriteActivities||[]).find(k=>window.EbondCarePriority.isCompanionship(k))||'陪伴互動';
  out.innerHTML='<small>訪客示範 · 本機規則（未呼叫 Gemini）</small><div class="bond-evidence"><strong>下次陪伴計畫</strong><p>'+safe(tagName('activity',activity))+' · '+safe(d.calming||d.habit||'先保持距離，讓牠自主選擇是否靠近。')+'</p><p>觀察是否主動靠近或退開；不要強迫互動。</p></div>'+
   (change?'<p><strong>待複查：</strong>'+safe(change)+'</p>':'<p>未偵測到符合本機規則的反應變化，不代表心理狀態正常。</p>')+
   '<details><summary>示範參考紀錄（'+entries.length+' 筆）</summary>'+ (entries.map(h=>'<p>'+safe(h.date)+' · '+safe(h.activity)+'　'+safe(h.note)+'</p>').join('')||'<p>暫無筆記，僅依犬隻資料提供建議。</p>')+'</details>'+(!form?bondPlanOffer(d,'local'):'');
  return;
 }
 if(!file&&!history.length&&!note&&!d.calming&&!d.habit&&!d.sensitivity&&!d.favoriteActivities?.length){out.textContent='先補充狗狗的偏好或陪伴筆記。';return;}
 button.disabled=true;
 out.innerHTML=inlineLoading('正在比對陪伴筆記…');
 try{
  const media=await bondMedia(file);
  const result=await api('/api/companion','POST',{media,history,note:note.slice(0,1000),profile:[d.habit,d.calming,d.sensitivity,(d.favoriteActivities||[]).map(k=>tagName('activity',k)).join('、')].map(v=>String(v||'').slice(0,240))});
  if(form&&(note!==reportNote(form)||file!==box.querySelector('[data-bond-media]')?.files[0])){out.textContent='備註已更動，請重新分析。';return;}
  out.innerHTML=['觀察依據','近期變化','陪伴建議','交班提醒'].map((title,i)=>'<p><strong>'+title+'</strong>　'+safe(result.parts[i])+'</p>').join('')+'<small>Gemini 建議，請對照現場觀察確認。</small>';
  if(form){
   const apply=document.createElement('button');
   apply.type='button';apply.className='btn';apply.textContent='加入交班草稿';
   apply.onclick=()=>{
    const field=form.elements.handoffNote;
    const value=[field.value,result.parts[3]].filter(Boolean).join('\n');
    if(value.length>240){notify('合併後超過 240 字，請自行摘錄');return;}
    field.value=value;apply.disabled=true;const detail=field.closest('details');if(detail)detail.open=true;field.focus();
   };
   out.append(apply);
  }
 }catch(err){out.textContent=err.message||'分析暫時無法使用';}
 finally{button.disabled=false;}
});

function homeHeading(){
 const date=new Date(today+'T12:00:00'),day=date.getDay(),clock=homeClockValue();
 return `<div class="heading home-heading"><div class="home-greeting"><h1>今日陪伴</h1><p>嗨，${safe(db.user.name)}！從每隻狗狗的需求開始今天的陪伴。</p></div><section class="glass date-weather-card" aria-label="今日日期、時間與天氣"><div class="date-weather-main"><div class="home-date-block"><time class="home-date" datetime="${today}">${date.getMonth()+1}<span>月</span>${date.getDate()}<span>日</span></time><span class="home-weekday">星期${['日','一','二','三','四','五','六'][day]}</span></div><div class="home-clock-block"><time class="home-clock" data-home-clock datetime="${clock}">${clock}</time><span class="home-clock-label">現在時間</span></div></div><div class="home-weather" aria-label="桃園龜山區天氣">${homeWeatherMarkup(homeWeatherCache,guestMode)}</div></section></div>`;
}
function home(){
 const valid=t=>window.EbondCarePriority.isCompanionship(t.activity)&&!['已取消','取消','延期','已延期'].includes(t.status);
 const todayTasks=planned().filter(valid),scoped=todayTasks.filter(t=>scope==='全所任務'||(myStaffId()!==null&&t.staffId===myStaffId()));
 const c={total:scoped.length,done:scoped.filter(t=>t.status==='已完成').length,progress:scoped.filter(t=>t.status==='進行中').length};
 const a=scoped.filter(t=>filter==='全部'||(filter==='已完成'?t.status==='已完成':t.status!=='已完成'));
 const dogs=new Set(todayTasks.map(t=>t.dogId)).size,week=weekDays(),bars=week.map(date=>({date,count:db.tasks.filter(t=>t.date===date&&valid(t)).length})),max=Math.max(1,...bars.map(b=>b.count));
 const tasks=`<div class="glass" id="home-task-list"><div class="panel-heading"><div><h2>${scope==='全所任務'?'今日陪伴任務':'我的陪伴任務'}</h2>${guestMode&&scope==='我的任務'&&myStaffId()===null?'<p>請切換全所任務查看示範紀錄。</p>':''}</div><div class="tabs" data-slide-tabs="home-scope" role="group" aria-label="陪伴任務範圍">${['我的任務','全所任務'].map(x=>`<button class="tab ${scope===x?'active':''}" type="button" aria-pressed="${scope===x}" data-action="scope" data-value="${x}">${x}</button>`).join('')}</div></div><div class="thin-divider"></div><div class="filter-bar" data-slide-tabs="home-filter" role="group" aria-label="任務狀態篩選">${['全部','待完成','已完成'].map(x=>`<button class="tab ${filter===x?'active':''}" type="button" aria-pressed="${filter===x}" data-action="filter" data-value="${x}">${x} ${x==='全部'?c.total:x==='已完成'?c.done:c.total-c.done}</button>`).join('')}</div><div class="eb-home-task-scroll">${taskTable(a.slice(0,3),true)}</div><div class="panel-footer" style="flex-wrap:wrap;gap:8px"><button type="button" class="link-btn eb-handoff-home-link" data-action="goto" data-value="照護紀錄" data-open-handoff>查看交班事項</button><button class="link-btn" data-action="goto" data-value="照護紀錄">查看全部任務 →</button></div></div>`;
 return `${homeHeading()}<div class="grid-summary">${metric(scope==='全所任務'?'今日陪伴任務':'我的陪伴任務',c.total,'項陪伴活動',Array.from({length:c.total},(_,i)=>i<c.done?'done':i<c.done+c.progress?'progress':''),null,'全部')}${metric('待完成',c.total-c.done,`${c.progress} 項進行中 · ${Math.max(0,c.total-c.done-c.progress)} 項待開始`,Array.from({length:c.total-c.done},(_,i)=>i<c.progress?'progress':''),null,'待完成')}${metric('已完成',c.done,c.total?`完成率 ${Math.round(c.done/c.total*100)}%`:'今日尚無任務',[],c.total?c.done/c.total*100:null,'已完成')}${metric('今日陪伴安排',dogs,'隻狗狗已有活動安排')}</div>${bondPanel(tasks)}<div class="glass weekly-card"><div class="panel-heading"><h2>本週陪伴活動安排</h2><button class="link-btn" data-action="goto" data-value="一週照護排程">查看完整排程 →</button></div><div class="week-bars">${bars.map(({date,count})=>{const x=new Date(date+'T12:00:00');return `<div class="week-day ${date===today?'today':''}"><div class="day-label">${['日','一','二','三','四','五','六'][x.getDay()]} ${x.getDate()}</div>${date===today?'<div class="today-tag">今天</div>':''}<div class="bar-space"><span class="bar" style="height:${count?Math.max(5,count/max*80):0}px"></span></div><strong>${count} 項活動</strong></div>`;}).join('')}</div></div>`;
}
function metric(name,num,description,segments=[],pct=null,target=null){return `<${target?'button type="button" data-action="summary-filter" data-value="'+target+'" aria-label="查看'+name+'的照護任務" style="width:100%;text-align:left;cursor:pointer;font:inherit;color:inherit;"':'div'} class="glass metric"><div class="metric-title">${name}</div><div class="metric-line"><span class="metric-num">${num}</span><span class="metric-small">${description}</span></div>${pct!==null?`<div class="progress"><span style="width:${pct}%"></span></div>`:segments.length?`<div class="segments">${segments.map(s=>`<span class="${s}"></span>`).join('')}</div>`:''}</${target?'button':'div'}>`}
function legacyManager(){
 const review=new Map(careReview().map(d=>[d.id,d])),unknown=d=>!d.size||d.size==='未設定';
 const sizes=['全部',...tagKeys('sizes',db.dogs.map(d=>d.size)).filter(x=>x!=='未設定'),'未設定'];
 const matches=(d,size)=>size==='全部'||(size==='未設定'?unknown(d):d.size===size);
 const actualDates=new Map();for(const row of window.EbondCareStats.completedActivities(db.tasks,db.records,today)){if(row.verified&&window.EbondCarePriority.isCompanionship(row.activity)&&(!actualDates.has(row.dogId)||actualDates.get(row.dogId)<row.date))actualDates.set(row.dogId,row.date);}
 const items=db.dogs.filter(x=>matches(x,dogSizeFilter)&&[x.name,x.habit,x.sensitivity,x.calming,...(x.favoriteActivities||[]).map(k=>tagName('activity',k))].join(' ').toLowerCase().includes(search.toLowerCase()));
 return `<section class="dog-management-page">${title('狗狗資料管理','')}${managementTabs()}<div class="glass panel dog-management-panel"><div class="toolbar dog-management-toolbar"><div class="tabs dog-size-tabs" data-slide-tabs="dog-size">${sizes.map(size=>tabButton(`${safe(size==='未設定'?'體型待補':tagName('sizes',size))} (${db.dogs.filter(d=>matches(d,size)).length})`,'dog-size-filter',size,dogSizeFilter===size)).join('')}</div>${(cloudAdmin||guestMode)?`<div class="eb-dog-add-actions"><button type="button" class="btn" data-dog-import>批次匯入</button>${button('＋ 新增狗狗','add-entity','btn yellow')}</div>`:''}</div><div class="toolbar"><input class="search" style="max-width:350px" id="search" aria-label="搜尋狗狗" placeholder="搜尋狗狗姓名、習慣或活動標籤" value="${safe(search)}"></div><div class="list-cards">${items.map(d=>{
 const r=review.get(d.id)||{},actual=actualDates.get(d.id),c=CareValidation.companionConstraint(d),hold=CareValidation.companionHold(d);
 return `<div class="glass entity-card eb-dog-profile">${iconDog(d)}<div class="eb-dog-profile-info"><div class="eb-dog-profile-title"><h3>${safe(d.name)}</h3><span class="eb-dog-safety ${hold?'held':''}">${safe(CareValidation.careConstraints[c])}</span></div><p>${safe(d.age)} 歲 · ${safe(unknown(d)?'體型待補':tagName('sizes',d.size))} · 每 ${safe(d.daysInterval)} 天陪伴</p><p class="eb-dog-last"><strong>最近實際陪伴</strong> ${safe(actual||'尚無確認紀錄')}${r.lastCare&&r.lastCare!==actual?'<small> · 手動登記 '+safe(r.lastCare)+'</small>':''}</p>${d.habit?`<p>${safe(d.habit)}</p>`:''}${(d.favoriteActivities||[]).map(k=>tagPill('activity',k)).join('')}${d.sensitivity||d.calming?`<details class="eb-dog-profile-detail"><summary>陪伴注意事項</summary>${d.sensitivity?`<p>敏感點：${safe(d.sensitivity)}</p>`:''}${d.calming?`<p>偏好方式：${safe(d.calming)}</p>`:''}</details>`:''}<div class="entity-actions"><button type="button" class="small-btn eb-dog-insight" data-stats-insight="${safe(d.id)}">陪伴洞察</button>${(cloudAdmin||guestMode)?`<button class="small-btn" data-action="edit-entity" data-kind="dogs" data-id="${safe(d.id)}">編輯資料</button><button class="link-btn danger" data-action="delete-entity" data-kind="dogs" data-id="${safe(d.id)}">刪除</button>`:''}</div></div></div>`;
 }).join('')||'<div class="empty">沒有符合條件的狗狗。</div>'}</div></div></section>`;
}
function legacyScheduling(){const prio=priorities(),week=weekDays();const tasks=db.tasks.filter(t=>week.includes(t.date)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));return `${title('一週照護排程','透過 AI 建議照護活動，並依實際狀況手動調整。',(cloudAdmin?button('✦ Gemini AI 自動排程','ai','btn primary',aiBusy?'disabled':''):''))}<div class="notice">AI 產生的是排程建議，需由照護人員確認後才會加入。安排時應考慮狗狗需求、照護人員能力與休息時間。</div><div class="grid-summary" style="grid-template-columns:repeat(3,1fr)">${metric('本週活動',tasks.length,'項已安排照護')}${metric('需要優先關注',prio.length,'隻尚需關注')}${metric('照護人員',db.staff.length,'位可排班')}</div><div class="glass panel"><div class="toolbar"><h2>每週活動總表</h2>${button('＋ 手動新增活動','new-task','btn yellow')}</div><div class="toolbar"><label class="field" style="margin:0;max-width:240px">查看指定日期<input type="date" id="schedule-date" value="${safe(scheduleDate)}"></label><button class="btn" data-action="all-schedule">顯示整週</button></div><div style="overflow-x:auto">${taskTable(tasks.filter(t=>scheduleDate==='all'||t.date===scheduleDate))}</div></div><div class="glass panel" style="margin-top:20px"><h2>需要優先關注的狗狗</h2><div class="list-cards">${prio.length?prio.map(d=>`<div class="entity-card"><div>${iconDog(d)}</div><div><strong>${safe(d.name)}</strong><p class="tiny muted">每 ${d.daysInterval} 天需要活動一次，距上次已 ${d.days} 天</p><button class="link-btn" data-action="new-task" data-id="${safe(d.id)}">安排活動 →</button></div></div>`).join(''):'<div class="empty">目前沒有需要優先提醒的狗狗</div>'}</div></div>${aiDraft?`<div class="glass panel" style="margin-top:20px"><h2>${aiDraft.source==='local'?'本地規則式建議排程':'Gemini 建議排程'}（尚未套用）</h2><p class="description">${safe(aiDraft.reason||'')}</p><div style="overflow-x:auto">${taskTable(aiDraft.tasks.map((t,i)=>({...t,id:'ai-'+i,status:'待開始'})))}</div><div style="margin-top:15px;display:flex;gap:10px">${button('確認加入排程','apply-ai','btn primary')}${button('捨棄建議','discard-ai','btn')}</div></div>`:''}`}
function careReporter(){return guestMode?'示範照護員':String(signedInAccount?.name||db.user?.name||'').trim().slice(0,80);}
function demoCareContinuation(){
 if(!publicWorkbench||!guestMode)return '';
 const task=db.tasks.find(t=>t.id==='demo-wang-care');
 if(!task)return '';
 const complete=task.status==='已完成';
 return '<section class="glass panel" aria-labelledby="demo-wang-heading"><h2 id="demo-wang-heading">接續旺旺的示範照護</h2>'+
  '<p>'+safe(task.date)+' · '+safe(task.time)+' · '+safe(tagName('activity',task.activity))+' '+safe(task.minutes)+' 分鐘 · '+safe(staff(task.staffId).name)+' 接手</p>'+
  '<p><strong>'+ (complete?'已完成・回報已加入歷史紀錄':'已補排・'+(task.status==='待開始'?'待照護':safe(task.status))) +'</strong></p>'+
  '<p class="description">本次陪伴重點：由熟悉的志工安靜陪伴，保留距離，讓旺旺自己決定是否靠近。</p>'+
  '<button class="btn primary" type="button" data-action="task" data-id="demo-wang-care">'+(complete?'查看旺旺的照護回報':'填寫旺旺的照護回報')+'</button></section>';
}
let careView={tab:'today',mine:false,kind:'notes',date:'',dogId:'',limit:20};
function careTaskNote(t){
 const note=recordingDisplay(t.note,t).trim();
 if(!note)return '<span class="cr-note-empty">—</span>';
 const match=note.match(/^(規則式建議|Gemini 建議|人工調整)：/);
 if(!match||t.status==='已完成')return safe(note);
 const reason=note.slice(match[0].length).trim();
 // Remove only known boilerplate from the preview, never an unfamiliar instruction.
 const preview=reason.replace(/^依個別陪伴間隔、活動偏好、已確認出勤及人員工作量安排。\s*/,'')
 .replace(/尚無同犬完成紀錄；需先觀察，不代表從未見面。/,'先觀察 · 尚無同犬完成紀錄')
 .replace(/已核對該日(?:上午|下午)出勤及班別容量。/g,'')
 .replace(/採用一般30分鐘活動。/g,'').trim();
 return '<div class="cr-plan-note">'+(preview?'<div class="cr-plan-preview">'+safe(preview)+'</div>':'')+
 '<details class="cr-plan-detail"><summary>'+safe(match[1])+' · 查看安排依據</summary><div class="cr-full-note">'+safe(note)+'</div></details></div>';
}
function records(){
 const v=careView, me=myStaffId();
 const tasks=planned().filter(t=>!v.mine||me&&t.staffId===me).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
 const {flagged,pending}=window.EbondHandoff.summarize(db.tasks,db.records,today,shift(today,1));
 const late=pending.filter(t=>t.date<today);
 const choice=(key,value,label,active,disabled=false)=>`<button type="button" data-care-key="${key}" data-care-value="${value}" aria-pressed="${active}" ${disabled?'disabled title="請先連結志工資料"':''}>${label}</button>`;
 const empty=msg=>`<p class="cr-empty">${msg}</p>`;
 const row=(t,mode)=>`<article class="cr-row cr-task-row" data-care-mode="${safe(mode)}">
 <div class="dog-info">${iconDog(dog(t.dogId))}<div><strong>${safe(dog(t.dogId).name)}</strong><div class="subtext">${safe(tagName('activity',t.activity))} · ${Number(t.minutes)||30} 分鐘</div></div></div>
 <div class="cr-owner">${mode==='today'?'':safe(t.date)+' · '}${safe(staff(t.staffId).name)}<div class="subtext">${safe(t.time||(t.shift?slotLabel(t.shift):''))}</div></div>
 <div class="cr-note">${mode==='handoff'?safe(recordingDisplay(t.handoffNote,t))+'<div class="subtext">'+safe(recordingDisplay(t.handoffBy,t))+'</div>':careTaskNote(t)}</div>
 <span class="badge-status cr-task-status ${safe(t.status)}">${safe(t.status)}</span>
 <div class="cr-actions"><button class="small-btn" data-action="task" data-id="${safe(t.id)}">${mode==='handoff'?'處理交班':t.status==='已完成'?'查看紀錄':'填寫紀錄'}</button>
 ${mode!=='handoff'&&!['已完成','已取消'].includes(t.status)?'<button class="link-btn" data-action="delay" data-id="'+safe(t.id)+'">延期</button>':''}</div></article>`;
 let body='';
 if(v.tab==='today'){
 body=`<div class="cr-bar"><strong>${safe(today)}　共 ${tasks.length} 項</strong><div class="cr-switch" data-slide-tabs="care-scope">${choice('mine','all','全部任務',!v.mine)}${choice('mine','mine','我的任務',v.mine,!me)}</div></div>
 ${!me?'<p class="subtext">連結志工資料後，就能只看自己的任務。</p>':''}
 ${tasks.map(t=>row(t,'today')).join('')||empty('今天沒有安排照護任務。')}`;
 }else if(v.tab==='handoff'){
 body='<div class="cr-bar"><strong>待處理留言</strong></div>'+ (flagged.map(t=>row(t,'handoff')).join('')||empty('目前沒有待處理的交班留言。'))+
 (late.length?'<details><summary>其他逾期未完成活動（'+late.length+'）</summary>'+late.map(t=>row(t,'late')).join('')+'</details>':'');
 }else{
 const changes=r=>/^(狀態變更|調整排程|拖曳調整)[：:]/.test(r.note||'');
 const day=r=>r.actualCareDate||r.taskDate||r.date;
 const history=db.records.slice().reverse().filter(r=>changes(r)===(v.kind==='changes')&&(!v.date||day(r)===v.date)&&(!v.dogId||String(r.dogId)===v.dogId));
 body=`<div class="cr-bar"><div class="cr-switch" data-slide-tabs="care-type">${choice('kind','notes','照護回報',v.kind==='notes')}${choice('kind','changes','異動紀錄',v.kind==='changes')}</div>
 <select aria-label="篩選狗狗" data-care-filter="dogId"><option value="">全部狗狗</option>${[...new Set(db.records.map(r=>r.dogId).filter(Boolean))].map(id=>'<option value="'+safe(id)+'" '+(String(id)===v.dogId?'selected':'')+'>'+safe(dog(id).name)+'</option>').join('')}</select>
 <label>照護日期 <input type="date" data-care-filter="date" value="${safe(v.date)}"></label><button class="link-btn" data-care-key="reset">清除篩選</button></div>
 <p class="subtext">共 ${history.length} 筆 · 依回報順序由新到舊</p>
 ${history.slice(0,v.limit).map(r=>`<article class="cr-row"><div><strong>${safe(dog(r.dogId).name)}</strong><div class="subtext">${safe(tagName('activity',r.activity))}</div></div><div>${safe(day(r))}<div class="subtext">回報 ${safe(r.date)}</div></div><div class="cr-note">${safe(recordingDisplay(r.note,r))}${r.handoffChanged?'<div>交班：'+safe(recordingDisplay(r.handoffNote||'已處理',r))+'</div>':''}</div><span>${safe(r.status)}</span><span class="subtext">${safe(recordingDisplay(r.author||'未記錄回報人',r))}</span></article>`).join('')||empty('沒有符合條件的紀錄。')}
 ${history.length>v.limit?'<button class="small-btn" data-care-key="more">載入更多</button>':''}`;
 }
 return `${title('照護紀錄','查看今天的任務、接手交班事項，或查詢過去的照護回報。')}${demoCareContinuation()}
 <style>
 .cr-panel{min-width:0;background:rgba(255,255,255,.83)}
 .cr-tabs,.cr-switch,.cr-bar,.cr-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
 .cr-tabs{border-bottom:1px solid #eddfdb;gap:24px}
 .cr-tabs button,.cr-switch button{background:none;border:0;color:#76615c;font:inherit;font-weight:600;padding:12px 0;cursor:pointer}
 .cr-tabs button[aria-pressed=true]{box-shadow:inset 0 -3px #da8791;color:#a74355}
 .cr-bar{margin:20px 0;justify-content:space-between}
 .cr-switch{background:#f6f1ef;border-radius:14px;padding:4px;gap:2px}
 .cr-switch button{padding:7px 13px;border-radius:11px;font-size:14px}
 .cr-switch button[aria-pressed=true]{background:white;color:#99394e;box-shadow:0 2px 5px #76443412}
 .cr-switch button:disabled{opacity:.55;cursor:default}
 .cr-bar select,.cr-bar input{width:auto;max-width:100%;padding:8px;border:1px solid #eadeda;border-radius:10px;background:white;color:inherit}
 .cr-row{display:grid;grid-template-columns:1.3fr 1fr 2fr auto minmax(100px,auto);align-items:center;gap:16px;padding:18px 0;border-top:1px solid #efe7e4;overflow-wrap:anywhere}
 .cr-note{white-space:pre-wrap}.cr-actions .small-btn{background:#fce9ee;color:#963e51;border:0}
 .cr-empty{text-align:center;padding:34px 0;color:#806e68}.cr-panel summary{cursor:pointer;padding:16px 0;font-weight:600}
 .cr-panel .cr-task-row{grid-template-columns:minmax(150px,1.1fr) minmax(100px,.72fr) minmax(0,1.65fr) auto minmax(0,auto);gap:16px;padding:15px 0;border-color:var(--line)}
 .cr-task-row .dog-info{min-width:0}.cr-task-row .dog-info strong{font-size:16px;color:#563e38}.cr-owner{font-size:14px;line-height:1.5}
 .cr-task-row .cr-note{font-size:13px;line-height:1.5;color:#634d45}
 .cr-note-empty{color:#927e71}
 .cr-plan-note{display:grid;gap:3px;min-width:0;white-space:normal}
 .cr-plan-preview{white-space:pre-wrap;font-size:13px;font-weight:500}
 .cr-panel .cr-plan-detail>summary{padding:5px 0;color:#805e55;font-size:12px;line-height:1.45;font-weight:600;cursor:pointer;min-height:30px}
 .cr-full-note{padding:9px 11px;background:var(--eb-glass-inset);border:var(--eb-glass-edge);border-radius:10px;white-space:pre-wrap;font-size:13px;font-weight:400;overflow-wrap:anywhere}
 .cr-panel .cr-task-status{display:inline-flex;align-items:center;gap:6px;padding:4px 0;background:transparent;border:0;box-shadow:none;border-radius:0;white-space:nowrap;color:#796142;font-size:12px}
 .cr-panel .cr-task-status::before{content:"";width:6px;height:6px;flex:none;border-radius:50%;background:currentColor}
 .cr-panel .cr-task-status.已完成{color:#4d6b50}.cr-panel .cr-task-status.進行中{color:#96596b}.cr-panel .cr-task-status.已取消,.cr-panel .cr-task-status.已延期{color:#985347}
 .cr-panel .cr-task-row .cr-actions{gap:9px;flex-wrap:nowrap;justify-content:flex-end}
 .cr-panel .cr-task-row .cr-actions .small-btn{background:var(--eb-glass-inset);color:#784653;border:1px solid #c9a2aa;box-shadow:var(--eb-glass-small-shadow);min-height:44px;padding:9px 14px;border-radius:12px;font-size:14px;font-weight:650;white-space:nowrap}
 .cr-panel .cr-task-row .cr-actions .small-btn:hover{background:var(--eb-glass-overlay)}
 .cr-panel .cr-task-row .cr-actions .link-btn{min-height:44px;padding:6px 3px;color:#785e55;white-space:nowrap}
 @media(min-width:1101px){
   /* Reserve the same status/action tracks even when a completed task has no postpone action. */
   .cr-panel .cr-task-row{grid-template-columns:minmax(150px,1.1fr) minmax(100px,.72fr) minmax(0,1.65fr) 78px 157px}
   .cr-panel .cr-task-row .cr-task-status{justify-self:start}
   .cr-panel .cr-task-row .cr-actions{display:grid;grid-template-columns:108px 40px;gap:9px;justify-content:start}
   .cr-panel .cr-task-row .cr-actions .small-btn{width:100%;min-width:0;box-sizing:border-box;text-align:center}
   .cr-panel .cr-task-row .cr-actions .link-btn{text-align:center}
   .cr-panel .cr-task-row .dog-info .subtext{font-size:12px}
 }
 @media(max-width:1100px){.cr-panel .cr-task-row{grid-template-columns:minmax(0,1fr) 130px;gap:9px 12px}.cr-panel .cr-task-row .cr-actions{display:grid;grid-template-columns:88px 33px;gap:9px;justify-content:start}.cr-panel .cr-task-row .cr-actions .small-btn{width:100%;min-width:0;box-sizing:border-box;text-align:center}.cr-task-row .dog-info{grid-column:1}.cr-task-row .cr-owner{grid-column:2;text-align:right}.cr-task-row .cr-task-status{grid-column:1;grid-row:2}.cr-task-row .cr-actions{grid-column:2;grid-row:2}.cr-task-row .cr-note{grid-column:1/-1;grid-row:3}.cr-task-row .cr-plan-note{gap:1px}.cr-panel .cr-plan-detail>summary{min-height:40px;padding:9px 0}}
 @media(max-width:480px){.cr-panel .cr-task-row{grid-template-columns:minmax(0,1fr) 116px;padding:13px 0;gap:6px}.cr-panel .cr-task-row .cr-actions{grid-template-columns:76px 31px;gap:9px}.cr-panel .cr-task-row .cr-actions .small-btn{padding:7px 10px;font-size:13px}.cr-panel .cr-task-row .cr-actions .link-btn{font-size:12px}.cr-task-row .cr-owner{font-size:12px}.cr-task-row .dog-info strong{font-size:15px}}

 @media(max-width:1100px){.cr-row{grid-template-columns:1fr auto;gap:10px}.cr-note:not(:empty){grid-column:1/-1}.cr-note:empty{display:none}.cr-row .badge-status{justify-self:start}.cr-tabs{gap:12px;font-size:14px}.cr-actions{justify-content:end}}
 </style>
 <section class="glass panel cr-panel"><div class="cr-tabs">${choice('tab','today','今日照護',v.tab==='today')}${choice('tab','handoff','交班事項'+(flagged.length?' ('+flagged.length+')':''),v.tab==='handoff')}${choice('tab','history','歷史紀錄',v.tab==='history')}</div>${body}</section>`;
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-clear-handoff]')){const field=document.querySelector('textarea[name="handoffNote"]');if(field){field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));field.focus();}return;}
 const btn=e.target.closest('[data-care-key]');
 if(!btn)return;
 const k=btn.dataset.careKey,val=btn.dataset.careValue;
 if(k==='more')careView.limit+=20;
 else{
 careView.limit=20;
 if(k==='reset')careView.date=careView.dogId='';
 else if(k==='mine')careView.mine=val==='mine';
 else if(k==='tab'||k==='kind')careView[k]=val;
 }
 render();
});
document.addEventListener('change',e=>{
 const k=e.target.dataset.careFilter;
 if(k==='date'||k==='dogId'){careView[k]=e.target.value;careView.limit=20;render();}
});

function legacyStatistics(){const total=db.tasks.length,done=db.tasks.filter(t=>t.status==='已完成').length,rate=total?Math.round(done/total*100):0;const assigned=db.dogs.filter(d=>db.tasks.some(t=>t.dogId===d.id&&t.date>=shift(today,-d.daysInterval+1)&&t.date<=today)).length,ratio=db.dogs.length?Math.round(assigned/db.dogs.length*100):0;const missing=db.dogs.map(d=>({...d,...dueInfo(d)})).filter(d=>d.priority);const arr=db.history||[55,62,70,68,78,81,73],points=arr.map((y,i)=>`${25+i*58},${150-y*1.3}`).join(' ');return `${title('統計資料','')}<div class="page-grid"><div class="glass panel"><h2>目前所有照護活動完成率</h2><div class="chart-row"><span>整體完成率</span><div class="progress"><span style="width:${rate}%"></span></div><strong>${rate}%</strong></div><p class="description">${done} / ${total} 項活動已完成</p></div><div class="glass panel"><h2>個別計畫達成比例</h2><div class="chart-row"><span>符合個別頻率</span><div class="progress"><span style="width:${ratio}%"></span></div><strong>${ratio}%</strong></div><p class="description">${assigned} / ${db.dogs.length} 隻狗狗在近期期限內有實際活動紀錄或完成安排（示範性統計）</p></div><div class="glass panel"><h2>照護缺口統計</h2><table class="schedule-table" style="width:100%"><thead><tr><th>狗狗</th><th>應活動頻率</th><th>未活動天數</th><th>提醒</th></tr></thead><tbody>${missing.map(d=>`<tr><td>${safe(d.name)}</td><td>每 ${d.daysInterval} 天</td><td>${d.days==null?'未記錄':d.days+' 天'}</td><td>${d.overdue?'逾期 '+d.overdue+' 天':'待安排'}</td></tr>`).join('')||'<tr><td colspan="4">目前無缺口提醒</td></tr>'}</tbody></table></div><div class="glass panel"><h2>近幾週照護活動完成率</h2><p class="description">${db.demo?'示範歷史資料（非真實統計）':'歷史週完成率（可由實際紀錄更新）'}</p><svg class="line-chart" viewBox="0 0 410 175" role="img" aria-label="近七週完成率折線圖"><path d="M25 30H386 M25 80H386 M25 130H386" stroke="#eaded9" stroke-dasharray="4 4" fill="none"/><polyline points="${points}" stroke="#ee6d4a" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${arr.map((y,i)=>`<circle cx="${25+i*58}" cy="${150-y*1.3}" r="4.5" fill="#ee6d4a"/><text x="${25+i*58}" y="169" text-anchor="middle" font-size="10" fill="#7a6e6b">第${i+1}週</text>`).join('')}</svg></div></div>`}
function legacyProfile(){const mine=db.tasks.filter(t=>(myStaffId()!==null&&t.staffId===myStaffId())&&t.date>=today).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));return `${title('個人資料','')}<div class="page-grid"><div class="glass panel"><h2>帳號管理</h2><form id="profile-form"><label class="field">顯示名稱<input name="name" value="${safe(db.user.name)}" required maxlength="30"></label><label class="field">角色<input name="role" value="${safe(db.user.role)}" required maxlength="30"></label><label class="field">電子郵件<input name="email" type="email" value="${safe(db.user.email)}"></label><button class="btn primary" type="submit">儲存帳號資料</button></form><p class="tiny muted" style="margin-top:15px">此版本以瀏覽器本機儲存資料，沒有真正的登入驗證。</p></div><div class="glass panel"><h2>個人任務查看</h2><p class="description">已指派給「鮪魚」的接下來活動</p>${mine.length?mine.map(t=>`<div style="display:flex;align-items:center;justify-content:space-between;padding:13px 0;border-bottom:1px solid var(--line)"><div><strong>${safe(dog(t.dogId).name)}</strong><p class="tiny muted">${safe(t.date)} · ${safe(tagName('activity',t.activity))}</p></div><button class="small-btn" data-action="task" data-id="${safe(t.id)}">查看</button></div>`).join(''):'<div class="empty">目前沒有指派任務</div>'}</div></div><div class="glass panel" style="margin-top:20px"><h2>本機資料管理</h2><p class="description" style="margin-bottom:16px">匯出目前資料以利備份，或匯入先前匯出的 JSON 檔。重設會清除本機異動並回復示範資料。</p><div class="toolbar">${button('匯出 JSON 備份','export','btn yellow')}${cloudReady?button('首次上傳目前資料到雲端','cloud-upload','btn'):''}<label class="btn">匯入 JSON<input type="file" id="import-file" accept="application/json" style="display:none"></label>${button('重設示範資料','reset','btn')}</div></div>`}

const ebChatRooms={team:'團隊聊天室'};
function ebChatIcon(k){const paths={"team":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8\"/>","announcements":"<path d=\"m3 11 18-5v12L3 14v-3Zm4 4 2 6h3l-2-5M3 11H2v3h1\"/>","dogs":"<ellipse cx=\"5\" cy=\"9\" rx=\"2\" ry=\"3\" transform=\"rotate(-25 5 9)\"/><ellipse cx=\"10\" cy=\"5\" rx=\"2\" ry=\"3\"/><ellipse cx=\"15\" cy=\"5\" rx=\"2\" ry=\"3\"/><ellipse cx=\"20\" cy=\"9\" rx=\"2\" ry=\"3\" transform=\"rotate(25 20 9)\"/><path d=\"M12 12c-3 0-7 4-7 6 0 3 4 3 7 1 3 2 7 2 7-1 0-2-4-6-7-6Z\"/>"};return '<svg class="eb-chat-room-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[k]||'')+'</svg>';}
function ebChatPeers(){return db.staff.filter(s=>s.authUid&&s.authUid!==cloud?.uid).map(s=>({uid:s.authUid,name:s.name})).filter((s,i,a)=>a.findIndex(x=>x.uid===s.uid)===i);}
function ebChatName(uid){return db.staff.find(s=>s.authUid===uid)?.name||(uid===cloud?.uid?db.user.name:'團隊成員');}
// Guest chat is local to the session; it never connects to Firestore.
let guestChatRoom='team',guestChatMobile='list',guestChatRows={};
const guestChatRooms={team:'團隊聊天室',announcements:'管理公告',lin:'小林'};
function guestChatReset(){guestChatRoom='team';guestChatMobile='list';guestChatRows={
 team:[{name:'小林',text:'旺旺今天比較願意靠近了，下午安排安靜陪伴即可。',time:'09:18'},{name:'小陳',text:'收到，我會先確認牠的反應，再開始活動。',time:'09:24'},{name:'訪客',text:'請每次活動後記下實際觀察，方便下一班交接。',time:'09:30',own:true}],
 announcements:[{name:'訪客',text:'下月出勤調查已開放，請大家確認可以服務的日期。',time:'08:00',own:true}],lin:[{name:'小林',text:'我可以協助安排較容易緊張的狗狗。',time:'10:18'}]};}
function guestChatPage(){
 const rows=guestChatRows[guestChatRoom]||[];
 const room=(key,name)=>`<button type="button" class="eb-chat-room-entry ${key===guestChatRoom?'active':''}" data-guest-chat-room="${key}" aria-pressed="${key===guestChatRoom}"><span class="eb-chat-room-avatar">${safe(name.slice(0,1))}</span><span class="eb-chat-room-info"><strong>${safe(name)}</strong><span class="eb-chat-room-preview">${safe((guestChatRows[key]||[]).at(-1)?.text||'尚無訊息')}</span></span></button>`;
 return title('團隊通訊','')+`<section class="glass eb-chat" id="eb-chat" data-mobile-view="${guestChatMobile}" data-guest-chat><aside class="eb-chat-rooms"><div class="eb-chat-list-heading"><h2>聊天室</h2></div><div class="eb-chat-room-list">${room('team',guestChatRooms.team)}${room('announcements',guestChatRooms.announcements)}</div><h3>私人訊息</h3><div class="eb-chat-room-list">${room('lin',guestChatRooms.lin)}</div></aside><div class="eb-chat-main"><header><button type="button" id="eb-chat-back" data-guest-chat-back aria-label="返回聊天室清單">‹</button><span class="eb-chat-header-avatar">${safe(guestChatRooms[guestChatRoom].slice(0,1))}</span><h2 id="eb-chat-name">${safe(guestChatRooms[guestChatRoom])}</h2></header><div class="eb-chat-messages" id="eb-chat-messages" role="log" aria-live="polite">${rows.map(m=>`<article class="eb-chat-message ${m.own?'own':''}"><span class="eb-chat-avatar">${safe(m.name.slice(0,1))}</span><div class="eb-chat-message-body"><div class="eb-chat-meta">${safe(m.name)} · ${safe(m.time)}</div><div class="eb-chat-bubble">${safe(m.text)}</div></div></article>`).join('')||'<p class="eb-chat-empty">尚無訊息</p>'}</div><form class="eb-chat-compose" id="guest-chat-form"><textarea name="message" rows="1" maxlength="1500" placeholder="輸入訊息…" aria-label="訊息" required></textarea><button class="btn yellow eb-chat-send" type="submit">傳送</button></form><p id="eb-chat-status">訪客訊息僅保留於本次體驗，不會傳給正式團隊。</p></div></section>`;
}
document.addEventListener('click',e=>{if(!guestMode)return;const b=e.target.closest('[data-guest-chat-room],[data-guest-chat-back]');if(!b)return;e.preventDefault();if(b.hasAttribute('data-guest-chat-back'))guestChatMobile='list';else if(Object.hasOwn(guestChatRooms,b.dataset.guestChatRoom)){guestChatRoom=b.dataset.guestChatRoom;guestChatMobile='conversation';}render();});
document.addEventListener('submit',e=>{if(!guestMode||e.target.id!=='guest-chat-form')return;e.preventDefault();e.stopImmediatePropagation();const text=String(new FormData(e.target).get('message')||'').trim().slice(0,1500);if(!text)return;const time=new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false});(guestChatRows[guestChatRoom]||=[]).push({name:db.user.name||'訪客',text,time,own:true});render();const box=document.querySelector('#eb-chat-messages');if(box)box.scrollTop=box.scrollHeight;document.querySelector('#guest-chat-form textarea')?.focus({preventScroll:true});},true);
function createChat(host,initialRoom='team'){
const ebChat={room:'team',owner:'',stop:null,rows:[],error:'',busy:false,image:'',generation:0,reply:'',edit:'',pins:[],pinStop:null,ref:null,ready:false,search:'',loadTimer:null};
function ebChatRoomName(){return ebChatRooms[ebChat.room]||ebChatName(ebChat.room.slice(3));}
function ebChatStop(){clearTimeout(ebChat.loadTimer);ebChat.loadTimer=null;ebChat.generation++;if(ebChat.pinStop)ebChat.pinStop();ebChat.pinStop=null;ebChat.pins=[];ebChat.ref=null;ebChat.ready=false;ebChat.reply='';ebChat.edit='';ebChat.search='';if(ebChat.stop)ebChat.stop();ebChat.stop=null;ebChat.rows=[];ebChat.error='';ebChat.image='';ebChat.busy=false;}
function ebChatMotionAllowed(){return !matchMedia('(prefers-reduced-motion: reduce)').matches;}
function ebChatMobileView(root,mode){
 const previous=root.dataset.mobileView;
 root.dataset.mobileView=mode;
 const mobile=matchMedia('(max-width:760px)').matches;
 if(!mobile)return;
 if(mode==='conversation'){
  ebFitFullChatViewport();
  const messages=root.querySelector('#eb-chat-messages');messages.scrollTop=messages.scrollHeight;
 }
 if(previous&&previous!==mode&&ebChatMotionAllowed()){
  const surface=root.querySelector(mode==='conversation'?'.eb-chat-main':'.eb-chat-rooms');
  if(surface?.animate)surface.animate([{opacity:.45,transform:'translateX('+(mode==='conversation'?14:-10)+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:240,easing:'cubic-bezier(.2,.75,.25,1)'});
 }
}
function ebChatRoomEntry(room,name,avatar){
 return '<button type="button" data-chat-room="'+safe(room)+'" class="eb-chat-room-entry"><span class="eb-chat-room-avatar">'+avatar+'</span><span class="eb-chat-room-info"><strong>'+safe(name)+'</strong><span class="eb-chat-room-preview" data-chat-preview="'+safe(room)+'"></span></span><span class="eb-chat-room-end"><time data-chat-time="'+safe(room)+'"></time><span class="eb-chat-room-unread" data-chat-unread="'+safe(room)+'" hidden></span></span></button>';
}
function ebChatPaintRoomList(root=host.querySelector('#eb-chat')){if(!root||root.dataset.owner!==cloud?.uid)return;
 const info=ebSystem.previews||new Map();
 root.querySelectorAll('[data-chat-room]').forEach(b=>{
  const room=b.dataset.chatRoom,p=info.get(room),preview=b.querySelector('[data-chat-preview]'),time=b.querySelector('[data-chat-time]'),badge=b.querySelector('[data-chat-unread]');
  if(preview){const state=ebSystem.roomLoad.get(room);if(p)preview.textContent=p.summary;else if(state==='ready')preview.textContent='尚無訊息';else if(state==='error')preview.textContent='暫時無法讀取';else if(!preview.querySelector('.eb-chat-loading-dot'))preview.innerHTML=inlineLoading('載入中…');}
  if(time)time.textContent=p?.date?new Date(p.date).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false}):'';
  const count=ebSystem.roomUnread?.get(room)||0;if(badge){badge.hidden=!count;badge.textContent=count>99?'99+':String(count);}
 });
}
function ebChatPage(){
 if(guestMode)return guestChatPage();
 if(!cloudReady||!cloud)return title('團隊通訊','')+'<div class="glass panel">尚未連線，請確認登入與雲端同步狀態。</div>';
 const peers=ebChatPeers();
 return title('團隊通訊','')+'<section class="glass eb-chat" id="eb-chat" data-owner="'+safe(cloud.uid)+'"><style>#eb-chat #eb-chat-preview[hidden]{display:none!important}#eb-chat .attachment-thumb{position:relative;display:inline-block}#eb-chat .attachment-thumb img{display:block}#eb-chat #eb-chat-remove-image{position:absolute;top:-6px;right:-6px;display:grid;place-items:center;width:24px;height:24px;padding:0;border:1px solid #ebdedb;border-radius:50%;background:white;color:#67464d;box-shadow:0 1px 5px #39212233;font:19px/1 Arial;cursor:pointer}#eb-chat #eb-chat-remove-image:is(:hover,:focus-visible){color:white;background:#a9465e}#eb-chat #eb-chat-search-toggle{display:grid;place-items:center;background:transparent;border:0;color:#734959;cursor:pointer;padding:5px;width:34px;height:34px;border-radius:50%;flex:none}#eb-chat #eb-chat-search-toggle:is(:hover,[aria-expanded=true]){background:#fae9ee}#eb-chat:not(.eb-chat-searching) #eb-chat-search{display:none!important}#eb-chat.eb-chat-searching #eb-chat-search{display:block;min-width:0}#eb-chat.eb-chat-searching #eb-chat-name{display:none}#eb-chat.eb-chat-searching .eb-chat-header-actions{display:flex;flex:1;min-width:0}</style><aside class="eb-chat-rooms"><div class="eb-chat-list-heading"><h2>聊天室</h2></div><label class="eb-chat-list-search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input id="eb-chat-room-search" type="search" placeholder="搜尋聊天室" aria-label="搜尋聊天室"></label><div class="eb-chat-room-list">'+Object.entries(ebChatRooms).map(([k,v])=>ebChatRoomEntry(k,v,ebChatIcon(k))).join('')+'</div><h3>私人訊息</h3><div class="eb-chat-room-list">'+peers.map(p=>ebChatRoomEntry('dm:'+p.uid,p.name,safe(p.name.slice(0,1)))).join('')+(peers.length?'':'<p>尚無其他已綁定成員</p>')+'</div></aside><div class="eb-chat-main"><header><button type="button" id="eb-chat-back" aria-label="返回聊天室清單"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button><span class="eb-chat-header-avatar" aria-hidden="true"></span><h2 id="eb-chat-name"></h2><div class="eb-chat-header-actions"><button type="button" id="eb-chat-search-toggle" aria-expanded="false" aria-controls="eb-chat-search" aria-label="搜尋訊息"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></button><input id="eb-chat-search" type="search" placeholder="搜尋訊息" aria-label="搜尋最近訊息"><button type="button" class="btn" id="eb-chat-retry" hidden>重新連線</button></div></header><div id="eb-chat-pins" hidden></div><div class="eb-chat-messages" id="eb-chat-messages" role="log" aria-live="polite"></div><div id="eb-chat-context" hidden></div><div id="eb-chat-preview" hidden></div><form id="eb-chat-form" class="eb-chat-compose"><label class="eb-chat-attach" title="加入圖片">＋<input type="file" accept="image/jpeg,image/png,image/webp" id="eb-chat-file" aria-label="加入圖片"></label><textarea name="message" rows="1" maxlength="1500" placeholder="輸入訊息…" aria-label="訊息"></textarea><button class="btn yellow eb-chat-send" type="submit" aria-label="傳送"><span>傳送</span><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/></svg></button></form><p id="eb-chat-status" role="status"></p></div></section>';
}

const ebChatEmoji=['👍','❤️','😊','🎉','🙏','🐾'];
function ebChatCanPin(){return cloudAdmin||ebChat.room.startsWith('dm:');}
function ebChatSummary(m){return m?.removed?'訊息已收回':(m?.text|| (m?.image?'圖片':'訊息'));}
function ebChatQuote(m){const q=ebChat.rows.find(x=>x.id===m.replyTo);return m.replyTo?'<button type="button" class="eb-chat-quote" data-chat-jump="'+safe(m.replyTo)+'"><strong>'+safe(q?ebChatName(q.uid):'回覆訊息')+'</strong><span>'+safe(q?ebChatSummary(q):'原訊息不在目前載入範圍')+'</span></button>':'';}
function ebChatActions(m,own){if(m.removed)return '';const action=(k,l)=>'<button type="button" data-chat-op="'+k+'" data-mid="'+safe(m.id)+'">'+l+'</button>';return '<details class="eb-chat-actions"><summary aria-label="訊息操作">⋯</summary><div class="eb-chat-menu">'+action('reply','回覆')+(ebChatCanPin()?action('pin',ebChat.pins.some(p=>p.id===m.id)?'取消釘選':'釘選'):'')+(m.text?action('copy','複製'):'')+(own&&m.text?action('edit','編輯'):'')+(own||cloudAdmin&&!ebChat.room.startsWith('dm:')?action('remove',own?'收回訊息':'移除訊息'):'')+'<div class="eb-chat-emojis">'+ebChatEmoji.map((x,i)=>action('emoji-'+i,x)).join('')+'</div></div></details>';}
function ebChatReactions(m){const values=Object.values(m.reactions||{});return '<div class="eb-chat-reactions">'+ebChatEmoji.map((x,i)=>{const n=values.filter(v=>v===x).length;return n?'<button type="button" data-chat-op="emoji-'+i+'" data-mid="'+safe(m.id)+'" class="'+(m.reactions?.[cloud.uid]===x?'active':'')+'">'+x+' '+n+'</button>':'';}).join('')+'</div>';}
function ebChatContext(){const root=host.querySelector('#eb-chat');if(!root)return;const m=ebChat.rows.find(x=>x.id===(ebChat.edit||ebChat.reply));const el=root.querySelector('#eb-chat-context');el.hidden=!m;if(m)el.innerHTML='<div><strong>'+(ebChat.edit?'編輯訊息':'回覆 '+safe(ebChatName(m.uid)))+'</strong><span>'+safe(ebChatSummary(m))+'</span></div><button type="button" data-chat-op="cancel" aria-label="取消">×</button>';}
function ebChatJump(mid){const el=Array.from(host.querySelectorAll('[data-chat-message]')).find(x=>x.dataset.chatMessage===mid);if(el){el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.add('eb-chat-highlight');setTimeout(()=>el.classList.remove('eb-chat-highlight'),1200);}else notify('原訊息不在目前載入的 100 則訊息中');}
async function ebChatOperate(op,mid,root){
 if(op==='cancel'){if(ebChat.edit)root.querySelector('textarea').value='';ebChat.reply='';ebChat.edit='';ebChatContext();return;}
 const m=ebChat.rows.find(x=>x.id===mid);if(!m||!cloud||!ebChat.ready||ebChat.error)return;
 const readonly=ebChat.room==='announcements'&&!cloudAdmin;
 if(op==='reply'||op==='edit'){if(readonly||m.removed)return;if(op==='edit'&&m.uid!==cloud.uid)return;ebChat.edit=op==='edit'?mid:'';ebChat.reply=op==='reply'?mid:'';if(op==='edit'){root.querySelector('textarea').value=m.text||'';ebChat.image='';root.querySelector('#eb-chat-preview').hidden=true;}ebChatContext();root.querySelector('textarea').focus();return;}
 if(op==='copy'){try{await navigator.clipboard.writeText(m.text);notify('已複製訊息');}catch{notify('無法複製訊息');}return;}
 const c=cloud,ref=ebChat.ref,gen=ebChat.generation,sdk=c.sdk;if(!ref)return;
 const doc=sdk.doc(ref,mid);
 try{
  if(op==='pin'&&ebChatCanPin()){const p=sdk.doc(sdk.collection(ref.parent,'pins'),mid);if(ebChat.pins.some(x=>x.id===mid))await sdk.deleteDoc(p);else if(!m.removed)await sdk.setDoc(p,{uid:c.uid,createdAt:sdk.serverTimestamp()});}
  else if(op==='remove'&&!m.removed&&(m.uid===c.uid||cloudAdmin&&!ebChat.room.startsWith('dm:'))){if(!confirm('確定收回這則訊息？'))return;await sdk.updateDoc(doc,{removed:true,text:'',image:'',replyTo:'',editedAt:sdk.serverTimestamp()});}
  else if(op.startsWith('emoji-')&&!m.removed){const emoji=ebChatEmoji[Number(op.slice(6))];if(!emoji)return;await sdk.runTransaction(c.fs,async tx=>{const snap=await tx.get(doc);if(!snap.exists()||snap.data().removed)return;const old=snap.data().reactions||{};const field=new sdk.FieldPath('reactions',c.uid);tx.update(doc,field,old[c.uid]===emoji?sdk.deleteField():emoji);});}
 }catch{if(gen===ebChat.generation)notify('操作失敗，請確認網路及聊天室權限');}
}

function ebChatPaint(scroll=false){
 const root=host.querySelector('#eb-chat');if(!root||root.dataset.owner!==cloud?.uid)return;
 const name=ebChatRoomName();
 root.querySelector('#eb-chat-name').textContent=name;
 const avatar=root.querySelector('.eb-chat-header-avatar');
 if(avatar&&avatar.dataset.room!==ebChat.room){avatar.dataset.room=ebChat.room;avatar.innerHTML=ebChatRooms[ebChat.room]?ebChatIcon(ebChat.room):safe(Array.from(name||'團')[0]);}
 root.querySelectorAll('[data-chat-room]').forEach(b=>{b.classList.toggle('active',b.dataset.chatRoom===ebChat.room);b.setAttribute('aria-pressed',String(b.dataset.chatRoom===ebChat.room));});
 const box=root.querySelector('#eb-chat-messages'),near=box.scrollHeight-box.scrollTop-box.clientHeight<100,oldTop=box.scrollTop;
 const paintKey=ebChat.room+'|'+ebChat.search;
 const sameView=box.dataset.paintKey===paintKey;
 const oldIds=new Set(sameView?[...box.querySelectorAll('[data-chat-message]')].map(m=>m.dataset.chatMessage):[]);
 const rows=ebChat.rows.filter(m=>!ebChat.search||ebChatSummary(m).toLowerCase().includes(ebChat.search.toLowerCase()));
 box.setAttribute('aria-busy',String(!ebChat.ready&&!ebChat.error));
 const messageMarkup=rows.length?rows.map(m=>{const own=m.uid===cloud.uid;const time=m.createdAt?.toDate?.();const img=typeof m.image==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(m.image)?'<button type="button" class="eb-chat-image-open" aria-label="放大聊天圖片"><img class="eb-chat-image" src="'+safe(m.image)+'" alt="聊天圖片"></button>':'';return '<article class="eb-chat-message '+(own?'own':'')+'" data-chat-message="'+safe(m.id)+'"><span class="eb-chat-avatar">'+safe(ebChatName(m.uid).slice(0,1))+'</span><div class="eb-chat-message-body"><div class="eb-chat-meta">'+safe(ebChatName(m.uid))+'　'+(time?safe(time.toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})):'傳送中')+(m.editedAt&&!m.removed?' · 已編輯':'')+'</div><div class="eb-chat-bubble'+(img&&!m.text&&!m.replyTo&&!m.removed?' eb-chat-photo-only':'')+'">'+(m.removed?'<span class="eb-chat-removed">訊息已收回</span>':ebChatQuote(m)+(m.text?'<div>'+safe(m.text)+'</div>':'')+img)+'</div>'+(!m.removed?ebChatReactions(m):'')+'</div>'+ebChatActions(m,own)+'</article>';}).join(''):'<div class="eb-chat-empty">'+(ebChat.error?'目前無法載入訊息，請重新連線。':!ebChat.ready?inlineLoading('正在載入訊息…'):ebChat.search?'沒有符合的訊息':'還沒有訊息')+'</div>';
 if(box._ebChatMarkup!==messageMarkup){
  const openId=box.querySelector('.eb-chat-actions[open]')?.closest('[data-chat-message]')?.dataset.chatMessage;
  box.innerHTML=messageMarkup;box._ebChatMarkup=messageMarkup;
  if(openId&&sameView){const msg=[...box.querySelectorAll('[data-chat-message]')].find(m=>m.dataset.chatMessage===openId);const actions=msg?.querySelector('.eb-chat-actions');if(actions)actions.open=true;}
  if(sameView&&oldIds.size&&near&&!ebChat.search&&ebChatMotionAllowed()&&root.dataset.mobileView==='conversation'){
   [...box.querySelectorAll('[data-chat-message]')].filter(m=>!oldIds.has(m.dataset.chatMessage)).slice(-4).forEach(m=>{
    if(m.animate)m.animate([{opacity:.15,transform:'translateY(8px) scale(.98)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:250,easing:'cubic-bezier(.2,.75,.25,1)'});
   });
  }
 }
 box.dataset.paintKey=paintKey;
 const pinBox=root.querySelector('#eb-chat-pins');pinBox.hidden=!ebChat.pins.length;pinBox.innerHTML=ebChat.pins.map(p=>{const m=ebChat.rows.find(x=>x.id===p.id);return '<div class="eb-chat-pin"><button type="button" data-chat-jump="'+safe(p.id)+'"><svg class="eb-chat-pin-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 4l4 4-4 3-1 5-3 1-3-3-5 6m4-12 4 4m-4-4 1-3 5-1 3 4"/></svg><strong>已釘選</strong><span>'+safe(m?ebChatSummary(m):'查看釘選訊息')+'</span></button>'+(ebChatCanPin()?'<button type="button" data-chat-unpin="'+safe(p.id)+'" aria-label="取消釘選">×</button>':'')+'</div>';}).join('');
 if(scroll||near||!sameView)box.scrollTop=box.scrollHeight;
 else box.scrollTop=oldTop;
 const readonly=ebChat.room==='announcements'&&!cloudAdmin;
 root.querySelector('#eb-chat-form').hidden=readonly;
 root.querySelector('#eb-chat-status').textContent=readonly?'僅管理員可發布公告':'';
 root.querySelectorAll('#eb-chat-form textarea,#eb-chat-form input,#eb-chat-form button').forEach(el=>el.disabled=!!ebChat.error||!ebChat.ready||ebChat.busy);
 root.querySelector('#eb-chat-retry').hidden=!ebChat.error;
}
async function ebChatRef(c,room){
 const {sdk,fs,uid}=c;
 if(room.startsWith('dm:')){
  const peer=room.slice(3);if(!ebChatPeers().some(p=>p.uid===peer))throw Error('此成員無法使用私人訊息');
  const pair=[uid,peer].sort();const key=pair.map(x=>encodeURIComponent(x)).join('~');
  const ref=sdk.doc(fs,'teams','ebond-main','chatPrivate',key);
  await sdk.setDoc(ref,{participants:pair});
  return sdk.collection(ref,'messages');
 }
 if(!Object.hasOwn(ebChatRooms,room))throw Error('聊天室不存在');
 return sdk.collection(fs,'teams','ebond-main','chatRooms',room,'messages');
}
async function ebChatConnect(){
 ebChatStop();const c=cloud,room=ebChat.room,gen=ebChat.generation;ebChatPaint(true);
 if(!c||!cloudReady||guestMode)return;
 ebChat.loadTimer=setTimeout(()=>{if(gen===ebChat.generation&&!ebChat.ready){ebChat.error='聊天室讀取逾時';ebChatPaint();}},30000);
 try{
  const ref=await ebChatRef(c,room);
  if(gen!==ebChat.generation||cloud!==c||!cloudReady)return;
  ebChat.ref=ref;
  ebChat.pinStop=c.sdk.onSnapshot(c.sdk.query(c.sdk.collection(ref.parent,'pins'),c.sdk.orderBy('createdAt','desc'),c.sdk.limit(10)),snap=>{if(gen===ebChat.generation&&cloud===c){ebChat.pins=snap.docs.map(d=>({id:d.id,...d.data()}));ebChatPaint();}},()=>{});
  ebChat.stop=c.sdk.onSnapshot(c.sdk.query(ref,c.sdk.orderBy('createdAt','desc'),c.sdk.limit(100)),{includeMetadataChanges:true},snap=>{
   if(gen!==ebChat.generation||cloud!==c||!cloudReady||!host.querySelector('#eb-chat'))return;
   if(snap.metadata.fromCache&&!ebChat.ready&&!snap.docs.length)return;
   ebChat.rows=snap.docs.map(d=>({id:d.id,...d.data()})).reverse();
   if(!snap.metadata.fromCache){clearTimeout(ebChat.loadTimer);ebChat.error='';ebChat.ready=true;}
   ebChatPaint();
  },()=>{if(gen===ebChat.generation){clearTimeout(ebChat.loadTimer);ebChat.error='聊天室無法連線，請確認 Firestore 聊天權限設定。';ebChatPaint();}});
 }catch(e){if(gen===ebChat.generation){clearTimeout(ebChat.loadTimer);ebChat.error='聊天室無法連線，請確認團隊權限。';ebChatPaint();}}
}
function ebChatOpenImage(src){
 if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src))return;
 document.querySelector('#eb-chat-image-viewer')?.remove();
 const opener=document.activeElement;
 const d=document.createElement('dialog');d.id='eb-chat-image-viewer';d.className='eb-chat-image-viewer';d.setAttribute('aria-label','圖片預覽');
 d.innerHTML='<header><button type="button" class="eb-image-close" autofocus aria-label="關閉圖片預覽" title="關閉"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg></button><span>圖片預覽</span><a class="eb-image-download" download="chat-image.jpg" aria-label="下載圖片" title="下載"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg></a></header><div class="eb-image-stage"><div class="eb-image-frame"><img alt="聊天圖片預覽"></div></div>';
 d.querySelector('img').src=src;d.querySelector('a').href=src;
 function closePreview(){
  if(!d.open||d.dataset.closing)return;
  if(!ebChatMotionAllowed()||typeof d.animate!=='function'){d.close();return;}
  d.dataset.closing='true';
  const motion=d.animate([{opacity:1,transform:'scale(1) translateY(0)'},{opacity:0,transform:'scale(.97) translateY(8px)'}],{duration:220,easing:'cubic-bezier(.4,0,.5,1)',fill:'forwards'});
  const finish=()=>{if(d.open)d.close();};motion.finished.then(finish,finish);
 }
 d.querySelector('.eb-image-close').addEventListener('click',closePreview);
 d.querySelector('.eb-image-stage').addEventListener('click',e=>{if(e.target===e.currentTarget||e.target.classList.contains('eb-image-frame'))closePreview();});
 d.addEventListener('click',e=>{if(e.target===d)closePreview();});
 d.addEventListener('cancel',e=>{e.preventDefault();closePreview();});
 d.addEventListener('close',()=>{d.remove();if(opener?.isConnected)opener.focus({preventScroll:true});},{once:true});
 document.body.appendChild(d);d.showModal();
}
function ebChatMount(){
 const root=host.querySelector('#eb-chat');
 if(!root||!cloudReady||!cloud||guestMode){if(ebChat.owner){ebChatStop();ebChat.owner='';ebChat.room='team';}return;}
 if(ebChat.owner!==cloud.uid){ebChatStop();ebChat.owner=cloud.uid;ebChat.room=initialRoom;}
 if(root.dataset.mounted)return;const drafts=new Map();root.draftsByRoom=drafts;root.dataset.mounted='1';ebChatMobileView(root,'list');ebChatPaintRoomList();
 root.querySelector('#eb-chat-room-search').addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();root.querySelectorAll('[data-chat-room]').forEach(b=>b.hidden=!!q&&!b.textContent.toLowerCase().includes(q));});
 const searchToggle=root.querySelector('#eb-chat-search-toggle'),searchInput=root.querySelector('#eb-chat-search');
 function setSearch(open){
  root.classList.toggle('eb-chat-searching',open);
  searchToggle.setAttribute('aria-expanded',String(open));
  searchToggle.setAttribute('aria-label',open?'關閉搜尋':'搜尋訊息');
  if(open)searchInput.focus();
  else{searchInput.value='';ebChat.search='';ebChatPaint();}
 }
 searchToggle.onclick=()=>setSearch(!root.classList.contains('eb-chat-searching'));
 searchInput.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();setSearch(false);searchToggle.focus();}});
 let pressTimer=null,pressX=0,pressY=0;const cancelPress=()=>{clearTimeout(pressTimer);pressTimer=null;};root.addEventListener('pointerdown',e=>{cancelPress();const m=e.target.closest('.eb-chat-bubble');if(!m||e.pointerType==='mouse'||e.target.closest('button,a'))return;pressX=e.clientX;pressY=e.clientY;pressTimer=setTimeout(()=>{const details=m.closest('.eb-chat-message')?.querySelector('.eb-chat-actions');if(details){root.querySelectorAll('.eb-chat-actions[open]').forEach(d=>d.removeAttribute('open'));details.open=true;}},550);});root.addEventListener('pointermove',e=>{if(Math.abs(e.clientX-pressX)>10||Math.abs(e.clientY-pressY)>10)cancelPress();});['pointerup','pointercancel'].forEach(type=>root.addEventListener(type,cancelPress));
 root.querySelector('#eb-chat-search').addEventListener('input',e=>{ebChat.search=e.target.value.trim();ebChatPaint();});
 root.addEventListener('click',e=>{const image=e.target.closest('.eb-chat-image-open');if(image){e.preventDefault();ebChatOpenImage(image.querySelector('img').src);return;}if(e.target.closest('#eb-chat-back')){ebChatMobileView(root,'list');if(root.classList.contains('eb-chat-searching'))setSearch(false);root.querySelector('textarea').blur();ebChatPaintRoomList();return;}const unpin=e.target.closest('[data-chat-unpin]');if(unpin&&ebChatCanPin()&&ebChat.ref&&ebChat.ready){const c=cloud;void c.sdk.deleteDoc(c.sdk.doc(c.sdk.collection(ebChat.ref.parent,'pins'),unpin.dataset.chatUnpin)).catch(()=>notify('取消釘選失敗'));return;}const op=e.target.closest('[data-chat-op]');if(op){op.closest('details')?.removeAttribute('open');void ebChatOperate(op.dataset.chatOp,op.dataset.mid,root);return;}const jump=e.target.closest('[data-chat-jump]');if(jump){ebChatJump(jump.dataset.chatJump);return;}const b=e.target.closest('[data-chat-room]');if(b){ebChatMobileView(root,'conversation');if(root.classList.contains('eb-chat-searching'))setSearch(false);if(ebChat.room===b.dataset.chatRoom){readVisibleChat();ebChatPaint(true);return;}
 if(!ebChat.edit){
 const text=root.querySelector('textarea').value;
 drafts.set(ebChat.room,text);
 const win=chatWindows.get(ebChat.room);
 if(host===document&&win&&!win.api.state.edit)win.root.querySelector('textarea').value=text;
 }
 ebChat.room=b.dataset.chatRoom;readVisibleChat();ebChatPaintRoomList();root.querySelector('textarea').value=drafts.get(ebChat.room)||'';root.querySelector('#eb-chat-search').value='';root.querySelector('#eb-chat-context').hidden=true;root.querySelector('#eb-chat-preview').hidden=true;void ebChatConnect();}else if(e.target.closest('#eb-chat-retry'))void ebChatConnect();else if(e.target.closest('#eb-chat-remove-image')){ebChat.image='';root.querySelector('#eb-chat-preview').hidden=true;}});
 root.querySelector('#eb-chat-file').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){notify('請選擇 8 MB 以下的 JPG、PNG 或 WebP 圖片');return;}
  const gen=ebChat.generation;
  try{const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');const scale=Math.min(1,900/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();let image=canvas.toDataURL('image/jpeg',.65);if(image.length>300000)image=canvas.toDataURL('image/jpeg',.35);if(image.length>300000)throw Error('圖片太大');if(gen!==ebChat.generation||!root.isConnected)return;ebChat.image=image;const preview=root.querySelector('#eb-chat-preview');preview.innerHTML='<span class="attachment-thumb"><img src="'+safe(image)+'" alt="待傳送圖片"><button id="eb-chat-remove-image" type="button" aria-label="移除圖片" title="移除圖片">×</button></span>';preview.hidden=false;}catch{notify('無法處理圖片，請換一張圖片');}
 });
 root.querySelector('#eb-chat-form textarea').addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.shiftKey||e.isComposing||e.keyCode===229||e.repeat)return;
  // Keep the native mobile keyboard's newline behavior.
  if(matchMedia('(pointer: coarse)').matches&&matchMedia('(max-width:760px)').matches)return;
  e.preventDefault();
  const form=e.currentTarget.form,send=form.querySelector('button[type="submit"]');
  if(!send.disabled&&!form.hidden)form.requestSubmit(send);
 });
 root.querySelector('#eb-chat-form').addEventListener('submit',async e=>{
  e.preventDefault();e.stopPropagation();if(ebChat.busy||!ebChat.ready||ebChat.error||!cloudReady||!cloud||guestMode||(ebChat.room==='announcements'&&!cloudAdmin))return;
  const input=e.target.elements.message,text=input.value.trim(),image=ebChat.image;if(!text&&!image)return;if(ebChat.edit&&!text)return;
  const c=cloud,room=ebChat.room,gen=ebChat.generation;ebChat.busy=true;const send=e.target.querySelector('button[type=submit]');send.disabled=true;
  try{const ref=await ebChatRef(c,room);if(gen!==ebChat.generation||cloud!==c)return;if(ebChat.edit){await c.sdk.updateDoc(c.sdk.doc(ref,ebChat.edit),{text,editedAt:c.sdk.serverTimestamp()});}else{await c.sdk.addDoc(ref,{uid:c.uid,text,image,replyTo:ebChat.reply,createdAt:c.sdk.serverTimestamp()});}if(gen===ebChat.generation&&root.isConnected){if(input.value.trim()===text)input.value='';ebChat.image='';ebChat.reply='';ebChat.edit='';ebChatContext();root.querySelector('#eb-chat-preview').hidden=true;}}
  catch{if(gen===ebChat.generation)notify('訊息傳送失敗，請確認網路與聊天室權限');}
  finally{if(gen===ebChat.generation){ebChat.busy=false;ebChatPaint();}}
 });
 void ebChatConnect();
}

return {state:ebChat,page:ebChatPage,list:ebChatPaintRoomList,name:ebChatRoomName,stop:ebChatStop,mount:ebChatMount,paint:ebChatPaint};
}
function ebFitFullChatViewport(){
 const root=document.querySelector('#eb-chat[data-mobile-view="conversation"]');
 if(!root||!matchMedia('(max-width:760px)').matches)return;
 const v=window.visualViewport,box=root.querySelector('#eb-chat-messages');
 const near=box&&box.scrollHeight-box.scrollTop-box.clientHeight<100;
 root.style.setProperty('--eb-chat-viewport',Math.round(v?.height||window.innerHeight)+'px');
 root.style.setProperty('--eb-chat-viewport-top',Math.round(v?.offsetTop||0)+'px');
 if(near&&box)requestAnimationFrame(()=>{box.scrollTop=box.scrollHeight;});
}
window.visualViewport?.addEventListener('resize',ebFitFullChatViewport);
window.visualViewport?.addEventListener('scroll',ebFitFullChatViewport);
window.addEventListener('resize',ebFitFullChatViewport);
const fullChat=createChat(document), chatWindows=new Map();
let dockOwner='',dockRoot=null,activeFull='',sequence=0;
const ebChatPage=fullChat.page;
function ebChatStop(){
 fullChat.stop();fullChat.state.owner='';activeFull='';
 for(const win of chatWindows.values())win.api.stop();
 chatWindows.clear();dockRoot?.remove();dockRoot=null;dockOwner='';
}
function ebChatPaintRoomList(){
 fullChat.list();
 if(dockRoot)fullChat.list(dockRoot);
 dockCount();
}
function chatVisible(room){
 if(document.visibilityState!=='visible')return false;
 if(page==='團隊通訊')return fullChat.state.room===room&&!!document.querySelector('#eb-chat')&&
 (!matchMedia('(max-width:760px)').matches||document.querySelector('#eb-chat').dataset.mobileView==='conversation');
 return !matchMedia('(max-width:760px)').matches&&!!dockRoot?.isConnected&&!dockRoot.hidden&&chatWindows.get(room)?.node.hidden===false;
}
function readVisibleChat(){
 let changed=false;
 for(const room of ebSystem.roomUnread.keys())if(chatVisible(room)){ebSystem.roomUnread.delete(room);ebSystem.bellRoomUnread.delete(room);changed=true;}
 if(changed){
  ebSystem.unread=[...ebSystem.roomUnread.values()].reduce((a,b)=>a+b,0);
  ebChatPaintRoomList();updateReviewNotificationBadge();
 }
}
document.addEventListener('visibilitychange',readVisibleChat);
function dockCount(){
 const mobileBadge=document.querySelector('.eb-mobile-unread');
 if(mobileBadge){
  const count=ebSystem.unread||0;
  mobileBadge.hidden=!count;mobileBadge.textContent=count>99?'99+':String(count);
  const chatButton=mobileBadge.closest('button');chatButton?.setAttribute('aria-label','團隊通訊'+(count?'，'+count+' 則未讀':''));
 }
 if(!dockRoot)return;
 const badge=dockRoot.querySelector('output');
 badge.hidden=!ebSystem.unread;badge.textContent=ebSystem.unread>99?'99+':String(ebSystem.unread);
 for(const [room,w] of chatWindows){
  const n=ebSystem.roomUnread.get(room)||0;
  const name=w.api.name(),peer=room.startsWith('dm:')?db.staff.find(s=>s.authUid===room.slice(3)):null;
  const chip=w.chip,src=peer?.photo||'';
  if(chip.dataset.src!==src||chip.title!==name){
   chip.dataset.src=src;chip.title=name;chip.nextElementSibling.setAttribute('aria-label','關閉'+name+'視窗');
   const face=document.createElement('span');
   if(peer)face.textContent=Array.from(name||'志')[0];
   else face.innerHTML=ebChatIcon('team');
   if(src){
    const img=new Image();img.alt='';img.onerror=()=>img.remove();img.src=src;face.append(img);
   }
   chip.replaceChildren(face,document.createElement('b'));
  }
  chip.setAttribute('aria-label','開啟'+name+(n?'，'+n+' 則未讀':''));
  chip.lastElementChild.hidden=!n;chip.lastElementChild.textContent=n>99?'99+':String(n);
 }
}
function fitWindows(){
 if(!dockRoot)return;
 const width=innerWidth,capacity=width<780?1:Math.max(1,Math.floor((width-92)/362));
 const opened=[...chatWindows.values()].filter(w=>!w.node.hidden).sort((a,b)=>b.order-a.order);
 for(const w of opened.slice(capacity)){w.node.hidden=true;w.chip.hidden=false;}
}
window.addEventListener('resize',fitWindows);
function showRoom(room){
 if(!dockRoot||!cloudReady||cloud?.uid!==dockOwner)return;
 if(matchMedia('(max-width:760px)').matches){activeFull=room;page='團隊通訊';view='';render();return;}
 dockRoot.querySelector('.cd-list').hidden=true;
 let w=chatWindows.get(room);
 if(!w){
  const node=document.createElement('section'),chip=document.createElement('button');
  node.className='cd-chat';chip.type='button';chip.className='cd-chip';
  dockRoot.querySelector('.cd-row').append(node);
  const bubble=document.createElement('div'),dismiss=document.createElement('button');
  bubble.className='cd-bubble';
  dismiss.type='button';dismiss.className='cd-dismiss';dismiss.textContent='×';
  bubble.append(chip,dismiss);
  dockRoot.querySelector('.cd-tray').append(bubble);
  const shadow=node.attachShadow({mode:'open'}),api=createChat(shadow,room);
  const box=document.createElement('div');box.innerHTML=api.page();
  const root=box.querySelector('#eb-chat');
  shadow.innerHTML=`<link rel="stylesheet" href="/styles.css"><style>
   :host{display:flex;flex-direction:column;overflow:hidden;color:#624b47}
   *{box-sizing:border-box}
   .tools{display:flex;align-items:center;padding:6px 10px;background:#fcebef;gap:4px}
   .tools strong{flex:1;font-size:14px;padding-left:6px}
   .tools button{border:0;background:transparent;color:#834553;font-size:21px;cursor:pointer;border-radius:50%;width:34px;height:34px}
   .tools button:hover{background:white}
   #eb-chat{display:flex;position:relative;min-height:0;flex:1;width:100%;height:auto;overflow:hidden;border:none;border-radius:0;margin:0;padding:0}
   #eb-chat .eb-chat-rooms,#eb-chat-back,[hidden]{display:none!important}
   #eb-chat .eb-chat-main{display:flex;width:100%;min-height:0}
   #eb-chat .eb-chat-main>header,#eb-chat .eb-chat-compose{padding:9px;gap:6px}
   #eb-chat .eb-chat-messages{padding:12px;min-height:0;overflow:auto}
   #eb-chat-search{max-width:126px}
   #eb-chat textarea{min-width:0;flex:1}
   #eb-chat .eb-chat-menu{max-width:290px}
  </style><div class="tools"><strong>團隊通訊</strong><button type="button" aria-label="全頁開啟" title="全頁開啟">↗</button><button type="button" aria-label="縮小聊天室" title="縮小">−</button><button type="button" aria-label="關閉聊天室" title="關閉">×</button></div>`;
  shadow.append(root);
  w={node,chip,api,root,order:0};chatWindows.set(room,w);
  api.mount();root.dataset.mobileView='conversation';
  node.setAttribute('aria-label',api.name());
  chip.onclick=()=>showRoom(room);
  const [expand,mini,close]=shadow.querySelectorAll('.tools button');
  expand.onclick=()=>{activeFull=room;page='團隊通訊';view='';render();};
  mini.onclick=()=>{node.hidden=true;chip.hidden=false;dockCount();chip.focus();};
  close.onclick=()=>{api.stop();node.remove();bubble.remove();chatWindows.delete(room);dockRoot.querySelector('.cd-toggle').focus();};
  dismiss.onclick=close.onclick;
  shadow.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();mini.click();}});
  node.addEventListener('pointerdown',()=>w.order=++sequence);
 }
 w.order=++sequence;w.node.hidden=false;w.chip.hidden=true;
 fitWindows();readVisibleChat();dockCount();w.api.paint(true);
 if(innerWidth>=780)w.root.querySelector('textarea').focus({preventScroll:true});
}
function syncChatDock(shell,old){
 if(!cloudReady||!cloud||guestMode||!signedInAccount){ebChatStop();return;}
 if(dockRoot&&(dockOwner!==cloud.uid||!dockRoot.isConnected))ebChatStop();
 if(!dockRoot){
  dockOwner=cloud.uid;
  const dock=dockRoot=document.createElement('div');dock.id='chatDock';
  dock.innerHTML=`<style>
  #chatDock{position:fixed;right:16px;bottom:16px;z-index:85;color:#624b47;display:flex;gap:12px;align-items:flex-end;pointer-events:none}
  #chatDock[hidden],#chatDock [hidden]{display:none!important}
  #chatDock .cd-chat,#chatDock button,#chatDock .cd-list,#chatDock .cd-tray{pointer-events:auto}
  #chatDock .cd-row,#chatDock .cd-tray{display:flex;gap:12px;flex-direction:row-reverse}
  #chatDock .cd-chat,#chatDock .cd-list{width:350px;height:min(540px,calc(100dvh - 100px));background:#fffdfb;box-shadow:0 10px 42px #50302d35;border:1px solid white;border-radius:20px;overflow:hidden}
  #chatDock .cd-list{position:absolute;bottom:66px;right:0;z-index:2;height:auto;max-height:calc(100dvh - 112px);overflow:auto;padding:16px}
  #chatDock .cd-list input{width:100%}
  #chatDock .cd-tray{position:absolute;right:-9px;bottom:59px;flex-direction:column;max-height:calc(100dvh - 90px);overflow:auto;padding:8px 9px;gap:10px;scrollbar-width:none}
  #chatDock .cd-bubble{position:relative;flex:none}
  #chatDock .cd-bubble:has(.cd-chip[hidden]){display:none}
  #chatDock .cd-dismiss{display:grid;place-items:center;position:absolute;right:-4px;top:-4px;width:21px;height:21px;transition:none;padding:0;border:1px solid #eedde1;border-radius:50%;background:white;color:#74394b;font:18px/1 Arial,sans-serif;box-shadow:0 1px 5px #50233130;cursor:pointer;opacity:0;pointer-events:none}
  #chatDock .cd-bubble:is(:hover,:focus-within) .cd-dismiss{opacity:1;pointer-events:auto}
  #chatDock .cd-bubble:is(:hover,:focus-within) .cd-chip b{visibility:hidden}
  #chatDock .cd-dismiss:is(:hover,:focus-visible){background:#a9465e;color:white;border-color:#a9465e}
  #chatDock .cd-chip{position:relative;display:grid;place-items:center;flex:none;width:52px;height:52px;padding:0;background:#fbe8ee;border:2px solid white;border-radius:50%;color:#843d52;box-shadow:0 2px 8px #65334926;cursor:pointer;font-size:18px;font-weight:600}
  #chatDock .cd-chip span{display:grid;place-items:center;position:absolute;inset:0;overflow:hidden;border-radius:50%}
  #chatDock .cd-chip img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  #chatDock .cd-chip svg{width:24px;height:24px}
  #chatDock .cd-chip b{position:absolute;right:-6px;top:-5px;background:#bd303b;color:white;border:2px solid white;border-radius:20px;min-width:21px;font:700 11px/17px sans-serif;padding:0 3px}
  #chatDock .cd-chip:is(:hover,:focus-visible){outline:2px solid #ab5166;outline-offset:1px}
  #chatDock .cd-toggle{position:relative;display:grid;place-items:center;border:0;width:52px;height:52px;border-radius:50%;background:#ab5166;color:white;box-shadow:0 5px 20px #8d374642;cursor:pointer}
  #chatDock output{position:absolute;top:-5px;right:-4px;background:#bd303b;border:2px solid white;border-radius:30px;font:bold 12px/20px sans-serif;min-width:24px;padding:0 3px}
  @media(max-width:779px){
   #chatDock:has(.cd-chat:not([hidden])) .cd-chat{right:60px;width:min(350px,calc(100vw - 84px));bottom:0}
   #chatDock{bottom:calc(82px + env(safe-area-inset-bottom));right:12px}
   #chatDock .cd-chat,#chatDock .cd-list{position:absolute;bottom:60px;right:0;width:min(350px,calc(100vw - 24px));height:min(500px,calc(100dvh - 208px - env(safe-area-inset-bottom)))}
   #chatDock .cd-tray{max-height:calc(100dvh - 160px - env(safe-area-inset-bottom))}
  }</style>
  <div class="cd-row"></div><div class="cd-tray"></div>
  <button class="cd-toggle" type="button" aria-label="聊天室清單" aria-expanded="false"><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 18a9 9 0 1 1 5 3H3zM8 10h8m-8 4h5"/></svg><output hidden></output></button>
  <section class="cd-list" hidden aria-label="聊天室清單"></section>`;
  shell.append(dock);dock.dataset.owner=cloud.uid;
  const toggle=dock.querySelector('.cd-toggle'),list=dock.querySelector('.cd-list');
  toggle.onclick=()=>{
   list.hidden=!list.hidden;toggle.setAttribute('aria-expanded',String(!list.hidden));
   if(list.hidden)return;
   const temp=document.createElement('div');temp.innerHTML=fullChat.page();
   list.innerHTML=temp.querySelector('.eb-chat-rooms').innerHTML;
   list.querySelector('input').oninput=e=>{const q=e.target.value.trim().toLowerCase();list.querySelectorAll('[data-chat-room]').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(q));};
   ebChatPaintRoomList();
  };
  list.onclick=e=>{const b=e.target.closest('[data-chat-room]');if(b){toggle.setAttribute('aria-expanded','false');showRoom(b.dataset.chatRoom);}};
 }
 dockRoot.hidden=page==='團隊通訊';
 if(old&&!old.isConnected&&old.dataset.owner===cloud.uid){
  const w=chatWindows.get(fullChat.state.room);
  if(w&&!fullChat.state.edit&&!w.api.state.edit)w.root.querySelector('textarea').value=old.querySelector('textarea').value;
  fullChat.stop();fullChat.state.owner='';
 }
 if(dockRoot.hidden){
  const root=shell.querySelector('#eb-chat');
  const entering=root&&!root.dataset.mounted;
  fullChat.mount();
  if(entering){
   root.querySelectorAll('[data-chat-room]').forEach(btn=>{
    const win=chatWindows.get(btn.dataset.chatRoom);
    if(win&&!win.api.state.edit)root.draftsByRoom.set(btn.dataset.chatRoom,win.root.querySelector('textarea').value);
   });
   root.querySelector('textarea').value=root.draftsByRoom.get(fullChat.state.room)||'';
  }
  if(activeFull&&root){
   
   const target=Array.from(root.querySelectorAll('[data-chat-room]')).find(b=>b.dataset.chatRoom===activeFull);
   target?.click();
   
   activeFull='';
  }
 }
 dockCount();
}
const pages={'團隊通訊':ebChatPage,'首頁':home,'資料管理':manager,'一週照護排程':scheduling,'照護紀錄':records,'統計資料':statistics,'個人資料':profile,'出勤管理':attendancePage};
function legacyRender(){document.querySelector('#app').innerHTML=`<div class="app"><aside class="sidebar"><div class="brand"><a href="#" class="brand-line brand-home-link" data-action="goto" data-value="首頁" aria-label="一伴一伴，返回首頁"><span class="brand-mark"><img src="/assets/1794759674791.png" alt="一伴一伴 Logo"></span><span class="brand-word">一伴一伴</span></a><div class="tagline">讓每一份陪伴，都被看見</div></div><div class="nav-label">照護工作台</div><nav class="nav" aria-label="主要導覽">${navs.map(([name,icon])=>`<button class="nav-btn ${page===name?'active':''}" data-action="goto" data-value="${name}" title="${pageLabel(name)}"><span class="nav-icon">${icon}</span><span class="nav-text">${pageLabel(name)}</span></button>`).join('')}</nav><div class="user-mini"><div class="avatar">${safe((db.user.name||'照').slice(0,1))}</div><div class="user-name"><strong>${safe(db.user.name)}</strong><div class="subtext">${safe(db.user.role)}</div></div></div></aside><main class="main"><div class="topbar"><span>工作台　/　${safe(pageLabel(page))}</span><button class="bell" data-action="notifications" aria-label="通知">♧</button></div><section class="content">${pages[page]()}</section></main></div>${modal?modalMarkup():''}`}
function input(name,label,value='',type='text',attrs=''){return `<label class="field">${label}<input name="${name}" type="${type}" value="${safe(value)}" ${attrs}></label>`}
function optionList(arr,selected){return arr.map(o=>`<option value="${safe(o.id)}" ${o.id===selected?'selected':''}>${safe(o.name)}</option>`).join('')}
function careSelect(name,items,selected,label=name==='dogId'?'選擇狗狗':'選擇負責人',explicit=false){
 const current=items.find(x=>x.id===selected)||(!explicit?items[0]:null);
 return `<details class="care-select" data-care-select data-care-label="${safe(label)}"><summary aria-label="${safe(label)}：${safe(current?.name||'請選擇')}"><span class="care-select-current">${safe(current?.name||'請選擇')}</span><span class="care-select-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></summary><input type="hidden" name="${name}" value="${safe(current?.id||'')}"><div class="care-select-options" role="group" aria-label="${safe(label)}">${items.length>=10?`<div class="eb-picker-search"><input type="search" data-care-search aria-label="搜尋姓名" placeholder="搜尋姓名" autocomplete="off"><p data-care-empty hidden>沒有符合的姓名</p></div>`:""}${items.map(item=>`<button type="button" class="care-select-option ${item.id===current?.id?'selected':''}" data-care-option="${safe(item.id)}" aria-pressed="${item.id===current?.id}"><span>${safe(item.name)}</span><span aria-hidden="true"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg></span></button>`).join('')}</div></details>`;
}
function legacyModalMarkup(){if(!modal)return '';let body='',head='';const t=db.tasks.find(t=>t.id===modal.id),kind=modal.kind,entity=(kind==='dogs'?db.dogs:db.staff).find(x=>x.id===modal.id);
if(modal.type==='entity'){const isDog=kind==='dogs';head=entity?'編輯'+(isDog?'狗狗':'照護人員'):'新增'+(isDog?'狗狗':'照護人員');body=`<form id="entity-form">${isDog?`<div class="dog-photo-editor"><label class="dog-photo-picker" for="dog-photo-upload"><span class="dog-photo-preview">${entity?.photo?`<img src="${safe(entity.photo)}" alt="狗狗大頭貼">`:safe(entity?.name?.slice(0,1)||'🐶')}</span><span class="dog-photo-overlay">更換照片</span></label><div class="dog-photo-info"><input id="dog-photo-upload" type="file" accept="image/jpeg,image/png,image/webp" hidden><p class="description">選擇 JPG、PNG 或 WebP 圖片（最多 5 MB），照片會儲存在此瀏覽器。</p><button type="button" class="link-btn" data-action="dog-photo-remove">移除大頭貼</button></div><input type="hidden" name="photo" value="${safe(entity?.photo||'')}"></div><div id="avatar-crop-editor" class="avatar-crop-editor" hidden></div>`:``}${input('name','名字 *',entity?.name||'','text','required maxlength="30"')}<div class="two-cols">${isDog?`${input('age','年齡',entity?.age??'','number','min="0" max="40" required')}${input('daysInterval','每幾天帶出去一次',entity?.daysInterval||2,'number','min="1" max="60"')}`:''}</div>${isDog?`<div class="field dog-size-field"><span class="dog-size-label">狗狗體型</span><details class="dog-size-select"><summary aria-label="選擇狗狗體型" aria-required="true"><span class="dog-size-current">${safe(tagName('sizes',entity?.size)||'請選擇體型')}</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="dog-size-menu" role="group" aria-label="狗狗體型選項">${tagKeys('sizes',[entity?.size]).map(size=>`<label class="dog-size-choice"><input type="radio" name="size" value="${safe(size)}" ${entity?.size===size?'checked':''}><span>${safe(tagName("sizes",size))}</span><svg class="dog-size-check" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg></label>`).join('')}</div></details></div><label class="field">陪伴安全限制<select name="careConstraint">${Object.entries(CareValidation.careConstraints).map(([k,v])=>`<option value="${k}" ${(entity?CareValidation.companionConstraint(entity):'review')===k?'selected':''}>${safe(v)}</option>`).join('')}</select></label><p class="subtext">暫停或待確認會阻止建立新陪伴安排；既有任務保留供人工處理。限安靜陪伴互動須由有經驗者照護。</p><details class="eb-form-more"><summary>活動習慣、偏好與既有陪伴日期（選填）</summary>${input('lastCompanionship','最近一次陪伴日期（選填）',entity?.lastCompanionship||'','date',`max="${today}"`)}<p class="subtext">已完成的散步、陪伴、嗅聞或遊戲會列入計算，不必再手動填寫。</p><label class="field">活動習慣<textarea name="habit">${safe(entity?.habit||'')}</textarea></label>${choiceGroup('喜歡的娛樂與照護活動（可複選）','favoriteActivities',[],entity?.favoriteActivities||[])}<label class="field">情緒敏感點（選填）<textarea maxlength="200" name="sensitivity" rows="2" placeholder="例如：陌生人靠近時容易退縮">${safe(entity?.sensitivity||'')}</textarea></label><label class="field">偏好的陪伴方式（選填）<textarea maxlength="200" name="calming" rows="2" placeholder="例如：讓熟悉的照護員先坐在附近">${safe(entity?.calming||'')}</textarea></label></details>`:`<label class="field">能力（逗號分隔）<textarea name="ability">${safe(entity?.ability||'')}</textarea></label><label class="field">排班日（可複選）<div class="tabs">${['日','一','二','三','四','五','六'].map((x,i)=>`<label class="tiny"><input type="checkbox" name="shift" value="${i}" ${(entity?.shifts||[1,2,3,4,5]).includes(i)?'checked':''}>週${x}</label>`).join('')}</div></label>`}<div class="modal-actions"><button type="button" class="btn" data-action="close">取消</button><button class="btn primary" type="submit">儲存資料</button></div></form>`}
else if(modal.type==='task'&&t){const d=dog(t.dogId),status=modal.completionRequested?'已完成':t.status,completed=status==='已完成',actualCareDate=window.EbondCarePriority.completionDate(t,today)||(t.date===today?today:'');head='照護回報 · '+d.name;body=`<p>${safe(t.date)} · ${safe(tagName('activity',t.activity))} · ${safe(staff(t.staffId).name)}</p><form id="task-update-form" class="eb-simple-report">${CareValidation.companionSafety(d,staff(t.staffId),t.activity)?`<p class="notice">${safe(CareValidation.companionSafety(d,staff(t.staffId),t.activity))}。暫勿開始此活動；已發生的照護可如實回報。</p>`:''}<fieldset class="eb-report-status"><legend>活動進度</legend><div class="eb-report-status-grid">${['待開始','進行中','已完成','延期'].map(x=>`<label><input type="radio" name="status" value="${x}" ${x===status?'checked':''} required><span>${x==='已完成'?'✓ ':''}${x}</span></label>`).join('')}</div></fieldset><div data-actual-care-date ${completed?'':'hidden'}>${input('actualCareDate','實際完成日期（請確認）',actualCareDate,'date',`max="${today}" ${completed?'required':'disabled'}`)}<details class="eb-form-more"><summary>補記實際活動時間（選填）</summary>${input('actualMinutes','實際照護分鐘（選填）',t.actualMinutes||'','number','min="1" max="1440" step="1" placeholder="未記錄可留空"')}</details></div>${bondObservation(t)}${bondPlanFields(t)}<label class="field">補充說明（選填）<textarea name="note" rows="3" placeholder="例如：今天不願意散步，改為安靜陪伴">${safe(String(t.note||'').replace(/^【反應：[^】]+】/,''))}</textarea></label><details class="eb-form-more"><summary>AI 協助整理觀察（選填）</summary>${bondTools(d,true)}</details><details class="eb-form-more" ${t.handoffNote?'open':''}><summary>交班與關注提醒（選填）${t.handoffNote?' · 有交班事項':''}</summary><label class="field">接下來的陪伴安排<select name="attentionSignal"><option value="">不變更關注狀態</option><option value="watch">未來 7 天優先關注</option><option value="clear">解除優先關注</option></select></label><p class="subtext">由照護員判斷是否標記。備註不會傳給排程 AI。</p><label class="field">交給下一班（選填）<textarea name="handoffNote" maxlength="240" rows="2" placeholder="例如：旺旺散步已結束；下一班留意水碗並補水。">${safe(t.handoffNote||'')}</textarea></label><p class="subtext">留言會顯示在交班事項。${t.handoffNote?'<button type="button" class="link-btn" data-clear-handoff>標記已處理</button> 儲存後生效。':""}</p></details><div class="modal-actions"><button class="btn" type="button" data-action="close">取消</button><button type="submit" class="btn primary">儲存紀錄</button></div></form>`}
else if(modal.type==='delay'&&t){head='調整照護任務';body=`<p>留下調整原因，讓接手的夥伴了解狀況。</p><div class="notice delay-summary">${iconDog(dog(t.dogId))}<div>${safe(dog(t.dogId).name)} · ${safe(tagName('activity',t.activity))}<br>原定 ${safe(t.date)} · 負責人 ${safe(staff(t.staffId).name)}</div></div><form id="delay-form"><div class="two-cols">${input('date','延期至 *',shift(t.date,1),'date','required')}</div><label class="field">延期原因 *<select name="reason" required><option>天候不佳</option><option>人力不足</option><option>狗狗當日不適合活動</option><option>其他原因</option></select></label><label class="field">補充說明<textarea name="note" placeholder="例如：戶外場地積水，改至明天進行。"></textarea></label><p class="tiny muted">延期後保留原任務與調整紀錄，完成前仍列入待完成。</p><div class="modal-actions"><button type="button" class="btn" data-action="close">取消</button><button class="btn primary" type="submit">確認延期</button></div></form>`}
else if(modal.type==='new-task'){head='新增照護活動';body=`<form id="new-task-form" class="eb-new-task-form"><div class="two-cols eb-task-people"><div class="field"><span>狗狗</span>${careSelect("dogId",db.dogs,modal.id,"選擇狗狗",true)}</div><div class="field"><span>負責人</span>${careSelect("staffId",db.staff,modal.staffId,"選擇負責人",true)}</div></div><div class="two-cols eb-task-date-duration">${input('date','活動日期',modal.date|| (scheduleDate==='all'?today:scheduleDate),'date','required')}${input('minutes','預估分鐘',30,'number','min="15" max="120" required')}</div><div class="eb-duration-quick" role="group" aria-label="快速選擇活動時間">${[15,30,45,60].map(n=>`<button type="button" class="btn" data-duration="${n}" aria-pressed="${n===30}">${n} 分鐘</button>`).join('')}</div>${shiftSelect()}<fieldset class="eb-activity-field"><legend>活動內容</legend><div class="eb-activity-grid">${tagKeys('activity').map(name=>{const icon=['walk','heart','search','food','game','bath','nails'][tagDefaults.activity.indexOf(name)]||'heart';return `<label class="eb-activity-choice"><input type="radio" name="activity" value="${safe(name)}" ${name===defaultActivity(modal.companion)?'checked':''} required><span class="eb-activity-tile"><span class="activity-icon" aria-hidden="true">${activityIcon(icon)}</span><span>${safe(tagName('activity',name))}</span></span></label>`;}).join('')}</div></fieldset><div class="modal-actions"><button class="btn" type="button" data-action="${modal.returnDate?'day-tasks':'close'}" ${modal.returnDate?'data-value="'+safe(modal.returnDate)+'"':''}>取消</button><button class="btn primary" type="submit">新增活動</button></div></form>`}
return `<div class="modal-overlay" data-action="backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label="${safe(head)}"><div style="display:flex;align-items:center;justify-content:space-between"><h2>${safe(head)}</h2><button class="link-btn" data-action="close" aria-label="關閉">✕</button></div>${body}</div></div>`}
function id(){return Math.random().toString(36).slice(2,10)+Date.now().toString(36)}
async function legacyGenerateAI(){if(aiBusy)return;aiBusy=true;notify('正在向 Gemini 取得排程建議…');render();try{const r=await fetch('/api/schedule',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dogs:db.dogs,staff:db.staff,tasks:db.tasks})});const data=await r.json();if(!r.ok)throw new Error(data.error||'產生失敗');if(!Array.isArray(data.tasks))throw new Error('回傳資料異常');aiDraft=data;notify(`已收到 ${data.tasks.length} 項排程建議，確認後才會加入。`)}catch(e){notify(e.message||'AI 連線失敗')}finally{aiBusy=false;render()}}
function legacyValidateTask(t,existing){return CareValidation.validateTask(t,existing,db.staff,db.dogs)}
async function importFile(file){try{const next=CareBackup.clean(JSON.parse(await file.text()));localStorage.setItem(storeKey+'-before-restore',JSON.stringify(db));localStorage.setItem(storeKey,JSON.stringify(next));db=next;normalize();aiDraft=null;render();notify('資料已匯入，已保留匯入前備份')}catch(e){notify('未匯入：'+e.message)}}
// Custom floating status menu avoids native select styling and table clipping.
let statusMenu=null,statusMenuTrigger=null;
function closeStatusMenu(){if(statusMenu){statusMenu.remove();statusMenu=null;}if(statusMenuTrigger){statusMenuTrigger.setAttribute('aria-expanded','false');statusMenuTrigger=null;}}
function openStatusMenu(trigger){
 const task=db.tasks.find(t=>t.id===trigger.dataset.taskStatus);if(!task)return;
 closeStatusMenu();statusMenuTrigger=trigger;trigger.setAttribute('aria-expanded','true');
 const menu=document.createElement('div');menu.className='task-status-menu';menu.setAttribute('role','menu');
 menu.setAttribute('aria-label','選擇活動狀態');
 menu.innerHTML=['待開始','進行中','已完成','延期'].map(v=>`<button type="button" role="menuitemradio" aria-checked="${v===task.status}" class="task-status-option ${v===task.status?'is-current':''}" data-status-choice="${v}" data-status-task="${safe(task.id)}"><span class="task-status-dot ${v}"></span><span>${v}</span><span class="task-status-check">${v===task.status?'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>':''}</span></button>`).join('');
 document.body.append(menu);statusMenu=menu;
 const rect=trigger.getBoundingClientRect(),width=menu.offsetWidth,height=menu.offsetHeight;
 const left=Math.max(10,Math.min(rect.left,innerWidth-width-10));
 const top=rect.bottom+height+8>innerHeight&&rect.top>height+8?rect.top-height-6:rect.bottom+6;
 menu.style.left=left+'px';menu.style.top=Math.max(8,top)+'px';
}
document.addEventListener('click',e=>{
 const choice=e.target.closest('[data-status-choice]');
 if(choice&&statusMenu?.contains(choice)){
  const t=db.tasks.find(t=>t.id===choice.dataset.statusTask),next=choice.dataset.statusChoice;
  closeStatusMenu();if(!t||!['待開始','進行中','已完成','延期'].includes(next)||next===t.status)return;
  if(next==='進行中'){const why=CareValidation.companionSafety(dog(t.dogId),staff(t.staffId),t.activity);if(why){notify(why);return;}}
  if(next==='已完成'){modal={type:'task',id:t.id,completionRequested:true};render();return;}
  const before=t.status;t.status=next;delete t.actualCareDate;delete t.actualMinutes;delete t.companionPlanOutcome;delete t.companionPlanResultDate;
  db.records.push({id:id(),taskId:t.id,dogId:t.dogId,activity:t.activity,date:today,taskDate:t.date,note:`狀態變更：${before} → ${next}`,status:next,author:careReporter(),savedAt:new Date().toISOString()});
  db.demo=false;save();render();notify('活動狀態已更新');return;
 }
 const trigger=e.target.closest('.task-status-trigger');
 if(trigger){if(trigger===statusMenuTrigger)closeStatusMenu();else openStatusMenu(trigger);return;}
 if(statusMenu&&!e.target.closest('.task-status-menu'))closeStatusMenu();
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&statusMenu){closeStatusMenu();e.stopImmediatePropagation();}},true);
window.addEventListener('resize',closeStatusMenu);
window.addEventListener('scroll',closeStatusMenu,true);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action,v=el.dataset.value,ix=el.dataset.id;if(a==='backdrop'&&e.target!==el)return;if(a==='goto'){if(v==='照護紀錄'){careView.tab=el.hasAttribute('data-open-handoff')?'handoff':'today';careView.mine=false;}if(el.matches('a'))e.preventDefault();page=v;view='';filter='全部';modal=null;render();scrollTo({top:0,behavior:reduceMotion.matches?'instant':'smooth'})}else if(a==='scope'){scope=v;render()}else if(a==='filter'){filter=v;render()}else if(a==='summary-filter'){filter=v;render();document.querySelector('#home-task-list')?.scrollIntoView({behavior:reduceMotion.matches?'instant':'smooth',block:'start'})}else if(a==='section'){section=v;search='';render()}else if(a==='dog-size-filter'){dogSizeFilter=v;render()}else if(a==='task'&&db.tasks.some(t=>t.id===ix)){modal={type:'task',id:ix};render()}else if(a==='delay'){modal={type:'delay',id:ix};render()}else if(a==='new-task'){if(!(cloudAdmin||guestMode)){notify('僅管理員可新增活動');return;}modal={type:'new-task',id:ix};render()}else if(a==='add-entity'){if(!(cloudAdmin||guestMode)){notify('僅管理員可新增資料');return;}modal={type:'entity',kind:section};render()}else if(a==='edit-entity'){if(!(cloudAdmin||guestMode)){notify('僅管理員可編輯狗狗資料');return;}modal={type:'entity',kind:el.dataset.kind,id:ix};render()}else if(a==='delete-entity'){if(!(cloudAdmin||guestMode)){notify('僅管理員可刪除資料');return;}if(confirm('確定刪除此筆資料？相關歷史任務會保留。')){db[el.dataset.kind]=db[el.dataset.kind].filter(x=>x.id!==ix);db.demo=false;save();render();notify('資料已刪除')}}else if(a==='close'||a==='backdrop'){modal=null;render()}else if(a==='notifications'){toggleNotificationPopover(el)}else if(a==='ai'){if(!(cloudAdmin||guestMode)){notify('僅管理員可使用 AI 自動排程');return;}generateAI(el.dataset.period==='week'?'week':'month');}else if(a==='apply-ai'&&aiDraft){if(!(cloudAdmin||guestMode)||(!guestMode&&(!cloudReady||cloudConflict))){notify('僅管理員可套用排程，請先確認同步');return;}const accepted=[];const rejected=[];for(const t of aiDraft.tasks){const task={...t,id:id(),status:'待開始',note:(t.recommendationSource==='gemini'?'Gemini 建議：':t.recommendationSource==='manual'?'人工調整：':'規則式建議：')+(t.reason||'')};const why=validateSuggestedTask(task,[...db.tasks,...accepted]);if(why)rejected.push({task:t,dogId:t.dogId,date:t.date,reason:why});else accepted.push(task)}if(accepted.length){db.tasks.push(...accepted);db.demo=false;save();}aiDraft=aiDraft.pending?.length||rejected.length||aiDraft.excluded?.length?{...aiDraft,tasks:rejected.map(r=>r.task),rejectedDetails:rejected.map(({task,...r})=>r),editIndex:null,appliedCount:(aiDraft.appliedCount||0)+accepted.length}:null;render();notify(`已加入 ${accepted.length} 項；${rejected.length} 項不符條件，保留草案待調整`)}else if(a==='refresh-ai'&&aiDraft){if(!(cloudAdmin||guestMode)||aiBusy)return;const period=aiDraft.period;aiDraft=null;generateAI(period);}else if(a==='discard-ai'){aiDraft=null;render()}else if(a==='all-schedule'){scheduleDate='all';render()}else if(a==='export'){const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});const u=URL.createObjectURL(blob),link=document.createElement('a');link.href=u;link.download='一伴一伴-資料備份.json';link.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}else if(a==='reset'){if(confirm('確定重設？本機新增與修改的資料將全部清除。')){db=structuredClone(demo);save();aiDraft=null;page='首頁';render();notify('已重設為示範資料')}}});
document.addEventListener('input',e=>{if(e.target.id==='search'){const start=e.target.selectionStart;search=e.target.value;render();const s=document.querySelector('#search');s?.focus();s?.setSelectionRange(start,start)}});
document.addEventListener('change',e=>{if(e.target.matches('.dog-size-choice input[type="radio"]')){const picker=e.target.closest('.dog-size-select');const current=picker?.querySelector('.dog-size-current');if(current)current.textContent=tagName('sizes',e.target.value);if(picker)picker.open=false;}});
document.addEventListener('click',e=>{document.querySelectorAll('.dog-size-select[open]').forEach(picker=>{if(!picker.contains(e.target))picker.open=false;});});
document.addEventListener('change',e=>{if(e.target.matches('.volunteer-status-choice input[type="radio"]')){const picker=e.target.closest('.volunteer-status-select');const current=picker?.querySelector('.volunteer-status-current');if(current)current.textContent=e.target.value;if(picker)picker.open=false;}});
document.addEventListener('click',e=>{document.querySelectorAll('.volunteer-status-select[open]').forEach(picker=>{if(!picker.contains(e.target))picker.open=false;});});
document.addEventListener('change',e=>{
 const status=e.target;
 if(!status.matches('#task-update-form input[name="status"]')||!status.checked)return;
 const group=status.form.querySelector('[data-actual-care-date]'),field=status.form.elements.actualCareDate;
 const completed=status.value==='已完成';
 group.hidden=!completed;field.disabled=!completed;field.required=completed;
});
document.addEventListener('change',e=>{if(e.target.id==='schedule-date'){scheduleDate=e.target.value;render()}else if(e.target.id==='import-file'&&e.target.files[0])importFile(e.target.files[0])});
document.addEventListener('submit',e=>{const form=e.target;if(!['entity-form','task-update-form','delay-form','new-task-form','profile-form'].includes(form.id))return;e.preventDefault();const f=new FormData(form),v=k=>String(f.get(k)||'').trim();if(form.id==='profile-form'){db.user={...db.user,name:v('name'),role:v('role'),email:v('email')};db.demo=false;save();render();notify('帳號資料已更新');return}
if(form.id==='entity-form'){if(!(cloudAdmin||guestMode)){notify('僅管理員可修改狗狗資料');return;}if(modal.kind==='dogs'&&!v('size')){notify('請先選擇狗狗體型');const picker=form.querySelector('.dog-size-select');if(picker){picker.open=true;picker.querySelector('summary')?.focus();}return;}const dogs=modal.kind==='dogs',arr=db[modal.kind],target=arr.find(x=>x.id===modal.id)||{id:id()};target.name=v('name');target.photo=v('photo');if(dogs){target.size=v('size');target.careConstraint=Object.hasOwn(CareValidation.careConstraints,v('careConstraint'))?v('careConstraint'):'review';target.favoriteActivities=f.getAll('favoriteActivities');target.age=Number(v('age'))||0;target.daysInterval=Math.max(1,Number(v('daysInterval'))||2);target.habit=v('habit');target.lastActivity=target.lastActivity||'';target.lastCompanionship=v('lastCompanionship');target.sensitivity=v('sensitivity').slice(0,200);target.calming=v('calming').slice(0,200)}else{target.ability=v('ability');target.shifts=f.getAll('shift').map(Number)}if(!arr.includes(target))arr.push(target);db.demo=false;save();modal=null;render();notify('資料已儲存');return}
if(form.id==='task-update-form'){const t=db.tasks.find(x=>x.id===modal.id);if(!t)return;if(!guestMode&&cloudConflict){notify('雲端資料已更新，請先確認同步狀態');return;}if(v('status')==='進行中'&&t.status!=='進行中'){const why=CareValidation.companionSafety(dog(t.dogId),staff(t.staffId),t.activity);if(why){notify(why);return;}}const completed=v('status')==='已完成',actualCareDate=v('actualCareDate');if(completed&&!window.EbondCarePriority.validCareDate(actualCareDate,today)){form.elements.actualCareDate.focus();notify('請選擇有效的實際照護日，不能晚於今天');return;}const rawNote=v('note'),post=v('postCareSignal'),note=form.elements.postCareSignal?(observationSignals.includes(post)?'【反應：'+post+'】':'')+rawNote.replace(/^【反應：[^】]+】/,''):rawNote;const planOutcome=v('companionPlanOutcome');if(completed&&bondPlanTracked(t)&&planOutcome&&(!Object.hasOwn(bondOutcomes,planOutcome)||actualCareDate<t.companionPlanDate||!note.replace(/^【反應：[^】]+】/,'').trim())){notify('請填寫採用計畫後的實際照護日期及觀察／未採用原因');form.querySelector('[name="note"]').focus();return;}const update=window.EbondHandoff.edit(t,{status:v('status'),note:note,handoffNote:v('handoffNote')},careReporter(),{id:id(),date:today,savedAt:new Date().toISOString(),assigneeName:staff(t.staffId).name});if(!update)return;const signal=v('attentionSignal');if(signal==='watch'&&!note){form.querySelector('[name="note"]').focus();notify('請先寫下需要關注的照護觀察');return;}if(['watch','clear'].includes(signal))update.record.attentionSignal=signal;Object.assign(t,update.changes);if(form.elements.preCareSignal){const pre=v('preCareSignal');if(observationSignals.includes(pre)){t.preCareSignal=pre;update.record.preCareSignal=pre;}else delete t.preCareSignal;}if(bondPlanTracked(t)){delete t.companionPlanOutcome;delete t.companionPlanResultDate; if(completed&&planOutcome){t.companionPlanOutcome=planOutcome;t.companionPlanResultDate=actualCareDate;}for(const key of ['companionPlan','companionPlanDate','companionPlanSource','companionPlanBaseline','companionPlanOutcome','companionPlanResultDate'])if(t[key]!==undefined)update.record[key]=t[key];}if(completed){t.actualCareDate=actualCareDate;update.record.actualCareDate=actualCareDate;if(Number.isFinite(Number(t.minutes))&&Number(t.minutes)>0)update.record.plannedMinutes=Number(t.minutes);const actual=Number(v('actualMinutes'));if(v('actualMinutes')&&Number.isFinite(actual)&&actual>0){t.actualMinutes=actual;update.record.actualMinutes=actual;}else{delete t.actualMinutes;}}else{delete t.actualCareDate;delete t.actualMinutes;}db.records.push(update.record);db.demo=false;save();modal=null;render();if(guestMode)notify('已更新示範照護紀錄');else if(!cloudReady)notify('已儲存至這台裝置，尚未同步至團隊');return}
if(form.id==='delay-form'){const t=db.tasks.find(x=>x.id===modal.id);if(!t)return;const prev=t.date;const future={...t,date:v('date')};const why=validateTask(future,db.tasks);if(why){notify('無法延期：'+why);return}t.date=future.date;t.status='延期';delete t.actualCareDate;delete t.actualMinutes;delete t.companionPlanOutcome;delete t.companionPlanResultDate;t.note=`原定 ${prev}；延期原因：${v('reason')}。${v('note')}`;db.records.push({id:id(),taskId:t.id,dogId:t.dogId,activity:t.activity,date:today,taskDate:t.date,note:t.note,status:'延期',author:careReporter(),savedAt:new Date().toISOString()});db.demo=false;save();modal=null;render();notify('延期已儲存');return}
if(form.id==='new-task-form'){if(!(cloudAdmin||guestMode)){notify('僅管理員可新增活動');return;}if(!v('dogId')||!v('staffId')){const missing=!v('dogId')?'dogId':'staffId';notify(missing==='dogId'?'請先選擇狗狗':'請先選擇負責人');const picker=form.querySelector('input[name='+missing+']')?.closest('details');if(picker){picker.open=true;picker.querySelector('summary')?.focus();}return;}const t={id:id(),dogId:v('dogId'),staffId:v('staffId'),date:v('date'),shift:v('shift'),activity:v('activity'),minutes:Number(v('minutes')),status:'待開始',note:''};const why=validateTask(t,db.tasks);if(why){notify('無法新增：'+why);return}db.tasks.push(t);db.demo=false;save();const returnDate=modal?.returnDate;modal=returnDate?{type:'day-tasks',date:t.date}:null;scheduleDate=t.date;render();const assigned=db.staff.find(x=>x.id===t.staffId);const ability=assigned?.ability||'';const category=/散步|遛狗/.test(t.activity)?'散步':t.activity;const mismatch=ability&&!(ability.includes(category)||(category==='散步'&&ability.includes('遛狗')));notify(mismatch?'已新增照護活動（提醒：活動不符合照護人員登記的照護能力）':'已新增照護活動')}});
// Render the activity options outside the scrollable modal so the popup never
// expands the dialog or gets clipped by its overflow boundary.
let floatingActivityMenu=null;
function closeActivityMenu(){
 if(!floatingActivityMenu)return;
 const {picker,menu}=floatingActivityMenu;
 picker.appendChild(menu);
 picker.open=false;
 menu.style.left=menu.style.top=menu.style.width='';
 floatingActivityMenu=null;
}
function positionActivityMenu(){
 if(!floatingActivityMenu)return;
 const {picker,menu}=floatingActivityMenu;
 if(!picker.isConnected){closeActivityMenu();return}
 const rect=picker.querySelector('summary').getBoundingClientRect();
 const height=menu.offsetHeight;
 const below=window.innerHeight-rect.bottom;
 const above=rect.top;
 const top=below>=Math.min(height,280)||below>=above?rect.bottom+8:Math.max(8,rect.top-height-8);
 menu.style.left=rect.left+'px';
 menu.style.top=top+'px';
 menu.style.width=rect.width+'px';
 menu.style.maxHeight=Math.max(120,Math.min(300,window.innerHeight-top-12))+'px';
}
document.addEventListener('toggle',e=>{
 const picker=e.target;
 if(!picker.matches?.('.activity-picker'))return;
 if(!picker.open){if(floatingActivityMenu?.picker===picker)closeActivityMenu();return}
 closeActivityMenu();
 const menu=picker.querySelector('.activity-options');
 if(!menu)return;
 floatingActivityMenu={picker,menu};
 document.body.appendChild(menu);
 positionActivityMenu();
},true);
document.addEventListener('click',e=>{
 const option=e.target.closest('[data-activity-choice]');
 if(option&&floatingActivityMenu?.menu.contains(option)){
  const {picker,menu}=floatingActivityMenu;
  const field=picker.closest('.activity-field');
  const value=option.dataset.activityChoice;
  field.querySelector('input[name="activity"]').value=value;
  field.querySelector('.activity-selected').textContent=tagName('activity',value);
  menu.querySelectorAll('[data-activity-choice]').forEach(item=>{const selected=item===option;item.classList.toggle('selected',selected);item.setAttribute('aria-pressed',String(selected))});
  closeActivityMenu();return;
 }
 if(floatingActivityMenu&&!floatingActivityMenu.picker.contains(e.target)&&!floatingActivityMenu.menu.contains(e.target))closeActivityMenu();
});
window.addEventListener('resize',positionActivityMenu);
document.addEventListener('scroll',positionActivityMenu,true);

document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal){modal=null;render()}});
// UI, scheduling and local Gemini settings. No API key is stored in browser storage.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let view = '', selectedStaff = '', staffFilter = '全部', weekOffset = 0, profileTab = '個人資料';
const MASKED_API_KEY = '••••••••';
let apiSettings = {configured:false, model:'gemini-3.5-flash-lite', token:''}, settingsLoaded = false, settingsBusy = false;
let avatarEditor = null;
let avatarTarget='profile';
let settingsMessage = '', pendingPhoto = '', pendingProfilePhoto = null, lastView = '', modalTrigger = null, keyboardInput = false;
const weekdays = ['日','一','二','三','四','五','六'];
const allAbilities = ['餵食照護','散步遛狗','陪伴互動','嗅聞遊戲','室內遊戲'];

function activityIcon(kind){
 // Consistent bold, round-capped symbols based on the supplied references.
 const paths={
  walk:'<circle cx="12" cy="4.4" r="2.1"/><path d="m11 8 2.1 4.4 3.7 1.5M11 8 7.7 11l-1.2 4.1M13.1 12.4l-1.8 4.3-3.6 4.1M11.3 16.7l4.7 4.1"/>',
  food:'<path d="M4.2 3v6.7a2.8 2.8 0 0 0 5.6 0V3M7 3v18M18.5 3c-2.4 2-3.4 5.2-3.4 9h3.4V3Zm0 9v9"/>',
  heart:'<path d="M20.3 5.3a5.1 5.1 0 0 0-7.2 0L12 6.4l-1.1-1.1a5.1 5.1 0 0 0-7.2 7.2L12 20.8l8.3-8.3a5.1 5.1 0 0 0 0-7.2Z"/>',
  search:'<path d="M7.5 6.5C8.8 4.7 15.2 4.7 16.5 6.5c1.1 1.5-.6 4.3-2.1 5.8-.7.7-1.5 1-2.4 1s-1.7-.3-2.4-1C8.1 10.8 6.4 8 7.5 6.5Z" fill="currentColor" stroke="none"/><path d="M12 13.3v3.2M12 16.5c-2.6 3.5-6.5 2.4-7.7-1.3M12 16.5c2.6 3.5 6.5 2.4 7.7-1.3"/>',
  game:'<path d="m2.8 10.6 9.2-7.4 9.2 7.4M5.2 9.1V21h13.6V9.1M8.3 21v-6.2a3.7 3.7 0 0 1 7.4 0V21"/>',
  bath:'<path d="M3 12h18v3a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6v-3ZM5 12V7a3 3 0 0 1 6 0M9 7h4M6 21v-2M18 21v-2"/>',
  nails:'<path d="M8 5a3 3 0 1 0-6 0 3 3 0 0 0 6 0ZM8 19a3 3 0 1 0-6 0 3 3 0 0 0 6 0ZM7 7l14 12M7 17 21 5M13 11l8-6M13 13l8 6"/>'
 };
 return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" focusable="false">'+(paths[kind]||paths.heart)+'</svg>';
}

const asset = (name, screen='51-254') => '/assets/'+screen+'-'+name+'.svg';
const photo = (entity, size=38) => `<span class="person-avatar" style="width:${size}px;height:${size}px">${entity.photo?`<img src="${safe(entity.photo)}" alt="${safe(entity.name)}">`:safe(entity.name?.slice(0,1)||'志')}</span>`;
function normalize() {
 db.user ||= structuredClone(demo.user); db.records ||= []; db.history ||= [];
 db.staff.forEach((s,i)=>{s.status ||= '服務中';if(db.demo)s.joined ||= shift(today,-30-i*3);s.shifts ||= [];s.ability ||= '';});
 db.dogs.forEach(d=>{if(!d.photo && ['d1','d2','d3'].includes(d.id))d.photo='/assets/51-254-img'+d.id.slice(1)+'.png';});
}
normalize();
if(db.demo && !db.enriched) {
 Object.assign(db.staff[1]||{}, {name:'陳小玲',photo:'/assets/volunteers-img3.png',phone:'0912-345-678',email:'',status:'服務中'});
 Object.assign(db.staff[2]||{}, {name:'林阿欣',status:'新加入'});
 Object.assign(db.staff[3]||{}, {name:'張雅婷'});
 // The reference depicts six personal tasks and twenty shelter tasks. Seed actual records,
 // so all totals, filters and charts are derived from the same editable dataset.
 db.tasks.forEach(t=>t.staffId='s1');
 for(let i=0;i<4;i++) db.dogs.push({id:'extra'+i,name:['奶茶','小黑','花捲','布丁'][i],age:3,habit:'親人，喜歡陪伴',daysInterval:3,lastActivity:shift(today,-1),photo:''});
 db.staff.forEach(s=>{s.shifts=[0,1,2,3,4,5,6];s.ability=allAbilities.join('、');});
 const week=weekDays();
 for(let day=0;day<7;day++) {
  const date=week[day], wanted=date===today?20:[12,16,14,18,15,20,10][day];
  const have=db.tasks.filter(t=>t.date===date).length;
  for(let j=have;j<wanted;j++) db.tasks.push({id:'demo-'+day+'-'+j,dogId:db.dogs[j%db.dogs.length].id,staffId:db.staff[1+j%3].id,date,time:String(8+Math.floor(j/3)).padStart(2,'0')+':'+(j%2?'30':'00'),minutes:20,activity:['戶外散步','陪伴互動','嗅聞遊戲'][j%3],status:date<today?'已完成':date===today&&j<12?'已完成':'待開始',note:''});
 }
 db.enriched=true;
}
function validateTask(t,existing) { const day=(new Date(t.date+'T12:00:00Z').getUTCDay()+6)%7,key=shift(t.date,-day),days=Array.from({length:7},(_,i)=>shift(key,i));const staff=db.staff.map(s=>({...s,weeklyAvailability:{[key]:{dates:effectiveAttendance(s,days),slots:effectiveSlots(s,days)}}}));return CareValidation.validateTask(t,existing,staff,db.dogs,surveySettings().hours); }
const currentWeek = () => weekDays().map(d=>shift(d,weekOffset*7));
function tabButton(label,action,value,active){return `<button class="tab ${active?'active':''}" data-action="${action}" data-value="${safe(value)}" aria-pressed="${active}">${label}</button>`;}
function statusBadge(s){return `<span class="badge-status ${safe(s)}">${safe(s)}</span>`;}
function compactMetric(value,label,detail,color='yellow',percent=70,dark=false){return `<div class="glass compact-metric ${dark?'dark':''}"><div class="compact-metric-top"><i class="dot ${color}"></i><strong>${safe(value)}</strong><div><b>${label}</b><p>${detail}</p></div></div><div class="progress"><span class="${color}" style="width:${Math.max(0,Math.min(100,Number(percent)||0))}%;${dark?"background:#d2a95b!important;":""}"></span></div></div>`;}

// Stored keys stay stable for eligibility checks and existing schedules.
const tagGroups={ability:'照護能力',activity:'狗狗娛樂與照護活動',sizes:'體型與適合對象',restrictions:'照護限制'};
const tagDefaults={ability:allAbilities,activity:['戶外散步','陪伴互動','嗅聞遊戲','餵食照護','室內遊戲','沐浴清潔','美容修護'],sizes:['小型犬','中型犬','大型犬'],restrictions:['不適合膽小犬','不適合大型犬','不適合好動犬']};
let tagGroup='ability';
function tagRefs(g){
 if(g==='ability')return db.staff.flatMap(s=>(s.ability||'').split('、'));
 if(g==='activity')return [...db.tasks,...db.records].map(t=>t.activity).concat(db.dogs.flatMap(d=>d.favoriteActivities||[]));
 if(g==='sizes')return db.dogs.map(d=>d.size).concat(db.staff.flatMap(s=>s.sizes||[]));
 return db.staff.flatMap(s=>s.restrictions||[]);
}
function tagMeta(g,key){
 return db.tagCatalog?.find?.(v=>v.group===g&&v.key===key);
}
function tagName(g,key){return tagMeta(g,key)?.label||key;}
function tagColor(g,key){const c=tagMeta(g,key)?.color;return /^#[0-9a-f]{6}$/i.test(c)?c:'#ae596e';}
function tagKeys(g,keep=[],all=false){
 const keys=[...tagDefaults[g],...(db.tagCatalog||[]).filter(v=>v.group===g).map(v=>v.key),...tagRefs(g),...keep];
 return [...new Set(keys)].filter(k=>typeof k==='string'&&k.trim()&&(all||keep.includes(k)||!tagMeta(g,k)?.off));
}
function tagPill(g,k){const c=tagColor(g,k);return `<span style="display:inline-flex;align-items:center;gap:6px;background:${c}18;color:#4c3936;border-radius:20px;padding:5px 10px;margin:2px"><i style="background:${c};border-radius:50%;width:9px;height:9px"></i>${safe(tagName(g,k))}</span>`;}
function defaultActivity(companion){
 const keys=tagKeys('activity'),key=companion?'陪伴互動':'戶外散步';
 return keys.includes(key)?key:keys[0]||'';
}
function tagManager(){
 const g=tagGroup,keys=tagKeys(g,[],true),refs=tagRefs(g);
 return `${title('標籤管理','統一管理狗狗、志工與排程使用的選項。')}${managementTabs()}
 <style>.label-tools,.label-line{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px 0}.label-line{border-top:1px solid #eee4e1}.label-line small{margin-right:auto}.label-tools input{max-width:220px}.label-tools select,.label-tools input,.label-edit input{padding:9px;border:1px solid #decfc9;border-radius:10px;background:white;color:inherit}.label-edit{width:min(410px,92vw);padding:24px;border:0;border-radius:20px;color:#543c38;background:#fffdfa}.label-edit::backdrop{background:#34242544}.label-edit input[type=color]{width:60px;height:40px;padding:3px}.label-edit label{display:grid;gap:8px;margin:14px 0}.management-tabs{flex-wrap:wrap}</style>
 <section class="glass panel"><div class="label-tools"><select aria-label="標籤類別" id="label-group">${Object.entries(tagGroups).map(([k,v])=>`<option value="${k}" ${g===k?'selected':''}>${v}</option>`).join('')}</select><input type="search" id="label-search" placeholder="搜尋標籤" aria-label="搜尋標籤"><button class="btn primary" style="margin-left:auto" data-label-op="add">＋ 新增標籤</button></div>
 <p class="subtext">停用後不再提供給新資料選取，已使用的標籤會保留。${g==='restrictions'?'自訂限制供人工核對，不會新增自動排班規則。':''}${guestMode?' 示範模式的修改只在本次體驗有效。':''}</p>
 ${keys.map(k=>{const meta=tagMeta(g,k),count=refs.filter(x=>x===k).length;
 return `<div class="label-line" data-label-key="${safe(k)}">${tagPill(g,k)}<small>${count} 處使用 ${meta?.off?' · 已停用':''}</small><button class="link-btn" data-label-op="edit">編輯</button><button class="small-btn" data-label-op="toggle">${meta?.off?'啟用':'停用'}</button>${!count&&!tagDefaults[g].includes(k)?'<button class="link-btn" data-label-op="delete">刪除</button>':''}</div>`;}).join('')}
 <p id="label-empty" hidden>找不到符合的標籤。</p></section>`;
}
document.addEventListener('change',e=>{if(e.target.id==='label-group'&&Object.hasOwn(tagGroups,e.target.value)){tagGroup=e.target.value;render();}});
document.addEventListener('input',e=>{
 if(e.target.id!=='label-search')return;
 const rows=[...document.querySelectorAll('.label-line')];
 for(const row of rows)row.style.display=tagName(tagGroup,row.dataset.labelKey).toLowerCase().includes(e.target.value.trim().toLowerCase())?'':'none';
 document.getElementById('label-empty').hidden=rows.some(r=>!r.style.display);
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-label-op]');if(!b||!(cloudAdmin||guestMode))return;
 const g=tagGroup,k=b.closest('[data-label-key]')?.dataset.labelKey,op=b.dataset.labelOp;
 const old=tagMeta(g,k),label=tagName(g,k)||'',owner=cloud?.uid,demoMode=guestMode;
 function commit(item){
  if(page!=='資料管理'||section!=='tags'||owner!==cloud?.uid||demoMode!==guestMode||(!guestMode&&(!cloudAdmin||!cloudReady||cloudConflict))||old!==tagMeta(g,k)){notify('資料已變更或未連線，請重新確認');return false;}
  if(!item&&(tagDefaults[g].includes(k)||tagRefs(g).includes(k)))return false;
  if(item?.off&&['sizes','activity'].includes(g)&&!tagKeys(g).some(x=>x!==k)){notify('至少保留一個可用選項');return false;}
  db.tagCatalog=(db.tagCatalog||[]).filter(x=>x.group!==g||x.key!==k);
  if(item)db.tagCatalog.push(item);
  save();render();return true;
 }
 if(op==='toggle'){commit({group:g,key:k,label,color:tagColor(g,k),off:!old?.off});return;}
 const dialog=document.createElement('dialog');dialog.className='label-edit';
 dialog.innerHTML=`<h2>${op==='delete'?'刪除標籤':k?'編輯標籤':'新增標籤'}</h2><p>${tagGroups[g]}</p>${op==='delete'?'<p>確定刪除「'+safe(label)+'」？</p>':`<label>標籤名稱<input maxlength="30" value="${safe(label)}" autocomplete="off"></label><label>標籤顏色<input type="color" value="${tagColor(g,k)}"></label>`}<p role="alert"></p><div class="modal-actions"><button class="btn" type="button">取消</button><button class="btn primary" type="button">${op==='delete'?'刪除':'儲存'}</button></div>`;
 document.body.append(dialog);dialog.onclose=()=>dialog.remove();
 const [cancel,ok]=dialog.querySelectorAll('button');cancel.onclick=()=>dialog.close();
 ok.onclick=()=>{
  if(op==='delete'){if(commit(null))dialog.close();return;}
  const [input,color]=dialog.querySelectorAll('input'),value=input.value.trim(),error=dialog.querySelector('[role=alert]');
  if(!value||/[、,，<>]/.test(value)||value==='全部'){error.textContent='請輸入名稱，避免逗號、頓號、尖括號或「全部」。';return;}
  if(tagKeys(g,[],true).some(x=>x!==k&&[x,tagName(g,x)].some(y=>y.toLowerCase()===value.toLowerCase()))){error.textContent='這個類別已有同名標籤。';return;}
  if(commit({group:g,key:k||value,label:value,color:color.value,off:!!old?.off}))dialog.close();
  else error.textContent='暫時無法儲存，請確認連線及資料版本。';
 };
 dialog.showModal();
});
function managementTabs(){return `<div class="management-tabs" data-slide-tabs="management-section">${tabButton('照護人員資料','section','staff',section==='staff')}${tabButton('狗狗資料','section','dogs',section==='dogs')}${cloudAdmin||guestMode?tabButton('標籤管理','section','tags',section==='tags'):''}</div>`;}
function manager(){
 if(section==='tags'&&(guestMode||cloudAdmin))return tagManager();
 if(view==='staff-form')return volunteerForm();
 if(view==='staff-detail')return volunteerDetail();
 if(section==='dogs')return legacyManager();
 const list=db.staff.filter(s=>(staffFilter==='全部'||s.status===staffFilter)&&[s.name,s.id,...s.ability.split('、').map(k=>tagName('ability',k)),...(s.sizes||[]).map(k=>tagName('sizes',k)),...(s.restrictions||[]).map(k=>tagName('restrictions',k))].join(' ').includes(search));
 const active=db.staff.filter(s=>s.status==='服務中').length, fresh=db.staff.filter(s=>s.status==='新加入').length;
 const missing=db.staff.filter(s=>!s.emergency).length;
 return `<section class="figma-volunteer">${title('照護人員資料管理','')}${managementTabs()}<div class="summary-four">${[['全部',compactMetric(db.staff.length,'照護人員總數','已建立資料','yellow',db.staff.length?100:0,true)],['服務中',compactMetric(active,'服務中','持續參與','yellow',active/Math.max(1,db.staff.length)*100)],['新加入',compactMetric(fresh,'新加入','待完成培訓','orange',fresh/Math.max(1,db.staff.length)*100)],['暫停服務',compactMetric(db.staff.length-active-fresh,'暫停服務','目前未排班','pink',(db.staff.length-active-fresh)/Math.max(1,db.staff.length)*100)]].map(([status,card])=>`<button type="button" class="volunteer-summary-link" data-action="staff-summary-jump" data-value="${status}" aria-label="查看${status==='全部'?'全部':status}照護人員">${card}</button>`).join('')}</div>
 <div class="volunteer-layout"><div class="glass volunteer-list" id="volunteer-list-target"><div class="panel-heading"><h2>照護人員名單</h2>${(cloudAdmin||guestMode)?button('＋ 新增照護人員','staff-add','btn yellow'):''}</div><div class="volunteer-tools"><div class="volunteer-search-box"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input class="search" id="search" aria-label="搜尋照護人員" placeholder="搜尋姓名或照護人員編號" value="${safe(search)}"></div><details class="staff-status-picker"><summary aria-label="篩選照護人員狀態"><span>${safe(staffFilter)}</span><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="staff-status-options" role="group" aria-label="照護人員狀態選項">${['全部','服務中','新加入','暫停服務'].map((x,i)=>`<button type="button" class="staff-status-option ${x===staffFilter?'selected':''}" data-action="staff-filter" data-value="${x}" aria-pressed="${x===staffFilter}">${i===0?'':`<span class="staff-status-dot status-${i}" aria-hidden="true"></span>`}<span>${x}</span>${x===staffFilter?'<svg class="staff-status-check" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>':''}</button>`).join('')}</div></details></div><div class="filter-bar" data-slide-tabs="staff-status">${['全部','服務中','新加入','暫停服務'].map(x=>tabButton(x+' '+(x==='全部'?db.staff.length:db.staff.filter(s=>s.status===x).length),'staff-filter',x,staffFilter===x)).join('')}</div><div class="table-scroll"><table class="volunteer-table"><thead><tr><th>照護人員資訊</th><th>參與狀態</th><th>${staffFilter==='暫停服務'?'請假日期':'加入日期'}</th></tr></thead><tbody>${list.map(s=>`<tr><td><button class="person-link" data-action="staff-detail" data-id="${safe(s.id)}">${photo(s)}<span><strong>${safe(s.name)}</strong><small>VOL-${String(db.staff.indexOf(s)+1).padStart(3,'0')}</small></span></button></td><td>${statusBadge(s.status)}</td><td data-mobile-date-label="${staffFilter==='暫停服務'?'請假日期':'加入日期'}">${staffFilter==='暫停服務'?(s.leaveStart&&s.leaveEnd?`${safe(s.leaveStart)} ～ ${safe(s.leaveEnd)}`:'暫停服務'):safe(s.joined||'未記錄')}</td></tr>`).join('')||'<tr><td colspan="3" class="empty">找不到符合條件的照護人員</td></tr>'}</tbody></table></div></div>
 <div class="side-stack"><div class="glass side-card"><h2>需要留意 <span class="badge-status">${fresh+missing} 件待處理</span></h2><div class="priority-row"><strong>新加入照護人員</strong><p>${safe(db.staff.filter(s=>s.status==='新加入').map(s=>s.name).join('、')||'目前無待培訓照護人員')} ${fresh?'・待完成初次培訓':''}</p></div><div class="line"></div><div class="priority-row"><strong>資料待補齊</strong><p>有 ${missing} 位照護人員尚未填寫緊急聯絡人</p></div><div class="line"></div><div class="priority-row"><strong>排班需要確認</strong><p>請確認可排班時段與照護能力</p></div></div><div class="glass side-card"><h2>本月服務概況</h2>${serviceProgress('照護人員排班參與率',Math.round(db.staff.filter(s=>weekDays().some(d=>staffAttendanceStatus(s,d,weekDays())==='可出勤')).length/Math.max(1,db.staff.length)*100))}<p class="tiny muted">本月已完成 ${db.tasks.filter(t=>t.status==='已完成'&&t.date.slice(0,7)===today.slice(0,7)).length} 次照護活動</p>${serviceProgress('照護人員培訓完成率',Math.round(active/Math.max(1,db.staff.length)*100),'brown')}${serviceProgress('照護排班完成率',Math.round(db.tasks.filter(t=>t.status==='已完成').length/Math.max(1,db.tasks.length)*100))}</div></div></div>
 ${staffWeekChart()}<p class="footnote">照護人員資料僅供照護管理使用，請妥善保護個人資訊。</p></section>`;
}
function staffWeekChart(){
 const dates=weekDays(),rows=dates.map(date=>{const statuses=db.staff.map(person=>staffAttendanceStatus(person,date,dates));return {date,count:statuses.filter(s=>s==='可出勤').length,unconfirmed:statuses.filter(s=>s==='尚未填寫').length};});
 const max=Math.max(1,...rows.map(d=>d.count));
 return `<section class="glass weekly-card eb-staff-week"><div class="panel-heading"><h2>本週照護人員排班</h2><span class="eb-staff-chart-key"><i aria-hidden="true"></i>可出勤人數</span></div><div class="eb-staff-chart" role="list" aria-label="本週各日可出勤人數">${rows.map((r,i)=>{
 const unknown=!r.count&&r.unconfirmed>0,number=unknown?'—':r.count;
 return `<div role="listitem" class="eb-staff-chart-day ${r.date===today?'is-today':''}" aria-label="週${['一','二','三','四','五','六','日'][i]}，${r.count} 人確認可出勤${r.unconfirmed?'，'+r.unconfirmed+' 人尚未填寫':''}"><span class="eb-staff-chart-value">${number}${unknown?'':'<small> 人</small>'}</span><span class="eb-staff-chart-track" aria-hidden="true"><i style="height:${100*r.count/max}%"></i></span><span class="eb-staff-chart-dayname">週${['一','二','三','四','五','六','日'][i]}</span><small class="eb-staff-chart-date">${fmt(r.date)}</small></div>`;
 }).join('')}</div>${rows.some(r=>r.unconfirmed)?'<p class="eb-staff-chart-note">「—」表示尚無確認可出勤人員，且有人未填寫。人數僅計已確認可出勤者。</p>':''}</section>`;
}
function serviceProgress(label,n,color='orange'){return `<div class="service-progress"><div><span>${label}</span><strong>${n}%</strong></div><div class="progress"><span class="${color}" style="width:${n}%"></span></div></div>`;}
function choiceGroup(label,name,values,checked=[]){const g=name==='favoriteActivities'?'activity':name;values=tagKeys(g,checked);return `<fieldset class="choices"><legend>${label}</legend>${values.map(v=>`<label class="choice"><input type="checkbox" name="${name}" value="${safe(v)}" ${checked.includes(v)?'checked':''}><span><svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><path d="m3.5 8 3 3L12.5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>${safe(tagName(g,v))}</span></label>`).join('')}</fieldset>`;}
function volunteerForm(){
 const s=db.staff.find(s=>s.id===selectedStaff)||{};
 return `${title(s.id?'編輯照護人員':'新增照護人員','填寫基本資料、可服務日期與照護能力，建立新的照護人員資料。',button('← 返回照護人員名單','staff-back','link-btn back-link'))}<form id="volunteer-form"><div class="glass panel"><h2>基本資料</h2><p class="description">請填寫照護人員聯絡資訊，帶 * 為必填欄位</p><div class="volunteer-basic"><label class="photo-upload">${s.photo?`<img id="upload-preview" src="${safe(s.photo)}" alt="照護人員照片">`:'<span id="upload-preview">＋</span>'}<input id="photo-upload" type="file" accept="image/png,image/jpeg,image/webp" hidden><small>點擊照片更換</small></label><div id="avatar-crop-editor" class="avatar-crop-editor" hidden></div><div class="two-cols">${input('name','姓名 *',s.name||'','text','required maxlength="30" placeholder="請輸入真實姓名"')}${input('phone','電話 *',s.phone||'','tel','required maxlength="30" placeholder="例如：0912-345-678"')}${input('email','電子郵件 *',s.email||'','email','required placeholder="example@email.com"')}${input('emergency','緊急聯絡人（選填）',s.emergency||'','text','maxlength="100" placeholder="姓名與聯絡電話"')}</div></div></div>
 <div class="glass panel"><h2>可服務日期</h2><p class="description">請選擇可服務的日期（可複選）</p><div class="availability-grid">${weekDays().map(date=>{const day=new Date(date+'T12:00:00').getDay();const label=`${Number(date.slice(5,7))}/${Number(date.slice(8,10))}（${weekdays[day]}）`;return `<label class="availability-day"><input type="checkbox" name="availability" value="${date}" ${Array.isArray(s.availableDates)?s.availableDates.includes(date)?'checked':'':s.shifts?.includes(day)?'checked':''}><strong>${label}</strong></label>`}).join('')}</div><p class="tiny muted">顯示本週日期；若當天無法配合，請勿勾選。資料送出後可再編輯。</p></div>
 <div class="form-bottom"><div class="glass panel"><h2>照護能力</h2>${choiceGroup('擅長項目（可複選）','ability',allAbilities,(s.ability||'').split('、'))}${choiceGroup('適合對象（可複選）','sizes',['小型犬','中型犬','大型犬'],s.sizes||[])}${choiceGroup('限制條件（可複選，無限制可不選）','restrictions',['不適合膽小犬','不適合大型犬','不適合好動犬'],s.restrictions||[])}</div><div class="glass panel"><h2>服務狀態</h2><details class="eb-form-more"><summary>補充經驗與備註（選填）</summary>${input('experience','照護經驗（選填）',s.experience||'')}${input('notes','其他備註（選填）',s.notes||'')}</details><div class="field volunteer-status-field"><span class="volunteer-status-label">服務狀態</span><details class="volunteer-status-select"><summary aria-label="選擇服務狀態"><span class="volunteer-status-current">${safe(s.status||'新加入')}</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="volunteer-status-menu" role="group" aria-label="服務狀態選項">${['新加入','服務中','暫停服務'].map(v=>`<label class="volunteer-status-choice"><input type="radio" name="status" value="${v}" ${v===(s.status||'新加入')?'checked':''}><span>${v}</span><svg class="volunteer-status-check" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg></label>`).join('')}</div></details><p class="tiny muted eb-staff-status-help">新增人員預設為「新加入」，完成初次培訓後再更新為「服務中」，不會依加入天數自動變更。</p></div><details class="eb-form-more" ${s.leaveStart||s.leaveEnd?'open':''}><summary>請假期間（選填）</summary><div class="two-cols">${input('leaveStart','請假開始日期（選填）',s.leaveStart||'','date')}${input('leaveEnd','請假結束日期（選填）',s.leaveEnd||'','date')}</div><p class="tiny muted">暫停服務的照護人員若有填寫請假期間，名單會顯示日期；未填則顯示「暫停服務」。</p></details></div></div><div class="form-actions"><span class="tiny muted">送出後將建立照護人員資料，請確認聯絡資訊正確。</span><div>${button('取消','staff-back','btn')}<button class="btn yellow" type="submit">${s.id?'儲存變更':'建立照護人員資料'}</button></div></div></form>`;
}
let staffAttendanceOffset=1;
function staffAttendanceStatus(person,date,days){
 if(person.status==='暫停服務')return '暫停服務';
 if(person.leaveStart&&person.leaveEnd&&date>=person.leaveStart&&date<=person.leaveEnd)return '請假';
 const mode=surveySettings().mode,weekly=mode!=='monthly'&&person.weeklyAvailability?.[days[0]],monthly=mode!=='weekly'&&monthlyResponse(person,date);
 if(!weekly&&!monthly&&!guestMode)return '尚未填寫';
 return effectiveAttendance(person,days).includes(date)?'可出勤':'無法出勤';
}
function staffAttendanceDetail(person){
 const c=surveyClock();
 const actual=Array.from({length:7},(_,i)=>shift(c.date,staffAttendanceOffset*7-c.day+i));
 const statuses=actual.map(d=>staffAttendanceStatus(person,d,actual)),mode=surveySettings().mode;
 const pending=(mode!=='monthly'&&person.weeklyRequests?.[actual[0]]?.status==='pending')||(mode!=='weekly'&&actual.some(d=>person.weeklyRequests?.['month:'+d.slice(0,7)+'-01']?.status==='pending'));
 const count=statuses.filter(x=>x==='可出勤').length,slots=effectiveSlots(person,actual);
 const weekLabel=staffAttendanceOffset===0?'本週':staffAttendanceOffset===1?'下週':staffAttendanceOffset===2?'下下週':staffAttendanceOffset===-1?'上週':'指定週次';
 return `<div class="glass panel staff-attendance-card"><div class="staff-attendance-heading"><h2>可服務日期</h2><span class="staff-attendance-count">${count} / 7 天可出勤</span></div>${(cloudAdmin||guestMode)?`<div class="toolbar" style="margin:8px 0">${surveySettings().mode!=='monthly'?adminAttendanceButton(person,actual[0],'week','編輯週出勤'):''}${surveySettings().mode!=='weekly'?adminAttendanceButton(person,actual[0].slice(0,7)+'-01','month','編輯月出勤'):''}</div>`:''}<div class="staff-attendance-week"><button type="button" data-staff-attendance-step="-1" aria-label="上一週"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button><div><strong>${actual[0]} ～ ${actual[6]}</strong><span>${weekLabel}</span></div><button type="button" data-staff-attendance-step="1" aria-label="下一週"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button></div><div class="staff-attendance-list"><div class="staff-attendance-columns"><span>日期</span><span>出勤狀態</span></div>${actual.map((d,i)=>{const state=statuses[i],tone=state==='可出勤'?'available':state==='尚未填寫'?'unfilled':'unavailable';const label=state==='可出勤'?(slots[d]||[]).map(slotLabel).join('、')||state:state;return `<div class="staff-attendance-row"><div class="staff-attendance-date"><strong>${safe(d)}</strong><span>週${weekdays[new Date(d+'T12:00:00Z').getUTCDay()]}</span></div><span class="staff-attendance-status ${tone}"><i aria-hidden="true"></i>${safe(label)}</span></div>`;}).join('')}</div>${pending?'<p class="description">異動待審核，目前顯示原本已確認的日期。</p>':''}</div>`;
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-staff-attendance-step]');if(!el||view!=='staff-detail')return;e.preventDefault();e.stopImmediatePropagation();staffAttendanceOffset=Math.max(-52,Math.min(52,staffAttendanceOffset+Number(el.dataset.staffAttendanceStep)));render();},true);
function volunteerDetail(){const s=db.staff.find(s=>s.id===selectedStaff);if(!s){view='';return manager();}const tasks=db.tasks.filter(t=>t.staffId===s.id&&t.status==='已完成').sort((a,b)=>b.date.localeCompare(a.date));return `${title('照護人員個人資料','',button('← 返回照護人員名單','staff-back','link-btn back-link'))}<div class="glass staff-identity"><div class="identity-name">${photo(s,52)}<div><h2>${safe(s.name)}</h2><p class="muted">VOL-${String(db.staff.indexOf(s)+1).padStart(3,'0')}</p>${statusBadge(s.status)}</div></div><dl><dt>電話</dt><dd>${safe(s.phone||'尚未填寫')}</dd><dt>電子郵件</dt><dd>${safe(s.email||'尚未填寫')}</dd><dt>加入日期</dt><dd>${safe(s.joined||'未記錄')}</dd></dl>${cloudAdmin||guestMode||myStaffId()===s.id?button('編輯資料','staff-edit','btn yellow',`data-id="${safe(s.id)}"`):''}</div><div class="page-grid detail-grid">${staffAttendanceDetail(s)}<div class="glass panel abilities"><h2>照護能力</h2><h4>擅長項目</h4><div class="tag-list">${s.ability.split('、').filter(Boolean).map(x=>tagPill('ability',x)).join('')||'尚未提供'}</div><h4>適合對象</h4><div class="tag-list">${(s.sizes||[]).map(x=>tagPill('sizes',x)).join('')||'未限制'}</div><h4>限制條件</h4><div class="tag-list">${(s.restrictions||[]).map(x=>tagPill('restrictions',x)).join('')||'無'}</div></div></div><div class="glass panel service-records"><h2>服務紀錄</h2><table class="schedule-table"><thead><tr><th>日期</th><th>服務時數</th><th>服務狀態</th><th>備註</th></tr></thead><tbody>${tasks.slice(0,10).map(t=>`<tr><td>${safe(t.date)}</td><td>${t.minutes} 分鐘</td><td>${statusBadge(t.status)}</td><td>${safe(t.note||t.activity)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">尚無服務紀錄</td></tr>'}</tbody></table><div class="modal-actions">${(cloudAdmin||guestMode)?button('刪除照護人員','delete-entity','link-btn danger',`data-kind="staff" data-id="${safe(s.id)}"`):''}</div></div>`;}
function monthCalendar(days,tasks){
 const blanks=(new Date(days[0]+'T12:00:00Z').getUTCDay()+6)%7,preview=aiDraft?.period==='month'&&aiDraft.endDate?.slice(0,7)===days[0].slice(0,7)?aiDraft.tasks:[],pending=aiDraft?.period==='month'&&aiDraft.endDate?.slice(0,7)===days[0].slice(0,7)?(aiDraft.pending||[]):[];
 return `<div class="glass calendar-panel eb-month-calendar"><div class="panel-heading"><div><h2>${days[0].slice(0,4)} 年 ${Number(days[0].slice(5,7))} 月 · 陪伴月曆</h2><p>選擇日期查看當日活動與陪伴計畫</p></div>${(cloudAdmin||guestMode)?button('＋ 新增活動','new-task','btn yellow'):''}</div><div class="eb-calendar-key"><span><i class="eb-key-dot is-booked"></i>正式活動</span>${preview.length?'<span><i class="eb-key-dot is-draft"></i>待確認草案</span>':''}${pending.length?'<span><i class="eb-key-dot is-waiting"></i>待確認人力</span>':''}</div><div class="eb-schedule-month-grid">${['一','二','三','四','五','六','日'].map(d=>'<span class="eb-schedule-weekday">週'+d+'</span>').join('')}${'<span class="eb-schedule-blank"></span>'.repeat(blanks)}${days.map(date=>{
 const day=tasks.filter(t=>t.date===date),done=day.filter(t=>t.status==='已完成').length,proposed=preview.filter(t=>t.date===date),needsStaff=pending.filter(t=>t.date===date),draft=proposed.length,waiting=needsStaff.length;
 const names=[...day.map(t=>({...t,tone:'is-booked'})),...proposed.map(t=>({...t,tone:'is-draft'})),...needsStaff.map(t=>({...t,tone:'is-waiting'}))].filter(t=>t.dogId).slice(0,2);
 const label=t=>typeof dog==='function'&&typeof safe==='function'?safe(dog(t.dogId).name):'';
 return `<button type="button" class="eb-schedule-day ${date===today?'is-today':''} ${draft?'has-draft':''} ${day.length?'has-booked':''} ${waiting?'has-waiting':''}" data-action="day-tasks" data-value="${date}" ${date===today?'aria-current="date"':''} aria-label="${date}，${day.length} 項已排活動${draft?'，'+draft+' 項待確認草案':''}${waiting?'，'+waiting+' 項待確認人力':''}"><div class="eb-day-top"><strong>${Number(date.slice(8))}</strong>${date===today?'<span class="eb-day-today">今天</span>':''}</div><div class="eb-day-counts">${day.length?`<small class="eb-count-booked">${day.length} 項活動</small>`:''}${draft?`<small class="eb-draft-day">草案 ＋${draft}</small>`:''}${waiting?`<small class="eb-count-waiting">待人力 ${waiting}</small>`:''}</div>${names.length?`<div class="eb-day-names">${names.map(t=>`<span class="eb-day-name ${t.tone}"><i></i>${label(t)}</span>`).join('')}</div>`:''}${day.length&&date<=today?`<small class="eb-day-done">完成 ${done}/${day.length}</small>`:''}${!day.length&&!draft&&!waiting?'<small class="eb-day-empty">—</small>':''}</button>`;
 }).join('')}</div></div>`;
}
function scheduleBlockersMarkup(pending,canEdit){
 if(!pending.length)return '';
 const counts=new Map();
 for(const t of pending){for(const reason of new Set(t.blockers?.length?t.blockers:[t.reason||'尚未核對原因']))counts.set(reason,(counts.get(reason)||0)+1);}
 return `<section class="glass panel" style="margin:14px 0;padding:16px 20px"><div class="panel-heading"><div><h3>${pending.length} 項無法加入排程</h3><p class="description">下列為實際媒合驗證未通過的原因，同一建議可能有多項限制。</p></div></div><div class="eb-draft-review-grid">${[...counts].sort((a,b)=>b[1]-a[1]).map(([reason,n])=>`<div class="eb-review-line"><span>${safe(reason)}</span><strong>${n} 項</strong></div>`).join('')}</div><p class="description">確認人力與條件後重新產生草案；待確認項目不會加入正式班表。</p>${canEdit&&!guestMode?button('前往出勤管理','goto','btn yellow','data-value="出勤管理"'):''}</section>`;
}
function scheduleDraftMarkup(){
 if(!aiDraft)return '';
 const d=aiDraft,groups={},pending=d.pending||[],excluded=d.excluded||[],summary=window.EbondMonthPlanner.draftSummary(d,scheduleEvidence(db.tasks,db.records,today),db.dogs),canEdit=cloudAdmin||guestMode;
 for(const t of [...d.tasks,...pending]){const key=window.EbondMonthPlanner.monday(t.date);(groups[key]??=[]).push(t);}
 const option=(value,name,selected)=>`<option value="${safe(value)}" ${value===selected?'selected':''}>${safe(name)}</option>`;
 const rows=ts=>`<div class="table-scroll"><table class="schedule-table eb-draft-table"><thead><tr><th>日期／班別</th><th>狗狗</th><th>照護員</th><th>活動</th><th>媒合依據</th><th>操作</th></tr></thead><tbody>${ts.map(t=>{
 const i=d.tasks.indexOf(t),source=t.recommendationSource==='manual'?'人工調整':t.recommendationSource==='gemini'?'Gemini 活動建議':'規則式媒合';
 return `<tr><td>${safe(t.date)}${t.shift?' · '+slotLabel(t.shift):''}</td><td>${safe(dog(t.dogId).name)}</td><td>${t.staffId?safe(staff(t.staffId).name):'<span class="chip">待確認人力</span>'}</td><td>${safe(tagName('activity',t.activity))} · ${safe(t.minutes)} 分</td><td><span class="eb-draft-source">${source}</span><p>${safe(t.reason)}</p></td><td>${i>=0&&canEdit?`<button type="button" class="small-btn" data-draft-edit="${i}">調整</button><button type="button" class="link-btn" data-draft-exclude="${i}">排除</button>`:''}</td></tr>`;
 }).join('')}</tbody></table></div>`;
 const editing=Number.isInteger(d.editIndex)?d.tasks[d.editIndex]:null;
 return `<section class="glass panel ai-draft"><div class="panel-heading" style="padding:0"><h2>${d.period==='month'?'整月陪伴排程草案':'本週補排草案'}</h2><span class="chip">${d.source==='hybrid'?'Gemini ＋ 約束排程':d.source==='gemini'?'Gemini 建議':'規則式建議'}</span></div>
 <p class="description">${safe(d.startDate)} — ${safe(d.endDate)} · ${d.appliedCount?'已加入 '+d.appliedCount+' 項活動':'尚未套用'}</p><p>${safe(d.reason)}</p>
 <div class="eb-draft-summary"><div><strong>${d.tasks.length}</strong><span>${guestMode?'可加入示範排程':'可加入正式排程'}</span></div><div><strong>${pending.length}</strong><span>待確認人力</span></div><div><strong>${summary.before} → ${summary.after}</strong><span>已安排／完成犬日（含草案）</span></div></div>
 <details class="eb-draft-review"><summary>審核各犬安排與照護員工作量</summary><div class="eb-draft-review-grid"><div><h3>各犬原排 → 加入草案</h3>${summary.rows.map(r=>`<div class="eb-review-line"><span>${safe(dog(r.dogId).name)}</span><strong>${r.before} → ${r.after} 日</strong></div>`).join('')}</div><div><h3>新增工作量</h3>${summary.staff.map(r=>`<div class="eb-review-line"><span>${safe(staff(r.staffId).name)}</span><strong>${r.count} 項 · ${r.minutes} 分</strong></div>`).join('')||'<p>尚無可加入活動。</p>'}</div></div><p class="subtext">計算原有安排、確認完成日期及草案的同犬同日去重；含未完成的計畫，不等於實際陪伴或頻率達標。</p></details>
 ${d.blockedDogs?.length?`<div class="notice"><strong>安全暫停／待確認 · ${d.blockedDogs.length} 隻</strong><ul>${d.blockedDogs.map(g=>`<li>${safe(dog(g.dogId).name)}：${safe(g.reason)}</li>`).join('')}</ul><p>不產生這些犬隻的陪伴草案；先由照護人員確認資料。</p></div>`:''}
 ${scheduleBlockersMarkup(pending,canEdit)}
 ${d.gaps?.length?`<details class="notice"><summary>產生時的 ${d.gaps.length} 隻犬隻排程缺口</summary><ul>${d.gaps.map(g=>`<li>${safe(dog(g.dogId).name)} · ${safe(g.first)} 至 ${safe(g.last)} 之間 ${g.days} 天：${safe(g.reason)}</li>`).join('')}</ul><p>缺口為原始建議產生時的狀態；人工調整後請以目前草案為準。</p></details>`:''}
 ${d.rejectedDetails?.length?`<details class="notice"><summary>${d.rejectedDetails.length} 項不符合條件的建議</summary><ul>${d.rejectedDetails.map(g=>`<li>${safe(g.dogId?dog(g.dogId).name:'未辨識犬隻')} · ${safe(g.date)}：${safe(g.reason)}</li>`).join('')}</ul></details>`:''}
 ${editing?`<form id="eb-draft-edit-form" class="eb-draft-editor"><h3>調整 ${safe(dog(editing.dogId).name)} 的草案</h3><div class="eb-draft-edit-grid"><label class="field">日期<input name="date" type="date" required min="${safe(d.startDate)}" max="${safe(d.endDate)}" value="${safe(editing.date)}"></label><label class="field">班別<select name="shift">${option('am','上午',editing.shift)}${option('pm','下午',editing.shift)}</select></label><label class="field">照護員<select name="staffId">${db.staff.map(p=>option(p.id,p.name,editing.staffId)).join('')}</select></label><label class="field">活動<select name="activity">${['陪伴互動','戶外散步','嗅聞遊戲','室內遊戲'].map(a=>option(a,a,editing.activity)).join('')}</select></label><label class="field">分鐘<input name="minutes" type="number" min="15" max="60" required value="${safe(editing.minutes)}"></label></div><p class="subtext">儲存前會重新核對限制，不直接寫入排班。</p><div class="modal-actions"><button type="button" class="btn" data-draft-cancel>取消</button><button type="submit" class="btn yellow">更新草案</button></div></form>`:''}
 ${excluded.length?`<details class="eb-draft-review"><summary>已排除 ${excluded.length} 項（可恢復）</summary>${excluded.map((t,i)=>`<div class="eb-review-line"><span>${safe(t.date)} · ${safe(dog(t.dogId).name)} · ${safe(tagName('activity',t.activity))}</span><button type="button" class="small-btn" data-draft-restore="${i}">恢復</button></div>`).join('')}</details>`:''}
 ${Object.keys(groups).sort().map(key=>`<details class="eb-draft-week" data-draft-week="${safe(key)}" ${(d.openWeeks||[]).includes(key)?'open':''}><summary>${safe(key)} – ${safe(shift(key,6))}　共 ${groups[key].length} 項建議</summary>${rows(groups[key].slice().sort((a,b)=>a.date.localeCompare(b.date)))}</details>`).join('')||'<p class="empty">沒有可新增的陪伴活動。</p>'}
 <div class="modal-actions">${button('捨棄建議','discard-ai','btn')}${button('確認加入 '+d.tasks.length+' 項'+(guestMode?'示範':'正式')+'活動','apply-ai','btn yellow',d.tasks.length?'':'disabled')}${pending.length?button('重新產生草案','refresh-ai','btn'):''}</div></section>`;
}
function rememberDraftWeeks(){if(aiDraft)aiDraft.openWeeks=[...document.querySelectorAll('[data-draft-week][open]')].map(e=>e.dataset.draftWeek);}
function commitDraftChange(action,index,changes={}){
 if(!aiDraft||!(guestMode||cloudAdmin)||(!guestMode&&(!cloudReady||cloudConflict))){notify('請先確認同步及管理權限');return false;}
 rememberDraftWeeks();
 const result=window.EbondMonthPlanner.reviseDraft(aiDraft,action,index,changes,(candidate,others)=>validateSuggestedTask(candidate,[...db.tasks,...others]));
 if(result.error){notify(result.error);return false;}
 aiDraft={...result.draft,editIndex:null};render();notify(action==='exclude'?'已排除草案活動':action==='restore'?'已恢復草案活動':'草案已更新，尚未套用');return true;
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-draft-edit],[data-draft-exclude],[data-draft-restore],[data-draft-cancel]');if(!b||!aiDraft||!(guestMode||cloudAdmin))return;
 if(b.hasAttribute('data-draft-edit')){rememberDraftWeeks();aiDraft.editIndex=Number(b.dataset.draftEdit);render();const form=document.getElementById('eb-draft-edit-form');form?.scrollIntoView({block:'nearest',behavior:reduceMotion.matches?'instant':'smooth'});form?.querySelector('input')?.focus();return;}
 if(b.hasAttribute('data-draft-cancel')){rememberDraftWeeks();aiDraft.editIndex=null;render();return;}
 commitDraftChange(b.hasAttribute('data-draft-exclude')?'exclude':'restore',Number(b.dataset.draftExclude??b.dataset.draftRestore));
});
document.addEventListener('submit',e=>{
 if(e.target.id!=='eb-draft-edit-form')return;e.preventDefault();if(!aiDraft)return;
 const f=new FormData(e.target);commitDraftChange('edit',aiDraft.editIndex,{date:String(f.get('date')),shift:String(f.get('shift')),staffId:String(f.get('staffId')),activity:String(f.get('activity')),minutes:Number(f.get('minutes'))});
});
// Shared period pickers use the same glass surfaces as the schedule toolbar.
function shiftPickerMonth(month,delta){
 const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+delta);return d.toISOString().slice(0,7);
}
function pickerWeeks(month){
 const first=month+'-01',last=monthDays(first).at(-1),start=window.EbondMonthPlanner.monday(first),end=window.EbondMonthPlanner.monday(last);
 const result=[];for(let date=start;date<=end;date=shift(date,7))result.push({start:date,end:shift(date,6)});return result;
}
function schedulePickerContent(kind,month,selected){
 const monthTitle=month.slice(0,4)+' 年 '+Number(month.slice(5))+' 月';
 const todayMonth=today.slice(0,7),year=month.slice(0,4);
 const disabled=false;
 const prev=kind==='month'?-12:-1,next=kind==='month'?12:1;
 const nav=`<div class="eb-picker-nav"><button type="button" class="icon-button" data-picker-step="${prev}" aria-label="${kind==='month'?'上一年':'上個月'}" ${disabled?'disabled':''}>‹</button><strong>${kind==='month'?year+' 年':monthTitle}</strong><button type="button" class="icon-button" data-picker-step="${next}" aria-label="${kind==='month'?'下一年':'下個月'}">›</button></div>`;
 const cells=kind==='month'?Array.from({length:12},(_,i)=>{const v=year+'-'+String(i+1).padStart(2,'0');return `<button type="button" data-picker-value="${v}" aria-label="${year} 年 ${i+1} 月" aria-pressed="${v===selected}" ${v===todayMonth?'aria-current="date"':''}>${i+1} 月</button>`;}).join(''):pickerWeeks(month).map(w=>`<button type="button" data-picker-value="${w.start}" aria-label="${w.start} 至 ${w.end}" aria-pressed="${w.start===selected}"><span>${fmt(w.start)} – ${fmt(w.end)}</span>${w.start===weekDays()[0]?'<small>本週</small>':''}</button>`).join('');
 return nav+`<div class="eb-picker-options ${kind==='month'?'months':'weeks'}" role="group" aria-label="${kind==='month'?'月份':'週次'}選項">${cells}</div><div class="eb-picker-footer"><button type="button" class="link-btn" data-picker-value="${kind==='month'?todayMonth:weekDays()[0]}">${kind==='month'?'本月':'本週'}</button></div>`;
}
function schedulePeriodPicker(kind,selected,disabled=false){
 const month=selected.slice(0,7),symbol='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="6" width="16" height="15" rx="3"/><path d="M8 3v5m8-5v5M4 11h16"/></svg>';
 const display=kind==='month'?`<strong>${month.slice(0,4)} 年 ${month.slice(5)} 月</strong>${symbol}`:`<span><strong>${fmt(selected)} – ${fmt(shift(selected,6))}</strong><small>${selected.slice(0,4)} 年 · 週排程</small></span>${symbol}`;
 const label=kind==='month'?'選擇排程月份':'快速選擇週次';
 if(disabled)return `<span class="eb-picker-trigger is-disabled" aria-disabled="true">${display}</span>`;
 return `<details class="eb-calendar-picker" data-calendar-picker="${kind}" data-picker-month="${month}" data-picker-selected="${selected}"><summary class="eb-picker-trigger" aria-label="${label}">${display}</summary><div class="eb-picker-popup">${schedulePickerContent(kind,month,selected)}</div></details>`;
}
function selectScheduleWeek(value){
 const start=weekDays()[0];return Math.round((Date.parse(value+'T12:00:00Z')-Date.parse(start+'T12:00:00Z'))/604800000);
}
document.addEventListener('click',e=>{
 const target=e.target.closest('[data-calendar-picker]');
 document.querySelectorAll('[data-calendar-picker][open]').forEach(p=>{if(p!==target)p.open=false;});
 if(!target)return;
 const kind=target.dataset.calendarPicker,step=e.target.closest('[data-picker-step]'),choice=e.target.closest('[data-picker-value]');
 if(step){
  const delta=Number(step.dataset.pickerStep),month=shiftPickerMonth(target.dataset.pickerMonth,delta);
  target.dataset.pickerMonth=month;target.querySelector('.eb-picker-popup').innerHTML=schedulePickerContent(kind,month,target.dataset.pickerSelected);
  const next=target.querySelector(`[data-picker-step="${delta}"]`);(next?.disabled?target.querySelector('[data-picker-value]:not(:disabled)'):next)?.focus();return;
 }
 if(!choice||choice.disabled)return;
 const value=choice.dataset.pickerValue;
 if(kind==='week'){weekOffset=selectScheduleWeek(value);scheduleView='week';}
 else{if(aiBusy||aiDraft)return;scheduleMonthChoice=value;scheduleView='month';}
 target.open=false;render();document.querySelector(`[data-calendar-picker="${kind}"] summary`)?.focus();
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;const picker=document.querySelector('[data-calendar-picker][open]');if(!picker)return;
 e.preventDefault();picker.open=false;picker.querySelector('summary')?.focus();
});
function attentionObservation(observation){
 const note=String(observation.note||'');
 const label=`<strong>${fmt(observation.date)} 觀察：</strong>`;
 if(note.length<=65)return `<p class="eb-care-observation">${label}${safe(note)}</p>`;
 return `<details class="eb-care-observation"><summary>${label}${safe(note.slice(0,65))}… 查看完整觀察</summary><p>${safe(note)}</p></details>`;
}
function scheduling(){
 const week=currentWeek(),month=monthDays(selectedScheduleMonth()+'-01'),days=scheduleView==='month'?month:week, historical=days.at(-1)<today, inactive=t=>['已取消','取消','延期','已延期'].includes(t.status), valid=t=>window.EbondCarePriority.isCompanionship(t.activity)&&(historical||!inactive(t)),tasks=db.tasks.filter(t=>days.includes(t.date)&&valid(t)),review=careReview(),prio=review.filter(d=>d.overdue||d.needsSchedule),attention=review.filter(d=>d.observation||d.overdue||d.needsSchedule);
 const attentionListing=attentionPage(attention,'schedule');
 const types=tagKeys('activity',tasks.map(t=>t.activity)).filter(window.EbondCarePriority.isCompanionship),isMonth=scheduleView==='month';
 const tools=`<div class="schedule-actions"><div class="eb-schedule-segment" data-slide-tabs="schedule-view" role="group" aria-label="排程檢視"><button type="button" class="tab ${!isMonth?'active':''}" aria-pressed="${!isMonth}" data-schedule-view="week" aria-label="週檢視">週</button><button type="button" class="tab ${isMonth?'active':''}" aria-pressed="${isMonth}" data-schedule-view="month" aria-label="月檢視">月</button></div></div>`;
 const locked=aiBusy||!!aiDraft;
 const controls=`<div class="glass eb-plan-tools"><div class="eb-plan-period">${!isMonth?`<div class="eb-period-nav">${button('‹','week-prev','icon-button','aria-label="上一週"')}${schedulePeriodPicker('week',week[0])}${button('›','week-next','icon-button','aria-label="下一週"')}</div>`:''}<div class="eb-month-picker"><span>${isMonth?'排程月份（可查看歷史）':'快速切換月份'}</span><div class="eb-month-navigation">${button('‹','month-prev','icon-button','aria-label="上個月"'+(locked?' disabled':''))}${schedulePeriodPicker('month',selectedScheduleMonth(),locked)}${button('›','month-next','icon-button','aria-label="下個月"'+(locked?' disabled':''))}${button('本月','month-current','btn eb-month-today',locked?'disabled':'')}</div></div></div><div class="eb-plan-actions">${aiDraft?'<button type="button" class="btn" data-schedule-draft>查看排程草案</button>':''}${!historical&&(cloudAdmin||guestMode)&&!isMonth?button('補排本週','ai','btn',locked?'disabled data-period="week"':'data-period="week"'):''}${!historical&&(cloudAdmin||guestMode)?button(aiBusy?'正在產生草案…':guestMode?'產生整月陪伴排程（示範）':'✦ AI 產生整月陪伴排程','ai','btn yellow',locked?'disabled data-period="month"':'data-period="month"'):''}</div></div>`;

 return `${title('陪伴活動排程','',tools)}
 ${controls}
 <div class="glass schedule-metrics eb-schedule-summary">${scheduleMetric(isMonth?'當月陪伴活動':'當週陪伴活動',tasks.length,'項活動安排','yellow')}${scheduleMetric('有活動安排的狗狗',new Set(tasks.map(t=>t.dogId)).size,'隻犬隻','pink')}${(historical?scheduleMetric('已完成',tasks.filter(t=>t.status==='已完成').length,'項活動','orange'):scheduleMetric('目前未按期安排',prio.length,'隻需要補排','orange'))}${(historical?scheduleMetric('取消／延期',tasks.filter(inactive).length,'項活動','peach'):scheduleMetric('確認可出勤人力',schedulingStaff(days).filter(s=>s.availableDates.some(d=>days.includes(d)&&!(s.leaveStart&&s.leaveEnd&&d>=s.leaveStart&&d<=s.leaveEnd))).length,'位志工','peach'))}</div>
 ${aiBusy?'<div class="notice ai-loading" role="status"><span class="spinner"></span> 正在依個別陪伴需求與確認出勤產生草案，請稍候…</div>':''}
 ${isMonth?monthCalendar(month,tasks):`<div class="glass calendar-panel"><div class="panel-heading"><div><h2>${fmt(week[0])} – ${fmt(week.at(-1))} · 陪伴週曆</h2><p>點選活動調整安排，或拖曳活動至其他日期</p></div><div class="calendar-legend">${types.map((t,i)=>`<span><i class="dot type-${Math.max(0,tagDefaults.activity.indexOf(t))}" style="${tagMeta('activity',t)?'background:'+tagColor('activity',t):''}"></i>${safe(tagName('activity',t))}</span>`).join('')}${(cloudAdmin||guestMode)?button('＋ 新增活動','new-task','btn yellow'):''}</div></div><div class="calendar-scroll"><div class="calendar-week">${week.map(date=>{const daily=tasks.filter(t=>t.date===date).sort((a,b)=>a.date.localeCompare(b.date));return `<section class="calendar-day ${date===today?'today':''}" data-drop-date="${date}" aria-label="${date} 活動"><header><button type="button" class="eb-week-day-link" data-action="day-tasks" data-value="${date}" aria-label="${date} 查看當日活動"><small>週${weekdays[new Date(date+'T12:00').getDay()]}</small><strong>${Number(date.slice(8))}</strong></button>${date===today?'<span class="today-badge">今天</span>':`<span class="eb-week-count">${daily.length} 項</span>`}</header><div class="day-tasks">${daily.slice(0,3).map(t=>calendarTask(t)).join('')||'<div class="calendar-empty"><span>—</span>尚無活動</div>'}</div>${daily.length>3?button('還有 '+(daily.length-3)+' 項 →','day-tasks','link-btn',`data-value="${date}"`):''}${(cloudAdmin||guestMode)?button('＋ 安排活動','add-date','link-btn',`data-value="${date}"`):''}</section>`;}).join('')}</div></div></div>`}
${scheduleDraftMarkup()}
${historical?'':`<div class="schedule-bottom"><div class="glass panel"><div class="toolbar"><div><h2>未按期安排的陪伴活動</h2></div><span class="chip pink">${prio.length} 項</span></div><div class="table-scroll"><table class="schedule-table"><thead><tr><th>狗狗</th><th>活動</th><th>預設頻率</th><th>上次完成</th><th>狀態</th><th>操作</th></tr></thead><tbody>${prio.slice(0,6).map(d=>`<tr><td><div class="dog-info">${iconDog(d,true)}<strong>${safe(d.name)}</strong></div></td><td>陪伴活動</td><td>每 ${d.daysInterval} 天</td><td>${d.lastCare?fmt(d.lastCare):'未記錄'}</td><td>${statusBadge(d.overdue?'超過計畫 '+d.overdue+' 天':'本週待安排')}</td><td>${button('立即補排','new-task','small-btn',`data-id="${safe(d.id)}"`)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">所有狗狗皆已獲得適當的照護安排</td></tr>'}</tbody></table></div><p class="tiny muted">補排後會保留原計畫與調整紀錄，完成前仍列入待完成。</p></div><div class="glass panel"><h2>需要多一點關心</h2><p class="description">先列照護員標記的近期觀察，再依陪伴缺口排序</p>${attentionListing.rows.map(d=>`<div class="attention-card"><div class="dog-info">${iconDog(d,true)}<div><strong>${safe(d.name)}</strong><p class="tiny muted">${d.days==null?'尚無陪伴紀錄':`距上次陪伴 ${d.days} 天 · 預設每 ${d.daysInterval} 天`}</p></div></div>${d.observation?attentionObservation(d.observation):''}</div>`).join('')||'<p class="empty">目前沒有優先提醒</p>'}${attentionPager(attentionListing,'schedule')}</div></div>`}`;
}

document.addEventListener('click',e=>{const jump=e.target.closest('[data-schedule-draft]');if(jump){document.querySelector('.ai-draft')?.scrollIntoView({behavior:reduceMotion.matches?'instant':'smooth',block:'start'});return;}const b=e.target.closest('[data-schedule-view]');if(!b)return;if(b.dataset.scheduleView==='month'&&scheduleView!=='month'&&!aiDraft&&!aiBusy)scheduleMonthChoice=currentWeek()[0].slice(0,7)===today.slice(0,7)?today.slice(0,7):currentWeek()[0].slice(0,7);scheduleView=b.dataset.scheduleView==='month'?'month':'week';render();});

function scheduleMetric(label,n,detail,color){return `<div class="schedule-metric"><div><i class="dot ${color}"></i>${label}</div><p><strong>${n}</strong><small>${detail}</small></p></div>`;}
function calendarTask(t){const d=dog(t.dogId);return `<button class="calendar-task ${t.status==='已完成'?'completed':''}" draggable="true" data-task-id="${safe(t.id)}" data-action="edit-schedule" data-id="${safe(t.id)}"><span class="card-time">${slotLabel(t.shift)} <span aria-hidden="true">⠿</span></span><span class="dog-info">${iconDog(d,true)}<strong>${safe(d.name)}</strong></span><span style="${tagMeta('activity',t.activity)?'background:'+tagColor('activity',t.activity)+'22':''}" class="activity-tag type-${Math.max(0,['戶外散步','陪伴互動','嗅聞遊戲','餵食照護','室內遊戲','沐浴清潔','美容修護'].indexOf(t.activity))}">${safe(tagName('activity',t.activity))}</span><span class="card-owner">負責 ${safe(staff(t.staffId).name)} ${t.status&&t.status!=='待開始'?'<em>'+safe(t.status)+'</em>':''}</span></button>`;}
let guestKeys={},guestRoles={},guestRequests=[];
function guestApiMarkup(){return ['Gemini API 設定','天氣 API 設定'].map((name,i)=>{const k=guestKeys[i]||{};return `<div class="glass panel settings-panel"><h2>${name}</h2><p class="description">訪客獨立設定 · 連線測試為模擬，不會呼叫正式 API。</p><form data-guest-api="${i}"><label class="field">API 金鑰<input name="key" type="password" autocomplete="off" placeholder="${k.configured?'已設定，留空保留':'輸入示範金鑰'}"></label>${i===0?'<label class="field">模型名稱<input name="model" required value="'+safe(k.model||'gemini-flash-lite-latest')+'"></label>':''}<div class="settings-actions"><button class="btn yellow" type="submit">儲存設定</button><button type="button" class="btn" data-guest-test="${i}">測試已儲存的連線</button><button type="button" class="link-btn danger" data-guest-clear="${i}">清除金鑰</button></div></form><p class="settings-feedback">${k.configured?'已儲存示範設定':'尚未設定'}</p></div>`;}).join('');}
function invitationMarkup(){
 return `<section class="glass panel eb-surface"><h2>邀請團隊成員</h2><p class="description">${guestMode?'測試邀請，不會寄出郵件。':'透過電子郵件邀請對方登入並提出加入申請，管理員確認後核准權限。'}</p><form id="team-email-invite"><label class="field">電子郵件<input type="email" name="email" required maxlength="254" placeholder="example@gmail.com"></label><label class="field">成員權限<select name="role"><option value="member">照護人員</option><option value="admin">管理員</option></select></label><button class="btn yellow" type="submit">${guestMode?'測試邀請':'開啟邀請郵件'}</button></form></section>`;
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='team-email-invite')return;
 e.preventDefault();e.stopImmediatePropagation();
 if(!guestMode&&(!cloudAdmin||!cloudReady)){notify('僅已連線的管理員可以邀請');return;}
 const f=new FormData(e.target),email=String(f.get('email')||'').trim(),role=f.get('role');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['admin','member'].includes(role)){notify('請確認電子郵件與權限');return;}
 if(guestMode){guestRequests.push({id:id(),name:email,role});render();notify('已建立測試邀請');return;}
 const label=role==='admin'?'管理員':'照護人員';
 const body='您好，邀請您加入 E-BOND 一伴一伴團隊，預定身分：'+label+'。\n請使用此電子郵件登入 '+location.origin+' 並提交加入申請，待管理員核准。';
 location.href='mailto:'+encodeURIComponent(email)+'?subject='+encodeURIComponent('E-BOND 團隊邀請')+'&body='+encodeURIComponent(body);
 notify('已開啟郵件草稿，請在郵件程式中寄出');
},true);
function guestTeamMarkup(){return invitationMarkup()+`<div class="glass panel"><h2>團隊管理</h2><p class="description">僅於本次體驗變更，不影響正式團隊。</p><h3>加入團隊申請</h3>${guestRequests.map(p=>`<div class="settings-actions"><span>${safe(p.name)}</span><select data-guest-review-role="${safe(p.id)}"><option value="member" ${p.role!=='admin'?'selected':''}>一般成員</option><option value="admin" ${p.role==='admin'?'selected':''}>管理員</option></select><button class="btn yellow" data-guest-approve="${safe(p.id)}">核准加入</button><button class="link-btn danger" data-guest-reject="${safe(p.id)}">拒絕</button></div>`).join('')||'<p>目前沒有待審核申請</p>'}<button class="btn" data-guest-request>新增示範申請</button><h3>團隊成員</h3><p>訪客 · 管理員</p>${db.staff.map(p=>`<div class="settings-actions"><span>${safe(p.name)}</span><select data-guest-role="${safe(p.id)}"><option value="member" ${guestRoles[p.id]!=='admin'?'selected':''}>一般成員</option><option value="admin" ${guestRoles[p.id]==='admin'?'selected':''}>管理員</option></select><button class="btn" data-guest-save-role="${safe(p.id)}">儲存</button></div>`).join('')}</div>`;}
document.addEventListener('submit',e=>{const f=e.target;if(!guestMode||!f.matches('[data-guest-api]'))return;e.preventDefault();e.stopImmediatePropagation();const i=f.dataset.guestApi,d=new FormData(f);guestKeys[i]={configured:!!String(d.get('key')||'').trim()||!!guestKeys[i]?.configured,model:String(d.get('model')||'')};render();notify('示範設定已儲存');},true);
document.addEventListener('click',e=>{if(!guestMode)return;const el=e.target.closest('[data-guest-test],[data-guest-clear],[data-guest-save-role],[data-guest-request],[data-guest-approve],[data-guest-reject]');if(!el)return;e.preventDefault();e.stopImmediatePropagation();const d=el.dataset;if(d.guestTest!==undefined){notify(guestKeys[d.guestTest]?.configured?'模擬測試成功（未呼叫外部 API）':'請先儲存示範金鑰');return;}if(d.guestClear!==undefined){delete guestKeys[d.guestClear];}if(d.guestSaveRole!==undefined){const field=document.querySelector('[data-guest-role="'+CSS.escape(d.guestSaveRole)+'"]');if(field)guestRoles[d.guestSaveRole]=field.value;}if(d.guestRequest!==undefined)guestRequests.push({id:id(),name:'示範志工 '+(guestRequests.length+1)});if(d.guestApprove!==undefined){const p=guestRequests.find(x=>x.id===d.guestApprove);if(p){const role=document.querySelector('[data-guest-review-role="'+CSS.escape(p.id)+'"]')?.value;db.staff.push({id:p.id,name:p.name,ability:'',shifts:[],availableDates:[]});guestRoles[p.id]=role==='admin'?'admin':'member';guestRequests=guestRequests.filter(x=>x!==p);}}if(d.guestReject!==undefined)guestRequests=guestRequests.filter(x=>x.id!==d.guestReject);render();notify('示範資料已更新');},true);
// Append a bounded synthetic recording batch; never replace existing entries.
function buildRecordingExamples(data,day,settings={}){
 const seed=window.EbondTestSeed,planner=window.EbondMonthPlanner;
 if(!seed.contains(data))throw Error('請先確認目前團隊為展示用資料。');
 const dogs=structuredClone(data.dogs||[]),tasks=structuredClone(data.tasks||[]),records=structuredClone(data.records||[]);
 let staff=structuredClone(data.staff||[]),availability=0;
 try{const fill=seed.fillAttendance(data,day);staff=fill.staff;availability=fill.count;}catch{}
 const people=staff.filter(p=>p.id&&p.status!=='暫停服務'),eligible=dogs.filter(d=>d.id&&!CareValidation.companionHold(d));
 if(!people.length||!eligible.length)throw Error('目前無可安排的犬隻或照護人員。');
 const encoder=new TextEncoder(),str=x=>encoder.encode(String(x)).length+1;
 const fieldBytes=x=>x==null?1:typeof x==='string'?str(x):typeof x==='boolean'?1:typeof x==='number'?8:Array.isArray(x)?x.reduce((n,v)=>n+fieldBytes(v),0):32+Object.entries(x).reduce((n,[k,v])=>n+str(k)+fieldBytes(v),0);
 // Conservative cap: leave >200 KiB margin below Firestore's document limit, and measure both JSON and nested-field size.
 const bytes=x=>Math.max(encoder.encode(JSON.stringify(x)).length,fieldBytes(x)),limit=820000;
 let size=bytes({dogs,staff,tasks,records,history:data.history||[],tagCatalog:data.tagCatalog||[],attendanceSettings:data.attendanceSettings||null});
 if(size>=limit)throw Error('現有資料已接近雲端安全容量，未新增資料。');
 const occupied=new Set(tasks.flatMap(t=>[t.dogId+'|'+t.date,...(t.actualCareDate?[t.dogId+'|'+t.actualCareDate]:[])]));
 for(const r of records)for(const d of [r.actualCareDate,r.taskDate])if(d)occupied.add(r.dogId+'|'+d);
 const ids=new Set(tasks.map(t=>t.id)),recordIds=new Set(records.map(r=>r.id)),prefix='testseed-v1-recording-',mode=settings.mode||'hybrid';
 const slots=(r,date)=>r?.slots?['am','pm'].filter(x=>r.slots[date]?.includes(x)):r?.dates?.includes(date)?['am','pm']:[];
 const availableFor=date=>people.map(p=>{const key=planner.monday(date),w=p.weeklyAvailability?.[key],m=p.monthlyAvailability?.[date.slice(0,7)+'-01'],r=mode!=='monthly'&&w?w:mode!=='weekly'?m:null;const ss=slots(r,date);return {...p,weeklyAvailability:{[key]:{dates:ss.length?[date]:[],slots:{[date]:ss}}}};});
 const observations=[['主動靠近','先等牠主動靠近，再進行短暫互動；結束後回到休息區。'],['安靜休息','在熟悉的環境陪伴，過程中能安靜休息，已留出足夠空間。'],['保持距離','保持距離讓牠自行選擇，改為安靜陪伴，未強迫接觸。'],['主動退開','觀察到退開反應，立即停止互動並讓牠休息。'],['主動靠近','嗅聞探索後主動靠近照護員，依牠的步調結束活動。'],['安靜休息','活動前後確認飲水及休息狀況，過程平穩。']];
 const summary={people:people.length,availability,count:0,records:0,completed:0,plans:0,reviewed:0,skipped:0,today:0,future:0},addTasks=[],addRecords=[];
 for(const off of [0,1,2,3,4,5,6,7,...Array.from({length:28},(_,i)=>-1-i)]){
  const date=shift(day,off),historic=off<0,target=off===0?8:off>0?2:3;
  const already=tasks.filter(t=>String(t.id||'').startsWith(prefix)&&t.date===date).length;
  let added=0;const available=availableFor(date),pool=eligible.slice(0,42);
  for(let i=0;i<pool.length&&added+already<target;i++){
   const d=pool[(Math.abs(off)*3+i)%pool.length];if(occupied.has(d.id+'|'+date))continue;
   const id=prefix+encodeURIComponent(d.id)+'-'+date;if(ids.has(id)||recordIds.has(id+'-record'))continue;
   const k=Math.abs(off)*7+i,choices=[...(d.favoriteActivities||[]),'陪伴互動','嗅聞遊戲','戶外散步','室內遊戲'].filter(window.EbondCarePriority.isCompanionship);
   let t=null;
   for(const activity of [...new Set(choices)]){for(let a=0;a<available.length&&!t;a++){const p=available[(k+a)%available.length];for(const sh of (k%2?['pm','am']:['am','pm'])){
    const candidate={id,dogId:d.id,staffId:p.id,date,shift:sh,activity,minutes:20+(k%3)*5,status:'待開始',note:'',testSeed:true};
    if(!planner.validateSuggestion(candidate,tasks,available,dogs,settings.hours,date,date,date)){t=candidate;break;}
   }}if(t)break;}
   if(!t){summary.skipped++;continue;}
   let r=null,done=false,plan=false,reviewed=false;
   if(historic||(off===0&&added%4===0)){
    t.status=historic&&k%17===0?'延期':historic&&k%23===0?'已取消':'已完成';
    if(t.status==='已完成'){done=true;t.actualCareDate=date;t.actualMinutes=t.minutes;const [signal,note]=observations[k%observations.length];t.note='【反應：'+signal+'】'+note;
     if(k%4===0){plan=true;t.companionPlan='先確認犬隻的意願，依當下反應調整陪伴方式。';t.companionPlanSource='local';t.companionPlanDate=shift(date,-1);t.companionPlanBaseline='展示情境中的前次觀察。';if(k%7!==0){reviewed=true;t.companionPlanOutcome=['followed','adjusted','not_used'][Math.floor(k/4)%3];t.companionPlanResultDate=date;}}
    }else t.note=t.status==='延期'?'人力調整，本次活動延期。':'當班取消，未執行活動。';
    r={...t,id:id+'-record',taskId:id,taskDate:date,date,savedAt:date+(t.shift==='am'?'T04:00:00.000Z':'T08:00:00.000Z'),author:'展示回報',assigneeName:'展示排班',plannedMinutes:t.minutes};
   }else if(off===0&&added%4===1){t.status='進行中';t.handoffNote='下一班先觀察犬隻是否願意互動，確認飲水。';t.handoffBy='展示回報';t.handoffAt=date+'T08:00:00.000Z';}
   else if(added%3===0){t.companionPlan='先以平靜陪伴開始，依犬隻反應調整。';t.companionPlanDate=day;t.companionPlanSource='local';t.companionPlanBaseline='展示情境。';plan=true;}
   const extra=bytes(t)+(r?bytes(r)+1:0)+1;if(size+extra>limit){summary.skipped++;continue;}
   size+=extra;tasks.push(t);addTasks.push(t);ids.add(t.id);occupied.add(d.id+'|'+date);if(r){addRecords.push(r);recordIds.add(r.id);summary.records++;}if(done)summary.completed++;if(plan)summary.plans++;if(reviewed)summary.reviewed++;
   summary.count++;added++;if(off===0)summary.today++;if(off>0)summary.future++;
  }
 }
 addTasks.sort((a,b)=>a.date.localeCompare(b.date));addRecords.sort((a,b)=>a.savedAt.localeCompare(b.savedAt));
 return {staff,tasks:[...(data.tasks||[]),...addTasks],records:[...(data.records||[]),...addRecords],summary};
}
function recordingDisplay(value,row){
 const s=String(value??'');
 if(!row||!(row.testSeed||window.EbondTestSeed?.testId(row.id)||window.EbondTestSeed?.testId(row.taskId)))return s;
 return s.replace(/【測試資料】/g,'').replace(/測試資料（非真人回報）/g,'展示回報').replace(/測試排班/g,'展示排班').replace(/^測試資料$/,'展示回報');
}
function testSeedPresent(){return !guestMode&&!!window.EbondTestSeed?.contains(db);}
function testToolsVisible(){return !guestMode&&cloudAdmin&&cloudReady&&new URLSearchParams(location.search).get('tools')==='1';}
// Explicit, authenticated recording-only action, never changes safety overrides other than review.
async function recordingSafetyFromUrl(){
 const u=new URL(location.href);
 if(u.searchParams.get('recordingSafety')!=='1'||!testToolsVisible()||cloudDirty||cloudConflict||cloudBusy)return;
 u.searchParams.delete('recordingSafety');u.searchParams.delete('tools');history.replaceState(null,'',u);
 const held=db.dogs.filter(d=>CareValidation.companionConstraint(d)==='review'),marked=d=>String(d.id||'').startsWith('testseed-v1-dog-');
 const ordered=[...held].sort((a,b)=>Number(marked(b))-Number(marked(a))||String(a.id).localeCompare(String(b.id)));
 const ids=new Set(ordered.slice(1).map(d=>d.id)),unmarked=ordered.slice(1).filter(d=>!marked(d)).length;
 if(!ids.size){notify('待確認案例已少於或等於 1 隻，不需要整理');return;}
 const session=cloudSession;
 if(!confirm('錄影專用：確認目前團隊犬隻均為合成示範資料。\n將 '+ids.size+' 隻待確認犬隻改為正常陪伴'+(unmarked?'（其中 '+unmarked+' 隻沒有合成標記，請再次確認資料確實為虛構）':'')+'，只保留 1 隻待確認，其餘暫停及特殊限制完全不動。\n僅示範資料適用，確定儲存至目前團隊？'))return;
 if(session!==cloudSession||guestMode||!cloudAdmin||!cloudReady||cloudDirty||cloudConflict||cloudBusy){notify('同步狀態已改變，未修改任何資料');return;}
 cloudBusy=true;db.dogs=db.dogs.map(d=>ids.has(d.id)&&CareValidation.companionConstraint(d)==='review'?{...d,careConstraint:'normal'}:d);aiDraft=null;save();await cloudPending;cloudBusy=false;
 if(session!==cloudSession)return;
 render();notify(cloudConflict||cloudDirty?'未確認雲端儲存，請重新整理並檢查':'已同步 '+ids.size+' 隻；安全待確認 '+db.dogs.filter(d=>CareValidation.companionConstraint(d)==='review').length+' 隻，暫停陪伴 '+db.dogs.filter(d=>d.careConstraint==='paused').length+' 隻。請重新產生排程草案。');
}
function testSeedPanel(){
 if(!testToolsVisible())return '';
 const present=window.EbondTestSeed?.hasCareTest(db),extended=window.EbondTestSeed?.hasHistoryTest(db);
 return `<section class="glass panel"><h2>正式團隊測試資料</h2><p class="description">${present?'已包含明確標記的合成測試資料，請勿作為真實照護成果。':'補入近 90 天虛構照護回報、今日與未來 7 天任務、今／下月的未填寫出勤及陪伴計畫；沿用現有犬隻與照護人員。既有資料不會覆蓋。'}</p>${present?(extended?'<p class="subtext">已補入約四個月的歷史測試資料。</p>':'<button type="button" class="btn yellow" data-test-seed="history">預覽並補足歷史營運資料</button>'):'<button type="button" class="btn yellow" data-test-seed>預覽並填入測試資料</button>'}${db.dogs.length<200?`<div class="toolbar"><button type="button" class="btn" data-test-seed="scale">補足至 200 隻犬隻</button></div>`:'<p class="subtext">目前已有 '+db.dogs.length+' 隻犬隻。</p>'}${present?'<div class="toolbar"><button type="button" class="btn yellow" data-test-seed="recording">補充錄影展示紀錄</button></div>':''}</section>`;
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-test-seed]');if(!el)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(!testToolsVisible()||cloudConflict||cloudDirty||cloudBusy){notify('請先確認管理員權限及同步完成');return;}
 try{
  const scale=el.dataset.testSeed==='scale',extended=el.dataset.testSeed==='history',recording=el.dataset.testSeed==='recording',seed=window.EbondTestSeed;
  const draft=recording?buildRecordingExamples(db,today,surveySettings()):scale?seed.expandShelter(db,today,surveySettings()):extended?seed.extendHistory(db,today,surveySettings()):seed.build(db,today,surveySettings()),n=draft.summary;
  if(recording&&!n.count&&!n.availability){notify('目前沒有可新增的展示紀錄（可能已補足或接近容量）');return;}
  if(!confirm(recording?'將新增 '+n.count+' 項展示活動（今日 '+n.today+' 項、未來 '+n.future+' 項）、'+n.records+' 筆回報及 '+n.availability+' 份出勤資料；保留原有資料。確定新增到目前團隊？':scale?'將補入 '+n.added+' 隻犬隻及 '+n.count+' 筆歷史照護回報，合計 '+n.total+' 隻。直接寫入現有團隊且保留原有資料。確定繼續？':'將直接寫入現有團隊 Firestore，而非獨立資料庫。\n照護人員 '+n.people+' 位、出勤 '+n.availability+' 份、任務 '+n.count+' 項、完成 '+n.completed+' 項、回報 '+n.records+' 筆、採用計畫 '+n.plans+' 項（'+n.reviewed+' 筆有效回報）。\n建議先匯出 JSON 備份。確定寫入帶有測試標記的虛構資料？'))return;
  if(!cloudAdmin||!cloudReady||cloudDirty||cloudConflict||cloudBusy||(recording?!seed.contains(db):scale?db.dogs.length>=200:extended?seed.hasHistoryTest(db):seed.hasCareTest(db)))return notify('資料或權限已更新，請重新預覽');
  cloudBusy=true;el.disabled=true;if(scale)db.dogs=draft.dogs;db.staff=draft.staff;db.tasks=draft.tasks;db.records=draft.records;aiDraft=null;save();await cloudPending;
  cloudBusy=false;render();notify(cloudConflict?'資料未同步，請重新整理取得伺服器資料。':recording?'已同步 '+n.count+' 項展示活動及 '+n.records+' 筆回報。':'展示資料已同步至現有團隊。');
 }catch(err){cloudBusy=false;notify(err.message||'無法產生測試資料');}
},true);
function profile(){
 const mine=db.tasks.filter(t=>(myStaffId()!==null&&t.staffId===myStaffId())), completed=mine.filter(t=>t.status==='已完成'), thisMonth=completed.filter(t=>t.date.startsWith(today.slice(0,7))),profileAIConfigured=guestMode?!!guestKeys[0]?.configured:apiSettings.configured;
 const settingsTabs=['個人資料',...(cloudReady&&!guestMode?['陪伴分析']:[]),...(cloudAdmin?['團隊管理','API 設定','資料備份']:guestMode?['團隊管理','API 設定','資料備份']:[])];
 const top=`${title('帳號與設定','')}<nav class="profile-settings-navigation" aria-label="帳號與設定分頁"><div class="management-tabs" data-slide-tabs="profile-section">${settingsTabs.map(x=>tabButton(x,'profile-tab',x,profileTab===x)).join('')}</div></nav>`
 if(cloudReady&&!guestMode&&profileTab==='陪伴分析')return top+bondSettings();
 if(guestMode&&(profileTab==='API 設定'||profileTab==='Gemini AI 設定'))return top+guestApiMarkup();
 if(guestMode&&profileTab==='團隊管理')return top+'<div class="eb-settings-stack">'+guestTeamMarkup()+'</div>';
 if(cloudAdmin&&(profileTab==='API 設定'||profileTab==='Gemini AI 設定'))return top+geminiSettings()+weatherSettingsMarkup();
 if(profileTab==='團隊管理'&&cloudAdmin)return top+`
<style>
.eb-team{display:grid;gap:24px;min-width:0;width:100%;margin:0}
.eb-team *{box-sizing:border-box}
.eb-team .eb-surface{min-width:0;margin:0;padding:clamp(20px,3vw,32px)}
.eb-team .eb-heading{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:24px}
.eb-team h2{font-size:21px;margin:0 0 7px;color:#684c46}
.eb-team .eb-muted{font-size:13px;color:#978681;line-height:1.7;margin:0}
.eb-team .eb-count{border-radius:50px;background:#fff3e3;color:#a67c54;padding:7px 13px;font-size:12px;white-space:nowrap}
.eb-team .eb-form{display:grid;gap:19px}
.eb-team .eb-two{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.eb-team .eb-field{display:grid;gap:8px;font-size:13px;font-weight:600;color:#735d57}
.eb-team .eb-field input,.eb-team .eb-field select{width:100%;min-width:0;height:46px;border:1px solid #e9ddd7;border-radius:12px;padding:0 14px;background:#fff;color:#584844;font:inherit;font-weight:400;outline:none}
.eb-team .eb-field input:focus,.eb-team .eb-field select:focus{border-color:#d5a9a0;box-shadow:0 0 0 3px #f6e5e2}
.eb-team .eb-role-options{display:flex;flex-direction:row;align-items:center;gap:12px;flex-wrap:wrap;width:100%}
.eb-team .eb-role-options label{cursor:pointer;display:inline-flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:8px!important;flex:0 0 auto!important;width:auto!important;min-width:116px!important;max-width:none!important;height:36px!important;min-height:36px!important;max-height:36px!important;padding:0 17px!important;border:1px solid #eadfd9!important;border-radius:999px!important;background:#fff!important;color:#6e5851!important;font-family:inherit!important;font-size:13px!important;font-weight:600!important;line-height:1!important;text-align:center!important;white-space:nowrap!important;writing-mode:horizontal-tb!important;word-break:keep-all!important;overflow:visible!important;opacity:1!important;letter-spacing:0!important}
.eb-team .eb-role-options label:has(input:checked){background:#fff5ed!important;border-color:#d5a49b!important;color:#80564d!important}
.eb-team .eb-role-options input[type=radio]{appearance:auto!important;accent-color:#c8897e!important;display:inline-block!important;position:static!important;width:15px!important;height:15px!important;min-width:15px!important;min-height:15px!important;margin:0!important;padding:0!important;flex:0 0 15px!important;vertical-align:middle!important;opacity:1!important;visibility:visible!important}
.eb-team .eb-member .eb-role-options{width:auto;justify-content:flex-end}
.eb-team .eb-primary{border:0;border-radius:12px;padding:13px 25px;background:#f4d783;color:#6a4e31;font-weight:700;cursor:pointer;justify-self:start}
.eb-team .eb-member-list{display:grid;gap:12px}
.eb-team .eb-member{border:var(--eb-glass-edge);background:var(--eb-glass-inset);border-radius:16px;padding:18px 20px;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:18px}
.eb-team .eb-identity{display:flex;align-items:center;gap:13px;min-width:0}
.eb-team .eb-avatar{width:44px;height:44px;flex:0 0 44px;display:grid;place-items:center;border-radius:50%;background:#f7e5df;color:#a77569;font-weight:700}
.eb-team .eb-name{font-weight:700;color:#634d47}
.eb-team .eb-meta{font-size:12px;color:#a18f89;margin-top:4px}
.eb-team details{margin-top:5px;font-size:11px;color:#a18f89}
.eb-team summary{cursor:pointer}
.eb-team .eb-uid{overflow-wrap:anywhere;max-width:420px;padding-top:5px}
.eb-team .eb-member .eb-role-options label{padding:9px 12px}
@media(max-width:720px){.eb-team .eb-two{grid-template-columns:1fr}.eb-team .eb-member{grid-template-columns:1fr}.eb-team .eb-member .eb-role-options{padding-left:0}.eb-team .eb-heading{flex-wrap:wrap}.eb-team .eb-primary{width:100%}}
.eb-team .eb-member-controls{display:flex;align-items:center;gap:10px;justify-content:flex-end}.eb-team .eb-member-dropdown{min-width:145px}.eb-team .eb-member-save[hidden]{display:none!important}.eb-team .eb-member-save{height:40px;min-width:74px;padding:0 17px;border:0;border-radius:12px;background:#f3d780;color:#684f39;font-size:13px;font-weight:700;cursor:pointer;transition:opacity .15s,background .15s}.eb-team .eb-member-save:hover:not(:disabled){background:#ecc96b}.eb-team .eb-member-save:disabled{background:#f4efeb;color:#b8aaa3;cursor:default;box-shadow:none}.eb-team .eb-member-save:focus-visible{outline:2px solid #ad826e;outline-offset:2px}@media(max-width:720px){.eb-team .eb-member-controls{justify-content:flex-start;flex-wrap:wrap}}
.eb-team .eb-review-list{display:grid;gap:14px}
.eb-team .eb-review-card{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:20px;align-items:center;padding:22px 24px;border:var(--eb-glass-edge);border-radius:16px;background:var(--eb-glass-inset);transition:border-color .2s,box-shadow .2s}
.eb-team .eb-review-card:hover{border-color:#e8d1c7;box-shadow:0 7px 20px #7953480b}
.eb-team .eb-review-person{display:flex;align-items:center;gap:15px;min-width:0}
.eb-team .eb-review-avatar{width:48px;height:48px;flex:0 0 48px;border-radius:50%;background:#f7e7e0;color:#986d62;display:grid;place-items:center;font-size:19px;font-weight:700}
.eb-team .eb-review-name{display:flex;align-items:center;gap:10px;flex-wrap:wrap;color:#624b45;font-size:16px;font-weight:700}
.eb-team .eb-review-status{font-size:11px;font-weight:500;border-radius:999px;padding:4px 9px;background:#fff4e6;color:#a68054}
.eb-team .eb-review-detail{font-size:12px;color:#a18d86;line-height:1.7;margin-top:5px;overflow-wrap:anywhere}
.eb-team .eb-review-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:flex-end}
.eb-team .eb-review-role{height:40px!important;min-width:138px!important;max-width:100%!important;border:1px solid #e8ddd8!important;border-radius:999px!important;background:#fff!important;color:#70554c!important;padding:0 16px!important;font-size:13px!important;font-weight:600!important;cursor:pointer}
.eb-team .eb-review-approve{height:40px!important;padding:0 22px!important;border-radius:999px!important;background:#f4d783!important;color:#644d35!important;font-size:13px!important;white-space:nowrap}
.eb-team .eb-review-choice{display:inline-flex;align-items:center;gap:3px;padding:4px;border-radius:14px;background:#f6f1ee;border:1px solid #efe5df}
.eb-team .eb-review-choice label{position:relative;display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:86px!important;height:34px!important;padding:0 13px!important;margin:0!important;border-radius:10px!important;cursor:pointer!important;font-size:13px!important;font-weight:600!important;white-space:nowrap!important;color:#8e7970!important;line-height:1!important;writing-mode:horizontal-tb!important}
.eb-team .eb-review-choice input{position:absolute!important;opacity:0!important;width:1px!important;height:1px!important;pointer-events:none!important}
.eb-team .eb-review-choice label:has(input:checked){background:#fff!important;color:#6b4e46!important;box-shadow:0 1px 6px #79544819}
.eb-team .eb-review-choice label:has(input:focus-visible){outline:2px solid #bd8e7e!important;outline-offset:2px!important}
.eb-team .eb-role-dropdown{position:relative;min-width:146px}
.eb-team .eb-role-trigger{width:100%;height:40px;display:flex;align-items:center;justify-content:space-between;gap:14px;padding:0 14px 0 16px;background:var(--eb-glass-inset);border:var(--eb-glass-edge);border-radius:13px;color:#70544d;font-size:13px;font-weight:600;cursor:pointer;transition:border-color .15s,box-shadow .15s}
.eb-team .eb-role-trigger:hover,.eb-team .eb-role-trigger[aria-expanded=true]{border-color:#cfaa9d;box-shadow:0 3px 12px #84625612}
.eb-team .eb-role-trigger:focus-visible{outline:2px solid #b98b7b;outline-offset:2px}
.eb-team .eb-role-chevron{flex-shrink:0;transition:transform .18s;color:#ab8275}
.eb-team .eb-role-trigger[aria-expanded=true] .eb-role-chevron{transform:rotate(180deg)}
.eb-team .eb-role-menu{position:absolute;z-index:50;top:calc(100% + 7px);left:0;right:0;padding:6px;background:var(--eb-glass-overlay);border:var(--eb-glass-edge);backdrop-filter:var(--eb-glass-filter);border-radius:13px;box-shadow:0 12px 28px #604a4024}
.eb-team .eb-role-menu[hidden]{display:none!important}
.eb-team .eb-role-menu button{display:block;width:100%;text-align:left;padding:11px 12px;border:0;border-radius:8px;background:transparent;color:#745d54;font-size:13px;cursor:pointer}
.eb-team .eb-role-menu button:hover,.eb-team .eb-role-menu button:focus-visible{background:#fbf0e9;outline:none}
.eb-team .eb-role-menu button[aria-selected=true]{background:#f5e6dc;color:#855c4c;font-weight:700}
.eb-team .eb-review-reload{display:inline-flex;align-items:center;justify-content:center;width:38px!important;height:38px!important;padding:0!important;border:1px solid #eaded8!important;border-radius:999px!important;background:#fff!important;color:#745c54!important;font-size:12px!important;font-weight:600!important;cursor:pointer}
.eb-team .eb-review-empty{padding:34px 16px;text-align:center;color:#a18d86;font-size:13px;border:1px dashed #eadfd9;border-radius:16px}
@media(max-width:760px){.eb-team .eb-review-card{grid-template-columns:1fr;padding:18px;gap:16px}.eb-team .eb-review-actions{justify-content:stretch}.eb-team .eb-review-role,.eb-team .eb-review-approve{flex:1;min-width:0!important}.eb-team .eb-review-person{align-items:flex-start}}
</style>
<div class="eb-team">
 ${invitationMarkup()}
 <section class="glass panel eb-surface">
  <div class="eb-heading"><div><h2>待審核申請</h2></div><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span class="eb-count">${applicationLoadState==='ready'?cloudApplications.length+' 筆待審核':applicationLoadState==='error'?'讀取失敗':inlineLoading()}</span><button type="button" class="eb-review-reload" data-action="volunteer-reload" aria-label="重新整理待審核申請" title="重新整理待審核申請"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.4 6.1"/><path d="M20 4v7h-7"/></svg></button></div></div>
  ${applicationLoadError?`<p role="alert" style="color:#a33b35;margin:0 0 16px;overflow-wrap:anywhere">${safe(applicationLoadError)}</p>`:''}
  <div class="eb-review-list">${cloudApplications.map(p=>`<article class="eb-review-card">
   <div class="eb-review-person"><span class="eb-review-avatar" aria-hidden="true">${safe((p.name||'?').slice(0,1))}</span><div style="min-width:0"><div class="eb-review-name">${safe(p.name)} <span class="eb-review-status">等待審核</span></div><div class="eb-review-detail">${safe(p.email||'未提供電子郵件')}</div><div class="eb-review-detail">照護專長：${safe(p.skill||'未填寫')}${p.nickname?'　·　暱稱：'+safe(p.nickname):''}</div></div></div>
   <div class="eb-review-actions"><div class="eb-role-dropdown" data-review-dropdown="${safe(p.uid)}"><input type="hidden" data-review-role="${safe(p.uid)}" value="member"><button type="button" class="eb-role-trigger" data-action="review-dropdown-toggle" aria-haspopup="listbox" aria-expanded="false" aria-label="設定 ${safe(p.name)} 的權限"><span class="eb-role-value">一般成員</span><svg class="eb-role-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button><div class="eb-role-menu" role="listbox" aria-label="帳號權限" hidden><button type="button" role="option" aria-selected="true" data-action="review-dropdown-option" data-value="member">一般成員</button><button type="button" role="option" aria-selected="false" data-action="review-dropdown-option" data-value="admin">管理員</button></div></div><button type="button" class="eb-primary eb-review-approve" data-action="volunteer-approve" data-id="${safe(p.uid)}">核准加入</button></div>
  </article>`).join('')||(applicationLoadState==='ready'?'<div class="eb-review-empty">目前沒有待審核的照護人員申請</div>':applicationLoadState==='error'?'': '<div class="eb-review-empty">'+inlineLoading('正在讀取申請…')+'</div>')}</div>
 </section>
 <section class="glass panel eb-surface">
  <div class="eb-heading"><div><h2>團隊成員</h2></div><span class="eb-count">${memberLoadState==='ready'?cloudMembers.filter(m=>m.active===true).length+' 位成員':memberLoadState==='error'?'讀取失敗':inlineLoading()}</span></div>
  <div class="eb-member-list">${cloudMembers.filter(m=>m.active===true).map(m=>{const person=db.staff.find(s=>s.authUid===m.uid);const name=person?.name||'尚未綁定照護人員';return `<article class="eb-member"><div class="eb-identity"><span class="eb-avatar">${safe(name.slice(0,1))}</span><div style="min-width:0"><div class="eb-name">${safe(name)}</div><div class="eb-meta">${m.active?'已啟用':'已停用'} · ${person?'已連結照護人員資料':'尚未連結照護人員資料'}</div><details><summary>查看帳號 UID</summary><div class="eb-uid">${safe(m.uid)}</div></details></div></div><div class="eb-member-controls"><div class="eb-role-dropdown eb-member-dropdown" data-member-dropdown="${safe(m.uid)}"><input type="hidden" data-member-role="${safe(m.uid)}" value="${safe(m.role)}"><button type="button" class="eb-role-trigger" data-action="member-dropdown-toggle" aria-haspopup="listbox" aria-expanded="false" aria-label="設定 ${safe(name)} 的帳號權限"><span class="eb-role-value">${m.role==='admin'?'管理員':'一般成員'}</span><svg class="eb-role-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button><div class="eb-role-menu" role="listbox" aria-label="帳號權限" hidden><button type="button" role="option" aria-selected="${m.role==='member'}" data-action="member-dropdown-option" data-value="member">一般成員</button><button type="button" role="option" aria-selected="${m.role==='admin'}" data-action="member-dropdown-option" data-value="admin">管理員</button></div></div><button type="button" class="eb-member-save" data-action="member-role-save" data-id="${safe(m.uid)}" hidden>儲存</button>${m.uid!==cloud?.uid?`<button type="button" class="eb-member-remove" data-action="member-remove" data-id="${safe(m.uid)}" aria-label="移除 ${safe(name)}"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>移除</button>`:'<span class="eb-member-self">本人</span>'}</div></article>`}).join('')||(memberLoadState==='ready'?'<p class="eb-muted">目前沒有可顯示的成員</p>':memberLoadState==='error'?'<p role="alert">'+safe(memberLoadError)+'</p><button class="btn" data-eb-members-retry>重新載入</button>':'<p class="eb-muted">'+inlineLoading('正在載入成員…')+'</p>')}</div>
 </section>
</div>`;
 if(guestMode&&profileTab==='資料備份')return top+'<div class="glass panel"><h2>本機資料備份</h2><p class="description">匯出本次訪客工作台的示範資料，包含犬隻、照護人員、排程與紀錄。正式雲端備份需登入正式帳號。</p>'+button('匯出 JSON 備份','export','btn yellow')+'</div>';
 if(cloudAdmin&&profileTab==='資料備份')return top+'<div class="eb-settings-stack">'+driveMarkup()+testSeedPanel()+`<div class="glass panel"><h2>本機資料備份</h2><p class="description">備份包含狗狗、照護人員、排程與紀錄，不包含 Gemini 金鑰。雲端資料不會自動匯入示範內容。</p>${testSeedPresent()?'<p class="description">目前團隊包含示範資料，非實際場域成果。</p>':''}<div class="backup-actions">${button('匯出 JSON 備份','export','btn yellow')}${cloudReady&&cloudAdmin?button(cloudBusy?'正在驗證雲端…':'初始化 Firestore 示範資料','cloud-upload','btn primary',cloudBusy?'disabled':''):''}${cloudStatus?`<p role="status" style="margin-top:12px;white-space:pre-wrap">${safe(cloudStatus)}</p>`:''}<label class="btn">匯入 JSON<input type="file" id="import-file" accept="application/json" hidden></label>${button('重設示範資料','reset','btn')}</div></div></div>`;
 return top+`<div class="summary-four">${compactMetric('01','個人資料','資料完整度','yellow',85)}${compactMetric('✓','帳號狀態','本機照護工作台','yellow',100)}${compactMetric(profileAIConfigured?'✓':'—','AI 設定',profileAIConfigured?'已設定金鑰':'尚未設定','pink',profileAIConfigured?100:0)}${compactMetric(thisMonth.length,'本週服務','近期參與任務','orange',70)}</div><div class="profile-layout"><div class="glass panel"><div class="toolbar"><div><h2>個人資料</h2></div>${button('<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z"/></svg>編輯資料','profile-edit','btn yellow')}</div><div class="profile-identity">${photo(db.user,64)}<div><h3>${safe(db.user.name)}</h3>${statusBadge(db.user.role)}<p class="tiny muted">加入日期　${safe(db.user.joined||today)}</p></div></div><div class="two-cols profile-values">${[['姓名',db.user.name],['電子郵件',db.user.email],['聯絡電話',db.user.phone||'尚未填寫'],['服務單位',db.user.organization||'一伴一伴收容中心']].map(([k,v])=>`<div><small>${k}</small><p>${safe(v)}</p></div>`).join('')}</div></div><div class="glass panel account-panel"><h2>帳號與安全</h2><div><small>使用帳號</small><p>${safe(db.user.email)}</p></div>${cloudAdmin?`<div><small>Gemini AI</small><p>${apiSettings.configured?'已設定 API 金鑰':'尚未設定 API 金鑰'} ${button('設定 →','settings-open','link-btn')}</p></div><div><small>資料儲存</small><p>此瀏覽器的本機資料</p>${button('管理備份 →','backup-open','link-btn')}</div>`:''}${guestMode?'<div><small>訪客工作台</small><p>離開後不保留本次修改。</p><button type="button" class="btn" data-action="guest-exit">返回登入</button></div>':'<div class="account-delete-section"><small>註銷帳號</small><p class="tiny muted">刪除帳號後將無法復原，請確認後再操作。</p><button type="button" class="btn account-delete-button" data-action="account-delete">註銷我的帳號</button></div>'}</div></div><div class="glass panel service-summary"><h2>我的服務紀錄</h2><div class="service-summary-grid">${[['本月服務時數',(thisMonth.reduce((n,t)=>n+t.minutes,0)/60).toFixed(1)+' 小時'],['參與活動',mine.length+' 場'],['完成任務',completed.length+' 項']].map(([label,n])=>`<div><h4>${label}</h4><strong>${n}</strong></div>`).join('')}</div></div><details class="glass panel personal-tasks"><summary>我的接下來任務（${mine.filter(t=>t.date>=today&&t.status!=='已完成').length}）</summary><div class="table-scroll">${taskTable(mine.filter(t=>t.date>=today&&t.status!=='已完成'))}</div></details>`;
}
function geminiSettings(){return `<div class="glass panel settings-panel"><div class="toolbar"><div><h2>Gemini API 設定</h2><p class="description">設定全站共用的 Gemini，僅管理員可以使用 AI 自動排程。</p></div><span class="badge-status ${apiSettings.configured?'已完成':''}" id="key-status">${!settingsLoaded?inlineLoading('讀取設定中…'):apiSettings.configured?'已儲存金鑰':'尚未設定'}</span></div><form id="gemini-form" autocomplete="off"><label class="field">Gemini API 金鑰<div class="password-field"><input name="apiKey" id="gemini-key" type="password" value="${apiSettings.configured?MASKED_API_KEY:''}" autocomplete="new-password" spellcheck="false" maxlength="500" placeholder="${apiSettings.configured?'已儲存；輸入新金鑰以更新':'貼上您的 Gemini API Key'}"><button type="button" class="link-btn" data-action="toggle-key" aria-label="顯示或隱藏金鑰">顯示</button></div></label><label class="field">模型名稱<input name="model" value="${safe(apiSettings.model)}" required pattern="[a-zA-Z0-9._-]+" list="gemini-models"><datalist id="gemini-models"><option value="gemini-3.5-flash-lite"><option value="gemini-3.7-flash"><option value="gemini-3.5-flash"><option value="gemini-3.5-flash-lite"></datalist></label><p class="tiny muted">可填入您的 Google AI Studio 帳戶支援的模型名稱。</p><div class="settings-actions"><button type="submit" class="btn yellow" ${settingsBusy?'disabled':''}>儲存設定</button>${button('測試已儲存的連線','test-gemini','btn',settingsBusy?'disabled':'')}${button('清除金鑰','clear-key','link-btn danger',settingsBusy||!apiSettings.configured?'disabled':'')}</div></form><div class="settings-feedback" id="settings-feedback" role="status">${settingsMessage? safe(settingsMessage):'輸入框中的圓點僅代表金鑰已設定，不會顯示真正的金鑰。從此頁儲存的金鑰可能在 Render 重新部署後消失；請在 Render 設定 GEMINI_API_KEY 才能跨部署保留。'}</div><p class="tiny muted">連線測試會向 Gemini 發送一則簡短請求；排程時會傳送狗狗需求與照護人員可服務時段。</p><a class="link-btn" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">前往 Google AI Studio 建立金鑰 ↗</a></div>`;}
let weatherApiStatus={configured:false},weatherApiMessage='';
async function loadWeatherSettings(){
 try{await loadSettings(false);weatherApiStatus=await api('/api/weather/settings');weatherApiMessage='';}
 catch(err){weatherApiMessage=err.message;}
 if(page==='個人資料'&&(profileTab==='API 設定'||profileTab==='Gemini AI 設定'))render();
}
function weatherSettingsMarkup(){
 return `<div class="glass panel settings-panel"><div class="toolbar"><div><h2>天氣 API 設定</h2><p class="description">設定全站共用的 OpenWeatherMap，提供照護活動的天氣參考。</p></div><span class="badge-status ${weatherApiStatus.configured?'已完成':''}">${weatherApiStatus.configured?'已設定':'尚未設定'}</span></div><form id="weather-api-form" autocomplete="off"><label class="field">OpenWeatherMap API 金鑰<input name="apiKey" id="weather-api-key" type="password" value="${weatherApiStatus.configured?MASKED_API_KEY:''}" autocomplete="new-password" spellcheck="false" maxlength="300" placeholder="${weatherApiStatus.configured?'已儲存；輸入新金鑰以更新':'貼上 OpenWeatherMap API Key'}" required></label><div class="settings-actions"><button class="btn yellow" type="submit">儲存天氣 API</button><button class="btn" type="button" data-action="weather-test">測試天氣連線</button><button class="link-btn danger" type="button" data-action="weather-clear">清除金鑰</button></div></form><p class="tiny muted">測試地點：桃園市龜山區（使用經緯度查詢）。輸入框中的圓點不是真正的金鑰。要讓全站共用金鑰在 Render 重新部署後仍保留，請在 Render 設定 OPENWEATHER_API_KEY。</p><div class="settings-feedback" role="status" id="weather-feedback">${safe(weatherApiMessage)}</div><a class="link-btn" href="https://home.openweathermap.org/api_keys" target="_blank" rel="noopener noreferrer">前往 OpenWeatherMap 取得 API 金鑰 ↗</a></div>`;
}
let statsRange=7;
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-stats-range],[data-stats-insight],[data-stats-filter],[data-stats-page],[data-stats-clear]');if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(b.hasAttribute('data-stats-insight')){
  const d=db.dogs.find(d=>String(d.id)===b.dataset.statsInsight);if(!d)return;
  page='首頁';view='';bondSelectionOwner=guestMode?'guest':String(cloud?.uid||'');bondSelection=String(d.id);render();
  const panel=document.querySelector('#home-bond-detail');if(panel){panel.open=true;panel.scrollIntoView({block:'start',behavior:reduceMotion.matches?'instant':'smooth'});panel.querySelector('summary')?.focus();}
  return;
 }
 if(b.hasAttribute('data-stats-filter')){
  statsListState.priority=b.dataset.statsFilter==='priority';statsListState.page=0;render();
  document.querySelector('[data-stats-filter="'+b.dataset.statsFilter+'"]')?.focus({preventScroll:true});return;
 }
 if(b.hasAttribute('data-stats-page')){
  statsListState.page=Math.max(0,statsListState.page+Number(b.dataset.statsPage));render();
  const heading=document.querySelector('#stats-dogs-heading');heading?.focus({preventScroll:true});heading?.scrollIntoView({block:'start',behavior:'instant'});return;
 }
 if(b.hasAttribute('data-stats-clear')){
  statsListState.query='';statsListState.page=0;render();document.querySelector('#stats-dog-query')?.focus({preventScroll:true});return;
 }
 const n=Number(b.dataset.statsRange);if([7,30,90].includes(n)){statsRange=n;statsListState.page=0;render();document.querySelector('[data-stats-range="'+n+'"]')?.focus();}
},true);
document.addEventListener('submit',e=>{
 if(e.target.id!=='stats-dog-search')return;
 e.preventDefault();e.stopImmediatePropagation();
 statsListState.query=String(new FormData(e.target).get('query')||'').trim();statsListState.page=0;render();
 document.querySelector('#stats-dog-query')?.focus({preventScroll:true});
},true);
// The chart and its detail panels are separate layout siblings; no native
// details content can become an accidental extra grid cell in Chromium.
function trendChartMarkup(trend,trendMax,entries){
 const cards=trend.map((t,i)=>{
  const count=t.count||(!t.planned&&!t.legacy?'—':'0'),range=t.start===t.end?t.start:t.start+' ～ '+t.end;
  const label=range+'，'+(count==='—'?'無排定及確認紀錄':count+' 個確認陪伴犬日')+'，查看明細';
  return `<button class="eb-chart-trend-button" type="button" data-trend-index="${i}" aria-label="${safe(label)}" aria-expanded="false" aria-controls="eb-trend-panel-${i}"><span class="eb-chart-trend-col"><b>${count}</b><span class="eb-chart-column-track" aria-hidden="true"><i style="height:${100*t.count/Math.max(1,trendMax)}%"></i></span><small>${safe(fmt(t.start))}${t.start!==t.end?'<span>–'+safe(fmt(t.end))+'</span>':''}</small></span></button>`;
 }).join('');
 const panels=trend.map((t,i)=>`<div class="eb-chart-pop-detail eb-trend-panel" id="eb-trend-panel-${i}" data-trend-panel="${i}" hidden><strong>${safe(t.start)}${t.start!==t.end?' ～ '+safe(t.end):''}</strong><p>已排定 ${t.planned} 項 · 取消／延期 ${t.missed} 項${t.legacy?' · 舊紀錄 '+t.legacy+' 項待核對':''}</p>${entries(t.rows)}</div>`).join('');
 return `<div class="eb-trend-interaction"><div class="eb-chart-trend" data-buckets="${trend.length}" role="group" aria-label="期間陪伴趨勢日期選擇">${cards}</div><div class="eb-trend-details" aria-live="polite">${panels}</div></div>`;
}
function selectTrendBucket(root,index){
 const buttons=[...root.querySelectorAll('[data-trend-index]')],panels=[...root.querySelectorAll('[data-trend-panel]')];
 const selected=buttons.find(b=>b.dataset.trendIndex===index);
 if(!selected)return;
 const open=selected.getAttribute('aria-expanded')!=='true';
 for(const b of buttons)b.setAttribute('aria-expanded',String(open&&b===selected));
 for(const panel of panels)panel.hidden=!(open&&panel.dataset.trendPanel===index);
}
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-trend-index]');if(!trigger)return;
 const root=trigger.closest('.eb-trend-interaction');if(root)selectTrendBucket(root,trigger.dataset.trendIndex);
});
function planMetricsMarkup(loop){
 const stages=[['已採用',loop.total,'已加入陪伴任務'],['實際完成',loop.completed,'有實際陪伴日期'],['有效回報',loop.reviewed,'可核對執行結果']];
 const outcomes=[['依計畫執行',loop.followed,'followed'],['依現場調整',loop.adjusted,'adjusted'],['未依計畫執行',loop.notUsed,'not-used']];
 const pct=n=>loop.total?Math.round(n/loop.total*100):0;
 return `<section class="glass panel eb-chart-ai"><div class="panel-heading"><div><h2>陪伴計畫採用與回報</h2><p>累計已採用的計畫；不受期間篩選影響。</p></div></div>
 <div class="eb-plan-stages">${stages.map(([label,n,desc],i)=>`<div class="eb-plan-stage"><span class="eb-plan-stage-label">${label}</span><div class="eb-plan-stage-value"><strong>${n}</strong><span>項</span>${i>0&&loop.total?`<small>${pct(n)}%</small>`:''}</div><span class="eb-chart-track" aria-hidden="true"><i class="eb-chart-done" style="width:${pct(n)}%"></i></span><small>${desc}</small></div>`).join('')}</div>
 ${!loop.total?`<div class="eb-plan-empty"><strong>尚無已採用的陪伴計畫</strong><span>確認採用陪伴建議後，這裡會追蹤實際完成及照護回報。</span></div>`:`<div class="eb-plan-breakdown"><div class="eb-plan-pending"><h3>待追蹤</h3><div><span>待執行</span><b>${loop.active} 項</b></div><div><span>完成待補回報</span><b>${loop.unreviewed} 項</b></div></div><div class="eb-plan-outcomes"><h3>回報結果 <small>共 ${loop.reviewed} 項</small></h3>${loop.reviewed?`<div class="eb-plan-outcome-track" aria-hidden="true">${outcomes.map(([label,n,key])=>`<i class="${key}" style="flex:${n}"></i>`).join('')}</div>`:'<p class="eb-plan-no-report">尚無可核對的回報</p>'}<div class="eb-plan-outcome-labels">${outcomes.map(([label,n,key])=>`<div><i class="${key}"></i><span>${label}</span><b>${n}</b></div>`).join('')}</div></div></div>`}
 <p class="eb-plan-footnote">執行與回報紀錄不代表情緒改善或 AI 因果效果。</p></section>`;
}
const statsListState={page:0,query:'',priority:false};
function statistics(){
 const start=shift(today,1-statsRange), data=window.EbondCareStats.dashboard(db.dogs,db.tasks,db.records,start,today);
 const welfare=bondWelfare(),review=new Map(welfare.rows.map(d=>[d.id,d])),loop=bondPlanMetrics(db.tasks,today);
 const ordered=data.frequency.slice().sort((a,b)=>(review.get(a.dogId)?.rank??9)-(review.get(b.dogId)?.rank??9)||b.missing-a.missing);
 const urgent=ordered.filter(f=>review.get(f.dogId)?.attention);
 const names=new Map(db.dogs.map(d=>[d.id,d.name]));
 const listing=window.EbondCareStats.dogListPage(ordered,review,names,statsListState);
 statsListState.page=listing.page;
 const noData=!data.actual.length&&!data.legacy.length&&!data.scheduled;
 const max=ordered.reduce((m,f)=>Math.max(m,f.expected,f.count+f.legacy),1),trendMax=Math.max(1,...data.trend.map(t=>t.count));
 const dogName=id=>safe(names.get(id)||'已移除犬隻');
 const kpi=(label,value,help)=>`<div class="glass eb-stats-kpi"><span>${label}</span><strong>${value}</strong><small>${help}</small></div>`;
 const entries=rows=>rows.length?`<ul class="eb-chart-records">${rows.slice(0,30).map(v=>`<li><span>${safe(v.verified?v.date:v.plannedDate?"原排 "+v.plannedDate:"實際日期未記錄（期間不明）")} · ${dogName(v.dogId)} · ${safe(tagName('activity',v.activity))}${v.verified?'':'（舊紀錄日期待核對）'}</span><span>${v.minutes===null?'耗時未回報':v.minutes+' 分'}</span></li>`).join('')}</ul>${rows.length>30?`<small>顯示前 30 / ${rows.length} 筆；完整資料請至照護紀錄查看。</small>`:''}`:'<p class="description">本區間無已確認完成紀錄。</p>';
 const label=f=>{const d=review.get(f.dogId);return d?.held?'安全待確認':d?.unknown?'近期日期待確認':(d?.attention||d?.highPriority)?'優先關注':f.met?'頻率達標':f.count===0&&(f.legacy||f.undated)?'舊紀錄待核對':f.count===0&&f.explicitlyMissed?'有取消／延期紀錄':f.count===0?'未有完成紀錄':f.missing?'尚差 '+f.missing+' 日':'次數足夠、間隔不均';};
 const status=f=>review.get(f.dogId)?.attention?'urgent':f.met?'met':'pending';
 const reason=f=>{const d=review.get(f.dogId);return d.careConstraint==='paused'?'暫停陪伴':d.held?'安全資料待確認':d.unknown?'尚無可核對的最近陪伴日':d.overdue?'依現有日期超過間隔 '+d.overdue+' 天':d.observed?'近期觀察需留意':d.due?'今天達陪伴間隔':'需確認紀錄';};
 return `${title('統計資料','',`<div class="eb-stats-period"><span class="date-chip">${safe(start)} – ${safe(today)}</span><div class="eb-stats-switch" data-slide-tabs="stats-period" role="group" aria-label="統計期間">${[7,30,90].map(n=>`<button type="button" aria-pressed="${n===statsRange}" class="tab ${n===statsRange?'active':''}" data-stats-range="${n}">${n} 天</button>`).join('')}</div></div>`)}
 ${!guestMode&&!db.demo&&!cloudReady?'<p class="subtext" role="status">本機紀錄 · 尚未確認雲端同步</p>':''}
 <div class="eb-stats-kpi-grid">${kpi('實際陪伴活動',noData?'—':data.actual.length+' 項','有確認完成日期')}${kpi('陪伴觸及',db.dogs.length?data.covered+' / '+db.dogs.length:'—','隻犬有確認紀錄')}${kpi('個別頻率達標',db.dogs.length?data.met+' / '+db.dogs.length:'—','次數及間隔均符合')}${kpi('目標紀錄缺口',db.dogs.length?data.missing+' 日':'—','依目前個別頻率推算')}</div>
 ${noData?'<p class="subtext">所選期間尚無陪伴任務或完成紀錄。</p>':''}
 ${data.legacy.length?'<p class="subtext">另有 '+data.legacy.length+' 筆舊完成紀錄的實際日期待核對，已分開標記。</p>':''}
 <div class="page-grid eb-chart-grid"><section class="glass panel"><h2>期間陪伴趨勢</h2><p class="description">每個區間的確認陪伴犬日（同犬同日計一次）；點開看活動細項。</p>${trendChartMarkup(data.trend,trendMax,entries)}<p class="description">「—」無排定及確認紀錄；0 表示有排定但沒有確認完成，非證明犬隻完全未陪伴。</p></section>
 <section class="glass panel"><h2>陪伴活動分布</h2><p class="description">已確認完成活動次數，非規劃次數。</p><div class="eb-chart-activities">${data.types.map(t=>`<details><summary><span>${safe(tagName('activity',t.name))}</span><span class="eb-chart-track"><i class="eb-chart-done" style="width:${data.actual.length?100*t.rows.length/data.actual.length:0}%"></i></span><b>${t.rows.length}</b></summary><div class="eb-chart-pop-detail">${entries(t.rows)}</div></details>`).join('')}</div>${data.actual.length?'':'<p class="empty">沒有確認完成的活動可供分布統計。</p>'}</section></div>
 ${planMetricsMarkup(loop)}
 <section class="glass panel eb-chart-dogs"><div class="panel-heading"><div><h2 id="stats-dogs-heading" tabindex="-1">個別犬隻陪伴狀況</h2><p>依優先關注順序排列；點開查看個別紀錄。</p></div></div>
 <div class="eb-stats-dog-controls">
 <div class="eb-stats-dog-filters" role="group" aria-label="犬隻篩選"><button type="button" class="btn" data-stats-filter="all" aria-pressed="${!statsListState.priority}">全部 ${ordered.length} 隻</button><button type="button" class="btn" data-stats-filter="priority" aria-pressed="${statsListState.priority}">優先關注 ${urgent.length} 隻</button></div>
 <form id="stats-dog-search" class="eb-stats-dog-search"><input id="stats-dog-query" name="query" type="search" placeholder="搜尋犬名" aria-label="搜尋犬名" value="${safe(statsListState.query)}"><button class="btn" type="submit">搜尋</button>${statsListState.query?'<button type="button" class="small-btn" data-stats-clear>清除</button>':''}</form></div>
 <div class="eb-chart-legend"><span><i class="eb-chart-key done"></i>確認陪伴日</span><span><i class="eb-chart-key legacy"></i>舊原排日（待核對）</span><span><i class="eb-chart-key gap"></i>目標紀錄缺口</span><span><i class="eb-chart-key target"></i>目標</span></div>
 ${listing.rows.map(f=>{const d=review.get(f.dogId)||{name:names.get(f.dogId)},target=100*f.expected/max,actual=100*f.count/max,legacy=100*f.legacy/max;return `<details class="eb-chart-dog" name="eb-stats-dogs" data-dog="${safe(f.dogId)}"><summary><span class="eb-chart-dog-name">${iconDog(d,true)}<span><strong>${dogName(f.dogId)}</strong><small>每 ${f.interval} 天${d.attention?' · '+safe(reason(f)):''}</small></span></span><span class="eb-chart-dog-bar"><span class="eb-chart-values"><b>${f.count} / ${f.expected} 天</b><small>${f.missing?'待補紀錄 '+f.missing+' 日':'目標次數已足'}${f.legacy?' · 舊 '+f.legacy+' 原排日':''}${f.undated?' · '+f.undated+' 筆期間不明':''}</small></span><span class="eb-chart-track" role="img" aria-label="${safe(d.name)}：確認 ${f.count} 天、目標 ${f.expected} 天、紀錄缺口 ${f.missing} 天"><i class="eb-chart-gap" style="width:${target}%"></i><i class="eb-chart-done" style="width:${actual}%"></i><i class="eb-chart-legacy" style="left:${actual}%;width:${legacy}%"></i><i class="eb-chart-target" style="left:${target}%"></i></span></span><span class="eb-stat-status ${status(f)}">${label(f)}</span></summary><div class="eb-chart-dog-detail"><p class="description">最近陪伴：${safe(d.lastCare||'尚無日期')} · 區間排定 ${f.planned} 項，取消／延期 ${f.explicitlyMissed} 項。</p>${entries(f.rows)}<div class="toolbar"><button type="button" class="btn" data-stats-insight="${safe(f.dogId)}">查看陪伴洞察</button>${button('查看排程','care-gap','btn',`data-id="${safe(f.dogId)}"`)}</div></div></details>`;}).join('')||(ordered.length?'<p class="empty">沒有符合篩選條件的犬隻。</p>':'<p class="empty">尚無犬隻資料，無法計算目標與缺口。</p>')}
 <div class="eb-stats-pagination"><span role="status">${listing.total?'第 '+(listing.start+1)+'–'+(listing.start+listing.rows.length)+' 隻，共 '+listing.total+' 隻':'共 0 隻'}</span>${listing.pages>1?`<div class="eb-stats-page-controls"><button type="button" class="btn" data-stats-page="-1" ${listing.page===0?'disabled':''}>上一頁</button><span>${listing.page+1} / ${listing.pages}</span><button type="button" class="btn" data-stats-page="1" ${listing.page===listing.pages-1?'disabled':''}>下一頁</button></div>`:''}</div>
 <p class="description">目標依目前設定推算，非歷史在所天數。沒有完成紀錄不代表沒有陪伴；取消／延期只表示該項任務未完成。舊紀錄不計入確認達標。</p></section>
`;
}
function avatarCropImageRect(){
 const img=avatarEditor.img,scale=Math.max(320/img.naturalWidth,320/img.naturalHeight)*avatarEditor.zoom;
 const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
 return {x:160-w/2+avatarEditor.dx,y:160-h/2+avatarEditor.dy,w,h};
}
function clampAvatarPosition(){
 const r=avatarCropImageRect();
 avatarEditor.dx=Math.max(160-r.w/2,Math.min(r.w/2-160,avatarEditor.dx));
 avatarEditor.dy=Math.max(160-r.h/2,Math.min(r.h/2-160,avatarEditor.dy));
}
function drawAvatarEditor(){
 const canvas=document.querySelector('#avatar-crop-canvas');
 if(!canvas||!avatarEditor)return;
 const ctx=canvas.getContext('2d'),r=avatarCropImageRect();
 ctx.clearRect(0,0,320,320);
 ctx.fillStyle='#f1e8e3';ctx.fillRect(0,0,320,320);
 ctx.drawImage(avatarEditor.img,r.x,r.y,r.w,r.h);
 // Dim the photo outside the fixed circular avatar guide.
 ctx.save();
 ctx.beginPath();ctx.rect(0,0,320,320);ctx.arc(160,160,154,0,Math.PI*2,true);
 ctx.fillStyle='rgba(39,29,28,.52)';ctx.fill('evenodd');
 ctx.restore();
 ctx.beginPath();ctx.arc(160,160,154,0,Math.PI*2);
 ctx.strokeStyle='rgba(255,255,255,.96)';ctx.lineWidth=2.5;ctx.stroke();
}
function saveAvatarCrop(){
 if(!avatarEditor)return;
 const r=avatarCropImageRect(),img=avatarEditor.img;
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
 const ctx=canvas.getContext('2d');
 ctx.beginPath();ctx.arc(128,128,128,0,Math.PI*2);ctx.clip();
 ctx.drawImage(img,(6-r.x)/r.w*img.naturalWidth,(6-r.y)/r.h*img.naturalHeight,308/r.w*img.naturalWidth,308/r.h*img.naturalHeight,0,0,256,256);
 const cropped=canvas.toDataURL('image/png');
 if(avatarTarget==='dog'){const form=document.querySelector('#entity-form'),preview=form?.querySelector('.dog-photo-preview');if(form)form.elements.photo.value=cropped;if(preview){preview.replaceChildren();const pic=document.createElement('img');pic.src=cropped;pic.alt='狗狗照片預覽';preview.appendChild(pic);}}
 else if(avatarTarget==='staff'){pendingPhoto=cropped;const preview=document.querySelector('#upload-preview');if(preview){const pic=document.createElement('img');pic.id='upload-preview';pic.src=cropped;pic.alt='照護人員照片預覽';preview.replaceWith(pic);}}
 else{pendingProfilePhoto=cropped;const avatar=document.querySelector('.profile-photo-picker .person-avatar');if(avatar)avatar.innerHTML=`<img src="${cropped}" alt="大頭貼預覽">`;}
 const holder=document.querySelector('#avatar-crop-editor');if(holder){holder.replaceChildren();holder.hidden=true;}
 avatarEditor=null;
}
function resetAvatarCrop(){
 if(!avatarEditor)return;
 avatarEditor.zoom=1;avatarEditor.dx=0;avatarEditor.dy=0;
 drawAvatarEditor();
}
function openAvatarEditor(img,target='profile'){
 avatarTarget=target;
 avatarEditor={img,zoom:1,dx:0,dy:0};
 const holder=document.querySelector('#avatar-crop-editor');if(!holder)return;
 holder.hidden=false;
 holder.innerHTML=`<p class="description">${matchMedia('(pointer:coarse)').matches?'單指拖曳照片，雙指張開或捏合縮放。':'拖曳照片調整位置，使用滑鼠滾輪縮放。'}中央圓圈為儲存範圍。</p><div class="avatar-crop-circle"><canvas id="avatar-crop-canvas" width="320" height="320" aria-label="圓形大頭貼剪裁預覽，可拖曳照片調整位置"></canvas></div><div class="modal-actions"><button type="button" class="btn" data-action="avatar-crop-reset">重設範圍</button><button type="button" class="btn" data-action="avatar-crop-cancel">取消</button><button type="button" class="btn yellow" data-action="avatar-crop-save">儲存照片</button></div>`;
 const canvas=holder.querySelector('canvas');canvas.style.touchAction='none';canvas.style.cursor='grab';canvas.style.maxWidth='100%';
 const pointers=new Map();
 let gesture=null;
 const point=e=>{const rect=canvas.getBoundingClientRect();return {x:(e.clientX-rect.left)*320/rect.width,y:(e.clientY-rect.top)*320/rect.height};};
 const geometry=()=>{const [a,b]=[...pointers.values()];return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:a?{...a,d:0}:null;};
 const rebase=()=>{const g=geometry();gesture=g&&avatarEditor?{...g,zoom:avatarEditor.zoom,dx:avatarEditor.dx,dy:avatarEditor.dy}:null;};
 canvas.addEventListener('pointerdown',e=>{if(!avatarEditor||pointers.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();pointers.set(e.pointerId,point(e));canvas.setPointerCapture(e.pointerId);rebase();canvas.style.cursor='grabbing';});
 canvas.addEventListener('pointermove',e=>{if(!avatarEditor||!gesture||!pointers.has(e.pointerId))return;pointers.set(e.pointerId,point(e));const g=geometry();const z=gesture.d?Math.max(1,Math.min(3,gesture.zoom*g.d/gesture.d)):gesture.zoom;const ratio=z/gesture.zoom;avatarEditor.zoom=z;avatarEditor.dx=g.x-160-(gesture.x-160-gesture.dx)*ratio;avatarEditor.dy=g.y-160-(gesture.y-160-gesture.dy)*ratio;clampAvatarPosition();drawAvatarEditor();});
 const stop=e=>{pointers.delete(e.pointerId);rebase();if(!pointers.size)canvas.style.cursor='grab';};
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,stop);
 canvas.addEventListener('wheel',e=>{if(!avatarEditor)return;e.preventDefault();avatarEditor.zoom=Math.max(1,Math.min(3,avatarEditor.zoom+(e.deltaY<0?.08:-.08)));clampAvatarPosition();drawAvatarEditor();},{passive:false});
 resetAvatarCrop();
}
function modalMarkup(){
 if(!modal)return '';
 let head='',body='';
 if(modal.type==='confirm'){head=modal.action==='reset'?'重設示範資料':'刪除資料';body=`<p>${modal.action==='reset'?'這會清除這個瀏覽器的修改並恢復示範資料。':'確定刪除此筆資料？既有歷史照護任務會保留。'}</p><div class="modal-actions">${button('取消','close','btn')}${button('確認','confirm-action','btn yellow')}</div>`;}
 else if(modal.type==='account-delete'){head='註銷帳號';body=`<p>確定要註銷你的帳號嗎？註銷後將無法再使用此帳號登入，相關個人資料也會刪除，且無法復原。</p><label class="delete-confirm-label" for="delete-account-phrase">請輸入「註銷帳號」確認</label><input id="delete-account-phrase" type="text" autocomplete="off" placeholder="註銷帳號"><div id="delete-password-slot"></div><p class="delete-confirm-error" role="alert" hidden></p><div class="modal-actions">${button('取消','close','btn')}${button('確認註銷','account-delete-confirm','btn yellow')}</div>`;}
 else if(modal.type==='profile') {head='編輯個人資料';body=`<form id="profile-form"><div class="profile-photo-editor"><label class="profile-photo-picker" for="profile-photo-upload">${photo({...db.user,photo:pendingProfilePhoto??db.user.photo},88)}<span>更換照片</span></label><div><input id="profile-photo-upload" type="file" accept="image/png,image/jpeg,image/webp" hidden><p class="description">選擇 JPG、PNG 或 WebP 圖片（最多 5 MB），照片會儲存在此瀏覽器。</p><button type="button" class="link-btn" data-action="profile-photo-remove">移除大頭貼</button></div></div><div id="avatar-crop-editor" class="avatar-crop-editor" hidden></div>${input('name','姓名',db.user.name,'text','required maxlength="30"')}${input('role','角色',db.user.role,'text','required maxlength="30"')}${input('email','電子郵件',db.user.email,'email')}${input('phone','聯絡電話',db.user.phone||'','tel')}${input('organization','服務單位',db.user.organization||'')}<div class="modal-actions">${button('取消','close','btn','type="button"')}<button class="btn yellow" type="submit">儲存變更</button></div></form>`;}
 else if(modal.type==='delete-schedule-confirm'){const t=db.tasks.find(t=>t.id===modal.id);if(!t||!(cloudAdmin||guestMode))return '';head='刪除活動';body=`<p>確定刪除 ${safe(dog(t.dogId).name)} 的「${safe(tagName('activity',t.activity))}」（${safe(t.date)}）？此操作無法復原。</p><div class="modal-actions">${button('取消','edit-schedule','btn','data-id="'+safe(t.id)+'"')}<button type="button" class="btn" style="background:#b84e48;color:white" data-action="confirm-delete-schedule">確認刪除</button></div>`;}
 else if(modal.type==='edit-schedule') {const t=db.tasks.find(t=>t.id===modal.id);if(!t)return '';head='調整活動排程';body=`<form id="edit-schedule-form"><div class="dog-info">${iconDog(dog(t.dogId))}<strong>${safe(dog(t.dogId).name)} · ${safe(tagName('activity',t.activity))}</strong></div><div class="two-cols">${input('date','活動日期',t.date,'date','required')}${shiftSelect(t.shift)}</div><label class="field">照護人員<select name="staffId">${optionList(db.staff,t.staffId)}</select></label>${input('minutes','活動分鐘',t.minutes,'number','required min="15" max="120"')}<div class="modal-actions">${(cloudAdmin||guestMode)&&t.status!=='已完成'?'<button type="button" class="link-btn" style="margin-right:auto;color:#b84e48" data-action="delete-schedule" data-id="'+safe(t.id)+'">刪除活動</button>':''}${button('填寫照護紀錄','task','btn','type="button" data-id="'+safe(t.id)+'"')}<button class="btn yellow" type="submit">儲存調整</button></div></form>`;}
 else if(modal.type==='day-tasks') {const date=modal.date,day=db.tasks.filter(t=>t.date===date).sort((a,b)=>(a.shift||'').localeCompare(b.shift||'')||(a.time||'').localeCompare(b.time||'')),preview=[...(aiDraft?.tasks||[]),...(aiDraft?.pending||[])].filter(t=>t.date===date),canEdit=cloudAdmin||guestMode;head=fmt(date)+' 的照護活動';body=`<section class="eb-day-detail"><div class="eb-day-detail-summary"><div><span>${safe(date)} · 週${weekdays[new Date(date+'T12:00:00Z').getUTCDay()]}</span><strong>${day.length} 項正式活動</strong><small>${day.filter(t=>t.status==='已完成').length} 項已完成${preview.length?' · '+preview.length+' 項草案':''}</small></div>${canEdit?button('＋ 新增活動','add-date','btn yellow',`data-value="${safe(date)}" data-return-day`):''}</div><div class="eb-day-detail-list">${day.map(t=>{const d=dog(t.dogId),person=staff(t.staffId),editable=canEdit&&t.status!=='已完成';return `<article class="eb-day-detail-card"><div class="dog-info">${iconDog(d,true)}<div><strong>${safe(d.name)}</strong><p>${safe(tagName('activity',t.activity))} · ${safe(slotLabel(t.shift))} · ${Number(t.minutes)||30} 分鐘</p><small>負責人：${safe(person.name)}</small></div></div>${statusBadge(t.status)}<div class="eb-day-detail-actions">${button(editable?'調整排程':'查看紀錄',editable?'edit-schedule':'task','btn',`data-id="${safe(t.id)}"`)}${editable?button('照護紀錄','task','link-btn',`data-id="${safe(t.id)}"`):''}</div></article>`;}).join('')||'<div class="eb-day-detail-empty">這一天還沒有正式活動。'+(canEdit?'可直接新增安排。':'')+'</div>'}</div>${preview.length?`<div class="eb-day-draft-list"><h3>待確認陪伴計畫</h3>${preview.map(t=>`<div><strong>${safe(dog(t.dogId).name)}</strong><span>${safe(tagName('activity',t.activity))} · ${t.staffId?safe(staff(t.staffId).name):'待確認人力'}</span></div>`).join('')}</div>`:''}</section>`;}
 else if(modal.type==='notifications'){head='需要多一點關心';body=priorities().map(d=>`<div class="notification-item"><div class="dog-info">${iconDog(d)}<div><strong>${safe(d.name)}</strong><p>距上次陪伴 ${d.days} 天，預設每 ${d.daysInterval} 天</p></div></div>${button('安排活動','new-task','btn yellow',`data-id="${safe(d.id)}"`)}</div>`).join('')||'<p>所有狗狗都有適當的陪伴安排。</p>';}
 else {return legacyModalMarkup();}
 return `<div class="modal-overlay" data-action="backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label="${safe(head)}"><div class="toolbar"><h2>${safe(head)}</h2>${button('×','close','link-btn','aria-label="關閉"')}</div>${body}</div></div>`;
}


function surveyClock(){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());const get=t=>parts.find(p=>p.type===t).value;const date=get('year')+'-'+get('month')+'-'+get('day');return {date,day:(new Date(date+'T12:00:00Z').getUTCDay()+6)%7,time:get('hour')+':'+get('minute')};}
function surveySettings(){const d=db.attendanceSettings||{};return {hours:CareValidation.shiftHours(d.hours)||CareValidation.shiftHours(),leadWeeks:d.leadWeeks===1?1:2,mode:['weekly','monthly','hybrid'].includes(d.mode)?d.mode:'hybrid',monthStart:Number.isInteger(d.monthStart)?d.monthStart:20,monthEnd:Number.isInteger(d.monthEnd)?d.monthEnd:25,start:Number.isInteger(d.start)?d.start:0,end:Number.isInteger(d.end)?d.end:3,time:/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(d.time||'')?d.time:'23:59',remind:Number.isInteger(d.remind)?d.remind:2,min:Number.isInteger(d.min)?d.min:1};}
let attendanceWeekChoice=0, attendanceScope='team';
function surveyDays(offset=attendanceWeekChoice){const c=surveyClock();return Array.from({length:7},(_,i)=>shift(c.date,7*(surveySettings().leadWeeks+offset)-c.day+i));}
function weeklyDeadline(key){return shift(key,surveySettings().end-7*surveySettings().leadWeeks);}
function weeklyOpening(key){return shift(key,surveySettings().start-7*surveySettings().leadWeeks);}
function monthDays(key){const d=new Date(key+'T12:00:00Z'),n=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();return Array.from({length:n},(_,i)=>key.slice(0,7)+'-'+String(i+1).padStart(2,'0'));}
function nextMonthDays(){const c=surveyClock(),d=new Date(c.date+'T12:00:00Z');d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);return monthDays(d.toISOString().slice(0,10));}
function attendanceDateLabel(date){return date+'（週'+'日一二三四五六'[new Date(date+'T12:00:00Z').getUTCDay()]+'）';}
function monthSurveyDate(day){return surveyClock().date.slice(0,7)+'-'+String(day).padStart(2,'0');}
function monthOpen(){const c=surveyClock(),s=surveySettings(),day=Number(c.date.slice(8));return day>=s.monthStart&&(day<s.monthEnd||day===s.monthEnd&&c.time<=s.time);}
function monthClosed(){const c=surveyClock(),s=surveySettings(),day=Number(c.date.slice(8));return day>s.monthEnd||day===s.monthEnd&&c.time>s.time;}
function monthlyResponse(person,date){return person?.monthlyAvailability?.[date.slice(0,7)+'-01'];}
function responseSlots(r,date){return r?.slots?['am','pm'].filter(x=>r.slots[date]?.includes(x)):r?.dates?.includes(date)?['am','pm']:[];}
function effectiveSlots(person,days){
 const mode=surveySettings().mode,w=person.weeklyAvailability?.[days[0]];
 return Object.fromEntries(days.map(d=>{
  const r=mode!=='monthly'&&w?w:mode!=='weekly'?monthlyResponse(person,d):null;
  return [d,r?responseSlots(r,d):guestMode?demoAvailabilitySlots(person,d):[]];
 }));
}
function demoAvailabilitySlots(person,date){return (Array.isArray(person.availableDates)?person.availableDates.includes(date):person.shifts?.includes(new Date(date+'T12:00:00Z').getUTCDay()))?['am','pm']:[];}
function effectiveAttendance(person,days){const slots=effectiveSlots(person,days);return days.filter(d=>slots[d].length);}
function changedSlotLabel(date,slots){const unique=[...new Set(slots)];return !unique.length?'':attendanceDateLabel(date)+' '+(unique.includes('am')&&unique.includes('pm')?'整天':unique.map(slotLabel).join('、'));}
function slotLabel(x){return x==='am'?'上午':x==='pm'?'下午':'未指定班別';}
function slotInputs(date,slots,name,enabled){return '<div class="eb-shift-options">'+['am','pm'].map(x=>`<label class="eb-shift-option"><input type="checkbox" name="${name}" value="${date}:${x}" aria-label="${date} ${slotLabel(x)}" ${slots.includes(x)?'checked':''} ${enabled?'':'disabled'}><span>${slotLabel(x)}</span></label>`).join('')+'</div>';}
function attendanceQuickChoices(){return `<details class="eb-form-more eb-attendance-quick"><summary>快速選擇出勤時段</summary><p class="description">依照你可出勤的時間選擇，可再逐日調整。</p><div class="eb-attendance-quick-buttons">${[['weekday-am','平日上午'],['weekday-pm','平日下午'],['weekend-am','週末上午'],['weekend-pm','週末下午'],['clear','清除選取']].map(([key,label])=>`<button type="button" class="btn" data-attendance-quick="${key}">${label}</button>`).join('')}</div><p role="status" data-quick-result></p></details>`;}
function applyAttendanceQuick(form,key){
 const items=[...form.querySelectorAll('input[name="monthDate"]:not(:disabled),input[name="weeklyDate"]:not(:disabled)')];
 if(!items.length)return;
 for(const input of items){const [date,period]=input.value.split(':'),day=new Date(date+'T12:00:00Z').getUTCDay(),weekend=day===0||day===6;
  if(key==='clear')input.checked=false;
  else if(key===(weekend?'weekend':'weekday')+'-'+period)input.checked=true;
 }
 if(form.id==='monthly-attendance-form')updateMonthPreview();
 const selected=items.filter(input=>input.checked).length;
 form.querySelector('[data-quick-result]').textContent='已選 '+selected+' 個時段，尚未送出。';
}
document.addEventListener('click',e=>{
 const quick=e.target.closest('[data-attendance-quick]');if(quick){const form=quick.closest('form');if(form)applyAttendanceQuick(form,quick.dataset.attendanceQuick);return;}
 const duration=e.target.closest('[data-duration]');if(duration&&duration.closest('#new-task-form')){const form=duration.closest('form');form.elements.minutes.value=duration.dataset.duration;form.elements.minutes.dispatchEvent(new Event('input',{bubbles:true}));}
});
document.addEventListener('input',e=>{if(e.target.matches('#new-task-form input[name="minutes"]'))e.target.form.querySelectorAll('[data-duration]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.duration===e.target.value)));});
document.addEventListener('invalid',e=>{let detail=e.target.closest?.('details.eb-form-more');while(detail){detail.open=true;detail=detail.parentElement?.closest('details.eb-form-more');}},true);
function readSlots(form,name,days){const f=new FormData(form),set=new Set(f.getAll(name));return Object.fromEntries(days.map(d=>[d,['am','pm'].filter(x=>set.has(d+':'+x))]));}
function slotDates(slots){return Object.keys(slots).filter(d=>slots[d].length);}

// Administrators may edit confirmed availability directly, without impersonating a volunteer.
function adminAttendanceButton(person,key,kind,label){
 return `<button type="button" class="btn eb-admin-attendance-btn" data-admin-attendance-person="${safe(person.id)}" data-admin-attendance-key="${safe(key)}" data-admin-attendance-kind="${safe(kind)}">${safe(label)}</button>`;
}
function adminAttendanceDays(key,kind){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(key))return [];
 const d=new Date(key+'T12:00:00Z');
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==key)return [];
 if(kind==='month')return key.endsWith('-01')?monthDays(key):[];
 return kind==='week'&&d.getUTCDay()===1?Array.from({length:7},(_,i)=>shift(key,i)):[];
}
function adminAttendanceResponse(person,key,kind){return (kind==='month'?person.monthlyAvailability:person.weeklyAvailability)?.[key];}
function adminAttendancePreview(person,key,kind,slots,submittedAt){
 const field=kind==='month'?'monthlyAvailability':'weeklyAvailability';
 return {...person,[field]:{...person[field],[key]:{dates:slotDates(slots),slots,submittedAt}}};
}
function adminAttendanceConflicts(person,days){
 return db.tasks.filter(t=>{
  if(t.staffId!==person.id||!days.includes(t.date)||['已完成','已取消','取消','延期','已延期'].includes(t.status))return false;
  const day=(new Date(t.date+'T12:00:00Z').getUTCDay()+6)%7,week=Array.from({length:7},(_,i)=>shift(t.date,i-day)),slots=effectiveSlots(person,week)[t.date];
  return t.shift?!slots.includes(t.shift):slots.length<2;
 });
}
function showAdminAttendance(personId,key,kind){
 if(!guestMode&&(!cloudAdmin||!cloudReady||cloudConflict||cloudDirty)){notify('僅管理員可編輯，請先確認雲端同步');return;}
 const mode=surveySettings().mode,person=db.staff.find(s=>s.id===personId),days=adminAttendanceDays(key,kind);
 if(!person||!days.length||kind==='month'&&mode==='weekly'||kind==='week'&&mode==='monthly')return;
 const requestKey=kind==='month'?'month:'+key:key;
 if(person.weeklyRequests?.[requestKey]?.status==='pending'){notify('此期間已有待審核異動，請先至出勤管理處理申請');return;}
 const original=adminAttendanceResponse(person,key,kind),snapshot=JSON.stringify(original||null),session=cloudSession,isGuest=guestMode,stamp=new Date().toISOString();
 const initial=kind==='week'?effectiveSlots(person,days):Object.fromEntries(days.map(d=>[d,original?responseSlots(original,d):guestMode?demoAvailabilitySlots(person,d):[]]));
 document.querySelector('#admin-attendance-dialog')?.remove();
 const dialog=document.createElement('dialog');dialog.id='admin-attendance-dialog';dialog.className='eb-attendance-reject-dialog';dialog.style.cssText='width:min(620px,calc(100% - 24px));max-width:none;max-height:90vh;overflow:auto';
 const h=surveySettings().hours,label=kind==='month'?`${key.slice(0,4)} 年 ${Number(key.slice(5,7))} 月`:days[0]+' ～ '+days.at(-1);
 dialog.innerHTML=`<form id="admin-attendance-form"><div class="eb-reject-head"><h2>編輯可出勤時間</h2><button type="button" class="eb-reject-close" aria-label="關閉">×</button></div><p><strong>${safe(person.name)}</strong> · ${safe(label)}</p>${kind==='month'?'<label class="field">切換月份<input type="month" name="adminMonth" value="'+key.slice(0,7)+'"></label>':''}<p class="description">上午 ${h.am.join('–')} · 下午 ${h.pm.join('–')}。未勾選的班別為無法出勤。${kind==='month'&&mode==='hybrid'?' 已確認的週出勤優先於月出勤。':''}</p><div class="staff-attendance-list">${days.map(d=>`<div class="staff-attendance-row"><div class="staff-attendance-date"><strong>${safe(attendanceDateLabel(d))}</strong>${person.leaveStart&&person.leaveEnd&&d>=person.leaveStart&&d<=person.leaveEnd?'<span>請假（排程不會指派）</span>':''}</div>${slotInputs(d,initial[d],'adminDate',true)}</div>`).join('')}</div><div data-admin-attendance-feedback role="status" class="description"></div><div class="modal-actions"><button type="button" class="btn" data-admin-attendance-cancel>取消</button><button type="submit" class="btn yellow">儲存出勤</button></div></form>`;
 document.body.appendChild(dialog);
 const form=dialog.querySelector('form'),feedback=dialog.querySelector('[data-admin-attendance-feedback]');
 let busy=false;
 const close=()=>{if(!busy){dialog.close();dialog.remove();}};
 dialog.querySelector('.eb-reject-close').onclick=close;dialog.querySelector('[data-admin-attendance-cancel]').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 const monthInput=form.elements.adminMonth;
 if(monthInput)monthInput.addEventListener('change',()=>{const next=monthInput.value+'-01';if(!adminAttendanceDays(next,'month').length){monthInput.value=key.slice(0,7);return;}if(JSON.stringify(readSlots(form,'adminDate',days))!==JSON.stringify(initial)&&!confirm('尚未儲存目前月份的出勤變更，確定切換月份？')){monthInput.value=key.slice(0,7);return;}close();showAdminAttendance(personId,next,'month');});
 form.addEventListener('submit',async e=>{
  e.preventDefault();e.stopPropagation();if(busy)return;
  const current=db.staff.find(s=>s.id===personId);
  if(!current||session!==cloudSession||isGuest!==guestMode||(!guestMode&&(!cloudAdmin||!cloudReady||cloudConflict||cloudDirty))||surveySettings().mode!==mode||JSON.stringify(adminAttendanceResponse(current,key,kind)||null)!==snapshot||current.weeklyRequests?.[requestKey]?.status==='pending'){feedback.textContent='出勤資料或權限已變更，請關閉後重新開啟。';return;}
  const slots=readSlots(form,'adminDate',days),next=adminAttendancePreview(current,key,kind,slots,new Date().toISOString());
  const previous=new Set(adminAttendanceConflicts(current,days).map(t=>t.id));
  const impacted=adminAttendanceConflicts(next,days).filter(t=>!previous.has(t.id));
  if(impacted.length){feedback.textContent='此變更會影響 '+impacted.length+' 項已安排活動：'+impacted.map(t=>t.date+' '+dog(t.dogId).name+' '+slotLabel(t.shift)).join('、')+'。請先調整這些活動，再回來儲存。';return;}
  if(!slotDates(slots).length&&!confirm('確定此期間皆無法出勤？'))return;
  if(aiDraft&&!confirm('出勤變更後需要重新產生 AI 排程草案，確定儲存？'))return;
  busy=true;form.querySelector('button[type=submit]').disabled=true;
  const field=kind==='month'?'monthlyAvailability':'weeklyAvailability';current[field]=next[field];
  aiDraft=null;
  if(guestMode){busy=false;close();render();notify('示範出勤已儲存，AI 排程將使用更新後的資料');return;}
  save();await cloudPending;
  busy=false;close();render();notify(cloudConflict?'雲端未儲存，請重新整理後再試':'已儲存 '+current.name+' 的可出勤時間');
 });
 dialog.showModal();
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-admin-attendance-person]');if(!el)return;
 e.preventDefault();e.stopImmediatePropagation();showAdminAttendance(el.dataset.adminAttendancePerson,el.dataset.adminAttendanceKey,el.dataset.adminAttendanceKind);
},true);

function shiftSelect(selected){const h=surveySettings().hours;return `<fieldset class="eb-shift-field"><legend>出勤班別</legend><div class="eb-shift-grid">${['am','pm'].map(k=>`<label class="eb-shift-choice"><input type="radio" required name="shift" value="${k}" ${selected===k?'checked':''}><span><strong>${k==='am'?'上午':'下午'}</strong><small>${safe(h[k].join('–'))}</small></span></label>`).join('')}</div></fieldset>`;}

// Explicit, form-local amendment mode; never changes confirmed dates until review.
function attendanceEditState(open,closed,response,request){
 const pending=request?.status==='pending';
 return {pending,closed,locked:pending||!!response,editable:!pending&&!response&&(open||closed)};
}
function attendanceLockControls(state){return state.pending?'<p class="notice">異動申請待審核，日期已鎖定，正式出勤以原確認資料為準。</p>':state.locked?'<p class="notice">'+(state.closed?'調查已截止':'已確認出勤')+'，出勤日期已鎖定。</p><button type="button" class="btn yellow eb-attendance-amend-button" data-attendance-unlock><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20H4V4h12v5M12 16l1-4 7-7 3 3-7 7-4 1Z"/></svg><span>申請異動</span></button>':'';}
function attendanceAmendControls(state){return '<div data-attendance-amend hidden><p class="description">異動須經管理員核准，核准前維持原出勤日期。</p><label class="field">異動原因<input name="reason" maxlength="300" disabled placeholder="請輸入異動原因"></label><div class="toolbar"><button type="button" class="btn" data-attendance-cancel>取消</button><button type="submit" class="btn yellow">送出異動申請</button></div></div>';}
document.addEventListener('click',e=>{const el=e.target.closest('[data-attendance-unlock],[data-attendance-cancel]');if(!el)return;e.preventDefault();e.stopImmediatePropagation();const form=el.closest('form');if(!form)return;if(el.hasAttribute('data-attendance-cancel')){render();return;}if((!guestMode&&(!cloudReady||cloudConflict))||form.dataset.locked!=='true'||form.dataset.pending==='true')return;form.dataset.amending='true';form.querySelectorAll('input[type=checkbox]').forEach(x=>x.disabled=false);const controls=form.querySelector('[data-attendance-amend]');controls.hidden=false;const reason=controls.querySelector('input[name=reason]');reason.disabled=false;reason.required=true;el.hidden=true;reason.focus();},true);
function attendanceMobileWeekday(date){return '週'+'日一二三四五六'[new Date(date+'T12:00:00Z').getUTCDay()];}
function monthlyPanel(){const settings=surveySettings();if(settings.mode==='weekly')return '';const days=nextMonthDays(),key=days[0],mine=surveyPerson(),r=mine?.monthlyAvailability?.[key],req=mine?.weeklyRequests?.['month:'+key],open=monthOpen(),closed=monthClosed(),people=db.staff.filter(s=>s.status!=='暫停服務'),chosen=r?.dates||[],chosenSlots=Object.fromEntries(days.map(d=>[d,responseSlots(r,d)])),state=attendanceEditState(open,closed,r,req),filled=people.filter(s=>s.monthlyAvailability?.[key]).length;
const weekdays='<div class="eb-month-weekdays">'+['一','二','三','四','五','六','日'].map(d=>'<span>週'+d+'</span>').join('')+'</div>';
const blanks='<span class="eb-month-blank" aria-hidden="true"></span>'.repeat((new Date(key+'T12:00:00Z').getUTCDay()+6)%7);
const calendar=(cells)=>weekdays+'<div class="eb-month-grid">'+blanks+cells+'</div>';
const shiftCounts=days.map(d=>['am','pm'].map(x=>people.filter(s=>responseSlots(s.monthlyAvailability?.[key],d).includes(x)&&!(s.leaveStart&&s.leaveEnd&&d>=s.leaveStart&&d<=s.leaveEnd)).length)),unknown=days.map(d=>people.filter(s=>!s.monthlyAvailability?.[key]&&!(s.leaveStart&&s.leaveEnd&&d>=s.leaveStart&&d<=s.leaveEnd)).length),tones=shiftCounts.map((n,i)=>staffingTone(Math.min(...n),settings.min,unknown[i]));
return `<section class="glass panel eb-month-panel"><div class="panel-heading"><div><h2><span data-attendance-part="personal">下月出勤調查</span><span data-attendance-part="team">下月團隊出勤</span></h2><p>開放日期：${attendanceDateLabel(monthSurveyDate(settings.monthStart))} · 截止日期：${attendanceDateLabel(monthSurveyDate(settings.monthEnd))} ${settings.time}（台灣時間）</p></div><span class="badge-status" data-attendance-part="personal">${r?'已填寫':open?'尚未填寫':closed?'可補填':'尚未開放'}</span></div><div class="eb-month-layout">${mine?`<form data-attendance-part="personal" id="monthly-attendance-form" class="eb-month-section" data-locked="${state.locked}" data-pending="${state.pending}" data-closed="${state.closed}"><div class="eb-month-heading"><div><span class="eb-month-kicker">我的可出勤日期</span><h3>${key.slice(0,4)} 年 ${Number(key.slice(5,7))} 月</h3></div><span class="eb-month-count" id="eb-month-count">已選 ${chosen.length} 天</span></div><p class="description">每一天可分別勾選上午 ${settings.hours.am.join('–')}、下午 ${settings.hours.pm.join('–')}。</p><div class="eb-month-legend"><span><i class="eb-month-swatch selected"></i>可出勤</span><span><i class="eb-month-swatch"></i>未選取</span></div>${attendanceQuickChoices()}${calendar(days.map(d=>`<div class="eb-shift-cell"><span class="eb-month-date">${Number(d.slice(8))}<small class="eb-mobile-date-weekday">${attendanceMobileWeekday(d)}</small></span>${slotInputs(d,chosenSlots[d],"monthDate",state.editable)}</div>`).join(''))}${attendanceLockControls(state)}${state.locked&&!state.pending?attendanceAmendControls(state):''}${state.editable?`<div class="eb-month-actions"><button type="button" class="link-btn" data-month-clear>清除選取</button><button class="btn yellow" type="submit">${closed&&r?'提出異動申請':closed?'補填出勤日期':r?'儲存變更':'確認送出'}</button></div>`:''}${req?`<p class="description">異動狀態：${({pending:'待審核',approved:'已核准',rejected:'已退回',superseded:'已由新填寫取代'})[req.status]}</p>`:''}</form>`:'<p data-attendance-part="personal">請先綁定照護人員資料。</p>'}${(cloudAdmin||guestMode)?`<section class="eb-month-section eb-staffing-overview" data-attendance-part="team"><div class="eb-month-heading"><div><span class="eb-month-kicker">團隊出勤管理</span><h3>下月人力概況</h3></div><span class="eb-month-count">${filled} / ${people.length} 位已填</span></div><div class="eb-month-summary"><div><small>已填寫</small><strong>${filled}<small> 人</small></strong></div><div><small>待填寫</small><strong>${people.length-filled}<small> 人</small></strong></div><div><small>確認人力不足</small><strong id="eb-month-shortage-count">${tones.filter(t=>t==='shortage').length}<small> 天</small></strong></div><div><small>待確認人力</small><strong id="eb-month-pending-count">${tones.filter(t=>t==='pending').length}<small> 天</small></strong></div></div><div class="eb-month-legend"><span><i class="eb-month-swatch selected"></i>人力足夠</span><span><i class="eb-month-swatch pending"></i>待確認</span><span><i class="eb-month-swatch shortage"></i>確認不足</span></div>${calendar(days.map((d,i)=>`<div data-month-stat="${d}" class="eb-month-stat ${tones[i]}"><span class="eb-month-stat-date">${Number(d.slice(8))}<small class="eb-mobile-date-weekday">${attendanceMobileWeekday(d)}</small></span>${staffingShiftRows(shiftCounts[i],settings.min,unknown[i])}</div>`).join(''))}<p id="eb-month-preview-note" class="description" role="status" hidden>即時預覽 · 尚未儲存，其他成員及 AI 排程仍使用已確認的資料。</p><p class="description eb-month-footnote">每班最低 ${settings.min} 人。${filled<people.length?'待確認表示尚有未回覆人員可能補足；不足表示即使未回覆者均可出勤，仍低於門檻。':'統計已排除請假日期。'}</p></section>`:''}</div></section>`;}
function staffingTone(n,min,unknown=0){return n>=min?'enough':n+unknown>=min?'pending':'shortage';}
function staffingShiftRows(nums,min,unknown=0){return '<div class="eb-staffing-shifts">'+['上午','下午'].map((label,i)=>{const tone=staffingTone(nums[i],min,unknown),state={enough:'足夠',pending:'待確認',shortage:'不足'}[tone];return '<div class="eb-staffing-shift is-'+tone+'" aria-label="'+label+'：已確認 '+nums[i]+' 人，'+state+'"><span>'+label+'</span><strong>'+Number(nums[i])+'<small>人</small></strong><small class="eb-shift-state">'+state+'</small></div>';}).join('')+'</div>';}
function updateMonthPreview(){
 const form=document.querySelector('#monthly-attendance-form');if(!form)return;
 const preview=readSlots(form,'monthDate',nextMonthDays()),chosen=new Set(slotDates(preview));
 const el=document.querySelector('#eb-month-count');if(el)el.textContent='已選 '+chosen.size+' 天';
 if(!(cloudAdmin||guestMode)||form.dataset.pending==='true')return;
 const mine=surveyPerson(),key=nextMonthDays()[0],settings=surveySettings(),people=db.staff.filter(s=>s.status!=='暫停服務');
 const saved=new Set(mine?.monthlyAvailability?.[key]?.dates||[]);
 const changed=nextMonthDays().some(d=>preview[d].join()!==responseSlots(mine?.monthlyAvailability?.[key],d).join());
 let shortages=0,pendingDays=0;
 document.querySelectorAll('[data-month-stat]').forEach(cell=>{
 const date=cell.dataset.monthStat;
 const nums=['am','pm'].map(x=>people.filter(p=>!(p.leaveStart&&p.leaveEnd&&date>=p.leaveStart&&date<=p.leaveEnd)&&(p.id===mine?.id?preview[date]?.includes(x):responseSlots(p.monthlyAvailability?.[key],date).includes(x))).length);const n=Math.min(...nums);
 const unknown=people.filter(p=>p.id!==mine?.id&&!p.monthlyAvailability?.[key]&&!(p.leaveStart&&p.leaveEnd&&date>=p.leaveStart&&date<=p.leaveEnd)).length,tone=staffingTone(n,settings.min,unknown);
 for(const t of ['shortage','enough','pending'])cell.classList.toggle(t,t===tone);
 cell.querySelector('.eb-staffing-shifts').outerHTML=staffingShiftRows(nums,settings.min,unknown);if(tone==='shortage')shortages++;if(tone==='pending')pendingDays++;
 });
 const total=document.querySelector('#eb-month-shortage-count');if(total)total.innerHTML=shortages+'<small> 天</small>';
 const pendingTotal=document.querySelector('#eb-month-pending-count');if(pendingTotal)pendingTotal.innerHTML=pendingDays+'<small> 天</small>';
 const note=document.querySelector('#eb-month-preview-note');if(note)note.hidden=!changed;
}
document.addEventListener('change',e=>{if(e.target.matches('#monthly-attendance-form input[name="monthDate"]'))updateMonthPreview();});
document.addEventListener('click',e=>{if(!e.target.closest('[data-month-clear]'))return;document.querySelectorAll('#monthly-attendance-form input[name="monthDate"]:not(:disabled)').forEach(x=>x.checked=false);updateMonthPreview();});
document.addEventListener('submit',async e=>{if(e.target.id!=='monthly-attendance-form')return;e.preventDefault();e.stopImmediatePropagation();const mine=surveyPerson();if(!mine||(!guestMode&&(!cloudReady||cloudConflict))||surveySettings().mode==='weekly'||!monthOpen()&&!monthClosed())return;const days=nextMonthDays(),key=days[0],f=new FormData(e.target),slots=readSlots(e.target,'monthDate',days),dates=slotDates(slots);const state=attendanceEditState(monthOpen(),monthClosed(),mine.monthlyAvailability?.[key],mine.weeklyRequests?.['month:'+key]);if(state.pending||state.locked&&e.target.dataset.amending!=='true'||!state.editable&&!state.locked)return;if(!dates.length&&!confirm('確定下月皆無法出勤？'))return;if(mine.monthlyAvailability?.[key]||surveyAffected(mine,days,dates,slots).length){const reason=String(f.get('reason')||'').trim()||(!mine.monthlyAvailability?.[key]?prompt('請填寫異動原因',''):'');if(!reason?.trim()){notify('請填寫異動原因');return;}mine.weeklyRequests={...mine.weeklyRequests,['month:'+key]:{dates,slots,reason:reason.trim().slice(0,300),status:'pending',submittedAt:new Date().toISOString()}};await surveySave('下月異動已送出');return;}mine.monthlyAvailability={...mine.monthlyAvailability,[key]:{dates,slots,submittedAt:new Date().toISOString()}};if(mine.weeklyRequests?.['month:'+key]?.status==='pending'){mine.weeklyRequests['month:'+key].status='superseded';}await surveySave('下月出勤已送出');},true);
function surveyOpen(key=surveyDays()[0]){const c=surveyClock(),s=surveySettings(),end=weeklyDeadline(key);return c.date>=weeklyOpening(key)&&(c.date<end||c.date===end&&c.time<=s.time);}
function surveyClosed(key=surveyDays()[0]){const c=surveyClock(),s=surveySettings(),end=weeklyDeadline(key);return c.date>end||c.date===end&&c.time>s.time;}
function surveyPerson(){return db.staff.find(s=>s.id===myStaffId());}
function surveyAffected(person,days,dates,slots){return db.tasks.filter(t=>t.staffId===person.id&&days.includes(t.date)&&(!dates.includes(t.date)||slots&&(t.shift?!slots[t.date]?.includes(t.shift):slots[t.date]?.length<2))&&!['已完成','已取消'].includes(t.status));}
function attendanceReviewNotices(){
 const person=surveyPerson();if(!cloudReady||guestMode||!person)return [];
 return Object.entries(person.weeklyRequests||{}).filter(([,r])=>['approved','rejected'].includes(r.status)&&r.reviewedAt).map(([period,r])=>({period,status:r.status,reason:r.reviewNote||'',at:r.reviewedAt})).sort((a,b)=>b.at.localeCompare(a.at));
}
function attendanceReviewKey(n){return n.period+'|'+n.at+'|'+n.status;}
function attendanceReadKeys(){try{return JSON.parse(localStorage.getItem('ebond-attendance-read:'+surveyPerson()?.id)||'[]');}catch{return [];}}
function attendanceUnread(n){return !attendanceReadKeys().includes(attendanceReviewKey(n));}
function attendancePeriodLabel(period){return period.startsWith('month:')?period.slice(6,10)+' 年 '+Number(period.slice(11,13))+' 月':period+' ～ '+shift(period,6);}
function showAttendanceReject(person,week){
 document.querySelector('#attendance-reject-dialog')?.remove();
 const dialog=document.createElement('dialog');dialog.id='attendance-reject-dialog';dialog.className='eb-attendance-reject-dialog';
 dialog.innerHTML=`<form><div class="eb-reject-head"><h2>退回異動申請</h2><button type="button" class="eb-reject-close" aria-label="關閉">×</button></div><p class="description">${safe(person.name)} · ${safe(attendancePeriodLabel(week))}</p><p class="description">請說明退回原因，申請人將收到通知，原出勤日期維持不變。</p><label class="field">退回原因（必填）<textarea name="reason" required maxlength="300" rows="4" placeholder="請輸入退回原因"></textarea></label><div class="modal-actions"><button type="button" class="btn eb-reject-cancel">取消</button><button type="submit" class="btn eb-reject-submit">確認退回</button></div></form>`;
 document.body.appendChild(dialog);const close=()=>{dialog.close();dialog.remove();};dialog.querySelector('.eb-reject-close').onclick=close;dialog.querySelector('.eb-reject-cancel').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();e.stopPropagation();const reason=dialog.querySelector('textarea').value.trim();if(!reason){dialog.querySelector('textarea').setCustomValidity('請填寫退回原因');dialog.querySelector('textarea').reportValidity();return;}if(!guestMode&&(!cloudAdmin||!cloudReady||cloudConflict)){notify('目前無法審核，請確認雲端連線');return;}const current=db.staff.find(s=>s.id===person.id)?.weeklyRequests?.[week];if(current?.status!=='pending'){close();notify('此申請已處理');return;}current.reviewNote=reason.slice(0,300);current.status='rejected';current.reviewedAt=new Date().toISOString();close();await surveySave('已退回異動申請');});
 dialog.querySelector('textarea').addEventListener('input',e=>e.target.setCustomValidity(''));dialog.showModal();dialog.querySelector('textarea').focus();
}
function surveyPending(){return db.staff.flatMap(s=>Object.entries(s.weeklyRequests||{}).filter(([,r])=>r.status==='pending').map(([week,r])=>({s,week,r})));}
function surveyNotice(){if(!cloudReady||guestMode)return '';const c=surveyClock(),settings=surveySettings(),key=surveyDays(0)[0],mine=surveyPerson();const pending=cloudAdmin?surveyPending().length:0;const missing=cloudAdmin?db.staff.filter(s=>s.status!=='暫停服務'&&!s.weeklyAvailability?.[key]).length:0;let msg=[];if(settings.mode!=='weekly'&&mine&&monthOpen()&&!mine.monthlyAvailability?.[nextMonthDays()[0]])msg.push('下月出勤調查已開放，截止日期：'+attendanceDateLabel(monthSurveyDate(settings.monthEnd))+' '+settings.time+'。');if(settings.mode!=='monthly'&&mine&&!mine.weeklyAvailability?.[key]&&surveyOpen(key))msg.push((c.day>=settings.remind?'每週出勤尚未填寫。':'每週出勤調查已開放。')+'截止日期：'+attendanceDateLabel(weeklyDeadline(key))+' '+settings.time+'。');if(pending)msg.push(pending+' 筆出勤異動待審核。');if(settings.mode!=='monthly'&&cloudAdmin&&missing&&surveyOpen(key)&&c.day>=settings.remind)msg.push(missing+' 位照護人員尚未填寫，截止日期：'+attendanceDateLabel(weeklyDeadline(key))+' '+settings.time+'。');return msg.join(' ');}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-attendance-scope]');if(!button)return;
 e.preventDefault();e.stopImmediatePropagation();
 if((!guestMode&&(!cloudAdmin||!cloudReady))||!['team','personal'].includes(button.dataset.attendanceScope))return;
 attendanceScope=button.dataset.attendanceScope;
 const panel=document.querySelector('.eb-attendance-scope');if(panel)panel.dataset.scope=attendanceScope;
 document.querySelectorAll('[data-attendance-scope]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.attendanceScope===attendanceScope)));
},true);
document.addEventListener('click',e=>{const el=e.target.closest('[data-attendance-week]');if(!el)return;e.preventDefault();e.stopImmediatePropagation();attendanceWeekChoice=Math.max(1-surveySettings().leadWeeks,Math.min(0,attendanceWeekChoice+Number(el.dataset.attendanceWeek)));render();},true);
function attendanceBatchMarkup(){return testToolsVisible()?`<details class="glass panel" style="margin-bottom:16px"><summary>測試用 · 批次填入可出勤時間</summary><p class="description">使用目前團隊名單，補入本月與下月的上午、下午模擬班別。保留已有非空白回覆；跳過暫停服務、請假及待審核異動。</p><button type="button" class="btn yellow" data-fill-attendance>預覽並填入所有人員出勤</button></details>`:'';}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-fill-attendance]');if(!el)return;e.preventDefault();e.stopImmediatePropagation();
 if(!testToolsVisible()||cloudConflict||cloudDirty||cloudBusy){notify('請先確認管理員權限及同步完成');return;}
 try{
  const draft=window.EbondTestSeed.fillAttendance(db,today,{replaceEmpty:true});
  if(!draft.count){notify('本月及下月沒有可補填的出勤資料；請查看既有人員限制');return;}
  if(!confirm('將寫入正式團隊的測試出勤：'+draft.month.slice(0,7)+'、'+draft.next.slice(0,7)+'。\n服務中 '+draft.people+' 位，將更新 '+draft.changed+' 位、'+draft.count+' 份週／月出勤（包含已填但零天的回覆）。\n保留已有出勤日期的回覆，不變更請假、停用或待審核資料。確定寫入？'))return;
  if(guestMode||!cloudAdmin||!cloudReady||cloudConflict||cloudDirty||cloudBusy)return notify('同步狀態變更，請重新預覽');
  cloudBusy=true;el.disabled=true;db.staff=draft.staff;aiDraft=null;save();await cloudPending;
  cloudBusy=false;render();notify(cloudConflict?'出勤未同步，請重新整理再試':'已同步 '+draft.changed+' 位照護人員的測試出勤，請返回陪伴排程重新產生草案');
 }catch(err){cloudBusy=false;notify(err.message||'無法補填出勤');}
},true);
function attendancePage(){return title('出勤管理','')+(guestMode?attendancePanel():cloudReady?attendanceBatchMarkup()+attendancePanel():'<div class="glass panel"><p>請登入正式帳號並完成雲端同步後使用出勤管理。</p></div>');}
function hybridMonthReady(person,days){return !!person&&days.every(d=>!!monthlyResponse(person,d));}
function attendancePanel(){const days=surveyDays(),key=days[0],mine=surveyPerson(),response=mine?.weeklyAvailability?.[key],request=mine?.weeklyRequests?.[key],open=surveyOpen(),closed=surveyClosed(),settings=surveySettings(),people=db.staff.filter(s=>s.status!=='暫停服務'),missing=people.filter(s=>!days.every(d=>settings.mode!=='monthly'&&s.weeklyAvailability?.[key]||settings.mode!=='weekly'&&monthlyResponse(s,d))).length,state=attendanceEditState(open,closed,response,request);
const hybridReady=settings.mode==='hybrid'&&!response&&hybridMonthReady(mine,days),quickConfirm=hybridReady&&state.editable,baseline=mine?effectiveAttendance(mine,days):[];
const can=(s,d)=>effectiveAttendance(s,days).includes(d)&&!(s.leaveStart&&s.leaveEnd&&d>=s.leaveStart&&d<=s.leaveEnd);
const pick=(name,label,items,value)=>`<div class="field"><span>${label}</span>${careSelect(name,items.map(([id,name])=>({id:String(id),name})),String(value),'選擇'+label)}</div>`;
const weekdayOptions=Array.from({length:7},(_,i)=>[i,'週'+'一二三四五六日'[i]]);
const settingsForm=(cloudAdmin||guestMode)?`<details style="margin:12px 0"><summary>出勤調查設定</summary><form id="weekly-settings-form"><div class="two-cols">${pick('mode','排班模式',[['weekly','每週排班'],['monthly','每月排班'],['hybrid','混合式排班']],settings.mode)}<label class="field">每月開放日<input type="number" name="monthStart" min="1" max="28" value="${settings.monthStart}" required></label><label class="field">每月截止日<input type="number" name="monthEnd" min="1" max="28" value="${settings.monthEnd}" required></label>${pick('leadWeeks','提前調查週數',[[1,'提前一週'],[2,'提前兩週']],settings.leadWeeks)}${pick('start','開放日',weekdayOptions,settings.start)}${pick('end','截止日',weekdayOptions,settings.end)}<label class="field">截止時間<input type="time" name="time" value="${settings.time}" required></label>${pick('remind','提醒日',weekdayOptions,settings.remind)}<label class="field">上午開始<input type="time" name="amStart" value="${settings.hours.am[0]}" required></label><label class="field">上午結束<input type="time" name="amEnd" value="${settings.hours.am[1]}" required></label><label class="field">下午開始<input type="time" name="pmStart" value="${settings.hours.pm[0]}" required></label><label class="field">下午結束<input type="time" name="pmEnd" value="${settings.hours.pm[1]}" required></label><label class="field">每班最低出勤人數<input type="number" name="min" min="1" max="100" value="${settings.min}" required></label></div><button class="btn yellow" type="submit">儲存調查設定</button></form></details>`:'';
const pending=(cloudAdmin||guestMode)?surveyPending().map(({s,week,r})=>{const dates=week.startsWith('month:')?monthDays(week.slice(6)):Array.from({length:7},(_,i)=>shift(week,i));const impacted=surveyAffected(s,dates,r.dates,r.slots);const monthly=week.startsWith('month:'),original=monthly?(s.monthlyAvailability?.[week.slice(6)]?.dates||[]):(s.weeklyAvailability?.[week]?.dates||effectiveAttendance(s,dates));const oldSlots=monthly?Object.fromEntries(dates.map(d=>[d,responseSlots(s.monthlyAvailability?.[week.slice(6)],d)])):effectiveSlots(s,dates);const added=dates.map(d=>changedSlotLabel(d,responseSlots(r,d).filter(x=>!oldSlots[d].includes(x)))).filter(Boolean),removed=dates.map(d=>changedSlotLabel(d,oldSlots[d].filter(x=>!responseSlots(r,d).includes(x)))).filter(Boolean);const period=monthly?week.slice(6,10)+' 年 '+Number(week.slice(11,13))+' 月':dates[0]+' ～ '+dates[6];return `<div class="glass panel" style="margin:10px 0"><strong>${safe(s.name)} · ${safe(period)}</strong>${added.length?`<p style="color:#50704b">新增出勤：${safe(added.join('、'))}</p>`:''}${removed.length?`<p style="color:#a46d4e">取消出勤：${safe(removed.join('、'))}</p>`:''}${!added.length&&!removed.length?'<p class="description">出勤日期無變更</p>':''}<p>原因：${safe(r.reason)}</p><p>受影響活動：${impacted.length} 項</p>${impacted.length?`<p class="description">${impacted.map(t=>safe(t.date+' '+dog(t.dogId).name+' '+t.activity)).join('；')}。請先調整這些活動，再核准。</p>`:''}<div class="toolbar"><button type="button" class="btn yellow" data-week-review="approve" data-person="${safe(s.id)}" data-week="${safe(week)}">核准</button><button type="button" class="btn" data-week-review="reject" data-person="${safe(s.id)}" data-week="${safe(week)}">退回</button></div></div>`;}).join(''):'';
const scope=(cloudAdmin||guestMode)?attendanceScope:'personal';
const tabs=(cloudAdmin||guestMode)?`<div class="eb-attendance-tabs" role="group" aria-label="出勤管理檢視"><button type="button" data-attendance-scope="team" aria-pressed="${scope==='team'}">團隊出勤</button><button type="button" data-attendance-scope="personal" aria-pressed="${scope==='personal'}">我的出勤</button></div>`:'';
return tabs+`<div class="eb-attendance-scope" data-scope="${scope}">`+monthlyPanel()+`<div class="glass panel" id="weekly-attendance-panel" style="margin-bottom:20px"><div class="panel-heading"><div><h2><span data-attendance-part="team">全體出勤狀況</span><span data-attendance-part="personal">${settings.mode==='monthly'?'每週人力概況':settings.mode==='hybrid'?'每週出勤確認':'每週出勤調查'}</span></h2><p>${settings.mode==='monthly'?'':`截止日期：${attendanceDateLabel(weeklyDeadline(key))} ${settings.time}（台灣時間）`}</p></div><span class="badge-status" data-attendance-part="personal">${response?'已填寫':open?'尚未填寫':closed?'已截止':'尚未開放'}</span></div><div class="eb-attendance-week-nav" role="group" aria-label="切換出勤週次"><button class="icon-button" type="button" data-attendance-week="-1" aria-label="上一週" ${attendanceWeekChoice<=1-settings.leadWeeks?'disabled':''}>‹</button><div><strong>${days[0]} – ${days[6]}</strong><small>提前 ${settings.leadWeeks} 週調查</small></div><button class="icon-button" type="button" data-attendance-week="1" aria-label="下一週" ${attendanceWeekChoice>=0?'disabled':''}>›</button></div>${settingsForm?'<div data-attendance-part="team">'+settingsForm+'</div>':''}${surveyNotice()?'<p class="notice">'+safe(surveyNotice())+'</p>':''}${settings.mode==='monthly'?'<p data-attendance-part="personal">依每月出勤調查安排，無須每週重填。</p>':mine?`<form data-attendance-part="personal" id="weekly-attendance-form" data-locked="${state.locked}" data-pending="${state.pending}" data-closed="${state.closed}" data-quick-confirm="${quickConfirm}" data-period="${key}"><p class="description">${quickConfirm?`已自動帶入每月出勤資料，共 ${Object.values(effectiveSlots(mine,days)).flat().length} 班，不必重新勾選。`:settings.mode==='hybrid'&&!response&&!hybridReady?'部分月份尚未填寫，請確認本週全部可出勤日期。 ':'出勤意願不是正式班表。'}</p><p class="description">上午 ${settings.hours.am.join('–')} · 下午 ${settings.hours.pm.join('–')}</p>${attendanceQuickChoices()}<div class="eb-month-weekdays">${[...'一二三四五六日'].map(d=>`<span>週${d}</span>`).join('')}</div><div class="eb-month-grid">${days.map(d=>`<div class="eb-shift-cell"><span class="eb-month-date">${Number(d.slice(8))}<small class="eb-mobile-date-weekday">${attendanceMobileWeekday(d)}</small></span>${slotInputs(d,effectiveSlots(mine,days)[d],"weeklyDate",state.editable&&!quickConfirm)}</div>`).join('')}</div>${attendanceLockControls(state)}${state.locked&&!state.pending?attendanceAmendControls(state):''}${quickConfirm?`<div class="toolbar" data-week-quick-actions style="margin-top:12px"><button class="btn yellow" type="submit">確認，出勤日期沒有變動</button><button class="btn" type="button" data-week-edit>我的出勤日期有變動</button></div><div data-week-edit-actions hidden><label class="field">異動原因<input name="reason" maxlength="300" disabled placeholder="請輸入異動原因"></label><div class="toolbar"><button type="button" class="btn" data-attendance-cancel>取消</button><button class="btn yellow" type="submit">送出異動申請</button></div></div>`:state.editable?`<div class="toolbar" style="margin-top:12px">${settings.mode==='weekly'?'<button type="button" class="btn" id="weekly-reuse">沿用上週</button>':''}<button class="btn yellow" type="submit">${closed?'補填出勤日期':'確認送出'}</button></div>`:!state.locked?'<p>調查尚未開放。</p>':''}${request?`<p class="description">異動申請：${({pending:'待審核',approved:'已核准',rejected:'已退回'})[request.status]||''} ${safe(request.reviewNote||'')}</p>`:''}</form>`:'<p class="description" data-attendance-part="personal">請先由管理員綁定自己的照護人員資料，才能填寫出勤。</p>'}${(cloudAdmin||guestMode)?`<section data-attendance-part="team"><p class="description">出勤資料完整 ${people.length-missing} / ${people.length} 位；尚待確認 ${missing} 位</p><div class="table-scroll eb-attendance-table-wrap"><table class="schedule-table eb-attendance-table"><thead><tr><th>照護人員</th>${days.map(d=>`<th>${d.slice(5)}</th>`).join('')}</tr></thead><tbody>${people.map(s=>`<tr><td><strong class="eb-attendance-person-name">${safe(s.name)}</strong><div class="eb-attendance-person-actions">${settings.mode!=='monthly'?adminAttendanceButton(s,key,'week','編輯週出勤'):''}${settings.mode!=='weekly'?adminAttendanceButton(s,key.slice(0,7)+'-01','month','編輯月出勤'):''}</div></td>${days.map(d=>`<td data-mobile-date="${d.slice(5)} ${attendanceMobileWeekday(d)}">${!(settings.mode!=='monthly'&&s.weeklyAvailability?.[key])&&!(settings.mode!=='weekly'&&monthlyResponse(s,d))?'待填':can(s,d)?effectiveSlots(s,days)[d].map(slotLabel).join('、'):'—'}</td>`).join('')}</tr>`).join('')}<tr><th>可出勤人數</th>${days.map(d=>{const nums=['am','pm'].map(x=>people.filter(s=>can(s,d)&&effectiveSlots(s,days)[d].includes(x)).length);const unknown=people.filter(s=>!(settings.mode!=='monthly'&&s.weeklyAvailability?.[key])&&!(settings.mode!=='weekly'&&monthlyResponse(s,d))&&!(s.leaveStart&&s.leaveEnd&&d>=s.leaveStart&&d<=s.leaveEnd)).length,tone=staffingTone(Math.min(...nums),settings.min,unknown);return `<td data-mobile-date="${d.slice(5)} ${attendanceMobileWeekday(d)}">上午 ${nums[0]} / 下午 ${nums[1]}<small class="eb-week-staffing ${tone}">${{shortage:'人力不足',pending:'待確認',enough:'人力足夠'}[tone]}</small></td>`;}).join('')}</tr></tbody></table></div><h3 style="margin-top:18px">異動申請審核</h3>${pending||'<p class="description">目前沒有待審核申請。</p>'}</section>`:''}</div></div>`;}
document.addEventListener('click',e=>{const el=e.target.closest('[data-week-edit]');if(!el)return;e.preventDefault();e.stopImmediatePropagation();const form=el.closest('form');if(!form||form.dataset.quickConfirm!=='true'||(!guestMode&&(!cloudReady||cloudConflict))||form.dataset.period!==surveyDays()[0])return;form.dataset.weekEditing='true';form.querySelectorAll('input[type=checkbox]').forEach(x=>x.disabled=false);form.querySelector('[data-week-quick-actions]').hidden=true;const edit=form.querySelector('[data-week-edit-actions]');edit.hidden=false;const reason=edit.querySelector('input[name=reason]');if(reason){reason.disabled=false;reason.required=true;}},true);
async function surveySave(message){if(guestMode){render();notify(message+'（僅本次體驗）');return;}save();await cloudPending;render();notify(cloudConflict?'雲端未儲存，請重新整理後再試':message);}
document.addEventListener('click',async e=>{const el=e.target.closest('#weekly-reuse,[data-week-review],[data-week-notice]');if(!el)return;e.preventDefault();e.stopImmediatePropagation();if(el.hasAttribute('data-week-notice')){closeNotificationPopover();attendanceWeekChoice=0;page='出勤管理';view='';render();return;}if(el.id==='weekly-reuse'){if(el.closest('form')?.querySelector('input[type=checkbox]:disabled'))return;const days=surveyDays(),prev=surveyPerson()?.weeklyAvailability?.[shift(days[0],-7)];if(!prev){notify('尚無上週出勤紀錄');return;}document.querySelectorAll('#weekly-attendance-form input[type=checkbox]').forEach(x=>{const [d,slot]=x.value.split(':');x.checked=responseSlots(prev,shift(d,-7)).includes(slot);});return;}if(!guestMode&&(!cloudAdmin||!cloudReady||cloudConflict))return;const person=db.staff.find(s=>s.id===el.dataset.person),week=el.dataset.week,r=person?.weeklyRequests?.[week];if(r?.status!=='pending')return;const dates=week.startsWith('month:')?monthDays(week.slice(6)):Array.from({length:7},(_,i)=>shift(week,i));if(el.dataset.weekReview==='approve'){if(surveyAffected(person,dates,r.dates,r.slots).length){notify('請先調整受影響的活動');return;}if(week.startsWith('month:'))person.monthlyAvailability={...person.monthlyAvailability,[week.slice(6)]:{dates:r.dates,...(r.slots?{slots:r.slots}:{}),submittedAt:new Date().toISOString()}};else person.weeklyAvailability={...person.weeklyAvailability,[week]:{dates:r.dates,...(r.slots?{slots:r.slots}:{}),submittedAt:new Date().toISOString()}};r.status='approved';}else{showAttendanceReject(person,week);return;}r.reviewedAt=new Date().toISOString();await surveySave('已處理異動申請');},true);
document.addEventListener('submit',async e=>{if(!['weekly-attendance-form','weekly-settings-form'].includes(e.target.id))return;e.preventDefault();e.stopImmediatePropagation();if(!guestMode&&(!cloudReady||cloudConflict)){notify('請先確認雲端同步');return;}const f=new FormData(e.target);if(e.target.id==='weekly-settings-form'){if(!(cloudAdmin||guestMode))return;const start=Number(f.get('start')),end=Number(f.get('end')),remind=Number(f.get('remind')),min=Number(f.get('min')),time=String(f.get('time'));if(![start,end,remind].every(n=>Number.isInteger(n)&&n>=0&&n<=6)||start>end||remind<start||remind>end||!Number.isInteger(min)||min<1||min>100||!/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)){notify('請確認開放、提醒及截止時間順序');return;}const mode=String(f.get('mode')),monthStart=Number(f.get('monthStart')),monthEnd=Number(f.get('monthEnd'));if(!['weekly','monthly','hybrid'].includes(mode)||!Number.isInteger(monthStart)||!Number.isInteger(monthEnd)||monthStart<1||monthEnd>28||monthStart>monthEnd){notify('請確認每月調查日期');return;}const leadWeeks=Number(f.get('leadWeeks'));if(![1,2].includes(leadWeeks))return;const hours=CareValidation.shiftHours({am:[String(f.get('amStart')),String(f.get('amEnd'))],pm:[String(f.get('pmStart')),String(f.get('pmEnd'))]});if(!hours){notify('班別開始時間須早於結束時間，上午與下午不得重疊');return;}attendanceWeekChoice=0;db.attendanceSettings={start,end,remind,min,time,mode,monthStart,monthEnd,leadWeeks,hours};await surveySave('調查設定已儲存');return;}const mine=surveyPerson();if(!mine||surveySettings().mode==='monthly'||!surveyOpen()&&!surveyClosed())return;const days=surveyDays();if(e.target.dataset.period!==days[0]){notify('調查週次已變更，請重新整理');return;}const quick=e.target.dataset.quickConfirm==='true'&&e.target.dataset.weekEditing!=='true';if(quick&&!hybridMonthReady(mine,days)){notify('每月資料尚未完整，請重新整理');return;}const slots=quick?effectiveSlots(mine,days):readSlots(e.target,'weeklyDate',days),dates=slotDates(slots);const state=attendanceEditState(surveyOpen(),surveyClosed(),mine.weeklyAvailability?.[days[0]],mine.weeklyRequests?.[days[0]]);if(state.pending||state.locked&&e.target.dataset.amending!=='true'||!state.editable&&!state.locked)return;if(!dates.length&&!confirm('確定下週皆無法出勤？'))return;if(mine.weeklyAvailability?.[days[0]]||e.target.dataset.weekEditing==='true'||surveyAffected(mine,days,dates,slots).length){const reason=String(f.get('reason')||'').trim()||(!mine.weeklyAvailability?.[days[0]]&&e.target.dataset.weekEditing!=='true'?prompt('已有活動受影響，請填寫異動原因',''):'');if(!reason?.trim()){notify('請填寫異動原因');return;}mine.weeklyRequests={...mine.weeklyRequests,[days[0]]:{dates,slots,reason:reason.trim().slice(0,300),status:'pending',submittedAt:new Date().toISOString()}};await surveySave('異動申請已送出');return;}mine.weeklyAvailability={...mine.weeklyAvailability,[days[0]]:{dates,slots,submittedAt:new Date().toISOString()}};await surveySave('每週出勤已送出');},true);

const mobileNavLabels={'首頁':'首頁','一週照護排程':'排程','照護紀錄':'紀錄','團隊通訊':'通訊'};
const mobileMorePages=['資料管理','統計資料','出勤管理'];
function sidebarNavIcon(name){
 const paths={
  '首頁':'<path d="m3 10 9-7 9 7M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 21v-6h4v6"/>',
  '資料管理':'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 11h18"/>',
  '一週照護排程':'<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M8 3v4m8-4v4M4 10h16m-12 5h3m2 0h3"/>',
  '照護紀錄':'<path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="8" y="3" width="8" height="4" rx="1.5"/><path d="M8 12h8m-8 4h6"/>',
  '統計資料':'<path d="M4 4v14a2 2 0 0 0 2 2h14M8 15v-4m5 4V7m5 8v-5"/>',
  '出勤管理':'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  '團隊通訊':'<path d="M20.5 11.7a8.5 8.5 0 0 1-8.5 8.5H9l-5 1 1.3-4.5a8.5 8.5 0 1 1 15.2-5Z"/><path d="M8 11.5h8"/>'
 };
 return '<svg class="eb-nav-glyph" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||'')+'</svg>';
}
// Capture the visible pill before render() replaces the content, then animate
// a decorative layer to the new active button. Source state remains in the buttons.
function setSidebarCollapsed(shell,collapsed){
 shell.dataset.sidebarCollapsed=String(collapsed);
 const toggle=shell.querySelector('[data-sidebar-toggle]');
 if(toggle){const label=collapsed?'展開側欄':'收起側欄';toggle.setAttribute('aria-label',label);toggle.setAttribute('title',label);toggle.setAttribute('aria-expanded',String(!collapsed));}
}
function initSidebarMode(shell){
 if(shell.dataset.sidebarCollapsed!==undefined)return;
 let collapsed=matchMedia('(max-width:980px)').matches;
 try{const saved=localStorage.getItem('ebond-sidebar-collapsed');if(saved==='true'||saved==='false')collapsed=saved==='true';}catch{}
 setSidebarCollapsed(shell,collapsed);
}
document.addEventListener('click',e=>{
 const toggle=e.target.closest('[data-sidebar-toggle]');if(!toggle)return;
 const shell=toggle.closest('.app');if(!shell)return;
 const collapsed=shell.dataset.sidebarCollapsed!=='true';
 setSidebarCollapsed(shell,collapsed);try{localStorage.setItem('ebond-sidebar-collapsed',String(collapsed));}catch{}
});
function slideTabButtons(group){return [...group.children].filter(el=>el.tagName==='BUTTON');}
function slideTabSelection(group){return slideTabButtons(group).findIndex(el=>el.classList.contains('active')||el.getAttribute('aria-pressed')==='true');}
function slideTabBox(group,element){
 const outer=group.getBoundingClientRect(),r=element.getBoundingClientRect();
 return {left:r.left-outer.left-group.clientLeft,top:r.top-outer.top-group.clientTop,width:r.width,height:r.height};
}
function captureSlideTabs(content){
 const snapshots=new Map();
 for(const group of content.querySelectorAll('[data-slide-tabs]')){
  const buttons=slideTabButtons(group),index=slideTabSelection(group),moving=group.querySelector('.eb-slide-pill');
  if(index<0)continue;
  snapshots.set(group.dataset.slideTabs,{index,focus:buttons.indexOf(document.activeElement),box:slideTabBox(group,moving||buttons[index]),moving:!!moving});
 }
 return snapshots;
}
function animateSlideTabs(content,snapshots){
 let animated=false;
 for(const group of content.querySelectorAll('[data-slide-tabs]')){
  const old=snapshots.get(group.dataset.slideTabs),buttons=slideTabButtons(group),index=slideTabSelection(group);
  if(!old||index<0)continue;
  if(keyboardInput&&old.focus>=0&&buttons[old.focus]&&!buttons[old.focus].disabled)buttons[old.focus].focus({preventScroll:true});
  if(reduceMotion.matches||(!old.moving&&old.index===index))continue;
  const selected=buttons[index],target=slideTabBox(group,selected);
  if(!target.width||!target.height||!old.box.width||!old.box.height)continue;
  const style=getComputedStyle(selected),pill=document.createElement('span');
  if(typeof pill.animate!=='function')continue;
  pill.className='eb-slide-pill';pill.setAttribute('aria-hidden','true');
  Object.assign(pill.style,{background:style.background,boxShadow:style.boxShadow,borderRadius:style.borderRadius});
  const frame=box=>({left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  Object.assign(pill.style,frame(target));group.prepend(pill);group.classList.add('eb-slide-running');
  const motion=pill.animate([frame(old.box),frame(target)],{duration:1000,easing:'cubic-bezier(.35,.05,.2,1)'});
  const finish=()=>{pill.remove();group.classList.remove('eb-slide-running');};
  motion.finished.then(finish,finish);animated=true;
 }
 return animated;
}
function render(){return withCareReadScope(renderNow);}
function renderNow(){
 if(signedInAccount&&!guestMode&&(cloudLoadState==='loading'||cloudLoadState==='error')){showCloudLoading();return;}
 if(signedInAccount||guestMode){
  try{sessionStorage.setItem('ebond-view-'+(signedInAccount?.id||'guest'),JSON.stringify({page,profileTab,section,filter,scope,weekOffset}));}catch{}
 }
 const key=page+'|'+view+'|'+section+'|'+profileTab;
 let shell=document.querySelector('.app');
 if(!shell){document.querySelector('#app').innerHTML=`<div class="app"><aside class="sidebar"><button type="button" class="sidebar-toggle" data-sidebar-toggle aria-label="收起側欄" aria-expanded="true" aria-controls="eb-main-nav" title="收起側欄"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.5 6.5 6 12l5.5 5.5M6 12h12"/></svg></button><div class="brand"><a href="#" class="brand-line brand-home-link" data-action="goto" data-value="首頁" aria-label="一伴一伴，返回首頁"><span class="brand-mark"><img src="/assets/1794759674791.png" alt="一伴一伴 Logo"></span><span class="brand-word">一伴一伴</span></a><div class="tagline">讓每一份陪伴，都被看見</div></div><div class="nav-label">照護工作台</div><nav id="eb-main-nav" class="nav" aria-label="主要導覽">${navs.map(([name],i)=>`<button class="nav-btn" data-action="goto" data-value="${name}" title="${pageLabel(name)}" aria-label="${pageLabel(name)}"><span class="nav-icon">${sidebarNavIcon(name)}</span><span class="nav-text">${pageLabel(name)}</span>${mobileNavLabels[name]?'<span class="eb-mobile-nav-text">'+mobileNavLabels[name]+'</span>':''}${name==='團隊通訊'?'<span class="eb-mobile-unread" hidden></span>':''}</button>`).join('')}</nav><button type="button" class="user-mini" data-action="account-toggle" aria-label="更多功能與帳號選單" aria-controls="account-options" aria-expanded="false" title="帳號選單"></button></aside><div class="account-popover" id="account-options" role="group" aria-label="個人帳號選單" hidden><button type="button" data-action="account-open" data-value="個人資料">帳號管理</button><button type="button" data-action="account-switch">切換帳號</button><button type="button" data-action="account-logout">登出</button></div><main class="main"><div class="page-background" aria-hidden="true"></div><div class="topbar"><span id="breadcrumbs"></span><span class="eb-sample-disclosure" hidden></span><button class="bell" data-action="notifications" aria-label="通知"><img src="${asset('imgBell')}" alt=""></button></div><section class="content"></section></main></div>`;shell=document.querySelector('.app');}
 const previousPage=shell.dataset.page;
 initSidebarMode(shell);
 shell.dataset.page=page; shell.dataset.view=view;
 const nav=document.querySelectorAll('.nav-btn');nav.forEach(b=>{b.classList.toggle('active',b.dataset.value===page);b.setAttribute('aria-current',b.dataset.value===page?'page':'false');});
 document.querySelector('#breadcrumbs').textContent='工作台 / '+(page==='資料管理'?'管理中心 / 資料管理':pageLabel(page))+(view==='staff-form'?' / 新增照護人員':view==='staff-detail'?' / 照護人員資料 / '+staff(selectedStaff).name:'');
 const sampleDisclosure=shell.querySelector('.eb-sample-disclosure');
 if(sampleDisclosure){
  sampleDisclosure.textContent=guestMode||db.demo?'示範資料':'';
  sampleDisclosure.title=guestMode||db.demo?'虛構資料，不會同步至正式團隊':'';
  sampleDisclosure.setAttribute('aria-label',sampleDisclosure.title);
  sampleDisclosure.hidden=!sampleDisclosure.textContent;
 }
 const accountMenu=document.querySelector('#account-options');
 if(accountMenu){
  accountMenu.innerHTML=`<div class="eb-mobile-more-links">${mobileMorePages.map(name=>`<button type="button" data-action="goto" data-value="${name}" aria-current="${page===name?'page':'false'}">${sidebarNavIcon(name)}<span>${pageLabel(name)}</span></button>`).join('')}</div><button type="button" data-action="account-open" data-value="個人資料">帳號管理</button>${guestMode?'<button type="button" data-action="guest-exit">返回登入</button>':'<button type="button" data-action="account-switch">切換帳號</button><button type="button" data-action="account-logout">登出</button>'}`;
  accountMenu.hidden=true;
 }
 const moreTrigger=shell.querySelector('.user-mini');
 moreTrigger.setAttribute('aria-current',page==='個人資料'?'page':'false');
 moreTrigger.setAttribute('aria-expanded','false');
 moreTrigger.dataset.mobileActive=String(page==='個人資料'||mobileMorePages.includes(page));
 document.querySelector('.user-mini').innerHTML=`<div class="avatar">${db.user.photo?`<img src="${safe(db.user.photo)}" alt="個人大頭貼">`:safe(db.user.name.slice(0,1))}</div><div class="user-name"><strong>${safe(db.user.name)}</strong><div class="subtext">${(guestMode||cloudAdmin)?'管理員':'照護人員'}</div></div><span class="eb-mobile-more-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg></span><span class="eb-mobile-nav-text">更多</span>`;
 const bg=document.querySelector('.page-background');
 const screen=page==='個人資料'?'104-118':view==='staff-form'?'211-162':view==='staff-detail'?'186-590':page==='資料管理'?'volunteers':page==='一週照護排程'?'228-108':'51-254';
 const background= ['51-254','228-108'].includes(screen)?`<img class="full-background" src="${asset('img',screen)}" alt="">`:[0,1,2].map((n)=>`<img class="halo halo-${n}" src="${asset('img'+(n||''),screen)}" alt="">`).join('');
 if(bg.dataset.screen!==screen){bg.innerHTML=background;bg.dataset.screen=screen;}
 const oldChat=shell.querySelector('#eb-chat');
 const content=document.querySelector('.content'), html=pages[page]();
 if(!(page==='團隊通訊'&&content.querySelector('#eb-chat')?.dataset.owner===cloud?.uid&&cloudReady&&!guestMode)&&content.innerHTML!==html){const slideSnapshots=previousPage===page?captureSlideTabs(content):new Map();content.innerHTML=html;const sliding=animateSlideTabs(content,slideSnapshots);if(key!==lastView&&!keyboardInput&&!sliding){content.animate(reduceMotion.matches?[{opacity:.6},{opacity:1}]:[{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'cubic-bezier(0.23,1,0.32,1)'});}}
 syncChatDock(shell,oldChat);
 ebNoticeSync();
 readVisibleChat();
 if(document.querySelector('#notification-popover'))paintNotificationPopover();else updateReviewNotificationBadge();
 const noticeRoute=new URLSearchParams(location.search).get('notice');if(noticeRoute&&cloudReady&&!guestMode){const u=new URL(location.href);u.searchParams.delete('notice');history.replaceState(null,'',u);queueMicrotask(()=>ebNoticeOpen(noticeRoute));}
 if(key!==lastView)scrollTo({top:0,behavior:'instant'});lastView=key;
 const old=document.querySelector('.modal-overlay');
 if(modal){
   if(!old)modalTrigger=document.activeElement;
   if(old){window.ebCloseCareSelect?.();old.remove();}
   document.querySelector('#app').insertAdjacentHTML('beforeend',modalMarkup());
   const overlay=document.querySelector('.modal-overlay');
   if(overlay){shell.inert=true;document.body.classList.add('modal-open');overlay.querySelector('input,select,textarea,button')?.focus({preventScroll:true});if(!old&&!keyboardInput&&!reduceMotion.matches){overlay.animate([{opacity:.9},{opacity:1}],{duration:140});}}
 } else if(old){
   window.ebCloseCareSelect?.();
   const finish=()=>{old.remove();if(document.querySelector('.modal-overlay'))return;shell.inert=false;document.body.classList.remove('modal-open');if(modalTrigger?.isConnected)modalTrigger.focus({preventScroll:true});};
   if(keyboardInput||reduceMotion.matches)finish();else {old.style.pointerEvents='none';old.animate([{opacity:1},{opacity:0}],{duration:150}).finished.then(finish).catch(finish);}
 } else {shell.inert=false;document.body.classList.remove('modal-open');}
 document.title=(view==='staff-form'?'新增照護人員':pageLabel(page))+'｜一伴一伴';
 if(page==='首頁'&&!view){paintHomeClock();paintHomeWeather();void refreshHomeWeather();}
 if(!guestMode&&cloudReady&&cloudAdmin&&new URLSearchParams(location.search).get('recordingSafety')==='1')queueMicrotask(recordingSafetyFromUrl);
}
async function api(url,method='GET',payload){
 if(guestMode)throw Error('訪客工作台不連線正式服務');
 const protectedGemini=url.startsWith('/api/drive/')||url==='/api/weather/settings'||method!=='GET'&&['/api/settings','/api/gemini/test','/api/schedule','/api/companion'].includes(url);
 const bearer=protectedGemini?await (await firebaseAuth()).auth.currentUser?.getIdToken():null;
 const request=()=>fetch(url,{method,headers:{'Content-Type':'application/json','x-local-token':apiSettings.token,...(bearer?{Authorization:'Bearer '+bearer}:{})},...(payload!==undefined?{body:JSON.stringify(payload)}:{})});
 if(!apiSettings.token&&(method!=='GET'||protectedGemini))await loadSettings(false);
 let r=await request();
 // A deployment restarts the server and rotates the local request token.
 if(r.status===403&&(method!=='GET'||protectedGemini)){
  const refresh=await fetch('/api/settings',{cache:'no-store'});
  if(refresh.ok){apiSettings=await refresh.json();r=await request();}
 }
 let data;
 try{data=await r.json();}
 catch{
  const status=r.status;
  const hint=status===502||status===503||status===504?'Render 服務暫時無法處理請求，請查看部署狀態與 Logs':status===404?'網站前後端版本可能不一致，請確認 Render 已部署最新版本':status===200?'伺服器回傳格式異常，請檢查 Render Logs':'請檢查 Render Logs 中的錯誤';
  throw new Error('伺服器回應異常（HTTP '+status+'）：'+hint);
 }
 if(!r.ok)throw new Error(data.error||'儲存失敗，請稍後再試');
 return data;
}
async function loadSettings(refresh=true){try{apiSettings=await readWithTimeout(api('/api/settings'));settingsLoaded=true;}catch(e){settingsMessage=e.message;settingsLoaded=true;}finally{if(refresh&&page==='個人資料')render();}}
function selectedScheduleMonth(){return scheduleMonthChoice||nextMonthDays()[0].slice(0,7);}
function dateSpanFor(period){const days=period==='week'?currentWeek():monthDays(selectedScheduleMonth()+'-01');return {startDate:days[0],endDate:days.at(-1),days};}
function schedulingStaff(days){
 const keys=[...new Set(days.map(d=>window.EbondMonthPlanner.monday(d)))];
 return db.staff.map(s=>{
  const weeks={};const availableDates=[];
  for(const key of keys){
   const full=Array.from({length:7},(_,i)=>shift(key,i));
   const slots=effectiveSlots(s,full);
   const dates=full.filter(d=>slots[d]?.length);weeks[key]={dates,slots};availableDates.push(...dates);
  }
  return {id:s.id,name:s.name,status:s.status,ability:s.ability,experience:s.experience,sizes:s.sizes,restrictions:s.restrictions,leaveStart:s.leaveStart,leaveEnd:s.leaveEnd,weeklyAvailability:weeks,availableDates,shifts:[...new Set(availableDates.map(d=>new Date(d+'T12:00:00Z').getUTCDay()))]};
 });
}
// Normalize current and historical completions for scheduling only; orphan
// records are evidence, not new shared tasks or fabricated staffing.
function scheduleEvidence(tasks,records,today){
 const history=window.EbondCareStats.completedActivities(tasks,records,today);
 const known=new Map(history.filter(v=>v.task).map(v=>[v.task.id,v]));
 const signal=v=>String(v?.data.note||'').match(/^【反應：(主動靠近|安靜休息|保持距離|主動退開|其他)】/)?.[1];
 return [...tasks.map(t=>({...t,actualCareDate:known.get(t.id)?.date||undefined,observationSignal:signal(known.get(t.id))})),
 ...history.filter(v=>!v.task&&v.verified&&window.EbondCarePriority.isCompanionship(v.activity)).map(v=>({id:'history:'+v.id,dogId:v.dogId,staffId:v.data.staffId||'',date:v.date,actualCareDate:v.date,status:'已完成',activity:v.activity,minutes:0,observationSignal:signal(v)}))];
}
function scheduleInput(period){
 const range=dateSpanFor(period);
 const evidence=scheduleEvidence(db.tasks,db.records,today);
 return {period,startDate:range.startDate,endDate:range.endDate,dogs:careReview().map(d=>({id:d.id,name:d.name,habit:d.habit,sensitivity:d.sensitivity,calming:d.calming,size:d.size,careConstraint:CareValidation.companionConstraint(d),daysInterval:d.daysInterval,lastActivity:d.lastCare,attentionRequested:!!d.observation,favoriteActivities:d.favoriteActivities||[]})),staff:schedulingStaff(range.days),tasks:evidence.filter(t=>(t.date>=shift(today,-84)||t.actualCareDate>=shift(today,-84))&&t.date<=range.endDate).map(t=>({id:t.id,dogId:t.dogId,staffId:t.staffId,date:t.date,shift:t.shift,activity:t.activity,minutes:t.minutes,status:t.status,actualCareDate:t.actualCareDate,observationSignal:t.observationSignal})),hours:surveySettings().hours};
}
function guestSchedule(input){
 return {...window.EbondMonthPlanner.plan(input,input.endDate,today),source:'local',reason:'訪客示範：使用虛構出勤及本機規則，未呼叫 Gemini。'};
}
function validateSuggestedTask(t,existing){
 const dogs=careReview().map(d=>({...d,attentionRequested:!!d.observation}));
 return window.EbondMonthPlanner.validateSuggestion(t,scheduleEvidence(existing,db.records,today),schedulingStaff([t.date]),dogs,surveySettings().hours,today,aiDraft?.startDate||today,aiDraft?.endDate||'9999-12-31');
}
async function generateAI(period='month'){
 if(!(cloudAdmin||guestMode)){notify('僅管理員可使用 AI 自動排程');return;}
 if(aiBusy)return;
 if(aiDraft){notify('請先確認或捨棄上一份草案');return;}
 if(!db.dogs.length||(period!=='month'&&!db.staff.length)){notify(period==='month'?'請先新增狗狗':'請先新增狗狗與志工');return;}
 const input=scheduleInput(period),session=cloudSession;
 if(input.endDate<today){notify('不能排入已經過去的日期');return;}
 aiBusy=true;if(period==='month')scheduleView='month';render();
 try{
  const data=guestMode?guestSchedule(input):await api('/api/schedule','POST',input);
  if(session!==cloudSession)return;
  aiDraft={...data,period,startDate:data.startDate||input.startDate,endDate:data.endDate||input.endDate};
  notify('已產生 '+data.tasks.length+' 項可加入排程、'+(data.pending?.length||0)+' 項待確認人力的陪伴計畫。');
 }catch(e){notify(e.message);}finally{aiBusy=false;render();document.querySelector('.ai-draft')?.scrollIntoView({behavior:reduceMotion.matches?'instant':'smooth',block:'nearest'});}
}
function settingsFeedback(message){settingsMessage=message;const target=document.querySelector('#settings-feedback');if(target)target.textContent=message;}
function setSettingsBusy(busy){settingsBusy=busy;document.querySelectorAll('#gemini-form button').forEach(b=>b.disabled=busy);}
document.addEventListener('pointerdown',()=>keyboardInput=false,true);
document.addEventListener('keydown',e=>{
 keyboardInput=true;
 if(e.key==='Tab'&&modal){const focusable=[...document.querySelectorAll('.modal button:not(:disabled),.modal input:not(:disabled),.modal select,.modal textarea,.modal a[href],.modal summary')].filter(el=>el.offsetParent!==null);const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
},true);
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el)return;
 const a=el.dataset.action,v=el.dataset.value,ix=el.dataset.id;
 const handled=['delete-schedule','confirm-delete-schedule','delete-entity','reset','confirm-action','staff-add','staff-back','staff-detail','staff-edit','staff-filter','staff-summary-jump','week-prev','week-next','month-prev','month-next','month-current','day-tasks','add-date','care-gap','edit-schedule','profile-tab','profile-edit','settings-open','backup-open','toggle-key','test-gemini','clear-key','notifications','profile-photo-remove','avatar-crop-save','avatar-crop-cancel','avatar-crop-reset','weather-test','weather-clear'];
 if(a==='goto'){view='';pendingPhoto='';}
 if(a==='section'){view='';}
 if(a==='new-task'){if(!db.dogs.length||!db.staff.length){e.stopImmediatePropagation();notify('請先新增狗狗與照護人員');return;}scheduleDate=el.dataset.date||(page==='一週照護排程'?(scheduleView==='month'?(selectedScheduleMonth()===today.slice(0,7)?today:selectedScheduleMonth()+'-01'):(currentWeek().includes(today)?today:currentWeek()[0])):today);}
 if(a==='reset'||a==='delete-entity'){view='';}
 if(!handled.includes(a))return;e.preventDefault();e.stopImmediatePropagation();
 if(a==='delete-entity'&&!(cloudAdmin||guestMode)){notify('僅管理員可刪除資料');return;}if(a==='delete-entity'||a==='reset'){modal={type:'confirm',action:a,id:ix,kind:el.dataset.kind};render();return;}
 if(a==='confirm-action'){if(modal.action==='delete-entity'&&!(cloudAdmin||guestMode)){notify('僅管理員可刪除資料');modal=null;render();return;}if(modal.action==='reset'){db=structuredClone(demo);normalize();db.enriched=true;page='首頁';}else{db[modal.kind]=db[modal.kind].filter(x=>x.id!==modal.id);db.demo=false;}save();modal=null;view='';render();notify('資料已更新');return;}
 if(a==='staff-add'){if(!(cloudAdmin||guestMode)){notify('僅管理員可新增照護人員');return;}view='staff-form';selectedStaff='';pendingPhoto='';render();}
 if(a==='staff-edit'){if(!(cloudAdmin||guestMode)&&ix!==myStaffId()){notify('只能編輯自己的資料');return;}view='staff-form';selectedStaff=ix;pendingPhoto=staff(ix).photo||'';render();}
 if(a==='staff-back'){view='';pendingPhoto='';render();}
 if(a==='staff-detail'){staffAttendanceOffset=1;view='staff-detail';selectedStaff=ix;render();}
 if(a==='staff-filter'){staffFilter=v;render();}
 if(a==='staff-summary-jump'){staffFilter=v;search='';render();requestAnimationFrame(()=>document.getElementById('volunteer-list-target')?.scrollIntoView({behavior:reduceMotion.matches?'instant':'smooth',block:'start'}));}
 if(a==='week-prev'||a==='week-next'){weekOffset+=a==='week-prev'?-1:1;render();}
 if(['month-prev','month-next','month-current'].includes(a)&&!aiBusy&&!aiDraft){scheduleMonthChoice=a==='month-current'?today.slice(0,7):shiftPickerMonth(selectedScheduleMonth(),a==='month-prev'?-1:1);scheduleView='month';render();}
 if(a==='day-tasks'){modal={type:'day-tasks',date:v};render();}
 if(a==='care-gap'){
  const d=db.dogs.find(d=>d.id===ix);if(!d)return;
  page='一週照護排程';view='';weekOffset=0;scheduleDate=today;modal=null;
  if((cloudAdmin||guestMode)&&db.staff.length){
   const existing=db.tasks.filter(t=>t.dogId===d.id&&t.date>=today&&window.EbondCarePriority.isCompanionship(t.activity)&&!['已完成','已取消','延期'].includes(t.status)).sort((a,b)=>a.date.localeCompare(b.date))[0];
   modal=existing?{type:'edit-schedule',id:existing.id}:{type:'new-task',id:d.id,companion:true};
  }
  render();if(!modal){if((cloudAdmin||guestMode)&&!db.staff.length)notify('請先新增照護人員');const h=document.querySelector('.content h1');h?.setAttribute('tabindex','-1');h?.focus();}
  return;
 }
 if(a==='add-date'){if(!(cloudAdmin||guestMode)){notify('僅管理員可新增活動');return;}if(!db.dogs.length||!db.staff.length){notify('請先新增狗狗與照護人員');return;}scheduleDate=v;modal={type:'new-task',date:v,returnDate:el.hasAttribute('data-return-day')?v:null,companion:true};render();}
 if(a==='delete-schedule'){if(!(cloudAdmin||guestMode))return;const task=db.tasks.find(t=>t.id===ix);if(!task||task.status==='已完成')return;modal={type:'delete-schedule-confirm',id:ix};render();return;}
 if(a==='confirm-delete-schedule'){if(!(cloudAdmin||guestMode)||modal?.type!=='delete-schedule-confirm')return;const task=db.tasks.find(t=>t.id===modal.id);if(!task||task.status==='已完成'){notify('已完成的照護活動不可刪除');modal=null;render();return;}db.tasks=db.tasks.filter(t=>t.id!==task.id);db.demo=false;save();modal=null;render();notify('活動已刪除');return;}
 if(a==='edit-schedule'){const t=db.tasks.find(x=>x.id===ix);if(!t)return;modal=(!(cloudAdmin||guestMode)||t.status==='已完成')?{type:'task',id:ix}:{type:'edit-schedule',id:ix};render();}
 
 if(a==='profile-tab'){if(!cloudAdmin&&v!=='個人資料'&&!(v==='陪伴分析'&&cloudReady&&!guestMode)&&!(guestMode&&['團隊管理','API 設定','資料備份'].includes(v)))return;profileTab=v;render();if(guestMode)return;if(!settingsLoaded)loadSettings();if(v==='API 設定')loadWeatherSettings();}
 if(a==='profile-edit'){avatarEditor=null;pendingProfilePhoto=null;modal={type:'profile'};render();}
 if(a==='settings-open'){if(!cloudAdmin)return;page='個人資料';profileTab='API 設定';render();loadSettings();loadWeatherSettings();}
 if(a==='backup-open'){if(!cloudAdmin)return;profileTab='資料備份';render();}
 if(a==='notifications'){modal=null;toggleNotificationPopover(el);return;}
 if(a==='dog-photo-remove'){const form=document.querySelector('#entity-form');if(form){form.elements.photo.value='';const preview=form.querySelector('.dog-photo-preview');if(preview)preview.textContent=(form.elements.name?.value||'🐶').slice(0,1);const file=form.querySelector('#dog-photo-upload');if(file)file.value='';}return;}
 if(a==='profile-photo-remove'){avatarEditor=null;document.querySelector('#avatar-crop-editor')?.replaceChildren();pendingProfilePhoto='';const preview=document.querySelector('.profile-photo-picker .person-avatar');if(preview)preview.innerHTML=safe(db.user.name?.slice(0,1)||'我');}
 if(a==='avatar-crop-save'){saveAvatarCrop();return;}
 if(a==='avatar-crop-reset'){resetAvatarCrop();return;}
 if(a==='avatar-crop-cancel'){avatarEditor=null;const holder=document.querySelector('#avatar-crop-editor');if(holder){holder.replaceChildren();holder.hidden=true;}return;}
 if(a==='weather-test'||a==='weather-clear'){
  try{
   if(a==='weather-test'){const result=await api('/api/weather/test','POST',{city:'Guishan,Taoyuan,TW'});weatherApiMessage=`連線成功：桃園市龜山區 ${result.temperature}°C，${result.description}`;}
   else{weatherApiStatus=await api('/api/weather/settings','DELETE');weatherApiMessage='天氣 API 金鑰已清除';}
  }catch(err){weatherApiMessage=err.message;}
  render();return;
 }
 if(a==='toggle-key'){const input=document.querySelector('#gemini-key');input.type=input.type==='password'?'text':'password';el.textContent=input.type==='password'?'顯示':'隱藏';}
 if(a==='test-gemini'){
  if(document.querySelector('#gemini-key').value.trim() && document.querySelector('#gemini-key').value!==MASKED_API_KEY){settingsFeedback('請先儲存新金鑰，再測試連線。');return;}
  setSettingsBusy(true);settingsFeedback('正在測試已儲存的 Gemini 連線…');
  try{const data=await api('/api/gemini/test','POST',{});settingsFeedback(data.message);}catch(err){settingsFeedback(err.message);}finally{setSettingsBusy(false);}
 }
 if(a==='clear-key'){setSettingsBusy(true);try{apiSettings=await api('/api/settings','DELETE');settingsMessage='已清除本機儲存的金鑰。';settingsBusy=false;render();}catch(err){settingsFeedback(err.message);}finally{setSettingsBusy(false);}}
},true);
// Keep saved-key indicators visible until the user starts entering a replacement.
document.addEventListener('focusin',e=>{
 if((e.target.id==='gemini-key'||e.target.id==='weather-api-key')&&e.target.value===MASKED_API_KEY)e.target.value='';
});
document.addEventListener('focusout',e=>{
 if((e.target.id==='gemini-key'&&apiSettings.configured||e.target.id==='weather-api-key'&&weatherApiStatus.configured)&&!e.target.value.trim())e.target.value=MASKED_API_KEY;
});
document.addEventListener('change',async e=>{
 if(e.target.id==='dog-photo-upload'){const file=e.target.files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){notify('請選擇 5 MB 以下的 JPG、PNG 或 WebP 圖片');e.target.value='';return;}try{const url=URL.createObjectURL(file),img=new Image();try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});openAvatarEditor(img,'dog');}finally{URL.revokeObjectURL(url);}}catch(err){notify('圖片無法讀取，請換一張照片');}}
 if(e.target.id==='profile-photo-upload'){
  const file=e.target.files?.[0];if(!file)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){notify('請選擇 5 MB 以下的 JPG、PNG 或 WebP 圖片');e.target.value='';return;}
  try{
   const url=URL.createObjectURL(file),img=new Image();
   try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
    openAvatarEditor(img);
   }finally{URL.revokeObjectURL(url);}
  }catch(err){notify('圖片無法讀取，請換一張照片');}
 }
 if(e.target.id==='staff-filter'){staffFilter=e.target.value;render();}
 if(e.target.id==='photo-upload'){const file=e.target.files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024){notify('請選擇 2 MB 以下的 JPG、PNG 或 WebP 圖片');e.target.value='';return;}try{const url=URL.createObjectURL(file),img=new Image();try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});openAvatarEditor(img,'staff');}finally{URL.revokeObjectURL(url);}}catch(err){notify('圖片無法讀取，請換一張照片');}}
},true);
document.addEventListener('submit',async e=>{
 const form=e.target;
 if(form.id==='profile-form'){
  e.preventDefault();e.stopImmediatePropagation();
  const f=new FormData(form),v=k=>String(f.get(k)||'').trim();
  if(avatarEditor){notify('請先儲存照片或取消裁切');return;}
  db.user={...db.user,name:v('name'),role:guestMode?'管理員':v('role'),email:v('email'),phone:v('phone'),organization:v('organization'),photo:pendingProfilePhoto??db.user.photo};
  db.demo=false;pendingProfilePhoto=null;save();modal=null;render();notify('個人資料與大頭貼已更新');return;
 }
 if(form.id==='weather-api-form'){
  e.preventDefault();e.stopImmediatePropagation();
  const btn=form.querySelector('[type=submit]');btn.disabled=true;
  try{const key=String(new FormData(form).get('apiKey')||'').trim();if(key===MASKED_API_KEY){weatherApiMessage='金鑰已儲存，無需再次儲存';render();return;}await api('/api/weather/settings','PUT',{apiKey:key});weatherApiStatus=await api('/api/weather/settings');if(!weatherApiStatus.configured)throw new Error('伺服器未確認金鑰設定');weatherApiMessage='天氣 API 金鑰已儲存並由伺服器確認';render();}
  catch(err){const el=document.querySelector('#weather-feedback');if(el)el.textContent='儲存失敗：'+err.message;}
  finally{btn.disabled=false;}return;
 }
 if(!['volunteer-form','edit-schedule-form','gemini-form'].includes(form.id)){if(form.id==='profile-form'){const data=new FormData(form);db.user.phone=String(data.get('phone')||'');db.user.organization=String(data.get('organization')||'');}return;}
 e.preventDefault();e.stopImmediatePropagation();const f=new FormData(form),v=k=>String(f.get(k)||'').trim();
 if(form.id==='gemini-form'){
  setSettingsBusy(true);settingsFeedback('正在儲存設定…');
  try{await api('/api/settings','PUT',{apiKey:v('apiKey')===MASKED_API_KEY?'':v('apiKey'),model:v('model')});apiSettings=await api('/api/settings');settingsLoaded=true;settingsMessage=apiSettings.configured?'Gemini 金鑰已儲存並由伺服器確認，可以測試連線。':'模型設定已儲存，但尚未設定 Gemini 金鑰。';settingsBusy=false;render();}catch(err){settingsFeedback('儲存失敗：'+err.message);}finally{setSettingsBusy(false);}return;
 }
 if(form.id==='volunteer-form'){if(!(cloudAdmin||guestMode)&&selectedStaff!==myStaffId()){notify('只能編輯自己的資料');return;}
  const availableDates=f.getAll('availability').map(String);const availability={};for(const date of availableDates)availability[date]=[{allDay:true}];
  if((v('leaveStart')&&!v('leaveEnd'))||(!v('leaveStart')&&v('leaveEnd'))){notify('請同時填寫請假開始與結束日期');return;}
  if(v('leaveStart')&&v('leaveEnd')<v('leaveStart')){notify('請假結束日期不可早於開始日期');return;}
  const entry=db.staff.find(s=>s.id===selectedStaff)||{id:id(),joined:today};
  Object.assign(entry,{name:v('name'),phone:v('phone'),email:v('email'),emergency:v('emergency'),experience:v('experience'),notes:v('notes'),photo:pendingPhoto||entry.photo||'',status:v('status'),leaveStart:v('leaveStart'),leaveEnd:v('leaveEnd'),availability,availableDates,shifts:[...new Set(availableDates.map(date=>new Date(date+'T12:00:00').getDay()))],ability:f.getAll('ability').join('、'),sizes:f.getAll('sizes'),restrictions:f.getAll('restrictions')});
  if(!db.staff.includes(entry))db.staff.push(entry);db.demo=false;save();view='';pendingPhoto='';render();notify('照護人員資料已儲存');return;
 }
 if(form.id==='edit-schedule-form'){
  const old=db.tasks.find(t=>t.id===modal.id);if(!(cloudAdmin||guestMode)||!old||old.status==='已完成'){notify('此活動不可修改排程');return;}const next={...old,date:v('date'),shift:v('shift'),staffId:v('staffId'),minutes:Number(v('minutes'))};
  const error=validateTask(next,db.tasks);if(error){notify(error);return;}
  db.records.push({id:id(),dogId:old.dogId,activity:old.activity,date:today,note:`調整排程：${old.date} → ${next.date}`});Object.assign(old,next);db.demo=false;save();modal=null;render();notify('排程已調整');
 }
},true);
let draggedId='';
document.addEventListener('dragstart',e=>{const card=e.target.closest('.calendar-task');if(!card)return;draggedId=card.dataset.taskId;e.dataTransfer.setData('text/plain',draggedId);e.dataTransfer.effectAllowed='move';card.classList.add('dragging');});
document.addEventListener('dragover',e=>{const day=e.target.closest('[data-drop-date]');if(!(cloudAdmin||guestMode)||!day||!draggedId)return;e.preventDefault();e.dataTransfer.dropEffect='move';document.querySelectorAll('.drop-target').forEach(x=>x.classList.remove('drop-target'));day.classList.add('drop-target');});
document.addEventListener('dragend',()=>{draggedId='';document.querySelectorAll('.dragging,.drop-target').forEach(x=>x.classList.remove('dragging','drop-target'));});
document.addEventListener('drop',e=>{
 const day=e.target.closest('[data-drop-date]');if(!(cloudAdmin||guestMode)||!day||!draggedId)return;e.preventDefault();
 const task=db.tasks.find(t=>t.id===draggedId),target=e.target.closest('.calendar-task'),other=db.tasks.find(t=>t.id===target?.dataset.taskId);
 document.querySelectorAll('.drop-target,.dragging').forEach(x=>x.classList.remove('drop-target','dragging'));draggedId='';if(!task||task===other||task.status==='已完成'||other?.status==='已完成')return;
 const next={...task,date:day.dataset.dropDate};
 const movedOther=other?{...other,date:task.date}:null;
 const rest=db.tasks.filter(t=>t.id!==task.id&&t.id!==other?.id);
 const error=validateTask(next,rest)||(movedOther?validateTask(movedOther,[...rest,next]):'');
 if(error){notify('無法移動：'+error);return;}
 db.records.push({id:id(),dogId:task.dogId,activity:task.activity,date:today,note:`拖曳調整：${task.date} → ${next.date}`});
 Object.assign(task,next);if(other)Object.assign(other,movedOther);db.demo=false;save();render();notify('排程已更新');
});
loadSettings(false);

let driveState={configured:false,connected:false,clientId:'',secretSaved:false,redirectUri:''}, driveLoaded=false,driveBusy=false,driveMessage='',driveFiles=[],driveNext='',drivePreview=null;
function driveMarkup(){return `<div class="glass panel drive-panel"><div class="toolbar"><div><h2>Google Drive 雲端備份</h2></div><span class="badge-status ${driveState.connected?'已完成':''}">${driveLoaded?(driveState.connected?'已連接':driveState.configured?'尚未連接帳號':'尚未設定'):'尚未載入'}</span></div><p class="tiny muted">備份會包含聯絡資料與照片；Gemini 金鑰與 Google 授權資訊不會上傳。備份儲存在您授權的 Google Drive。</p><div class="backup-actions">${button(driveBusy?'處理中…':'連接 Google Drive','drive-connect','btn yellow',driveBusy?'disabled':'')}${button('立即備份','drive-upload','btn',driveBusy||!driveState.connected?'disabled':'')}${button('重新整理','drive-refresh','btn',driveBusy?'disabled':'')}${button('中斷連接','drive-disconnect','link-btn',driveBusy||!driveState.connected?'disabled':'')}</div><p class="settings-feedback" role="status">${safe(driveMessage||'首次使用請展開下方設定，填入 Google OAuth 用戶端資料，再連接帳號。')}</p>
<details class="drive-setup" ${!driveState.configured?'open':''}><summary>Google Drive 連線設定（首次使用）</summary><form id="drive-config-form" autocomplete="off"><label class="field">Google OAuth 用戶端 ID<input name="clientId" required value="${safe(driveState.clientId)}" placeholder="…apps.googleusercontent.com" spellcheck="false"></label><label class="field">用戶端密鑰<input name="clientSecret" type="password" autocomplete="new-password" placeholder="${driveState.secretSaved?'已儲存；留空保留原值':'貼上用戶端密鑰'}"></label><button class="btn yellow" type="submit" ${driveBusy?'disabled':''}>儲存 Google 設定</button></form><ol class="drive-instructions"><li>在 <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer">Google Cloud Console</a> 建立專案並啟用 Google Drive API。</li><li>設定 Google Auth Platform 同意畫面；若使用測試模式，將自己的 Google 帳號加入測試使用者。</li><li>建立「網頁應用程式」OAuth 用戶端，授權重新導向 URI 填入：<code>${safe(driveState.redirectUri||'http://localhost:3000/oauth/google/callback')}</code></li><li>將用戶端 ID 與密鑰填入上方並儲存，然後按「連接 Google Drive」。</li></ol><p class="tiny muted">只存取透過本應用程式建立的檔案。測試模式的授權可能需要定期重新連接。設定保存在此電腦，不會包含在備份。</p></details>
<div class="toolbar drive-list-title"><h3>雲端備份版本</h3><span class="tiny muted">每次上傳建立新版本，不覆蓋舊備份</span></div><div class="table-scroll"><table class="schedule-table"><thead><tr><th>備份名稱</th><th>建立時間</th><th>大小</th><th>操作</th></tr></thead><tbody>${driveFiles.map(f=>`<tr><td>${safe(f.name)}</td><td>${safe(new Date(f.createdTime).toLocaleString('zh-TW'))}</td><td>${Math.ceil(Number(f.size||0)/1024)} KB</td><td>${button('查看並還原','drive-preview','small-btn',`data-id="${safe(f.id)}" ${driveBusy?'disabled':''}`)}</td></tr>`).join('')||`<tr><td colspan="4" class="empty">${driveState.connected?'尚無已載入的備份，請按立即備份或重新整理。':'連接帳號後可查看備份版本。'}</td></tr>`}</tbody></table></div>${driveNext?button('載入更多備份','drive-more','btn',driveBusy?'disabled':''):''}
${drivePreview?`<div class="drive-restore-preview"><h3>確認還原這份備份</h3><p>${safe(drivePreview.name)}</p><p>狗狗 ${drivePreview.data.dogs.length} 隻 · 照護人員 ${drivePreview.data.staff.length} 位 · 活動 ${drivePreview.data.tasks.length} 項 · 紀錄 ${drivePreview.data.records.length} 筆</p><p>還原會取代此瀏覽器的目前資料。套用前會保留一份本機還原前備份，Google 設定與 Gemini 金鑰不受影響。</p><div class="backup-actions">${button('取消','drive-cancel-restore','btn')}${button('確認還原','drive-apply-restore','btn yellow')}</div></div>`:''}<div class="backup-actions">${button('下載上次還原前備份','drive-rollback-download','link-btn')}</div></div>`;}
function updateDriveUI(){if(page==='個人資料'&&profileTab==='資料備份'){const panel=document.querySelector('.drive-panel');if(panel)panel.outerHTML=driveMarkup();}}
async function loadDrive(more=false){
 if(!cloudAdmin||!cloudReady||guestMode||driveBusy)return;driveBusy=true;updateDriveUI();
 try{await loadSettings(false);driveState=await api('/api/drive/status');driveLoaded=true;
 if(driveState.connected){const data=await api('/api/drive/backups'+(more&&driveNext?'?pageToken='+encodeURIComponent(driveNext):''));driveFiles=more?[...driveFiles,...data.files]:data.files;driveNext=data.nextPageToken||'';driveMessage='雲端備份清單已更新。';}else{driveFiles=[];driveNext='';driveMessage='尚未連接 Google Drive。';}}
 catch(e){driveMessage=e.message;}finally{driveBusy=false;updateDriveUI();}
}
function downloadBackup(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.addEventListener('submit',async e=>{if(e.target.id!=='drive-config-form')return;e.preventDefault();e.stopImmediatePropagation();if(driveBusy)return;const form=e.target,data=new FormData(form);driveBusy=true;form.querySelector('button').disabled=true;try{await loadSettings(false);driveState=await api('/api/drive/settings','PUT',{clientId:String(data.get('clientId')).trim(),clientSecret:String(data.get('clientSecret')).trim()});driveLoaded=true;driveMessage='設定已儲存，請按「連接 Google Drive」授權。';driveFiles=[];driveNext='';}catch(err){driveMessage=err.message;}finally{driveBusy=false;updateDriveUI();}},true);
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el)return;const action=el.dataset.action;
 if((action==='profile-tab'&&el.dataset.value==='資料備份')||action==='backup-open')setTimeout(()=>loadDrive(),0);
 if(!action.startsWith('drive-'))return;e.preventDefault();e.stopImmediatePropagation();if(!cloudAdmin||!cloudReady||guestMode||driveBusy)return;
 if(action==='drive-refresh'||action==='drive-more'){loadDrive(action==='drive-more');return;}
 if(action==='drive-cancel-restore'){drivePreview=null;updateDriveUI();return;}
 if(action==='drive-rollback-download'){const raw=localStorage.getItem(storeKey+'-before-restore');if(!raw){notify('目前沒有還原前備份');return;}try{downloadBackup(CareBackup.pack(JSON.parse(raw)),'一伴一伴-還原前備份.json');}catch{notify('還原前備份無法讀取');}return;}
 if(action==='drive-apply-restore'&&drivePreview){
  if(!cloudAdmin||!cloudReady||cloudConflict||cloudDirty||guestMode){notify('請先確認管理員權限及團隊同步狀態');return;}
  try{const next=CareBackup.clean(drivePreview.data);localStorage.setItem(storeKey+'-before-restore',JSON.stringify(db));localStorage.setItem(storeKey,JSON.stringify(next));db=next;normalize();aiDraft=null;drivePreview=null;driveMessage='雲端備份已還原；原有資料已保留在本機還原前備份。';render();notify('雲端備份已還原');}catch(err){driveMessage='未還原：'+err.message+'。若儲存空間不足，請先匯出目前資料。';updateDriveUI();}return;
 }
 let popup;if(action==='drive-connect'){popup=window.open('about:blank','pets-google-drive','width=600,height=740');if(!popup){driveMessage='瀏覽器封鎖了授權視窗，請允許此網站開啟彈出視窗後再試。';updateDriveUI();return;}}
 driveBusy=true;updateDriveUI();
 try{
  await loadSettings(false);
  if(action==='drive-connect'){const data=await api('/api/drive/connect','POST',{});popup.location.href=data.url;driveMessage='請在 Google 視窗選擇帳號並授權，完成後回來按重新整理。';}
  if(action==='drive-upload'){const result=await api('/api/drive/backups','POST',CareBackup.clean(db));driveMessage='備份成功：'+result.name;const list=await api('/api/drive/backups');driveFiles=list.files;driveNext=list.nextPageToken||'';}
  if(action==='drive-preview'){drivePreview=await api('/api/drive/restore','POST',{id:el.dataset.id});driveMessage='已讀取備份，請確認下方摘要後再還原。';}
  if(action==='drive-disconnect'){driveState=await api('/api/drive/disconnect','POST',{});driveFiles=[];driveNext='';drivePreview=null;driveMessage='已中斷連接，雲端現有備份仍會保留。';}
 }catch(err){popup?.close();driveMessage=err.message;}finally{driveBusy=false;updateDriveUI();document.querySelector('.drive-restore-preview')?.scrollIntoView({block:'nearest',behavior:reduceMotion.matches?'instant':'smooth'});}
},true);
window.addEventListener('message',e=>{if(e.origin===new URL(driveState.redirectUri||location.origin).origin&&e.data?.type==='pets-drive-auth')loadDrive();});
if(location.hash==='#backup'){page='個人資料';profileTab='資料備份';setTimeout(()=>loadDrive(),0);}


function closeAccountMenu(focus=false){const menu=document.querySelector('#account-options'),trigger=document.querySelector('.user-mini');if(menu)menu.hidden=true;trigger?.setAttribute('aria-expanded','false');if(focus)trigger?.focus();}
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-action]');const action=trigger?.dataset.action;
 if(action==='account-toggle'){e.preventDefault();e.stopImmediatePropagation();const menu=document.querySelector('#account-options');const opened=menu.hidden;menu.hidden=!opened;trigger.setAttribute('aria-expanded',String(opened));if(opened&&keyboardInput)menu.querySelector('button')?.focus();return;}
 if(action==='account-open'){if(!cloudAdmin&&trigger.dataset.value!=='個人資料')return;e.preventDefault();e.stopImmediatePropagation();closeAccountMenu();page='個人資料';profileTab=trigger.dataset.value;view='';modal=null;render();if(profileTab==='資料備份')loadDrive();else if(profileTab==='API 設定'||profileTab==='Gemini AI 設定'){loadSettings();loadWeatherSettings();}else if(!guestMode)loadSettings();document.querySelector('.content h1')?.setAttribute('tabindex','-1');document.querySelector('.content h1')?.focus();return;}
 if(!e.target.closest('.account-popover,.user-mini'))closeAccountMenu();
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('#account-options')?.hidden){e.preventDefault();closeAccountMenu(true);}},true);
document.addEventListener('focusin',e=>{if(!e.target.closest('.account-popover,.user-mini'))closeAccountMenu();});

const firebaseConfig={apiKey:'AIzaSyAwe9L18Ziitrp3182DC6llEOkIfWsC8V4',authDomain:'ebond-6ca5c.firebaseapp.com',projectId:'ebond-6ca5c',appId:'1:850266016233:web:28a4198ba76d3f7a4aa378'};
let firebaseAuthPromise;
function firebaseAuth(){
 return firebaseAuthPromise??=(async()=>{
  const [{initializeApp},{getAuth,GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,updateProfile,signOut,reauthenticateWithPopup,reauthenticateWithCredential,EmailAuthProvider}]=await Promise.all([
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')
  ]);
  return{auth:getAuth(initializeApp(firebaseConfig)),GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,updateProfile,signOut,reauthenticateWithPopup,reauthenticateWithCredential,EmailAuthProvider};
 })();
}
async function firebaseSession(user,provider,explicitEmail=''){
 const idToken=await user.getIdToken();
 const result=await authRequest('firebase','POST',{idToken});
 enterAccount(result.user);
 const providerEmail=user.providerData?.find(p=>p.providerId===provider)?.email||'';
 rememberLogin({...result.user,email:explicitEmail||providerEmail||user.email||result.user.email||''},provider,user.uid);
}
function firebaseMessage(err){
 const code=err?.code||'';
 if(code==='auth/popup-closed-by-user')return '已取消 Google 登入';
 if(code==='auth/popup-blocked')return '瀏覽器阻擋了登入視窗，請允許彈出視窗';
 if(code==='auth/unauthorized-domain')return '請先將網站網域加入 Firebase Authentication 的已授權網域';
 if(code==='auth/email-already-in-use')return '此電子郵件已註冊';
 if(code==='auth/invalid-credential'||code==='auth/wrong-password')return '電子郵件或密碼不正確';
 if(code==='auth/weak-password')return '密碼強度不足';
 return err?.message||'登入失敗，請稍後再試';
}

// Notification dropdown: anchored to the bell, never a centered modal.

const ebSystem={owner:'',cloud:null,stops:[],rooms:new Map(),previews:new Map(),roomLoad:new Map(),roomUnread:new Map(),bellRoomUnread:new Map(),seen:new Set(),reg:null,initial:false,unread:0,queue:Promise.resolve()};
function ebNoticeSupported(){return isSecureContext&&'Notification' in window&&'serviceWorker' in navigator;}
function ebNoticeKey(uid){return 'ebond-system-notices:'+uid;}
function ebNoticeLoad(uid){try{return new Set(JSON.parse(localStorage.getItem(ebNoticeKey(uid))||'[]'));}catch{return new Set();}}
function ebNoticeRecord(key){if(ebSystem.seen.has(key))return false;const stored=ebNoticeLoad(ebSystem.owner);if(stored.has(key)){ebSystem.seen.add(key);return false;}ebSystem.seen.add(key);stored.add(key);try{localStorage.setItem(ebNoticeKey(ebSystem.owner),JSON.stringify([...stored].slice(-1500)));}catch{}return true;}
function ebNoticeReg(){if(!ebNoticeSupported())return Promise.resolve(null);return ebSystem.reg??=navigator.serviceWorker.register('/notification-sw.js',{scope:'/'}).then(()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('通知服務啟動逾時')),10000))])).catch(()=>{ebSystem.reg=null;return null;});}
const ebNoticeTypes={companion:'陪伴反應變化',team:'團隊聊天訊息',private:'私人聊天訊息',survey:'出勤調查與待審核提醒',review:'出勤審核結果',task:'照護排程提醒',care:'狗狗照護提醒',application:'團隊加入申請'};
function ebNoticePrefKey(){return 'ebond-notice-preferences:'+(cloud?.uid||signedInAccount?.id||'guest');}
function ebNoticePrefs(){let saved={};try{saved=JSON.parse(localStorage.getItem(ebNoticePrefKey())||'{}')||{};}catch{}return {enabled:saved.enabled!==false,...Object.fromEntries(Object.keys(ebNoticeTypes).map(k=>[k,saved[k]!==false]))};}
function ebNoticeType(tag){return tag.startsWith('chat:dm:')?'private':tag.startsWith('chat:')?'team':tag.split(':')[0];}
function ebNoticeAllowed(tag){const p=ebNoticePrefs();return p.enabled&&p[ebNoticeType(tag)]!==false;}
async function ebNoticeSet(key,value){if(!cloudReady||guestMode||!cloud)return;const p=ebNoticePrefs();p[key]=value;try{localStorage.setItem(ebNoticePrefKey(),JSON.stringify(p));}catch{notify('無法儲存通知設定');paintNotificationPopover();return;}paintNotificationPopover();if(key==='enabled'&&value&&ebNoticeSupported()&&Notification.permission==='default'){await ebNoticeEnable(false);}if(key==='enabled'&&!value){const reg=await ebNoticeReg();if(reg){try{for(const n of await reg.getNotifications())if(n.tag.startsWith('ebond-'))n.close();}catch{}}}}
function ebNoticeShow(title,body,route,tag,test=false){
 const owner=ebSystem.owner;
 if(!test&&(!owner||!cloudReady||guestMode))return;
 return ebSystem.queue=ebSystem.queue.catch(()=>{}).then(async()=>{
  if(!test&&(owner!==ebSystem.owner||cloud?.uid!==owner||!cloudReady||guestMode))return;
  if(document.visibilityState==='visible'&&!test)notify(title+'：'+body);
  if(!test&&!ebNoticeAllowed(tag))return false;
  if(!ebNoticeSupported()||Notification.permission!=='granted')return false;
  const reg=await ebNoticeReg();if(!reg||(!test&&(owner!==ebSystem.owner||cloud?.uid!==owner||!cloudReady||guestMode)))return;
  if(!test&&!ebNoticeAllowed(tag))return false;
  try{await reg.showNotification('一伴一伴｜'+title,{body,icon:'/assets/1794759674791.png',tag:'ebond-'+tag,data:{route},silent:false,renotify:true});return true;}catch(err){console.warn('eBond system notification failed',err);return false;}
 });
}
function ebNoticeControls(){
 if(!cloudReady||guestMode||!cloud)return '';
 const supported=ebNoticeSupported(),permission=supported?Notification.permission:'unsupported',p=ebNoticePrefs();
 const toggle=(key,label,disabled=false)=>'<label class="eb-notice-toggle"><span>'+safe(label)+'</span><input type="checkbox" role="switch" data-eb-notice-pref="'+key+'" '+(p[key]?'checked ':'')+(disabled?'disabled ':'')+'><span class="eb-notice-switch" aria-hidden="true"></span></label>';
 const state=!p.enabled?'已關閉':permission==='granted'?'已允許':permission==='denied'?'瀏覽器已封鎖通知':permission==='unsupported'?'此瀏覽器未支援裝置通知':'尚未授權';
 return '<div class="eb-notice-section eb-notice-prefs">'+toggle('enabled','裝置通知')+'<div class="eb-notice-permission"><span>'+state+'</span>'+(p.enabled&&permission==='granted'?'<button class="btn" type="button" data-eb-notice="test">測試通知</button>':p.enabled&&permission==='default'?'<button class="btn yellow" type="button" data-eb-notice="enable">開啟通知</button>':'')+'</div><details class="eb-notice-pref-details"><summary>通知類型</summary>'+Object.entries(ebNoticeTypes).filter(([k])=>cloudAdmin||!['care','application'].includes(k)).map(([k,v])=>toggle(k,v,!p.enabled)).join('')+'</details></div>';
}
async function ebNoticeEnable(test){
 if(!ebNoticePrefs().enabled)return;
 if(!ebNoticeSupported()){notify('此裝置不支援網頁通知，iPhone 請先將網站加入主畫面');return;}
 try{
  const permission=test?Notification.permission:await Notification.requestPermission();
  if(permission!=='granted'){notify('尚未允許系統通知');paintNotificationPopover();return;}
  const reg=await ebNoticeReg();if(!reg){notify('通知服務無法啟動');return;}
  const ok=await ebNoticeShow('通知測試','請確認手機或電腦的系統通知列。','首頁','test-'+Date.now(),true);
  notify(ok?'瀏覽器已接受測試通知；若通知列沒有顯示，請檢查作業系統通知及勿擾設定。':'系統通知未送出，請確認瀏覽器及裝置權限。');
 }catch{notify('無法開啟通知，請確認瀏覽器權限');}
 paintNotificationPopover();
}
function ebNoticeCheck(){return withCareReadScope(ebNoticeCheckNow);}
function ebNoticeCheckNow(){
 if(!cloudReady||guestMode||!cloud||ebSystem.owner!==cloud.uid)return;
 const first=!ebSystem.initial;ebSystem.initial=true;
 const deliver=(key,title,body,route,show=true)=>{if(ebNoticeRecord(key)&&show)ebNoticeShow(title,body,route,key);};
 for(const d of db.dogs){
  const rows=bondSeries(d).filter(r=>r.signal);
  if(bondShift(rows))deliver('companion:'+d.id+':'+rows[0].date+':'+rows[0].signal,'陪伴反應有變化','有新的互動變化，請查看首頁陪伴紀錄。','首頁');
 }
 for(const n of attendanceReviewNotices())deliver('review:'+attendanceReviewKey(n),'出勤異動'+(n.status==='approved'?'已核准':'已退回'),'請查看出勤管理的審核結果。','出勤管理',!first&&attendanceUnread(n));
 const reminder=surveyNotice();
 if(reminder)deliver('survey:'+surveyClock().date+':'+reminder,'出勤提醒','請查看目前的出勤調查與待辦事項。','出勤管理');
 if(cloudAdmin)for(const p of cloudApplications)deliver('application:'+p.uid,'團隊加入申請','有新的團隊成員申請等待審核。','個人資料',!first);
 const person=surveyPerson();
 if(person)for(const t of db.tasks.filter(t=>t.staffId===person.id&&!['已完成','已取消'].includes(t.status)&&t.date>=surveyClock().date))deliver('task:'+t.id+':'+t.date+':'+(t.shift||''),'照護排程更新','你有一項照護活動安排，請查看排程。','首頁',!first);
 if(cloudAdmin)for(const d of priorities())deliver('care:'+surveyClock().date+':'+d.id,'照護提醒','有狗狗需要安排照護活動。','首頁',!first);
}
function ebNoticeStop(){for(const stop of ebSystem.stops)stop();ebSystem.stops=[];for(const stop of ebSystem.rooms.values())stop();ebSystem.rooms.clear();ebSystem.previews.clear();ebSystem.roomLoad.clear();ebSystem.roomUnread.clear();ebSystem.bellRoomUnread.clear();ebSystem.owner='';ebSystem.cloud=null;ebSystem.initial=false;ebSystem.unread=0;}
function ebNoticeListen(c,room,ref){
 if(ebSystem.rooms.has(room))return;
 let initial=true;
 const stop=c.sdk.onSnapshot(c.sdk.query(ref,c.sdk.orderBy('createdAt','desc'),c.sdk.limit(20)),{includeMetadataChanges:true},snap=>{
  if(ebSystem.cloud!==c||cloud!==c||guestMode||snap.metadata.fromCache)return;
  ebSystem.roomLoad.set(room,'ready');
  const latest=snap.docs[0]?.data();if(latest)ebSystem.previews.set(room,{summary:latest.removed?'訊息已收回':String(latest.text||'圖片').slice(0,100),date:latest.createdAt?.toMillis?.()||0});else ebSystem.previews.delete(room);
  for(const change of snap.docChanges()){
   const m=change.doc.data(),key='chat:'+room+':'+change.doc.id;
   if(change.type!=='added'||m.uid===c.uid||m.removed||change.doc.metadata.hasPendingWrites)continue;
   if(ebNoticeRecord(key)&&!initial&&!chatVisible(room)){
    ebSystem.unread++;ebSystem.roomUnread.set(room,(ebSystem.roomUnread.get(room)||0)+1);ebSystem.bellRoomUnread.set(room,(ebSystem.bellRoomUnread.get(room)||0)+1);updateReviewNotificationBadge();paintNotificationPopover();
    ebNoticeShow(room==='announcements'?'新公告':'新聊天訊息','團隊通訊有新訊息。','團隊通訊',key);
   }
  }
  initial=false;ebChatPaintRoomList();
 },()=>{if(ebSystem.cloud===c){ebSystem.rooms.delete(room);ebSystem.roomLoad.set(room,'error');ebChatPaintRoomList();}});
 ebSystem.rooms.set(room,stop);
}
function ebNoticeSync(){
 queueMicrotask(bondScan);
 if(!cloudReady||!cloud||guestMode||!signedInAccount){if(ebSystem.owner)ebNoticeStop();return;}
 const c=cloud;
 if(ebSystem.cloud!==c){
  ebNoticeStop();ebSystem.cloud=c;ebSystem.owner=c.uid;ebSystem.seen=ebNoticeLoad(c.uid);
  void ebNoticeReg();
  if(cloudAdmin){
   const stop=c.sdk.onSnapshot(c.sdk.collection(c.fs,'teams','ebond-main','applications'),snap=>{
    if(ebSystem.cloud!==c||cloud!==c||snap.metadata.fromCache)return;
    cloudApplications=snap.docs.filter(d=>d.data().status==='pending').map(d=>({uid:d.id,...d.data()}));
    applicationLoadState='ready';applicationLoadError='';
    ebNoticeCheck();updateReviewNotificationBadge();paintNotificationPopover();
   },()=>{});ebSystem.stops.push(stop);
  }
 }
 const wanted=new Map(Object.keys(ebChatRooms).map(room=>[room,c.sdk.collection(c.fs,'teams','ebond-main','chatRooms',room,'messages')]));
 for(const peer of ebChatPeers()){
  const pair=[c.uid,peer.uid].sort().map(encodeURIComponent).join('~');
  const room='dm:'+peer.uid;
  // Do not create private conversations merely to subscribe. Listen only after the parent is readable.
  const parent=c.sdk.doc(c.fs,'teams','ebond-main','chatPrivate',pair);
  if(!ebSystem.rooms.has('parent:'+room)){
   const stop=c.sdk.onSnapshot(parent,{includeMetadataChanges:true},snap=>{if(ebSystem.cloud!==c||cloud!==c||snap.metadata.fromCache)return;if(snap.exists())ebNoticeListen(c,room,c.sdk.collection(parent,'messages'));else{ebSystem.roomLoad.set(room,'ready');ebSystem.previews.delete(room);ebChatPaintRoomList();}},()=>{if(ebSystem.cloud===c){ebSystem.rooms.delete('parent:'+room);ebSystem.roomLoad.set(room,'error');ebChatPaintRoomList();}});
   ebSystem.rooms.set('parent:'+room,stop);
  }
  wanted.set(room,null);wanted.set('parent:'+room,null);
 }
 for(const [room,stop] of ebSystem.rooms)if(!wanted.has(room)){stop();ebSystem.rooms.delete(room);}
 for(const [room,ref] of wanted)if(ref)ebNoticeListen(c,room,ref);
 ebNoticeCheck();
}
function ebNoticeOpen(route){if(!cloudReady||guestMode)return;if(!['首頁','團隊通訊','出勤管理','個人資料'].includes(route))return;page=route;view='';modal=null;if(route==='個人資料')profileTab=cloudAdmin?'團隊管理':'個人資料';render();}
document.addEventListener('change',e=>{const el=e.target.closest('[data-eb-notice-pref]');if(!el)return;const key=el.dataset.ebNoticePref;if(key==='enabled'||Object.hasOwn(ebNoticeTypes,key))void ebNoticeSet(key,el.checked);},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-eb-notice]');if(b){e.preventDefault();e.stopImmediatePropagation();void ebNoticeEnable(b.dataset.ebNotice==='test');}},true);
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='ebond-notice-open')ebNoticeOpen(e.data.route);});
setInterval(()=>paintHomeClock(),10000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)paintHomeClock();});
setInterval(()=>{if(cloudReady&&!guestMode){ebNoticeSync();if(document.querySelector('#notification-popover'))paintNotificationPopover();else updateReviewNotificationBadge();}},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&cloudReady&&!guestMode){ebNoticeSync();updateReviewNotificationBadge();}});

function closeNotificationPopover(){
 document.querySelector('#notification-popover')?.remove();
 document.querySelectorAll('.bell[data-action="notifications"]').forEach(b=>b.setAttribute('aria-expanded','false'));
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-attendance-result]');if(!el)return;e.preventDefault();e.stopImmediatePropagation();const n=attendanceReviewNotices().find(x=>attendanceReviewKey(x)===el.dataset.attendanceResult);if(!n)return;try{localStorage.setItem('ebond-attendance-read:'+surveyPerson()?.id,JSON.stringify([...new Set([...attendanceReadKeys(),attendanceReviewKey(n)])]));}catch{}closeNotificationPopover();page='出勤管理';view='';attendanceWeekChoice=0;attendanceScope='personal';render();notify(n.status==='approved'?'異動申請已核准':'異動申請已退回：'+n.reason);},true);
function bellReadStorageKey(){return 'ebond-bell-read-v1:'+(cloud?.uid||signedInAccount?.id||'guest');}
let bellReadCache=new Map();
function bellReadKeys(){const key=bellReadStorageKey();if(!bellReadCache.has(key)){let values=[];try{const parsed=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(parsed))values=parsed;}catch{}bellReadCache.set(key,new Set(values));}return bellReadCache.get(key);}
function bellNoticeSnapshot(){return withCareReadScope(bellNoticeSnapshotNow);}
function bellNoticeSnapshotNow(){
 const changes=db.dogs.flatMap(d=>{const last=bondRead(d).current,series=bondSeries(d),change=bondShift(series)||(last?.alert&&last.stamp===bondStamp(bondInput(d))?last.alert:'');return change?[{dog:d,change,key:'companion:'+d.id+':'+(series[0]?.date||last?.stamp||today)+':'+change}]:[];});
 const pending=cloudAdmin?cloudApplications:[],review=attendanceReviewNotices(),survey=surveyNotice(),care=priorities(),person=surveyPerson();
 const assigned=person?db.tasks.filter(t=>t.staffId===person.id&&t.date>=today&&!['已完成','已取消','延期','已延期'].includes(t.status)).sort((a,b)=>a.date.localeCompare(b.date)):[];
 const keys=[...changes.map(x=>x.key),...assigned.map(t=>'task:'+t.id+':'+t.date+':'+(t.shift||'')),...pending.map(p=>'application:'+p.uid+':'+(p.submittedAt||'')),...review.map(n=>'review:'+attendanceReviewKey(n)),...care.map(d=>'care:'+d.id+':'+(d.lastCare||'none')+':'+(d.overdue?'overdue':'unplanned')),...(survey?['survey:'+today+':'+survey]:[])];
 return {changes,pending,review,survey,care,assigned,keys};
}
function markBellRead(snapshot=bellNoticeSnapshot()){
 const stored=bellReadKeys();snapshot.keys.forEach(k=>stored.add(k));try{localStorage.setItem(bellReadStorageKey(),JSON.stringify([...stored].slice(-1500)));}catch{}
 ebSystem.bellRoomUnread.clear();
 const person=surveyPerson();if(person&&snapshot.review.length){try{localStorage.setItem('ebond-attendance-read:'+person.id,JSON.stringify([...new Set([...attendanceReadKeys(),...snapshot.review.map(attendanceReviewKey)])]));}catch{}}
}
function updateReviewNotificationBadge(snapshot){
 dockCount();
 const bell=document.querySelector('.bell[data-action="notifications"]');
 if(!bell)return;
 let badge=bell.querySelector('.eb-review-badge');
 snapshot=snapshot||bellNoticeSnapshot();const read=bellReadKeys();
 const count=new Set(snapshot.keys.filter(k=>!read.has(k))).size+[...ebSystem.bellRoomUnread.values()].reduce((a,b)=>a+b,0);
 if(!count){badge?.remove();bell.setAttribute('aria-label','通知');return;}
 if(!badge){badge=document.createElement('span');badge.className='eb-review-badge';bell.appendChild(badge);}
 badge.textContent=count>9?'9+':String(count);
 bell.setAttribute('aria-label','通知，'+count+' 筆提醒');
}
function paintNotificationPopover(){return withCareReadScope(paintNotificationPopoverNow);}
function paintNotificationPopoverNow(){
 const panel=document.querySelector('#notification-popover');
 if(!panel)return;
 const scroll=panel.scrollTop, expanded=panel.querySelector('.eb-notice-pref-details')?.open;
 const snapshot=bellNoticeSnapshot(),items=snapshot.care,pending=snapshot.pending;
 markBellRead(snapshot);updateReviewNotificationBadge(snapshot);
 panel.innerHTML='<div class="notification-popover-heading"><strong>通知中心</strong><div class="eb-notice-heading-actions"><button type="button" class="eb-notice-read-all" data-notice-read-all>全部已讀</button><button type="button" class="notification-popover-close" aria-label="關閉通知">×</button></div></div>'+
 ebNoticeControls()+
 snapshot.changes.map(({dog:d,change})=>'<div class="eb-notice-section"><strong>'+safe(d.name)+' · 互動變化</strong><p>'+safe(change)+'</p></div>').join('')+
 (snapshot.assigned.length?'<div class="eb-notice-section"><div class="eb-notice-title">我的待執行陪伴／照護 <span>'+snapshot.assigned.length+' 項</span></div>'+snapshot.assigned.slice(0,5).map(t=>'<button type="button" class="eb-review-notice" data-notice-task="'+safe(t.id)+'"><span><strong>'+safe(dog(t.dogId).name)+' · '+safe(tagName('activity',t.activity))+'</strong><small>'+safe(t.date)+'</small></span></button>').join('')+(snapshot.assigned.length>5?'<button type="button" class="eb-notice-read-all" data-notice-schedule>查看全部排程</button>':'')+'</div>':'')+
 (ebSystem.unread?'<div class="eb-notice-section"><button class="eb-review-notice" type="button" data-eb-chat-notice>團隊通訊有 '+ebSystem.unread+' 則新訊息</button></div>':'')+
 (attendanceReviewNotices().length?'<div class="eb-notice-section"><div class="eb-notice-title">出勤審核結果</div>'+attendanceReviewNotices().map(n=>'<button type="button" class="eb-review-notice" data-attendance-result="'+safe(attendanceReviewKey(n))+'"><span>'+(attendanceUnread(n)?'● ':'')+'<strong>異動申請'+(n.status==='approved'?'已核准':'已退回')+'</strong><small>'+safe(attendancePeriodLabel(n.period))+(n.reason?' · 退回原因：'+safe(n.reason):'')+'</small></span></button>').join('')+'</div>':'')+
 (surveyNotice()?'<div class="eb-notice-section"><div class="eb-notice-title">出勤提醒</div><button type="button" class="eb-review-notice" data-week-notice><span>'+safe(surveyNotice())+'</span></button></div>':'')+
 (cloudAdmin?'<div class="eb-notice-section"><div class="eb-notice-title">團隊申請 <span>'+(applicationLoadState==='ready'?pending.length+' 筆待審核':applicationLoadState==='error'?'讀取失敗':inlineLoading())+'</span></div>'+
 (pending.length?pending.map(p=>'<button type="button" class="eb-review-notice" data-review-jump="true"><span><strong>'+safe(p.name||'新志工')+' 申請加入團隊</strong><small>待管理員審核 · 點擊前往團隊管理</small></span><span aria-hidden="true">›</span></button>').join(''):'<p class="notification-popover-empty">'+(applicationLoadState==='ready'?'目前沒有待審核申請。':applicationLoadState==='error'?'暫時無法讀取申請，請重新整理。':inlineLoading('正在讀取申請…'))+'</p>')+'</div>':'')+
 '<div class="eb-notice-section"><div class="eb-notice-title">狗狗照護提醒 <span>'+items.length+' 筆</span></div>'+
 (items.length?items.map(d=>'<div class="notification-popover-item">'+iconDog(d,true)+'<div><strong>'+safe(d.name)+'</strong><p>距上次陪伴 '+(d.days==null?'尚無完成紀錄':d.days+' 天')+'，預設每 '+d.daysInterval+' 天</p></div></div>').join(''):'<p class="notification-popover-empty">所有狗狗都有適當的陪伴安排。</p>')+'</div>';
 const details=panel.querySelector('.eb-notice-pref-details');if(details&&expanded)details.open=true;panel.scrollTop=scroll;
}
function toggleNotificationPopover(button){
 const existing=document.querySelector('#notification-popover');
 if(existing){closeNotificationPopover();return;}
 const panel=document.createElement('section');
 panel.id='notification-popover';panel.className='notification-popover';
 panel.setAttribute('role','region');panel.setAttribute('aria-label','通知');
 document.body.appendChild(panel);
 paintNotificationPopover();
 const rect=button.getBoundingClientRect(),width=Math.min(420,window.innerWidth-24);
 panel.style.width=width+'px';
 panel.style.left=Math.max(12,Math.min(rect.right-width,window.innerWidth-width-12))+'px';
 panel.style.top=Math.min(rect.bottom+10,window.innerHeight-20)+'px';
 panel.style.maxHeight='min(540px,calc(100vh - '+Math.ceil(rect.bottom+24)+'px))';
 panel.style.overflowY='auto';
 panel.style.overscrollBehaviorY='contain';
 panel.style.touchAction='pan-y';
 panel.style.webkitOverflowScrolling='touch';
 button.setAttribute('aria-expanded','true');
 if(cloudAdmin&&cloud)void loadApplications().then(()=>{updateReviewNotificationBadge();paintNotificationPopover();});
}
(function(){
 const style=document.createElement('style');
 style.textContent='.bell{position:relative}.eb-review-badge{position:absolute;right:-5px;top:-5px;min-width:19px;height:19px;padding:0 5px;border-radius:99px;background:#bf7768;color:white;font-size:11px;font-weight:700;display:grid;place-items:center;box-shadow:0 2px 7px #9b6d6340}.eb-notice-section{padding:10px 16px 15px;border-top:1px solid #f0e7e2}.eb-notice-title{display:flex;justify-content:space-between;gap:12px;font-weight:700;color:#73554e;padding:6px 0 12px}.eb-notice-title span{font-size:12px;font-weight:500;color:#a48b83}.eb-review-notice{width:100%;display:flex;align-items:center;gap:12px;text-align:left;border:1px solid #f0e5df;background:#fffaf7;border-radius:14px;padding:13px 12px;margin-bottom:8px;color:#6f514a;cursor:pointer;font:inherit}.eb-review-notice:hover,.eb-review-notice:focus-visible{background:#f9eee8;border-color:#e3bdb0}.eb-review-notice span:nth-child(2){flex:1;min-width:0}.eb-review-notice strong{display:block;font-size:14px}.eb-review-notice small{display:block;margin-top:5px;font-size:12px;color:#9b8077}.eb-notice-dot{width:8px;height:8px;flex:none;border-radius:50%;background:#d48e7b}.notification-popover-empty{margin:4px 0 8px}';
 document.head.appendChild(style);
// Import is append-only and uses the existing version-checked Firestore save.
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-dog-import]');if(!trigger)return;
 if(!guestMode&&(!cloudAdmin||!cloudReady||cloudConflict||cloudDirty||cloudBusy)){notify('請先確認管理員權限及同步完成');return;}
 if(document.querySelector('#eb-dog-import'))return;
 const api=window.EbondDogImport,session=cloudSession,isGuest=guestMode;
 const allowed=()=>session===cloudSession&&isGuest===guestMode&&(guestMode||(cloudAdmin&&cloudReady&&!cloudConflict&&!cloudDirty&&!cloudBusy));
 const options=()=>tagKeys('sizes').filter(k=>k!=='未設定').map(k=>({key:k,label:tagName('sizes',k)}));
 const dialog=document.createElement('dialog');dialog.id='eb-dog-import';dialog.className='eb-dog-import';dialog.setAttribute('aria-labelledby','eb-import-title');
 dialog.innerHTML=`<header><h2 id="eb-import-title">批次匯入狗狗</h2><button type="button" class="btn" data-import-close aria-label="關閉">✕</button></header><p class="description">上傳 UTF-8 CSV 名冊，或直接貼上 Excel / Google 試算表（含標題列）。只新增，不覆蓋既有資料。</p><div class="eb-import-tools"><button type="button" class="btn" data-import-template>下載 CSV 範本</button><label class="btn eb-import-file">選擇 CSV 檔案<input type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values"></label></div><label class="field">名冊內容<textarea rows="6" placeholder="貼上試算表的標題列與資料" spellcheck="false"></textarea></label><p class="tiny">必填：姓名、年齡、體型。陪伴間隔空白預設 2 天；安全限制空白列為待確認，不會自動安排陪伴。同名犬請使用唯一編號。此版本 AI 排程上限為 250 隻，並受雲端容量限制。</p><div class="eb-import-tools"><button class="btn yellow" type="button" data-import-preview>檢查與預覽</button></div><div class="eb-import-result" aria-live="polite"></div><footer><button class="btn" type="button" data-import-close>取消</button><button class="btn primary" type="button" data-import-confirm disabled>確認新增</button></footer>`;
 document.body.append(dialog);dialog.showModal();
 let verified=null,busy=false;const area=dialog.querySelector('textarea'),out=dialog.querySelector('.eb-import-result'),confirm=dialog.querySelector('[data-import-confirm]');
 const invalidate=()=>{verified=null;confirm.disabled=true;confirm.textContent='確認新增';out.innerHTML='';};
 const error=message=>{invalidate();out.innerHTML='<p class="eb-import-error" role="alert">'+safe(message)+'</p>';};
 dialog.addEventListener('close',()=>{dialog.remove();trigger.focus();});
 dialog.addEventListener('cancel',ev=>{if(busy)ev.preventDefault();});
 area.addEventListener('input',invalidate);
 dialog.querySelector('input[type=file]').addEventListener('change',async ev=>{
  const file=ev.target.files[0];if(!file)return;invalidate();
  if(file.size>1024*1024){error('檔案超過 1 MB');return;}
  try{area.value=await file.text();invalidate();}catch{error('無法讀取檔案');}
 });
 dialog.addEventListener('click',async ev=>{
  if(ev.target.closest('[data-import-close]')){if(!busy)dialog.close();return;}
  if(ev.target.closest('[data-import-template]')){const url=URL.createObjectURL(new Blob([api.template],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='一伴一伴_犬隻匯入範本.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
  if(ev.target.closest('[data-import-preview]')){
   invalidate();if(!allowed())return error('權限或同步狀態已變更，請重新開啟');
   try{
    const r=api.preview(area.value,db.dogs,options(),CareValidation.careConstraints);
    out.innerHTML=`<div class="eb-import-counts"><span><strong>${r.dogs.length}</strong> 待新增</span><span><strong>${r.duplicates.length}</strong> 重複略過</span><span><strong>${r.errors.length}</strong> 格式錯誤</span></div>${r.errors.concat(r.duplicates).length?`<ul class="eb-import-issues">${r.errors.concat(r.duplicates).map(x=>`<li>第 ${x.line} 筆：${safe(x.reason)}</li>`).join('')}</ul>`:''}${r.dogs.length?`<div class="eb-import-table"><table><thead><tr><th>姓名</th><th>年齡</th><th>體型</th><th>安全限制</th></tr></thead><tbody>${r.dogs.slice(0,15).map(d=>`<tr><td>${safe(d.name)}</td><td>${d.age} 歲</td><td>${safe(tagName('sizes',d.size))}</td><td>${safe(CareValidation.careConstraints[d.careConstraint])}</td></tr>`).join('')}</tbody></table></div>${r.dogs.length>15?'<p class="tiny">顯示前 15 筆預覽</p>':''}`:''}`;
    try{api.prepare(r,db,id);verified={text:area.value,signature:JSON.stringify(r),revision:cloudRevision};confirm.textContent='確認新增 '+r.dogs.length+' 隻';confirm.disabled=false;}catch(err){out.insertAdjacentHTML('beforeend','<p class="eb-import-error" role="alert">'+safe(err.message)+'</p>');}
   }catch(err){error(err.message);}return;
  }
  if(!ev.target.closest('[data-import-confirm]')||busy||!verified)return;
  if(!allowed()||verified.text!==area.value||verified.revision!==cloudRevision)return error('資料或權限已變更，請重新預覽');
  try{
   const r=api.preview(area.value,db.dogs,options(),CareValidation.careConstraints);
   if(JSON.stringify(r)!==verified.signature)return error('資料已變更，請重新預覽');
   const dogs=api.prepare(r,db,id);busy=true;dialog.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=true);
   db.dogs=dogs;db.demo=false;aiDraft=null;save();await cloudPending;
   if(session!==cloudSession||isGuest!==guestMode){dialog.close();return;}
   dialog.close();render();notify(cloudConflict?'雲端未同步，請匯出備份並重新整理':'已新增 '+r.dogs.length+' 隻狗狗'+(guestMode?'（訪客模式）':''));
  }catch(err){busy=false;dialog.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=false);error(err.message);}
 });
},true);

})();

document.addEventListener('click',e=>{
 const bell=e.target.closest('.bell[data-action="notifications"]');
 if(bell){e.preventDefault();e.stopImmediatePropagation();toggleNotificationPopover(bell);return;}
 const taskButton=e.target.closest('[data-notice-task],[data-notice-schedule]');
 if(taskButton){e.preventDefault();e.stopImmediatePropagation();closeNotificationPopover();page='一週照護排程';view='';modal=taskButton.dataset.noticeTask&&db.tasks.some(t=>t.id===taskButton.dataset.noticeTask)?{type:'task',id:taskButton.dataset.noticeTask}:null;render();return;}
 if(e.target.closest('[data-eb-chat-notice]')){e.preventDefault();e.stopImmediatePropagation();closeNotificationPopover();ebNoticeOpen('團隊通訊');return;}
 if(e.target.closest('[data-review-jump]')){e.preventDefault();e.stopImmediatePropagation();closeNotificationPopover();if(!cloudAdmin)return;page='個人資料';profileTab='團隊管理';view='';render();void loadApplications();return;}
 if(e.target.closest('[data-notice-read-all]')){e.preventDefault();e.stopImmediatePropagation();markBellRead();paintNotificationPopover();notify('通知已全部標記為已讀');return;}
 if(e.target.closest('.notification-popover-close')){e.preventDefault();e.stopImmediatePropagation();closeNotificationPopover();return;}
 if(!e.target.closest('#notification-popover'))closeNotificationPopover();
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeNotificationPopover()},true);
window.addEventListener('resize',()=>{
 const panel=document.querySelector('#notification-popover');
 if(!panel)return;
 if(!matchMedia('(max-width:760px)').matches){closeNotificationPopover();return;}
 const rect=document.querySelector('.bell')?.getBoundingClientRect();
 if(!rect)return;
 const width=Math.min(380,window.innerWidth-24);
 panel.style.width=width+'px';
 panel.style.left=Math.max(12,Math.min(rect.right-width,window.innerWidth-width-12))+'px';
 panel.style.top=Math.max(12,rect.bottom+10)+'px';
 panel.style.maxHeight='min(540px,calc(100dvh - '+Math.ceil(rect.bottom+24)+'px))';
});
window.addEventListener('scroll',e=>{
 const panel=document.querySelector('#notification-popover');
 if(!panel)return;
 if(e.target instanceof Node&&panel.contains(e.target))return;
 if(matchMedia('(max-width:760px)').matches)return;
 closeNotificationPopover();
},true);

let signedInAccount=null;
let guestMode=false,guestLogoClicks=0,guestLogoLastClick=0;
let developerMode=false, publicWorkbench=false;
function enterGuest(isPublic=false,demoOutcome=''){
 publicWorkbench=isPublic;developerMode=!isPublic;guestMode=true;cloudLoadState='idle';
 ebNoticeStop();++cloudSession;if(cloudMemberUnsubscribe){cloudMemberUnsubscribe();cloudMemberUnsubscribe=null;}if(cloudUnsubscribe){cloudUnsubscribe();cloudUnsubscribe=null;}
 ebChatStop();cloud=null;cloudReady=false;cloudAdmin=false;signedInAccount=null;
 guestKeys={};guestRoles={};guestRequests=[{id:'guest-pending-1',name:'測試志工'}];
 db=structuredClone(demo);db.dogs.forEach((d,i)=>{d.size=['中型犬','小型犬','中型犬','大型犬','中型犬','小型犬','中型犬','大型犬'][i]||'中型犬';});db.tasks.filter(t=>t.status==='已完成').forEach(t=>{t.actualCareDate=t.date;});db.user={name:isPublic?'訪客':'開發者',role:'管理員',email:''};normalize();
 scope=isPublic?'全所任務':'我的任務'; filter='全部'; weekOffset=0;
 if(isPublic){
  document.querySelector('#app').setAttribute('data-workbench-preview','');
  const wang=db.dogs.find(d=>d.id==='d4');wang.habit='較膽小，需要時間熟悉新志工';wang.sensitivity='陌生人靠近時會退到角落';wang.calming='由熟悉的志工安靜陪伴，不主動逼近';
  db.tasks.push({id:'demo-wang-before',dogId:'d4',staffId:'s1',date:shift(today,-4),actualCareDate:shift(today,-4),shift:'pm',minutes:15,activity:'陪伴互動',status:'已完成',note:'【反應：保持距離】熟悉的志工安靜坐在附近，旺旺仍保持距離。'});
  db.records.push({id:'demo-observation',dogId:'d4',staffId:'s1',date:shift(today,-1),activity:'陪伴互動',status:'延期',author:'示範照護員',note:'換班時退到籠舍後方，由熟悉志工在附近陪伴後才慢慢靠近。',attentionSignal:'watch'});
  db.staff[0].name='小林';db.staff[0].experience='安靜陪伴容易緊張的幼犬與成犬';
  db.staff.push({id:'guest-admin-staff',name:'訪客',ability:'陪伴互動、室內遊戲、嗅聞遊戲、散步',shifts:[1,2,3,4,5],status:'服務中',joined:today,photo:'',sizes:[],restrictions:[]});
  db.staff.forEach(s=>{s.availableDates=[...monthDays(today.slice(0,7)+'-01'),...nextMonthDays()].filter(date=>s.shifts.includes(new Date(date+'T12:00:00Z').getUTCDay()));s.sizes=[];s.restrictions=[];});
 }
 if(isPublic&&!demoOutcome){
  try{
   const attendance=window.EbondTestSeed.fillAttendance(db,today);db.staff=attendance.staff;
   const sample=window.EbondTestSeed.build(db,today,surveySettings());Object.assign(db,{staff:sample.staff,tasks:sample.tasks,records:sample.records});
   for(const row of [...db.tasks,...db.records])if(window.EbondTestSeed.testId(row.id)||window.EbondTestSeed.testId(row.taskId)){row.note=String(row.note||'').replace(/【測試資料】/g,'');if(row.author)row.author=staff(row.staffId).name;}
  }catch(error){console.warn('訪客資料初始化：',error.message);}
 }
 guestChatReset();guestRoles['guest-admin-staff']='admin';attendanceScope='team';attendanceWeekChoice=0;
 const openWang=isPublic&&demoOutcome==='assigned';
 if(openWang){
  db.tasks.push({id:'demo-wang-care',dogId:'d4',staffId:'s1',date:today,time:'16:00',shift:'pm',minutes:20,activity:'陪伴互動',status:'待開始',note:'',companionPlan:bondLocalPlan(db.dogs.find(d=>d.id==='d4')),companionPlanDate:today,companionPlanSource:'local',companionPlanBaseline:shift(today,-4)+' · 陪伴互動 · 熟悉志工安靜坐在附近，旺旺仍保持距離。'});
 }
 modal=null;view='';page=openWang?'照護紀錄':isPublic&&demoOutcome==='gap'?'統計資料':'首頁';profileTab='個人資料';aiDraft=null;
 document.querySelector('#app').innerHTML='';render();
 document.querySelector('.guest-mode-banner')?.remove();
 if(isPublic){const h=document.querySelector('.content h1');h?.setAttribute('tabindex','-1');h?.focus();}
}
function developerBanner(){
 document.querySelector('.guest-mode-banner')?.remove();
 if(!developerMode||!testToolsVisible())return;
 const banner=document.createElement('div');banner.className='guest-mode-banner';banner.textContent='開發者模式 · 正式資料庫';
 document.body.appendChild(banner);
}
const rememberedKey='ebond-known-accounts-v1';
function knownAccountIdentity(a){
 const provider=a.provider;
 const email=String(a.email||'').trim().toLowerCase();
 const name=String(a.name||'').trim().toLocaleLowerCase();
 return provider+':'+(email?'email:'+email:provider==='google.com'&&name?'legacy-name:'+name:'id:'+a.id);
}
function knownAccounts(){
 try{
  const raw=JSON.parse(localStorage.getItem(rememberedKey)||'[]');
  if(!Array.isArray(raw))return [];
  const seen=new Set(),list=[];
  for(const a of raw){
   if(!a||typeof a.id!=='string'||!['google.com','password'].includes(a.provider))continue;
   const key=knownAccountIdentity(a);
   const sameLegacyGoogle=a.provider==='google.com'&&String(a.name||'').trim()&&list.some(x=>x.provider==='google.com'&&String(x.name||'').trim().toLocaleLowerCase()===String(a.name).trim().toLocaleLowerCase()&&(!x.email||!a.email));
   if(seen.has(key)||sameLegacyGoogle)continue;
   seen.add(key);list.push(a);
   if(list.length>=12)break;
  }
  // Clean up duplicates left by older versions without affecting actual Firebase accounts.
  if(JSON.stringify(raw)!==JSON.stringify(list))localStorage.setItem(rememberedKey,JSON.stringify(list));
  return list;
 }catch{return [];}
}
function rememberLogin(user,provider,firebaseUid=''){
 if(!user?.id||!['google.com','password'].includes(provider))return;
 const item={id:user.id,name:user.name||'',email:String(user.email||'').trim(),provider,firebaseUid:firebaseUid||''};
 // Replace an older Google record that was saved before the email was available.
 const previous=knownAccounts();
 const legacy=provider==='google.com'&&item.email?previous.find(a=>a.provider==='google.com'&&!a.email&&(a.id===item.id||(a.name&&a.name===item.name))):null;
 if(legacy)item.name=item.name||legacy.name;
 const identity=knownAccountIdentity(item);
 try{localStorage.setItem(rememberedKey,JSON.stringify([item,...previous.filter(a=>a.id!==item.id&&knownAccountIdentity(a)!==identity&&a!==legacy)].slice(0,12)));}catch{}
}
function forgetLogin(id){try{localStorage.setItem(rememberedKey,JSON.stringify(knownAccounts().filter(x=>x.id!==id)));}catch{}}
function knownAccountMarkup(){const accounts=knownAccounts();return accounts.length?`<section class="known-accounts"><strong>曾登入的帳號</strong><p>只記住帳號，不會儲存密碼</p>${accounts.map(a=>`<div class="known-account"><button type="button" data-action="known-login" data-id="${safe(a.id)}"><span class="known-account-icon">${a.provider==='google.com'?'G':'@'}</span><span><b>${safe(a.name||a.email||'使用者')}</b><small>${safe(a.email||'請重新登入一次以更新信箱')} · ${a.provider==='google.com'?'Google':'電子郵件'}</small></span></button><button type="button" class="known-forget" data-action="known-forget" data-id="${safe(a.id)}" aria-label="移除記住的帳號">×</button></div>`).join('')}</section>`:'';}
function authScreen(mode='login',message=''){
 if(cloudLoadState==='loading')++cloudSession;cloudLoadState='idle';
 publicWorkbench=false;document.querySelector('#app').removeAttribute('data-workbench-preview');
 guestLogoClicks=0;
 const register=mode==='register'&&!developerMode;
 document.querySelector('#app').innerHTML=`<main class="auth-screen"><section class="auth-card glass"><button type="button" class="guest-logo-trigger" data-action="guest-logo" aria-label="一伴一伴 Logo"><img class="auth-logo" src="/assets/1794759674791.png" alt="一伴一伴 Logo"></button><h1>${developerMode?'開發者模式':'一伴一伴'}</h1><p class="eb-auth-tagline">收容所犬隻陪伴與照護排班工作台</p>${mode==='login'&&!developerMode?`<section class="eb-auth-demo" aria-label="免登入體驗"><button type="button" class="eb-contest-entry" data-action="public-workbench">訪客登入（管理員）</button><p>免註冊，使用獨立示範資料體驗完整工作台。</p></section>`:''}<div class="eb-auth-form-title">${register?'建立新帳號':'正式帳號登入'}</div><form id="auth-form" data-mode="${mode}">${register?'<label>顯示名稱<input name="name" maxlength="30" autocomplete="name" required></label>':''}<label>電子郵件<input type="email" name="email" autocomplete="email" required></label><label>密碼<input type="password" name="password" minlength="${register?6:1}" autocomplete="${register?'new-password':'current-password'}" required></label><p class="auth-error" role="alert">${safe(message)}</p><button class="btn yellow" type="submit">${register?'註冊並登入':'登入'}</button></form><button class="btn google-signin" data-action="firebase-google" type="button"><svg class="google-logo" viewBox="0 0 48 48" width="22" height="22" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.27 5.48-4.8 7.18l7.73 6C44.38 38.03 46.98 31.9 46.98 24.55z"/><path fill="#FBBC05" d="M10.53 28.59A14.41 14.41 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.2A23.88 23.88 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.92-2.13 15.89-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48z"/></svg> 使用 Google 帳號登入</button><button class="link-btn" data-action="auth-toggle" type="button">${developerMode?'返回一般登入':register?'已有帳號？前往登入':'沒有帳號？建立帳號'}</button>${!register?knownAccountMarkup():''}</section></main>`;
}
async function authRequest(path,method='GET',data){
 const response=await fetch('/api/auth/'+path,{method,credentials:'same-origin',headers:{'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})});
 const result=await response.json();if(!response.ok)throw Error(result.error||'操作失敗');return result;
}
function enterAccount(user){
 guestMode=false;guestKeys={};guestRoles={};guestRequests=[];document.querySelector('.guest-mode-banner')?.remove();signedInAccount=user;
 storeKey='yibanyiban-v1-account-'+user.id;
 db=read();
 db.user={...db.user,name:user.name,email:user.email};
 normalize();
 modal=null;view='';page='首頁';profileTab='個人資料';
 void connectCloud();
}
document.addEventListener('submit',async e=>{
 if(e.target.id!=='volunteer-application')return;
 e.preventDefault();
 const form=e.target,btn=form.querySelector('[type=submit]');btn.disabled=true;
 try{
  const auth=await firebaseAuth(),user=auth.auth.currentUser;
  if(!user)throw Error('請重新登入');
  const sdk=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js');
  const f=new FormData(form);
  const data={name:String(f.get('name')||'').trim(),nickname:String(f.get('nickname')||'').trim(),phone:String(f.get('phone')||'').trim(),skill:String(f.get('skill')||''),email:user.email||'',status:'pending'};
  if(!data.name)throw Error('請輸入姓名');
  if(!['志工','照護人員'].includes(data.skill))throw Error('請選擇身份');
  await sdk.setDoc(sdk.doc(sdk.getFirestore(auth.auth.app),'teams','ebond-main','applications',user.uid),data);
  volunteerOnboarding(data);
 }catch(err){document.getElementById('volunteer-error').textContent='送出失敗：'+err.message;btn.disabled=false;}
});
function closeOnboardSkillMenu(){
 const d=document.querySelector('.eb-skill-dropdown');
 if(!d)return;
 d.querySelector('.eb-skill-menu')?.setAttribute('hidden','');
 d.querySelector('.eb-skill-trigger')?.setAttribute('aria-expanded','false');
}
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-action="eb-skill-toggle"]');
 const option=e.target.closest('[data-action="eb-skill-option"]');
 if(trigger){
  const menu=trigger.closest('.eb-skill-dropdown').querySelector('.eb-skill-menu');
  const opening=menu.hasAttribute('hidden');
  menu.toggleAttribute('hidden',!opening);
  trigger.setAttribute('aria-expanded',String(opening));
  if(opening)menu.querySelector('[aria-selected=true]')?.focus();
  return;
 }
 if(option){
  const d=option.closest('.eb-skill-dropdown');
  d.querySelector('input[name="skill"]').value=option.dataset.value;
  d.querySelector('#eb-skill-current').textContent=option.dataset.value||'請選擇身份';
  d.querySelectorAll('[role="option"]').forEach(b=>b.setAttribute('aria-selected',String(b===option)));
  closeOnboardSkillMenu();
  d.querySelector('.eb-skill-trigger')?.focus();
  return;
 }
 if(!e.target.closest('.eb-skill-dropdown'))closeOnboardSkillMenu();
});
document.addEventListener('keydown',e=>{
 const d=e.target.closest('.eb-skill-dropdown');
 if(!d)return;
 if(e.key==='Escape'){e.preventDefault();closeOnboardSkillMenu();d.querySelector('.eb-skill-trigger')?.focus();}
 if(['ArrowDown','ArrowUp'].includes(e.key)){
  e.preventDefault();
  const menu=d.querySelector('.eb-skill-menu');
  if(menu.hasAttribute('hidden')){d.querySelector('.eb-skill-trigger')?.click();return;}
  const options=[...menu.querySelectorAll('[role="option"]')],idx=options.indexOf(document.activeElement);
  options[(idx+(e.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();
 }
});
function closeReviewDropdowns(except){
 document.querySelectorAll('.eb-role-dropdown').forEach(d=>{
  if(d===except)return;
  d.querySelector('.eb-role-menu')?.setAttribute('hidden','');
  d.querySelector('.eb-role-trigger')?.setAttribute('aria-expanded','false');
 });
}
document.addEventListener('click',e=>{
 const toggle=e.target.closest('[data-action="review-dropdown-toggle"]');
 const option=e.target.closest('[data-action="review-dropdown-option"]');
 if(toggle){
  const d=toggle.closest('.eb-role-dropdown'),menu=d.querySelector('.eb-role-menu');
  const opening=menu.hasAttribute('hidden');
  closeReviewDropdowns(d);
  menu.toggleAttribute('hidden',!opening);
  toggle.setAttribute('aria-expanded',String(opening));
  if(opening)menu.querySelector('[aria-selected=true]')?.focus();
  return;
 }
 if(option){
  const d=option.closest('.eb-role-dropdown');
  d.querySelector('[data-review-role]').value=option.dataset.value;
  d.querySelector('.eb-role-value').textContent=option.textContent;
  d.querySelectorAll('[role=option]').forEach(b=>b.setAttribute('aria-selected',String(b===option)));
  closeReviewDropdowns();
  d.querySelector('.eb-role-trigger')?.focus();
  return;
 }
 if(!e.target.closest('.eb-role-dropdown'))closeReviewDropdowns();
});
document.addEventListener('keydown',e=>{
 const d=e.target.closest('.eb-role-dropdown');
 if(e.key==='Escape'&&d){closeReviewDropdowns();d.querySelector('.eb-role-trigger')?.focus();}
 if(d&&['ArrowDown','ArrowUp'].includes(e.key)){
  e.preventDefault();
  const menu=d.querySelector('.eb-role-menu');
  if(menu.hasAttribute('hidden')){d.querySelector('.eb-role-trigger')?.click();return;}
  const options=[...menu.querySelectorAll('[role=option]')],idx=options.indexOf(document.activeElement);
  options[(idx+(e.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();
 }
});
function closeVolunteerApprovalModal(){
 const modal=document.getElementById('eb-approval-modal');
 if(!modal)return;
 const focusId=modal.dataset.focusId;
 modal.remove();
 document.body.style.overflow=modal.dataset.oldOverflow||'';
 if(focusId)document.querySelector('[data-action="volunteer-approve"][data-id="'+CSS.escape(focusId)+'"]')?.focus();
}
function openVolunteerApprovalModal(uid,role){
 const p=cloudApplications.find(x=>x.uid===uid);
 if(!p){notify('找不到申請，請重新整理');return;}
 closeVolunteerApprovalModal();
 const overlay=document.createElement('div');
 overlay.id='eb-approval-modal';
 overlay.dataset.focusId=uid;
 overlay.dataset.oldOverflow=document.body.style.overflow;
 overlay.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(48,36,33,.42);display:grid;place-items:center;padding:20px;backdrop-filter:blur(5px)';
 overlay.innerHTML=`<section role="dialog" aria-modal="true" aria-labelledby="eb-approval-title" aria-describedby="eb-approval-desc" style="width:min(100%,440px);background:#fffdfa;border:1px solid #f0e4dd;border-radius:24px;padding:30px;box-shadow:0 24px 70px #39251d30;color:#624a43">
  <div style="width:48px;height:48px;display:grid;place-items:center;background:#f9ece6;border-radius:16px;margin-bottom:18px;color:#a47566;font-size:23px" aria-hidden="true">✓</div>
  <h2 id="eb-approval-title" style="margin:0 0 9px;font-size:22px;line-height:1.4;color:#654b44">確認核准照護人員</h2>
  <p id="eb-approval-desc" style="margin:0 0 22px;font-size:13px;line-height:1.8;color:#98857d">請確認申請者與帳號權限，核准後將建立對應的照護人員資料。</p>
  <div style="padding:17px 18px;border:1px solid #efe4de;border-radius:16px;background:#fff8f3;display:grid;gap:11px">
   <div style="display:flex;justify-content:space-between;gap:14px;align-items:center"><span style="font-size:12px;color:#a18a80">申請者</span><strong id="eb-approval-name" style="font-size:15px"></strong></div>
   <div style="height:1px;background:#f0e3dc"></div>
   <div style="display:flex;justify-content:space-between;gap:14px;align-items:center"><span style="font-size:12px;color:#a18a80">核准權限</span><strong id="eb-approval-role" style="font-size:14px"></strong></div>
  </div>
  ${role==='admin'?'<p style="font-size:12px;color:#a05b48;margin:14px 0 0;line-height:1.6">管理員可管理團隊成員與權限，請確認這是你要授予的角色。</p>':''}
  <p id="eb-approval-error" role="alert" style="font-size:12px;color:#a23d37;min-height:16px;margin:12px 0 0"></p>
  <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap">
   <button type="button" data-modal-cancel style="height:43px;padding:0 23px;border-radius:12px;border:1px solid #e8dcd5;background:white;color:#80665c;font-weight:600;cursor:pointer">取消</button>
   <button type="button" data-modal-confirm style="height:43px;padding:0 23px;border-radius:12px;border:0;background:#f2d483;color:#624a35;font-weight:700;cursor:pointer">確認核准</button>
  </div>
 </section>`;
 overlay.querySelector('#eb-approval-name').textContent=p.name||'未提供姓名';
 overlay.querySelector('#eb-approval-role').textContent=role==='admin'?'管理員':'一般成員';
 overlay.addEventListener('click',e=>{if(e.target===overlay||e.target.closest('[data-modal-cancel]'))closeVolunteerApprovalModal();});
 overlay.querySelector('[data-modal-confirm]').addEventListener('click',async()=>{
  const btn=overlay.querySelector('[data-modal-confirm]'),cancel=overlay.querySelector('[data-modal-cancel]');
  btn.disabled=true;cancel.disabled=true;btn.textContent='正在核准…';
  try{await approveApplication(uid,role);closeVolunteerApprovalModal();notify('已核准照護人員');}
  catch(err){overlay.querySelector('#eb-approval-error').textContent='核准失敗：'+err.message;btn.disabled=false;cancel.disabled=false;btn.textContent='重新確認核准';}
 });
 overlay.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();if(!overlay.querySelector('[data-modal-confirm]').disabled)closeVolunteerApprovalModal();}
  if(e.key==='Tab'){
   const controls=[...overlay.querySelectorAll('button:not(:disabled)')];if(!controls.length)return;
   const idx=controls.indexOf(document.activeElement);
   if(e.shiftKey&&idx<=0){e.preventDefault();controls[controls.length-1].focus();}
   else if(!e.shiftKey&&idx===controls.length-1){e.preventDefault();controls[0].focus();}
  }
 });
 document.body.appendChild(overlay);
 document.body.style.overflow='hidden';
 overlay.querySelector('[data-modal-cancel]').focus();
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action="volunteer-refresh"],[data-action="volunteer-approve"],[data-action="volunteer-reload"]');if(!el)return;
 e.preventDefault();
 if(el.dataset.action==='volunteer-refresh'){connectCloud();return;}
 if(el.dataset.action==='volunteer-reload'){el.disabled=true;await loadApplications();return;}
 openVolunteerApprovalModal(el.dataset.id,document.querySelector('[data-review-role="'+el.dataset.id+'"]')?.value||'member');
});
document.addEventListener('click',async e=>{
 const remove=e.target.closest('[data-action="member-remove"]');
 if(remove){
  if(!cloudAdmin||!cloudReady||!cloud||guestMode)return;
  const c=cloud,uid=remove.dataset.id,member=cloudMembers.find(m=>m.uid===uid);
  if(!member||!member.active||uid===c.uid){notify('不可移除自己的帳號');return;}
  const name=db.staff.find(s=>s.authUid===uid)?.name||'尚未綁定照護人員';
  if(!confirm('確定移除「'+name+'」？\n移除後將失去團隊存取權限，但保留歷史照護紀錄及原帳號。'))return;
  remove.disabled=true;remove.textContent='移除中…';
  try{
   const me=c.sdk.doc(c.fs,'teams','ebond-main','members',c.uid),target=c.sdk.doc(c.fs,'teams','ebond-main','members',uid);
   await c.sdk.runTransaction(c.fs,async tx=>{const admin=await tx.get(me),m=await tx.get(target);if(cloud!==c||!admin.exists()||admin.data().active!==true||admin.data().role!=='admin'||uid===c.uid)throw Error('管理員權限不足');if(!m.exists()||m.data().active!==true)throw Error('成員已移除');tx.update(target,{active:false});});
   if(cloud!==c)return;cloudMembers=cloudMembers.map(m=>m.uid===uid?{...m,active:false}:m);render();await refreshCloudMembers();notify('成員已移除');
  }catch(err){notify('移除成員失敗：'+err.message);if(remove.isConnected){remove.disabled=false;remove.textContent='移除';}}
  return;
 }
 const toggle=e.target.closest('[data-action="member-dropdown-toggle"]');
 const option=e.target.closest('[data-action="member-dropdown-option"]');
 const saveButton=e.target.closest('[data-action="member-role-save"]');
 if(toggle){
  const d=toggle.closest('.eb-member-dropdown'),menu=d.querySelector('.eb-role-menu');
  const opening=menu.hasAttribute('hidden');
  closeMemberDropdowns(d);menu.toggleAttribute('hidden',!opening);
  toggle.setAttribute('aria-expanded',String(opening));
  if(opening)menu.querySelector('[aria-selected=true]')?.focus();
  return;
 }
 if(option){
  const d=option.closest('.eb-member-dropdown');
  const uid=d.dataset.memberDropdown,member=cloudMembers.find(m=>m.uid===uid);
  d.querySelector('[data-member-role]').value=option.dataset.value;
  d.querySelector('.eb-role-value').textContent=option.textContent;
  d.querySelectorAll('[role=option]').forEach(b=>b.setAttribute('aria-selected',String(b===option)));
  const save=d.closest('.eb-member-controls').querySelector('[data-action="member-role-save"]');save.hidden=!member||member.role===option.dataset.value;save.disabled=false;
  closeMemberDropdowns();d.querySelector('.eb-role-trigger')?.focus();
  return;
 }
 if(saveButton){
  if(!cloudAdmin||!cloud)return;
  const uid=saveButton.dataset.id;
  const role=saveButton.closest('.eb-member-controls').querySelector('[data-member-role]').value;
  const member=cloudMembers.find(m=>m.uid===uid);
  if(!member||member.role===role){saveButton.disabled=true;return;}
  if(uid===cloud.uid&&role!=='admin'){notify('不可移除自己的管理員權限');render();return;}
  if(!confirm('確定將此帳號權限變更為'+(role==='admin'?'管理員':'一般成員')+'？'))return;
  saveButton.disabled=true;saveButton.textContent='儲存中…';
  try{
   await cloud.sdk.updateDoc(cloud.sdk.doc(cloud.fs,'teams','ebond-main','members',uid),{role});
   await refreshCloudMembers();notify('成員權限已儲存');
  }catch(err){notify('權限更新失敗：'+err.message);saveButton.disabled=false;saveButton.textContent='儲存';}
  return;
 }
 if(!e.target.closest('.eb-member-dropdown'))closeMemberDropdowns();
});
function closeMemberDropdowns(except){
 document.querySelectorAll('.eb-member-dropdown').forEach(d=>{
  if(d===except)return;
  d.querySelector('.eb-role-menu')?.setAttribute('hidden','');
  d.querySelector('.eb-role-trigger')?.setAttribute('aria-expanded','false');
 });
}
document.addEventListener('keydown',e=>{
 const d=e.target.closest('.eb-member-dropdown');
 if(!d)return;
 if(e.key==='Escape'){e.preventDefault();closeMemberDropdowns();d.querySelector('.eb-role-trigger')?.focus();}
 if(['ArrowDown','ArrowUp'].includes(e.key)){
  e.preventDefault();
  const menu=d.querySelector('.eb-role-menu');
  if(menu.hasAttribute('hidden')){d.querySelector('.eb-role-trigger')?.click();return;}
  const options=[...menu.querySelectorAll('[role=option]')],idx=options.indexOf(document.activeElement);
  options[(idx+(e.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();
 }
});
document.addEventListener('submit',async e=>{
 if(e.target.id!=='cloud-member-form')return;
 e.preventDefault();
 const form=e.target,btn=form.querySelector('[type=submit]');btn.disabled=true;
 try{const f=new FormData(form);await addCloudMember(String(f.get('uid')||'').trim(),String(f.get('role')||''),String(f.get('staffId')||''));notify('成員權限已更新');}
 catch(err){notify('新增成員失敗：'+err.message);}
 finally{btn.disabled=false;}
});
document.addEventListener('submit',async e=>{
 if(e.target.id!=='auth-form')return;
 e.preventDefault();
 const form=e.target,mode=form.dataset.mode,f=new FormData(form),btn=form.querySelector('[type=submit]');
 btn.disabled=true;
 try{
  const sdk=await firebaseAuth();
  const email=String(f.get('email')||''),password=String(f.get('password')||'');
  const credential=mode==='register'?await sdk.createUserWithEmailAndPassword(sdk.auth,email,password):await sdk.signInWithEmailAndPassword(sdk.auth,email,password);
  if(mode==='register'&&f.get('name'))await sdk.updateProfile(credential.user,{displayName:String(f.get('name')).slice(0,30)});
  await firebaseSession(credential.user,'password');
 }catch(err){form.querySelector('.auth-error').textContent=firebaseMessage(err);btn.disabled=false;}
},true);
document.querySelector('#app').addEventListener('ebond:continue-care-demo',e=>{
 if(!signedInAccount&&!guestMode&&e.target.matches('[data-action="public-workbench"]')&&e.target.closest('.auth-card'))enterGuest(true,e.detail==='gap'?'gap':'assigned');
});
document.addEventListener('click',async e=>{
 const action=e.target.closest('[data-action]')?.dataset.action;
 if(action==='public-workbench'&&e.target.closest('.auth-card')&&!signedInAccount){enterGuest(true);return;}
 if(action==='guest-logo'){
  const now=Date.now();guestLogoClicks=now-guestLogoLastClick>2500?1:guestLogoClicks+1;guestLogoLastClick=now;
  if(guestLogoClicks>=5){guestLogoClicks=0;enterGuest();}return;
 }
 if(action==='guest-exit'){
  e.preventDefault();guestMode=false;developerMode=false;document.querySelector('.guest-mode-banner')?.remove();db=read();document.querySelector('#app').innerHTML='';authScreen('login');return;
 }

 if(action==='account-delete'){
  e.preventDefault();e.stopImmediatePropagation();
  if(!signedInAccount)return;
  modal={type:'account-delete'};render();
  try{const sdk=await firebaseAuth();await sdk.auth.authStateReady();const user=sdk.auth.currentUser;const slot=document.querySelector('#delete-password-slot');if(slot&&user?.providerData.some(p=>p.providerId==='password')&&!user.providerData.some(p=>p.providerId==='google.com'))slot.innerHTML='<label class="delete-confirm-label" for="delete-account-password">目前密碼</label><input id="delete-account-password" type="password" autocomplete="current-password" placeholder="輸入密碼以驗證身分">';}catch{}
  return;
 }
 if(action==='account-delete-confirm'){
  e.preventDefault();e.stopImmediatePropagation();
  if(!signedInAccount||modal?.type!=='account-delete')return;
  const overlay=document.querySelector('.modal-overlay');
  const phrase=overlay?.querySelector('#delete-account-phrase')?.value.trim();
  const error=overlay?.querySelector('.delete-confirm-error');
  if(phrase!=='註銷帳號'){
   if(error){error.textContent='請輸入「註銷帳號」後再確認。';error.hidden=false;}
   return;
  }
  const btn=e.target.closest('button');btn.disabled=true;
  try{
   const sdk=await firebaseAuth(),user=sdk.auth.currentUser;
   if(!user)throw Error('請先登出並重新登入，再進行註銷');
   if(cloudAdmin&&!cloudMembers.some(m=>m.uid!==user.uid&&m.active&&m.role==='admin'))throw Error('請先指定另一位啟用中的管理員，再進行帳號註銷。');
    const providers=user.providerData||[];
    if(providers.some(p=>p.providerId==='google.com')){
     const provider=new sdk.GoogleAuthProvider();
     provider.setCustomParameters({prompt:'select_account',login_hint:user.email||''});
     await sdk.reauthenticateWithPopup(user,provider);
    }else if(providers.some(p=>p.providerId==='password')){
     const password=overlay.querySelector('#delete-account-password');
     if(!password||!password.value)throw Error('請輸入目前的帳號密碼以驗證身分。');
     await sdk.reauthenticateWithCredential(user,sdk.EmailAuthProvider.credential(user.email,password.value));
     password.value='';
    }else throw Error('此登入方式尚未支援重新驗證，請聯繫管理者。');
    const idToken=await user.getIdToken(true);
    await authRequest('delete','POST',{idToken});
   localStorage.removeItem(storeKey);
   forgetLogin(signedInAccount.id);
   try{await sdk.signOut(sdk.auth);}catch{}
   modal=null;signedInAccount=null;storeKey='yibanyiban-v1';db=structuredClone(demo);
   document.body.classList.remove('modal-open');
   authScreen('login');
  }catch(err){
   if(error){error.textContent=firebaseMessage(err);error.hidden=false;}
   btn.disabled=false;
  }
  return;
 }
 if(action==='auth-toggle'){e.preventDefault();if(developerMode){developerMode=false;authScreen('login');return;}authScreen(document.querySelector('#auth-form')?.dataset.mode==='login'?'register':'login');return;}
 if(action==='known-forget'){e.preventDefault();e.stopImmediatePropagation();forgetLogin(e.target.closest('[data-id]')?.dataset.id);authScreen('login');return;}
 if(action==='known-login'){
  e.preventDefault();e.stopImmediatePropagation();
  const item=knownAccounts().find(x=>x.id===e.target.closest('[data-id]')?.dataset.id);if(!item)return;
  if(item.provider==='google.com'){
   const button=e.target.closest('button');button.disabled=true;
   try{
    const sdk=await firebaseAuth();
    await sdk.auth.authStateReady();
    let current=sdk.auth.currentUser;
    const matchesSavedAccount=current&&(item.firebaseUid?current.uid===item.firebaseUid:!!item.email&&current.email?.toLowerCase()===item.email.toLowerCase());
    if(!matchesSavedAccount){
     const provider=new sdk.GoogleAuthProvider();
     provider.addScope('email');provider.addScope('profile');
     provider.setCustomParameters(item.email?{login_hint:item.email}:{});
     const credential=await sdk.signInWithPopup(sdk.auth,provider);
     current=credential.user;
    }
    const knownUid=String(item.firebaseUid||'');
    if(knownUid&&current.uid!==knownUid){await sdk.signOut(sdk.auth);throw new Error('選取的 Google 帳號與曾登入的紀錄不同，請重新選擇。');}
    const result=await authRequest('firebase','POST',{idToken:await current.getIdToken()});
    if(result.user?.id!==item.id){await sdk.signOut(sdk.auth);throw new Error('登入帳號與選取的紀錄不同，請重新選擇。');}
    enterAccount(result.user);
    rememberLogin({...result.user,email:current.email||item.email||''},'google.com',current.uid);
   }catch(err){const error=document.querySelector('.auth-error');if(error)error.textContent=err.message;button.disabled=false;}
  }else{const f=document.querySelector('#auth-form');if(f){f.elements.email.value=item.email;f.elements.password.focus();}}
  return;
 }
 if(action==='firebase-google'){
  e.preventDefault();e.stopImmediatePropagation();
  const btn=e.target.closest('button');btn.disabled=true;
  try{const sdk=await firebaseAuth();const provider=new sdk.GoogleAuthProvider();provider.addScope('email');provider.addScope('profile');provider.setCustomParameters({prompt:'select_account'});const credential=await sdk.signInWithPopup(sdk.auth,provider);
   let googleEmail=credential.user.providerData?.find(p=>p.providerId==='google.com')?.email||credential.user.email||'';
   // Firebase multi-account-per-email mode may omit email. Read it from
   // Google's authenticated userinfo endpoint using this sign-in's OAuth token.
   if(!googleEmail){
    try{
     const googleCredential=sdk.GoogleAuthProvider.credentialFromResult(credential);
     // Google's signed ID token is a second source when Firebase's user.email is blank.
     if(googleCredential?.idToken){
      const payload=JSON.parse(atob(googleCredential.idToken.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
      if((payload.email_verified===true||payload.email_verified==='true')&&typeof payload.email==='string')googleEmail=payload.email;
     }
     if(!googleEmail&&googleCredential?.accessToken){
      const response=await fetch('https://www.googleapis.com/oauth2/v3/userinfo',{headers:{Authorization:'Bearer '+googleCredential.accessToken},signal:AbortSignal.timeout(8000)});
      if(response.ok){
       const profile=await response.json();
       if((profile.email_verified===true||profile.email_verified==='true')&&typeof profile.email==='string')googleEmail=profile.email;
      }
     }
    }catch(err){console.warn('Google email lookup unavailable',err);}
   }
   await firebaseSession(credential.user,'google.com',googleEmail);}
  catch(err){const message=firebaseMessage(err);const error=document.querySelector('.auth-error');if(error)error.textContent=message;btn.disabled=false;}
  return;
 }
 if(action==='account-switch'||action==='account-logout'){
  e.preventDefault();e.stopImmediatePropagation();
  if(guestMode){guestMode=false;developerMode=false;document.querySelector('.guest-mode-banner')?.remove();db=read();document.querySelector('#app').innerHTML='';authScreen('login');return;}
  try{await authRequest('logout','POST');if(action==='account-logout'){try{const sdk=await firebaseAuth();await sdk.signOut(sdk.auth);}catch{}}developerMode=false;document.querySelector('.guest-mode-banner')?.remove();signedInAccount=null;db=structuredClone(demo);storeKey='yibanyiban-v1';authScreen('login');}
  catch(err){notify(err.message);}
 }
},true);
async function startAccount(){
 const params=new URLSearchParams(location.search),googleError=params.get('google_error')||'';
 if(params.has('google_error')||params.has('google_success'))history.replaceState(null,'',location.pathname+location.hash);
 try{
  const {user}=await authRequest('me');
  if(user){enterAccount(user);return;}
  // The server session is held in memory and may disappear after a Render restart.
  // Restore it from Firebase's persisted authentication without opening a popup.
  try{
   const sdk=await firebaseAuth();
   await sdk.auth.authStateReady();
   const current=sdk.auth.currentUser;
   if(current){
    const token=await current.getIdTokenResult();
    const provider=token.claims?.firebase?.sign_in_provider;
    if(provider==='google.com'||provider==='password'){
     await firebaseSession(current,provider);
     return;
    }
   }
  }catch(err){console.warn('Could not restore Firebase session',err);}
  authScreen('login',googleError);
 }catch(err){authScreen('login','目前無法連接登入服務，請稍後重新整理。');}
}

;

document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action="cloud-upload"]');if(!el)return;
 e.preventDefault();e.stopImmediatePropagation();
 const a='cloud-upload';
 if(a==='cloud-upload'){
  if(!cloudReady||!cloudAdmin){notify('請先以管理員身分連線雲端');return;}
  if(cloudBusy){notify('雲端初始化進行中，請稍候');return;}
  if(!window.confirm('確定以目前瀏覽器的示範資料初始化 Firestore？請先保留 JSON 備份。若雲端已有資料，系統不會覆蓋。'))return;
  cloudBusy=true;cloudStatus='正在連線 Firestore 伺服器…';render();
  try{
   const sdk=cloud.sdk,ref=sdk.doc(cloud.fs,'teams','ebond-main','data','shared');
   const payload=Object.fromEntries(sharedFields.map(k=>[k,structuredClone(db[k]||[])]));
   if(db.tagCatalog)payload.tagCatalog=structuredClone(db.tagCatalog);
   const marker='init-'+Date.now()+'-'+Math.random().toString(36).slice(2);
   const result=await sdk.runTransaction(cloud.fs,async tx=>{
    const existing=await tx.get(ref);
    if(existing.exists())return 'exists';
    tx.set(ref,{...payload,updatedAt:sdk.serverTimestamp(),verificationMarker:marker});
    return 'created';
   });
   cloudStatus='正在從伺服器驗證資料…';render();const verified=await sdk.getDocFromServer(ref);
   if(!verified.exists())throw Error('伺服器未找到共用資料文件');
   if(result==='created'&&verified.data().verificationMarker!==marker)throw Error('伺服器資料驗證不一致，請停止操作並回報');
   if(!sharedFields.every(k=>Array.isArray(verified.data()[k])))throw Error('伺服器資料欄位不完整');
   if(result==='exists'){cloudStatus='已在 Firestore 伺服器找到共用資料，沒有覆蓋';notify(cloudStatus);}
   else{db.demo=false;try{cacheDB(true);}catch{}cloudStatus='Firestore 伺服器已確認初始化成功';notify(cloudStatus);}
  }catch(err){console.error('Firestore initialization verification failed',err);cloudStatus='雲端初始化／驗證失敗：'+err.message;notify(cloudStatus);}
  finally{cloudBusy=false;render();}
  return;
 }
},true);

startAccount();
})();

// Keep dropdown lists outside the scroll-clipped modal and position them in the viewport.
let floatingCare=null;
function closeCareSelect(restoreFocus=false){
 if(!floatingCare)return;
 const {picker,menu}=floatingCare;
 floatingCare=null;
 menu.remove();
 menu.removeAttribute('style');
 picker.appendChild(menu);
 picker.open=false;
 const search=menu.querySelector('[data-care-search]');if(search){search.value='';menu.querySelectorAll('[data-care-option]').forEach(x=>x.hidden=false);menu.querySelector('[data-care-empty]').hidden=true;}
 if(restoreFocus&&picker.isConnected)picker.querySelector('summary')?.focus();
}
window.ebCloseCareSelect=closeCareSelect;
function placeCareSelect(){
 if(!floatingCare)return;
 const {picker,menu}=floatingCare,rect=picker.querySelector('summary').getBoundingClientRect();
 if(!picker.isConnected||!rect.width||!rect.height){closeCareSelect();return;}
 const below=innerHeight-rect.bottom-14,above=rect.top-14;
 menu.style.position='fixed';
 menu.style.zIndex='100000';
 menu.style.width=Math.min(rect.width,innerWidth-16)+'px';
 menu.style.left=Math.max(8,Math.min(rect.left,innerWidth-menu.offsetWidth-8))+'px';
 const desired=Math.min(218,menu.scrollHeight+2);
 const opensAbove=below<desired&&above>below;
 menu.style.maxHeight=Math.max(0,Math.min(desired,opensAbove?above:below))+'px';
 menu.style.top=Math.max(8,opensAbove?rect.top-menu.offsetHeight-6:rect.bottom+6)+'px';
}
document.addEventListener('toggle',e=>{
 const picker=e.target;
 if(!picker.matches?.('[data-care-select]'))return;
 if(!picker.open){if(floatingCare?.picker===picker)closeCareSelect();return;}
 if(!picker.isConnected)return;
 if(floatingCare&&floatingCare.picker!==picker)closeCareSelect();
 const menu=picker.querySelector('.care-select-options');
 if(!menu)return;
 floatingCare={picker,menu};
 document.body.appendChild(menu);
 placeCareSelect();
},true);
document.addEventListener('click',e=>{
 const choice=e.target.closest('[data-care-option]');
 if(choice&&floatingCare?.menu.contains(choice)){
  const {picker,menu}=floatingCare;
  const input=picker.querySelector('input[type="hidden"]'),label=choice.querySelector('span').textContent;
  input.value=choice.dataset.careOption;
  picker.querySelector('.care-select-current').textContent=label;
  picker.querySelector('summary').setAttribute('aria-label',(picker.dataset.careLabel||'選擇項目')+'：'+label);
  menu.querySelectorAll('[data-care-option]').forEach(x=>{const on=x===choice;x.classList.toggle('selected',on);x.setAttribute('aria-pressed',String(on));});
  closeCareSelect(true);return;
 }
 if(floatingCare&&!floatingCare.picker.contains(e.target)&&!floatingCare.menu.contains(e.target))closeCareSelect();
});
document.addEventListener('keydown',e=>{
 if(!floatingCare)return;
 const {picker,menu}=floatingCare;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeCareSelect(true);return;}
 if(!picker.contains(e.target)&&!menu.contains(e.target))return;
 if(e.key==='Tab'){closeCareSelect(true);return;}
 const options=[...menu.querySelectorAll('[data-care-option]:not([hidden])')],index=options.indexOf(document.activeElement);
 if(e.target.matches?.('[data-care-search]')&&e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
 if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)||!options.length)return;
 e.preventDefault();e.stopPropagation();
 const selected=Math.max(0,options.findIndex(o=>o.classList.contains('selected')));
 const next=e.key==='Home'?0:e.key==='End'?options.length-1:index<0?selected:(index+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;
 options[next].focus();
},true);
document.addEventListener('input',e=>{
 if(!e.target.matches('[data-care-search]')||!floatingCare?.menu.contains(e.target))return;
 const term=e.target.value.trim().normalize('NFKC').toLowerCase(),options=[...floatingCare.menu.querySelectorAll('[data-care-option]')];
 options.forEach(b=>b.hidden=!b.textContent.normalize('NFKC').toLowerCase().includes(term));
 const empty=floatingCare.menu.querySelector('[data-care-empty]');if(empty)empty.hidden=options.some(b=>!b.hidden);
 placeCareSelect();
});
window.addEventListener('resize',placeCareSelect);
document.addEventListener('scroll',e=>{if(floatingCare&&!floatingCare.menu.contains(e.target))placeCareSelect();},true);

