'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
const jpg='data:image/jpeg;base64,AA==';
function fixture(reduced=false){
 const handlers={},nodes=new Map(),animations=[],finishers=[];
 let dialog,focused=false,removed=false;
 const opener={isConnected:true,focus(){focused=true;}};
 const document={activeElement:opener,querySelector:()=>null,body:{appendChild(){}},createElement(){
  dialog={dataset:{},open:false,setAttribute(){},innerHTML:'',
   querySelector(selector){if(!nodes.has(selector))nodes.set(selector,{addEventListener(type,fn){handlers[selector+':'+type]=fn;}});return nodes.get(selector);},
   addEventListener(type,fn){handlers[type]=fn;},
   showModal(){this.open=true;},close(){this.open=false;handlers.close?.();},remove(){removed=true;},
   animate(frames,options){animations.push({frames,options});return {finished:{then(fn){finishers.push(fn);}}};}};
  return dialog;
 }};
 const ctx=vm.createContext({document,ebChatMotionAllowed:()=>!reduced});
 vm.runInContext(source.slice(source.indexOf('function ebChatOpenImage('),source.indexOf('function ebChatMount(')),ctx);
 return {open:ctx.ebChatOpenImage,handlers,nodes,animations,finishers,get dialog(){return dialog;},get focused(){return focused;},get removed(){return removed;}};
}
test('image viewer preserves image URL and downloadable source with a named close control',()=>{
 const f=fixture();f.open(jpg);
 assert(f.dialog.open);assert(f.dialog.innerHTML.includes('eb-image-frame'));
 assert(f.dialog.innerHTML.includes('aria-label="下載圖片"'));
 assert.equal(f.nodes.get('img').src,jpg);assert.equal(f.nodes.get('a').href,jpg);
 f.handlers['.eb-image-close:click']();assert(f.dialog.open);assert.equal(f.animations[0].options.duration,220);
 f.finishers[0]();assert(!f.dialog.open);assert(f.removed);assert(f.focused);
});
test('reduced motion closes immediately; invalid image URL is rejected',()=>{
 const f=fixture(true);f.open('https://example.invalid/not-an-upload');assert.equal(f.dialog,undefined);
 f.open(jpg);let prevented=false;f.handlers.cancel({preventDefault(){prevented=true;}});
 assert(prevented);assert(!f.dialog.open);assert.equal(f.animations.length,0);assert(f.focused);
});
