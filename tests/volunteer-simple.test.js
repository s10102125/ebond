const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../public/app.js'),'utf8');
function extract(start,end){const i=source.indexOf(start);assert.ok(i>=0);return source.slice(i,source.indexOf(end,i));}
test('searchable people picker does not silently assign a dog or caregiver',()=>{
 const c={safe:x=>String(x??'')};
 vm.runInNewContext(extract('function careSelect(','function legacyModalMarkup()')+'\nthis.pick=careSelect',c);
 const dogs=Array.from({length:200},(_,i)=>({id:'d'+i,name:'犬'+i}));
 const unselected=c.pick('dogId',dogs,undefined,'選擇狗狗',true);
 assert.match(unselected,/name="dogId" value=""/);assert.match(unselected,/data-care-search/);assert.equal((unselected.match(/data-care-option=/g)||[]).length,200);
 assert.match(c.pick('dogId',dogs,'d53','選擇狗狗',true),/name="dogId" value="d53"/);
 assert.match(c.pick('dogId',dogs,'d53','選擇狗狗',true),/data-care-option="d53" aria-pressed="true"/);
});
test('quick attendance adds selected shifts without changing others or disabled dates',()=>{
 const status={textContent:''};const inputs=[{value:'2026-12-28:am',checked:false},{value:'2026-12-28:pm',checked:true},{value:'2027-01-02:am',checked:false}];
 const c={form:{id:'weekly-attendance-form',querySelectorAll:s=>{assert.match(s,/:not\(:disabled\)/);return inputs},querySelector:()=>status},updateMonthPreview(){throw Error('not monthly')}};
 vm.runInNewContext(extract('function applyAttendanceQuick(','document.addEventListener(\'click\',e=>{\n const quick=e.target.closest(\'[data-attendance-quick]\')')+'\nthis.apply=applyAttendanceQuick;',c);
 c.apply(c.form,'weekday-am');assert.deepEqual(inputs.map(x=>x.checked),[true,true,false]);assert.match(status.textContent,/尚未送出/);
 c.apply(c.form,'weekend-am');assert.deepEqual(inputs.map(x=>x.checked),[true,true,true]);c.apply(c.form,'clear');assert.deepEqual(inputs.map(x=>x.checked),[false,false,false]);
});
test('observation label is stored once without requiring free-text or fabricating a signal',()=>{
 const c={observationSignals:['主動靠近','安靜休息','保持距離','主動退開','其他']};
 vm.runInNewContext(extract('function reportNote(form)','let bondEpoch')+'\nthis.compose=reportNote;',c);
 assert.equal(c.compose({elements:{note:{value:''},postCareSignal:{value:'-'}}}),'');
 assert.equal(c.compose({elements:{note:{value:'看到牠安靜休息'},postCareSignal:{value:'安靜休息'}}}),'【反應：安靜休息】看到牠安靜休息');
 assert.equal(c.compose({elements:{note:{value:'【反應：維持距離】備註'},postCareSignal:{value:'主動退開'}}}),'【反應：主動退開】備註');
 assert.match(source,/completionDate\(t,today\)\|\|\(t.date===today\?today:''\)/);
 assert.match(source,/status\.matches\('#task-update-form input\[name="status"\]'\)/);
});
test('new caregiver state is explicit and missing real joining dates are not invented',()=>{
 const c={db:{demo:false,user:{},records:[],history:[],dogs:[],staff:[{id:'known',status:'新加入',joined:'2026-12-10'},{id:'legacy',status:'服務中'}]},today:'2026-12-29',shift(){throw Error('date must not be generated for real data')}};
 vm.runInNewContext(extract('function normalize() {','\nnormalize();')+'\nnormalize();',c);
 assert.equal(c.db.staff[0].status,'新加入');
 assert.equal(c.db.staff[0].joined,'2026-12-10');
 assert.equal(c.db.staff[1].joined,undefined);
 assert.match(source,/authUid:uid,joined:today,status:'新加入'/);
 assert.match(source,/s\.status\|\|'新加入'/);
 assert.match(source,/不會依加入天數自動變更/);
});
test('care ability picker retains selection and uses explicit accessible check state',()=>{
 const c={safe:x=>String(x),tagKeys:(_g,checked)=>['陪伴互動','戶外散步',...checked.filter(x=>x!=='陪伴互動'&&x!=='戶外散步')],tagName:(_g,v)=>v};
 vm.runInNewContext(extract('function choiceGroup(','function volunteerForm()')+'\nthis.choiceGroup=choiceGroup;',c);
 const html=c.choiceGroup('擅長項目','ability',[],['陪伴互動']);
 assert.match(html,/type="checkbox" name="ability" value="陪伴互動" checked/);
 assert.match(html,/type="checkbox" name="ability" value="戶外散步" >/);
 assert.match(html,/aria-hidden="true"/);assert.doesNotMatch(html,/color-\d|border-bottom/);
});
test('attendance views default to team for admins without exposing team controls to members',()=>{
 assert.match(source,/let attendanceWeekChoice=0, attendanceScope='team'/);
 assert.match(source,/const scope=\(cloudAdmin\|\|guestMode\)\?attendanceScope:'personal'/);
 assert.match(source,/const tabs=\(cloudAdmin\|\|guestMode\)\?/);
 assert.match(source,/!guestMode&&\(!cloudAdmin\|\|!cloudReady\)\)\|\|!\['team','personal'\]/);
 assert.match(source,/data-attendance-part="personal" id="monthly-attendance-form"/);
 assert.match(source,/data-attendance-part="personal" id="weekly-attendance-form"/);
 // Tab switch keeps DOM/forms and the values entered by the user.
 const switchCode=extract(" const button=e.target.closest('[data-attendance-scope]')","},true);");
 assert.doesNotMatch(switchCode,/render\(/);
 assert.match(switchCode,/panel.dataset.scope=attendanceScope/);
});

test('public guest administrator stays isolated while all major pages have a preview',()=>{
 assert.match(source,/data-action="public-workbench">訪客登入（管理員）/);
 assert.match(source,/cloud=null;cloudReady=false;cloudAdmin=false;signedInAccount=null/);
 assert.match(source,/const save=\(\)=>\{\s*if\(guestMode\)return;/);
 assert.match(source,/async function api\(url,method='GET',payload\)\{\s*if\(guestMode\)throw Error/);
 assert.match(source,/guestMode\?attendancePanel\(\):cloudReady/);
 assert.match(source,/if\(guestMode\)return guestChatPage\(\)/);
 assert.match(source,/if\(guestMode&&profileTab==='資料備份'\)/);
 assert.match(source,/guestMode\?db\.staff\.find\(s=>s\.id==='guest-admin-staff'\)/);
});
