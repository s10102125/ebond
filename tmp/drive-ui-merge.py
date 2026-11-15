from pathlib import Path
p=Path('public/app.js');s=p.read_text(encoding='utf-8')
s=s.replace("if(profileTab==='資料備份')return top+`", "if(profileTab==='資料備份')return top+driveMarkup()+`",1)
s=s.replace("render();\n})();",Path('tmp/drive-ui.js').read_text(encoding='utf-8-sig')+"\nrender();\n})();")
# Preserve compatibility with both cloud envelopes and the existing local exports.
start=s.index('async function importFile(file)');end=s.index("\ndocument.addEventListener('click'",start)
s=s[:start]+"async function importFile(file){try{const next=CareBackup.clean(JSON.parse(await file.text()));localStorage.setItem(storeKey+'-before-restore',JSON.stringify(db));localStorage.setItem(storeKey,JSON.stringify(next));db=next;normalize();aiDraft=null;render();notify('資料已匯入，已保留匯入前備份')}catch(e){notify('未匯入：'+e.message)}}"+s[end:]
p.write_text(s,encoding='utf-8')
