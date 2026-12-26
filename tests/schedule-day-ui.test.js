const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
test('date-detail offers direct add with the selected day, returns to that day',()=>{
 assert.match(source,/data-value="\${safe\(date\)}" data-return-day/);
 assert.match(source,/modal=\{type:'new-task',date:v,returnDate:el.hasAttribute\('data-return-day'\)\?v:null/);
 assert.match(source,/input\('date','活動日期',modal.date\|\|/);
 assert.match(source,/modal=returnDate\?\{type:'day-tasks',date:t.date\}:null/);
});
test('activity and shift use native required radios without native select menus',()=>{
 const newTask=source.slice(source.indexOf("else if(modal.type==='new-task')"),source.indexOf("else if(modal.type==='new-task')")+3000);
 assert.match(newTask,/type="radio" name="activity"/);
 const shift=source.slice(source.indexOf('function shiftSelect('),source.indexOf('function shiftSelect(')+650);
 assert.match(shift,/type="radio" required name="shift"/);
});
test('floating picker fits actual short menu below or long menu above',()=>{
 const code=source.slice(source.indexOf('function placeCareSelect()'),source.indexOf("document.addEventListener('toggle',",source.indexOf('function placeCareSelect()')));
 function simulate(top,height,scrollHeight){
  const style={};const menu={style,scrollHeight,get offsetWidth(){return parseFloat(style.width)},get offsetHeight(){return Math.min(scrollHeight+2,parseFloat(style.maxHeight)||Infinity)}};
  const picker={isConnected:true,querySelector:()=>({getBoundingClientRect:()=>({top,bottom:top+height,left:200,width:175,height})})};
  vm.runInNewContext(code+'\nplaceCareSelect()', {floatingCare:{picker,menu},innerWidth:320,innerHeight:640,closeCareSelect(){throw Error('unexpected close')}});
  return style;
 }
 assert.equal(simulate(100,48,80).top,'154px');
 const above=simulate(550,48,300);assert.equal(above.top,'326px');assert.equal(above.maxHeight,'218px');
 assert.equal(above.left,'137px');
});
