(function(root){
'use strict';
const fields={
 user:['name','role','email','phone','organization','joined','photo'],
 dogs:['id','name','age','habit','daysInterval','lastActivity','lastCompanionship','sensitivity','calming','photo','size','careConstraint'],
 staff:['id','name','ability','shifts','photo','status','joined','phone','email','emergency','availability','sizes','restrictions','experience','notes'],
 tasks:['id','dogId','staffId','date','time','shift','minutes','activity','status','note','reason','recommendationSource','handoffNote','handoffBy','handoffAt','actualCareDate','actualMinutes','companionPlan','companionPlanDate','companionPlanSource','companionPlanBaseline','companionPlanOutcome','companionPlanResultDate','preCareSignal'],
 records:['id','dogId','staffId','activity','date','note','status','taskId','taskDate','assigneeName','author','savedAt','handoffNote','handoffChanged','attentionSignal','actualCareDate','actualMinutes','plannedMinutes','companionPlan','companionPlanDate','companionPlanSource','companionPlanBaseline','companionPlanOutcome','companionPlanResultDate','preCareSignal']
};
function pick(item,keys){const out={};for(const key of keys)if(item[key]!==undefined)out[key]=item[key];return out;}
function realDay(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const m=Date.parse(value+'T12:00:00Z');return Number.isFinite(m)&&new Date(m).toISOString().slice(0,10)===value;
}
function clean(input){
 const data=input?.format==='yibanyiban-backup'?(input.version===1?input.data:null):input;
 if(!data||typeof data!=='object'||!data.user||typeof data.user.name!=='string'||typeof data.user.role!=='string')throw Error('不是有效的一伴一伴備份資料');
 const result={user:pick(data.user,fields.user),demo:false,enriched:true,history:[]};
 for(const type of ['dogs','staff','tasks','records']){
  const list=data[type]??(type==='records'?[]:null);
  if(!Array.isArray(list)||list.length>10000)throw Error('備份的'+type+'資料格式或筆數不正確');
  const ids=new Set();
  result[type]=list.map(item=>{
   if(!item||typeof item!=='object'||typeof item.id!=='string'||!item.id||ids.has(item.id))throw Error('備份含有無效或重複的資料編號');
   ids.add(item.id);const out=pick(item,fields[type]);
   if(['dogs','staff'].includes(type)&&typeof out.name!=='string')throw Error('備份缺少名字');
   if(type==='dogs'&&(!Number.isFinite(out.age)||!Number.isFinite(out.daysInterval)||out.daysInterval<1||typeof out.lastActivity!=='string'||typeof out.habit!=='string'))throw Error('狗狗資料格式不正確');
   if(type==='dogs'&&out.careConstraint!==undefined&&!['normal','experienced','quiet','paused','review'].includes(out.careConstraint))throw Error('犬隻陪伴限制格式不正確');
   if(out.preCareSignal!==undefined&&!['主動靠近','安靜休息','保持距離','主動退開','其他'].includes(out.preCareSignal))throw Error('陪伴前觀察格式不正確');
   if(type==='staff'&&(!Array.isArray(out.shifts)||!out.shifts.every(x=>Number.isInteger(x)&&x>=0&&x<=6)||typeof out.ability!=='string'))throw Error('志工班表格式不正確');
   if(type==='staff'){
    for(const key of ['sizes','restrictions'])if(out[key]!==undefined&&(!Array.isArray(out[key])||!out[key].every(x=>typeof x==='string')))throw Error('志工能力格式不正確');
    if(out.availability!==undefined){const slots={};if(!out.availability||typeof out.availability!=='object')throw Error('志工時段格式不正確');for(const [day,items] of Object.entries(out.availability)){if(!/^[0-6]$/.test(day)||!Array.isArray(items)||!items.every(x=>x&&/^\d{2}:\d{2}$/.test(x.start)&&/^\d{2}:\d{2}$/.test(x.end)))throw Error('志工時段格式不正確');slots[day]=items.map(x=>({start:x.start,end:x.end}));}out.availability=slots;}
   }
   if(type==='tasks'&&(!['待開始','進行中','已完成','延期'].includes(out.status)||!Number.isInteger(out.minutes)||out.minutes<1||typeof out.dogId!=='string'||typeof out.staffId!=='string'||typeof out.activity!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(out.date)||(!/^([01]\d|2[0-3]):[0-5]\d$/.test(out.time)&&!['am','pm'].includes(out.shift))))throw Error('活動排程格式不正確');
   for(const [key,value] of Object.entries(out))if(!(type==='records'&&key==='handoffChanged'&&typeof value==='boolean')&&!['shifts','availability','sizes','restrictions'].includes(key)&&typeof value!=='string'&&typeof value!=='number')throw Error('備份含有不支援的欄位型態');
   if(out.actualCareDate!==undefined&&(out.status!=='已完成'||!realDay(out.actualCareDate)))throw Error('實際照護日期格式不正確');
   if(['tasks','records'].includes(type)){
    const planKeys=['companionPlan','companionPlanDate','companionPlanSource','companionPlanBaseline','companionPlanOutcome','companionPlanResultDate'];
    if(planKeys.some(k=>out[k]!==undefined)){
     if(typeof out.companionPlan!=='string'||!out.companionPlan.trim()||out.companionPlan.length>600||!realDay(out.companionPlanDate)||!['gemini','local'].includes(out.companionPlanSource)||typeof out.companionPlanBaseline!=='string'||out.companionPlanBaseline.length>600)throw Error('陪伴計畫格式不正確');
     if(out.companionPlanOutcome!==undefined||out.companionPlanResultDate!==undefined){
      if(!['followed','adjusted','not_used'].includes(out.companionPlanOutcome)||out.status!=='已完成'||!realDay(out.companionPlanResultDate)||out.companionPlanResultDate!==out.actualCareDate||out.companionPlanResultDate<out.companionPlanDate||typeof out.note!=='string'||!out.note.replace(/^【反應：[^】]+】/,'').trim())throw Error('陪伴計畫回報格式不正確');
     }
    }
    for(const key of ['actualMinutes','plannedMinutes'])if(out[key]!==undefined&&(!Number.isFinite(out[key])||out[key]<=0))throw Error('照護分鐘格式不正確');
   }
   if(out.photo&&!/^(https?:\/\/|\/assets\/|data:image\/(png|jpeg|webp);base64,)/.test(out.photo))throw Error('照片格式不受支援');
   return out;
  });
 }
 for(const value of Object.values(result.user))if(typeof value!=='string')throw Error('個人資料格式不正確');
 return result;
}
function pack(data){return {format:'yibanyiban-backup',version:1,createdAt:new Date().toISOString(),data:clean(data)};}
const api={clean,pack};if(typeof module!=='undefined')module.exports=api;else root.CareBackup=api;
})(globalThis);
