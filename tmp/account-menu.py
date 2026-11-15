from pathlib import Path
p=Path('public/app.js');s=p.read_text(encoding='utf-8')
old='<button type="button" class="user-mini" data-action="goto" data-value="個人資料" aria-label="開啟個人資料" title="個人資料"></button>'
new='<div class="account-popover" id="account-options" role="group" aria-label="個人帳號選單" hidden><button type="button" data-action="account-open" data-value="個人資料">帳號管理</button><button type="button" data-action="account-open" data-value="Gemini AI 設定">AI 設定</button><button type="button" data-action="account-open" data-value="資料備份">資料備份</button></div><button type="button" class="user-mini" data-action="account-toggle" aria-label="開啟帳號選單" aria-controls="account-options" aria-expanded="false" title="帳號選單"></button>'
assert old in s;s=s.replace(old,new,1)
menu='''
function closeAccountMenu(focus=false){const menu=document.querySelector('#account-options'),trigger=document.querySelector('.user-mini');if(menu)menu.hidden=true;trigger?.setAttribute('aria-expanded','false');if(focus)trigger?.focus();}
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-action]');const action=trigger?.dataset.action;
 if(action==='account-toggle'){e.preventDefault();e.stopImmediatePropagation();const menu=document.querySelector('#account-options');const opened=menu.hidden;menu.hidden=!opened;trigger.setAttribute('aria-expanded',String(opened));if(opened&&keyboardInput)menu.querySelector('button')?.focus();return;}
 if(action==='account-open'){e.preventDefault();e.stopImmediatePropagation();closeAccountMenu();page='個人資料';profileTab=trigger.dataset.value;view='';modal=null;render();if(profileTab==='資料備份')loadDrive();else loadSettings();document.querySelector('.content h1')?.setAttribute('tabindex','-1');document.querySelector('.content h1')?.focus();return;}
 if(!e.target.closest('.account-popover,.user-mini'))closeAccountMenu();
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('#account-options')?.hidden){e.preventDefault();closeAccountMenu(true);}},true);
document.addEventListener('focusin',e=>{if(!e.target.closest('.account-popover,.user-mini'))closeAccountMenu();});
'''
s=s.replace("render();\n})();",menu+"\nrender();\n})();")
p.write_text(s,encoding='utf-8')
