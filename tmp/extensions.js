// UI, scheduling and local Gemini settings. No API key is stored in browser storage.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let view = '', selectedStaff = '', staffFilter = '全部', weekOffset = 0, profileTab = '個人資料';
let apiSettings = {configured:false, model:'gemini-2.5-flash', token:''}, settingsLoaded = false, settingsBusy = false;
let settingsMessage = '', pendingPhoto = '', lastView = '', modalTrigger = null, keyboardInput = false;
const weekdays = ['日','一','二','三','四','五','六'];
const allAbilities = ['餵食照護','散步遛狗','陪伴互動','嗅聞遊戲','室內遊戲'];
const asset = (name, screen='51-254') => '/assets/'+screen+'-'+name+'.svg';
const photo = (entity, size=38) => `<span class="person-avatar" style="width:${size}px;height:${size}px">${entity.photo?`<img src="${safe(entity.photo)}" alt="${safe(entity.name)}">`:safe(entity.name?.slice(0,1)||'志')}</span>`;
function normalize() {
 db.user ||= structuredClone(demo.user); db.records ||= []; db.history ||= [];
 db.staff.forEach((s,i)=>{s.status ||= '服務中';s.joined ||= shift(today,-30-i*3);s.shifts ||= [];s.ability ||= '';});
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
function validateTask(t,existing) { return CareValidation.validateTask(t,existing,db.staff,db.dogs); }
const currentWeek = () => weekDays().map(d=>shift(d,weekOffset*7));
function tabButton(label,action,value,active){return `<button class="tab ${active?'active':''}" data-action="${action}" data-value="${safe(value)}" aria-pressed="${active}">${label}</button>`;}
function statusBadge(s){return `<span class="badge-status ${safe(s)}">${safe(s)}</span>`;}
function compactMetric(value,label,detail,color='yellow',percent=70,dark=false){return `<div class="glass compact-metric ${dark?'dark':''}"><div class="compact-metric-top"><i class="dot ${color}"></i><strong>${safe(value)}</strong><div><b>${label}</b><p>${detail}</p></div></div><div class="progress"><span class="${color}" style="width:${percent}%"></span></div></div>`;}
function managementTabs(){return `<div class="management-tabs">${tabButton('志工資料','section','staff',section==='staff')}${tabButton('狗狗資料','section','dogs',section==='dogs')}</div>`;}
function manager(){
 if(view==='staff-form')return volunteerForm();
 if(view==='staff-detail')return volunteerDetail();
 if(section==='dogs')return managementTabs()+legacyManager();
 const list=db.staff.filter(s=>(staffFilter==='全部'||s.status===staffFilter)&&(s.name+' '+s.id).includes(search));
 const active=db.staff.filter(s=>s.status==='服務中').length, fresh=db.staff.filter(s=>s.status==='新加入').length;
 const missing=db.staff.filter(s=>!s.emergency).length;
 return `${title('志工資料管理','')}${managementTabs()}<div class="summary-four">${compactMetric(db.staff.length,'志工總數','已建立資料','yellow',100,true)}${compactMetric(active,'服務中','持續參與','yellow',active/Math.max(1,db.staff.length)*100)}${compactMetric(fresh,'新加入','待完成培訓','orange',fresh/Math.max(1,db.staff.length)*100)}${compactMetric(db.staff.length-active-fresh,'暫停服務','目前未排班','pink',25)}</div>
 <div class="volunteer-layout"><div class="glass volunteer-list"><div class="panel-heading"><h2>志工名單</h2>${button('＋ 新增志工','staff-add','btn yellow')}</div><div class="volunteer-tools"><input class="search" id="search" aria-label="搜尋志工" placeholder="⌕ 搜尋姓名或志工編號" value="${safe(search)}"><select id="staff-filter" aria-label="志工狀態">${['全部','服務中','新加入','暫停服務'].map(x=>`<option ${x===staffFilter?'selected':''}>${x}</option>`).join('')}</select></div><div class="filter-bar">${['全部','服務中','新加入'].map(x=>tabButton(x+' '+(x==='全部'?db.staff.length:db.staff.filter(s=>s.status===x).length),'staff-filter',x,staffFilter===x)).join('')}</div><div class="table-scroll"><table class="volunteer-table"><thead><tr><th>志工資訊</th><th>參與狀態</th><th>加入日期</th></tr></thead><tbody>${list.map(s=>`<tr><td><button class="person-link" data-action="staff-detail" data-id="${safe(s.id)}">${photo(s)}<span><strong>${safe(s.name)}</strong><small>VOL-${String(db.staff.indexOf(s)+1).padStart(3,'0')}</small></span></button></td><td>${statusBadge(s.status)}</td><td>${safe(s.joined)}</td></tr>`).join('')||'<tr><td colspan="3" class="empty">找不到符合條件的志工</td></tr>'}</tbody></table></div></div>
 <div class="side-stack"><div class="glass side-card"><h2>需要留意 <span class="badge-status">${fresh+missing} 件待處理</span></h2><div class="priority-row"><strong>新加入志工</strong><p>${safe(db.staff.filter(s=>s.status==='新加入').map(s=>s.name).join('、')||'目前無待培訓志工')} ${fresh?'・待完成初次培訓':''}</p></div><div class="line"></div><div class="priority-row"><strong>資料待補齊</strong><p>有 ${missing} 位志工尚未填寫緊急聯絡人</p></div><div class="line"></div><div class="priority-row"><strong>排班需要確認</strong><p>請確認可排班時段與照護能力</p></div></div><div class="glass side-card"><h2>本月服務概況</h2>${serviceProgress('志工排班參與率',Math.round(db.staff.filter(s=>s.shifts.length).length/Math.max(1,db.staff.length)*100))}<p class="tiny muted">本月已完成 ${db.tasks.filter(t=>t.status==='已完成'&&t.date.slice(0,7)===today.slice(0,7)).length} 次照護活動</p>${serviceProgress('志工培訓完成率',Math.round(active/Math.max(1,db.staff.length)*100),'brown')}${serviceProgress('照護排班完成率',Math.round(db.tasks.filter(t=>t.status==='已完成').length/Math.max(1,db.tasks.length)*100))}</div></div></div>
 <div class="glass weekly-card"><div class="panel-heading"><h2>本週志工排班</h2><span class="tiny muted">■ 已安排志工</span></div><div class="staff-chart">${[1,2,3,4,5,6,0].map(day=>{const n=db.staff.filter(s=>s.shifts.includes(day)&&s.status!=='暫停服務').length;return `<div><div class="staff-bar" style="height:${n/Math.max(1,db.staff.length)*120}px"><span>${n}</span></div><small>週${weekdays[day]}</small></div>`}).join('')}</div></div><p class="footnote">志工資料僅供照護管理使用，請妥善保護個人資訊。</p>`;
}
function serviceProgress(label,n,color='orange'){return `<div class="service-progress"><div><span>${label}</span><strong>${n}%</strong></div><div class="progress"><span class="${color}" style="width:${n}%"></span></div></div>`;}
function choiceGroup(label,name,values,checked=[]){return `<fieldset class="choices"><legend>${label}</legend>${values.map((v,i)=>`<label class="choice color-${i%3}"><input type="checkbox" name="${name}" value="${safe(v)}" ${checked.includes(v)?'checked':''}><span>${safe(v)}</span></label>`).join('')}</fieldset>`;}
function volunteerForm(){
 const s=db.staff.find(s=>s.id===selectedStaff)||{};
 return `${title(s.id?'編輯志工':'新增志工','填寫基本資料、可排班時間與照護能力，建立新的志工資料。',button('← 返回志工名單','staff-back','link-btn back-link'))}<form id="volunteer-form"><div class="glass panel"><h2>基本資料</h2><p class="description">請填寫志工聯絡資訊，帶 * 為必填欄位</p><div class="volunteer-basic"><label class="photo-upload">${s.photo?`<img id="upload-preview" src="${safe(s.photo)}" alt="志工照片">`:'<span id="upload-preview">＋</span>'}<input id="photo-upload" type="file" accept="image/png,image/jpeg,image/webp" hidden><small>上傳個人照片</small></label><div class="two-cols">${input('name','姓名 *',s.name||'','text','required maxlength="30" placeholder="請輸入真實姓名"')}${input('phone','電話 *',s.phone||'','tel','required maxlength="30" placeholder="例如：0912-345-678"')}${input('email','電子郵件 *',s.email||'','email','required placeholder="example@email.com"')}${input('emergency','緊急聯絡人（選填）',s.emergency||'','text','maxlength="100" placeholder="姓名與聯絡電話"')}</div></div></div>
 <div class="glass panel"><h2>可排班時間</h2><p class="description">請勾選可提供服務的日期與時段（可複選）</p><div class="availability-grid">${[1,2,3,4,5,6,0].map(day=>`<div class="availability-day"><strong>週${weekdays[day]}</strong>${[['09:00','12:00'],['13:00','17:00']].map(([start,end],i)=>`<label class="slot color-${i===0?2:0}"><input type="checkbox" name="availability" value="${day}|${start}|${end}" ${(s.availability?.[day]?.some(x=>x.start===start)||(!s.availability&&s.shifts?.includes(day)))?'checked':''}>${start}–${end}</label>`).join('')}</div>`).join('')}</div><p class="tiny muted">若當天無法配合，請勿勾選；資料送出後可再編輯。</p></div>
 <div class="form-bottom"><div class="glass panel"><h2>照護能力</h2><p class="description">請選擇您擅長的服務項目與適合照顧的犬隻</p>${choiceGroup('擅長項目（可複選）','ability',allAbilities,(s.ability||'').split('、'))}${choiceGroup('適合對象（可複選）','sizes',['小型犬','中型犬','大型犬'],s.sizes||[])}${choiceGroup('限制條件（可複選，無限制可不選）','restrictions',['不適合膽小犬','不適合大型犬','不適合好動犬'],s.restrictions||[])}</div><div class="glass panel"><h2>補充資料</h2><p class="description">讓管理者更了解您的照護經驗</p>${input('experience','照護經驗（選填）',s.experience||'')}${input('notes','其他備註（選填）',s.notes||'')}<label class="field">服務狀態<select name="status">${['新加入','服務中','暫停服務'].map(v=>`<option ${v===(s.status||'新加入')?'selected':''}>${v}</option>`).join('')}</select></label></div></div><div class="form-actions"><span class="tiny muted">送出後將建立志工資料，請確認聯絡資訊正確。</span><div>${button('取消','staff-back','btn')}<button class="btn yellow" type="submit">${s.id?'儲存變更':'建立志工資料'}</button></div></div></form>`;
}
function volunteerDetail(){const s=db.staff.find(s=>s.id===selectedStaff);if(!s){view='';return manager();}const tasks=db.tasks.filter(t=>t.staffId===s.id&&t.status==='已完成').sort((a,b)=>b.date.localeCompare(a.date));return `${title('志工個人資料','',button('← 返回志工名單','staff-back','link-btn back-link'))}<div class="glass staff-identity"><div class="identity-name">${photo(s,52)}<div><h2>${safe(s.name)}</h2><p class="muted">VOL-${String(db.staff.indexOf(s)+1).padStart(3,'0')}</p>${statusBadge(s.status)}</div></div><dl><dt>電話</dt><dd>${safe(s.phone||'尚未填寫')}</dd><dt>電子郵件</dt><dd>${safe(s.email||'尚未填寫')}</dd><dt>加入日期</dt><dd>${safe(s.joined)}</dd></dl>${button('編輯資料','staff-edit','btn yellow',`data-id="${safe(s.id)}"`)}</div><div class="page-grid detail-grid"><div class="glass panel"><h2>可排班時間 <small>志工可提供服務的日期與時段</small></h2><table class="availability-table"><tbody>${[1,2,3,4,5,6,0].map(day=>`<tr><th>週${weekdays[day]}</th><td>${s.availability?.[day]?.map(x=>safe(x.start)+'–'+safe(x.end)).join('、')||(s.shifts.includes(day)?'09:00–17:00':'未提供')}</td></tr>`).join('')}</tbody></table></div><div class="glass panel abilities"><h2>照護能力</h2><h4>擅長項目</h4><div class="tag-list">${s.ability.split('、').filter(Boolean).map(x=>`<span>${safe(x)}</span>`).join('')||'尚未提供'}</div><h4>適合對象</h4><div class="tag-list">${(s.sizes||[]).map(x=>`<span>${safe(x)}</span>`).join('')||'未限制'}</div><h4>限制條件</h4><div class="tag-list">${(s.restrictions||[]).map(x=>`<span>${safe(x)}</span>`).join('')||'無'}</div></div></div><div class="glass panel service-records"><h2>服務紀錄 <small>近期已完成的志工服務紀錄</small></h2><table class="schedule-table"><thead><tr><th>日期</th><th>服務時數</th><th>服務狀態</th><th>備註</th></tr></thead><tbody>${tasks.slice(0,10).map(t=>`<tr><td>${safe(t.date)}</td><td>${t.minutes} 分鐘</td><td>${statusBadge(t.status)}</td><td>${safe(t.note||t.activity)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">尚無服務紀錄</td></tr>'}</tbody></table><div class="modal-actions">${button('刪除志工','delete-entity','link-btn danger',`data-kind="staff" data-id="${safe(s.id)}"`)}</div></div>`;}
function scheduling(){
 const week=currentWeek(), tasks=db.tasks.filter(t=>week.includes(t.date)), prio=priorities();
 const types=['戶外散步','陪伴互動','嗅聞遊戲','餵食照護'];
 return `${title('一週照護排程','AI 已依每隻狗狗的活動頻率與照護人員排班，排好這一週的陪伴；可拖曳卡片調整順序。',`<div class="schedule-actions"><div class="week-control">${button('‹','week-prev','icon-button','aria-label="上一週"')}<span>${week[0].replaceAll('-',' / ')} – ${week[6].slice(5).replace('-',' / ')}</span>${button('›','week-next','icon-button','aria-label="下一週"')}</div>${button(aiBusy?'<span class="spinner"></span> 正在安排…':'✦ AI 自動排程','ai','btn yellow',aiBusy?'disabled':'')}</div>`)}<div class="schedule-metrics">${scheduleMetric('本週活動',tasks.length,'項照護活動','yellow')}${scheduleMetric('有活動安排的狗狗',new Set(tasks.map(t=>t.dogId)).size,'隻・皆已排入本週','pink')}${scheduleMetric('未按期安排',prio.length,'項需要補排','orange')}${scheduleMetric('本週到班人力',db.staff.filter(s=>s.shifts.length&&s.status!=='暫停服務').length,'位照護人員','peach')}</div>
 ${aiBusy?'<div class="notice ai-loading" role="status"><span class="spinner"></span> Gemini 正在綜合照護頻率、能力與班表安排活動，請稍候…</div>':''}
 <div class="glass calendar-panel"><div class="panel-heading"><div><h2>本週活動排程</h2><p>拖曳卡片可調整日期與順序；點選卡片可精確調整時間</p></div><div class="calendar-legend">${types.map((t,i)=>`<span><i class="dot type-${i}"></i>${t}</span>`).join('')}${button('＋ 新增活動','new-task','btn yellow')}</div></div><div class="calendar-scroll"><div class="calendar-week">${week.map(date=>{const daily=tasks.filter(t=>t.date===date).sort((a,b)=>a.time.localeCompare(b.time));return `<section class="calendar-day ${date===today?'today':''}" data-drop-date="${date}" aria-label="${date} 活動"><header><div><strong>週${weekdays[new Date(date+'T12:00').getDay()]}</strong><small>${date.slice(5).replace('-',' / ')}</small></div>${date===today?'<span class="today-badge">今天</span>':`<span>${daily.length} 項</span>`}</header><div class="day-tasks">${daily.slice(0,3).map(t=>calendarTask(t)).join('')||'<div class="calendar-empty">尚無活動<br>拖曳卡片至此</div>'}</div>${daily.length>3?button('還有 '+(daily.length-3)+' 項 →','day-tasks','link-btn',`data-value="${date}"`):button('＋ 安排活動','add-date','link-btn',`data-value="${date}"`)}</section>`;}).join('')}</div></div></div>
 ${aiDraft?`<div class="glass panel ai-draft"><h2>Gemini 建議排程</h2><p>${safe(aiDraft.reason)}</p><p class="tiny muted">尚未套用；${aiDraft.rejected||0} 項不符合班表或衝突的建議已排除。</p><div class="table-scroll"><table class="schedule-table"><thead><tr><th>日期時間</th><th>狗狗</th><th>照護人員</th><th>活動</th><th>原因</th></tr></thead><tbody>${aiDraft.tasks.map(t=>`<tr><td>${safe(t.date)} ${safe(t.time)}</td><td>${safe(dog(t.dogId).name)}</td><td>${safe(staff(t.staffId).name)}</td><td>${safe(t.activity)}</td><td>${safe(t.reason)}</td></tr>`).join('')}</tbody></table></div><div class="modal-actions">${button('捨棄建議','discard-ai','btn')}${button('確認加入 '+aiDraft.tasks.length+' 項','apply-ai','btn yellow',aiDraft.tasks.length?'':'disabled')}</div></div>`:''}
 <div class="schedule-bottom"><div class="glass panel"><div class="toolbar"><div><h2>未按期安排的照護活動</h2><p class="description">依各隻狗狗的預設頻率自動偵測</p></div><span class="chip pink">${prio.length} 項</span></div><div class="table-scroll"><table class="schedule-table"><thead><tr><th>狗狗</th><th>活動</th><th>預設頻率</th><th>上次完成</th><th>狀態</th><th>操作</th></tr></thead><tbody>${prio.slice(0,6).map(d=>`<tr><td><div class="dog-info">${iconDog(d,true)}<strong>${safe(d.name)}</strong></div></td><td>陪伴活動</td><td>每 ${d.daysInterval} 天</td><td>${fmt(d.lastActivity)}</td><td>${statusBadge(d.overdue?'超過計畫 '+d.overdue+' 天':'本週待安排')}</td><td>${button('立即補排','new-task','small-btn',`data-id="${safe(d.id)}"`)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">所有狗狗皆已獲得適當的照護安排</td></tr>'}</tbody></table></div><p class="tiny muted">補排後會保留原計畫與調整紀錄，完成前仍列入待完成。</p></div><div class="glass panel"><h2>需要多一點關心</h2><p class="description">優先安排這些狗狗的陪伴</p>${prio.slice(0,2).map(d=>`<div class="attention-card"><div class="dog-info">${iconDog(d,true)}<div><strong>${safe(d.name)}</strong><p class="tiny muted">已 ${d.days} 天未完成活動</p></div></div><div class="progress"><span style="width:${Math.min(100,d.days/d.daysInterval*100)}%"></span></div><small>距上次活動 ${d.days} 天 / 預設 ${d.daysInterval} 天</small></div>`).join('')||'<p class="empty">目前沒有優先提醒</p>'}</div></div><p class="footnote">每一次陪伴，都值得被記錄。</p>`;
}
function scheduleMetric(label,n,detail,color){return `<div class="glass schedule-metric"><div><i class="dot ${color}"></i>${label}</div><p><strong>${n}</strong><small>${detail}</small></p></div>`;}
function calendarTask(t){const d=dog(t.dogId);return `<button class="calendar-task ${t.status==='已完成'?'completed':''}" draggable="true" data-task-id="${safe(t.id)}" data-action="edit-schedule" data-id="${safe(t.id)}"><span class="card-time">${safe(t.time)} <span aria-hidden="true">⠿</span></span><span class="dog-info">${iconDog(d,true)}<strong>${safe(d.name)}</strong></span><span class="activity-tag type-${Math.max(0,['戶外散步','陪伴互動','嗅聞遊戲','餵食照護'].indexOf(t.activity))}">${safe(t.activity)}</span><span class="card-owner">負責 ${safe(staff(t.staffId).name)} ${t.status==='進行中'?'<em>進行中</em>':''}</span></button>`;}
function profile(){
 const mine=db.tasks.filter(t=>t.staffId==='s1'), completed=mine.filter(t=>t.status==='已完成'), thisMonth=completed.filter(t=>t.date.startsWith(today.slice(0,7)));
 const top=`${title('個人帳號管理','管理個人資訊與 AI 設定，讓每一次服務都安心順利。')}<div class="management-tabs">${['個人資料','Gemini AI 設定','資料備份'].map(x=>tabButton(x,'profile-tab',x,profileTab===x)).join('')}</div>`;
 if(profileTab==='Gemini AI 設定')return top+geminiSettings();
 if(profileTab==='資料備份')return top+`<div class="glass panel"><h2>本機資料備份</h2><p class="description">備份包含狗狗、志工、排程與紀錄，不包含 Gemini 金鑰。</p><div class="backup-actions">${button('匯出 JSON 備份','export','btn yellow')}<label class="btn">匯入 JSON<input type="file" id="import-file" accept="application/json" hidden></label>${button('重設示範資料','reset','btn')}</div></div>`;
 return top+`<div class="summary-four">${compactMetric('01','個人資料','資料完整度','yellow',85)}${compactMetric('✓','帳號狀態','本機照護工作台','yellow',100)}${compactMetric(apiSettings.configured?'✓':'—','AI 設定',apiSettings.configured?'已設定金鑰':'尚未設定','pink',apiSettings.configured?100:0)}${compactMetric(thisMonth.length,'本週服務','近期參與任務','orange',70)}</div><div class="profile-layout"><div class="glass panel"><div class="toolbar"><div><h2>個人資料</h2><p class="description">您的基本資訊與聯絡方式</p></div>${button('⌁ 編輯資料','profile-edit','btn yellow')}</div><div class="profile-identity">${photo(db.user,44)}<div><h3>${safe(db.user.name)}</h3>${statusBadge(db.user.role)}<p class="tiny muted">加入日期　${safe(db.user.joined||today)}</p></div></div><div class="two-cols profile-values">${[['姓名',db.user.name],['電子郵件',db.user.email],['聯絡電話',db.user.phone||'尚未填寫'],['服務單位',db.user.organization||'一伴一伴收容中心']].map(([k,v])=>`<div><small>${k}</small><p>${safe(v)}</p></div>`).join('')}</div></div><div class="glass panel account-panel"><h2>帳號與安全</h2><p class="description">維護帳號設定與登入資訊</p><div><small>使用帳號</small><p>${safe(db.user.email)}</p><span class="tiny muted">本機使用，尚未連接登入服務</span></div><div><small>Gemini AI</small><p>${apiSettings.configured?'已設定 API 金鑰':'尚未設定 API 金鑰'} ${button('設定 →','settings-open','link-btn')}</p></div><div><small>資料儲存</small><p>此瀏覽器的本機資料</p>${button('管理備份 →','backup-open','link-btn')}</div></div></div><div class="glass panel service-summary"><h2>我的服務紀錄</h2><p class="description">近期參與狀況與個人服務進度</p><div class="service-summary-grid">${[['本月服務時數',(thisMonth.reduce((n,t)=>n+t.minutes,0)/60).toFixed(1)+' 小時'],['參與活動',mine.length+' 場'],['完成任務',completed.length+' 項']].map(([label,n])=>`<div><h4>${label}</h4><strong>${n}</strong></div>`).join('')}</div></div><details class="glass panel personal-tasks"><summary>我的接下來任務（${mine.filter(t=>t.date>=today&&t.status!=='已完成').length}）</summary><div class="table-scroll">${taskTable(mine.filter(t=>t.date>=today&&t.status!=='已完成'))}</div></details><p class="footnote">一伴一伴，把每一份陪伴都好好記下。</p>`;
}
function geminiSettings(){return `<div class="glass panel settings-panel"><div class="toolbar"><div><h2>Gemini AI 設定</h2><p class="description">連接您的 Gemini，為狗狗安排更合適的陪伴。</p></div><span class="badge-status ${apiSettings.configured?'已完成':''}" id="key-status">${!settingsLoaded?'讀取設定中…':apiSettings.configured?'已儲存金鑰':'尚未設定'}</span></div><form id="gemini-form" autocomplete="off"><label class="field">Gemini API 金鑰<div class="password-field"><input name="apiKey" id="gemini-key" type="password" autocomplete="new-password" spellcheck="false" maxlength="500" placeholder="${apiSettings.configured?'已儲存；留空保留原金鑰':'貼上您的 Gemini API Key'}"><button type="button" class="link-btn" data-action="toggle-key" aria-label="顯示或隱藏金鑰">顯示</button></div></label><label class="field">模型名稱<input name="model" value="${safe(apiSettings.model)}" required pattern="[a-zA-Z0-9._-]+" list="gemini-models"><datalist id="gemini-models"><option value="gemini-2.5-flash"><option value="gemini-2.5-pro"></datalist></label><p class="tiny muted">可填入您的 Google AI Studio 帳戶支援的模型名稱。</p><div class="settings-actions"><button type="submit" class="btn yellow" ${settingsBusy?'disabled':''}>儲存設定</button>${button('測試已儲存的連線','test-gemini','btn',settingsBusy?'disabled':'')}${button('清除金鑰','clear-key','link-btn danger',settingsBusy||!apiSettings.configured?'disabled':'')}</div></form><div class="settings-feedback" id="settings-feedback" role="status">${settingsMessage? safe(settingsMessage):'金鑰僅由本機後端保存在 .local/gemini.json，不會寫入程式碼、瀏覽器儲存或資料備份。'}</div><p class="tiny muted">連線測試會向 Gemini 發送一則簡短請求；排程時會傳送狗狗需求與志工可服務時段。</p><a class="link-btn" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">前往 Google AI Studio 建立金鑰 ↗</a></div>`;}
function statistics(){
 const start=shift(today,-6), tasks=db.tasks.filter(t=>t.date>=start&&t.date<=today), done=tasks.filter(t=>t.status==='已完成');
 const rate=Math.round(done.length/Math.max(1,tasks.length)*100);
 const covered=db.dogs.filter(d=>{const dates=[...new Set(tasks.filter(t=>t.dogId===d.id).map(t=>t.date))].sort();return dates.length>=Math.ceil(7/d.daysInterval)&&dates.every((date,i)=>i===0||new Date(date)-new Date(dates[i-1])<=d.daysInterval*86400000);}).length;
 const history=Array.from({length:7},(_,i)=>{const end=shift(today,-(6-i)*7),begin=shift(end,-6),week=db.tasks.filter(t=>t.date>=begin&&t.date<=end);return {end,n:week.length?Math.round(week.filter(t=>t.status==='已完成').length/week.length*100):0,total:week.length};});
 return `${title('統計資料','依實際排程與完成紀錄，掌握照護缺口與陪伴成果。',`<span class="date-chip">${fmt(start)} – ${fmt(today)}</span>`)}<div class="page-grid"><div class="glass panel"><h2>照護活動完成率</h2>${serviceProgress('近七天完成率',rate)}<p class="description">${done.length} / ${tasks.length} 項活動已完成</p></div><div class="glass panel"><h2>個別計畫安排達成比例</h2>${serviceProgress('符合活動頻率',Math.round(covered/Math.max(1,db.dogs.length)*100),'pink')}<p class="description">${covered} / ${db.dogs.length} 隻狗狗達到近七天所需安排次數，且安排間隔未超出個別頻率。</p></div><div class="glass panel"><h2>照護缺口統計</h2><div class="table-scroll"><table class="schedule-table"><thead><tr><th>狗狗</th><th>預設頻率</th><th>未活動</th><th>提醒</th></tr></thead><tbody>${priorities().map(d=>`<tr><td>${safe(d.name)}</td><td>每 ${d.daysInterval} 天</td><td>${d.days} 天</td><td>${d.overdue?'逾期 '+d.overdue+' 天':'待安排'}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">目前沒有照護缺口</td></tr>'}</tbody></table></div></div><div class="glass panel"><h2>近七週照護完成率</h2><p class="description">依活動日期計算；無活動的週顯示 0%</p><svg class="line-chart" viewBox="0 0 410 190" role="img" aria-label="近七週完成率：${history.map(h=>h.n+'%').join('、')}"><path d="M25 30H385 M25 80H385 M25 130H385" stroke="#eaded9" stroke-dasharray="4 4" fill="none"/><polyline points="${history.map((h,i)=>(25+i*58)+','+(150-h.n*1.2)).join(' ')}" stroke="#ee6d4a" stroke-width="3" fill="none"/>${history.map((h,i)=>`<circle cx="${25+i*58}" cy="${150-h.n*1.2}" r="4" fill="#ee6d4a"/><text x="${25+i*58}" y="${140-h.n*1.2}" text-anchor="middle" font-size="10" fill="#674c47">${h.n}%</text><text x="${25+i*58}" y="178" text-anchor="middle" font-size="10" fill="#7a6e6b">${fmt(h.end)}</text>`).join('')}</svg></div></div>`;
}
function modalMarkup(){
 if(!modal)return '';
 let head='',body='';
 if(modal.type==='profile') {head='編輯個人資料';body=`<form id="profile-form">${input('name','姓名',db.user.name,'text','required maxlength="30"')}${input('role','角色',db.user.role,'text','required maxlength="30"')}${input('email','電子郵件',db.user.email,'email')}${input('phone','聯絡電話',db.user.phone||'','tel')}${input('organization','服務單位',db.user.organization||'')}<div class="modal-actions">${button('取消','close','btn','type="button"')}<button class="btn yellow" type="submit">儲存變更</button></div></form>`;}
 else if(modal.type==='edit-schedule') {const t=db.tasks.find(t=>t.id===modal.id);if(!t)return '';head='調整活動排程';body=`<form id="edit-schedule-form"><div class="dog-info">${iconDog(dog(t.dogId))}<strong>${safe(dog(t.dogId).name)} · ${safe(t.activity)}</strong></div><div class="two-cols">${input('date','活動日期',t.date,'date','required')}${input('time','活動時間',t.time,'time','required')}</div><label class="field">照護人員<select name="staffId">${optionList(db.staff,t.staffId)}</select></label>${input('minutes','活動分鐘',t.minutes,'number','required min="15" max="120"')}<div class="modal-actions">${button('填寫照護紀錄','task','btn','type="button" data-id="'+safe(t.id)+'"')}<button class="btn yellow" type="submit">儲存調整</button></div></form>`;}
 else if(modal.type==='day-tasks') {head=fmt(modal.date)+' 的照護活動';body=taskTable(db.tasks.filter(t=>t.date===modal.date).sort((a,b)=>a.time.localeCompare(b.time)));}
 else if(modal.type==='notifications'){head='需要多一點關心';body=priorities().map(d=>`<div class="notification-item"><div class="dog-info">${iconDog(d)}<div><strong>${safe(d.name)}</strong><p>距上次陪伴 ${d.days} 天，預設每 ${d.daysInterval} 天</p></div></div>${button('安排活動','new-task','btn yellow',`data-id="${safe(d.id)}"`)}</div>`).join('')||'<p>所有狗狗都有適當的陪伴安排。</p>';}
 else {return legacyModalMarkup();}
 return `<div class="modal-overlay" data-action="backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label="${safe(head)}"><div class="toolbar"><h2>${safe(head)}</h2>${button('×','close','link-btn','aria-label="關閉"')}</div>${body}</div></div>`;
}
function render(){
 const key=page+'|'+view+'|'+section+'|'+profileTab;
 let shell=document.querySelector('.app');
 if(!shell){document.querySelector('#app').innerHTML=`<div class="app"><aside class="sidebar"><div class="brand"><div class="brand-line"><span class="brand-mark"><img src="${asset('imgLogo')}" alt=""></span><span class="brand-word">一伴一伴</span></div><div class="tagline">讓每一份陪伴，都被看見</div></div><div class="nav-label">照護工作台</div><nav class="nav" aria-label="主要導覽">${navs.map(([name],i)=>`<button class="nav-btn" data-action="goto" data-value="${name}" title="${name}"><span class="nav-icon"><img src="${asset('imgIcon'+(i||''))}" alt=""></span><span class="nav-text">${name}</span></button>`).join('')}</nav><div class="user-mini"></div></aside><main class="main"><div class="page-background" aria-hidden="true"></div><div class="topbar"><span id="breadcrumbs"></span><button class="bell" data-action="notifications" aria-label="通知"><img src="${asset('imgBell')}" alt=""></button></div><section class="content"></section></main></div>`;shell=document.querySelector('.app');}
 shell.dataset.page=page; shell.dataset.view=view;
 const nav=document.querySelectorAll('.nav-btn');nav.forEach(b=>{b.classList.toggle('active',b.dataset.value===page);b.setAttribute('aria-current',b.dataset.value===page?'page':'false');});
 document.querySelector('#breadcrumbs').textContent='工作台 / '+(page==='資料管理'?'管理中心 / 資料管理':page)+(view==='staff-form'?' / 新增志工':view==='staff-detail'?' / 志工資料 / '+staff(selectedStaff).name:'');
 document.querySelector('.user-mini').innerHTML=`<div class="avatar">${safe(db.user.name.slice(0,1))}</div><div class="user-name"><strong>${safe(db.user.name)}</strong><div class="subtext">${safe(db.user.role)}</div></div>`;
 const bg=document.querySelector('.page-background');
 const screen=page==='個人資料'?'104-118':view==='staff-form'?'211-162':view==='staff-detail'?'186-590':page==='資料管理'?'volunteers':page==='一週照護排程'?'228-108':'51-254';
 const background= ['51-254','228-108'].includes(screen)?`<img class="full-background" src="${asset('img',screen)}" alt="">`:[0,1,2].map((n)=>`<img class="halo halo-${n}" src="${asset('img'+(n||''),screen)}" alt="">`).join('');
 if(bg.dataset.screen!==screen){bg.innerHTML=background;bg.dataset.screen=screen;}
 const content=document.querySelector('.content'), html=pages[page]();
 if(content.innerHTML!==html){content.innerHTML=html;if(key!==lastView&&!keyboardInput){content.animate(reduceMotion.matches?[{opacity:.6},{opacity:1}]:[{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'cubic-bezier(0.23,1,0.32,1)'});}}
 lastView=key;
 const old=document.querySelector('.modal-overlay');
 if(modal){
   if(!old)modalTrigger=document.activeElement;
   if(old)old.remove();
   document.querySelector('#app').insertAdjacentHTML('beforeend',modalMarkup());
   const overlay=document.querySelector('.modal-overlay');
   if(overlay){shell.inert=true;document.body.classList.add('modal-open');overlay.querySelector('input,select,textarea,button')?.focus();if(!old&&!keyboardInput){overlay.animate([{opacity:0},{opacity:1}],{duration:200});overlay.querySelector('.modal').animate(reduceMotion.matches?[{opacity:0},{opacity:1}]:[{opacity:0,transform:'scale(.96)'},{opacity:1,transform:'scale(1)'}],{duration:250,easing:'cubic-bezier(0.23,1,0.32,1)'});}}
 } else if(old){
   const finish=()=>{old.remove();shell.inert=false;document.body.classList.remove('modal-open');if(modalTrigger?.isConnected)modalTrigger.focus();};
   if(keyboardInput||reduceMotion.matches)finish();else {old.style.pointerEvents='none';old.animate([{opacity:1},{opacity:0}],{duration:150}).finished.then(finish).catch(finish);}
 } else {shell.inert=false;document.body.classList.remove('modal-open');}
 document.title=(view==='staff-form'?'新增志工':page)+'｜一伴一伴';
}
async function api(url,method='GET',payload){
 if(!apiSettings.token&&method!=='GET')await loadSettings(false);
 const r=await fetch(url,{method,headers:{'Content-Type':'application/json','x-local-token':apiSettings.token},...(payload!==undefined?{body:JSON.stringify(payload)}:{})});
 const data=await r.json();if(!r.ok)throw new Error(data.error||'連線失敗');return data;
}
async function loadSettings(refresh=true){try{apiSettings=await api('/api/settings');settingsLoaded=true;if(refresh&&page==='個人資料')render();}catch(e){settingsMessage=e.message;settingsLoaded=true;}}
async function generateAI(){if(aiBusy)return;aiBusy=true;render();try{const data=await api('/api/schedule','POST',{dogs:db.dogs,staff:db.staff,tasks:db.tasks,startDate:currentWeek()[0]});aiDraft=data;notify(`已收到 ${data.tasks.length} 項建議，確認後才會加入排程。`);}catch(e){notify(e.message);}finally{aiBusy=false;render();document.querySelector('.ai-draft')?.scrollIntoView({behavior:reduceMotion.matches?'instant':'smooth',block:'nearest'});}}
function settingsFeedback(message){settingsMessage=message;const target=document.querySelector('#settings-feedback');if(target)target.textContent=message;}
function setSettingsBusy(busy){settingsBusy=busy;document.querySelectorAll('#gemini-form button').forEach(b=>b.disabled=busy);}
document.addEventListener('pointerdown',()=>keyboardInput=false,true);
document.addEventListener('keydown',e=>{
 keyboardInput=true;
 if(e.key==='Tab'&&modal){const focusable=[...document.querySelectorAll('.modal button:not(:disabled),.modal input:not(:disabled),.modal select,.modal textarea,.modal a[href]')].filter(el=>el.offsetParent!==null);const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
},true);
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el)return;
 const a=el.dataset.action,v=el.dataset.value,ix=el.dataset.id;
 const handled=['staff-add','staff-back','staff-detail','staff-edit','staff-filter','week-prev','week-next','day-tasks','add-date','edit-schedule','profile-tab','profile-edit','settings-open','backup-open','toggle-key','test-gemini','clear-key','notifications'];
 if(a==='goto'){view='';pendingPhoto='';}
 if(a==='section'){view='';}
 if(a==='new-task'){if(!db.dogs.length||!db.staff.length){e.stopImmediatePropagation();notify('請先新增狗狗與照護人員');return;}scheduleDate=today;}
 if(a==='reset'||a==='delete-entity'){view='';}
 if(!handled.includes(a))return;e.preventDefault();e.stopImmediatePropagation();
 if(a==='staff-add'){view='staff-form';selectedStaff='';pendingPhoto='';render();}
 if(a==='staff-edit'){view='staff-form';selectedStaff=ix;pendingPhoto=staff(ix).photo||'';render();}
 if(a==='staff-back'){view='';pendingPhoto='';render();}
 if(a==='staff-detail'){view='staff-detail';selectedStaff=ix;render();}
 if(a==='staff-filter'){staffFilter=v;render();}
 if(a==='week-prev'||a==='week-next'){weekOffset+=a==='week-prev'?-1:1;render();}
 if(a==='day-tasks'){modal={type:'day-tasks',date:v};render();}
 if(a==='add-date'){scheduleDate=v;modal={type:'new-task'};render();}
 if(a==='edit-schedule'){modal={type:'edit-schedule',id:ix};render();}
 if(a==='profile-tab'){profileTab=v;render();if(!settingsLoaded)loadSettings();}
 if(a==='profile-edit'){modal={type:'profile'};render();}
 if(a==='settings-open'){page='個人資料';profileTab='Gemini AI 設定';render();loadSettings();}
 if(a==='backup-open'){profileTab='資料備份';render();}
 if(a==='notifications'){modal={type:'notifications'};render();}
 if(a==='toggle-key'){const input=document.querySelector('#gemini-key');input.type=input.type==='password'?'text':'password';el.textContent=input.type==='password'?'顯示':'隱藏';}
 if(a==='test-gemini'){
  if(document.querySelector('#gemini-key').value.trim()){settingsFeedback('請先儲存新金鑰，再測試連線。');return;}
  setSettingsBusy(true);settingsFeedback('正在測試已儲存的 Gemini 連線…');
  try{const data=await api('/api/gemini/test','POST',{});settingsFeedback(data.message);}catch(err){settingsFeedback(err.message);}finally{setSettingsBusy(false);}
 }
 if(a==='clear-key'){setSettingsBusy(true);try{apiSettings=await api('/api/settings','DELETE');settingsMessage='已清除本機儲存的金鑰。';settingsBusy=false;render();}catch(err){settingsFeedback(err.message);}finally{setSettingsBusy(false);}}
},true);
document.addEventListener('change',async e=>{
 if(e.target.id==='staff-filter'){staffFilter=e.target.value;render();}
 if(e.target.id==='photo-upload'){
  const f=e.target.files[0];if(!f)return;
  if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>2*1024*1024){notify('請選擇 2 MB 以下的 PNG、JPEG 或 WebP 圖片');return;}
  const reader=new FileReader();reader.onload=()=>{pendingPhoto=String(reader.result);const old=document.querySelector('#upload-preview');const img=document.createElement('img');img.id='upload-preview';img.alt='志工照片預覽';img.src=pendingPhoto;old.replaceWith(img);};reader.readAsDataURL(f);
 }
},true);
document.addEventListener('submit',async e=>{
 const form=e.target;
 if(!['volunteer-form','edit-schedule-form','gemini-form'].includes(form.id)){if(form.id==='profile-form'){const data=new FormData(form);db.user.phone=String(data.get('phone')||'');db.user.organization=String(data.get('organization')||'');}return;}
 e.preventDefault();e.stopImmediatePropagation();const f=new FormData(form),v=k=>String(f.get(k)||'').trim();
 if(form.id==='gemini-form'){
  setSettingsBusy(true);settingsFeedback('正在儲存設定…');
  try{apiSettings=await api('/api/settings','PUT',{apiKey:v('apiKey'),model:v('model')});settingsLoaded=true;form.elements.apiKey.value='';settingsMessage='設定已儲存，可以測試連線。';settingsBusy=false;render();}catch(err){settingsFeedback(err.message);}finally{setSettingsBusy(false);}return;
 }
 if(form.id==='volunteer-form'){
  const availability={};for(const value of f.getAll('availability')){const [day,start,end]=value.split('|');(availability[day]||=[]).push({start,end});}
  const entry=db.staff.find(s=>s.id===selectedStaff)||{id:id(),joined:today};
  Object.assign(entry,{name:v('name'),phone:v('phone'),email:v('email'),emergency:v('emergency'),experience:v('experience'),notes:v('notes'),photo:pendingPhoto||entry.photo||'',status:v('status'),availability,shifts:Object.keys(availability).map(Number),ability:f.getAll('ability').join('、'),sizes:f.getAll('sizes'),restrictions:f.getAll('restrictions')});
  if(!db.staff.includes(entry))db.staff.push(entry);db.demo=false;save();view='';pendingPhoto='';render();notify('志工資料已儲存');return;
 }
 if(form.id==='edit-schedule-form'){
  const old=db.tasks.find(t=>t.id===modal.id),next={...old,date:v('date'),time:v('time'),staffId:v('staffId'),minutes:Number(v('minutes'))};
  const error=validateTask(next,db.tasks);if(error){notify(error);return;}
  db.records.push({id:id(),dogId:old.dogId,activity:old.activity,date:today,note:`調整排程：${old.date} ${old.time} → ${next.date} ${next.time}`});Object.assign(old,next);db.demo=false;save();modal=null;render();notify('排程已調整');
 }
},true);
let draggedId='';
document.addEventListener('dragstart',e=>{const card=e.target.closest('.calendar-task');if(!card)return;draggedId=card.dataset.taskId;e.dataTransfer.setData('text/plain',draggedId);e.dataTransfer.effectAllowed='move';card.classList.add('dragging');});
document.addEventListener('dragover',e=>{const day=e.target.closest('[data-drop-date]');if(!day||!draggedId)return;e.preventDefault();e.dataTransfer.dropEffect='move';document.querySelectorAll('.drop-target').forEach(x=>x.classList.remove('drop-target'));day.classList.add('drop-target');});
document.addEventListener('dragend',()=>{draggedId='';document.querySelectorAll('.dragging,.drop-target').forEach(x=>x.classList.remove('dragging','drop-target'));});
document.addEventListener('drop',e=>{
 const day=e.target.closest('[data-drop-date]');if(!day||!draggedId)return;e.preventDefault();
 const task=db.tasks.find(t=>t.id===draggedId),target=e.target.closest('.calendar-task'),other=db.tasks.find(t=>t.id===target?.dataset.taskId);
 document.querySelectorAll('.drop-target,.dragging').forEach(x=>x.classList.remove('drop-target','dragging'));draggedId='';if(!task||task===other)return;
 const next={...task,date:day.dataset.dropDate,time:other?other.time:task.time};
 const movedOther=other?{...other,date:task.date,time:task.time}:null;
 const rest=db.tasks.filter(t=>t.id!==task.id&&t.id!==other?.id);
 const error=validateTask(next,rest)||(movedOther?validateTask(movedOther,[...rest,next]):'');
 if(error){notify('無法移動：'+error);return;}
 db.records.push({id:id(),dogId:task.dogId,activity:task.activity,date:today,note:`拖曳調整：${task.date} ${task.time} → ${next.date} ${next.time}`});
 Object.assign(task,next);if(other)Object.assign(other,movedOther);db.demo=false;save();render();notify('排程已更新');
});
loadSettings(false);
