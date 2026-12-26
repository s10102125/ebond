const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('competition photo observation is explicitly experimental and excludes videos',()=>{
 const app=read('public/app.js');
 assert.ok(app.includes('加入照片輔助觀察（實驗性功能）'));
 assert.match(app,/accept="image\/jpeg,image\/png,image\/webp" data-bond-media/);
 assert.doesNotMatch(app,/video\/(mp4|webm)/);
 assert.ok(app.includes('短片分析待資料與場域驗證後再開放'));
});
test('companion media validation allowlist no longer accepts video formats',()=>{
 const server=read('server.js');
 const m=server.match(/const valid=\{[^}]+\};\s*if\(typeof mimeType/);
 assert.ok(m);
 assert.match(m[0],/image\/jpeg/);
 assert.match(m[0],/image\/png/);
 assert.match(m[0],/image\/webp/);
 assert.doesNotMatch(m[0],/video\/(mp4|webm)/);
});
