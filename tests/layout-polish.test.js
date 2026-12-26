'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
const html=fs.readFileSync(require('node:path').join(__dirname,'../public/index.html'),'utf8');
function fixture({saved=null,narrow=false,denied=false}={}){
 const attrs={},data={},store=new Map(saved===null?[]:[['ebond-sidebar-collapsed',saved]]),listeners={};
 const toggle={setAttribute:(k,v)=>attrs[k]=v,closest:()=>shell};
 const shell={dataset:data,querySelector:()=>toggle};
 const c=vm.createContext({matchMedia:()=>({matches:narrow}),localStorage:{getItem:k=>{if(denied)throw Error();return store.get(k)},setItem:(k,v)=>{if(denied)throw Error();store.set(k,v)}},document:{addEventListener:(k,v)=>listeners[k]=v}});
 vm.runInContext(app.slice(app.indexOf('function setSidebarCollapsed('),app.indexOf('function slideTabButtons(')),c);
 return {c,shell,attrs,data,store,click:()=>listeners.click({target:{closest:()=>toggle}})};
}
test('sidebar toggles without rendering, persists and exposes expanded state',()=>{
 const f=fixture();f.c.initSidebarMode(f.shell);assert.equal(f.data.sidebarCollapsed,'false');assert.equal(f.attrs['aria-expanded'],'true');
 f.click();assert.equal(f.data.sidebarCollapsed,'true');assert.equal(f.attrs['aria-label'],'展開側欄');assert.equal(f.attrs['aria-expanded'],'false');assert.equal(f.store.get('ebond-sidebar-collapsed'),'true');
 f.c.initSidebarMode(f.shell);assert.equal(f.data.sidebarCollapsed,'true');
});
test('compact viewport defaults to collapsed; saved preference and denied storage handled',()=>{
 for(const [options,expected] of [[{narrow:true},'true'],[{narrow:true,saved:'false'},'false'],[{denied:true,narrow:true},'true']]){
  const f=fixture(options);f.c.initSidebarMode(f.shell);assert.equal(f.data.sidebarCollapsed,expected);f.click();assert.notEqual(f.data.sidebarCollapsed,expected);
 }
});
test('startup animation is inline, accessible and respects reduced motion without delaying boot',()=>{
 assert.match(html,/<main id="eb-startup" role="status">/);assert.match(html,/class="startup-paws" aria-hidden="true"/);
 assert.equal((html.match(/class="startup-paw"/g)||[]).length,4);
 assert.match(html,/prefers-reduced-motion:reduce/);assert.match(html,/@keyframes eb-step/);
 assert.doesNotMatch(html.slice(0,html.indexOf('</head>')),/setTimeout|setInterval/);
});
