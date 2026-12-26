(function(root){
 'use strict';
 const MAX_ROWS=2000,MAX_BYTES=650000,MAX_DOGS=250;
 const headers=['犬隻編號','姓名','年齡','體型','陪伴間隔','陪伴安全限制','活動習慣','情緒敏感點','偏好陪伴方式'];
 const aliases=[['id','犬隻編號'],['name','姓名','名字','狗狗姓名'],['age','年齡'],['size','體型'],['daysInterval','陪伴間隔'],['careConstraint','陪伴安全限制'],['habit','活動習慣'],['sensitivity','情緒敏感點'],['calming','偏好陪伴方式']];
 const clean=v=>String(v??'').trim(), key=v=>clean(v).normalize('NFKC').toLowerCase();
 function parse(input){
  const text=String(input??'').replace(/^\uFEFF/,'');
  if(new TextEncoder().encode(text).length>1024*1024)throw Error('檔案超過 1 MB');
  const delimiter=text.split(/\r?\n/,1)[0].includes('\t')?'\t':',';
  const rows=[];let row=[],field='',quoted=false,closed=false;
  const cell=()=>{row.push(field);field='';closed=false;};
  const line=()=>{cell();rows.push(row);row=[];if(rows.length>MAX_ROWS+1)throw Error('每次最多預覽 2,000 筆');};
  for(let i=0;i<text.length;i++){
   const ch=text[i];
   if(quoted){if(ch==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=ch;continue;}
   if(ch===delimiter){cell();continue;}
   if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[i+1]==='\n')i++;line();continue;}
   if(closed)throw Error('引號後應為分隔符號或換行');
   if(ch==='"'){if(field)throw Error('欄位中的引號需成對包覆');quoted=true;continue;}
   field+=ch;
  }
  if(quoted)throw Error('有欄位的引號未關閉');
  if(field||row.length||closed)line();
  return rows;
 }
 const template='\uFEFF'+headers.join(',')+'\r\n';
 function preview(text,existing,sizes,constraints){
  const rows=parse(text);if(!rows.length)throw Error('請提供包含標題列的名冊');
  const columns=rows.shift().map(h=>aliases.findIndex(a=>a.some(x=>key(x)===key(h))));
  if(columns.some(x=>x<0)||new Set(columns).size!==columns.length)throw Error('有未知或重複欄名，請使用範本的欄名');
  if(![1,2,3].every(i=>columns.includes(i)))throw Error('必須包含姓名、年齡、體型欄位');
  const names=new Set(existing.map(d=>key(d.name))),ids=new Set(existing.map(d=>String(d.id))),seenNames=new Set(),seenIds=new Set();
  const result={dogs:[],errors:[],duplicates:[],total:0};
  rows.forEach((row,i)=>{
   if(row.every(v=>!clean(v)))return;
   result.total++;const line=i+2,fail=reason=>result.errors.push({line,reason});
   if(row.length!==columns.length)return fail('欄位數量與標題不符');
   const v=Array(headers.length).fill('');row.forEach((c,j)=>v[columns[j]]=clean(c));
   const [external,name,age,size,interval,constraint,habit,sensitivity,calming]=v;
   if(!name||name.length>30||!age||!/^\d+(?:\.\d+)?$/.test(age)||Number(age)>40)return fail('姓名必填（最多30字），年齡需為0–40歲');
   const sizeMatches=sizes.filter(s=>key(s.key)===key(size)||key(s.label)===key(size));if(sizeMatches.length!==1)return fail('體型未填、無效或有同名標籤');
   if(interval&&(!/^\d+$/.test(interval)||Number(interval)<1||Number(interval)>60))return fail('陪伴間隔需為1–60整數');
   const care=constraint?Object.keys(constraints).find(c=>key(c)===key(constraint)||key(constraints[c])===key(constraint)):'review';
   if(!care)return fail('不認得的陪伴安全限制');
   if(habit.length>500||sensitivity.length>200||calming.length>200)return fail('習慣最多500字，敏感點與方式最多200字');
   if(external&&!/^[\p{L}\p{N}_.-]{1,60}$/u.test(external))return fail('犬隻編號最多60字，僅允許文字、數字、點、底線及連字號');
   const importedId=external?'import-'+key(external):'';
   if(importedId&&(ids.has(importedId)||ids.has(external)||seenIds.has(importedId)))return result.duplicates.push({line,reason:'犬隻編號已存在'});
   if(!importedId&&(names.has(key(name))||seenNames.has(key(name))))return result.duplicates.push({line,reason:'同名犬隻，請提供唯一犬隻編號以區分'});
   seenNames.add(key(name));if(importedId)seenIds.add(importedId);
   result.dogs.push({...(importedId?{id:importedId}:{}),name,age:Number(age),size:sizeMatches[0].key,daysInterval:interval?Number(interval):2,careConstraint:care,habit,sensitivity,calming,lastActivity:'',lastCompanionship:'',photo:'',favoriteActivities:[]});
  });
  return result;
 }
 function prepare(result,data,makeId){
  if(!result.dogs.length)throw Error('沒有可匯入的犬隻');
  if(result.errors.length)throw Error('請先修正格式錯誤，再重新預覽');
  if(data.dogs.length+result.dogs.length>MAX_DOGS)throw Error('目前 AI 排程支援最多 250 隻犬，請勿超過此上限。');
  const ids=new Set(data.dogs.map(d=>d.id));const added=result.dogs.map(d=>{const id=d.id||makeId();if(ids.has(id))throw Error('犬隻編號重複，請重新預覽');ids.add(id);return {...d,id};});
  const dogs=[...data.dogs,...added];
  const snapshot={dogs,staff:data.staff||[],tasks:data.tasks||[],records:data.records||[],history:data.history||[],tagCatalog:data.tagCatalog||[],attendanceSettings:data.attendanceSettings||null};
  if(new TextEncoder().encode(JSON.stringify(snapshot)).length>MAX_BYTES)throw Error('匯入後超過目前雲端安全容量，未寫入任何犬隻。');
  return dogs;
 }
 const api={parse,preview,prepare,template,headers,MAX_DOGS};
 if(typeof module!=='undefined')module.exports=api;else root.EbondDogImport=api;
})(globalThis);
