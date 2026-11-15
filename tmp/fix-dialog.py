from pathlib import Path
p=Path('public/app.js');s=p.read_text(encoding='utf-8')
s=s.replace("const handled=['staff-add'", "const handled=['delete-entity','reset','confirm-action','staff-add'")
s=s.replace("if(a==='staff-add'){", "if(a==='delete-entity'||a==='reset'){modal={type:'confirm',action:a,id:ix,kind:el.dataset.kind};render();return;}\n if(a==='confirm-action'){if(modal.action==='reset'){db=structuredClone(demo);normalize();db.enriched=true;page='首頁';}else{db[modal.kind]=db[modal.kind].filter(x=>x.id!==modal.id);db.demo=false;}save();modal=null;view='';render();notify('資料已更新');return;}\n if(a==='staff-add'){")
s=s.replace("if(modal.type==='profile')", "if(modal.type==='confirm'){head=modal.action==='reset'?'重設示範資料':'刪除資料';body=`<p>${modal.action==='reset'?'這會清除這個瀏覽器的修改並恢復示範資料。':'確定刪除此筆資料？既有歷史照護任務會保留。'}</p><div class=\"modal-actions\">${button('取消','close','btn')}${button('確認','confirm-action','btn yellow')}</div>`;}\n else if(modal.type==='profile')")
s=s.replace("lastView=key;", "if(key!==lastView)scrollTo({top:0,behavior:'instant'});lastView=key;")
p.write_text(s,encoding='utf-8')
