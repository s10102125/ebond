'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
function fixture({reduced=false,keyboard=false}={}){
 const motions=[],finishers=[],document={activeElement:null,createElement(){return {style:{},setAttribute(){},remove(){this.parent.pill=null;},animate(frames,options){motions.push({frames,options});return {finished:{then(done){finishers.push(done);}}};}};}};
 const c=vm.createContext({document,reduceMotion:{matches:reduced},keyboardInput:keyboard,getComputedStyle:()=>({background:'gold',boxShadow:'none',borderRadius:'14px'})});
 vm.runInContext(source.slice(source.indexOf('function slideTabButtons('),source.indexOf('function render(){')),c);
 function group(index,boxes=[{left:12,top:22,width:70,height:32},{left:90,top:22,width:88,height:32}]){
  const classes=new Set(),g={dataset:{slideTabs:'scope'},clientLeft:2,clientTop:2,pill:null,getBoundingClientRect:()=>({left:10,top:20}),querySelector(){return this.pill;},classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},prepend(p){p.parent=this;this.pill=p;}};
  g.children=boxes.map((b,i)=>({tagName:'BUTTON',classList:{contains:x=>x==='active'&&i===index},getAttribute:()=>String(i===index),getBoundingClientRect:()=>b,focus(){document.activeElement=this;}}));
  return g;
 }
 const content=g=>({querySelectorAll:()=>[g]});
 return {c,group,content,document,motions,finishers};
}
test('selection pill moves between actual button bounds and cleans up',()=>{
 const {c,group,content,motions,finishers}=fixture();
 const before=group(0),after=group(1);
 assert.equal(c.animateSlideTabs(content(after),c.captureSlideTabs(content(before))),true);
 assert.equal(motions[0].frames[0].left,'0px');
 assert.equal(motions[0].frames[1].left,'78px');
 assert.equal(motions[0].frames[1].width,'88px');
 assert.equal(after.classList.contains('eb-slide-running'),true);finishers[0]();
 assert.equal(after.pill,null);assert.equal(after.classList.contains('eb-slide-running'),false);
});
test('unchanged selections and reduced motion do not animate; keyboard focus survives replacement',()=>{
 const {c,group,content,document,motions}=fixture({reduced:true,keyboard:true});
 const before=group(0),after=group(1);document.activeElement=before.children[1];
 assert.equal(c.animateSlideTabs(content(after),c.captureSlideTabs(content(before))),false);
 assert.equal(document.activeElement,after.children[1]);assert.equal(motions.length,0);
 const normal=fixture(),same=normal.group(0);
 assert.equal(normal.c.animateSlideTabs(normal.content(same),normal.c.captureSlideTabs(normal.content(normal.group(0)))),false);
});
test('rapid switching starts from the currently visible traveling pill, not the old endpoint',()=>{
 const {c,group,content,motions}=fixture(),before=group(1),after=group(0);
 before.pill={getBoundingClientRect:()=>({left:50,top:22,width:77,height:32})};
 assert.equal(c.animateSlideTabs(content(after),c.captureSlideTabs(content(before))),true);
 assert.equal(motions[0].frames[0].left,'38px');assert.equal(motions[0].frames[1].left,'0px');
});
