'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../public/app.js'),'utf8');
const css=fs.readFileSync(require.resolve('../public/styles.css'),'utf8');
test('single-action row forwards clicks to its existing button and never intercepts nested controls',()=>{
 let handler, clicks=0, n=1, selection='', selector='';
 const row={dataset:{ebRowAction:'staff-detail'},querySelectorAll:s=>{selector=s;return Array.from({length:n},()=>({click:()=>clicks++}));}};
 const c={document:{addEventListener:(_,fn)=>handler=fn},window:{getSelection:()=>({toString:()=>selection})}};
 vm.runInNewContext(source.slice(source.indexOf('// A single-action row'),source.indexOf('function title(')),c);
 const run=(nested=false,extra={})=>handler({button:0,defaultPrevented:false,target:{closest:s=>s==='[data-eb-row-action]'?row:nested?{}:null},...extra});
 run();assert.equal(clicks,1);assert.match(selector,/button\[data-action="staff-detail"\]/);
 run(true);run(false,{button:2});run(false,{defaultPrevented:true});selection='selected text';run();selection='';n=2;run();
 assert.equal(clicks,1);
});
test('normal status is quiet; actual attention is flagged without changing status text',()=>{
 const c={safe:x=>String(x)};
 vm.runInNewContext(source.slice(source.indexOf('function statusBadge('),source.indexOf('function compactMetric(')),c);
 assert.match(c.statusBadge('已完成'),/data-attention="false">已完成/);
 assert.match(c.statusBadge('進行中'),/data-attention="false">進行中/);
 assert.match(c.statusBadge('超過計畫 3 天'),/data-attention="true">超過計畫 3 天/);
 assert.match(c.statusBadge('待確認'),/data-attention="true">待確認/);
});
test('remove redundant overview and decorative bars; retain actual navigation and fields',()=>{
 assert.doesNotMatch(source,/compactMetric\('01','個人資料'|compactMetric\(thisMonth.length,'本週服務'/);
 assert.doesNotMatch(css,/eb-month-summary>div:nth-child\([1-4]\)\{border-left:3px/);
 const attendance=source.slice(source.indexOf('function showAdminAttendance('),source.indexOf("document.addEventListener('click'",source.indexOf('function showAdminAttendance(')));
 assert.doesNotMatch(attendance,/\bconfirm\(/);
 assert.match(attendance,/確認並儲存出勤/);
 assert.match(attendance,/捨棄變更並切換月份/);
 assert.match(source,/data-open-handoff/);
 assert.match(source,/data-eb-row-action="staff-detail"/);
 assert.match(source,/eb-chat-skeleton/);
 assert.match(css,/aspect-ratio:4\/3/);
});
