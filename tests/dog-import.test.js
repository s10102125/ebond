const test=require('node:test'),assert=require('node:assert/strict');
const imp=require('../public/dog-import'),validation=require('../public/validation');
const sizes=['小型犬','中型犬','大型犬'].map(key=>({key,label:key}));
const p=(str,dogs=[])=>imp.preview(str,dogs,sizes,validation.careConstraints);
test('CSV BOM, quoted commas/newlines and TSV from spreadsheet',()=>{
 const r=p('\uFEFF姓名,年齡,體型,活動習慣\r\n豆豆,2,中型犬,"喜歡,散步\n慢慢走"');
 assert.equal(r.dogs[0].habit,'喜歡,散步\n慢慢走');assert.equal(r.dogs[0].careConstraint,'review');assert.ok(validation.companionHold(r.dogs[0]));
 assert.equal(p('姓名\t年齡\t體型\n阿福\t0\t大型犬').dogs[0].age,0);
});
test('duplicates, reimport, same name with unique ID and no overwrites',()=>{
 const existing=[{id:'import-a',name:'豆豆'}];
 const r=p('犬隻編號,姓名,年齡,體型\na,更新,2,大型犬\n,豆豆,1,中型犬\nb,豆豆,3,小型犬\nb,其他,2,中型犬',existing);
 assert.equal(r.duplicates.length,3);assert.equal(r.dogs.length,1);
 const result=imp.prepare(r,{dogs:existing},()=> 'generated');assert.equal(result[0],existing[0]);assert.equal(result[1].id,'import-b');
 assert.equal(p('犬隻編號,姓名,年齡,體型\nb,豆豆,3,小型犬',result).duplicates.length,1);
});
test('invalid rows, unknown headers and safety constraints rejected',()=>{
 assert.throws(()=>p('名字,年齡,體型,unknown\n犬,1,小型犬,yes'),/欄名/);
 assert.throws(()=>p('姓名,年齡,體型\n"bad,2,小型犬'),/引號/);
 const r=p('姓名,年齡,體型,陪伴安全限制\n犬甲,,小型犬,正常陪伴\n犬乙,2,未知,正常陪伴\n犬丙,3,小型犬,未知\n犬丁,4,小型犬,正常陪伴');
 assert.equal(r.errors.length,3);assert.equal(r.dogs[0].careConstraint,'normal');assert.throws(()=>imp.prepare(r,{dogs:[]},()=> 'id'),/修正/);
});
test('large preview, capacity limits and 250-dog AI ceiling',()=>{
 const rows=Array.from({length:1000},(_,i)=>`犬${i},2,小型犬`).join('\n');
 const r=p('姓名,年齡,體型\n'+rows);assert.equal(r.dogs.length,1000);assert.throws(()=>imp.prepare(r,{dogs:[]},()=> 'id'),/250/);
 const small=p('姓名,年齡,體型\n犬,2,小型犬');assert.throws(()=>imp.prepare(small,{dogs:[],records:[{note:'x'.repeat(650001)}]},()=> 'id'),/容量/);
});
test('import handler shares application scope and module loads before app',()=>{
 const fs=require('node:fs'),app=fs.readFileSync(require.resolve('../public/app.js'),'utf8'),html=fs.readFileSync(require.resolve('../public/index.html'),'utf8');
 assert.ok(app.indexOf('// Import is append-only')<app.indexOf('\n})();'));
 assert.ok(html.indexOf('/dog-import.js')<html.indexOf('/app.js'));
});
