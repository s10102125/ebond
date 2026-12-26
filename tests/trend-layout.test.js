'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
const context=vm.createContext({safe:String,fmt:d=>d.slice(5).replace('-','/'),Math});
vm.runInContext(source.slice(source.indexOf('function trendChartMarkup('),source.indexOf("document.addEventListener('click',e=>{\n const trigger=e.target.closest('[data-trend-index]')")),context);
test('trend buttons live in a pure grid, detail panels are separate full-width siblings',()=>{
 const rows=Array.from({length:7},(_,i)=>({start:'2026-12-'+(20+i),end:'2026-12-'+(20+i),count:i===6?0:1,planned:i===6?7:0,missed:0,legacy:0,rows:[]}));
 const html=context.trendChartMarkup(rows,1,()=>'<p>No confirmed record</p>');
 const [grid,details]=html.split('</div><div class="eb-trend-details"');
 assert.equal((grid.match(/data-trend-index=/g)||[]).length,7);assert.doesNotMatch(grid,/data-trend-panel|<details/);
 assert.equal((details.match(/data-trend-panel=/g)||[]).length,7);assert.match(details,/eb-trend-panel-6[^>]*hidden><strong>2026-12-26<\/strong><p>已排定 7 項/);
 assert.match(grid,/aria-controls="eb-trend-panel-6"/);
});
test('selecting a bucket toggles only its detail and switches without moving the chart',()=>{
 const buttons=[0,1].map(i=>({dataset:{trendIndex:String(i)},expanded:'false',getAttribute(){return this.expanded;},setAttribute(k,v){this.expanded=v;}}));
 const panels=[0,1].map(i=>({dataset:{trendPanel:String(i)},hidden:true}));
 const root={querySelectorAll:s=>s.includes('index')?buttons:panels};
 context.selectTrendBucket(root,'0');assert.deepEqual(panels.map(p=>p.hidden),[false,true]);
 context.selectTrendBucket(root,'1');assert.deepEqual(panels.map(p=>p.hidden),[true,false]);
 context.selectTrendBucket(root,'1');assert.deepEqual(panels.map(p=>p.hidden),[true,true]);
});
