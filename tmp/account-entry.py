from pathlib import Path
p=Path('public/app.js')
s=p.read_text(encoding='utf-8-sig')
s=s.replace(",['個人資料','♙']", "")
s=s.replace('<div class="user-mini"></div>', '<button type="button" class="user-mini" data-action="goto" data-value="個人資料" aria-label="開啟個人資料" title="個人資料"></button>')
needle=" document.querySelector('.user-mini').innerHTML="
assert needle in s
s=s.replace(needle," document.querySelector('.user-mini').setAttribute('aria-current',page==='個人資料'?'page':'false');\n"+needle,1)
p.write_text(s,encoding='utf-8')
